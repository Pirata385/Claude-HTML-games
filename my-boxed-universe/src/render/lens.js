// Where the mind presses, space gives way: light runs around the place as it does around a black hole. The finished
// picture is read again through up to three such wells (postMaterial). The sums stand here and in the shader alike.
import * as THREE from 'three';
import { clamp, smooth } from '../core/noise.js';
import { bent } from './bend.js';
export const MOST_WELLS = 3, REACH = 0.62, SOFT = 0.012;
// r: distance from the heart, 1 = the rim of the well. Returns where the light that arrives there set out; below 0 it came
// from the other side.
export const bendLight = (r, k) => { if (r >= 1) return r; const f = (1 - r * r) ** 2; return r - (REACH * k) ** 2 * f / (r + SOFT); };
export const shadowOf = (r, hole) => (hole > 0 ? smooth(hole, hole + 0.07, r) : 1);
export const LENS_GLSL = `uniform vec4 uWell[${MOST_WELLS}],uWarp[${MOST_WELLS}]; uniform int uWells;
vec3 lensed(sampler2D src, vec2 at, vec2 size, vec3 c0, float own){
  if(own<.5) return c0; vec2 A=vec2(size.x/size.y,1.), P=at; float dark=1., glow=0.; vec2 split=vec2(0.);
  for(int i=0;i<uWells;i++){ vec4 W=uWell[i], w=uWarp[i]; vec2 d=(P-W.xy)*A; float l=length(d), r=l/W.z; if(r>=1.) continue; vec2 e=l>1e-6?d/l:vec2(0.,1.); float f=(1.-r*r); f*=f;
    float q=${REACH}*W.w, s=r-q*q*f/(r+${SOFT}); float a=w.z*f; e=vec2(e.x*cos(a)-e.y*sin(a),e.x*sin(a)+e.y*cos(a));
    if(w.y>0.){ float g=(r-w.y)/.13; float m=exp(-g*g)*w.w*smoothstep(1.,.8,r); s-=m*.16; glow+=m*.10; }
    dark*=w.x>0.?smoothstep(w.x,w.x+.07,r):1.; if(w.x>0.){ float g=(r-w.x-.07)/.035; glow+=exp(-g*g)*W.w*.34; }
    P=W.xy+e*s*W.z/A; split+=e/A*W.z*q*f*.02; }
  if(P==at) return c0; vec2 o=P-uWell[0].xy; o=dot(o,o)>1e-8?normalize(o):vec2(0.,1.); for(int i=0;i<9;i++){ /* no ghosts of whatever keeps its own light: the eye looks past it */ if(texelFetch(src,ivec2(clamp(P,vec2(0.),vec2(.9999))*size),0).a>.5) break; P+=vec2(-o.y,o.x)*uWell[0].z*(i<5?.05:-.13); }
  ivec2 M=ivec2(size)-1; vec3 c=vec3(texelFetch(src,clamp(ivec2((P+split)*size),ivec2(0),M),0).r,texelFetch(src,clamp(ivec2(P*size),ivec2(0),M),0).g,texelFetch(src,clamp(ivec2((P-split)*size),ivec2(0),M),0).b);
  return c*dark*(1.+glow*1.4)+vec3(1.,.93,.82)*glow*.55*step(.02,dark); }
`;
export class Lenses {
  constructor() { this.wells = new Map(); this.waves = []; this.v = new THREE.Vector3(); this.w = new THREE.Vector3(); this.out = { n: 0, at: new Float32Array(MOST_WELLS * 4), warp: new Float32Array(MOST_WELLS * 4) }; this.t = 0; }
  clear() { this.wells.clear(); this.waves.length = 0; }
  shift(dx, dz) { for (const q of [...this.wells.values(), ...this.waves]) { if (q.flat) continue; q.x += dx; q.z += dz; } }
  // To be said again every moment for as long as it lasts. x, y, z: drawn space. r: metres, k: strength 0..1, hole: how much
  // of it is black, swirl: how far it turns the light. flat: a place out in space, where nothing is bent around a world.
  hold(id, o) { const q = this.wells.get(id) || { k: 0, hole: 0 }; Object.assign(q, { x: o.x, y: o.y, z: o.z, r: o.r, want: o.k, black: o.hole || 0, swirl: o.swirl || 0, flat: !!o.flat, fresh: 0.12, free: false }); this.wells.set(id, q); return q; }
  // Nobody holds it any more: it is gone within a tenth of a second.
  let(id) { const q = this.wells.get(id); if (q) { q.fresh = -1; q.free = true; } }
  // A ring of bent light runs outwards. far: metres, T: seconds
  burst(x, y, z, far, T = 0.8, flat = false) { this.waves.push({ x, y, z, r: far, T, t: 0, flat }); if (this.waves.length > MOST_WELLS) this.waves.shift(); }
  tick(dt) {
    if (!(dt > 0)) return; this.t += dt; const e0 = 1 - Math.exp(-dt * 14), e1 = 1 - Math.exp(-dt * 40); for (const [id, q] of this.wells) { const e = q.free ? e1 : e0; q.fresh -= dt; const on = q.fresh > -1e-6 || q.k === 0; q.k += ((on ? q.want : 0) - q.k) * e; q.hole += ((on ? q.black : 0) - q.hole) * e; if (!on && q.k < 0.02) this.wells.delete(id); }
    for (const q of this.waves) q.t += dt; this.waves = this.waves.filter((q) => q.t < q.T);
  }
  // What the last pass needs: at = place on the picture, size in heights of the picture, strength; warp = hole, wave, swirl, height of the wave.
  project(cam, w, h) {
    const o = this.out, put = (q, r, k, hole, wave, swirl, high) => { if (o.n >= MOST_WELLS) return; const p = this.v.set(q.x, q.y, q.z); if (!q.flat) bent(p); const z = -this.w.copy(p).applyMatrix4(cam.matrixWorldInverse).z; if (z < cam.near * 2) return; p.project(cam); const R = r * cam.projectionMatrix.elements[5] / z / 2, a = w / h; if (Math.abs(p.x) * a > a + R * 2 || Math.abs(p.y) > 1 + R * 2 || R < 0.004) return; o.at.set([p.x / 2 + 0.5, p.y / 2 + 0.5, Math.min(R, 1.6), k], o.n * 4); o.warp.set([hole, wave, swirl, high], o.n * 4); o.n++; };
    o.n = 0; for (const q of this.waves) { const f = q.t / q.T; put(q, q.r, 0.55 * (1 - clamp(f * 3, 0, 1)), 0.3 * (1 - clamp(f * 5, 0, 1)), 0.12 + 0.8 * (1 - (1 - f) ** 2), 0, (1 - f) ** 1.2); } for (const q of this.wells.values()) if (q.k > 0.01) put(q, q.r, q.k * (1 + 0.03 * Math.sin(this.t * 17)), q.hole, 0, q.swirl * q.k, 0); return o;
  }
}
