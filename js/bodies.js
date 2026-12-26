import * as THREE from 'three';
import { makeHeight, loadHgz } from './terrain.js';
import * as S from './shaders.js';
import { SHAPES } from './places.js';
import * as MAPS from './maps.js';
import { skyUniforms } from './sky.js';
import { BODIES, AU, PC, G, D, ME, RE, MJ, RJ, RS, MS, jd, planetPos, moonPos, orbit, ecl2eq, dirRD } from './solar.js';

export const Q = { grid: 32, split: 2.3, cache: 320, workers: 2, tex: 1, steps: 8 };   // quality, set at start-up
const V3 = THREE.Vector3;
export const seedOf = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- shared resources
const TL = new THREE.TextureLoader();
const texCache = new Map();
export let aniso = 4;
export function tex(name, srgb = 0, wrap = 1) {
  if (texCache.has(name)) return texCache.get(name);
  const t = TL.load('tex/' + name + (/\.\w+$/.test(name) ? '' : '.jpg'), undefined, undefined, () => console.warn('missing texture', name));
  t.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; if (name.startsWith('m_')) t.wrapT = THREE.RepeatWrapping; t.anisotropy = name.startsWith('m_') ? 8 : aniso; texCache.set(name, t); return t;
}
export function dropTex(name) { const t = texCache.get(name); if (t) { t.dispose(); texCache.delete(name); } }
export const detail = (() => {           // tiling noise: r = height, g,b = slope
  const n = 256, a = new Float32Array(n * n), r = rng(7);
  for (let o = 4, w = 1; o <= 128; o *= 2, w *= .7) {
    const g = Float32Array.from({ length: o * o }, () => r() - .5), s = o / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x * s, v = y * s, X = u | 0, Y = v | 0; let p = u - X, q = v - Y; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q); const X1 = (X + 1) % o, Y1 = (Y + 1) % o;
      a[y * n + x] += w * ((g[Y * o + X] * (1 - p) + g[Y * o + X1] * p) * (1 - q) + (g[Y1 * o + X] * (1 - p) + g[Y1 * o + X1] * p) * q);
    }
  }
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = y * n + x, h = a[k], c = v => Math.max(0, Math.min(255, 127.5 + v * 255));
    d[k * 4] = c(h * .42); d[k * 4 + 1] = c((a[y * n + (x + 1) % n] - a[y * n + (x + n - 1) % n]) * 2.2); d[k * 4 + 2] = c((a[(y + 1) % n * n + x] - a[(y + n - 1) % n * n + x]) * 2.2); d[k * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
const flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); flat.needsUpdate = true;
const flatH = new THREE.DataTexture(new Uint16Array([0]), 1, 1, THREE.RedFormat, THREE.HalfFloatType); flatH.needsUpdate = true;

function sphereGeo(nx, ny) {              // z-up unit sphere with the attributes the ground shader expects
  const p = [], ex = [], ix = [];
  for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { const a = Math.PI * (y / ny - .5), b = 2 * Math.PI * (x / nx - .5), c = Math.cos(a); const v = [c * Math.cos(b), c * Math.sin(b), Math.sin(a)]; p.push(...v); ex.push(...v, 0); if (x < nx && y < ny) { const i = y * (nx + 1) + x; ix.push(i, i + 1, i + nx + 2, i, i + nx + 2, i + nx + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('ex', new THREE.Float32BufferAttribute(ex, 4)); g.setIndex(ix); return g;
}
const SPH = sphereGeo(128, 72), DOME = sphereGeo(64, 64);
{ // pack the dome's rows near its equator, where the horizon is
  const p = DOME.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.asin(p.getZ(i)) / (Math.PI / 2), l = Math.sign(a) * Math.abs(a) ** 2.2 * Math.PI / 2, o = Math.atan2(p.getY(i), p.getX(i)); p.setXYZ(i, Math.cos(l) * Math.cos(o), Math.cos(l) * Math.sin(o), Math.sin(l)); }
}

// ---------- workers
class Pool {
  constructor() { this.w = []; this.cb = new Map(); this.n = 0; this.busy = []; }
  start() { for (let i = 0; i < Q.workers; i++) { const w = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => this.on(i, e.data); w.onerror = e => console.error('terrain worker', e.message); this.w.push(w); this.busy.push(0); } }
  all(m) { this.w.forEach(w => w.postMessage(m)); }
  on(i, m) { this.busy[i]--; const k = m.t + m.id + (m.key || ''), f = this.cb.get(k); this.cb.delete(k); f && f(m); }
  get free() { return this.busy.some(b => b < 3); }
  run(m, reply, f) { let i = 0; for (let j = 1; j < this.w.length; j++) if (this.busy[j] < this.busy[i]) i = j; this.busy[i]++; this.cb.set(reply + m.id + (m.key || ''), f); this.w[i].postMessage(m); }
}
export const pool = new Pool();

// ---------- values every ground, rock and track material shares
const blank = new THREE.DataTexture(new Float32Array([1]), 1, 1, THREE.RedFormat, THREE.FloatType); blank.needsUpdate = true;
export const light = { shN: { value: blank }, shF: { value: blank }, shNm: { value: new THREE.Matrix4() }, shFm: { value: new THREE.Matrix4() }, shK: { value: new THREE.Vector4() }, lamp: { value: new THREE.Vector4() }, lampO: { value: new THREE.Vector3() }, uTap: { value: 0 } };
export class SunShadow { // the scene seen from the sun: whatever it cannot see is in shadow
  constructor(n) { this.n = n; this.rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: new THREE.DepthTexture(n, n, THREE.UnsignedIntType) }); this.cam = new THREE.OrthographicCamera(); this.cam.matrixAutoUpdate = false; this.M = new THREE.Matrix4(); this.at = null; this.mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); }
  draw(R, scene, body, sunW, upW, ext, deep, layer, camB) {
    const c = this.cam, p = new V3().copy(sunW).multiplyScalar(deep); c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 0; c.far = deep * 2; c.updateProjectionMatrix(); c.matrix.lookAt(p, new V3(), Math.abs(upW.dot(sunW)) > .98 ? new V3(sunW.y, sunW.z, sunW.x) : upW).setPosition(p); c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(c.matrix).invert(); c.layers.set(layer);
    const xr = R.xr.enabled, old = R.getRenderTarget(), bg = scene.background; R.xr.enabled = false; scene.background = null; scene.overrideMaterial = this.mat; body.lod?.cast(true); R.setRenderTarget(this.rt); R.clear(); R.render(scene, c); body.lod?.cast(false); scene.overrideMaterial = null; scene.background = bg; R.setRenderTarget(old); R.xr.enabled = xr;
    this.M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse).multiply(new THREE.Matrix4().makeRotationFromQuaternion(body.quat)); this.at = camB.slice(); this.ext = ext; this.body = body;
  }
  into(m, camB) { return m.copy(this.M).multiply(new THREE.Matrix4().makeTranslation(camB[0] - this.at[0], camB[1] - this.at[1], camB[2] - this.at[2])); }  // still valid after the player moves on
}

// ---------- a planet, moon or asteroid
let ID = 1, halfT = null, halfK = 0;
export class Body {
  constructor(o) {
    Object.assign(this, { id: ID++, kind: 'rock', real: true, T: 250, ...o });
    this.gm = G * this.M; this.g = this.gm / this.R ** 2; this.pos = [0, 0, 0]; this.quat = new THREE.Quaternion(); this.kids = [];
    this.group = new THREE.Group(); this.group.visible = false; this.ready = 0;
  }
  get landable() { return this.kind !== 'gas'; }
  uniforms() {
    const a = this.atm, R = this.R;
    return {
      tm: { value: MAPS.win() }, uT: { value: new THREE.Vector4() }, uBio: { value: new THREE.Vector4(this.real && this.n === 'Earth' ? 1 : 0, 0, 0, 0) }, uLand: { value: new V3(.1, .1, .06) }, cOff: { value: new V3() }, camB: { value: new V3(3, 0, 0) }, uR: { value: R }, toB: { value: new THREE.Matrix3() }, map: { value: flat }, hmap: { value: flatH }, night: { value: flat }, det: { value: detail },
      tint: { value: new V3(...(this.tint || [1, 1, 1])) }, uK: { value: new THREE.Vector4(this.sea ?? 0, 2 * Math.PI * R / 2048, 1, this.sea !== undefined ? 1 : 0) }, uNight: { value: 0 }, uGas: { value: this.kind === 'gas' ? 1 : 0 }, uTime: { value: 0 },
      ...light, mA: { value: tex(this.kind === 'ice' ? 'm_ice' : 'm_regolith') }, mB: { value: tex('m_rock') }, mC: { value: tex('m_sand') }, uMat: { value: new THREE.Vector4(a && !a.thin && this.kind === 'rock' ? .52 : 0, this.kind === 'ice' ? .8 : 1, Q.steps, this.kind === 'ice' ? 1 : 0) }, shine: { value: new THREE.Vector4(0, 0, 1, 0) }, upB: { value: new V3(0, 0, 1) }, uGlow: { value: this.glow || 0 }, uFace: { value: 0 }, ringS: { value: new THREE.Vector4(...(this.rings ? [this.rings.a * 1e3 / R, this.rings.b * 1e3 / R, 0, this.rings.op] : [0, 0, 0, 0])) },
      aSun: { value: new V3(1, 0, 0) }, sunCol: { value: new V3(1, 1, 1) }, aOn: { value: a ? 1 : 0 }, uIn: { value: 0 }, ...skyUniforms(),
      aRay: { value: new V3(...(a ? a.tR : [0, 0, 0])) }, aMie: { value: new V3(...(a?.mie || [1, 1, 1])) }, aP: { value: a ? new THREE.Vector4(a.H / R, a.tM, a.g, 1 + a.H * 8 / R) : new THREE.Vector4(1e-3, 0, .7, 1) },
    };
  }
  // First sight: small textures and a sphere
  show() {
    if (this.u) return; const u = this.u = this.uniforms(), R = this.R;
    this.mat = new THREE.ShaderMaterial({ vertexShader: S.groundVS, fragmentShader: S.groundFS, uniforms: u, side: THREE.FrontSide });
    this.ball = new THREE.Mesh(SPH, this.mat); this.ball.scale.set(R, R, R * (1 - (this.flat || 0))); this.group.add(this.ball);
    if (this.tex) { u.map.value = tex(this.tex + '_s'); }
    if (this.atm) { this.sky = new THREE.Mesh(SPH, new THREE.ShaderMaterial({ vertexShader: S.skyVS, fragmentShader: S.skyFS, uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.sky.renderOrder = 6; this.sky.frustumCulled = false; this.group.add(this.sky); }
    if (this.clouds) { this.cloud = new THREE.Mesh(SPH, new THREE.ShaderMaterial({ vertexShader: S.cloudVS, fragmentShader: S.cloudFS, uniforms: { ...u, map: { value: tex(this.clouds) }, uA: { value: this.cloudA }, uIn2: { value: 0 }, uRc: { value: 1 + this.cloudH / R } }, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.cloud.scale.setScalar(R + this.cloudH); this.cloud.renderOrder = 4; this.cloud.frustumCulled = false; this.group.add(this.cloud); }
    if (this.rings) {
      const a = this.rings.a * 1e3, b = this.rings.b * 1e3, g = new THREE.RingGeometry(a, b, 256, 12);
      this.ring = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: S.ringVS, fragmentShader: S.ringFS, side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { map: { value: tex(this.rings.tex + '.png', 0, 0) }, det: { value: detail }, aSun: u.aSun, sunCol: u.sunCol, camB: u.camB, uR: u.uR, ab: { value: new THREE.Vector2(a / this.R, b / this.R) }, op: { value: this.rings.op } } }));
      this.ring.renderOrder = 5; this.ring.frustumCulled = false; this.group.add(this.ring);
    }
  }
  // Close in: full maps, elevation and streamed terrain
  async near() {
    if (this.ready) return; this.ready = 1; const u = this.u, tk = this.tk = (this.tk || 0) + 1, old = () => this.tk !== tk; Body.used = [this, ...Body.used.filter(b => b !== this)];
    if (this.tex) { const big = TL.load('tex/' + this.tex + '.jpg', t => { if (old()) t.dispose(); else u.map.value = t; }); big.wrapS = THREE.RepeatWrapping; big.anisotropy = aniso; this.big = big; }
    if (this.night) { u.night.value = tex(this.night); u.uNight.value = 1; }
    const spec = { R: this.R, kind: this.kind, seed: this.seed ?? seedOf(this.n) % 9973, amp: this.amp ?? Math.min(9000, this.R * .003), sea: this.sea, rough: this.rough, crater: this.crater, T: this.T, pal: this.pal || [0x555555, 0x888888], shoal: this.shoal, deep: this.deep, snow: this.snow, bands: this.bands, regions: [], shapes: this.real ? SHAPES[this.n] : undefined };
    try {
      if (this.dem) spec.map = await loadHgz(this.demAt || 'data/h_' + this.dem + '.hgz', 2048, 1024); if (spec.map && this.demK) spec.map.k = this.demK;
      if (this.rugged) spec.ruf = new Uint8Array(await (await fetch(this.rugged)).arrayBuffer());
      for (const r of this.regions || []) { const m = await loadHgz('data/' + r.f + '.hgz', r.W, r.H); spec.regions.push({ ...r, data: m.data }); }
    } catch (e) { console.warn('elevation', this.n, e.message); }
    if (old()) return; this.spec = spec; this.height = makeHeight(spec); pool.all({ t: 'body', id: this.id, spec });
    if (spec.map) this.setH(spec.map.W, spec.map.H, spec.map.data, spec.map.k);
    else pool.run({ t: 'paint', id: this.id }, 'maps', m => {
      if (!this.u || old() || !m.col) return; this.setH(m.W, m.H, m.ht);
      if (!this.tex) { const f = new Uint8Array(m.col.length), w = m.W * 4; for (let y = 0; y < m.H; y++) f.set(m.col.subarray(y * w, y * w + w), (m.H - 1 - y) * w); const t = new THREE.DataTexture(f, m.W, m.H); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; u.map.value = t; this.big = t; }
    });
    this.ready = 2;
  }
  setH(W, H, d, k = 1) {
    const h = new Uint16Array(W * H), half = v => THREE.DataUtils.toHalfFloat(Math.max(-60000, Math.min(60000, v)));
    if (d instanceof Int16Array) { if (halfK !== k) { halfT ??= new Uint16Array(65536); halfK = k; for (let i = 0; i < 65536; i++) halfT[i] = half((i - 32768) * k); } for (let y = 0; y < H; y++) for (let x = 0, a = (H - 1 - y) * W, b = y * W; x < W; x++) h[a + x] = halfT[d[b + x] + 32768]; }   // a table is about ten times faster
    else for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) h[(H - 1 - y) * W + x] = half(d[y * W + x] * k);
    const t = new THREE.DataTexture(h, W, H, THREE.RedFormat, THREE.HalfFloatType); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    this.u.hmap.value = t; this.u.uK.value.y = 2 * Math.PI * this.R / W; this.ht = t;
  }
  fine(d) { return MAPS.fine(this, d); }   // is the best terrain for this spot here yet?
  close(d) { return MAPS.close(this, d); }   // fetch it, then resolve
  ground(d) { if (!this.height) return 0; const h = this.height(d[0], d[1], d[2], 2); return this.sea !== undefined ? Math.max(h, this.sea) : h; }
  // cam: camera position in this body's own rotating frame, metres from its centre
  update(cam, dist, sunB, sunCol, rel, t) {
    const R = this.R, px = R / dist, reach = this.kind === 'lump' ? 90 : 9; this.dn = dist / (R * reach * 1.6); if (px < 2.5e-4 && !this.star) { this.group.visible = false; return; }
    this.show(); this.group.visible = true; const u = this.u, l = Math.hypot(...cam), alt = l - R;
    this.group.position.set(...rel); this.group.quaternion.copy(this.quat);
    const fz = 1 / (1 - (this.flat || 0)); u.camB.value.set(cam[0] / R, cam[1] / R, cam[2] / R * fz); u.toB.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(this.quat.clone().invert()).premultiply(new THREE.Matrix4().makeScale(1, 1, fz)));  // squashed planets are treated as spheres in stretched space
    u.aSun.value.copy(sunB); u.sunCol.value.copy(sunCol); u.uTime.value = t;
    if (this.dn < 1) this.near(); if (this.ready === 2) MAPS.step(this, cam, l);
    let ok = false;
    if (this.ready === 2 && dist < R * reach) { this.lod ??= new Lod(this); const iq = this.quat.clone().invert(); ok = this.lod.update(cam, l, new V3(...view.d).applyQuaternion(iq), view.half); }
    else if (this.lod && dist > R * reach * 1.4) { this.lod.dispose(); this.lod = null; }
    if (this.lod) this.lod.group.visible = ok; this.ball.visible = !ok && alt > R * .12;
    if (this.sky) {
      const top = u.aP.value.w, inside = l / R < top; u.uIn.value = inside ? 1 : 0;
      if (inside) { this.sky.geometry = DOME; this.sky.position.set(...cam); this.sky.scale.setScalar(R * Math.sqrt(top * top - 1) * 2.4); this.sky.quaternion.setFromUnitVectors(new V3(0, 0, 1), new V3(...cam).normalize()); }
      else { this.sky.geometry = SPH; this.sky.position.set(0, 0, 0); this.sky.quaternion.identity(); this.sky.scale.set(R * top * 1.004, R * top * 1.004, R * top * 1.004 / fz); }
    }
    if (this.cloud) { const under = alt < this.cloudH; const close = alt < R * .25, m = this.cloud.material; this.cloud.visible = !(under && this.cloudA > .99); this.cloud.renderOrder = under ? 7 : 4; m.uniforms.uIn2.value = close ? 1 : 0; m.depthTest = !(close && !under && alt < this.cloudH + R * .003);
      if (close) { this.cloud.geometry = DOME; this.cloud.position.set(...cam); this.cloud.scale.setScalar(R * 1.2); this.cloud.quaternion.setFromUnitVectors(new V3(0, 0, 1), new V3(...cam).normalize()); } else { this.cloud.geometry = SPH; this.cloud.position.set(0, 0, 0); this.cloud.quaternion.identity(); this.cloud.scale.setScalar(R + this.cloudH); } }
  }
  far() { // free the heavy parts
    this.lod?.dispose(); this.lod = null; this.group.visible = false; Body.used = Body.used.filter(b => b !== this);
    if (this.ready) { this.tk++; pool.all({ t: 'drop', id: this.id }); this.big?.dispose(); this.ht?.dispose(); this.ready = 0; this.height = null; this.spec = null; this.big = this.ht = null; if (this.night) dropTex(this.night); if (this.clouds) texCache.get(this.clouds)?.dispose(); if (this.u) { this.u.map.value = this.tex ? tex(this.tex + '_s') : flat; this.u.hmap.value = flatH; this.u.night.value = flat; this.u.uNight.value = 0; } }
  }
  static used = [];   // worlds with full maps, latest first
  static tidy(keep) { let n = 0; for (const b of Body.used.slice()) { if (b === keep || b.dn < 1.25) { n++; continue; } if (++n > 2) b.far(); } }   // full maps are about 45 MB each on the graphics chip: keep the last two worlds
}

export const wave = (p, t, a = [.22, .18, .10, .05]) => { let h = 0; for (let i = 0; i < 4; i++) { const k = S.WAVES[i]; h += Math.sin((p[0] % 8192) * k[0] + (p[1] % 8192) * k[1] + (p[2] % 8192) * k[2] + t * [1.08, 1.24, 1.5, 1.81][i]) * a[i]; } return h; };   // height of the sea at p, as the ground shader moves it
export const view = { d: [0, 0, -1], half: 1 };   // where the player is looking, set every frame
// ---------- quadtree terrain
let IDX; function index(n) {
  if (IDX) return IDX; const g = n + 1, a = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * g + x; a.push(i, i + 1, i + g + 1, i, i + g + 1, i + g); }
  const s = (o, f, r) => { for (let i = 0; i < n; i++) { const p = f(i), q = f(i + 1), c = o + i, d = o + i + 1; r ? a.push(p, c, q, q, c, d) : a.push(p, q, c, q, d, c); } }; const b = g * g;
  s(b, i => i, 1); s(b + g, i => n * g + i, 0); s(b + 2 * g, i => i * g, 0); s(b + 3 * g, i => i * g + n, 1);
  return IDX = new THREE.BufferAttribute(new Uint16Array(a), 1);
}
import { cubeDir } from './terrain.js';
class Lod {
  constructor(b) { this.b = b; this.nodes = new Map(); this.group = new THREE.Group(); this.group.scale.z = 1 - (b.flat || 0); b.group.add(this.group); this.tick = 0; this.want = []; this.count = 0; }
  node(f, lv, i, j) {
    const k = f + '/' + lv + '/' + i + '/' + j; let n = this.nodes.get(k);
    if (!n) { const s = 2 / (1 << lv), d = [0, 0, 0]; cubeDir(f, -1 + (i + .5) * s, -1 + (j + .5) * s, d); n = { k, f, lv, i, j, d, size: this.b.R * s * Math.PI / 4, st: 0, used: 0, h: 0 }; this.nodes.set(k, n); }
    n.used = this.tick; return n;
  }
  req(n, pr) { if (n.st === 0 || n.re && n.st === 2) this.want.push([pr, n]); }
  renew(d, a) { for (const n of this.nodes.values()) if (n.st && n.d[0] * d[0] + n.d[1] * d[1] + n.d[2] * d[2] > Math.cos(Math.min(3.1, a + n.size / this.b.R * .75))) n.re = 1; }   // rebuild the pieces around d; the old ones stay until then
  make(n, m) {
    if (!this.b.lod || this.b.lod !== this) return; if (!m.pos) { n.st = n.mesh ? 2 : 0; return; } if (this.nodes.get(n.k) !== n) return; const was = n.mesh; if (was) { this.group.remove(was); was.geometry.index = null; was.geometry.dispose(); }
    const g = new THREE.BufferGeometry(), A = THREE.BufferAttribute; g.setAttribute('position', new A(m.pos, 3)); g.setAttribute('normal', new A(m.nrm, 3)); g.setAttribute('ex', new A(m.ex, 4)); g.setIndex(index(Q.grid));
    g.boundingSphere = new THREE.Sphere(new V3(), n.size * .95 + (m.hi - m.lo) * .6 + 5);
    const me = new THREE.Mesh(g, this.b.mat), off = new V3(m.C[0] % 8192, m.C[1] % 8192, m.C[2] % 8192), u = this.b.u, face = n.f >> 1; me.visible = !!was && was.visible; me.layers.enable(3); me.layers.enable(4);
    me.onBeforeRender = () => { u.cOff.value.copy(off); u.uFace.value = face; this.b.mat.uniformsNeedUpdate = true; };
    me.position.set(...m.C); n.mesh = me; n.C = m.C; n.h = (m.lo + m.hi) / 2; n.st = 2; this.group.add(me);
  }
  update(cam, l, vd, fov) {
    this.tick++; this.want.length = 0; const near = this.near = []; const { b } = this, R = b.R, show = this.show = [];
    const cd = [cam[0] / l, cam[1] / l, cam[2] / l], minSize = 1.1 * Q.grid, hAng = Math.acos(Math.min(1, R * .992 / Math.max(l, R))) + (b.kind === 'lump' ? .8 : .12);
    const lead = b.lead, slow = lead ? lead.v * .35 : 0;   // flying low and fast: load what is ahead, skip detail you would pass in a blink
    const walk = n => {
      const dot = n.d[0] * cd[0] + n.d[1] * cd[1] + n.d[2] * cd[2], ang = Math.acos(Math.min(1, dot)), half = n.size / R * .75;
      const hid = n.lv > 0 && ang - half > hAng;
      const r = R + n.h, dist = Math.max(0, Math.hypot(cam[0] - n.d[0] * r, cam[1] - n.d[1] * r, cam[2] - n.d[2] * r) - n.size * .55), ld = lead ? Math.max(0, Math.hypot(lead.p[0] - n.d[0] * r, lead.p[1] - n.d[1] * r, lead.p[2] - n.d[2] * r) - n.size * .55) * 1.25 : 1e30;
      if (!hid && Math.min(dist, ld) < n.size * Q.split && n.size > minSize + slow && n.lv < 21) {
        const c = [0, 1, 2, 3].map(q => this.node(n.f, n.lv + 1, n.i * 2 + (q & 1), n.j * 2 + (q >> 1)));
        for (const q of c) { q.h = q.st === 2 ? q.h : n.h; this.req(q, q.lv * 4 + Math.min(dist, ld) / n.size); }
        if (c.every(q => q.st === 2)) { c.forEach(walk); return; }
      }
      if (hid) return; const x = n.d[0] * r - cam[0], y = n.d[1] * r - cam[1], z = n.d[2] * r - cam[2], q = Math.hypot(x, y, z), br = n.size * .8 + 20; if (q < 4e4) near.push(n);
      if (q > br && Math.acos(Math.max(-1, Math.min(1, (x * vd.x + y * vd.y + z * vd.z) / q))) > fov + Math.asin(br / q)) return;   // behind you
      show.push(n);
    };
    const roots = [0, 1, 2, 3, 4, 5].map(f => this.node(f, 0, 0, 0)); roots.forEach(n => this.req(n, -1));
    let ok = roots.every(n => n.st === 2); if (ok) roots.forEach(walk);
    this.want.sort((a, b) => a[0] - b[0]);
    for (const [, n] of this.want) { if (!pool.free) break; n.re = 0; if (n.st === 0) n.st = 1; pool.run({ t: 'chunk', id: b.id, key: n.k, f: n.f, lv: n.lv, i: n.i, j: n.j, n: Q.grid }, 'chunk', m => this.make(n, m)); }
    if (ok) { for (const n of this.last || []) n.mesh && (n.mesh.visible = false); for (const n of show) n.mesh.visible = true; this.last = show; }
    if (this.nodes.size > Q.cache && this.tick % 30 === 0) for (const [k, n] of this.nodes) if (n.lv > 0 && n.st !== 1 && this.tick - n.used > 240) { if (n.mesh) { this.group.remove(n.mesh); n.mesh.geometry.index = null; n.mesh.geometry.dispose(); } this.nodes.delete(k); }
    this.pending = this.want.length; return ok;
  }
  cast(on) { for (const n of this.near || []) if (n.mesh) { if (on) { n.was = n.mesh.visible; n.mesh.visible = true; } else n.mesh.visible = n.was; } }   // hills behind you still throw shadows
  dispose() { for (const n of this.nodes.values()) if (n.mesh) { n.mesh.geometry.index = null; n.mesh.geometry.dispose(); } this.b.group.remove(this.group); this.nodes.clear(); }
}

// ---------- stars and systems
export const bv2T = c => 4600 * (1 / (.92 * c + 1.7) + 1 / (.92 * c + .62));
export function tempRGB(T) { // approximate blackbody colour, linear
  const t = T / 100, c = x => Math.max(0, Math.min(255, x)) / 255; const r = t <= 66 ? 1 : c(329.7 * (t - 60) ** -.1332), g = t <= 66 ? c(99.47 * Math.log(t) - 161.12) : c(288.12 * (t - 60) ** -.0755), b = t >= 66 ? 1 : t <= 19 ? 0 : c(138.52 * Math.log(t - 10) - 305.04);
  return [r ** 2.2, g ** 2.2, b ** 2.2];
}
export function starPhys(am, ci, T, R, M) {
  T ??= Math.max(1500, Math.min(45000, bv2T(ci))); const x = Math.log10(T) - 4, BC = Math.max(-6, -8.499 * x ** 4 + 13.421 * x ** 3 - 8.131 * x * x - 3.901 * x - .438), L = 10 ** (-.4 * (am + BC - 4.74));
  R ??= Math.max(.008, Math.min(1800, Math.sqrt(L) * (5772 / T) ** 2)); M ??= R < .05 ? .6 : Math.max(.08, Math.min(40, L ** .27)); return { T, R, M, L: R * R * (T / 5772) ** 4 };
}
const Zup = new V3(0, 0, 1);
export function basisQuat(z, x) { const X = new V3(...x), Z = new V3(...z).normalize(); X.addScaledVector(Z, -X.dot(Z)).normalize(); const Y = new V3().crossVectors(Z, X); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); }
function poleBasis([ra, de]) { const N = dirRD(ra, de), q = [-Math.sin(ra * D), Math.cos(ra * D), 0], c = [N[1] * q[2] - N[2] * q[1], N[2] * q[0] - N[0] * q[2], N[0] * q[1] - N[1] * q[0]]; return { N, q, c }; }

export class System {
  constructor(o) { Object.assign(this, o); this.bodies = []; this.group = new THREE.Group(); }   // pc: position in parsecs
  add(b) { b.sys = this; this.bodies.push(b); this.group.add(b.group); return b; }
  body(n) { return this.bodies.find(b => b.n === n); }
  time(JD) {
    const dd = JD - 2451545;
    for (const b of this.bodies) {
      let p, z = [0, 0, 1], x;
      const P = b.p && this.body(b.p);
      if (b.luna) { p = moonPos(JD); z = ecl2eq([0, 0, 1]); x = [-p[0], -p[1], -p[2]]; }
      else if (P) {
        const { N, q, c } = P._pb ??= poleBasis(P.pole), s = P.n === 'Uranus' ? -1 : 1, th = (b.n === 'Charon' ? 302.695 + 56.3625225 * dd : b.L ? b.L[0] + b.L[1] * dd : seedOf(b.n) % 360 + 360 / b.P * dd) * D * s, i = (b.inc || 0) * D, a = b.a * 1000;
        const ct = Math.cos(th) * a, st = Math.sin(th) * a, k = [0, 1, 2].map(j => q[j] * ct + c[j] * st * Math.cos(i) + N[j] * st * Math.sin(i)); p = k; z = N; x = [-k[0], -k[1], -k[2]];
      } else if (b.el) p = planetPos(b, JD);
      else p = ecl2eq(orbit(b.orb.a * AU, b.orb.e, b.orb.i, b.orb.O, b.orb.w, b.orb.M + 360 / b.orb.P * dd));
      b.pos = P ? [P.pos[0] + p[0], P.pos[1] + p[1], P.pos[2] + p[2]] : p;
      if (b.pole) { const { N, q, c } = b._pb ??= poleBasis(b.pole), W = (b.pole[2] + (b.pole[3] * dd) % 360) * D; b.quat.copy(basisQuat(N, [0, 1, 2].map(j => q[j] * Math.cos(W) + c[j] * Math.sin(W)))); }
      else if (x) b.quat.copy(basisQuat(z, x));
      else if (b.lock) b.quat.copy(basisQuat(ecl2eq([0, 0, 1]), [-p[0], -p[1], -p[2]]));
      else { const W = (dd / b.day % 1) * 2 * Math.PI; b.quat.copy(basisQuat(ecl2eq([Math.sin(b.tilt), 0, Math.cos(b.tilt)]), [Math.cos(W), Math.sin(W), 0])); }
    }
  }
  dispose() { for (const b of this.bodies) { b.far(); if (b.u) { b.mat.dispose(); } } }
}

export function solSystem() {
  const s = new System({ n: 'Sun', pc: [0, 0, 0], idx: -1, star: { T: 5772, R: 1, M: 1, L: 1, am: 4.83 }, sol: true });
  for (const b of BODIES) s.add(new Body({ ...b, R: b.R * 1000, tex: b.n.toLowerCase(), ...MAPS.WORLD[b.n] })); return s;
}

const PAL = {
  rock: [[0x3b332c, 0x7a6552, 0xb59a7a, 0xd8c6a8], [0x2d2f33, 0x5f646b, 0x959aa0, 0xc9ccd0], [0x4a1f14, 0x8f4327, 0xc77748, 0xe3b286], [0x33302a, 0x6d6748, 0xa59d6d, 0xd6cfa2], [0x1f2a2e, 0x46606a, 0x86a0a3, 0xc9d3cc]],
  ice: [[0x6d8ea6, 0xa9c4d4, 0xdbe8ee, 0xf7fbfd], [0x8b7466, 0xbfae9f, 0xe4ddd4, 0xfaf8f4], [0x51708f, 0x86b2c4, 0xcfe6e6, 0xffffff]],
  lava: [[0x120d0c, 0x2b201d, 0x4b3932, 0x80624f], [0x0e0e11, 0x26262b, 0x43434a, 0x77706c]],
  ocean: [[0x6b5a3c, 0x7d7a48, 0x8a8a63, 0xb8b0a0], [0x59463a, 0x8c6a48, 0xab8f69, 0xcfc3b0]],
  hot: [[0x1b1420, 0x4b2a35, 0x9a4c33, 0xe39a55], [0x10182c, 0x20365e, 0x3f68a0, 0x93b7d8]],
  warm: [[0x8b6b4b, 0xc7a27a, 0xe6d3b0, 0xf5ecd8], [0x7a5a4a, 0xb98566, 0xdcb996, 0xefe0c8]],
  cold: [[0x2b4f8f, 0x4b7cc0, 0x86b4de, 0xcfe6f5], [0x2f7f8c, 0x67b3b6, 0xa8dcd6, 0xe0f4ee]],
};
export function planetLook(o, st, r) { // fills in what nobody has measured; r = seeded random
  const RE1 = o.R / RE, pick = a => a[Math.floor(r() * a.length)], T = o.T; o.seed = Math.floor(r() * 9000) + 1;
  if (RE1 > 2.4) { o.kind = 'gas'; o.pal = pick(T > 900 ? PAL.hot : T > 170 ? PAL.warm : PAL.cold); o.bands = 9 + r() * 22; o.atm = { H: 8.31 * T / (.0023 * Math.max(3, G * o.M / o.R ** 2)), tR: [.02, .035, .06], tM: .05, g: .7, mie: o.pal[3] ? [(o.pal[3] >> 16) / 255, (o.pal[3] >> 8 & 255) / 255, (o.pal[3] & 255) / 255] : [1, 1, 1] }; o.atm.H = Math.min(o.atm.H, o.R * .012); if (RE1 > 6 && r() < .22) o.rings = { tex: 'saturn_rings', a: o.R * 1.28 / 1e3, b: o.R * 2.3 / 1e3, op: .3 + r() * .7 }; }
  else {
    const g = G * o.M / o.R ** 2, air = g > 3.5 && T < 700 ? r() : 0; o.amp = Math.min(o.R * .004, 45000 / g * (.5 + r() * .8)); o.rough = .7 + r() * .6;
    if (T > 1000) { o.kind = 'lava'; o.pal = pick(PAL.lava); o.glow = 1.2 + (T - 1000) / 500; }
    else if (T > 235 && T < 330 && air > .25) { o.kind = 'rock'; o.sea = (r() - .45) * o.amp * .5; o.pal = pick(PAL.ocean); o.snow = 1.45 - (300 - T) * .012; o.atm = { H: 8.31 * T / (.029 * g), tR: [.046, .108, .265].map(v => v * (.6 + r() * 1.2)), tM: .04 + r() * .2, g: .76 }; }
    else if (T < 190) { o.kind = 'ice'; o.pal = pick(PAL.ice); o.crater = r() * .7; if (air > .6) o.atm = { H: 8.31 * T / (.028 * g), tR: [.02, .04, .07], tM: .2 + r(), mie: pick([[1, .7, .4], [.7, .85, 1]]), g: .6 }; }
    else { o.kind = 'rock'; o.pal = pick(PAL.rock); o.crater = air > .4 ? r() * .25 : .4 + r() * .4; if (air > .4) o.atm = { H: 8.31 * T / (.04 * g), tR: [.02, .035, .05].map(v => v * (.4 + r())), tM: .1 + r() * .9, mie: pick([[1, .74, .48], [1, .9, .75], [.8, .95, .8]]), g: .6 }; }
  }
  return o;
}
export function starSystem(star, name, exo) { // star: {i,p,am,ci}; exo: row from exo.json or undefined
  const ph = starPhys(star.am, star.ci, exo?.[2] ?? undefined, exo?.[3] ?? undefined, exo?.[4] ?? undefined), s = new System({ n: name, pc: star.p, idx: star.i, star: { ...ph, am: star.am, ci: star.ci }, exo: !!exo });
  const L = ph.L, teq = a => 278 * L ** .25 / Math.sqrt(a), r0 = rng(seedOf(name));
  const mk = (n, Mj, Rj, a, P, e, T, info, real) => {
    let R = Rj ? Rj * RJ : null, M = Mj ? Mj * MJ : null; const est = [];
    if (!R && !M) { R = RE * 1.4; M = ME * 3; est.push('size', 'mass'); }
    if (!R) { const m = M / ME; R = RE * (m < 2 ? m ** .279 : m < 130 ? .808 * m ** .589 : 11.2 * (m / 318) ** -.03); est.push('size'); }
    if (!M) { const q = R / RE; M = ME * (q < 1.23 ? q ** 3.58 : q < 11 ? 1.436 * q ** 1.7 : 318); est.push('mass'); }
    if (!a) { a = P ? ((ph.M) * (P / 365.25) ** 2) ** (1 / 3) : .5 + r0(); est.push('orbit'); } a = Math.max(a, ph.R * RS / AU * 1.35); P ??= 365.25 * Math.sqrt(a ** 3 / ph.M); if (!T) { T = teq(a); est.push('temp'); }
    const r = rng(seedOf(n)), o = planetLook({ n, R, M, T, real, info, est, lock: P < 25, day: .3 + r() * 2, tilt: r() * .6 }, ph, r);
    o.orb = { a, e: Math.min(.93, e || 0), i: (r() - .5) * 4, O: r() * 360, w: r() * 360, M: r() * 360, P }; s.add(new Body(o));
  };
  if (exo) for (const p of exo[6]) mk(p[0], p[1], p[2], p[3], p[4], p[5], p[6], { y: p[7], how: p[8] }, true);
  else if (ph.R > .1 && r0() < .85) { const n = 1 + Math.floor(r0() * 7); let a = (.03 + r0() * .25) * Math.sqrt(Math.max(.02, ph.M)); for (let i = 0; i < n; i++) { const big = a > 1.5 * Math.sqrt(L) ? r0() < .6 : r0() < .12, m = big ? (.05 + r0() ** 3 * 4) : (.2 + r0() ** 2 * 7) * ME / MJ; mk(name + ' ' + 'bcdefghi'[i], m, null, a, null, r0() * .12, null, null, false); a *= 1.45 + r0() * .9; } }
  return s;
}
