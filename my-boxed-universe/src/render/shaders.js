import * as THREE from 'three';
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), v4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) }), f = (v) => ({ value: v });
function blank() { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; }
// Uniforms shared by every material of the world.
export const U = {
  uTime: f(0), uCam: v3(), uBulb: v3(0, 1, 0), uSun: v3(1, 1, 1), uSky: v3(0.4, 0.5, 0.6), uGnd: v3(0.3, 0.25, 0.2), uFog: v4(0, 0, 0, 0), uFogMax: f(0), uGlow: v3(),
  uVex: f(1), uZoom: f(1), uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowInfo: v4(1, 1, 1, 0), uTex: { value: null }, uBrush: v4(0, 0, 1, 0), uBrushCol: v3(1, 1, 1), uDetail: f(1), uFocal: f(400), uWind: f(1), uGrass: f(40), uFlash: f(0),
  // uFate: what the sky and the god did to each part of the world (snow, wet, scorched, glow). uFires: near flames, xyz + reach. uLamps: how lit the windows are.
  uFate: { value: blank() }, uSide: f(1), uFires: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -1e5, 0, 1)) }, uLamps: f(0), uCrisp: f(0), uUnder: f(0), uSense: f(0), uSeason: v3(0, 0, 0), uRealm: { value: blank() }, uBorders: f(0),
  // uBend: where a round world is bent around (x, z), how much (1 / radius), and how flat its hills get from high up. uSea: colour of its water, and whether it is molten.
  uBend: v4(0, 0, 0, 1), uCap: f(0), uSea: v4(1, 1, 1, 0), uStars: v3(1, 1, 1),
};
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
uniform float uTime,uVex,uZoom,uFogMax,uDetail,uFocal,uWind,uGrass; uniform vec3 uCam,uBulb,uSun,uSky,uGnd,uGlow,uBrushCol; uniform vec4 uFog,uShadowInfo,uBrush; uniform mat4 uShadowM; uniform sampler2D uShadow,uTex,uFate,uRealm; uniform float uSide,uLamps,uBorders,uFlash,uCrisp,uUnder,uSense; uniform vec3 uSeason; uniform vec4 uFires[4]; uniform vec4 uBend,uSea; uniform float uCap;
vec4 fateAt(vec2 p){ return textureLod(uFate,p/uSide+.5,0.); }
float warmth(vec3 w){ float s=0.; for(int i=0;i<4;i++){ vec3 d=uFires[i].xyz-w; float k=max(0.,1.-length(d)/uFires[i].w); s+=k*k; } return s; }
`;
const VERT = /* glsl */`
vec4 roll(vec4 w){ if(uBend.z>0.){ if(w.y<uCap) w.y=uCap-(uCap-w.y)*uBend.w; vec2 q=w.xz-uBend.xy; float d=length(q),a=min(d*uBend.z,3.1),h=sin(a*.5); w.xz=uBend.xy+q*(d>1e-4?sin(a)*(1./uBend.z+w.y)/d:1.); w.y=w.y*cos(a)-2./uBend.z*h*h; } return projectionMatrix*viewMatrix*w; }
`;
const FRAG = /* glsl */`
float bayer(){ ivec2 p=ivec2(gl_FragCoord.xy)&3; int i=p.x+p.y*4; const float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[i]+.5)/16.; }
float shadowAt(vec3 wp, vec3 n, float b){
  if(uShadowInfo.w<.5) return 1.;
  vec3 q=wp+n*uShadowInfo.x; vec4 s=uShadowM*vec4(q,1.); vec3 c=s.xyz*.5+.5; if(c.x<.002||c.y<.002||c.x>.998||c.y>.998||c.z>1.) return 1.;
  vec2 o=(vec2(b,fract(b*4.+.25))-.5)*uShadowInfo.y*1.7; float d=texture(uShadow,c.xy+o).r; float e=max(abs(c.x-.5),abs(c.y-.5))*2.; return max(step(c.z-uShadowInfo.z,d),step(1.-b*.2,e));
}
vec3 lit(vec3 alb, vec3 n, vec3 wp, float sky){
  float b=bayer(); vec3 L=normalize(uBulb-wp); float q=clamp(dot(n,L)*1.12,0.,1.); if(q>0.) q*=shadowAt(wp,n,b)*smoothstep(.15,.7,sky);
  float st=mix(5.,40.,uCrisp*uCrisp); q=clamp(floor(q*st+b)/st,0.,1.); return alb*(mix(uGnd,uSky,n.y*.5+.5)*(.12+.88*sky)+uSun*q+vec3(.8,.9,1.)*uFlash*(.3+.7*max(n.y,0.)));
}
const vec3 FIRELIGHT=vec3(1.9,.8,.26);
// Snow settles on what faces up, soot darkens, rain deepens the colours.
vec3 weathered(vec3 alb, vec3 n, vec4 fate, float grain){ alb*=1.-.32*fate.g; alb=mix(alb,vec3(.035,.03,.03)*(1.+grain),fate.b*.85); float s=(fate.r*1.5-(1.-n.y)*1.5+(grain-.5)*.5)*smoothstep(0.,.1,fate.r); return mix(alb,vec3(.80,.86,.93),clamp(s*2.2,0.,1.)); }
vec3 haze(vec3 c, vec3 wp){ vec3 v=wp-uCam; float d=length(v); float k=d*uFog.w; float a=(1.-exp(-k*sqrt(k)))*uFogMax; vec3 fc=uFog.rgb+uGlow*pow(max(dot(v/d,normalize(uBulb-uCam)),0.),6.); return mix(c,fc,a); }
vec4 done(vec3 c){ c=c*1.2*(1.+c*.1)/(1.+c*.72); c=sqrt(clamp(c,0.,1.)); if(uSense>.01){ float g=dot(c,vec3(.3,.59,.11)); c=mix(c,(g*.75+.03)*vec3(.30,.44,.66),uSense); } return vec4(c,1.); }
vec4 texel(vec3 p, vec3 n, float dist, float b){ float l=log2(max(dist*16./uFocal,1.)); l=floor(l+smoothstep(.75,1.,fract(l))*step(b,fract(l)*4.-3.)); float s=exp2(l)*mix(8.,4.,uCrisp); vec3 a=abs(n); vec2 uv=a.y>max(a.x,a.z)*.8?p.xz:a.x>a.z?p.zy:p.xy; return textureLod(uTex,uv/s,0.); }
`;
const mat = (o) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...(o.u || {}) }, vertexShader: COMMON + VERT + o.v, fragmentShader: COMMON + 'out vec4 o_;\n' + FRAG + o.f, side: o.side === undefined ? THREE.FrontSide : o.side, depthWrite: o.depthWrite !== false, depthTest: o.depthTest !== false, transparent: !!o.blend, blending: o.blend || THREE.NoBlending, toneMapped: false, name: o.name || '' });

const GROUND_V = `in vec4 aN,aC,aM; out vec3 vW,vN,vC,vM; out float vS,vG,vH; out vec4 vF; void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y*=uVex; vW=w.xyz; vN=vec3(aN.x*uVex,aN.y,aN.z*uVex); vC=aC.rgb; vM=aM.rgb; vS=aM.a; vG=1.-aC.a; vF=fateAt(w.xz); vH=warmth(w.xyz); gl_Position=roll(w); }`;
// With `fade` the square dissolves in; settled squares use the plain version, which lets the graphics chip skip what is hidden.
export const groundMaterial = (fade) => mat({ name: 'ground', u: fade ? { uFade: fade } : {}, v: GROUND_V, f: `in vec3 vW,vN,vC,vM; in float vS,vG,vH; in vec4 vF; ${fade ? 'uniform float uFade;' : ''}
vec4 realm(vec2 p){ return textureLod(uRealm,p/uSide+.5,0.); }
void main(){
  float b=bayer(); ${fade ? 'if(uFade<b) discard;' : ''} vec3 n=normalize(vN); float d=length(vW-uCam); vec4 t=texel(vW,n,d,b); float O=step(1.5,vM.r+vM.g+vM.b), w=mix(dot(t.rgb,vM)+.5*(1.-clamp(vM.r+vM.g+vM.b,0.,1.)),.5+(t.g-.5)*.3,O);
  float k=(w-.5)*uDetail; vec3 alb=vC*vC; alb*=1.+k*vec3(1.05,.85,.55); alb=weathered(alb,n,vF*vS,w); vec3 c=lit(alb,n,vW,vS)+alb*FIRELIGHT*vH;
  // Ore says so with weights no ground has. It keeps some of its own colour in any light and glints towards the eye.
  if(O>.5){ float f=pow(max(dot(n,normalize(uCam-vW)),0.),9.); c+=vC*vC*vG*(.34+1.5*f*min(vH,1.2)); } else if(vG>.02){ float t1=texture(uTex,floor(vW.xz*2.)/90.+uTime*.004).g, t2=texture(uTex,floor(vW.xz*3.)/64.-uTime*.007).r; float hot=smoothstep(.25,.75,t1*.6+t2*.6+.25*sin(uTime*.7+vW.x*.2)); c+=vG*mix(vec3(.5,.05,.01),vec3(2.4,.95,.18),hot); }
  if(uBorders>.01){ vec2 q=vW.xz+(vec2(t.r,t.b)-.5)*uSide*.004; vec4 A=realm(q); float e=max(uSide/260.,d/uFocal*2.6); vec4 X=realm(q+vec2(e,0.)),Y=realm(q+vec2(0.,e)),Z=realm(q-vec2(e,0.)),V2=realm(q-vec2(0.,e)); float edge=step(.02,max(max(distance(A,X),distance(A,Y)),max(distance(A,Z),distance(A,V2)))); vec3 rc=A.rgb*A.rgb*1.1; c=mix(c,rc*(uSun*.6+uSky+.12),A.a*uBorders*max(edge,.34*step(b,.7))); }
  if(uBrush.w>.5){ float r=length(vW.xz-uBrush.xy)/uBrush.z; float px=d/uFocal/uBrush.z; float ring=smoothstep(px*2.2,px*1.,abs(r-1.)); float fill=step(r,1.)*.13*step(b,.5); c=mix(c,uBrushCol,max(ring,fill)); }
  o_=done(haze(c,vW)); }` });
export const groundDepth = () => mat({ name: 'groundDepth', v: `void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y*=uVex; gl_Position=roll(w); }`, f: 'void main(){ o_=vec4(1.); }', side: THREE.DoubleSide });
export const waterMaterial = (fade) => mat({ name: 'water', u: { uFade: fade }, v: `in vec4 aP; out vec3 vW; out float vD,vI,vH; void main(){ vec4 w=modelMatrix*vec4(aP.xyz,1.); vD=aP.w; w.y*=uVex; vW=w.xyz; vI=fateAt(w.xz).r; vH=warmth(w.xyz); gl_Position=roll(w); }`, f: `in vec3 vW; in float vD,vI,vH; uniform float uFade; void main(){
  float b=bayer(); if(uFade<b) discard; float dist=length(vW-uCam); float px=dist/uFocal; float ds=max(1.,px*3.);
  float a=smoothstep(0.,.9*ds,vD)*.36+.62+smoothstep(1.,5.,vD/ds)*.3; vec3 V=(uCam-vW)/dist; a=max(max(a,1.-V.y),smoothstep(1.2,3.5,px)*step(0.,vD)); float ice=smoothstep(.62,.8,vI+(texture(uTex,vW.xz/90.).g-.5)*.3); a=max(a,ice); if(vD<-.6*ds||a<b*.96+.02) discard;
  float s=exp2(floor(log2(max(dist*24./uFocal,1.)))); vec2 q=vW.xz/s; float t=uTime; vec2 g=floor(q*3.)/3.;
  float w1=texture(uTex,(g+vec2(t*.35,t*.21))/19.).r, w2=texture(uTex,(g.yx-vec2(t*.27,-t*.18))/23.).b; float w=w1*.6+w2*.4;
  vec3 deep=vec3(.016,.105,.30), shal=vec3(.045,.42,.60); float m=clamp(vD/(9.+px*5.),0.,1.); m=floor(m*4.+b)/4.; vec3 alb=mix(shal,deep,m); alb*=.86+.4*step(.55,w)*uDetail; alb=mix(alb,vec3(.42,.60,.70)*(.85+.3*texture(uTex,vW.xz/17.).g),ice);
  vec3 n=normalize(vec3((w1-.5)*.5*uDetail,1.,(w2-.5)*.5*uDetail)); vec3 c=lit(alb*1.15,n,vW,1.)+alb*FIRELIGHT*vH*2.;
  float fr=pow(1.-max(V.y,0.),4.); c=mix(c,uFog.rgb+uSky*.25,fr*.55*step(.001,uFogMax)); vec3 R=reflect(-V,n); float sp=pow(max(dot(R,normalize(uBulb-vW)),0.),90.); c+=uSun*step(.35+.4*b,sp*(.6+w))*.4;
  float foam=step(vD,(.22+.2*sin(t*1.3+w*7.))*min(ds,3.))*step(.42,w); c=mix(c,(uSky+uSun)*.7,(1.-ice)*foam*.8*uDetail*(1.-smoothstep(1.,2.5,px)));
  if(uBrush.w>.5){ float r=length(vW.xz-uBrush.xy)/uBrush.z, p2=px/uBrush.z; c=mix(c,uBrushCol,max(smoothstep(p2*2.2,p2,abs(r-1.)),step(r,1.)*.13*step(b,.5))); }
  o_=done(haze(c,vW)); }` });

// Plants and rocks: one instanced mesh per kind. a0 = position + scale, a1 = turn, rank, colour, phase.
const PROP_V = (depth) => `in vec4 aN,aC,a0,a1; ${depth ? '' : 'out vec3 vW,vN,vC,vL; out float vLeaf,vNear,vH; out vec4 vF;'} void main(){
  float need=log2(max(uZoom,1.))-1., vis=smoothstep(-.35,.35,a1.y+a1.w*.5-.25-need+(uZoom<1.02?9.:0.)); vec3 base=vec3(a0.x,a0.y*uVex,a0.z); float dist=length(base-uCam);
#ifdef GRASS
  vis=1.-smoothstep(uGrass*.65,uGrass,dist+a1.w*uGrass*.2); vis*=step(uZoom,1.6);
#endif
  float s=a0.w*uZoom*vis; float c=cos(a1.x),k=sin(a1.x); vec3 p=position; float leaf=aC.a; float sw=uWind*sin(uTime*1.7+a1.w*20.+base.x*.05)*.035*p.y*step(.3,leaf); vec3 q=vec3(p.x*c-p.z*k+sw,p.y,p.x*k+p.z*c)*s;
  ${depth ? '' : `float C=a1.z; vec3 tint=vec3(floor(C/65536.),mod(floor(C/256.),256.),mod(C,256.))/255.; vC=mix(aC.rgb,tint*aC.rgb*1.25,step(.3,leaf)); vN=vec3(aN.x*c-aN.z*k,aN.y,aN.x*k+aN.z*c); vW=base+q; vL=p*a0.w; vLeaf=leaf; vNear=dist; vF=fateAt(base.xz); vH=warmth(vW);`}
  gl_Position=vis<.02?vec4(2.,2.,2.,1.):roll(vec4(base+q,1.)); }`;
export const propMaterial = (grass) => { const m = mat({ name: 'prop', side: grass ? THREE.DoubleSide : THREE.FrontSide, v: PROP_V(false), f: `in vec3 vW,vN,vC,vL; in float vLeaf,vNear,vH; in vec4 vF; void main(){
  vec3 n=normalize(vN);
#ifdef GRASS
  n=normalize(vec3(n.x*.25,1.,n.z*.25)); vec4 t=vec4(.5);
#else
  vec4 t=texel(vL,n,vNear/max(uZoom,1.),bayer());
#endif
  float w=vLeaf>.6?t.a:t.g; vec3 alb=vC*vC*(1.+(w-.5)*(vLeaf>.6?1.5:.7)*uDetail); alb=weathered(alb,n,vF,w); vec3 c=lit(alb,n,vW,1.)+alb*FIRELIGHT*vH; if(vLeaf>.6) c+=alb*uSun*.1; o_=done(haze(c,vW)); }` }); if (grass) m.defines = { GRASS: 1 }; return m; };
// Plants read their corners from the textures of plants.js. a2: first texel, number of corners, how much it sheds in autumn.
// uSeason: how far the leaves have turned, how far they have fallen, how fresh the green is.
const PLANT_V = (depth) => `in vec4 a0,a1,a2; uniform highp sampler2D uForm; uniform sampler2D uPaint; ${depth ? '' : 'out vec3 vW,vN,vC,vL; out float vLeaf,vNear,vH; out vec4 vF;'} void main(){
  int n=int(a2.y); float need=log2(max(uZoom,1.))-1., vis=smoothstep(-.35,.35,a1.y+a1.w*.5-.25-need+(uZoom<1.02?9.:0.)); if(gl_VertexID>=n||vis<.02){ gl_Position=vec4(2.,2.,2.,1.); return; }
  int i=int(a2.x)+gl_VertexID; ivec2 t=ivec2(i&2047,i>>11); vec4 A=texelFetch(uForm,t,0),C=texelFetch(uPaint,t,0); float leaf=C.a,own=fract(a1.w*37.7),late=own*.55; vec3 p=A.xyz;
  if(leaf>.8&&a2.z>0.){ float gone=smoothstep(late,late+.45,uSeason.y)*a2.z, h=fract(sin(float(gl_VertexID/3)*12.9898+a1.w*78.233)*43758.5453); if(h<gone){ gl_Position=vec4(2.,2.,2.,1.); return; } }
  vec3 base=vec3(a0.x,a0.y*uVex,a0.z); float s=a0.w*uZoom*vis,c=cos(a1.x),k=sin(a1.x),sw=uWind*sin(uTime*1.7+a1.w*20.+base.x*.05)*.035*p.y*step(.3,leaf); vec3 q=vec3(p.x*c-p.z*k+sw,p.y,p.x*k+p.z*c)*s;
  ${depth ? '' : `float K=a1.z; vec3 tint=vec3(floor(K/65536.),mod(floor(K/256.),256.),mod(K,256.))/255.; if(leaf>.8){ float turn=smoothstep(late,late+.45,uSeason.x)*min(1.,a2.z*1.4); vec3 au=own<.34?vec3(.86,.55,.14):own<.72?vec3(.82,.33,.12):vec3(.62,.36,.18); tint=mix(tint,au,turn*.88); tint=mix(tint,tint*vec3(1.08,1.12,.8)+vec3(.05,.07,0.),uSeason.z*a2.z); } vC=mix(C.rgb,tint*C.rgb*1.25,step(.3,leaf));
  vec3 nr=vec3(floor(A.w/65536.),mod(floor(A.w/256.),256.),mod(A.w,256.))/127.-1.; vN=vec3(nr.x*c-nr.z*k,nr.y,nr.x*k+nr.z*c); vW=base+q; vL=p*a0.w; vLeaf=leaf; vNear=length(base-uCam); vF=fateAt(base.xz); vH=warmth(vW);`}
  gl_Position=roll(vec4(base+q,1.)); }`;
export const plantMaterial = (u) => mat({ name: 'plant', u, v: PLANT_V(false), f: `in vec3 vW,vN,vC,vL; in float vLeaf,vNear,vH; in vec4 vF; void main(){ vec3 n=normalize(vN); vec4 t=texel(vL,n,vNear/max(uZoom,1.),bayer()); float w=vLeaf>.6?t.a:t.g; vec3 alb=vC*vC*(1.+(w-.5)*(vLeaf>.6?1.5:.7)*uDetail); alb=weathered(alb,n,vF,w); vec3 c=lit(alb,n,vW,1.)+alb*FIRELIGHT*vH; if(vLeaf>.6) c+=alb*uSun*.1; o_=done(haze(c,vW)); }` });
export const plantDepth = (u) => mat({ name: 'plantDepth', u, v: PLANT_V(true), f: 'void main(){ o_=vec4(1.); }', side: THREE.DoubleSide });
export const propDepth = () => mat({ name: 'propDepth', v: PROP_V(true), f: 'void main(){ o_=vec4(1.); }', side: THREE.DoubleSide });

// Houses, walls, crops, boats. a2 = banner colour, height reached while building, window phase, soot.
const BUILD_V = (depth) => `in vec4 aN,aC,a0,a1,a2; ${depth ? '' : 'out vec3 vW,vN,vC,vL; out float vNear,vH,vLit,vKind; out vec4 vF;'} vec3 rgb(float C){ return vec3(floor(C/65536.),mod(floor(C/256.),256.),mod(C,256.))/255.; } void main(){
  float need=log2(max(uZoom,1.))-1., vis=smoothstep(-.35,.35,a1.y+a1.w*.5-.25-need+(uZoom<1.02?9.:0.)); vec3 base=vec3(a0.x,a0.y*uVex,a0.z), p=position, n=aN.xyz; float code=aC.a; p.y=min(p.y,a2.y);
  if(code>.55&&code<.65){ float t=uTime*.7*uWind+a1.w*6.3,c=cos(t),k=sin(t); p.y-=7.6; p.xy=vec2(p.x*c-p.y*k,p.x*k+p.y*c); n.xy=vec2(n.x*c-n.y*k,n.x*k+n.y*c); p.y+=7.6; }
  if(code>.95) p.x+=sin(uTime*1.6+base.x*.3+p.x*.6)*.09*p.y*uWind;
  float s=a0.w*pow(uZoom,.84)*vis,c=cos(a1.x),k=sin(a1.x); vec3 q=vec3(p.x*c-p.z*k,p.y,p.x*k+p.z*c)*s;
  ${depth ? '' : `vC=aC.rgb; if(code>.95||(code>.1&&code<.3)) vC*=rgb(a1.z)*1.08; else if(code>.3&&code<.5) vC*=rgb(a2.x)*1.12; vLit=step(.7,code)*step(code,.9)*step(a2.z,uLamps); vKind=code; vN=vec3(n.x*c-n.z*k,n.y,n.x*k+n.z*c); vW=base+q; vL=p*a0.w; vNear=length(base-uCam); vF=fateAt(base.xz); vF.b=max(vF.b*.4,a2.w); vH=warmth(vW);`}
  gl_Position=vis<.02?vec4(2.,2.,2.,1.):roll(vec4(base+q,1.)); }`;
export const buildMaterial = () => mat({ name: 'build', v: BUILD_V(false), f: `in vec3 vW,vN,vC,vL; in float vNear,vH,vLit,vKind; in vec4 vF; void main(){ vec3 n=normalize(vN); vec4 t=texel(vL*1.4,n,vNear/max(uZoom,1.),bayer()); float w=vKind>.1&&vKind<.3?t.a:t.r; vec3 alb=vC*vC*(1.+(w-.5)*.75*uDetail); alb=weathered(alb,n,vF,w); vec3 c=lit(alb,n,vW,1.)+alb*FIRELIGHT*vH; c=mix(c,vec3(1.75,.95,.34)*(.75+.35*t.b),vLit); o_=done(haze(c,vW)); }` });
export const buildDepth = () => mat({ name: 'buildDepth', v: BUILD_V(true), f: 'void main(){ o_=vec4(1.); }', side: THREE.DoubleSide });

export const skyMaterial = (u) => mat({ name: 'sky', depthWrite: false, u, v: `out vec3 vD; uniform mat4 uInv; void main(){ vec4 a=uInv*vec4(position.xy,1.,1.); vD=a.xyz/a.w-uCam; gl_Position=vec4(position.xy,1.,1.); }`, f: `in vec3 vD; uniform vec3 uZen,uHor; uniform float uInside,uNight; 
  float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  void main(){ vec3 d=normalize(vD); float up=clamp(d.y,0.,1.); vec3 L=normalize(uBulb-uCam); float g=max(dot(d,L),0.);
  vec3 inn=mix(uHor,uZen,pow(up,.55)); inn+=uGlow*(pow(g,6.)*.9+pow(g,60.)*1.2);
  if(uNight>.01){ vec3 q=d*70.; vec3 id=floor(q); float s=h3(id); vec3 o=fract(q)-.5; float tw=.6+.4*sin(uTime*2.+s*90.); inn+=vec3(.9,.86,.7)*step(.985,s)*step(length(o),.22)*uNight*tw*smoothstep(.02,.25,up); }
  vec3 outn=vec3(.0012,.0035,.0075)+uGlow*vec3(.55,.5,.4)*(pow(g,5.)*.10+pow(g,24.)*.16); o_=done(mix(outn,inn,uInside)); }` });

// Cardboard, table and other plain things in the basement. Three bulbs, no world shadows.
export const roomMaterial = (u) => mat({ name: 'room', u, side: THREE.DoubleSide, v: `in vec4 aN,aC; out vec3 vW,vN,vL; out vec4 vC; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*aN.xyz); vC=aC; vL=position; gl_Position=projectionMatrix*viewMatrix*w; }`, f: `in vec3 vW,vN,vL; in vec4 vC; uniform vec4 uLamp[3]; uniform vec3 uLampCol[3]; uniform vec3 uMoon; uniform float uUnit,uRoomFog; void main(){
  vec3 n=normalize(vN); vec3 V=uCam-vW; if(dot(n,V)<0.) n=-n; float b=bayer(); vec3 L=vec3(0.); for(int i=0;i<3;i++){ vec3 d=uLamp[i].xyz-vW; float l=length(d)/uUnit; float q=max(dot(n,d/(l*uUnit)),0.)*.9+.1; q=floor(q*11.+b)/11.; L+=uLampCol[i]*q/(.95+l*l*.5); } L+=uMoon*(max(dot(n,normalize(vec3(-.6,.55,.35))),0.)+.35);
  float s=vL.y*0.+1.; vec3 a=abs(n); vec2 uv=a.y>max(a.x,a.z)*.8?vL.xz:a.x>a.z?vL.zy:vL.xy; float t=vC.a>.5?textureLod(uTex,uv*vec2(.9,3.4),0.).b:textureLod(uTex,uv*vec2(.6,3.),0.).g; vec3 alb=vC.rgb*vC.rgb*(1.+(t-.5)*(vC.a>.5?.13:.35)*s);
  vec3 c=alb*L; if(uRoomFog>0.){ vec3 h=haze(c,vW); c=mix(c,h,uRoomFog)*(1.-.97*uUnder); } o_=done(c); }` });
export const glowMaterial = (u) => mat({ name: 'glow', u, blend: THREE.AdditiveBlending, depthWrite: false, v: `out vec2 vP; uniform float uSize; void main(){ vP=position.xy; vec4 c=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*uSize; gl_Position=projectionMatrix*c; }`, f: `in vec2 vP; uniform vec3 uCol; void main(){ float r=length(vP); if(r>1.) discard; float a=pow(1.-r,3.)*.75; a=floor(a*24.+bayer())/24.; o_=vec4(uCol*a,1.); }` });
export const coneMaterial = (u) => mat({ name: 'cone', u, blend: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, v: `out float vH; out vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vH=position.y; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, f: `in float vH; in vec3 vW; uniform vec3 uCol; void main(){ float a=.13*smoothstep(.05,.8,vH); a=floor(a*40.+bayer())/40.; o_=vec4(uCol*a,1.); }` });
export const bulbMaterial = (u) => mat({ name: 'bulb', u, v: `in vec4 aN; out vec3 vN,vV; out float vY; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*aN.xyz); vV=uCam-w.xyz; vY=position.y; gl_Position=projectionMatrix*viewMatrix*w; }`, f: `in vec3 vN,vV; in float vY; uniform vec3 uCol; uniform float uOn; void main(){ vec3 n=normalize(vN),v=normalize(vV); float c=max(dot(n,v),0.); vec3 glass=mix(vec3(.16,.17,.19),vec3(.05,.055,.065),c); vec3 hot=mix(uCol*.75,vec3(1.35,1.2,.86)*max(uCol.r,.2),smoothstep(.2,.9,c)); float hl=step(.93,dot(n,normalize(v+vec3(.55,.5,0.)))); vec3 k=mix(glass,hot,uOn)+hl*vec3(.5); o_=done(k); }` });

export const postMaterial = (u) => mat({ name: 'post', u, depthTest: false, depthWrite: false, v: `out vec2 vP; void main(){ vP=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`, f: `in vec2 vP; uniform sampler2D uSrc; uniform vec2 uSize; uniform float uVig,uFadeOut; void main(){ ivec2 p=ivec2(vP*uSize); vec3 c=texelFetch(uSrc,p,0).rgb; ivec2 q=p&3; const float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); float b=(m[q.x+q.y*4]+.5)/16.-.5;
  vec2 e=vP-.5; c*=1.-dot(e,e)*uVig; float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,1.12); float lv=mix(26.,150.,uCrisp); c=floor(c*lv+.5+b*.9)/lv; o_=vec4(c*uFadeOut,1.); }` });

// Living bodies. Bones come as three texels each from one float texture; a1.y is where an instance's bones start.
// a2: four colours that tint parts by slot. a3.x: which groups of parts this one wears.
const ACTOR_V = (depth) => `in vec4 aN,aC,a0,a1,a2,a3; in vec4 aB; uniform highp sampler2D uBones; ${depth ? '' : 'out vec3 vW,vN,vC,vL; out float vNear,vH; out vec4 vF;'} vec3 rgb(float C){ return vec3(floor(C/65536.),mod(floor(C/256.),256.),mod(C,256.))/255.; }
vec4 tex(int i){ return texelFetch(uBones,ivec2(i&1023,i>>10),0); }
void main(){ int g=int(aN.w); if(g>0&&((g<16?int(a3.x)>>g:int(a3.y)>>(g-16))&1)==0){ gl_Position=vec4(2.,2.,2.,1.); return; }
  int s=int(a1.y), A=s+int(aB.x)*3, B=s+int(aB.y)*3; float w=aB.z/255.; vec4 r0=mix(tex(B),tex(A),w), r1=mix(tex(B+1),tex(A+1),w), r2=mix(tex(B+2),tex(A+2),w); vec4 P=vec4(position,1.); vec3 p=vec3(dot(r0,P),dot(r1,P),dot(r2,P));
  float c=cos(a1.x),k=sin(a1.x); vec3 q=vec3(p.x*c-p.z*k,p.y,p.x*k+p.z*c)*a0.w; vec3 W=vec3(a0.x,a0.y*uVex,a0.z)+q;
  ${depth ? '' : `vec3 n=aN.xyz/127.; n=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n)); int sl=int(aC.a); vC=aC.rgb/255.; if(sl==1) vC*=rgb(a2.x)*1.02; else if(sl==2) vC*=rgb(a2.y)*1.02; else if(sl==3) vC*=rgb(a2.z)*1.02; else if(sl==4) vC*=rgb(a2.w)*1.02; vN=vec3(n.x*c-n.z*k,n.y,n.x*k+n.z*c); vW=W; vL=position*a1.z; vNear=length(W-uCam)/a0.w; vF=fateAt(a0.xz)*vec4(.35,1.,.0,0.); vH=warmth(W);`}
  gl_Position=roll(vec4(W,1.)); }`;
export const actorMaterial = (u) => mat({ name: 'actor', u, v: ACTOR_V(false), f: `in vec3 vW,vN,vC,vL; in float vNear,vH; in vec4 vF; void main(){ vec3 n=normalize(vN); vec4 t=texel(vL,n,vNear,bayer()); vec3 alb=vC*vC*(1.+(t.a*.6+t.r*.4-.5)*.5*uDetail); alb=weathered(alb,n,vF,t.r); vec3 c=lit(alb,n,vW,1.-.92*uUnder)+alb*(FIRELIGHT*vH+(uSun*.05+uSky*.12)*(1.-uUnder)); o_=done(haze(c,vW)); }` });
// The living as super senses show them: through walls, warm, brighter at the rim.
export const senseMaterial = (u) => mat({ name: 'sense', u, blend: THREE.AdditiveBlending, depthTest: false, depthWrite: false, v: ACTOR_V(false), f: `in vec3 vW,vN,vC,vL; in float vNear,vH; in vec4 vF; void main(){ vec3 n=normalize(vN),v=normalize(uCam-vW); float d=length(uCam-vW), r=1.-abs(dot(n,v)); float a=(.3+.7*r*r+.4*smoothstep(20.,90.,d))*(1.-smoothstep(200.,320.,d)); a=floor(a*7.+bayer())/7.; o_=vec4(mix(vec3(1.,.56,.16),vec3(1.,.85,.5),r)*a*uSense,1.); }` });
export const actorDepth = (u) => mat({ name: 'actorDepth', u, v: ACTOR_V(true), f: 'void main(){ o_=vec4(1.); }', side: THREE.DoubleSide });

// Sparks, smoke, dust. a0 = place and size, a1 = colour and strength, a2 = glows by itself?, turn, roundness.
export const moteMaterial = () => mat({ name: 'mote', side: THREE.DoubleSide, v: `in vec4 a0,a1,a2; out vec2 vP; out vec4 vC; out vec3 vW; out float vG,vR; void main(){ vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),T=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); float c=cos(a2.y),s=sin(a2.y); vec2 p=vec2(position.x*c-position.y*s,position.x*s+position.y*c); vP=position.xy; vC=a1; vG=a2.x; vR=a2.z; float near=length(a0.xyz-uCam); vW=a0.xyz+(R*p.x+T*p.y)*min(a0.w,near*.035+.02); gl_Position=roll(vec4(vW,1.)); }`, f: `in vec2 vP; in vec4 vC; in vec3 vW; in float vG,vR; void main(){ float d=mix(max(abs(vP.x),abs(vP.y)),length(vP),vR); float a=vC.a*(1.-smoothstep(.55,1.,d)*vR); if(d>1.||a<=bayer()) discard; vec3 alb=vC.rgb*vC.rgb; vec3 c=vG>.5?alb*vG*1.3:alb*(uSky*1.3+uSun*.75+uFlash+FIRELIGHT*warmth(vW)*.6); o_=done(haze(c,vW)); }` });
// Rain and snow, all on the graphics chip. Five areas: around the camera and under up to four clouds.
export const rainMaterial = (u) => mat({ name: 'rain', u, side: THREE.DoubleSide, v: `in vec4 a0; uniform vec4 uArea[5],uFall[5]; out float vA,vS; void main(){ int i=a0.w<.42?0:1+int((a0.w-.42)*6.89); i=min(i,4); vec4 A=uArea[i],F=uFall[i]; float snow=F.w,on=step(fract(a0.w*57.),A.w); vec2 u=a0.xy*2.-1.; vec2 xz; if(i==0) xz=uCam.xz+mod(u*A.z-uCam.xz+A.z,2.*A.z)-A.z; else { float l=max(abs(u.x),abs(u.y))/max(length(u),1e-3); xz=A.xy+u*l*A.z; }
  float H=F.x-F.y,v=mix(1.,.16,snow),t=uTime*v*(i==0?15.:H*.9)+a0.z*H; float y=F.x-mod(t,H); vec2 slant=vec2(.16,.07)*(1.-snow); xz+=slant*(y-F.y); if(snow>.5) xz+=vec2(sin(uTime*1.3+a0.z*40.),cos(uTime*1.1+a0.x*40.))*.35*F.z; vec3 P=vec3(xz.x,y,xz.y),D=normalize(vec3(slant.x,1.,slant.y)),V=uCam-P; float dist=length(V); vec3 S=normalize(cross(D,V)); float w=max(F.z*mix(.011,.045,snow),dist/uFocal*mix(.55,.8,snow)),h=mix(F.z*.42,w,snow); P+=S*position.x*w+D*position.y*h; vA=on*mix(.72,.95,snow)*(1.-smoothstep(.75,1.,dist/(i==0?A.z*1.4:1e6))); vS=snow; gl_Position=on<.5?vec4(2.,2.,2.,1.):roll(vec4(P,1.)); }`, f: `in float vA,vS; void main(){ if(vA<=bayer()) discard; o_=done(mix(vec3(.42,.55,.68),vec3(.9,.95,1.),vS)*(uSky*1.6+uSun*.45+uFlash)); }` });
export const funnelMaterial = (u) => mat({ name: 'funnel', u, side: THREE.DoubleSide, v: `uniform vec4 uAt; uniform vec2 uBig; out vec2 vP; out vec3 vW; void main(){ float h=position.y,r=(.10+.9*pow(h,1.7))*uBig.x,a=position.x*6.28318; vec2 o=vec2(sin(uTime*1.3+h*3.),cos(uTime*1.1+h*2.6))*uBig.x*.55*h; vW=uAt.xyz+vec3(cos(a)*r+o.x,h*uBig.y,sin(a)*r+o.y); vP=vec2(position.x,h); gl_Position=roll(vec4(vW,1.)); }`, f: `in vec2 vP; in vec3 vW; uniform vec4 uAt; void main(){ float t=texture(uTex,vec2(vP.x*2.-uTime*.55-vP.y*1.6,vP.y*.7+uTime*.12)).r; float a=(.62+.5*t)*uAt.w*(1.-vP.y*.35); if(a<=bayer()) discard; o_=done(haze(mix(vec3(.05,.045,.045),vec3(.22,.20,.19),t)*(uSky*1.7+uSun*.6+uFlash),vW)); }` });
export const waveMaterial = (u) => mat({ name: 'wave', u, side: THREE.DoubleSide, v: `uniform vec4 uAt; uniform vec3 uBig; out vec2 vP; out vec3 vW; void main(){ float a=position.x*6.28318,k=position.y; float prof=k<.5?smoothstep(0.,.5,k):pow(1.-(k-.5)*2.,.6); float r=uAt.w+(k-.5)*uBig.y+prof*uBig.y*.12; float wob=1.+.12*sin(a*9.+uTime*2.)+.08*sin(a*23.-uTime*3.); vW=vec3(uAt.x+cos(a)*r,uAt.y+prof*uBig.x*wob-.3,uAt.z+sin(a)*r); vP=vec2(position.x,prof); gl_Position=roll(vec4(vW,1.)); }`, f: `in vec2 vP; in vec3 vW; uniform vec3 uBig; void main(){ float t=texture(uTex,vec2(vP.x*40.,vP.y*.8-uTime*.35)).r; float a=(.5+.5*vP.y)*uBig.z; if(a<=bayer()) discard; vec3 alb=mix(vec3(.03,.24,.42),vec3(.75,.88,.95),smoothstep(.62,.95,vP.y*.75+t*.4)); o_=done(haze(alb*(uSky*1.3+uSun*.8),vW)); }` });
// Two thin rays from the eyes. aH: 0 the red glow, 1 the white core.
export const beamMaterial = () => mat({ name: 'beam', side: THREE.DoubleSide, blend: THREE.AdditiveBlending, depthWrite: false, v: `in float aH; out float vH; void main(){ vH=aH; gl_Position=roll(vec4(position,1.)); }`, f: `in float vH; void main(){ float k=.8+.2*sin(uTime*60.); o_=vec4(mix(vec3(1.,.13,.05),vec3(1.,.8,.55),vH)*k,1.); }` });
// Trees, rocks and houses that left the ground. uKind 1 reads the building codes, 0 the leaf share.
export const looseMaterial = (u) => mat({ name: 'loose', u, v: `in vec4 aN,aC; uniform vec3 uTint,uFlag; uniform float uKind; out vec3 vW,vN,vC,vL; out float vNear,vH; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*aN.xyz; float c=aC.a; vC=aC.rgb; if(uKind>.5){ if(c>.1&&c<.3) vC*=uTint*1.08; else if(c>.3&&c<.5) vC*=uFlag*1.12; } else if(c>.3) vC*=uTint*1.25; vL=position; vNear=length(vW-uCam); vH=warmth(vW); gl_Position=roll(w); }`, f: `in vec3 vW,vN,vC,vL; in float vNear,vH; void main(){ vec3 n=normalize(vN); vec4 t=texel(vL,n,vNear,bayer()); vec3 alb=vC*vC*(1.+(t.r-.5)*.8*uDetail); o_=done(haze(lit(alb,n,vW,1.-.9*uUnder)+alb*FIRELIGHT*vH,vW)); }` });
// The bench of the workshop: painted wood and card in a pool of lamplight.
export const benchMaterial = () => mat({ name: 'bench', side: THREE.DoubleSide, v: `in vec4 aN,aC; out vec3 vW,vN,vL; out vec4 vC; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*aN.xyz); vC=aC; vL=position; gl_Position=roll(w); }`, f: `in vec3 vW,vN,vL; in vec4 vC; void main(){ vec3 n=normalize(vN); if(dot(n,uCam-vW)<0.) n=-n; vec3 a=abs(n); vec2 uv=a.y>max(a.x,a.z)*.8?vL.xz:a.x>a.z?vL.zy:vL.xy; float t=textureLod(uTex,uv*vec2(.7,3.2),0.).g; vec3 alb=vC.rgb*vC.rgb*(1.+(t-.5)*.3); float r=length(vW.xz-vec2(-.1,.1)), pool=mix(.13,1.,1./(1.+r*r*.16))*mix(.45,1.,smoothstep(-2.6,-1.4,vW.z)); vec3 c=lit(alb,n,vW,1.)*pool; if(vC.a>.5) c=vec3(2.6,2.1,1.35); o_=done(c); }` });
// The same with an edge that still glows where the beam went through (aN.w marks it).
export const slabMaterial = (u) => mat({ name: 'slab', u, v: `in vec4 aN,aC; uniform vec3 uTint,uFlag; uniform float uKind; out vec3 vW,vN,vC,vL; out float vNear,vH,vHot; void main(){ vHot=step(.5,aN.w); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*aN.xyz; float c=aC.a; vC=aC.rgb; if(uKind>.5){ if(c>.1&&c<.3) vC*=uTint*1.08; else if(c>.3&&c<.5) vC*=uFlag*1.12; } else if(c>.3) vC*=uTint*1.25; vL=position; vNear=length(vW-uCam); vH=warmth(vW); gl_Position=roll(w); }`, f: `in vec3 vW,vN,vC,vL; in float vNear,vH,vHot; uniform float uHot; void main(){ vec3 n=normalize(vN); vec4 t=texel(vL,n,vNear,bayer()); vec3 alb=vC*vC*(1.+(t.r-.5)*.8*uDetail); o_=done(haze(lit(alb,n,vW,1.-.9*uUnder)+alb*FIRELIGHT*vH+vec3(1.9,.5,.08)*vHot*uHot*(.45+t.r),vW)); }` });
// Blood on the ground: a flat patch with a ragged rim. a0: place and size, a1: slope and number, a2: colour and age.
export const stainMaterial = () => mat({ name: 'stain', depthWrite: false, side: THREE.DoubleSide, v: `in vec4 a0,a1,a2; out vec2 vP; out vec3 vW,vN,vC; out float vA,vR; void main(){ vec3 n=normalize(vec3(a1.x*uVex,a1.y,a1.z*uVex)),t=normalize(cross(n,vec3(0.,0.,1.))),b=cross(n,t); vP=position.xz; vR=a1.w; vA=a2.w; vN=n; vC=a2.rgb; vW=vec3(a0.x,a0.y*uVex,a0.z)+(t*position.x+b*position.z)*a0.w*smoothstep(-.05,.5,a2.w)*1.15+n*(.03+.0025*length(a0.xyz-uCam)); gl_Position=roll(vec4(vW,1.)); }`, f: `in vec2 vP; in vec3 vW,vN,vC; in float vA,vR; void main(){ float r=length(vP),a=atan(vP.y,vP.x),e=.62+.16*sin(a*3.+vR)+.12*sin(a*5.-vR*1.7)+.1*sin(a*9.+vR*2.3); if(r>e||bayer()<smoothstep(55.,75.,vA)) discard; float dry=smoothstep(0.,30.,vA); vec3 alb=vC*vC*mix(.62,.26,dry)*(.7+.5*smoothstep(e,e*.4,r)); o_=done(haze(lit(alb,vN,vW,1.-.9*uUnder),vW)); }` });
// Furniture under the ground: lit by fire alone, except the gates. a1: turn, crystal colour, stands outside?, slope of the floor.
const DEEP_V = (depth) => `in vec4 aN,aC,a0,a1; ${depth ? '' : 'out vec3 vW,vN,vC,vL; out float vNear,vH,vCode,vOut;'} void main(){ float s=a0.w*(a1.z>.5?pow(uZoom,.84):1.), c=cos(a1.x),k=sin(a1.x); vec3 p=position; p.y-=p.z*a1.w; vec3 q=vec3(p.x*c-p.z*k,p.y,p.x*k+p.z*c)*s, B=vec3(a0.x,a0.y*uVex,a0.z); ${depth ? '' : 'vC=aC.rgb; vCode=aC.a; if(vCode>.3&&vCode<.7){ float C=a1.y; vC*=vec3(floor(C/65536.),mod(floor(C/256.),256.),mod(C,256.))/255.; } vN=vec3(aN.x*c-aN.z*k,aN.y,aN.x*k+aN.z*c); vW=B+q; vL=p*a0.w; vNear=length(vW-uCam); vOut=a1.z; vH=warmth(vW);'} gl_Position=roll(vec4(B+q,1.)); }`;
export const deepMaterial = () => mat({ name: 'deep', v: DEEP_V(false), f: `in vec3 vW,vN,vC,vL; in float vNear,vH,vCode,vOut; void main(){ vec3 n=normalize(vN); vec4 t=texel(vL*1.3,n,vNear,bayer()); vec3 alb=vC*vC*(1.+(t.g-.5)*.7*uDetail); vec3 c=lit(alb,n,vW,mix(.06,1.,vOut))+alb*FIRELIGHT*vH*(.75+.25*n.y); if(vCode>.7) c=vC*vC*(1.7+.35*sin(uTime*13.+vW.x*7.)); else if(vCode>.3){ float g=.32+.14*sin(uTime*.9+vW.x*.7+vW.z); vec3 V=normalize(uCam-vW); c+=alb*g*(1.+2.*pow(1.-abs(dot(n,V)),2.)); } o_=done(haze(c,vW)); }` });
export const deepDepth = () => mat({ name: 'deepDepth', v: DEEP_V(true), f: 'void main(){ o_=vec4(1.); }', side: THREE.DoubleSide });
export const boltMaterial = (u) => mat({ name: 'bolt', u, side: THREE.DoubleSide, blend: THREE.AdditiveBlending, depthWrite: false, v: `void main(){ gl_Position=roll(vec4(position,1.)); }`, f: `uniform float uPow; void main(){ o_=vec4(vec3(.85,.92,1.)*uPow,1.); }` });
