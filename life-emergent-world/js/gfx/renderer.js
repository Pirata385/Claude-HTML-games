// WebGL2 renderer, PS2-era look: low internal resolution upscaled without smoothing, faceted Gouraud-coloured
// low-poly geometry, tiny nearest-filtered textures, fog, ordered dithering. The planet mesh is static; per-cell
// simulation fields arrive as three RGBA32F textures read with texelFetch(gl_VertexID). Nothing drawn here
// feeds back into the simulation.
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});

  // Map modes: id, label, unit, legend range. Colours are derived only from simulated fields.
  const MODES = [
    { id: 'visual', label: 'Visual' },
    { id: 'temp', label: 'Temperatura', unit: '°C', min: -60, max: 60, stops: ['#1a0b4a', '#2a3fa8', '#3f8fd8', '#9fd8ec', '#eef6e6', '#b8dc78', '#f3c13a', '#e5521c', '#7a0a1a'] },
    { id: 'pres', label: 'Pressão', unit: '× média', min: 0.3, max: 1.1, stops: ['#1d0b38', '#5b2a86', '#a24d9e', '#e67f83', '#fbd19b', '#fffbe0'] },
    { id: 'umid', label: 'Umidade relativa', unit: '%', min: 0, max: 120, stops: ['#3b2410', '#8c5a24', '#d9b26a', '#e9f0d8', '#7cc6c9', '#1f7aa8', '#0c2f6b'] },
    { id: 'chuva', label: 'Precipitação', unit: 'mm/dia', min: 0, max: 30, log: true, stops: ['#2a2218', '#5c4a2c', '#8f8b52', '#5fae7e', '#3aa0c8', '#2b4fb3', '#3a1f8c'] },
    { id: 'agua', label: 'Água líquida', unit: 'm', min: 0, max: 8000, log: true, stops: ['#4a3a2a', '#8a7a5a', '#7fc3d6', '#2f86c0', '#14478f', '#071a45'] },
    { id: 'gelo', label: 'Gelo e neve', unit: 'kg/m²', min: 0, max: 1e6, log: true, stops: ['#3a3026', '#6c665c', '#a9c4d6', '#dfeef7', '#ffffff'] },
    { id: 'relevo', label: 'Relevo', unit: 'm', min: -8000, max: 8000, stops: ['#06123a', '#16418a', '#4d8fc4', '#a8d3e6', '#c8b98a', '#9a7448', '#6b4a33', '#b9b1a8', '#ffffff'] },
    { id: 'geo', label: 'Calor interno', unit: 'W/m²', min: 0.01, max: 10, logabs: true, stops: ['#0d0d12', '#3a1430', '#7a1f2b', '#c2401f', '#f08a24', '#ffe08a'] },
    { id: 'insol', label: 'Luz da estrela', unit: 'W/m²', min: 0, max: 1, rel: true, stops: ['#05050c', '#25204a', '#6b4b7a', '#c27a6a', '#f2c46b', '#fffbe8'] },
    { id: 'vento', label: 'Vento', unit: 'm/s', min: 0, max: 30, stops: ['#0b1726', '#1f4a6e', '#3f8f9c', '#97c97f', '#f2d16b', '#f08a3c', '#c0392b'] },
    { id: 'nuvens', label: 'Nuvens', unit: '%', min: 0, max: 100, stops: ['#0b1a33', '#2c4f7a', '#7b98b8', '#c9d6e3', '#ffffff'] },
  ];

  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function paletteRow(stops, out, row) {
    for (let x = 0; x < 256; x++) {
      const t = x / 255 * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(t)), f = t - k;
      const a = hex(stops[k]), b = hex(stops[k + 1]), o = (row * 256 + x) * 4;
      for (let c = 0; c < 3; c++) out[o + c] = Math.round(a[c] + (b[c] - a[c]) * f);
      out[o + 3] = 255;
    }
  }
  // Colour of a star from its temperature (Tanner Helland's fit to blackbody colours).
  function starColor(T) {
    const t = T / 100; let r, g, b;
    if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
    else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
    const c = (v) => Math.max(0, Math.min(255, v)) / 255;
    return [c(r), c(g), c(b)];
  }

  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
layout(location=0) in vec3 aPos;
uniform mat4 uVP; uniform sampler2D uF0; uniform sampler2D uF1; uniform sampler2D uF2;
uniform int uTexW; uniform float uExag; uniform float uR;
vec4 f0; vec4 f1; vec4 f2;
void fetch(){ ivec2 c = ivec2(gl_VertexID % uTexW, gl_VertexID / uTexW); f0 = texelFetch(uF0, c, 0); f1 = texelFetch(uF1, c, 0); f2 = texelFetch(uF2, c, 0); }
`;
  const VS_TERRAIN = HEAD + `
uniform int uMode; uniform sampler2D uPal; uniform float uNModes; uniform float uP0; uniform float uS0;
out vec3 vW; out vec3 vC; out float vData;
float lg(float v, float a, float b){ return log(1.0 + max(v, 0.0)) / log(1.0 + b); }
void main(){
  fetch();
  float bed = f0.x, water = f0.y, ice = f0.z, T = f0.w;
  bool cont = f2.z >= 0.0;
  float surf = bed + ice / 917.0 + (uMode == 0 ? 0.0 : water / 1000.0);
  vec3 p = aPos * (1.0 + uExag * surf / uR);
  vW = p; vData = uMode == 0 ? 0.0 : 1.0;
  gl_Position = uVP * vec4(p, 1.0);
  vec3 col;
  if (uMode == 0) {
    vec3 basalt = vec3(0.20, 0.185, 0.175), granite = vec3(0.52, 0.42, 0.33), peak = vec3(0.60, 0.58, 0.56);
    col = cont ? mix(granite, peak, smoothstep(1200.0, 5500.0, bed)) : mix(basalt, vec3(0.32, 0.28, 0.25), smoothstep(-500.0, 3000.0, bed));
    col *= 1.0 - 0.38 * clamp((water - 20.0) / 600.0, 0.0, 1.0);
    col = mix(col, vec3(0.86, 0.91, 0.95), clamp(ice / 80.0, 0.0, 1.0));
    col = mix(col, vec3(1.0, 0.35, 0.08), smoothstep(700.0, 1200.0, T));
  } else {
    float t;
    if (uMode == 1) t = (T - 273.15 + 60.0) / 120.0;
    else if (uMode == 2) t = (f1.w / uP0 - 0.3) / 0.8;
    else if (uMode == 3) t = f1.y / 1.2;
    else if (uMode == 4) t = lg(f1.z * 86400.0, 0.0, 30.0);
    else if (uMode == 5) t = lg(water / 1000.0, 0.0, 8000.0);
    else if (uMode == 6) t = lg(ice, 0.0, 1e6);
    else if (uMode == 7) t = (bed + 8000.0) / 16000.0;
    else if (uMode == 8) t = (log(abs(f2.z)) / log(10.0) + 2.0) / 3.0;
    else if (uMode == 9) t = f2.w / uS0;
    else if (uMode == 10) t = length(f2.xy) / 30.0;
    else t = f1.x;
    col = texture(uPal, vec2(clamp(t, 0.0, 1.0), (float(uMode) + 0.5) / uNModes)).rgb;
  }
  vC = col;
}`;
  const FS_LIT = `#version 300 es
precision highp float;
in vec3 vW; in vec3 vC; in float vData;
uniform vec3 uSun; uniform vec3 uEye; uniform vec3 uFog; uniform float uFogK; uniform float uAmb; uniform sampler2D uDetail;
out vec4 o;
void main(){
  vec3 up = normalize(vW);
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, up) < 0.0) n = -n;
  float day = smoothstep(-0.12, 0.12, dot(up, uSun));
  float lit = uAmb + (1.0 - uAmb) * max(dot(n, uSun), 0.0) * day;
  lit = mix(lit, 0.55 + 0.45 * lit, vData);
  vec3 a = abs(up);
  float d = (texture(uDetail, vW.yz * 22.0).r * a.x + texture(uDetail, vW.xz * 22.0).r * a.y + texture(uDetail, vW.xy * 22.0).r * a.z) / (a.x + a.y + a.z);
  vec3 c = vC * (0.86 + 0.28 * d * (1.0 - vData * 0.7)) * lit;
  float dist = length(vW - uEye);
  c = mix(c, uFog * (0.15 + 0.85 * day), 1.0 - exp(-uFogK * dist * dist));
  o = vec4(c, 1.0);
}`;
  const VS_WATER = HEAD + `
out vec3 vW; out float vDepth; out float vIce; out float vT;
void main(){
  fetch();
  float bed = f0.x, depth = f0.y / 1000.0, ice = f0.z;
  float r = depth > 0.08 ? 1.0 + uExag * (bed + depth + ice / 917.0) / uR : 1.0 + uExag * bed / uR - 0.003;
  vec3 p = aPos * r; vW = p; vDepth = depth; vIce = ice; vT = f0.w;
  gl_Position = uVP * vec4(p, 1.0);
}`;
  const FS_WATER = `#version 300 es
precision highp float;
in vec3 vW; in float vDepth; in float vIce; in float vT;
uniform vec3 uSun; uniform vec3 uEye; uniform vec3 uFog; uniform float uFogK; uniform float uAmb;
out vec4 o;
void main(){
  if (vDepth < 0.08) discard;
  vec3 up = normalize(vW);
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, up) < 0.0) n = -n;
  vec3 v = normalize(uEye - vW);
  float day = smoothstep(-0.12, 0.12, dot(up, uSun));
  vec3 deep = vec3(0.02, 0.10, 0.22), shallow = vec3(0.10, 0.38, 0.48);
  vec3 c = mix(shallow, deep, 1.0 - exp(-vDepth / 700.0));
  c = mix(c, vec3(0.34, 0.30, 0.22), smoothstep(340.0, 420.0, vT) * 0.6);
  float iceC = clamp(vIce / 80.0, 0.0, 1.0);
  c = mix(c, vec3(0.80, 0.88, 0.94), iceC);
  float lit = uAmb + (1.0 - uAmb) * max(dot(n, uSun), 0.0) * day;
  float spec = pow(max(dot(n, normalize(uSun + v)), 0.0), 60.0) * day * (1.0 - iceC);
  float fres = pow(1.0 - max(dot(up, v), 0.0), 3.0);
  c = c * lit + vec3(1.0, 0.95, 0.85) * spec * 0.9 + uFog * fres * 0.35 * day;
  float dist = length(vW - uEye);
  c = mix(c, uFog * (0.15 + 0.85 * day), 1.0 - exp(-uFogK * dist * dist));
  o = vec4(c, mix(0.72, 0.95, clamp(vDepth / 300.0, 0.0, 1.0)));
}`;
  const VS_CLOUD = HEAD + `
uniform float uAlt;
out vec3 vW; out float vA;
void main(){ fetch(); vec3 p = aPos * (1.0 + uExag * uAlt / uR); vW = p; vA = f1.x; gl_Position = uVP * vec4(p, 1.0); }`;
  // Cloud cover is the simulated cloud fraction; a 3D value-noise threshold turns it into patches whose
  // covered share matches that fraction (purely visual, no tiling).
  const FS_CLOUD = `#version 300 es
precision highp float;
in vec3 vW; in float vA;
uniform vec3 uSun; uniform float uAmb; uniform float uDrift;
out vec4 o;
float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec3 up = normalize(vW), q = up * 7.0 + vec3(uDrift, 0.0, 0.0);
  float n = 0.5 * vn(q) + 0.3 * vn(q * 2.3) + 0.2 * vn(q * 5.1);
  n = clamp((n - 0.5) * 2.2 + 0.5, 0.0, 1.0);
  float al = smoothstep(-0.07, 0.07, vA * 0.9 - n) * (0.45 + 0.5 * vA);
  if (al < 0.03) discard;
  float day = smoothstep(-0.15, 0.2, dot(up, uSun));
  vec3 c = vec3(0.96, 0.97, 1.0) * (uAmb * 0.7 + (1.0 - uAmb) * day) * (0.82 + 0.18 * n);
  o = vec4(c, al);
}`;
  const VS_ATM = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uVP; uniform float uScale;
out vec3 vW;
void main(){ vW = aPos * uScale; gl_Position = uVP * vec4(vW, 1.0); }`;
  const FS_ATM = `#version 300 es
precision highp float;
in vec3 vW; uniform vec3 uEye; uniform vec3 uSun; uniform vec3 uCol; uniform float uK;
out vec4 o;
void main(){
  vec3 n = normalize(vW), v = normalize(uEye - vW);
  float rim = 1.0 - abs(dot(n, v));
  float day = smoothstep(-0.35, 0.35, dot(n, uSun));
  float g = pow(rim, 2.2) * uK * (0.08 + 0.92 * day);
  o = vec4(uCol * g, 1.0);
}`;
  const VS_POINT = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aCol;
uniform mat4 uVP; uniform float uSize;
out vec4 vC;
void main(){ vC = aCol; gl_Position = uVP * vec4(aPos, 1.0); gl_PointSize = uSize * aCol.a; }`;
  const FS_POINT = `#version 300 es
precision highp float; in vec4 vC; out vec4 o; void main(){ o = vec4(vC.rgb, 1.0); }`;
  const VS_SUN = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uVP; uniform vec3 uCenter; uniform vec3 uRight; uniform vec3 uUp; uniform float uSize;
out vec2 vUV;
void main(){ vUV = aPos.xy; gl_Position = uVP * vec4(uCenter + (uRight * aPos.x + uUp * aPos.y) * uSize, 1.0); }`;
  const FS_SUN = `#version 300 es
precision highp float; in vec2 vUV; uniform vec3 uCol; out vec4 o;
void main(){ float r = length(vUV); float core = smoothstep(0.32, 0.26, r); float glow = pow(max(0.0, 1.0 - r), 3.0) * 0.8;
  o = vec4(mix(uCol * glow, vec3(1.0, 0.98, 0.92), core), 1.0); }`;
  const VS_LINE = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aCol;
uniform mat4 uVP; out vec4 vC;
void main(){ vC = aCol; gl_Position = uVP * vec4(aPos, 1.0); }`;
  const FS_LINE = `#version 300 es
precision highp float; in vec4 vC; out vec4 o; void main(){ o = vC; }`;
  const VS_POST = `#version 300 es
layout(location=0) in vec3 aPos; out vec2 vUV;
void main(){ vUV = aPos.xy * 0.5 + 0.5; gl_Position = vec4(aPos.xy, 0.0, 1.0); }`;
  const FS_POST = `#version 300 es
precision highp float;
in vec2 vUV; uniform sampler2D uTex; uniform vec2 uSize; uniform float uLevels; out vec4 o;
const float B[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main(){
  vec3 c = texture(uTex, vUV).rgb;
  ivec2 px = ivec2(vUV * uSize) % 4;
  float t = (B[px.y * 4 + px.x] + 0.5) / 16.0 - 0.5;
  c = floor(c * uLevels + 0.5 + t) / uLevels;
  vec2 q = vUV - 0.5; c *= 1.0 - dot(q, q) * 0.35;
  o = vec4(c, 1.0);
}`;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, powerPreference: 'high-performance' });
      if (!gl) throw new Error('WebGL2 indisponível neste navegador.');
      this.gl = gl;
      this.resScale = 360; this.exag = 25; this.fogK = 1; this.mode = 0; this.showClouds = true; this.showWind = false;
      const P = (v, f) => L.gl.program(gl, v, f);
      this.pTerrain = P(VS_TERRAIN, FS_LIT); this.pWater = P(VS_WATER, FS_WATER); this.pCloud = P(VS_CLOUD, FS_CLOUD);
      this.pAtm = P(VS_ATM, FS_ATM); this.pPoint = P(VS_POINT, FS_POINT); this.pSun = P(VS_SUN, FS_SUN);
      this.pLine = P(VS_LINE, FS_LINE); this.pPost = P(VS_POST, FS_POST);
      // tiny procedural detail texture (64×64, nearest): R = rock grain, G = cloud puffs
      const det = new Uint8Array(64 * 64 * 4), rng = new L.RNG('detalhe'), nz = new L.Noise3(rng);
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
        const a = x / 64 * Math.PI * 2, b = y / 64 * Math.PI * 2, o = (y * 64 + x) * 4;
        det[o] = 128 + 110 * nz.fbm(Math.cos(a) * 2, Math.sin(a) * 2, Math.cos(b) * 2 + Math.sin(b) * 0.5, 3);
        det[o + 1] = Math.max(0, Math.min(255, 128 + 200 * nz.fbm(Math.cos(a) * 1.2 + 9, Math.sin(a) * 1.2, Math.sin(b) * 1.2 + Math.cos(b), 4)));
        det[o + 2] = 0; det[o + 3] = 255;
      }
      this.detail = L.gl.texture(gl, 64, 64, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST, det);
      const pal = new Uint8Array(256 * MODES.length * 4);
      MODES.forEach((m, i) => paletteRow(m.stops || ['#000000', '#ffffff'], pal, i));
      this.pal = L.gl.texture(gl, 256, MODES.length, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, pal);
      gl.bindTexture(gl.TEXTURE_2D, this.pal);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      // full-screen triangle and sun quad
      this.quad = this.buffer(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]));
      this.sunQuad = this.buffer(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]));
      this.lineBuf = gl.createBuffer(); this.lineCount = 0; this.windBuf = gl.createBuffer(); this.windCount = 0;
      this.fbo = null; this.grid = null; this.fieldsReady = false;
      this.makeStars('ceu');
    }
    buffer(data, target) {
      const gl = this.gl, b = gl.createBuffer();
      gl.bindBuffer(target || gl.ARRAY_BUFFER, b); gl.bufferData(target || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return b;
    }

    // grid: the 'ready' message grid; R: planet radius in metres (for the vertical exaggeration)
    setGrid(grid, seed, R) {
      const gl = this.gl;
      this.grid = grid; this.planetR = R || 6.371e6;
      this.f0 = new Float32Array(grid.n * 4);
      if (this.vao) { gl.deleteVertexArray(this.vao); gl.deleteBuffer(this.posBuf); gl.deleteBuffer(this.idxBuf); }
      this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
      this.posBuf = this.buffer(grid.pos);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      this.idxBuf = this.buffer(grid.tris, gl.ELEMENT_ARRAY_BUFFER);
      gl.bindVertexArray(null);
      this.nIdx = grid.tris.length;
      for (const t of this.fieldTex || []) gl.deleteTexture(t);
      this.fieldTex = [0, 1, 2].map(() => L.gl.texture(gl, grid.texW, grid.texH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST));
      this.fieldsReady = false;
      this.makeStars(seed);
      // local east/north per wind sample
      const n = grid.sampleCount; this.basis = new Float32Array(n * 6);
      for (let i = 0; i < n; i++) {
        const x = grid.pos[3 * i], y = grid.pos[3 * i + 1], z = grid.pos[3 * i + 2], h = Math.hypot(x, y) || 1e-6;
        const ex = -y / h, ey = x / h;
        this.basis.set([ex, ey, 0, -z * ey, z * ex, x * ey - y * ex], i * 6);
      }
      this.lineVao = this.dynVao(this.lineBuf); this.windVao = this.dynVao(this.windBuf);
    }
    // star field from the world seed (the same sky every time the world is opened)
    makeStars(seed) {
      const gl = this.gl;
      const rng = new L.RNG((seed || 'ceu') + ':estrelas'), ns = 1600, sp = new Float32Array(ns * 7);
      for (let i = 0; i < ns; i++) {
        let x = rng.normal(), y = rng.normal(), z = rng.normal(); const r = Math.hypot(x, y, z) / 60;
        const c = starColor(3000 + Math.pow(rng.next(), 1.6) * 12000), b = 0.25 + 0.75 * Math.pow(rng.next(), 3);
        sp.set([x / r, y / r, z / r, c[0] * b, c[1] * b, c[2] * b, rng.next() < 0.06 ? 2 : 1], i * 7);
      }
      if (this.starVao) { gl.deleteVertexArray(this.starVao); gl.deleteBuffer(this.starBuf); }
      this.starVao = gl.createVertexArray(); gl.bindVertexArray(this.starVao);
      this.starBuf = this.buffer(sp);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
      gl.bindVertexArray(null);
      this.nStars = ns;
    }
    dynVao(buf) {
      const gl = this.gl, v = gl.createVertexArray();
      gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
      gl.bindVertexArray(null);
      return v;
    }

    // f32: snapshot from the simulation (three RGBA planes of texW×texH)
    setFields(f32) {
      const gl = this.gl, g = this.grid, plane = g.texW * g.texH * 4;
      for (let k = 0; k < 3; k++) {
        gl.bindTexture(gl.TEXTURE_2D, this.fieldTex[k]);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, g.texW, g.texH, gl.RGBA, gl.FLOAT, f32, k * plane);
      }
      this.f0.set(f32.subarray(0, g.n * 4));
      this.fieldsReady = true;
      this.buildWind(f32);
    }
    surfR(f32, i, withWater) {
      const o = 4 * i, R = this.planetR;
      return 1 + this.exag * (f32[o] + f32[o + 2] / 917 + (withWater ? f32[o + 1] / 1000 : 0)) / R;
    }
    buildWind(f32) {
      const g = this.grid, n = g.sampleCount, plane = g.texW * g.texH * 4, out = new Float32Array(n * 14), B = this.basis;
      const lift = 1 + this.exag * 9000 / this.planetR;
      for (let i = 0; i < n; i++) {
        const u = f32[2 * plane + 4 * i], v = f32[2 * plane + 4 * i + 1], s = Math.hypot(u, v);
        const k = 0.0045 * Math.min(s, 30) / (s || 1);
        const x = g.pos[3 * i], y = g.pos[3 * i + 1], z = g.pos[3 * i + 2];
        const dx = (B[6 * i] * u + B[6 * i + 3] * v) * k, dy = (B[6 * i + 1] * u + B[6 * i + 4] * v) * k, dz = (B[6 * i + 2] * u + B[6 * i + 5] * v) * k;
        const a = Math.min(1, 0.25 + s / 15);
        out.set([x * lift, y * lift, z * lift, 0.5, 0.75, 0.9, 0.15, (x + dx) * lift, (y + dy) * lift, (z + dz) * lift, 1, 1, 0.9, a], i * 14);
      }
      const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.windBuf); gl.bufferData(gl.ARRAY_BUFFER, out, gl.DYNAMIC_DRAW);
      this.windCount = n * 2;
    }
    // Selection outline (cell polygon) and brush circle, lifted slightly above the surface.
    setSelection(cell, brushRad) {
      const g = this.grid, pts = [];
      this.selCell = cell; this.selRad = brushRad;
      if (g && cell != null && cell >= 0) {
        const r = (this.fieldsReady ? this.surfR(this.f0, cell, this.mode !== 0) : 1.02) + 0.002;
        const s = g.polyStart[cell], e = g.polyStart[cell + 1];
        for (let k = s; k <= e; k++) { const q = k < e ? k : s; pts.push([g.poly[3 * q] * r, g.poly[3 * q + 1] * r, g.poly[3 * q + 2] * r, 1, 0.92, 0.35, 1]); if (k > s && k < e) pts.push(pts[pts.length - 1]); }
        if (brushRad > 0) {
          const x = g.pos[3 * cell], y = g.pos[3 * cell + 1], z = g.pos[3 * cell + 2], h = Math.hypot(x, y) || 1e-6;
          const ex = [-y / h, x / h, 0], nn = [-z * ex[1], z * ex[0], x * ex[1] - y * ex[0]], rr = 1 + this.exag * 6000 / this.planetR;
          for (let k = 0; k <= 64; k++) {
            const a = k / 64 * Math.PI * 2, c = Math.cos(brushRad), sn = Math.sin(brushRad);
            const p = [x * c + (ex[0] * Math.cos(a) + nn[0] * Math.sin(a)) * sn, y * c + (ex[1] * Math.cos(a) + nn[1] * Math.sin(a)) * sn, z * c + (ex[2] * Math.cos(a) + nn[2] * Math.sin(a)) * sn];
            const v = [p[0] * rr, p[1] * rr, p[2] * rr, 0.45, 0.95, 1, 0.9];
            pts.push(v); if (k > 0 && k < 64) pts.push(v);
          }
        }
      }
      const out = new Float32Array(pts.length * 7); pts.forEach((p, i) => out.set(p, i * 7));
      const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf); gl.bufferData(gl.ARRAY_BUFFER, out, gl.DYNAMIC_DRAW);
      this.lineCount = pts.length;
    }

    resize() {
      const gl = this.gl, c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.max(1, Math.round(c.clientWidth * dpr)), H = Math.max(1, Math.round(c.clientHeight * dpr));
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const ih = this.resScale > 0 ? Math.min(this.resScale, H) : H, iw = Math.max(1, Math.round(ih * W / H));
      if (!this.fbo || this.fbo.w !== iw || this.fbo.h !== ih) {
        if (this.fbo) { gl.deleteFramebuffer(this.fbo.f); gl.deleteTexture(this.fbo.t); gl.deleteRenderbuffer(this.fbo.d); }
        const t = L.gl.texture(gl, iw, ih, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
        gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, iw, ih);
        const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
        this.fbo = { f, t, d, w: iw, h: ih };
      }
      return W / H;
    }

    // view: {sun:[x,y,z], atm:{P0,pCO2,pCH4,aerosol}, starTemp, starSize}
    render(cam, view) {
      const gl = this.gl, aspect = this.resize();
      cam.update(aspect);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo.f);
      gl.viewport(0, 0, this.fbo.w, this.fbo.h);
      gl.clearColor(0.004, 0.006, 0.014, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const VP = cam.viewProj, sun = view.sun, eye = cam.eye;
      const atm = atmosphereLook(view.atm || {});
      // stars and the star (sky), drawn without depth writes
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      if (this.starVao) {
        gl.useProgram(this.pPoint.p); gl.uniformMatrix4fv(this.pPoint.u.uVP, false, VP); gl.uniform1f(this.pPoint.u.uSize, 1);
        gl.bindVertexArray(this.starVao); gl.drawArrays(gl.POINTS, 0, this.nStars);
      }
      {
        const c = [sun[0] * 60, sun[1] * 60, sun[2] * 60];
        let rx = sun[1], ry = -sun[0], rz = 0; const rl = Math.hypot(rx, ry) || 1; rx /= rl; ry /= rl;
        const ux = sun[1] * rz - sun[2] * ry, uy = sun[2] * rx - sun[0] * rz, uz = sun[0] * ry - sun[1] * rx;
        gl.useProgram(this.pSun.p); const u = this.pSun.u;
        gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uCenter, c); gl.uniform3f(u.uRight, rx, ry, rz); gl.uniform3f(u.uUp, ux, uy, uz);
        gl.uniform1f(u.uSize, view.starSize || 3); gl.uniform3fv(u.uCol, starColor(view.starTemp || 5772));
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.sunQuad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disable(gl.BLEND);
      }
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      if (this.grid && this.fieldsReady) {
        const bindFields = (pr) => {
          const u = pr.u;
          gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1i(u.uTexW, this.grid.texW); gl.uniform1f(u.uExag, this.exag); gl.uniform1f(u.uR, this.planetR);
          for (let k = 0; k < 3; k++) { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, this.fieldTex[k]); gl.uniform1i(u['uF' + k], k); }
        };
        const lightU = (u, amb) => {
          gl.uniform3fv(u.uSun, sun); gl.uniform3fv(u.uEye, eye); if (u.uFog) gl.uniform3fv(u.uFog, atm.col);
          if (u.uFogK) gl.uniform1f(u.uFogK, 0.012 * atm.k * this.fogK); gl.uniform1f(u.uAmb, amb);
        };
        gl.bindVertexArray(this.vao);
        // terrain (or data map)
        gl.useProgram(this.pTerrain.p); bindFields(this.pTerrain); const ut = this.pTerrain.u;
        gl.uniform1i(ut.uMode, this.mode); gl.uniform1f(ut.uNModes, MODES.length); gl.uniform1f(ut.uP0, view.atm.P0 || 1e5); gl.uniform1f(ut.uS0, view.S0 || 1361);
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.pal); gl.uniform1i(ut.uPal, 3);
        gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.detail); gl.uniform1i(ut.uDetail, 4);
        lightU(ut, 0.09);
        gl.drawElements(gl.TRIANGLES, this.nIdx, gl.UNSIGNED_INT, 0);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        if (this.mode === 0) {
          gl.useProgram(this.pWater.p); bindFields(this.pWater); lightU(this.pWater.u, 0.08);
          gl.drawElements(gl.TRIANGLES, this.nIdx, gl.UNSIGNED_INT, 0);
        }
        if (this.showClouds && this.mode === 0) {
          gl.depthMask(false);
          gl.useProgram(this.pCloud.p); bindFields(this.pCloud); const uc = this.pCloud.u;
          gl.uniform1f(uc.uAlt, 9000); gl.uniform3fv(uc.uSun, sun); gl.uniform1f(uc.uAmb, 0.05); gl.uniform1f(uc.uDrift, view.drift || 0);
          gl.drawElements(gl.TRIANGLES, this.nIdx, gl.UNSIGNED_INT, 0);
          gl.depthMask(true);
        }
        // atmosphere rim (back faces of a larger shell, additive)
        if (atm.k > 0.01) {
          gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.cullFace(gl.FRONT);
          gl.useProgram(this.pAtm.p); const ua = this.pAtm.u;
          gl.uniformMatrix4fv(ua.uVP, false, VP); gl.uniform1f(ua.uScale, 1 + atm.thick); gl.uniform3fv(ua.uEye, eye); gl.uniform3fv(ua.uSun, sun);
          gl.uniform3fv(ua.uCol, atm.col); gl.uniform1f(ua.uK, atm.k);
          gl.drawElements(gl.TRIANGLES, this.nIdx, gl.UNSIGNED_INT, 0);
          gl.cullFace(gl.BACK); gl.depthMask(true);
        }
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.CULL_FACE);
        if ((this.showWind || this.mode === 10) && this.windCount) {
          gl.useProgram(this.pLine.p); gl.uniformMatrix4fv(this.pLine.u.uVP, false, VP);
          gl.bindVertexArray(this.windVao); gl.drawArrays(gl.LINES, 0, this.windCount);
        }
        if (this.lineCount) {
          gl.disable(gl.DEPTH_TEST);
          gl.useProgram(this.pLine.p); gl.uniformMatrix4fv(this.pLine.u.uVP, false, VP);
          gl.bindVertexArray(this.lineVao); gl.drawArrays(gl.LINES, 0, this.lineCount);
          gl.enable(gl.DEPTH_TEST);
        }
        gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
      }
      // upscale to the screen without smoothing, with ordered dithering
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(this.pPost.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fbo.t); gl.uniform1i(this.pPost.u.uTex, 0);
      gl.uniform2f(this.pPost.u.uSize, this.fbo.w, this.fbo.h); gl.uniform1f(this.pPost.u.uLevels, 48);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // Intersect a screen point with the planet (unit sphere approximation). Returns a unit vector or null.
    pick(cam, clientX, clientY) {
      const r = this.canvas.getBoundingClientRect();
      const nx = ((clientX - r.left) / r.width) * 2 - 1, ny = 1 - ((clientY - r.top) / r.height) * 2;
      const { o, d } = cam.ray(nx, ny);
      const b = o[0] * d[0] + o[1] * d[1] + o[2] * d[2], c = o[0] * o[0] + o[1] * o[1] + o[2] * o[2] - 1, disc = b * b - c;
      if (disc < 0) return null;
      const t = -b - Math.sqrt(disc);
      if (t < 0) return null;
      const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], l = Math.hypot(...p);
      return [p[0] / l, p[1] / l, p[2] / l];
    }
  }

  // Sky colour and thickness from the simulated atmosphere: Rayleigh blue grows with pressure; methane haze
  // (when CH₄ is abundant relative to CO₂) tints orange; volcanic aerosol greys it; very thick CO₂ yellows it.
  function atmosphereLook(a) {
    const pb = (a.P0 || 0) / 1e5;
    if (pb < 1e-3) return { col: [0, 0, 0], k: 0, thick: 0.02 };
    let col = [0.33, 0.58, 1.0];
    const haze = a.pCH4 > 1e-4 * 1e5 && a.pCH4 > 0.1 * (a.pCO2 || 0) ? Math.min(1, a.pCH4 / 1e5 * 200) : 0;
    const mix = (c, t) => { col = col.map((v, i) => v + (c[i] - v) * t); };
    mix([1.0, 0.62, 0.28], haze * 0.8);
    mix([0.95, 0.86, 0.6], Math.min(1, Math.max(0, Math.log10(pb) - 0.5) / 1.5));
    mix([0.75, 0.72, 0.66], Math.min(0.7, (a.aerosol || 0) * 2));
    const k = Math.min(1.6, 0.3 + 0.7 * Math.log10(1 + pb * 3));
    return { col, k, thick: 0.03 + 0.03 * Math.min(1, Math.log10(1 + pb)) };
  }

  L.Renderer = Renderer;
  L.MAP_MODES = MODES;
  L.starColor = starColor;
  L.atmosphereLook = atmosphereLook;
})(typeof self !== 'undefined' ? self : globalThis);
