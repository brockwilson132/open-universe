// Small well-made objects from few draw calls: every shape goes into one mesh per paintable zone plus one "fixed" mesh for metal, glass, lights and moving parts.
// Fixed shapes carry their own color, metal, roughness, glow, spin axis and stretch per vertex, so a whole tool is at most three draw calls.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/merge';
const V3 = THREE.Vector3, QT = THREE.Quaternion, M4 = THREE.Matrix4, Y = new V3(0, 1, 0);
export const ENV = { uUp: { value: new V3(0, 1, 0) }, uEnv: { value: .75 } };   // which way is up, and how bright the surroundings are, for the soft reflections
const envGLSL = `{vec3 rr=reflect(-normalize(vViewPosition),normal);float u=dot(rr,normalize((viewMatrix*vec4(uUp,0.)).xyz));float k=mix(.16,.95,smoothstep(-.12,.55,u))+.7*smoothstep(.12,.0,abs(u-.22));outgoingLight+=material.specularColor*k*uEnv*(1.-.72*material.roughness);}\n#include <opaque_fragment>`;
const envify = sh => { sh.uniforms.uUp = ENV.uUp; sh.uniforms.uEnv = ENV.uEnv; sh.fragmentShader = 'uniform vec3 uUp;uniform float uEnv;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', envGLSL); };
const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;   // having a texture keeps the workshop from repainting or merging this mesh
export function fixMat() { // the material of the fixed mesh. u.uSpin turns the moving parts, u.uExt stretches the stretchable ones, u.uOn lights, u.uHeat glow of hot metal
  const m = new THREE.MeshStandardMaterial({ map: white, vertexColors: true, roughness: 1, metalness: 1 }), u = m.userData.u = { uSpin: { value: 0 }, uExt: { value: new V3() }, uOn: { value: 1 }, uHeat: { value: 0 } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); envify(sh);
    sh.vertexShader = 'attribute vec4 mr;attribute vec3 pv;attribute vec4 ax;uniform float uSpin;uniform vec3 uExt;varying vec3 vMr;vec3 rotA(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);}\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvMr=mr.xyz;if(ax.w!=0.)objectNormal=rotA(objectNormal,ax.xyz,uSpin*ax.w);').replace('#include <begin_vertex>', '#include <begin_vertex>\nif(ax.w!=0.)transformed=pv+rotA(transformed-pv,ax.xyz,uSpin*ax.w);transformed+=uExt*mr.w;');
    sh.fragmentShader = 'varying vec3 vMr;uniform float uOn,uHeat;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vMr.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMr.x;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vMr.z>0.?vColor.rgb*vMr.z*uOn:vec3(1.,.30,.07)*-vMr.z*uHeat;'); };
  m.customProgramCacheKey = () => 'ou-fixed'; return m;
}
let weave = null;
function cloth() { if (weave) return weave; const n = 128, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'), im = c.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (x >> 1) + (y >> 1) & 1, v = 226 + (a ? 10 : -10) + Math.random() * 14 - 7, i = (y * n + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } c.putImageData(im, 0, 0); weave = new THREE.CanvasTexture(cv); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.colorSpace = THREE.SRGBColorSpace; weave.anisotropy = 4; return weave; }
const ZONES = { body: [0xdcd9d0, .50, .08], trim: [0xd5622b, .50, .10], fabric: [0xe4e1d8, .96, 0], panels: [0xd6d8d6, .42, .06], visor: [0xc98f3a, .10, .95] };   // color, roughness, metal
const zoneMat = z => { const [c, r, m] = ZONES[z] || ZONES.body, q = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); if (z === 'fabric') q.map = cloth(); q.onBeforeCompile = envify; q.customProgramCacheKey = () => 'ou-zone'; return q; };
// finishes for fixed shapes
export const DK = { c: 0x20262b, m: .35, g: .46 }, RB = { c: 0x14181b, m: 0, g: .85 }, MT = { c: 0xb9c0c6, m: .92, g: .30 }, ST = { c: 0x7d868d, m: .9, g: .42 }, CU = { c: 0xc9733d, m: .95, g: .30 }, GO = { c: 0xe0a64a, m: .95, g: .28 }, GL = { c: 0x0a1519, m: .85, g: .06 }, LT = { c: 0xbdf7e6, m: 0, g: .4, e: 1 }, WL = { c: 0xfff1d2, m: 0, g: .3, e: 1.2 }, OL = { c: 0xff9a4d, m: 0, g: .4, e: 1 }, RL = { c: 0xff5f43, m: 0, g: .4, e: 1 }, CB = { c: 0x2b2f33, m: .25, g: .34 }, WH = { c: 0xe6e6e0, m: .05, g: .5 };
const tm = new M4(), tv = new V3(), tq = new QT(), n3 = new THREE.Matrix3();
export class Kit {
  constructor() { this.L = new Map(); this.M = new M4(); }
  at(p = [0, 0, 0], r = [0, 0, 0], s = 1) { this.M.compose(new V3(...p), new QT().setFromEuler(new THREE.Euler(...r)), typeof s === 'number' ? new V3(s, s, s) : new V3(...s)); return this; }   // everything added next sits in this frame
  a(geo, f, p = [0, 0, 0], r = [0, 0, 0], o = {}) { // f: zone name or finish. o: { s scale, ax: [x, y, z, speed], pv, ext: 0..1 or 'end', heat }
    let g = geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); if (!g.index) g = mergeVertices(g, 1e-5); const n = g.attributes.position.count, s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s; if (!g.attributes.normal) g.computeVertexNormals(); const zone = typeof f === 'string';
    if (!zone) { const c = new THREE.Color(f.c), C = new Float32Array(n * 3), R = new Float32Array(n * 4), PV = new Float32Array(n * 3), AX = new Float32Array(n * 4), pv = o.pv || [0, 0, 0], ax = o.ax || [0, 0, 1, 0], pp = g.attributes.position; for (let i = 0; i < n; i++) { C.set([c.r, c.g, c.b], i * 3); R.set([f.m, f.g, o.heat ? -o.heat : f.e || 0, o.ext === 'end' ? (pp.getY(i) > 0 ? 1 : 0) : o.ext || 0], i * 4); PV.set(pv, i * 3); AX.set(ax, i * 4); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('mr', new THREE.BufferAttribute(R, 4)); g.setAttribute('pv', new THREE.BufferAttribute(PV, 3)); g.setAttribute('ax', new THREE.BufferAttribute(AX, 4)); }
    tm.compose(tv.set(...p), tq.setFromEuler(new THREE.Euler(...r)), new V3(...s)); move(g, tm, false); move(g, this.M, true); const k = zone ? f : ''; (this.L.get(k) || this.L.set(k, []).get(k)).push(g); return this;
  }
  build() { const o = new THREE.Group(); for (const [z, L] of this.L) o.add(meshOf(z, L)); return o; }
}
function move(g, m, pivots) { // pivots and axes are given in the frame set by at(), so they only follow that one
  const flip = m.determinant() < 0; g.applyMatrix4(m); if (flip && g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
  if (pivots && g.attributes.pv) { const p = g.attributes.pv, x = g.attributes.ax; n3.getNormalMatrix(m); for (let i = 0; i < p.count; i++) { tv.fromBufferAttribute(p, i).applyMatrix4(m); p.setXYZ(i, tv.x, tv.y, tv.z); tv.fromBufferAttribute(x, i).applyMatrix3(n3).normalize(); x.setXYZ(i, tv.x, tv.y, tv.z); if (flip) x.setW(i, -x.getW(i)); } }
}
function meshOf(z, L) {
  const g = L.length > 1 ? mergeGeometries(L) : L[0]; if (z) { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)), q = b > a && b > c ? [p.getX(i), p.getZ(i)] : a > c ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)]; uv[i * 2] = q[0] * 4; uv[i * 2 + 1] = q[1] * 4; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }   // patterns lie at real size: one repeat is 25 cm
  const m = new THREE.Mesh(g, z ? zoneMat(z) : fixMat()); m.name = z || 'fixed'; if (z) m.userData.zone = z; m.userData.kit = z || 'fixed'; m.frustumCulled = false; return m;
}
export function squash(root) { // many built parts under one root become one mesh per zone
  root.updateMatrixWorld(true); const iv = new M4().copy(root.matrixWorld).invert(), by = new Map(), spare = []; root.traverse(o => { if (!o.isMesh || !o.userData.kit) return; const k = o.userData.zone || '', g = o.geometry.clone(); if (g.attributes.uv) g.deleteAttribute('uv'); move(g, new M4().multiplyMatrices(iv, o.matrixWorld), true); (by.get(k) || by.set(k, []).get(k)).push(g); spare.push(o); });
  const out = new THREE.Group(); for (const [z, L] of by) out.add(meshOf(z, L)); for (const o of spare) { o.geometry.dispose(); o.material.dispose(); } out.userData.u = out.children.find(m => !m.userData.zone)?.material.userData.u; return out;
}
export const dispose = g => { g?.removeFromParent(); g?.traverse(o => { o.geometry?.dispose(); if (o.userData.kit) (o.userData.mat0 || o.material).dispose(); }); };
export function seat(o, slot) { o.position.set(...slot.pos); o.quaternion.setFromUnitVectors(Y, tv.set(...slot.dir).normalize()); return o; }   // +y of the part points out of the slot

// ---------- shapes
export const cyl = (r, h, n = 20, r2 = r, open = false) => new THREE.CylinderGeometry(r2, r, h, n, 1, open);   // r at the bottom, r2 at the top
export const ball = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b), ring = (R, r, a = 28, b = 8) => new THREE.TorusGeometry(R, r, b, a), cap = (r, l, n = 14) => new THREE.CapsuleGeometry(r, l, 5, n);
export function box(w, h, d, r = .004) { r = Math.min(r, w / 2.02, h / 2.02, d / 2.02); const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r, c = Math.min(r * 1.2, x, y); s.moveTo(-x + c, -y); s.lineTo(x - c, -y); s.quadraticCurveTo(x, -y, x, -y + c); s.lineTo(x, y - c); s.quadraticCurveTo(x, y, x - c, y); s.lineTo(-x + c, y); s.quadraticCurveTo(-x, y, -x, y - c); s.lineTo(-x, -y + c); s.quadraticCurveTo(-x, -y, -x + c, -y); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3, curveSegments: 4 }); g.translate(0, 0, -(d - 2 * r) / 2); g.deleteAttribute('normal'); g.deleteAttribute('uv'); const q = mergeVertices(g, 1e-5); q.computeVertexNormals(); return q; }   // rounded edges catch the light
export const lathe = (P, n = 28) => new THREE.LatheGeometry(P.map(q => new THREE.Vector2(Math.max(1e-4, q[0]), q[1])), n);
export function tube(P, r, n = 24, seg = 10) { // r: number or function of 0..1
  const c = new THREE.CatmullRomCurve3(P.map(p => new V3(...p)), false, 'catmullrom', .5), F = c.computeFrenetFrames(n, false), pos = [], idx = [], p = new V3(); for (let i = 0; i <= n; i++) { const t = i / n; c.getPointAt(t, p); const R = typeof r === 'function' ? r(t) : r; for (let j = 0; j < seg; j++) { const a = j / seg * 6.283185, x = Math.cos(a) * R, y = Math.sin(a) * R, N = F.normals[i], B = F.binormals[i]; pos.push(p.x + N.x * x + B.x * y, p.y + N.y * x + B.y * y, p.z + N.z * x + B.z * y); if (i < n) { const A = i * seg + j, C = i * seg + (j + 1) % seg; idx.push(A, C, A + seg, C, C + seg, A + seg); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function loft(K, n = 28, seg = 40, wr) { // K: rings [y, rx, rz, z offset, squareness]. wr(t, angle): wrinkles in meters
  const at = (i, k) => K[Math.max(0, Math.min(K.length - 1, i))][k] ?? (k === 4 ? 2 : 0), cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3), pos = [], idx = []; for (let i = 0; i <= n; i++) { const f = i / n * (K.length - 1), k = Math.min(K.length - 2, Math.floor(f)), t = f - k, q = [0, 1, 2, 3, 4].map(j => cr(at(k - 1, j), at(k, j), at(k + 1, j), at(k + 2, j), t)); for (let j = 0; j < seg; j++) { const a = j / seg * 6.283185, c = Math.cos(a), s = Math.sin(a), e = 2 / q[4], w = wr ? wr(i / n, a) : 0; pos.push(Math.sign(c) * Math.abs(c) ** e * (q[1] + w), q[0], Math.sign(s) * Math.abs(s) ** e * (q[2] + w) + q[3]); if (i < n) { const A = i * seg + j, C = i * seg + (j + 1) % seg; idx.push(A, A + seg, C, C, A + seg, C + seg); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function helix(r0, r1, len, turns, th = .0016, taper = 0) { // the flight of an auger, from y 0 up
  const n = Math.round(turns * 22), pos = [], idx = []; for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * 6.283185, R = r0 + (r1 - r0) * (1 - taper * t * t), y = t * len, c = Math.cos(a), s = Math.sin(a); for (const [q, h] of [[r0, 1], [R, .35], [R, -.35], [r0, -1]]) pos.push(c * q, y + h * th, s * q); if (i < n) for (let k = 0; k < 4; k++) { const A = i * 4 + k, C = i * 4 + (k + 1) % 4; idx.push(A, A + 4, C, C, A + 4, C + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const h = g.toNonIndexed(); h.computeVertexNormals(); return h;
}
export function dome(rx, ry, rz, a0, a1, n = 44, m = 14) { // part of a ball around -z, from the opening a0(phi) back to a1. Angles in radians
  const pos = [], idx = []; for (let i = 0; i <= m; i++) for (let j = 0; j < n; j++) { const f = j / n * 6.283185, s = typeof a0 === 'function' ? a0(f) : a0, e = typeof a1 === 'function' ? a1(f) : a1, a = s + (e - s) * i / m; pos.push(Math.sin(a) * Math.cos(f) * rx, Math.sin(a) * Math.sin(f) * ry, -Math.cos(a) * rz); if (i < m) { const A = i * n + j, C = i * n + (j + 1) % n; idx.push(A, C, A + n, C, C + n, A + n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
