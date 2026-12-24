// Renderer: everything is drawn small, dithered to few tones, and enlarged by the browser with hard pixels.
import * as THREE from 'three';
import { U, skyMaterial, postMaterial } from './shaders.js';
import { detailTexture, cloudTexture } from './textures.js';
import { pixelSize } from '../save/settings.js';
import { Lenses } from './lens.js';
THREE.ColorManagement.enabled = false;
const tri = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); return g; };
export class Gfx {
  constructor(canvas) {
    this.canvas = canvas; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false; r.setPixelRatio(1);
    this.cam = new THREE.PerspectiveCamera(42, 1, 0.1, 1000); this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
    this.skyU = { uInv: { value: new THREE.Matrix4() }, uZen: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() }, uInside: { value: 0 }, uNight: { value: 0 }, uVoid: { value: 0 }, uMilky: { value: 0 } };
    this.sky = new THREE.Mesh(tri(), skyMaterial(this.skyU)); this.sky.frustumCulled = false;
    this.postU = { uSrc: { value: this.rt.texture }, uSize: { value: new THREE.Vector2(4, 4) }, uVig: { value: 0.55 }, uFadeOut: { value: 1 }, uWells: { value: 0 } }; this.wells = new Lenses(); this.postU.uWell = { value: this.wells.out.at }; this.postU.uWarp = { value: this.wells.out.warp };
    this.post = new THREE.Mesh(tri(), postMaterial(this.postU)); this.post.frustumCulled = false;
    U.uTex.value = detailTexture(); U.uNoise.value = cloudTexture(); this.lines = 450; this.pixels = 'normal'; this.touch = matchMedia('(pointer: coarse)').matches; this.scaleDown = 1; this.shadowCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10); this.setShadow(1024); this.shadowAge = 99; this.lastFocus = new THREE.Vector3(1e9, 0, 0); this.lastExtent = 0; this.resize();
  }
  setShadow(size) {
    if (this.sm) { this.sm.depthTexture.dispose(); this.sm.dispose(); this.sm = null; } this.shadowSize = size; U.uShadowInfo.value.w = size ? 1 : 0; if (!size) return;
    const d = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; d.compareFunction = null; this.sm = new THREE.WebGLRenderTarget(size, size, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); U.uShadow.value = d; this.shadowAge = 99;
  }
  resize() {
    const dpr = window.devicePixelRatio || 1, W = Math.max(1, Math.round(window.innerWidth * dpr)), H = Math.max(1, Math.round(window.innerHeight * dpr)), short = Math.min(W, H);
    const base = pixelSize('normal', short, this.lines), want = pixelSize(this.pixels, short, this.lines) * this.scaleDown, px = Math.max(1, want < 3.2 ? Math.round(want * 2) / 2 : Math.round(want)), w = Math.max(2, Math.ceil(W / px)), h = Math.max(2, Math.ceil(H / px)); this.px = px; const crisp = this.pixels === 'ultra' ? 1 : this.pixels === 'fine' ? 0.45 : 0, samples = this.pixels === 'ultra' && px === 1 ? (this.touch ? 2 : 4) : 0; U.uCrisp.value = crisp; if (samples !== this.rt.samples) { this.rt.dispose(); this.rt.samples = samples; } this.ratio = Math.pow(Math.min(1, px / base), 0.72); if (w === this.w && h === this.h && this.cssW === W) { this.lod = this.focal * this.ratio; return; }
    this.w = w; this.h = h; this.cssW = W; this.rt.setSize(w, h); this.r.setSize(w, h, false); this.canvas.style.imageRendering = px % 1 ? 'auto' : ''; this.canvas.style.width = `${w * px / dpr}px`; this.canvas.style.height = `${h * px / dpr}px`; this.postU.uSize.value.set(w, h);
    this.cam.aspect = w / h; this.cam.fov = w < h ? 54 : 42; this.cam.updateProjectionMatrix(); this.focal = h / (2 * Math.tan(this.cam.fov * Math.PI / 360)); U.uFocal.value = this.focal; this.lod = this.focal * this.ratio;
  }
  // Another angle of view for a while; 0 goes back to the god's.
  lens(fov) { const c = this.cam; c.fov = fov || (this.w < this.h ? 54 : 42); this.focal = this.h / (2 * Math.tan(c.fov * Math.PI / 360)); U.uFocal.value = this.focal; this.lod = this.focal * this.ratio; c.updateProjectionMatrix(); }
  // focus: point looked at, extent: half width covered. draw(cam) must render casters with depth materials.
  shadows(focus, extent, low, high, draw, every) {
    if (!this.sm) return; const L = new THREE.Vector3().copy(U.uBulb.value).sub(focus).normalize(); if (L.y < 0.2) { L.y = 0.2; L.normalize(); }
    this.shadowAge++; const moved = this.lastFocus.distanceTo(focus) > extent * 0.04 || Math.abs(extent / (this.lastExtent || 1) - 1) > 0.08; if (this.shadowAge < every && !moved && !this.shadowDirty) return; this.shadowAge = 0; this.shadowDirty = false; this.lastFocus.copy(focus); this.lastExtent = extent;
    const c = this.shadowCam, reach = extent * 1.5 + (high - low) + 50; c.left = c.bottom = -extent; c.right = c.top = extent; c.near = 0; c.far = reach * 2; c.updateProjectionMatrix(); c.position.copy(focus).addScaledVector(L, reach); c.up.set(0, 0, 1); if (Math.abs(L.z) > 0.95) c.up.set(0, 1, 0); c.lookAt(focus); c.updateMatrixWorld();
    const texel = 2 * extent / this.shadowSize, inv = c.matrixWorldInverse, p = new THREE.Vector3(0, 0, 0).applyMatrix4(inv), sx = p.x - Math.round(p.x / texel) * texel, sy = p.y - Math.round(p.y / texel) * texel; c.position.add(new THREE.Vector3(sx, sy, 0).applyQuaternion(c.quaternion)); c.updateMatrixWorld();
    U.uShadowM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uShadowInfo.value.set(texel * 1.6, 1 / this.shadowSize, texel * 1.5 / (reach * 2), 1); this.r.setRenderTarget(this.sm); this.r.clear(true, true, false); draw(c);
  }
  // draw(cam, sky): sky() fills what is still empty, so its shader never runs behind the ground.
  frame(draw) {
    const r = this.r; this.cam.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(this.cam.matrixWorld); this.skyU.uInv.value.multiplyMatrices(this.cam.matrixWorld, this.cam.projectionMatrixInverse);
    r.setRenderTarget(this.rt); r.clear(false, true, false); draw(this.cam, () => r.render(this.sky, this.flat)); this.postU.uWells.value = this.wells.project(this.cam, this.w, this.h).n; r.setRenderTarget(null); r.render(this.post, this.flat);
  }
}
