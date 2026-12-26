import * as THREE from 'three';
import { GLTFLoader } from 'three/gltf';
import { MeshoptDecoder } from 'three/meshopt';
import { mergeGeometries, mergeVertices } from 'three/merge';
import { fbm, noise } from './terrain.js';
import { Q, pool, view, light, SunShadow, tex, System, solSystem, starSystem, starPhys, tempRGB, seedOf, rng, detail, basisQuat } from './bodies.js';
import { Stars, MilkyWay, Galaxies, GTYPES, NEBULAE, Nebula, HOLES, holeMesh, GC, fromGal } from './deep.js';
import { NebField } from './nebula.js';
import { SITES, CRAFT, AU, PC, LY, D, RE, RS, G, jd, dirRD, orbit, ecl2eq } from './solar.js';
import { Panel, C, fmtD, fmtV, fmtLight, fmtF, n3, tagTex, fonts } from './ui.js';
import { Hud, ScanFX, pinned, tagPic, d as HD, u as HU, W as W3, GR as HGR, AM as AM3, RD as RD3 } from './hud.js';
const HAM = AM3, HRD = RD3;
import { sound } from './sound.js';
import { Rover, Marks } from './rover.js';
import { Plumes } from './plumes.js';
import * as PL from './play.js';
import { about, understand, voice } from './computer.js';
import { LIST as CHAL, MEDAL, Lander, Dock, STOPS, LAUNCH } from './challenges.js';
import { Nav } from './nav.js';
import { EL, NAMES, atoms, cellOf, planetScan, starScan, wlRGB } from './elements.js';
import * as SH from './shaders.js';
import { SkyShow, EVENTS, eventPose, nextEclipse } from './sky.js';
import * as INSTR from './instruments.js';
import * as WARP from './warp.js';
import * as LANDING from './landing.js';
import { sfx } from './sfx.js';
import * as ARMS from './arms.js';
import * as SHOP from './workshop.js';
import * as TREK from './expedition.js';
import * as GEAR from './gear.js';
import * as DEP from './deposits.js';
import * as PARTS from './parts.js';
import './shipparts.js';
import './roverparts.js';
import * as TP from './toolparts.js';
import * as METRICS from './metrics.js';
import * as ACTIONS from './actions.js';
import * as KIT from './kit.js';
import * as MENUS from './menus.js';
import * as BUILDS from './builds.js';
const MODS = [INSTR, WARP, LANDING, ARMS, SHOP, TREK, GEAR, BUILDS, MENUS];   // each may offer init(), input(dt, xr), step(dt, xr, time) and hits()

const V3 = THREE.Vector3, QT = THREE.Quaternion, $ = i => document.getElementById(i);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => mul(a, 1 / (len(a) || 1)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function rot(q, v) { const { x, y, z, w } = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; }
const inv = q => new QT(-q.x, -q.y, -q.z, q.w), clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = t => t * t * t * (t * (t * 6 - 15) + 10);
const lookQ = (d, u) => new QT().setFromRotationMatrix(new THREE.Matrix4().lookAt(new V3(), new V3(...d), new V3(...u)));

// ---------- quality
const ua = navigator.userAgent, quest = /OculusBrowser|Quest/i.test(ua), phone = !quest && /Android|iPhone|iPad/i.test(ua) || (!quest && navigator.maxTouchPoints > 1 && innerWidth < 900);
const params = new URLSearchParams(location.search);
let store = {}; { let raw = null; try { raw = localStorage.getItem('openuniverse'); store = JSON.parse(raw || '{}'); } catch { try { if (raw) localStorage.setItem('openuniverse.broken', raw); } catch { } } } store = MENUS.mend(store, EL);
const save = Object.assign({ worlds: [], craft: [], samples: {}, done: [], set: {}, el: [], scans: [], km: 0 }, store); const persist = () => { try { localStorage.setItem('openuniverse', JSON.stringify(save)); } catch { } };
const set = Object.assign({ snap: false, vig: true, cockpit: true, labels: true, lamp: 'auto', shadow: true, perf: false, nav: true, surv: false, talk: true, consts: false, streaks: .7, danger: true, q: quest ? 1 : phone ? 0 : 2 }, save.set); save.set = set; const P = save.play = Object.assign(PL.start(), save.play); for (const k of ['up', 'items']) P[k] = Object.assign(PL.start()[k], P[k]);
const career = () => P.mode === 'career';
if (params.has('q')) set.q = clamp(Math.round(+params.get('q')) || 0, 0, 2);
const TIER = [{ grid: 24, split: 1.0, cache: 220, stars: 30000, sky: 256, st: 26, gal: 14000, hole: 60, sh: 1024, steps: 5 }, { grid: 32, split: 1.0, cache: 300, stars: 60000, sky: 384, st: 30, gal: 28000, hole: 70, sh: 1024, steps: 6 }, { grid: 32, split: 2.1, cache: 420, stars: 140000, sky: 512, st: 44, gal: 60000, hole: 130, sh: 2048, steps: 12 }][set.q];
Object.assign(Q, { grid: TIER.grid, split: TIER.split, cache: TIER.cache, steps: TIER.steps, workers: quest || !phone ? 2 : 1 });

// ---------- renderer
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('test') });
R.outputColorSpace = THREE.SRGBColorSpace; R.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.6 : 2)); R.xr.enabled = true; R.xr.setReferenceSpaceType('local'); if (R.xr.setFoveation) R.xr.setFoveation(1); R.xr.setFramebufferScaleFactor(quest ? 1.15 : 1); R.sortObjects = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0); const rig = new THREE.Group(), cam = new THREE.PerspectiveCamera(70, 1, .05, 1e15); rig.add(cam); scene.add(rig);
const sunL = new THREE.DirectionalLight(0xffffff, 3); scene.add(sunL, sunL.target); const amb = new THREE.HemisphereLight(0x9fb6d0, 0x302a26, .5); scene.add(amb);
function size() { const w = innerWidth, h = innerHeight; if (!R.xr.isPresenting) R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 82 : 74; cam.updateProjectionMatrix(); layout(); }

// ---------- state
const JD0 = jd(Date.now());
const S = { pc: [0, 0, 0], m: [0, 0, 0], q: new QT(), att: null, pB: null, qB: null, ride: null, sys: null, JD: JD0, rate: 1, mode: 'fly', v: 0, thr: 0, look: { x: 0, y: 0 }, mv: { x: 0, y: 0, z: 0 }, roll: 0, boost: 0, tgt: null, nd: 1, ref: 1, fade: 0, fadeT: 0, near: null };
const upos = () => add(S.pc, mul(S.m, 1 / PC));
let SUN = -1, names = new Map(), nameList = [], exo = [], exoBy = new Map(), gals = null, galN = [], consts = [], ids = [];

// ---------- systems
function setSys(s) { if (S.sys === s) return; if (S.sys) { scene.remove(S.sys.group); if (S.sys !== sol) S.sys.dispose(); else S.sys.bodies.forEach(b => b.far()); clearCraft(); } S.sys = s; S.att = null; S.ride = null; if (s) { scene.add(s.group); s.time(S.JD); if (s.sol) addCraft(); starLook(s); } stars.dirty = true; tagsReset(); }
const sol = solSystem(); sol.idx = -2;
const starName = i => i === SUN ? 'Sun' : names.get(i) || tyc(i);
function tyc(i) { for (const t of ids) if (t.a && i >= t.base && i < t.base + t.a.length) { const v = t.a[i - t.base]; if (v) return `TYC ${v >>> 18}-${v >>> 4 & 16383}-${v & 15}`; } return 'Star ' + i; }
function sysFor(st) { if (st.i === SUN) return sol; if (S.sys?.idx === st.i) return S.sys; const s = starSystem(st, starName(st.i), exoBy.get(st.i)); s.feh = exoBy.get(st.i)?.[7]; return s; }
function moveTo(pc, m) { S.pc = pc; S.m = m; }
function reanchor(s) { const m = add(mul(sub(S.pc, s.pc), PC), S.m); setSys(s); moveTo(s.pc, m); }

// ---------- star visual
const starM = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.ShaderMaterial({ vertexShader: SH.starVS, fragmentShader: SH.starFS, uniforms: { col: { value: new V3(1, 1, 1) }, det: { value: detail }, uTime: { value: 0 } } })); starM.frustumCulled = false; scene.add(starM);
const glowM = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { col: { value: new V3(1, 1, 1) }, d: { value: new V3(0, 0, -1) }, s: { value: .1 }, a: { value: 1 }, disc: { value: 0 } }, vertexShader: `uniform vec3 d;uniform float s;varying vec2 q;void main(){q=position.xy;vec3 v=mat3(viewMatrix)*d;vec3 a=normalize(cross(v,vec3(0.,1.,.01))),b=cross(a,v);gl_Position=projectionMatrix*vec4((v+(a*q.x+b*q.y)*s)*100.,1.);gl_Position.z=gl_Position.w*.999999;}`, fragmentShader: `precision highp float;varying vec2 q;uniform vec3 col;uniform float a,disc;void main(){float r=length(q);if(r>1.)discard;float x=max(r-disc,0.)/(1.-disc);float g=pow(1.-x,6.)*.9+pow(1.-x,2.5)*.16;float w=1.-smoothstep(.02,.16,r);gl_FragColor=vec4((col*g+vec3(w)*step(disc,.02))*a,1.);}` })); glowM.frustumCulled = false; glowM.renderOrder = -1; scene.add(glowM);
const one = new Float32Array([0, 0, 0, 0, 0]);
function starLook(s) { if (!s.star) return; const c = s.star.am !== undefined && s.sol ? [1, .95, .88] : tempRGB(s.star.T), w = Math.max(...c); s.col = c.map(v => v / w * .55 + .45 * (v / w) ** .5); }

const sky = new SkyShow({ scene, quality: set.q, starM, glowM });

// ---------- deep sky
const stars = new Stars(TIER.stars), own = new Stars(1), mw = new MilkyWay(set.q), cloudG = mw.pts, cloudMW = mw.field; scene.add(stars.mesh, own.mesh, mw.group);
const nebs = NEBULAE.map(d => new Nebula(d)), nebF = new NebField({ R, scene, nebs, q: set.q }); let holeO = null;
const holes = HOLES.map(h => { const s = new System({ n: h.n, pc: h.n === 'Sagittarius A*' ? GC : mul(dirRD(h.ra, h.de), h.d), idx: -10, hole: h }); h.rs = 2 * G * h.M * 1.98847e30 / 299792458 ** 2; h.sys = s; return h; });
const conL = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { off: { value: new V3() }, a: { value: .5 } }, vertexShader: `uniform vec3 off;void main(){gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*normalize(position-off)*100.,1.);gl_Position.z=gl_Position.w*.9999995;}`, fragmentShader: `uniform float a;void main(){gl_FragColor=vec4(.38,.68,.9,a);}` })); conL.frustumCulled = false; conL.renderOrder = -3; conL.visible = false; scene.add(conL);
const sw = new Worker(new URL('./stars-worker.js', import.meta.url), { type: 'module' }); let selBusy = false, selAt = 0; const gets = new Map(); let gid = 0, loaded = 0;
sw.onmessage = ({ data: m }) => {
  if (m.t === 'sel') { selBusy = false; if (S.sys && S.sys.idx !== undefined) { const id = S.sys.sol ? SUN : S.sys.idx; for (let i = 0; i < m.n; i++) if (m.idx[i] === id) m.out[i * 5 + 3] = 99; } stars.set(m); S.nd = m.nd; S.near = m.near; nearCheck(); }
  else if (m.t === 'loaded') { loaded++; stars.dirty = true; S.total = m.total; }
  else if (m.t === 'rush') WARP.rush(m);
  else if (m.t === 'got') { gets.get(m.req)?.(m.r); gets.delete(m.req); }
  else console.warn(m.e);
};
const getStars = a => new Promise(r => { gets.set(++gid, r); sw.postMessage({ t: 'get', ids: a, req: gid }); });
function selStars(force) { const p = upos(), mv = len(sub(p, stars.ref)); if (selBusy || !(force || stars.dirty || mv > Math.max(.02, S.nd * .12, WARP.selStep()))) return; if (performance.now() - selAt < 60) return; selBusy = true; selAt = performance.now(); stars.dirty = false; sw.postMessage({ t: 'sel', p: S.fast ? add(p, mul(WARP.W.h, WARP.W.v / PC * .12)) : p, lim: set.q === 2 ? 9 : 8, cap: Math.round(TIER.stars * (S.gov ?? 1)) }); }
let entering = false;
async function nearCheck() { // slip into a star's system when you get close
  if (S.auto || entering || S.near < 0) return; const d = S.sys ? len(S.m) / PC : 1e9;
  if (!S.fast && S.nd < .06 && S.near !== (S.sys?.sol ? SUN : S.sys?.idx) && S.nd < d * .8) { entering = true; const [st] = await getStars([S.near]); entering = false; if (st && !S.auto) reanchor(sysFor(st)); }
  else if (S.sys && d > (S.sys.hole ? 40 : .5)) { const p = upos(); setSys(null); moveTo(p, [0, 0, 0]); }
}

// ---------- spacecraft and landing site models
const GL = new GLTFLoader(); GL.setMeshoptDecoder(MeshoptDecoder); const models = new Map();
function flatten(root) { // hundreds of small parts become a handful of draw calls
  const by = new Map(); root.traverse(m => { if (!m.isMesh) return; const a = m.material, k = a.map ? a.uuid : 'plain' + (a.metalness > .5 ? 1 : 0), g0 = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) { const s = g0.attributes[n]; if (!s) continue; const it = s.itemSize, f = new Float32Array(s.count * it); for (let i = 0; i < s.count; i++) for (let j = 0; j < it; j++) f[i * it + j] = s.getComponent(i, j); g.setAttribute(n, new THREE.BufferAttribute(f, it)); }
    const N = g.attributes.position.count; if (!g.attributes.normal) g.computeVertexNormals(); g.applyMatrix4(m.matrixWorld); if (a.map) { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 2), 2)); } else { g.deleteAttribute('uv'); const c = new Float32Array(N * 3); for (let i = 0; i < N; i++) c.set([a.color.r, a.color.g, a.color.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    if (!by.has(k)) by.set(k, { a, gs: [] }); by.get(k).gs.push(g); });
  const out = new THREE.Group(); for (const { a, gs } of by.values()) { const g = mergeGeometries(gs); if (!g) continue; const m = a.map ? a : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: Math.min(a.metalness ?? 0, .5) }); if (a.map) m.metalness = Math.min(m.metalness, .4); out.add(new THREE.Mesh(g, m)); } return out;
}
function model(n) { if (!models.has(n)) models.set(n, GL.loadAsync('models/' + n + '.glb').then(g => { const o = g.scene, b = new THREE.Box3().setFromObject(o), c = b.getCenter(new V3()), s = b.getSize(new V3()); const w = new THREE.Group(); o.position.sub(c); o.updateMatrixWorld(true); w.add(flatten(o)); w.traverse(q => q.layers.enable(3)); w.userData = { s, max: Math.max(s.x, s.y, s.z) }; w.traverse(m => { m.frustumCulled = false; if (m.isMesh) m.material.side = THREE.DoubleSide; }); return w; }).catch(e => { console.warn('model', n, e.message); return null; })); return models.get(n); }
let craft = []; const cg = new THREE.Group(); scene.add(cg);
function craftPos(c) { const T = S.JD - JD0; if (c.orb) { const b = sol.body(c.orb), r = b.R + c.alt * 1000, a = (c.ph || 0) * D + 2 * Math.PI * T / c.P, i = c.inc * D, z = rot(b.quat.clone().premultiply(new QT()), [0, 0, 1]), x = nrm(Math.abs(z[2]) > .9999 ? [1, 0, 0] : [z[1], -z[0], 0]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; const k = Math.cos(a) * r, l = Math.sin(a) * r; return add(b.pos, add(mul(x, k), add(mul(y, l * Math.cos(i)), mul(z, l * Math.sin(i))))); } if (c.l2) { const e = sol.body('Earth').pos; return add(e, mul(nrm(e), 1.5e9)); } if (c.sol) return ecl2eq(orbit(c.sol[0] * AU, c.sol[1], 3.4, 76, 330, 360 * (S.JD - 2460668.5) / c.sol[2])); const [ra, de, d] = c.far(S.JD); return mul(dirRD(ra, de), d * AU); }
function addCraft() { craft = CRAFT.map(c => ({ ...c, pos: craftPos(c), g: new THREE.Group() })); craft.forEach(c => { c.g.visible = false; cg.add(c.g); c.g.quaternion.setFromEuler(new THREE.Euler(.4, 1.1, .2)); }); }
function clearCraft() { craft.forEach(c => cg.remove(c.g)); craft = []; }
const siteG = new Map();
function sites() { // put landers on the ground once terrain is known
  const b = S.att; for (const [k, o] of siteG) if (!b || o.b !== b || !b.height) { o.g.removeFromParent(); siteG.delete(k); }
  if (!b?.real || !b.height) return; for (const s of SITES) if (s.b === b.n && s.m && !siteG.has(s.n)) { const d = dirLL(s.lat, s.lon); if (!b.fine(d)) continue; const h = b.ground(d); const p = mul(d, b.R + h); if (len(sub(S.pB, p)) > 3e4) continue; const g = new THREE.Group(); siteG.set(s.n, { g, b, p }); g.position.set(...p); g.quaternion.copy(basisQuat(LANDING.lean(b, d, 2.5, 18), [-d[1], d[0], 1e-4])).multiply(new QT().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))); b.group.add(g);
    model(s.m).then(m => { if (!m) return; const o = m.clone(), k = s.mh / m.userData.s.y; o.scale.setScalar(k); o.position.y = s.mh / 2 - .05; g.add(o); }); if (s.fig) model('astronaut').then(m => { if (!m) return; const o = m.clone(), k = 1.95 / m.userData.s.y; o.scale.setScalar(k); o.position.set(6, .98, 5); o.rotation.y = 2.4; g.add(o); }); }
}
const dirLL = (la, lo) => [Math.cos(la * D) * Math.cos(lo * D), Math.cos(la * D) * Math.sin(lo * D), Math.sin(la * D)];

// ---------- ship: the outside, seen once you step out. workshop.js fills it with the hull, every fitted part, paint and name
const shipX = new THREE.Group(); shipX.visible = false;
const marks = new Marks(1400), rover = new Rover(marks);
const head = new THREE.SpotLight(0xffeccf, 0, 120, .42, .6, 1.2); head.position.set(0, .3, 0); head.target.position.set(0, -.12, -4); rig.add(head, head.target);
const shN = new SunShadow(TIER.sh), shF = new SunShadow(TIER.sh); light.uTap.value = set.q === 0 ? 0 : 1; light.shN.value = shN.rt.depthTexture; light.shF.value = shF.rt.depthTexture; let shT = 0;
const plumes = new Plumes(set.q);
const gnd = () => S.mode !== 'fly';   // on foot or in the rover

// ---------- fade, comfort vignette, laser
const fadeM = new THREE.Mesh(new THREE.SphereGeometry(.4, 16, 12), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); fadeM.renderOrder = 90; fadeM.frustumCulled = false; cam.add(fadeM);
const vigM = new THREE.Mesh(new THREE.SphereGeometry(.45, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'precision highp float;varying vec3 v;uniform float k;void main(){float a=acos(clamp(-normalize(v).z,-1.,1.));gl_FragColor=vec4(0.,0.,0.,smoothstep(1.0-k*.55,1.18-k*.45,a)*step(.01,k)*.96);}' })); vigM.renderOrder = 50; vigM.frustumCulled = false; cam.add(vigM);

// ---------- panels
const menu = new Panel(890, 624, .89, 1.5, 1), menuT = new Panel(1280, 118, 1.28, 1.5, 1), menuR = new Panel(374, 624, .374, 1.5, 1), card = new Panel(580, 690, .58, 1.5, 1), dashP = new Panel(900, 250, .9, 1.3, 1), toast = new Panel(900, 130, .9), talk = new Panel(900, 190, .9), perf = new Panel(460, 520, .46, 1.5), panels = [menu, menuT, menuR, card, dashP, toast, perf, talk]; panels.forEach(p => rig.add(p.mesh)); menu.mesh.visible = card.mesh.visible = toast.mesh.visible = talk.mesh.visible = dashP.mesh.visible = false; dashP.mesh.renderOrder = 88; perf.mesh.renderOrder = 87; toast.mesh.renderOrder = 99; talk.mesh.renderOrder = 98;
for (const p of [menuT, menuR]) Object.defineProperty(p.mesh, 'visible', { get: () => menu.mesh.visible, set() { } });   // the menu is three sheets that open and close as one
{ let d = true; Object.defineProperty(menu, 'dirty', { get: () => d, set(v) { d = v; if (v) menuT.dirty = menuR.dirty = true; } }); } for (const p of [toast, talk]) Object.defineProperty(p.mesh.material, 'visible', { get: () => p.show !== false, set() { } });
function layout() { hud?.layout(R.xr.isPresenting, innerWidth, innerHeight); MENUS.arrange(); menu.dirty = true; }
let toastT = 0, toastA = [];
function say(t, i = 'star', sub = '') { toastA.push([t, i, sub]); if (!toastT) nextToast(); }
function nextToast() { const a = toastA.shift(); if (!a) { toast.mesh.visible = false; toastT = 0; return; } toastT = 4.2; toast.mesh.visible = true; toast.dirty = true; toast.draw = (c, p) => MENUS.drawToast(c, p, a); }

// ---------- targets
const T = { // every destination is one of these
  body: b => ({ k: 'b' + b.n, t: 'body', n: b.n, b, pc: () => b.sys.pc, m: () => b.pos, R: b.R, sys: b.sys }),
  star: s => ({ k: 's' + s.i, t: 'star', n: starName(s.i), s, pc: () => s.p, m: () => [0, 0, 0], ph: s.i === SUN ? sol.star : starPhys(s.am, s.ci, exoBy.get(s.i)?.[2] ?? undefined, exoBy.get(s.i)?.[3] ?? undefined) }),
  gal: i => ({ k: 'g' + i, t: 'gal', n: galN[i], i, R: gals.r[i] * PC, pc: () => [gals.p[i * 3], gals.p[i * 3 + 1], gals.p[i * 3 + 2]], m: () => [0, 0, 0] }),
  mw: () => ({ k: 'mw', t: 'gal', n: 'Milky Way', mw: 1, R: 17000 * PC, pc: () => GC, m: () => [0, 0, 0] }),
  neb: n => ({ k: 'n' + n.n, t: 'neb', n: n.n, o: n, R: n.R * PC, pc: () => n.pc, m: () => [0, 0, 0] }),
  hole: h => ({ k: 'h' + h.n, t: 'hole', n: h.n, h, R: h.rs, sys: h.sys, pc: () => h.sys.pc, m: () => [0, 0, 0] }),
  craft: c => ({ k: 'c' + c.n, t: 'craft', n: c.n, c, R: c.size / 2, sys: sol, pc: () => sol.pc, m: () => craft.find(q => q.n === c.n)?.pos || craftPos(c) }),
  site: s => ({ k: 'p' + s.n, t: 'site', n: s.n, s, b: s.bo || sol.body(s.b), sys: s.bo?.sys || sol, R: 5, pc: () => (s.bo?.sys || sol).pc, m: () => { const b = s.bo || sol.body(s.b); return add(b.pos, rot(b.quat, mul(dirLL(s.lat, s.lon), b.R + b.ground(dirLL(s.lat, s.lon))))); } }),
};
const distTo = t => len(add(mul(sub(t.pc(), S.pc), PC), sub(t.m(), S.m)));
const vecTo = t => add(mul(sub(t.pc(), S.pc), PC), sub(t.m(), S.m));
function pickT(t, quiet) { S.tgt = t; card.mesh.visible = !!t && !(menu.mesh.visible && !R.xr.isPresenting); card.dirty = true; if (!quiet) sound.blip(880); }

// ---------- autopilot
const far0 = t => t.sys?.sol || t.b?.sys?.sol ? len(t.m()) : len(t.pc()) * PC;   // distance from the Sun
function gate(t) { // Career mode: is the drive good enough, is there fuel
  if (!career()) return null; if (far0(t) > PL.RANGE[PL.lv(P, 'drive')]) return ['Out of range', 'lock', 'Star drive reaches ' + PL.TRACKS[0].v.career[PL.lv(P, 'drive')]]; const f = PL.fuelFor(distTo(t)); if (f > P.fuel) return ['Not enough fuel', 'fuel', Math.floor(P.fuel) + ' of ' + f + '. Drill for hydrogen, or ask for a tow home']; return null; }
export { stopTrip };
async function travel(t, then, free) {
  if (!t || jumping || S.trip?.t.k === t.k) return; if (S.ch) { say('Fly this one by hand', 'cup'); return; } if (!free) { const g = gate(t); if (g) { say(...g); sound.blip(200, .3, .1, 'square'); return; } } stopTrip(true); const cost = career() && !free ? Math.min(P.fuel, PL.fuelFor(distTo(t))) : 0; if (cost) { P.fuel -= cost; persist(); } sound.blip(520, .25); menu.mesh.visible = false; if (gnd()) board(); const trip = S.trip = { t, cost, f: 0, stop: () => stopTrip() }, on = () => S.trip === trip && !S.ch && !jumping, go = (...a) => leg(...a, trip);
  let ts = t.sys; if (t.t === 'star') { ts = sysFor(t.s); t.sys = ts; } if (ts && ts !== S.sys) ts.time(S.JD);
  if (t.t === 'craft' && t.c.orb) { // arrive while it is in daylight
    const J = S.JD, o = sol.body(t.c.orb); let bj = J, bs = -2; for (let i = 0; i < 40; i++) { const j = J + t.c.P * i / 40; S.JD = j; sol.time(j); const k = dot(nrm(sub(craftPos(t.c), o.pos)), nrm(mul(o.pos, -1))); if (k > bs) { bs = k; bj = j; } } const keep = S.sys === sol && S.att === null; S.JD = J; sol.time(J); const p0 = craftPos(t.c); S.JD = bj; sol.time(bj); craft.forEach(c => { c.prev = c.pos = craftPos(c); }); if (S.att) fromB(); else if (S.ride) S.m = add(S.m, sub(S.ride.pos, p0)); }
  const from = { pc: S.pc.slice(), m: S.m.slice() }, dir0 = vecTo(t), L = len(dir0), d0 = nrm(dir0); let off;
  const sunD = m => nrm(mul(m, -1));
  if (t.t === 'site') off = null;
  else { let r = { body: t.R * (t.b?.rings ? 5.2 : 3.1), star: (t.ph?.R || 1) * RS * 7, gal: t.R * (t.mw ? 1.5 : 1.9), neb: t.R * 2.4, hole: t.R * 24, craft: t.R * 4.4 }[t.t]; let v = mul(d0, -1); if (t.t === 'body' || t.t === 'craft') v = nrm(add(mul(v, .35), add(mul(sunD(t.m()), .9), [0, 0, .22]))); if (t.t === 'body' && t.b.rings) { const z = rot(t.b.quat, [0, 0, 1]), s = Math.sign(dot(z, sunD(t.m()))) || 1; v = nrm(add(v, mul(z, .32 * s))); } if (t.mw) v = nrm(add(mul(v, .3), fromGal([-.25, -.35, .85]))); if (t.t === 'gal' && !t.mw) { const i = t.i * 3, n = [gals.nn[i], gals.nn[i + 1], gals.nn[i + 2]]; v = nrm(add(v, mul(n, gals.tilt(t.i) * (Math.sign(dot(n, v)) || 1)))); } if (t.t === 'hole') { const N = nrm([.25, .42, .87]); v = nrm(add(sub(v, mul(N, dot(v, N))), mul(N, .13))); } off = mul(v, r); }
  const siteB = t.t === 'site' ? t.b : null, SY = siteB?.sys, up = siteB ? rot(siteB.quat, dirLL(t.s.lat, t.s.lon)) : null;
  if (siteB) { const near = S.att === siteB && dot(nrm(S.pB), dirLL(t.s.lat, t.s.lon)) > .6 && len(S.pB) < siteB.R * 4; if (!near) { off = mul(up, siteB.R * 2.4); if (!await go(from, () => ({ pc: SY.pc, m: add(siteB.pos, off) }), SY, () => siteB.pos, rot(siteB.quat, [0, 0, 1]), d0, 0)) return; trip.f = .5; }
    if (!siteB.height) { say('Scanning the surface', 'land'); await waitFor(() => siteB.height || !on(), 25); } if (!on()) return; if (!siteB.height || S.att !== siteB || gnd()) { stopTrip(true); return; }
    const la = t.s.lat, lo = t.s.lon, k = (t.s.off ? t.s.off * 1000 : 38) / siteB.R / D, d2 = dirLL(la - k, lo + k * .6 / Math.max(.2, Math.cos(la * D))); await fixSun(siteB, d2); if (!on()) return; await siteB.close(d2); if (!on()) return; const h = siteB.ground(d2) + (t.s.m ? 7 : 60), end = () => ({ pc: SY.pc, m: add(siteB.pos, rot(siteB.quat, mul(d2, siteB.R + h))) }); const hor = nrm(sub(dirLL(la, lo), d2)); if (!await go({ pc: S.pc.slice(), m: S.m.slice() }, end, SY, () => add(end().m, mul(rot(siteB.quat, hor), 1e4)), () => rot(siteB.quat, d2), null, 7)) return; S.trip = null; note(t); then?.(); return; }
  if (!await go(from, () => ({ pc: t.pc(), m: add(t.m(), off) }), ts || null, () => t.m(), t.b ? rot(t.b.quat, [0, 0, 1]) : t.mw ? fromGal([0, 0, 1]) : t.t === 'hole' ? nrm([.25, .42, .87]) : null, d0, 0)) return; S.trip = null; note(t); then?.();
}
function stopTrip(quiet) { // end the trip where you are; unused fuel comes back
  const o = S.auto, p = S.trip; S.trip = null; if (o) { S.auto = null; S.v = S.cv = 0; S.fadeT = 0; S.rate = o.rate; attach(); o.stop?.(false); } if (!p && !o) return; if (p?.cost) { P.fuel = Math.min(PL.TANK[PL.lv(P, 'tank')], P.fuel + Math.floor(p.cost * (1 - Math.max(p.f, o ? ease(clamp(o.t, 0, 1)) : 0)))); persist(); } if (!quiet) { say('Trip stopped', 'x'); sound.blip(300, .2); }
}
function leg(A, end, ts, lookAt, up, d0, minT = 0, trip = null) { // resolves true on arrival, false when a trip is stopped. Every caller must check it: a landing that never ended used to block all later ones.
  if (S.auto || !trip) stopTrip(true); if (!trip) S.trip = { t: { k: 'leg' }, cost: 0, f: 0, stop: () => stopTrip() }; const own = S.trip;
  return new Promise(res => { const e = end(), u = typeof up === 'function' ? up : () => up || rot(S.q, [0, 1, 0]), o = WARP.plan(A, e, ts), L = o.len; S.ref = reference(); const a = clamp(S.ref * .4, 4, 1e30), b = clamp(len(sub(e.m, lookAt())) || (len(e.m) || L * .1), 5, 1e30) * .5; const T = Math.max(minT, clamp((3.4 + .55 * Math.max(0, Math.log10(L / a + 1)) + .5 * Math.max(0, Math.log10(L / b + 1))) / WARP.pull() ** .6, 3, 15));
    S.ride = null; S.auto = Object.assign(o, { end, ts, from: S.sys, lookAt, u, L, a, b, T, t: 0, res: () => { if (S.trip === own && !trip) S.trip = null; res(true); }, stop: res, q0: S.q.clone(), rate: S.rate, sw: false }); S.rate = Math.min(S.rate, 60); if (R.xr.isPresenting) { S.auto.wait = .35; S.fadeT = 1; } });
}
const waitFor = (f, s) => new Promise(r => { const t0 = performance.now(), k = () => f() || performance.now() - t0 > s * 1000 ? r() : setTimeout(k, 60); k(); });
const ease = t => t * t * (3 - 2 * t);
function autoStep(dt) {
  const o = S.auto; if (o.wait > 0) { o.wait -= dt; if (S.att) fromB(); if (o.wait <= 0) { S.fadeT = 0; } return; }
  o.t += dt / o.T; const e = o.end(), w = WARP.along(o, ease(clamp(o.t, 0, 1)), e);
  if ((w.half || o.t >= 1) && !o.sw) { o.sw = true; if (o.ts !== S.sys) setSys(o.ts); }
  const m = WARP.pushOut(w.m, S.sys), k = w.c ? w.c.pos : o.A.m, rw = sub(m, w.half && !w.c ? e.m : k), r = w.c ? rot(inv(w.c.quat), rw) : rw, pv = o.pr && o.pc === w.c && o.ph === w.half ? sub(r, o.pr) : null; if (pv) { const v = len(pv); S.v = v / Math.max(dt, .001); if (v > 1e-3) o.h = w.c ? rot(w.c.quat, mul(pv, 1 / v)) : mul(pv, 1 / v); } o.pr = r; o.pc = w.c; o.ph = w.half;
  moveTo(w.pc.slice(), m);
  const tgtLook = add(mul(sub(e.pc, S.pc), PC), sub(o.lookAt(), S.m)); if (len(tgtLook) > 1) { const lk = WARP.look(o, w, nrm(tgtLook)), q = lookQ(lk.d, lk.hid ? lk.up : o.u()); if (R.xr.isPresenting) { if (!o.set) { S.q.copy(q); o.set = 1; } else if (!lk.hid && !o.same && (o.blink || S.q.angleTo(q) > .6)) { o.blink = 1; S.fadeT = 1; if (S.fade > .95) { S.q.copy(q); o.blink = 0; S.fadeT = 0; } } else if (S.q.angleTo(q) > .5) S.q.rotateTowards(q, dt * .25); } else { const f = smooth(clamp(o.t * o.T / 1.6, 0, 1)); if (f < 1) S.q.copy(o.q0).slerp(q, f); else S.q.slerp(q, 1 - Math.exp(-dt * 3.2)); } }
  const c = w.c && !w.c.sun && len(r) < w.c.R * 6 ? w.c : null; S.att = c; if (c) { const i = inv(c.quat); S.pB = rot(i, sub(S.m, c.pos)); S.qB = i.multiply(S.q); }   // stay tied to the world you leave or reach, so its sky and height stay right
  if (!(o.t < 1)) { S.auto = null; S.v = S.cv = 0; S.rate = o.rate; if (o.blink) S.fadeT = 0; if (S.fly) S.fly = 0; attach(); o.res(); sound.blip(700, .3); }
}

// ---------- body frame
function attach() {
  if (!S.sys || S.auto || S.ride) return; let b = null, bd = 1e30; for (const o of S.sys.bodies) { const d = len(sub(S.m, o.pos)) / o.R * (o.p ? .5 : 1); if (d < bd) { bd = d; b = o; } }
  const lim = b?.p ? 3 : 6; if (b && bd < lim && b !== S.att) { S.att = b; const i = inv(b.quat); S.pB = rot(i, sub(S.m, b.pos)); S.qB = i.clone().multiply(S.q); } else if (S.att && len(S.pB) > S.att.R * 7) { S.att = null; }
}
function fromB() { const b = S.att; S.m = add(b.pos, rot(b.quat, S.pB)); S.q.copy(b.quat).multiply(S.qB).normalize(); }
const sunEl = (b, d) => dot(d, rot(inv(b.quat), nrm(mul(b.pos, -1)))) / 1;
async function fixSun(b, d, want = .34) { // jump the clock to local morning if it is dark
  if (sunEl(b, d) > .16) return false; const day = b.pole ? 360 / Math.abs(b.pole[3]) : b.P ? Math.abs(b.P) : b.day || 1; let best = null; const J = S.JD, was = b.pos; for (let i = 1; i <= 240; i++) { S.sys.time(J + day * 1.1 * i / 240); if (sunEl(b, d) > want) { best = J + day * 1.1 * i / 240; break; } } S.sys.time(best ?? J); if (best) { const keep = S.att === b; if (keep) fromB(); else S.m = add(b.pos, sub(S.m, was)); S.JD = best; say('Clock moved to local morning', 'clock', dateS()); } return !!best;
}
const dateS = () => new Date((S.JD - 2440587.5) * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

// ---------- on foot
let shipB = null;
const land = at => LANDING.land(at), stepOut = () => LANDING.out();   // the work is in landing.js
function board() { if (!gnd()) return; suit.fill(); S.dr = 0; S.way = null; if (S.mode === 'drive') rover.remove(); S.mode = 'fly'; LANDING.leave(); marks.clear(); shipX.visible = false; shipX.removeFromParent(); shipB = null; const d = nrm(S.pB); S.pB = mul(d, S.att.R + S.att.ground(d) + 6); fromB(); sound.blip(420, .3); rocks.clear(); }
function toggleRover() { // call the rover to you, or step off it
  const b = S.att; if (!b || !gnd() || LANDING.noRover()) return; if (S.mode === 'drive') { const r = rot(rover.q, [-2.1, 1.2, 0]), d = nrm(add(rover.p, r)); S.pB = mul(d, b.R + LANDING.floor(b, d) + 1.65); S.qB.copy(rover.view).multiply(new QT().setFromAxisAngle(new V3(0, 1, 0), S.yaw)); S.mode = 'walk'; S.vy = 0; S.air = false; level(d); fromB(); dashP.dirty = card.dirty = true; sound.blip(420, .2); return; }
  if (b.g < .05) { say('Gravity is too weak for wheels', 'rover', n3(b.g / 9.80665, 2) + ' g'); return; }
  if (rover.on) rover.remove(); const d = nrm(S.pB); let f = rot(S.qB, [0, 0, -1]); f = nrm(sub(f, mul(d, dot(f, d)))); rover.place(b, S.pB, S.att === b ? lookQ(f, d) : S.qB); S.mode = 'drive'; S.yaw = 0; pitch = -.08; rocks.clear(); sound.blip(620, .25); say('Rover ready', 'rover', R.xr.isPresenting ? 'Left stick drives, left trigger boosts, A hops' : phone ? 'Stick drives, double arrow boosts' : 'WASD drives, Shift boosts, Space hops'); log('rover'); dashP.dirty = card.dirty = true;
}
const rCol = new THREE.Color();
function drive(dt) { TREK.drive(dt); }
function level(d) { const u = rot(S.qB, [0, 1, 0]); S.qB.premultiply(new QT().setFromUnitVectors(new V3(...u).normalize(), new V3(...d))).normalize(); }
function walk(dt) {
  const b = S.att; let d = nrm(S.pB); level(d); const hq = R.xr.isPresenting ? S.qB.clone().multiply(cam.quaternion) : S.qB; let f = rot(hq, [0, 0, -1]); f = sub(f, mul(d, dot(f, d))); if (len(f) < .2) { f = rot(hq, [0, 1, 0]); f = sub(f, mul(d, dot(f, d))); } f = nrm(f); const r = [f[1] * d[2] - f[2] * d[1], f[2] * d[0] - f[0] * d[2], f[0] * d[1] - f[1] * d[0]];
  const sp = (2.4 + S.boost * (S.air ? 34 : 7)) * (b.g < 3 ? 1.35 : 1) * LANDING.L.wade; let mv = add(mul(f, S.mv.z * sp * dt), mul(r, S.mv.x * sp * dt)), h = len(S.pB); const ml = len(mv);
  if (ml > 1e-5 && !S.air && !LANDING.L.raft) { const a = nrm(add(mul(d, h), mul(mv, .8 / ml))), up = (b.ground(a) - b.ground(d)) / .8; if (up > .8) mv = mul(mv, clamp((1.9 - up) / 1.1, 0, 1)); }   // too steep to climb
  d = LANDING.keep(b, nrm(add(mul(d, h), mv))); const g = LANDING.floor(b, d), eye = b.R + g + 1.65;
  if (S.jump && !S.air) { S.vy = Math.min(3.1, Math.sqrt(2 * b.gm / h) * .35); S.air = true; } if (S.jet) { S.vy += (b.g + Math.max(3.2, b.g * .35)) * dt; S.air = true; }
  if (S.air) { S.vy -= b.g * dt; S.vy = clamp(S.vy, -60, 45); h += S.vy * dt; if (h <= eye) { h = eye; if (S.vy < -4) sound.step(); S.vy = 0; S.air = false; } } else { if (h - eye > .5 + b.g * .0) { S.air = true; } h += (eye - h) * Math.min(1, dt * 12); if (Math.abs(h - eye) > 3) h = eye; }
  S.jump = false; const sd = len(mv); S.stp = (S.stp || 0) + (S.air ? 0 : sd); if (S.stp > .78) { S.stp = 0; sound.step(); S.ft = -(S.ft || 1); const ff = add(mul(d, b.R + g), mul(r, S.ft * .13)); marks.put(b, ff, new V3(...f), new V3(...d), .155, .34, 0, 1); } S.pB = mul(d, h); S.v = sd / Math.max(dt, .001); level(d); fromB(); rocks.update(b, d);
}

// ---------- rocks and samples around you
const rocks = (() => {
  // boulders are cut by random planes, then weathered
  const mk = (k, det) => { const r = rng(5 + k * 31); let g = mergeVertices(new THREE.IcosahedronGeometry(1, det).deleteAttribute('uv').deleteAttribute('normal'), 1e-4); const p = g.attributes.position, cut = Array.from({ length: 11 + k * 3 }, () => { const n = new V3(r() - .5, (r() - .5) * .8, r() - .5).normalize(); return [n, .62 + r() * .34]; }), v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let l = 1; for (const [n, d] of cut) { const c = v.dot(n); if (c > .05) l = Math.min(l, d / c); } l += .055 * fbm(v.x * 2.4 + k * 9, v.y * 2.4, v.z * 2.4, 5, 4) + .02 * noise(v.x * 9, v.y * 9, v.z * 9 + k, 8); p.setXYZ(i, v.x * l * (1 + k * .12), v.y * l * .74, v.z * l); } g.computeVertexNormals(); return g; };
  const gs = [mk(0, 3), mk(1, 3), mk(2, 3), mk(0, set.q === 2 ? 11 : 6), mk(1, set.q === 2 ? 11 : 6), mk(2, set.q === 2 ? 11 : 6)], N = 360, U = { ...light }; const mat = new THREE.ShaderMaterial({ vertexShader: SH.rockVS, fragmentShader: SH.rockFS, uniforms: U }); const ms = gs.map(g => { const m = new THREE.InstancedMesh(g, mat, N); m.frustumCulled = false; m.count = 0; m.layers.enable(3); return m; }), root = new THREE.Group(); ms.forEach(m => root.add(m));
  // ore, crystals and loose specimens are in deposits.js
  const gems = DEP.gems; let cells = new Map(), key = '', org = null, bd = null, M4 = new THREE.Matrix4();
  const cell = (b, sz, i, j, la0) => { const s = seedOf(b.n + sz + '/' + i + '/' + j), q = rng(s), o = []; const lat = (i + q()) * sz / b.R, lon = (j + q()) * sz / (b.R * Math.cos(la0)); const den = b.atm && b.sea !== undefined ? .25 : .5; if (q() < den) { const d = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)], h = b.ground(d); if (b.sea !== undefined && h <= b.sea + .5) return null; o.push(d, h, sz > 10 ? .45 + 3.4 * q() ** 5 : .05 + .5 * q() ** 5, q() * 6.28, Math.floor(q() * 3), false); return o; } return null; };
  // a boulder that was cut open leaves a few pieces, now and when you come back
  const broken = (b, k, c) => { if (!c || c[5] || !P.cut?.[b.n]?.includes(k)) return c; const q = rng(seedOf(k)), n = c[2] > .5 ? 5 : 3; for (let i = 0; i < n; i++) { const a = q() * 6.283, r = c[2] * (.35 + q() * .7), x = nrm([c[0][1], -c[0][0], 1e-6]), y = [c[0][1] * x[2] - c[0][2] * x[1], c[0][2] * x[0] - c[0][0] * x[2], c[0][0] * x[1] - c[0][1] * x[0]], d = nrm(add(mul(c[0], b.R), add(mul(x, Math.cos(a) * r), mul(y, Math.sin(a) * r)))); cells.set(k + '#' + i, [d, b.ground(d), c[2] * (.22 + q() * .22), q() * 6.28, Math.floor(q() * 3), false]); } return null; };
  return {
    clear() { root.removeFromParent(); cells.clear(); DEP.reset(); key = ''; bd = null; },
    trim(k) { for (const m of ms) m.count = Math.ceil((m.userData.n || 0) * (k > .8 ? 1 : k > .65 ? .7 : .45)); },
    cell, pick(o, v, max) { // the first boulder a straight line hits
      let best = null; for (const [k, c] of cells) { if (!c || c[5] || c[2] < .12) continue; const r = c[2] * .86, l = bd.R + c[1] + c[2] * .22, x = c[0][0] * l - o[0], y = c[0][1] * l - o[1], z = c[0][2] * l - o[2], t = x * v[0] + y * v[1] + z * v[2], q = x * x + y * y + z * z - t * t; if (t < .4 || t > max + r || q > r * r) continue; const h = Math.max(.3, t - Math.sqrt(r * r - q)); if (h < max && (!best || h < best.t)) best = { t: h, k, s: c[2], at: mul(c[0], l), p: add(o, mul(v, h)) }; } return best;
    },
    cut(k) { const c = cells.get(k); if (!c) return; if (!k.includes('#')) { const L = (P.cut ??= {})[bd.n] ??= []; L.push(k); if (L.length > 150) L.shift(); persist(); cells.set(k, broken(bd, k, c)); } else cells.set(k, null); key = ''; },
    gems, update(b, d) {
      if (bd !== b) { this.clear(); bd = b; b.group.add(root); Object.assign(U, b.u); mat.uniforms = U; mat.needsUpdate = true; }
      const lat = Math.asin(d[2]), lon = Math.atan2(d[1], d[0]); let bud = 26, done = true; const live = new Set(); const rr = Math.max(-1.4, Math.min(1.4, lat));
      for (const [sz, n] of [[4, 9], [30, 7]]) { const la0 = Math.round(rr * b.R / 5e4) * 5e4 / b.R, ci = Math.floor(lat * b.R / sz), cj = Math.floor(lon * b.R * Math.cos(la0) / sz); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { if (i * i + j * j > n * n) continue; const k = sz + '|' + (ci + i) + '|' + (cj + j) + '|' + la0; live.add(k); if (!cells.has(k)) { if (bud-- > 0) cells.set(k, broken(b, k, cell(b, sz, ci + i, cj + j, la0))); else done = false; } } }
      const nk = [...live].length + '' + Math.floor(lat * b.R / 4) + ',' + Math.floor(lon * b.R / 4) + done + cells.size; if (nk === key) return; key = nk; for (const k of cells.keys()) if (!live.has(k.split('#')[0])) cells.delete(k);
      org = mul(d, b.R + b.ground(d)); root.position.set(...org); const c = [0, 0, 0, 0, 0, 0], Up = new V3(), qq = new QT(), q2 = new QT(), Y = new V3(0, 1, 0);
      for (const [k, o] of cells) { if (!o) continue; const [dd, h, s, a, t0] = o, t = s > .42 ? t0 + 3 : t0; const p = sub(mul(dd, b.R + h), org); Up.set(...dd); qq.setFromUnitVectors(Y, Up).multiply(q2.setFromAxisAngle(Y, a)); if (c[t] >= N) continue; M4.compose(new V3(p[0] - dd[0] * s * .12, p[1] - dd[1] * s * .12, p[2] - dd[2] * s * .12), qq, new V3(s, s, s)); ms[t].setMatrixAt(c[t]++, M4); }
      ms.forEach((m, i) => { m.count = c[i]; m.userData.n = c[i]; m.instanceMatrix.needsUpdate = true; }); b.u.upB.value.set(...d);
    },
    grab(p, take) { if (take) GEAR.pickAt(p); }   // nothing is collected by walking past it any more
  };
})();

// ---------- journal and missions
const nSam = () => Object.values(save.samples).reduce((a, b) => a + b.length, 0);
const MIS = [
  { i: 'foot', n: 'One small step', d: 'Walk on the Moon', f: () => has('Moon:walk') }, { i: 'flag', n: 'Hadley Rille', d: 'Visit Apollo 15', f: () => has('Apollo 15, Hadley Rille') }, { i: 'flag', n: 'Mount Sharp', d: 'Stand in Gale Crater', f: () => has('Gale Crater and Mount Sharp') }, { i: 'craft', n: 'Rover friend', d: 'Find Perseverance', f: () => has('Perseverance, Jezero Crater') }, { i: 'up', n: 'Tallest mountain', d: 'Climb Olympus Mons', f: () => has('Olympus Mons') },
  { i: 'planet', n: 'Ring runner', d: 'Fly through Saturn’s rings', f: () => has('rings') }, { i: 'craft', n: 'Golden Record', d: 'Catch Voyager 1', f: () => has('Voyager 1') }, { i: 'star', n: 'Next door', d: 'Reach Proxima Centauri', f: () => has('Proxima Centauri') }, { i: 'world', n: 'Seven sisters', d: 'See all TRAPPIST-1 worlds', f: () => save.worlds.filter(w => /^TRAPPIST-1 [b-h]$/.test(w)).length / 7 }, { i: 'star', n: 'Red giant', d: 'Visit Betelgeuse', f: () => has('Betelgeuse') },
  { i: 'nebula', n: 'Star factory', d: 'Enter the Orion Nebula', f: () => has('Orion Nebula (M 42)') }, { i: 'hole', n: 'Event horizon', d: 'Face Sagittarius A*', f: () => has('Sagittarius A*') }, { i: 'galaxy', n: 'Leaving home', d: 'See the Milky Way whole', f: () => has('Milky Way') }, { i: 'galaxy', n: 'Andromeda', d: 'Cross 2.5 million light-years', f: () => save.worlds.some(w => w.startsWith('Andromeda')) || has('M 31') }, { i: 'galaxy', n: 'Edge of the map', d: 'Go 1.5 billion light-years out', f: () => has('edge') },
  { i: 'gem', n: 'Geologist', d: 'Collect 10 samples', f: () => nSam() / 10, m: 10 }, { i: 'world', n: 'Explorer', d: 'Visit 25 places', f: () => save.worlds.filter(w => !HID.test(w)).length / 25, m: 25 }, { i: 'foot', n: 'Wanderer', d: 'Walk on 8 worlds', f: () => save.worlds.filter(w => w.endsWith(':walk')).length / 8, m: 8 }, { i: 'rover', n: 'Off road', d: 'Drive 10 km', f: () => save.km / 10, m: 10 }, { i: 'atom', n: 'Chemist', d: 'Find 25 elements', f: () => save.el.length / 25, m: 25 }, { i: 'scan', n: 'Alien water', d: 'Scan water on an exoplanet', f: () => has('water') }, { i: 'drill', n: 'Prospector', d: 'Drill 15 times', f: () => (P.dugN || 0) / 15, m: 15 }, { i: 'cup', n: 'The Eagle', d: 'Land Apollo 11 by hand', f: () => P.best.a11 ? 1 : 0 }, { i: 'up2', n: 'Engineer', d: 'Buy 10 upgrades', f: () => (Object.values(P.up).reduce((a, b) => a + b, 0) - 6) / 10, m: 10 },
];
const HID = /:|^(rings|edge|rover|water)$/;
const has = w => save.worlds.includes(w) ? 1 : 0;
function log(w) { if (!save.worlds.includes(w)) { P.rp += /^(edge|rings|rover|water)$/.test(w) ? 0 : w.includes(':') ? 25 : 10; save.worlds.push(w); persist(); check(); } }
function visit(b, how) { log(b.n); if (how) log(b.n + ':' + how); }
function note(t) { log(t.n); if (set.talk) speak(about(t, { planets: t.t === 'star' ? exoBy.get(t.s.i)?.[6].length : 0, light: t.t === 'gal' && !t.mw ? fmtLight(len(t.pc()) * PC) : '' })); if (t.s?.n) log(t.s.n); card.dirty = true; }
function check() { for (const m of MIS) if (!save.done.includes(m.n) && m.f() >= 1) { save.done.push(m.n); P.rp += 100; persist(); say(m.n, 'cup', m.d); sound.win(); } menu.dirty = true; }

// ---------- menus
const ELC = i => { const Z = i + 1, n = [2, 10, 18, 36, 54, 86]; return Z === 1 ? '#8fd3f0' : n.includes(Z) ? '#c9a8f5' : [3, 11, 19, 37, 55, 87].includes(Z) ? '#ff9f8a' : [4, 12, 20, 38, 56, 88].includes(Z) ? '#ffcf7a' : [6, 7, 8, 9, 15, 16, 17, 34, 35, 53].includes(Z) ? '#7fe0a0' : [5, 14, 32, 33, 51, 52].includes(Z) ? '#a9e3c8' : Z >= 57 && Z <= 71 || Z >= 89 ? '#f2b8d8' : '#c4d2de'; };
const M = MENUS.wire({});
const lists = { sol: [], site: [], craft: [], exo: [], temp: [], star: [], neb: [], hole: [], gal: [] };
const CATS = [['find', 'find', 'Search'], ['mark', 'mark', 'Bookmarks'], ['chal', 'cup', 'Challenges'], ['sol', 'planet', 'Solar system'], ['site', 'flag', 'Places to stand'], ['craft', 'craft', 'Spacecraft'], ['temp', 'world', 'Mild exoplanets'], ['exo', 'world', 'All exoplanets'], ['star', 'star', 'Named stars'], ['neb', 'nebula', 'Nebulae'], ['hole', 'hole', 'Black holes'], ['gal', 'galaxy', 'Galaxies'], ['sky', 'eye', 'Sky events']];
let jumping = false;
async function jumpTo(ev) { // move the clock and the ship to an eclipse, aurora or meteor shower
  if (jumping || S.auto) return; jumping = S.busy = true; try { menu.mesh.visible = false; if (S.ch) endCh(); pickT(null, 1); S.fadeT = 1; await waitFor(() => S.fade > .95, 1); if (gnd()) board(); if (S.sys !== sol) { setSys(sol); moveTo(sol.pc.slice(), [0, 0, 0]); }
  const e = ev.find(sol, S.JD); if (!e?.JD) { say('Nothing coming up soon', 'x'); return; } const lead = e.kind === 'total' && e.look === 'sun' ? (ev.n.includes('Luxor') ? 215 : 95) : 0;
  const put = () => { S.JD = e.JD - lead / 86400; sol.time(S.JD); const p = eventPose(sol, e); S.ride = null; S.att = p.b; S.pB = p.pB; S.qB = p.qB; S.cv = 0; S.v = 0; fromB(); craft.forEach(c => { c.pos = craftPos(c); c.prev = c.pos; }); }; S.rate = 1; put(); await waitFor(() => S.att?.height, 20); put(); S.force = true; await new Promise(r => setTimeout(r, 900)); S.quiet = true; say(ev.n, ev.i, dateS() + (ev.sub ? ', ' + ev.sub : '')); log(ev.n); sound.win(); } catch (e) { console.warn('jump', e); if (S.sys && !S.att) attach(); say('Could not get there', 'x', ev.n); } finally { S.fadeT = 0; jumping = S.busy = false; } }
function fillLists() {
  lists.sol = [{ n: 'Sun', i: 'sun', c: '#ffd27a', r: 109, go: async () => T.star((await getStars([SUN]))[0]), d: () => len(upos()) * PC }, ...sol.bodies.map(b => ({ n: b.n, i: b.p ? 'world' : 'planet', c: b.kind === 'gas' ? '#e9c48e' : '#9cc9dd', ind: b.p ? 1 : 0, r: b.R / RE, body: b, go: () => T.body(b), d: () => distTo(T.body(b)) }))];
  lists.site = SITES.map(s => ({ n: s.n, i: 'flag', c: '#ffb454', sub: s.b, site: s, go: () => T.site(s), d: () => distTo(T.site(s)) })); lists.craft = CRAFT.map(c => ({ n: c.n, i: 'craft', c: '#c7d2dc', craft: c, go: () => T.craft(c), d: () => len(add(mul(sub(sol.pc, S.pc), PC), sub(craftPos(c), S.m))) }));
  const ex = []; for (const s of exo) for (const p of s[6]) ex.push([s, p]); const L = {}; const mk = ([s, p]) => ({ n: p[0], i: 'world', c: p[6] && p[6] < 320 && p[6] > 200 ? '#7fe0a0' : '#c9a58a', r: p[2] ? p[2] * 11 : null, sub: p[7] || '', id: s[0], go: async () => { const [st] = await getStars([s[0]]); if (S.sys?.idx !== st.i) { L.s = sysFor(st); L.s.time(S.JD); } const sy = S.sys?.idx === st.i ? S.sys : L.s; const b = sy.body(p[0]); return b ? T.body(b) : T.star(st); } });
  const near = ex.map(e => [exoD.get(e[0][0]) ?? 1e9, e]).sort((a, b) => a[0] - b[0]); lists.exo = near.map(([d, e]) => ({ ...mk(e), d: () => Math.abs(d - 0) * PC }));
  const teq = (s, p) => { const t = s[2] || 5000, r = s[3] || .8, a = p[3] || (p[4] ? ((s[4] || .8) * (p[4] / 365.25) ** 2) ** (1 / 3) : 0); return a ? t * Math.sqrt(r * .00465 / (2 * a)) : 0; };
  lists.temp = near.filter(([, [s, p]]) => { const t = teq(s, p), r = p[2] ? p[2] * 11 : p[1] ? (p[1] * 318) ** .3 : 9; return t > 180 && t < 285 && r < 2; }).map(([d, e]) => ({ ...mk(e), c: '#7fe0a0', d: () => d * PC }));
  lists.star = nameList.filter(n => !/ [A-Z][A-Za-z]{2}$|^(GJ|Gl|NN|Wo|HIP|HD) ?\d|\d{3}/.test(n[1])).sort((a, b) => a[1].localeCompare(b[1])).map(n => ({ n: n[1], i: 'star', c: { O: '#9db8ff', B: '#a9c4ff', A: '#d3e0ff', F: '#f7f5ff', G: '#ffeeb8', K: '#ffcb8a', M: '#ff9a66' }[(n[2] || 'G')[0]] || '#fff', sub: n[2], sid: n[0], go: async () => T.star((await getStars([n[0]]))[0]), d: null }));
  lists.neb = nebs.map(n => ({ n: n.n, i: 'nebula', c: '#ff8fa0', neb: 1, go: () => T.neb(n), d: () => distTo(T.neb(n)) })); lists.hole = holes.map(h => ({ n: h.n, i: 'hole', c: '#ffb454', go: () => T.hole(h), d: () => distTo(T.hole(h)) }));
  lists.sky = EVENTS.map(e => ({ n: e.n, i: e.i, c: '#a9e8c0', sub: e.sub, ev: e }));
  if (gals) { const o = [...Array(gals.named).keys()].map(i => [Math.hypot(gals.p[i * 3], gals.p[i * 3 + 1], gals.p[i * 3 + 2]), i]).filter(([, i]) => gals.r[i] > 900).sort((a, b) => a[0] - b[0]).slice(0, 900); lists.gal = [{ n: 'Milky Way', i: 'galaxy', c: '#ffe0b0', go: () => T.mw(), d: () => distTo(T.mw()) }, ...o.map(([, i]) => ({ n: galN[i], i: 'galaxy', c: GTYPES[gals.t[i]][0] === 'E' ? '#ffcf9a' : '#a9c8ff', sub: GTYPES[gals.t[i]], go: () => T.gal(i), d: () => distTo(T.gal(i)) }))]; const f = [...Array(gals.n).keys()].sort((a, b) => Math.hypot(gals.p[b * 3], gals.p[b * 3 + 1], gals.p[b * 3 + 2]) - Math.hypot(gals.p[a * 3], gals.p[a * 3 + 1], gals.p[a * 3 + 2])).slice(60, 72); lists.gal.splice(1, 0, ...f.slice(0, 1).map(i => ({ n: 'Farthest mapped: ' + galN[i], i: 'galaxy', c: '#ff9a8a', go: () => T.gal(i), d: () => distTo(T.gal(i)) }))); }
}
const exoD = new Map();
menu.draw = MENUS.draw; menuT.draw = MENUS.drawT; menuR.draw = MENUS.drawR;
async function surprise() { const L = lists[['exo', 'temp', 'star', 'neb', 'gal', 'site', 'sol'][Math.floor(Math.random() * 7)]]; const o = L[Math.floor(Math.random() * L.length)]; if (!o) return; const t = await o.go(); pickT(t); toggleMenu(false); travel(t); }
function toggleMenu(on = !menu.mesh.visible) { if (on && !menu.mesh.visible) MENUS.open(true); menu.mesh.visible = on; menu.dirty = true; if (on && MP.on) { MP.on = false; mapDraw(); } sound.blip(on ? 740 : 500); }

// ---------- the interface around you
const hud = new Hud(rig, cam, R), fx = new ScanFX(rig), imgs = new Map(), V3a = v => new V3(...v), spl = s => { const i = s.indexOf(' '); return i < 0 ? [HD(s)] : [HD(s.slice(0, i)), HU(s.slice(i + 1))]; };
function getImg(u) { if (!imgs.has(u)) { imgs.set(u, null); const i = new Image(); i.src = u; i.decode().then(() => { const c = document.createElement('canvas'), k = Math.min(1, 512 / Math.max(i.width, i.height)); c.width = Math.max(1, Math.round(i.width * k)); c.height = Math.max(1, Math.round(i.height * k)); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, c.width, c.height); imgs.set(u, { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data }); MP.need = true; }).catch(() => { }); } return imgs.get(u); }
const palC = b => { const k = b.pal?.[Math.min(2, (b.pal?.length || 1) - 1)] ?? 0x8fa7b5; return [(k >> 16) / 255, (k >> 8 & 255) / 255, (k & 255) / 255]; };
const angR = t => { const d = distTo(t), r = t.t === 'body' ? t.b.R : t.t === 'star' ? t.ph.R * RS : t.R || 0; return Math.asin(Math.min(.999, r / Math.max(d, r * 1.0001))); };
function statsOf(t) { const e = t.b?.est || [], q = (k, L) => e.includes(k) ? [...L, HU('≈', .7, HAM)] : L; if (t.t === 'body') { const b = t.b; return [q('size', ['icon:size', HD(n3(b.R / RE)), HU('× Earth')]), q('mass', ['icon:land', HD(n3(b.g / 9.80665, 2)), HU('g')]), q('temp', ['icon:heat', HD(Math.round((b.T - 273.15) * 1.8 + 32).toLocaleString('en-US')), HU('°F')]), !b.real ? ['icon:dice', { t: 'Imagined', c: HAM }] : !b.tex && b.landable ? ['icon:dice', { t: 'Surface imagined', c: HAM }] : null]; }
  if (t.t === 'star') { const x = exoBy.get(t.s.i); return [['icon:size', HD(n3(t.ph.R)), HU('× Sun')], ['icon:heat', HD(Math.round((t.ph.T - 273.15) * 1.8 + 32).toLocaleString('en-US')), HU('°F')], ['icon:sun', HD(n3(t.ph.L)), HU('× Sun')], x ? ['icon:world', HD(x[6].length)] : null]; }
  if (t.t === 'gal') return [['icon:galaxy', t.mw ? 'SBbc' : GTYPES[gals.t[t.i]]], ['icon:size', ...spl(n3(t.R * 2 / LY) + ' ly')]]; if (t.t === 'hole') return [['icon:hole', HD(n3(t.h.M)), HU('Suns')]]; if (t.t === 'craft') return [['icon:size', HD(n3(t.c.size)), HU('m')]]; if (t.t === 'site') return [['icon:flag', t.s.b], t.s.y ? ['icon:clock', String(t.s.y)] : null]; return [['icon:size', ...spl(n3(t.R / LY * 2) + ' ly')]]; }
// the travel map
const MP = { on: false, focus: null, need: false };
function mapDraw() { MP.need = false; const s = S.sys; if (!MP.on || !s) { hud.setMap(null); return; } const f = MP.focus, all = s.bodies.filter(b => f ? b.p === f.n : !b.p), big = f ? all : all.filter(b => b.R > 1e6 || b.kind === 'gas'), L = (big.length > 2 ? big : all).slice().sort((a, b) => len(sub(a.pos, f?.pos || [0, 0, 0])) - len(sub(b.pos, f?.pos || [0, 0, 0]))).slice(0, 12), R0 = b => clamp(.0102 * (b.R / 1e6) ** .36, .0075, .050) * (f ? 1.25 : 1), im = b => b.tex ? getImg('tex/' + b.tex + '_s.jpg') : null, t = S.tgt; if (t?.t === 'body') MP.sel = t.b;
  hud.setMap({ sunR: f ? .060 : .044, sunC: f ? palC(f) : s.sol ? [1, .86, .60] : (s.col || [1, .9, .7]), sunImg: f ? im(f) : null, sunHit: f ? { up: 1 } : { star: 1 }, list: L.map(b => { const v = sub(b.pos, f?.pos || [0, 0, 0]), q = T.body(b), sel = t?.k === q.k, m = distTo(q); return { b, n: b.n, r: R0(b), kind: b.kind, col: palC(b), img: im(b), ring: !!b.rings, a: Math.atan2(v[1], v[0]), sel, info: sel ? [...spl(fmtD(m)), ...(career() ? ['icon:fuel', HD(PL.fuelFor(m), 1, gate(q) ? HRD : HGR)] : [])] : null }; }) }); }
function openMap(on = !MP.on) { if (on && !S.sys) { toggleMenu(true); M.tab = 'go'; return; } MP.on = on; MP.focus = null; if (on) menu.mesh.visible = false; mapDraw(); sound.blip(on ? 740 : 500); }
function mapPick(q) { if (q.up) { MP.focus = null; } else if (q.star) { const s = S.sys; pickT(T.star(s.sol ? { i: SUN, p: [0, 0, 0], am: 4.83, ci: .656 } : { i: s.idx, p: s.pc, am: s.star.am, ci: s.star.ci }), 1); } else { const k = T.body(q.b); if (S.tgt?.k === k.k && !MP.focus && S.sys.bodies.some(b => b.p === q.b.n)) MP.focus = q.b; pickT(k, 1); } sound.blip(880); mapDraw(); }
const goCat = k => { MP.on = false; mapDraw(); toggleMenu(true); M.tab = 'go'; M.cat = k; M.pg = 0; M.letter = ''; M.kb = true; };
function scanHere() { if (S.att) { pickT(T.body(S.att), 1); scan(); } }
const HP = (k, i, t, f, o = {}) => ({ k, icon: i, label: t, f: () => { sound.blip(); f(); }, ...o });
const padList = () => ACTIONS.list(MP.on ? 'map' : gnd() ? 'foot' : 'console');   // the keys you have right now
const trailB = { t: 0, L: null }; let hudT = 0;
function hudStep(dt, xr) {
  const w = gnd(), b = S.att, iq = inv(S.q), menuUp = menu.mesh.visible, ch = S.ch, t = S.tgt; hud.frame(xr, innerHeight); hudT += dt; const slowT = hudT > .12; if (slowT) hudT = 0; if (MP.on && (w || S.auto || !S.sys || ch)) { MP.on = false; mapDraw(); } if (MP.need) mapDraw();
  dashP.mesh.visible = !!ch && (xr || !menuUp); card.mesh.visible = !!SC.res && SC.hold <= 0 && (xr || !menuUp) && !ch && !MP.on; const show = (xr || !menuUp) && $('intro').hidden; toast.mesh.material.visible = talk.mesh.material.visible = show;
  // places on the ground, and the way back when your air runs low
  let eye = 1.65, quiet = false; if (w && b?.height && show) { const d = nrm(S.pB), F = nav.frame(d), f = rot(S.qB, [0, 0, -1]), head = Math.atan2(dot(f, F.e), dot(f, F.n)), iB = inv(S.qB), h = eye = clamp(len(S.pB) - b.R - LANDING.floor(b, d), .4, 60), rel = p => rot(iB, sub(p, S.pB)), low = set.surv && (suit.air < .2 || suit.pow < .2), pins = [], dist = p => len(sub(p, S.pB));
    if (shipB && (low || dist(shipB) > 30)) pins.push({ p: rel(shipB), c: AM3, l: ['icon:ship', 'Ship', ...spl(fmtD(dist(shipB)))] }); if (S.way) pins.push({ p: rel(S.way), c: W3, l: ['icon:mark', ...spl(fmtD(dist(S.way)))] }); if (rover.on && S.mode !== 'drive' && rover.b === b && dist(rover.p) > 25) pins.push({ p: rel(rover.p), c: HGR, l: ['icon:rover', ...spl(fmtD(dist(rover.p)))] }); hud.setPins(pins, h);
    trailB.t -= dt; if (low && shipB && dist(shipB) > 4) { if (trailB.t <= 0) { trailB.t = .7; const n = Math.min(48, Math.max(6, Math.round(dist(shipB) / 1.1))), G = []; const e = mul(shipB, 1), a = S.pB; for (let i = 0; i < n; i++) { const k = (i + 1.2) * Math.min(1.25, dist(shipB) / n) / dist(shipB); if (k > .96) break; const q = nrm(add(a, mul(sub(e, a), k))); G.push(mul(q, b.R + b.ground(q) + .05)); } trailB.L = G; } hud.setTrail(trailB.L.flatMap((p, i) => { const v = rel(p), l = Math.hypot(v[0], v[2]) || 1, ux = v[0] / l, uz = v[2] / l, z = .024 + l * .0012; return [[v, AM3, z], [[v[0] - ux * .13 + uz * .12, v[1], v[2] - uz * .13 - ux * .12], AM3, z], [[v[0] - ux * .13 - uz * .12, v[1], v[2] - uz * .13 + ux * .12], AM3, z]]; })); } else hud.setTrail(null);
    // the map above your wrist
    const mo = ARMS.mapOn(xr); if (mo) { if (slowT || !hud.wPts) { const pts = hud.wPts = []; if (shipB) pts.push({ p: shipB, c: AM3, key: 1, icon: 'ship', name: 'Ship' }); if (S.way) pts.push({ p: S.way, c: W3, key: 1, icon: 'mark', name: 'Marker', way: 1 }); if (rover.on && S.mode !== 'drive' && rover.b === b) pts.push({ p: rover.p, c: HGR, key: 1, icon: 'rover', name: 'Rover' }); const more = []; for (const g of rocks.gems.values()) more.push({ p: g.userData.p, c: HGR, icon: 'gem', name: 'Sample' }); if (b.sys.sol) for (const q of SITES) if (q.b === b.n) more.push({ p: mul(dirLL(q.lat, q.lon), b.R), c: W3, icon: 'flag', name: q.n.split(',')[0] }); for (const m of P.marks) if (m.t === 'spot' && sameW(m)) more.push({ p: mul(m.d, b.R), c: HGR, icon: 'mark', name: m.n }); for (const q of more) { const r = nav.M ? Math.hypot(...nav.at(nav.M, q.p)) : 0; q.d = dist(q.p) + (r > (nav.M?.sp || 1e9) * .49 ? 1e8 : 0); } more.sort((x, y) => x.d - y.d); let gm = 0; for (const q of more) if (pts.length < 9 && (q.icon !== 'gem' || gm++ < 4)) pts.push(q); }   // nearest first, what is on the map before what is not
      hud.setWrist({ nav, pos: S.pB, north: mo.yaw - head, me: mo.yaw - mo.look, pts: hud.wPts, tip: mo.tip, face: mo.face }, dt); } else { hud.setWrist(null); hud.wPts = null; }
    quiet = !!mo;
  } else { hud.setPins(null); hud.setTrail(null); hud.setWrist(null); }
  INSTR.ringStep(dt, xr, { show, foot: w, eye, quiet, ready: $('intro').hidden });
  // name tags on the thing itself, and scans
  const sc = SC.k && SC.t && (!SC.res || SC.hold > 0) ? SC.t : null; let o = null;
  if (show && !menuUp && !MP.on && !(ch?.sim)) { if (sc && SC.gnd) o = { v: nrm([Math.sin(-(hud.fy || 0)), -.10, -Math.cos(hud.fy || 0)]), a: .02, scan: 1, name: [{ t: SC.t.n, w: 700 }], dist: null, stats: [], pct: SC.res ? 0 : SC.p, pctAt: [-(hud.fy || 0) / D, -2] }; else if (t && !w) { const m = distTo(t), v = rot(iq, nrm(vecTo(t))), g = career() ? gate(t) : null; o = { v, a: angR(t), wide: t.b?.rings ? t.b.rings.b * 1e3 / t.b.R : 1, name: [{ t: t.n.length > 26 ? t.n.slice(0, 25) + '…' : t.n, f: t.n.length < 15 ? 'd' : undefined, w: 700, s: t.n.length > 18 ? .72 : 1 }], dist: [...spl(fmtD(m)), ...(career() ? ['icon:' + (far0(t) > PL.RANGE[PL.lv(P, 'drive')] ? 'lock' : 'fuel'), HD(PL.fuelFor(m), 1, g ? HRD : HGR)] : [])], stats: S.auto ? [] : statsOf(t), chips: S.auto ? null : [{ k: 'keep', icon: 'mark', on: markOf(t) >= 0, f: () => toggleMark(t) }, { k: 'drop', icon: 'x', f: () => pickT(null) }] }; if (sc) { o.scan = 1; o.pct = SC.res ? 0 : SC.p; if (SC.at) o.pctAt = SC.at; } } }
  if (o) o.avoid = msgBoxes(); if (o && sc && SC.pre) o.els = SC.pre.filter((_, i) => SC.res && SC.hold > 0 || !SC.res && SC.p > .3 + i * .2); if (slowT || !o || !hud.lastO || o.scan) { hud.target(o); } else if (o && !hud.tag.visible) hud.target(o); else if (o) hud.target({ ...hud.lastO, v: o.v, a: o.a }); if (slowT || !o || !hud.lastO) hud.lastO = o;
}
// ---------- scanning
const SC = { k: null, p: 0, res: null, t: null, hold: 0 };
function learn(list) { let n = 0; for (const f of list) for (const a of atoms(f)) if (!save.el.includes(a)) { save.el.push(a); n++; } if (n) { P.rp += 10 * n; persist(); } check(); return n; }
const scanR = t => distTo(t) < PL.SCAN[PL.lv(P, 'scan')] * (1 + PARTS.stat('suit', 'scan'));
const canScan = t => t && (t.t === 'body' || t.t === 'star') && (scanR(t) || t.t === 'body' && S.sys === t.b.sys || t.t === 'star' && (S.sys && (S.sys.sol ? SUN : S.sys.idx) === t.s.i));
const scanOf = t => t.t === 'body' ? planetScan(t.b, t.b.sys.feh) : starScan(t.ph, t.s.i === SUN ? 0 : exoBy.get(t.s.i)?.[7], t.s.i === SUN, t.s.ci);
function scan() { const t = S.tgt; if (!canScan(t)) { say('Too far to scan', 'scan', 'Travel there first'); return; } if (SC.k === t.k && !SC.res) { SC.k = null; fx.free(); return; } if (MP.on) openMap(false); SC.k = t.k; SC.t = t; SC.p = .001; SC.res = null; SC.hold = 0; SC.at = null; SC.gnd = gnd(); const r = scanOf(t), L = (r.star ? r.star : SC.gnd && r.ground.length ? r.ground : r.air.length ? r.air : r.ground).filter(x => x[1]).slice(0, 3); SC.pre = L.map(([f, v]) => [sub1(f), pct(v).replace('%', ''), NAMES[f] || f]); sound.blip(300, 1.6, .06, 'sawtooth');
  const n = [9000, 14000, 40000][set.q] * (S.gov ?? 1); if (SC.gnd) { fx.ground([1800, 2600, 5200][set.q]); fx.b = S.att; fx.o0 = { p: S.pB.slice(), q: S.qB.clone() }; } else { fx.free(); const a = angR(t); if (a > .010 && a < .62) { const b = t.b, im = b?.tex ? 'tex/' + b.tex + '_s.jpg' : null, ri = b?.rings ? 'tex/' + b.rings.tex + '.png' : null; if (im) getImg(im); if (ri) getImg(ri); fx.want = { im, ri, b, t, n }; } else fx.want = null; } }
function scanStep(dt) {
  if (!SC.k) { if (fx.cur) fx.free(); return; } if (S.tgt?.k !== SC.k || SC.gnd !== gnd() || S.auto) { SC.k = null; SC.res = null; SC.hold = 0; fx.free(); return; }
  if (fx.want) { const w = fx.want, i = w.im && imgs.get(w.im), r = w.ri && imgs.get(w.ri); if ((!w.im || i) && (!w.ri || r) || SC.p > .2) { const b = w.b; fx.build({ key: SC.k, n: Math.round(w.n * (r ? .8 : 1)), img: i || null, col: b ? palC(b) : tempRGB(w.t.ph.T).map((v, j, a) => v / Math.max(...a)), kind: b?.kind, em: !b, flat: b?.flat || 0, ring: r ? { img: r, a: b.rings.a * 1e3 / b.R, b: b.rings.b * 1e3 / b.R } : null }); fx.want = null; } }
  if (fx.cur === 'ground') { const L = fx.L, N0 = fx.gr.n, b = fx.b; for (let k = 0; k < 260 && L.length < N0 && b?.height; k++) { const i = L.length, r = 1.6 + 30 * (i / N0) ** .62, a = i * 2.399963, l = [Math.cos(a) * r, 0, Math.sin(a) * r], q = nrm(add(fx.o0.p, rot(fx.o0.q, l))); L.push([mul(q, b.R + b.ground(q) + .03), [1, 1, 1],   .026 + r * .0023]); } fx.g.visible = true; const iB = inv(S.qB); fx.gr.set(L.map(q => [rot(iB, sub(q[0], S.pB)), q[1], q[2]])); fx.gr.u.wv.value = SC.res ? 32 + (3.4 - SC.hold) * 9 : SC.p * 32; fx.gr.u.a.value = SC.res ? clamp(SC.hold / 1.2, 0, 1) : 1; }
  else if (fx.o) { const t = SC.t, iq = inv(S.q), q = t.b ? t.b.quat.clone().premultiply(iq) : new QT(), e = t.b ? nrm(rot(iq, mul(t.b.pos, -1))) : [0, 0, 1], a = angR(t), out = SC.res ? clamp((SC.hold - .1) / 1.3, 0, 1) : 1, pr = SC.res ? smooth(out) : smooth(clamp(SC.p * 1.06, 0, 1)); SC.at = fx.planet(rot(iq, nrm(vecTo(t))), a, q, e, pr, 1, new THREE.Matrix4().copy(cam.matrix).invert()); if (a > .7) fx.free(); }
  if (SC.res) { if (SC.hold > 0) { SC.hold -= dt; if (SC.hold <= 0) { fx.free(); card.dirty = true; } } return; }
  SC.p += dt / 3.4; if (Math.floor(SC.p * 12) !== Math.floor((SC.p - dt / 3.4) * 12)) sound.blip(500 + SC.p * 700, .05, .05); if (SC.p < 1) return;
  const t = SC.t, r = SC.res = scanOf(t), L = t.t === 'body' ? [...r.air, ...r.ground].map(x => x[0]) : [...r.star.map(x => x[0]), ...r.seen]; SC.hold = 3.4; card.dirty = true; if (!save.scans.includes(t.n)) { save.scans.push(t.n); P.rp += 15; } if (t.t === 'body' && t.b.real && !t.b.sys.sol && r.airS === 'ok' && r.air.some(x => x[0] === 'H2O')) log('water'); const n = learn(L); persist(); sound.win(); buzz(.5, 80); if (n) say(n + (n > 1 ? ' new elements' : ' new element'), 'atom', t.n); }
const pct = v => v >= 10 ? Math.round(v) + '%' : v >= .1 ? +v.toPrecision(2) + '%' : v >= .001 ? +v.toPrecision(1) + '%' : 'trace';
const sub1 = f => f.replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]);
card.draw = MENUS.drawCard; dashP.draw = MENUS.drawCh;
const place = () => { const g = mw.gp || [9, 0, 0], r = Math.hypot(...g); return r < 18 ? 'Milky Way' : r < 1500 ? 'Local Group' : 'Between galaxies'; };

// ---------- ship's computer
const TR = { Ni: 'Nickel', Cu: 'Copper', Li: 'Lithium', Co: 'Cobalt', Zn: 'Zinc', Cr: 'Chromium', Mn: 'Manganese', Nd: 'Neodymium', W: 'Tungsten', Ag: 'Silver', Au: 'Gold', Pt: 'Platinum', U: 'Uranium' };
const CH = { log: [], mic: 'idle', q: '', t: 0 };
function speak(t) { if (!t) return; CH.t = Math.max(4.5, t.length / 13); CH.log.push(['ship', t]); if (CH.log.length > 12) CH.log.shift(); talk.mesh.visible = true; talk.dirty = menu.dirty = true; voice.on = sound.on; voice.say(t); }
talk.draw = MENUS.drawTalk;
let INDEX = null;
function index() { if (INDEX) return INDEX; const a = [], put = (o, w) => a.push({ n: o.n, l: o.n.toLowerCase(), o, w }); lists.sol.forEach(o => put(o, 0)); lists.site.forEach(o => put(o, 1)); lists.craft.forEach(o => put(o, 1)); lists.hole.forEach(o => put(o, 1)); lists.neb.forEach(o => put(o, 1)); lists.star.forEach(o => put(o, 2)); lists.sky.forEach(o => put(o, 3)); lists.exo.forEach(o => put(o, 3)); const S1 = new Set(lists.star.map(o => o.n)); for (const n of nameList) if (!S1.has(n[1])) put({ n: n[1], i: 'star', c: '#d3e0ff', sub: n[2], go: async () => T.star((await getStars([n[0]]))[0]) }, 4); if (gals) for (let i = 0; i < gals.named; i++) put({ n: galN[i], i: 'galaxy', c: '#a9c8ff', sub: GTYPES[gals.t[i]], go: () => T.gal(i), d: () => distTo(T.gal(i)) }, 4); return INDEX = a; }
function find(q, max = 60) { q = q.toLowerCase().trim(); if (!q) return []; const r = []; for (const e of index()) { const k = e.l.indexOf(q); if (k < 0) continue; const s = (e.l === q ? 0 : k === 0 ? 10 : /[ (]/.test(e.l[k - 1]) ? 20 : 40) + e.w * 2 + e.l.length * .05; r.push([s, e.o]); } return r.sort((a, b) => a[0] - b[0]).slice(0, max).map(x => x[1]); }
const SUGGEST = [['Apollo 15, Hadley Rille', 'You could walk to the edge of a real canyon on the Moon'], ['Tiger stripes geysers', 'Ocean water is erupting into space there right now'], ['Saturn', 'The rings are at a good angle'], ['Gale Crater and Mount Sharp', 'Climb a mountain on Mars'], ['TRAPPIST-1 e', 'One of seven rocky planets around a single small star'], ['Orion Nebula (M 42)', 'Hundreds of stars are being born inside'], ['Sagittarius A*', 'The black hole at the center of our galaxy'], ['Pele volcano', 'It throws sulfur 300 kilometers high'], ['Voyager 1', 'The farthest thing people have ever sent'], ['Milky Way', 'See the whole galaxy from outside'], ['Betelgeuse', 'A star that will explode one day'], ['Huygens landing site', 'The farthest place anything has ever landed']];
async function nearest(k) { if (k === 'star') { const id = S.near; if (id >= 0 && !(S.sys && id === (S.sys.sol ? SUN : S.sys.idx))) return T.star((await getStars([id]))[0]); }
  const here = upos(); let b = null, bd = 1e40; for (const o of lists[k]) { let d; if (o.id !== undefined) { const q = exoP.get(o.id); if (!q) continue; d = len(sub(q, here)) * PC; if (S.sys?.idx === o.id) continue; } else if (o.d) d = o.d(); else continue; if (k === 'gal' && o.n === 'Milky Way' && d < 3e20) continue; if (d < bd && d > 1e5) { bd = d; b = o; } } return b?.go(); }
const exoP = new Map();
async function goTo(t, line) { pickT(t, 1); const g = !career() ? null : gate(t); if (g) { speak(`I can't take you to ${t.n}. ${g[2]}.`); return; } speak(line || `Setting course for ${t.n}.`); toggleMenu(false); travel(t); }
async function ask(q) {
  q = (q || '').trim(); if (!q) return; CH.log.push(['you', q]); CH.q = ''; menu.dirty = true; sound.blip(900, .06); const r = understand(q), t = S.tgt, b = S.att; if (S.ch && !['quiet', 'help'].includes(r.do)) { speak('Finish the challenge first, or press Quit.'); return; }
  switch (r.do) {
    case 'home': pickT(T.body(sol.body('Earth')), 1); toggleMenu(false); speak('Taking you home.'); travel(S.tgt, null, true); break;
    case 'near': { const x = await nearest(r.k); if (!x) { speak("I couldn't find one."); break; } const m = distTo(x); await goTo(x, (r.w === 'ocean' || r.w === 'water' ? `No ocean has been confirmed beyond our solar system. The nearest world mild enough for one is ${x.n}` : `The nearest is ${x.n}`) + `, ${fmtD(m).replace(' ly', ' light-years').replace('AU', 'astronomical units')} away. Setting course.`); break; }
    case 'go': { const ev = EVENTS.find(e => e.n.toLowerCase().includes(r.n)); const f = find(r.n, 1)[0]; if (!f && !ev) { speak(r.maybe ? "I didn't catch that. Try: take me to Saturn." : `I don't have ${r.n} on the map.`); break; } if (f?.ev || !f) { speak('Moving the clock and the ship.'); jumpTo(f?.ev || ev); break; } await goTo(await f.go()); break; }
    case 'event': { const e = EVENTS.find(e => e.n.startsWith(r.n)); speak(`${e.n}. Moving the clock and the ship.`); jumpTo(e); break; }
    case 'surprise': speak("Let's see what we find."); surprise(); break; case 'suggest': { const s = SUGGEST.find(([n]) => !save.worlds.includes(n)) || SUGGEST[Math.floor(Math.random() * SUGGEST.length)]; const f = find(s[0], 1)[0]; if (f) pickT(await f.go(), 1); speak(`${s[1]}. That's ${s[0]}. I've set it as your target.`); break; }
    case 'about': { let x = t; if (r.n) { const f = find(r.n, 1)[0]; if (!f || f.ev) { speak(`I don't know about ${r.n}.`); break; } x = await f.go(); pickT(x, 1); } else if (!x && b) x = T.body(b); speak(x ? about(x, { planets: x.t === 'star' ? exoBy.get(x.s.i)?.[6].length : 0, light: fmtLight(distTo(x)) }) || `${x.n}. I don't have notes on this one.` : 'Point at something first.'); break; }
    case 'where': speak(b ? `${gnd() ? 'You are standing on' : 'You are near'} ${b.n}${b.sys.sol ? '' : ', in the ' + b.sys.n + ' system'}, ${fmtD(len(upos()) * PC).replace(' ly', ' light-years').replace('AU', 'astronomical units')} from the Sun.` : `${S.sys ? 'You are near ' + S.sys.n : 'You are in deep space'}, ${fmtD(len(upos()) * PC).replace(' ly', ' light-years').replace('AU', 'astronomical units')} from the Sun.`); break;
    case 'far': speak(t ? `${t.n} is ${fmtD(distTo(t)).replace(' ly', ' light-years').replace('AU', 'astronomical units')} away. Light takes ${fmtLight(distTo(t))}.` : 'Pick a target first.'); break;
    case 'land': if (gnd()) speak("You're already on the ground."); else if (!b) speak('We need to be closer to a world.'); else { speak(b.landable ? 'Taking us down.' : `${b.n} has no surface to land on.`); toggleMenu(false); if (b.landable) land(); } break;
    case 'board': if (gnd()) { board(); speak('Welcome back.'); } else speak("You're already aboard."); break; case 'rover': if (gnd()) { toggleMenu(false); toggleRover(); speak(S.mode === 'drive' ? 'Rover ready.' : 'Rover parked.'); } else speak('Land first, then I can send the rover.'); break;
    case 'drill': toggleMenu(false); if (gnd() || canScoop()) { drill(); speak('Drilling.'); } else speak('Land first, or dive into a gas giant.'); break; case 'scan': if (canScan(t)) { toggleMenu(false); scan(); speak(`Scanning ${t.n}.`); } else speak(t ? `${t.n} is out of scanner range.` : 'Pick a planet or star first.'); break;
    case 'fuel': speak(career() ? `${Math.floor(P.fuel)} of ${PL.TANK[PL.lv(P, 'tank')]} units.` : 'Fuel is unlimited in Explore mode.'); break; case 'suit': speak(set.surv ? `Air ${Math.round(suit.air * 100)} percent, power ${Math.round(suit.pow * 100)} percent.` : 'Survival mode is off, so your suit never runs out.'); break;
    case 'mark': markHere(); speak('Marked.'); break; case 'morning': if (b) { fixSun(b, nrm(S.pB)).then(ok => speak(ok ? 'Good morning.' : 'The Sun is already up.')); } else speak('We need to be near a world.'); break; case 'consts': set.consts = !set.consts; persist(); speak(set.consts ? 'Constellations on.' : 'Constellations off.'); break;
    case 'menu': toggleMenu(true); break; case 'quiet': voice.hush(); CH.t = .1; break; default: speak('Try: take me to Saturn. Nearest black hole. What is this? Show me the northern lights. Mark this spot. Take me home.');
  }
}
function listen() { sound.start(); if (!voice.SR || CH.mic === 'no') { toggleMenu(true); M.tab = 'ask'; menu.dirty = true; return; } voice.listen(q => ask(q), st => { CH.mic = st === 'none' || st === 'blocked' ? 'no' : st; menu.dirty = dashP.dirty = true; if (st === 'on') { sound.blip(1000, .08); say('Listening', 'mic'); } if (st === 'silent') CH.mic = 'idle'; if (CH.mic === 'no') { say('No microphone here', 'mic', 'Type your request instead'); toggleMenu(true); M.tab = 'ask'; } }); }

// ---------- bookmarks, waypoints and beacons
const spotT = (b, d, n) => T.site({ n, b: b.n, bo: b, lat: Math.asin(d[2]) / D, lon: Math.atan2(d[1], d[0]) / D });
function markHere() { const b = S.att; if (gnd() && b) { const d = nrm(S.pB), k = P.marks.filter(m => m.t === 'spot').length + 1; P.marks.unshift({ t: 'spot', n: b.n + ' mark ' + k, b: b.n, sol: !!b.sys.sol, idx: b.sys.idx, d: d.map(v => +v.toFixed(9)) }); say('Spot marked', 'mark', P.marks[0].n); } else if (S.tgt) toggleMark(S.tgt); persist(); card.dirty = true; }
const markOf = t => P.marks.findIndex(m => m.k === t.k);
function toggleMark(t) { const i = markOf(t); if (i >= 0) P.marks.splice(i, 1); else { const m = { k: t.k, n: t.n, t: t.t }; if (t.t === 'star') m.idx = t.s.i; if (t.t === 'body') { m.sol = !!t.b.sys.sol; m.idx = t.b.sys.idx; } if (t.t === 'gal') m.idx = t.mw ? -1 : t.i; if (t.t === 'site' && t.s.bo) return; P.marks.unshift(m); } persist(); sound.blip(i >= 0 ? 400 : 980); card.dirty = menu.dirty = true; }
async function markT(m) { if (m.t === 'star') return T.star((await getStars([m.idx]))[0]); if (m.t === 'gal') return m.idx < 0 ? T.mw() : T.gal(m.idx); if (m.t === 'body' || m.t === 'spot') { let sy = sol; if (!m.sol) { if (S.sys?.idx === m.idx) sy = S.sys; else { const [st] = await getStars([m.idx]); sy = sysFor(st); sy.time(S.JD); } } const b = sy.body(m.t === 'spot' ? m.b : m.n); return m.t === 'spot' ? spotT(b, m.d, m.n) : T.body(b); } return (await find(m.n, 1)[0]?.go()); }
const beaconG = new Map(), bGeo = [new THREE.CylinderGeometry(.05, .16, 2.4, 10), new THREE.SphereGeometry(.17, 14, 10), new THREE.CylinderGeometry(.04, .04, 60, 6, 12)], bMat = [new THREE.MeshStandardMaterial({ color: 0xaeb6bb, roughness: .5 }), new THREE.MeshBasicMaterial({ color: 0xffb454 }), new THREE.MeshBasicMaterial({ color: 0xffb454, transparent: true, opacity: .28, depthWrite: false, blending: THREE.AdditiveBlending })];
const sameW = m => S.att && m.b === S.att.n && (m.sol ? S.att.sys.sol : m.idx === S.att.sys.idx);
function beacons() { const b = S.att; for (const [k, g] of beaconG) if (!b?.height || !sameW(k)) { g.removeFromParent(); beaconG.delete(k); } if (!b?.height) return; for (const m of P.beacons) if (sameW(m) && !beaconG.has(m)) { const p = mul(m.d, b.R + b.ground(m.d)); if (len(sub(p, S.pB)) > 6e4) continue; const g = new THREE.Group(); [[0, 1.2], [1, 2.5], [2, 32]].forEach(([i, y]) => { const o = new THREE.Mesh(bGeo[i], bMat[i]); o.position.y = y; o.frustumCulled = false; if (i < 2) o.layers.enable(3); g.add(o); }); g.position.set(...p); g.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(...m.d)); b.group.add(g); beaconG.set(m, g); } }
function putBeacon() { const b = S.att; if (!gnd() || !P.items.beacon) return; P.items.beacon--; const f = rot(S.qB, [0, 0, -1]), d = nrm(add(S.pB, mul(f, 7))); P.beacons.push({ b: b.n, sol: !!b.sys.sol, idx: b.sys.idx, d: d.map(v => +v.toFixed(9)) }); persist(); beacons(); say('Beacon placed', 'lamp', b.n); sound.win(); }

// ---------- drilling and scooping
const canScoop = () => S.mode === 'fly' && S.att?.kind === 'gas' && len(S.pB) - S.att.R < S.att.R * .012 && !S.auto;
const drill = o => GEAR.drill(o), drillStep = dt => GEAR.drillStep(dt);   // the work itself is in gear.js

// ---------- suit
const suit = new PL.Suit(); let cond = null, condT = 0;
function survive(dt) { const b = S.att; if (!set.surv || !gnd() || !b) { cond = null; return; } condT -= dt; if (!cond || condT <= 0) { condT = 1; cond = PL.conditions(b, S.lit < .3 && !(b.atm && !b.atm.thin) ? -.2 : sunEl(b, nrm(S.pB)), 0); true; } GEAR.after(dt); for (const e of suit.step(dt, P, GEAR.felt(cond, b), S.mode === 'drive' ? 0 : S.boost > .3 && S.v > 2 ? 2 : 1)) { if (e === 'air') say('Spare air tank used', 'air', P.items.air + ' left'); if (e === 'cell') say('Spare battery used', 'bolt', P.items.cell + ' left'); if (e.startsWith('low')) { const k = e.slice(4); say({ air: 'Air is low', bolt: 'Suit power is low', rad: 'High radiation dose' }[k], k, 'Get back to the ship'); sound.blip(300, .5, .15, 'square'); if (set.talk) speak({ air: 'Your air is low.', bolt: 'Your suit is losing power.', rad: 'You have taken a lot of radiation.' }[k]); buzz(1, 300); } if (e === 'dead') { S.fade = 1; board(); say('You blacked out', 'suit', 'The ship pulled you back'); persist(); } } }

// ---------- map
const nav = new Nav();
// ---------- challenges
const ring = new THREE.Mesh((() => { const P = [], n = 84; for (const [R, z] of [[28.5, .62], [26.4, .34]]) for (let i = 0; i < n; i++) { const a = i / n * 6.28318530718, x = Math.cos(a) * R, y = Math.sin(a) * R; for (let k = 0; k < 10; k++) { const b = k * .62831853, c = b + .62831853; P.push(x, 0, y, x + Math.cos(c) * z, 0, y + Math.sin(c) * z, x + Math.cos(b) * z, 0, y + Math.sin(b) * z); } } return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); })(), new THREE.MeshBasicMaterial({ color: 0xbdf7e6, side: THREE.DoubleSide, transparent: true, opacity: .8, depthWrite: false })), ring2 = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 260, 8, 20), bMat[2]); ring2.position.y = 130; ring.add(ring2); ring.frustumCulled = ring2.frustumCulled = false; const flame = new THREE.Mesh(new THREE.ConeGeometry(.55, 5, 14, 6, true).rotateX(Math.PI).translate(0, -2.5, 0), new THREE.MeshBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); flame.frustumCulled = false;
async function startCh(def) {
  if (S.auto || jumping) return; jumping = S.busy = true; try {
  if (gnd()) board(); toggleMenu(false); pickT(null, 1); S.ride = null; S.fadeT = 1; await waitFor(() => S.fade > .95, 1); if (gnd()) board(); if (S.sys !== sol) { setSys(sol); moveTo(sol.pc.slice(), [0, 0, 0]); } S.rate = 1; endCh(); const ch = { def, t: 0, res: null, saved: S.JD };
  if (def.tour) { S.JD = LAUNCH; sol.time(S.JD); const e = sol.body('Earth'), v = nrm(add(nrm(e.pos), [0, 0, .25])); S.att = null; S.m = add(e.pos, mul(v, e.R * 5)); S.q.copy(lookQ(nrm(sub(sol.body('Jupiter').pos, S.m)), [0, 0, 1])); ch.i = 0; ch.best = []; S.ch = ch; pickT(T.body(sol.body('Jupiter')), 1); attach(); speak('Voyager grand tour. Fly past Jupiter, Saturn, Uranus and Neptune by hand. Boost helps.'); }
  else if (def.dock) { const c = craft.find(q => q.m === 'iss'); ch.c = c; ch.sim = new Dock(c.g.quaternion); const u = ch.sim; S.att = null; S.q.copy(lookQ(u.axis.clone().negate().toArray(), u.up.toArray())); const g = ch.g = new THREE.Group(), mt = new THREE.MeshStandardMaterial({ color: 0xc9d2d8, roughness: .5, metalness: .2 }), A = (geo, m, y, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.rotation.x = rx; o.frustumCulled = false; g.add(o); return o; }; A(new THREE.CylinderGeometry(1.1, 1.1, 34, 20, 6), mt, 19.5); A(new THREE.CylinderGeometry(1.7, 1.3, 1.4, 28), mt, 37.2); A(new THREE.TorusGeometry(1.5, .13, 10, 40), new THREE.MeshBasicMaterial({ color: 0xbdf7e6 }), 38, Math.PI / 2); const tx = new THREE.MeshBasicMaterial({ color: 0xffffff }), dk = new THREE.MeshBasicMaterial({ color: 0x10161c }); A(new THREE.CylinderGeometry(1.3, 1.3, .05, 28), dk, 37.93); A(new THREE.BoxGeometry(1.5, .06, .09), tx, 37.97); A(new THREE.BoxGeometry(.09, .06, 1.5), tx, 37.97); c.g.add(g); S.ch = ch; S.m = add(c.pos, u.r.toArray()); speak('Line up with the ring, close slowly, and touch at under a third of a meter per second.'); }
  else { const b = sol.body(def.b), d = dirLL(def.lat, def.lon); S.m = add(b.pos, rot(b.quat, mul(d, b.R + 2e4))); S.q.copy(b.quat); attach(); S.att = b; S.pB = mul(d, b.R + 2e4); S.qB = new QT(); await waitFor(() => b.height, 25); await b.close(d); await fixSun(b, d, .42); ch.sim = new Lander(def, b, dirLL); S.att = b; const g = ch.g = new THREE.Group(); g.add(flame); b.group.add(g, ring); ring.position.set(...mul(d, b.R + b.ground(d) + 1.2)); ring.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(...d)); model(def.m).then(m => { if (!m) return; const o = m.clone(); o.scale.setScalar(def.mh / m.userData.s.y); o.position.y = def.mh / 2; g.add(o); }); pitch = -.42; S.ch = ch; S.pB = ch.sim.p.slice(); const L = ch.sim; L.frame(); S.qB.copy(L.q); fromB(); if (gnd()) board(); S.att = b; ch.hold = 1; const t0 = performance.now(); await waitFor(() => performance.now() - t0 > 900 && b.lod?.group.visible && b.lod.pending < 4, 9); ch.hold = 0; speak('Tilt to slow down, thrust to stay up, and set it down in the ring.'); }
  S.cv = 0; } catch (e) { console.warn('challenge', e); if (S.ch) endCh(); say('That challenge could not start', 'x'); } finally { S.fadeT = 0; jumping = S.busy = false; dashP.dirty = true; }
}
function endCh() { const ch = S.ch; if (!ch) return; ch.g?.removeFromParent(); ring.removeFromParent(); S.ch = null; S.cv = 0; if (ch.def.tour) { S.JD = ch.saved; const b = S.att; sol.time(S.JD); if (b) fromB(); } if (ch.sim instanceof Lander && S.att) { const d = nrm(S.pB); S.pB = mul(d, S.att.R + S.att.ground(d) + 12); level(d); fromB(); } pitch = 0; dashP.dirty = true; attach(); }
function finish(ch, r) { if (ch !== S.ch || ch.res) return; ch.res = r; const k = ch.def.k, o = P.best[k] || { m: 0 }; if (r.ok) { const rp = r.medal > o.m ? (r.medal - o.m) * 120 : 20; P.rp += rp; if (r.medal > o.m || r.medal === o.m && ch.t < (o.t ?? 1e9)) P.best[k] = { m: r.medal, t: +ch.t.toFixed(1) }; persist(); check(); sound.win(); say(['', 'Bronze', 'Silver', 'Gold'][r.medal], 'cup', '+' + rp + ' research'); speak(ch.def.dock ? 'Contact and capture.' : ch.def.tour ? 'Grand tour complete.' : ch.def.k === 'a11' ? 'The Eagle has landed.' : 'Touchdown.'); } else { sound.blip(110, .8, .25, 'sawtooth'); buzz(1, 400); } dashP.dirty = true; }
function chStep(dt) {
  const ch = S.ch, m = ch.sim; if (gnd()) { board(); if (m instanceof Lander) S.att = m.b; } if (ch.hold) dt = 0; if (!ch.res) ch.t += dt; if (Math.floor(ch.t * 6) !== Math.floor((ch.t - dt) * 6)) dashP.dirty = true;
  if (ch.def.tour) { if (!ch.res) { const [n, jd1] = STOPS[ch.i], b = sol.body(n), d = len(sub(S.m, b.pos)) / b.R; if (d < 6) { say(n + ' flyby', 'planet', dateSof(jd1)); sound.win(); const rel = S.att === b ? null : sub(S.m, b.pos); S.JD = jd1; sol.time(S.JD); if (rel) S.m = add(b.pos, rel); else if (S.att) fromB(); if (++ch.i >= STOPS.length) finish(ch, { ok: true, medal: ch.t < 150 ? 3 : ch.t < 260 ? 2 : 1, stat: Math.round(ch.t) + ' s' }); else pickT(T.body(sol.body(STOPS[ch.i][0])), 1); } } return false; }
  if (ch.def.dock) { m.step(dt, S.mv.x, S.mv.y, S.mv.z, S.boost, S.q); S.m = add(ch.c.pos, m.r.toArray()); S.v = m.v.length(); if (m.hit) { say(m.hit, 'x', 'Back off and try again'); sound.blip(130, .3, .2, 'square'); buzz(.8, 150); m.hit = ''; } }
  else { m.step(dt, S.mv.x, S.mv.z, 0, Math.max(S.boost, S.jet2 || 0)); S.att = ch.sim.b; const e = new V3(0, ch.def.mh * .70, -ch.def.mh * .62).applyQuaternion(m.q); S.pB = add(m.p, e.toArray()); S.qB.copy(m.q); if (R.xr.isPresenting) S.qB.multiply(new QT().setFromEuler(new THREE.Euler(m.pit, m.yaw, m.rol, 'YXZ')).invert()).multiply(new QT().setFromEuler(new THREE.Euler(0, m.yaw, 0))); fromB(); ch.g.position.set(...m.p); ch.g.quaternion.copy(m.q); flame.visible = m.thr > .03; flame.position.y = ch.def.mh * .16; flame.scale.set(1, .3 + m.thr * (.9 + .2 * Math.random()), 1); S.v = m.v.length(); S.thr = m.thr; }
  if (m.done && !ch.res) finish(ch, m.done); return true;
}
const dateSof = j => new Date((j - 2440587.5) * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
// ---------- floating labels
const ringTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.strokeStyle = '#fff'; c.lineWidth = 6; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2; c.beginPath(); c.arc(64, 64, 55, a - .52, a + .52); c.stroke(); } return new THREE.CanvasTexture(cv); })();
const tags = []; function tagsReset() { for (const t of tags) { t.m.visible = false; t.k = null; } }
for (let i = 0; i < 22; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0), pinned(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }))); m.renderOrder = 20; m.frustumCulled = false; m.visible = false; const r = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), pinned(new THREE.MeshBasicMaterial({ map: ringTex, color: 0xbdf7e6, transparent: true, depthWrite: false, toneMapped: false }))); r.renderOrder = 20; r.frustumCulled = false; r.visible = false; scene.add(m, r); tags.push({ m, r, k: null }); }
let tagT = 0;
const msgBoxes = () => { const o = []; for (const p of [talk, toast]) if (p.mesh.visible && p.mesh.material.visible) { const m = p.mesh, g = m.geometry.parameters, q = m.position, l = q.length() || 1, k = m.scale.x / l / D / 2; o.push([Math.atan2(q.x, -q.z) / D, Math.asin(clamp(q.y / l, -1, 1)) / D, (g.width || .66) * k, (g.height || .2) * k]); } return o; };   // where messages stand: [azimuth, elevation, half width, half height]
function labels(dt, hq) {
  if (S.quiet && (S.thr > .05 || S.auto || gnd())) S.quiet = false; const show = set.labels && !gnd() && !S.quiet && !MP.on && !menu.mesh.visible && !(SC.k && !SC.res), W = []; const pushT = (k, n, sub, v, ang, col, pr) => W.push({ k, n, sub, v, ang, col, pr }); const t = S.tgt;
  if (show && S.sys && !S.auto && !(S.ch?.sim instanceof Lander)) { for (const b of S.sys.bodies) { if (t?.b === b) continue; const v = sub(b.pos, S.m), d = len(v), a = b.R / d; if (b === S.att && a > .12) continue; const par = b.p && S.sys.body(b.p); if (par && d > len(sub(b.pos, par.pos)) * 14) continue; if (a > .35 || b.R < 2e4 && d > 5e9) continue; pushT('b' + b.n, b.n, fmtD(d), nrm(v), a, b.real ? 0xbdf7e6 : 0xffb98a, d / (b.p ? .2 : 1)); } for (const c of craft) { const v = sub(c.pos, S.m), d = len(v); if (t?.c?.n === c.n || (d > 5e8 && !c.far) || d < c.size * 3) continue; pushT('c' + c.n, c.n, fmtD(d), nrm(v), 0, 0xffffff, d * (c.far ? 1 : 40)); } }
  if (show && !S.sys && !S.auto && S.nd > 3e3) for (const g of lists.gal.slice(0, 14)) if (g.v || (g.v = null, false)) W.push(g.v);
  W.sort((a, b) => a.pr - b.pr); const used = W.slice(0, tags.length), fr = [], iq = inv(S.q), hd = v => { const q = rot(iq, v); return [Math.atan2(q[0], -q[2]) / D, Math.asin(clamp(q[1], -1, 1)) / D]; }; for (const q of INSTR.blocks()) fr.push(q); if (hud.tag.visible) fr.push(...(hud.boxes || [])); fr.push(...msgBoxes()); /* what already stands there: [azimuth, elevation, half width, half height] */ const px = R.xr.isPresenting ? 1 : cam.aspect < 1 ? 1.25 : 1; const u = new V3(0, 1, 0).applyQuaternion(hq), Rt = new V3(1, 0, 0).applyQuaternion(hq); tagT += dt; const re = tagT > .5; if (re) tagT = 0;
  tags.forEach((g, i) => { const w = $('intro').hidden && used[i]; g.m.visible = g.r.visible = !!w; if (!w) return; const lab = w.n + '|' + w.sub; if (g.k !== w.k || (re && g.lab !== lab)) { g.k = w.k; g.lab = lab; g.m.material.map?.dispose(); const x = tagPic(w.n, w.sub); g.m.material.map = x.t; g.m.material.needsUpdate = true; g.w = x.w; g.h = x.h; g.r.material.color.set(w.col); } const Dd = 30, s = .00062 * Dd * px, p = new V3(...w.v).multiplyScalar(Dd), rr = Math.max(.012 * px, w.ang * 1.12) * Dd; g.r.position.copy(p); g.r.quaternion.copy(hq); g.r.scale.setScalar(rr); g.r.visible = w.ang < .12;
    // the name takes the first free side of its ring, measured by its real width, and keeps it while it can
    const [az, el] = hd(w.v), hw = g.w * s / 2 / Dd / D, hh = g.h * s / 2 / Dd / D, off = Math.min(rr, 5) / Dd / D, cz = Math.max(.2, Math.cos(el * D)), at = k => k === 0 ? [off + .3 + hw, 0] : k === 1 ? [-(off + .3 + hw), 0] : k === 2 ? [0, off + .3 + hh] : [0, -(off + .3 + hh)], free = q => !fr.some(b => Math.abs(((az + q[0] / cz - b[0] + 540) % 360) - 180) * cz < hw + b[2] + .25 && Math.abs(el + q[1] - b[1]) < hh + b[3] + .25); let k = g.alt >= 0 && free(at(g.alt)) ? g.alt : [0, 1, 2, 3].find(k => free(at(k))) ?? -1; g.alt = k; g.m.visible = k >= 0; if (k < 0) return; const q = at(k); fr.push([az + q[0] / cz, el + q[1], hw, hh]); g.m.position.copy(p).addScaledVector(Rt, (q[0] - hw) * D * Dd).addScaledVector(u, q[1] * D * Dd); g.m.quaternion.copy(hq); g.m.scale.set(g.w * s, g.h * s, 1); });
}

// ---------- input
const ray = new THREE.Raycaster(), keys = new Set(); let hits = null; const activeP = () => [...panels.filter(p => p.mesh.visible && p !== toast && p !== talk && p !== perf || p === perf && perf.mesh.visible).map(p => p.mesh), ...hud.hits(), ...MODS.flatMap(m => m.hits?.() || [])], ordOf = o => o.panel ? 100 : o.pad ? 80 : o.mapB ? 70 : 60;
function cast(o, d) { ray.set(o, d); const h = ray.intersectObjects(activeP(), false).sort((a, b) => ordOf(b.object) - ordOf(a.object) || a.distance - b.distance)[0]; if (hud.hover(h?.object)) { buzz(.15, 12); sfx('touch'); } for (const p of panels) if (p.hot(h && h.object.panel === p ? h.uv : null)) { buzz(.15, 12); sfx('touch'); } return h; }
function aim(d) { // whatever you point at in space
  let best = null, bs = 1e9; const o = p => p.angle; const tryT = (t, v, a) => { const l = len(v), c = Math.acos(clamp(dot(v, [d.x, d.y, d.z]) / l, -1, 1)), s = c - a; if (s < .035 && s + (a > .02 ? .02 : 0) < bs) { bs = s + (a > .02 ? .02 : 0); best = t; } };
  if (S.sys) { for (const b of S.sys.bodies) { const v = sub(b.pos, S.m); tryT(T.body(b), v, b.R / len(v)); } for (const c of craft) if (len(sub(c.pos, S.m)) < 5e9 || c.far) tryT(T.craft(c), sub(c.pos, S.m), 0); if (S.sys.hole) tryT(T.hole(S.sys.hole), mul(S.m, -1), 4 * S.sys.hole.rs / len(S.m)); else if (S.sys.star) { const v = mul(S.m, -1); if (S.sys.idx !== undefined) tryT(T.star(S.sys.sol ? { i: SUN, p: [0, 0, 0], am: 4.83, ci: .656 } : { i: S.sys.idx, p: S.sys.pc, am: S.sys.star.am, ci: S.sys.star.ci }), v, S.sys.star.R * RS / len(v)); } }
  for (const n of nebs) { const v = sub(n.pc, upos()), l = len(v); if (l < 6000 && !best) tryT(T.neb(n), v, Math.min(.3, n.R / l * .6)); } for (const h of holes) if (S.sys !== h.sys) tryT(T.hole(h), sub(h.sys.pc, upos()), 0); if (best) return best;
  const st = stars.pick(d, .03), g = gals && gals.pick(upos(), d, .03); if (st && (!g || st.score < g.score - 1)) return T.star(st); return g ? T.gal(g.i) : null;
}
function press(o, d) { sound.start(); const h = cast(o, d); if (h) { const o = h.object; if (o.panel) o.panel.click(h.uv); else if (o.pad) { buzz(.3, 20); o.pad.fn?.(); } else if (o.mapB) mapPick(o.mapB); else if (o.terr && nav.M && S.att) { const l = hud.spin.worldToLocal(h.point.clone()), d = nav.dir(nav.M, l.x / .3 * nav.M.sp, -l.z / .3 * nav.M.sp); S.way = mul(d, S.att.R + S.att.ground(d)); sound.blip(980); } return true; } if (gnd() || S.auto) return false; const t = aim(d); if (t) { pickT(t); return true; } return false; }
const cv = $('c'); let drag = null;
const mdir = e => { const r = cv.getBoundingClientRect(); return new V3((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, .5).unproject(cam).sub(cam.getWorldPosition(new V3())).normalize(); };
cv.addEventListener('pointerdown', e => { sound.start(); drag = { x: e.clientX, y: e.clientY, m: 0, id: e.pointerId }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (!drag) { if (e.pointerType === 'mouse') cv.style.cursor = cast(new V3(), mdir(e)) ? 'pointer' : 'crosshair'; return; } if (e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.m > 6 && !S.auto) turn(-dx * .0032 * (phone ? 1.5 : 1), -dy * .0032 * (phone ? 1.5 : 1)); });
cv.addEventListener('pointerup', e => { if (drag && drag.m <= 6) press(new V3(), mdir(e)); drag = null; });
cv.addEventListener('wheel', e => { e.preventDefault(); if (menu.mesh.visible) { M.pg += Math.sign(e.deltaY); menu.dirty = true; } else S.wheel = clamp((S.wheel || 0) - e.deltaY * .003, -1, 1); }, { passive: false });
function turn(y, p, r = 0) { if (S.ch?.sim instanceof Lander) { S.ch.sim.yaw += y; if (!R.xr.isPresenting) pitch = clamp(pitch + p, -1.4, .6); return; } if (S.mode === 'drive') { S.yaw += y; if (!R.xr.isPresenting) pitch = clamp(pitch + p, -1.3, 1.3); return; } const q = S.att ? S.qB : S.q; if (gnd()) { const d = nrm(S.pB); q.premultiply(new QT().setFromAxisAngle(new V3(...d), y)); if (!R.xr.isPresenting) pitch = clamp(pitch + p, -1.45, 1.45); } else { q.multiply(new QT().setFromEuler(new THREE.Euler(p, y, r, 'YXZ'))).normalize(); } if (S.att) fromB(); }
let pitch = 0;
addEventListener('keydown', e => { if (e.repeat && !/Arrow|Key[WASDQERF]/.test(e.code)) return; keys.add(e.code); sound.start(); const k = e.code; if (menu.mesh.visible && (M.tab === 'ask' || M.tab === 'go' && M.cat === 'find') && !e.ctrlKey && !e.metaKey) { const A = M.tab === 'ask', g = () => A ? CH.q : M.q || '', w = v => { if (A) CH.q = v; else { M.q = v; M.fr = find(v); M.pg = 0; M.kb = true; } menu.dirty = true; }; if (e.key.length === 1) { w(g() + e.key); e.preventDefault(); keys.delete(k); return; } if (k === 'Backspace') { w(g().slice(0, -1)); return; } if (k === 'Enter') { if (A) ask(CH.q); else M.kb = false; menu.dirty = true; return; } } if (k === 'Enter') { listen(); return; } if (k === 'Slash') { toggleMenu(true); M.tab = 'go'; M.cat = 'find'; M.kb = true; e.preventDefault(); keys.delete(k); return; } if (k === 'KeyE' && gnd()) drill(); if (k === 'KeyB') markHere(); if (k === 'KeyN' && gnd()) hud.wOn = !hud.wOn; if (k === 'KeyO' && !gnd()) openMap(); if (k === 'KeyM' || k === 'Tab') { toggleMenu(); e.preventDefault(); } if (k === 'Escape') { if (menu.mesh.visible) toggleMenu(false); else if (MP.on) openMap(false); else pickT(null); } if (k === 'KeyT') travel(S.tgt); if (k === 'KeyL') gnd() ? board() : land(); if (k === 'KeyC') { set.consts = !set.consts; } if (k === 'KeyV') toggleRover(); if (k === 'KeyG') gnd() ? scanHere() : scan(); if (k === 'KeyP') { set.perf = !set.perf; persist(); } if (k === 'KeyH') set.lamp = set.lamp === 'on' ? 'off' : 'on'; if (k === 'Space') { S.jump = true; e.preventDefault(); } }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const K = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0);
const stick = { x: 0, y: 0, b: 0, up: 0 };
if (phone || navigator.maxTouchPoints > 0) { const s = $('stick'), n = s.firstElementChild; let id = null; s.hidden = $('tb').hidden = false; const mv = e => { const r = s.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1), y = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1); stick.x = x; stick.y = -y; n.style.transform = `translate(${x * 38}px,${y * 38}px)`; }; s.addEventListener('pointerdown', e => { id = e.pointerId; s.setPointerCapture(id); sound.start(); mv(e); }); s.addEventListener('pointermove', e => e.pointerId === id && mv(e)); const up = () => { id = null; stick.x = stick.y = 0; n.style.transform = ''; }; s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up); const hold = (i, f, g) => { const b = $(i); b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); f(); }); b.addEventListener('pointerup', g); b.addEventListener('pointercancel', g); }; hold('bst', () => stick.b = 1, () => stick.b = 0); hold('jmp', () => { stick.up = 1; S.jump = true; }, () => stick.up = 0); }

// ---------- headset controllers
const ctr = [0, 1].map(i => { const c = R.xr.getController(i); rig.add(c); const g = new THREE.BufferGeometry().setFromPoints([...Array(9).keys()].map(k => new V3(0, 0, -k / 8))); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xbdf7e6, transparent: true, opacity: .7, depthTest: false })); l.renderOrder = 100; l.frustumCulled = false; c.add(l);  const dt = new THREE.Mesh(new THREE.SphereGeometry(.006, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff9a4d, depthTest: false })); dt.renderOrder = 101; dt.frustumCulled = false; c.add(dt); c.visible = false; const o = { c, l, dt, gp: null, hand: '', was: [] }; c.addEventListener('connected', e => { o.hand = e.data.handedness; o.gp = ARMS.pad(e.data.gamepad, o.hand); o.hands = !!e.data.hand; c.visible = true; }); c.addEventListener('disconnected', () => { o.gp = null; c.visible = false; }); c.addEventListener('selectstart', () => { if ((o.hand !== 'left' || o.hands) && !ARMS.busy(o)) { const [p, d] = beam(o); press(p, d); } }); return o; });
const beam = o => { o.c.updateWorldMatrix(true, false); const p = new V3().setFromMatrixPosition(o.c.matrixWorld), d = new V3(0, 0, -1).transformDirection(o.c.matrixWorld); if (ARMS.busy(o)) p.y += 1e7; return [p, d]; };   // no laser while the fingertip is at the forearm
function buzz(a, ms) { for (const o of ctr) if (o.hand === 'right') o.gp?.hapticActuators?.[0]?.pulse?.(a, ms); }
let snapped = false;
function xrInput(dt) {
  S.mv.x = S.mv.y = S.mv.z = 0; S.boost = 0; S.jet = false; S.roll = 0; let ty = 0, tp = 0;
  for (const o of ctr) { if (!o.gp) continue; const a = o.gp.axes, b = o.gp.buttons.map(q => q.pressed), dz = v => Math.abs(v) < .14 ? 0 : (v - Math.sign(v) * .14) / .86, x = dz(a[2] ?? a[0] ?? 0), y = dz(a[3] ?? a[1] ?? 0), once = i => b[i] && !o.was[i];
    if (o.hand === 'left') { if (b[1] && !gnd()) { S.mv.y = -y; S.roll = -x; } else { S.mv.x = x; S.mv.z = -y; } S.boost = o.gp.buttons[0]?.value || 0; if (once(3) && !gnd() && (b[0] || b[1])) WARP.level(WARP.W.lv + (b[0] ? 1 : -1)); else if (once(3)) gnd() || canScoop() ? drill() : scan(); if (once(4)) gnd() ? board() : land(); if (once(5)) { if (gnd()) toggleRover(); else { set.consts = !set.consts; persist(); } } }
    else if (o.hand === 'right') { ty = -x; tp = y; if (once(4)) { if (gnd()) S.jump = true; else if (S.tgt) travel(S.tgt); } if (b[4] && gnd() && S.air) S.jet = true; if (once(5)) S.trip ? stopTrip() : toggleMenu(); if (once(1)) listen(); }
    const [p, d] = beam(o), h = o.hand !== 'left' ? cast(p, d) : null; o.l.visible = o.dt.visible = o.hand !== 'left'; const L = h ? h.distance : .5; o.l.scale.z = L; o.l.material.opacity = h ? .8 : .25; o.dt.position.z = -L; o.dt.visible = !!h; o.was = b; }
  if (S.auto) return; if (set.snap || gnd() && set.snap) { if (Math.abs(ty) > .6 && !snapped) { turn(Math.sign(ty) * Math.PI / 6, 0); snapped = true; } if (Math.abs(ty) < .3) snapped = false; } else if (ty) turn(ty * dt * 1.15, 0); if (tp && !gnd()) turn(0, -tp * dt * .7 * -1); if (S.roll) turn(0, 0, S.roll * dt * .8);
}
function flatInput(dt) { S.wheel = (S.wheel || 0) * Math.exp(-dt * 2.2); S.mv.x = K('KeyD', 'KeyA') + stick.x; S.mv.z = K('KeyW', 'KeyS') + stick.y + (gnd() ? 0 : S.wheel); if (window.OU?.drv) [S.mv.z, S.mv.x] = OU.drv; S.mv.y = K('KeyR', 'KeyF') + (gnd() ? 0 : stick.up); S.boost = Math.max(keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0, stick.b); S.jet = (keys.has('Space') || stick.up > 0) && S.air; if (S.auto) return; const y = K('ArrowLeft', 'ArrowRight'), p = K('ArrowUp', 'ArrowDown'), r = K('KeyQ', 'KeyE'); if (y || p || (r && !gnd())) turn(y * dt * 1.1, p * dt * .8, gnd() ? 0 : r * dt); }

// ---------- flying
function reference() { // how far to the nearest thing: sets how fast you go
  let r = 1e40; if (S.sys) { for (const b of S.sys.bodies) { const d = b === S.att ? len(S.pB) : len(sub(S.m, b.pos)); let a = d - b.R; if (b === S.att) a += 12 - (b.height ? b.ground(nrm(S.pB)) : 0); else if (a < 0) a = b.R * .01; r = Math.min(r, Math.max(a, 3)); } if (S.sys.star) r = Math.min(r, Math.max(len(S.m) - S.sys.star.R * RS, 1e5)); if (S.sys.hole) r = Math.min(r, Math.max(len(S.m) - 1.2 * S.sys.hole.rs, S.sys.hole.rs * .05)); for (const c of craft) r = Math.min(r, Math.max(len(sub(S.m, c.pos)) - c.size * .55, 2)); }
  r = Math.min(r, Math.max(S.nd, 1e-4) * PC); if (gals && galNear) r = Math.min(r, Math.max(galNear.d, gals.r[galNear.i] * .15) * PC); return r;
}
let galNear = null, slow = 0;
function fly(dt) {
  const w = [S.mv.x, S.mv.y, -S.mv.z], a = Math.min(1, len(w)); S.ref = reference(); const top = S.ref * .55 * PL.SPEED[PL.lv(P, 'drive')] * (1 + S.boost * (S.sys ? 3.5 : 60)); const want = a * a * top; S.thr += (a - S.thr) * Math.min(1, dt * 3); S.cv = S.cv ?? 0; S.cv += (want - S.cv) * Math.min(1, dt * (want < S.cv ? 7 : 2.6)); if (a > .02) S.wd = nrm(w); S.v = S.cv; const fast = WARP.speed(dt, a); if (fast !== null) { S.v = fast; S.cv = Math.min(fast, S.ref * .5); S.wd = [0, 0, -1]; } if (S.v < .01 || !S.wd) { S.v = 0; if (S.att) fromB(); return; }
  const st = mul(S.wd, S.v * dt);
  if (career() && !S.ch) { const w = rot(S.q, S.wd), o = S.sys?.sol ? S.m : mul(upos(), PC); if (len(o) > PL.RANGE[PL.lv(P, 'drive')] && dot(w, o) > 0) { S.cv = S.v = 0; WARP.drop(null, 'Edge of your range'); if (!toastT) say('Edge of your range', 'lock', 'Upgrade the star drive'); return; } }
  if (S.att) { const b = S.att; S.pB = add(S.pB, rot(S.qB, st)); const l = len(S.pB), d = nrm(S.pB), g = b.R + (b.height ? b.ground(d) : 0) + (b.kind === 'gas' ? 1500 : 3); if (l < g) { S.pB = mul(d, g); } fromB(); if (l > b.R * 7) S.att = null; } else S.m = add(S.m, rot(S.q, st));
  if (!S.sys && len(S.m) > PC * 1e-3) moveTo(upos(), [0, 0, 0]);
  const sa = S.sys?.sol && sol.body('Saturn'); if (sa) { const p = rot(inv(sa.quat), sub(S.m, sa.pos)), z = Math.sign(p[2]), q = Math.hypot(p[0], p[1]); if (S.rz && z !== S.rz && q > 74.5e6 && q < 140.5e6) log('rings'); S.rz = z; }
}

// ---------- frame
let last = 0, acc = 0, fps = 60; const tmpQ = new QT(), up1 = new V3();
function frame(now) {
  const ms = now - last, dt = Math.min(.08, ms / 1000 || .016); last = now; if (ms > 0 && ms < 1500) { fps += (1000 / ms - fps) * .03; PF.h[PF.i = (PF.i + 1) % 90] = ms; } step(dt, now / 1000);
}
// ---------- performance readout and automatic trimming
const PF = { h: new Float32Array(90), i: 0, code: 0, draw: 0, tris: 0, calls: 0, spots: new Map() }; R.info.autoReset = false;
const goal = () => R.xr.isPresenting ? R.xr.getSession()?.frameRate || 72 : 60;
const spot = () => S.att ? S.att.n + (S.mode === 'fly' ? len(S.pB) < S.att.R * 1.1 ? ' low' : ' orbit' : S.mode === 'drive' ? ' rover' : ' walk') : S.sys ? S.sys.n : place();
function governor() { // detail follows the frame rate: down quickly, back up slowly
  if (document.hidden || S.auto) return; const g = goal(), f = S.gov ?? 1; S.good = fps > g * .97 ? (S.good || 0) + 1 : 0; S.gov = fps < g * .9 ? Math.max(.5, f - .05) : S.good > 12 ? Math.min(1, f + .02) : f; Q.split = TIER.split * Math.max(.6, S.gov); sky.aurora.load = S.gov; light.uTap.value = set.q === 0 || S.gov < .8 ? 0 : 1;
  const k = spot(), o = PF.spots.get(k) || { n: 0, f: 0 }; o.n++; o.f += (Math.min(fps, 200) - o.f) / Math.min(o.n, 30); PF.spots.set(k, o); }
perf.draw = MENUS.drawPerf;
function step(dt, time) {
  if (SHOP.frame(dt, time)) return;   // inside the workshop the universe stands still
  const T0 = performance.now(); R.info.reset();
  const xr = R.xr.isPresenting; xr ? xrInput(dt) : flatInput(dt);
  for (const m of MODS) m.input?.(dt, xr);
  S.JD += dt * S.rate / 86400; if (S.sys) { const pv = S.ride && S.ride.pos; S.sys.time(S.JD); for (const c of craft) { c.prev = c.pos; c.pos = craftPos(c); } }
  const chOn = S.ch && !S.auto && chStep(dt); if (career() && P.fuel < 40 && !S.auto) P.fuel = Math.min(40, P.fuel + dt / 3);
  drillStep(dt); survive(dt); if (CH.t > 0) { CH.t -= dt; if (CH.t <= 0) talk.mesh.visible = false; }
  if (gnd() && S.att?.height && nav.step(S.att, S.pB)) hud.terrain(nav, S.att);
  if (S.auto) { autoStep(dt); } else if (!chOn) {
    if (S.sys?.sol) { let r = null; for (const c of craft) if (len(sub(S.m, c.prev || c.pos)) < Math.max(4000, c.size * 60)) r = c; if (r && !S.ride && !gnd()) { S.ride = r; S.att = null; } else if (!r) S.ride = null; if (S.ride) S.m = add(S.m, sub(S.ride.pos, S.ride.prev)); }
    if (S.mode === 'walk' && S.att) walk(dt); else if (S.mode === 'drive' && S.att) drive(dt); else { fly(dt); attach(); }
  }
  plumes.update(S.att, time, (xr ? 1000 : innerHeight / (2 * Math.tan(cam.fov * D / 2))) * (xr ? 1 : R.getPixelRatio())); scanStep(dt); slow += dt; if (slow > .5) { slow = 0;
    governor(); if (gals) galNear = gals.scan(upos()); if (S.mode === 'fly' && S.att && len(S.pB) < S.att.R * 4) visit(S.att); if (len(upos()) > 4.6e8) log('edge'); for (const n of nebs) if (len(sub(n.pc, upos())) < n.R * 1.2) log(n.n); nearCheck(); sites(); beacons(); }
  rocks.trim(S.gov ?? 1); if (gnd()) rocks.grab(S.mode === 'drive' ? rover.p : S.pB); if (toastT) { toastT -= dt; if (toastT <= 0) nextToast(); }
  // camera
  rig.quaternion.copy(S.q); if (!xr) cam.quaternion.setFromEuler(new THREE.Euler(gnd() || S.ch?.sim instanceof Lander ? pitch : 0, 0, 0)); if (!gnd() && !(S.ch?.sim instanceof Lander)) pitch = 0; rig.updateMatrixWorld(true);
  const hq = cam.getWorldQuaternion(tmpQ), Pw = upos(); view.d = rot(hq, [0, 0, -1]); view.half = xr ? 1.12 : Math.atan(Math.hypot(1, cam.aspect) * Math.tan(cam.fov * D / 2)) + .04; const px = xr ? 1.5 : R.getPixelRatio();
  // stars and deep sky
  selStars(); stars.cam(Pw); stars.u.px.value = own.u.px.value = px; stars.u.skip.value = 0; const sunk = S.att?.atm && !S.att.atm.thin ? (() => { const b = S.att, h = (len(S.pB) - b.R) / b.atm.H, e = sunEl(b, nrm(S.pB)); return clamp(1 - Math.exp(-h / 1.6) * 1, 0, 1) + (1 - clamp((e + .18) / .16, 0, 1)) * Math.exp(-(b.atm.tM) * 1.5); })() : 1; const gain = clamp(Math.max(sunk, sky.dark), 0, 1); stars.u.gain.value = own.u.gain.value = gain; stars.mesh.visible = gain > .01;
  const pix = xr ? .0009 : cam.fov * D / innerHeight; if (gals) { if (!gals.names) gals.name(galN); const u = gals.u; u.off.value.set(Pw[0] / 1e6, Pw[1] / 1e6, Pw[2] / 1e6); u.gain.value = gain; u.pix.value = pix; gals.mesh.visible = gain > .05; }
  mw.update(R, Pw, { gals, gain, px, pix, dt, gov: S.gov ?? 1, force: S.force }); S.force = false;
  nebF.step(Pw, dt, gain, px, xr, S, PC);
  conL.visible = set.consts && gain > .2; conL.material.uniforms.off.value.set(...Pw); conL.material.uniforms.a.value = .5 * clamp(1.4 - len(Pw) / 60, .08, 1) * gain;
  // current system
  const s = S.sys, sv = s?.star; starM.visible = glowM.visible = own.mesh.visible = !!sv; let sunDir = [0, 0, 1], sunC = new V3(1, 1, 1);
  if (sv) { const v = mul(S.m, -1), d = len(v), r = sv.R * RS, n = nrm(v); sunDir = n; sunC.set(...s.col); starM.position.set(...v); starM.scale.setScalar(r); starM.material.uniforms.col.value.set(...s.col); starM.material.uniforms.uTime.value = time; starM.visible = r / d > 1e-4; own.buf.array.set([0, 0, 0, sv.am, sv.ci ?? .656]); own.buf.needsUpdate = true; own.g.setDrawRange(0, 1); own.u.off.value.set(...mul(S.m, 1 / PC)); own.u.lim.value = stars.u.lim.value;
    let occ = 1; for (const b of s.bodies) { const w = sub(b.pos, S.m), k = dot(w, n); if (k > 0 && k < d) { const m = len(sub(w, mul(n, k))); occ = Math.min(occ, clamp((m - b.R) / (b.R * .012 + k * .001) + .5, 0, 1)); } } const ang = r / d, U = glowM.material.uniforms; U.d.value.set(...n); const lum = clamp(.5 + .09 * Math.log10(sv.L * (AU / d) ** 2 + 1e-12), 0, 1); const hz = S.att?.atm ? .8 : 1; U.s.value = Math.max(ang * 3.2, .42 * lum); U.disc.value = ang * .98 / U.s.value; U.a.value = lum > .02 ? occ * hz * clamp(lum * 1.4, 0, 1) : 0; U.col.value.set(...s.col); glowM.visible = U.a.value > .003 && ang < .9; own.mesh.visible = ang < .02 && lum < .4;
  }
  if (s) for (const b of s.bodies) { const at = b === S.att, i = inv(b.quat), cb = at ? S.pB : rot(i, sub(S.m, b.pos)), dist = at ? len(cb) : len(sub(S.m, b.pos)), rel = at ? mul(rot(b.quat, cb), -1) : sub(b.pos, S.m); b.update(cb, dist, new V3(...rot(i, nrm(mul(b.pos, -1)))), sunC, rel, time); }
  for (const c of craft) { const v = sub(c.pos, S.m), d = len(v), on = d < c.size * 3000; c.g.visible = on; if (on) { c.g.position.set(...v); if (!c.got) { c.got = 1; model(c.m).then(m => { if (m) { const o = m.clone(); o.scale.setScalar(c.size / m.userData.max); c.g.add(o); } }); } } }
  if (s?.hole) { const h = s.hole; if (holeO?.h !== h) { if (holeO) scene.remove(holeO.m); holeO = { h, m: holeMesh(h, mw.rt[0].texture, TIER.hole) }; holeO.m.u.sky2.value = mw.rt[1].texture; scene.add(holeO.m); } const m = holeO.m, v = mul(S.m, -1); m.visible = true; m.position.set(...v); m.scale.setScalar(h.rs); m.u.c.value.set(...mul(S.m, 1 / h.rs)); m.u.uT.value = time; m.u.k.value = mw.mu.k.value; if (len(S.m) < h.rs * 1.45 && !S.auto) { S.fade = 1; S.m = mul(nrm(S.m), h.rs * 26); S.q.copy(lookQ(nrm(mul(S.m, -1)), [.25, .42, .87])); say('Nothing comes back from there', 'hole', 'You were pulled out just in time'); log(h.n); } } else if (holeO) holeO.m.visible = false;
  // cast shadows: one sharp map around you, one wide map for the hills
  const ab = S.att, sEl = ab ? sunEl(ab, nrm(S.pB)) : 0, alt = ab?.height ? len(S.pB) - ab.R - ab.ground(nrm(S.pB)) : 1e9, uL = ab?.u; light.shK.value.set(0, 0, 0, 0); S.lit = 1;
  if (set.shadow && ab && ab.lod?.group.visible && alt < 6e4 && sEl > -.03 && sEl < .995) { scene.updateMatrixWorld(); const sw = new V3(...sunDir), upW = new V3(...rot(ab.quat, nrm(S.pB))), wide = clamp(2600 + alt * 3.2, 2600, 9e4); shT -= dt; S.odd = !S.odd; if (alt < 260) { const e = 26 + alt * .9; if (set.q === 2 && (S.gov ?? 1) > .8 || ((S.tk = (S.tk || 0) + 1) % ((S.gov ?? 1) > .7 ? 2 : 4)) === 0 || shN.body !== ab || Math.abs(shN.ext / e - 1) > .05) shN.draw(R, scene, ab, sw, upW, e, e * 5, 3, S.pB); shN.into(light.shNm.value, S.pB); light.shK.value.x = 1 / TIER.sh; light.shK.value.z = 2 * shN.ext / TIER.sh; }
    if (shT <= 0 || shF.body !== ab || Math.abs(shF.ext / wide - 1) > .2 || len(sub(shF.at, S.pB)) > wide * .12) { shT = set.q === 2 ? .3 : (S.gov ?? 1) > .7 ? 1 : 2.5; shF.draw(R, scene, ab, sw, upW, wide, wide * 3, 4, S.pB); } shF.into(light.shFm.value, S.pB); light.shK.value.y = 1 / TIER.sh; light.shK.value.w = 2 * wide / TIER.sh;
    if (alt < 400) { const d0 = nrm(S.pB), sB = rot(inv(ab.quat), sunDir), h0 = len(S.pB) - ab.R; let o = 0; for (let k = 0, q = 25; k < 11; k++, q *= 1.75) { const P1 = add(S.pB, mul(sB, q)), l = len(P1); o = Math.max(o, (ab.R + ab.height(...mul(P1, 1 / l), 40) - l) / (q * .02 + 2)); } S.lit = 1 - clamp(o, 0, 1); } }
  // headlamp comes on by itself in the dark
  const dark = ab && gnd() ? clamp((.10 - sEl) / .12, 0, 1) || (S.lit < .4 && !(ab.atm && !ab.atm.thin) ? 1 : 0) : 0, want = !gnd() ? 0 : set.lamp === 'on' ? 1 : set.lamp === 'off' ? 0 : dark; S.lampK = (S.lampK || 0) + (want - (S.lampK || 0)) * Math.min(1, dt * 4); { const iq = ab ? inv(ab.quat) : null, dr = S.mode === 'drive', f = iq ? rot(iq, rot(dr ? ab.quat.clone().multiply(rover.q) : hq, [0, -.05, -1])) : [0, 0, -1]; light.lamp.value.set(...nrm(f), (dr ? 5 : 3) * S.lampK); const o = ab && dr ? sub(add(rover.p, rot(rover.q, [0, .62, -1.75])), S.pB) : ab ? mul(nrm(S.pB), .25) : [0, 0, 0]; light.lampO.value.set(...o); head.intensity = S.lampK * 60; }
  if (uL) { let sv = 0, sd = [0, 0, 1]; const pr = ab.p && s?.body(ab.p) || (ab.n === 'Earth' ? s?.body('Moon') : null); if (pr) { const v = sub(pr.pos, S.m), d = len(v), ph = .5 + .5 * dot(nrm(v), mul(nrm(pr.pos), 1)); sv = clamp(.30 * (pr.R / d) ** 2 * 60 * ph * ph * (pr.n === 'Moon' ? .3 : 1), 0, .06); sd = nrm(rot(inv(ab.quat), v)); } uL.shine.value.set(...sd, sv); }
  marks.m.material.uniforms.aSun.value.copy(uL ? uL.aSun.value : sunL.position);
  sky.update({ dt, time, JD: S.JD, body: S.att, camB: S.pB, sunB: S.att?.u?.aSun.value, sys: s, camM: S.m, view: view.d, gain, px, say, log, on: !S.auto });
  // light for ship, rocks and spacecraft
  sunL.position.set(...sunDir).multiplyScalar(10); sunL.color.setRGB(sunC.x, sunC.y, sunC.z); let li = sv ? clamp(3.2 * Math.pow(sv.L * (AU / len(S.m)) ** 2, .12), .25, 4) : .25; let am = .14; if (S.att) { const e = sunEl(S.att, nrm(S.pB)), low = len(S.pB) < S.att.R * 1.3; if (low) { li *= clamp(e * 9 + .3, 0, 1) * (.06 + .94 * (S.lit ?? 1)); if (S.att.atm && !S.att.atm.thin) am = .14 + .9 * clamp(e + .15, 0, 1); } } sunL.intensity = li; amb.intensity = am + (gnd() ? 0 : .22) + Math.min(1.5, sky.flash || 0);
  labels(dt, hq);
  S.fade += clamp((S.fadeT || 0) - S.fade, -dt * 2.6, dt * 4); fadeM.material.opacity = S.fade; fadeM.visible = S.fade > .004; const sp = S.auto ? .85 : gnd() ? clamp(S.v / (S.mode === 'drive' ? 24 : 9), 0, .6) : clamp(S.cv / (S.ref * .5 + 1), 0, 1) * .8; vigM.material.uniforms.k.value += ((set.vig && xr ? sp : 0) - vigM.material.uniforms.k.value) * Math.min(1, dt * 4); vigM.visible = vigM.material.uniforms.k.value > .02;
  const air = S.att?.atm && !S.att.atm.thin && S.att.height ? Math.exp(-(len(S.pB) - S.att.R) / S.att.atm.H) * clamp((S.att.atm.p ?? .3) ** .3, .15, 1) * (gnd() ? .5 : .3) : 0; sound.set(S.mode === 'drive' ? clamp(S.v / 26, 0, .8) : S.auto ? .9 : clamp(S.thr + S.boost * .4 * S.thr, 0, 1), air, S.mode === 'walk');
  perf.mesh.visible = set.perf && (xr || !menu.mesh.visible); PF.pt = (PF.pt || 0) + dt; if (perf.mesh.visible && PF.pt > .5) { PF.pt = 0; perf.dirty = true; }
  for (const m of MODS) m.step?.(dt, xr, time);
  hudStep(dt, xr); MENUS.after(); panels.forEach(p => p.refresh()); const T1 = performance.now(); R.render(scene, cam); const T2 = performance.now(); PF.code += (T1 - T0 - PF.code) * .05; PF.draw += (T2 - T1 - PF.draw) * .05; PF.tris = R.info.render.triangles; PF.calls = R.info.render.calls;
}

// ---------- start
const bar = f => { $('bar').style.width = Math.round(f * 100) + '%'; };
async function boot() {
  await Promise.race([fonts, new Promise(r => setTimeout(r, 4000))]); size(); addEventListener('resize', size); const J = u => fetch('data/' + u).then(r => { if (!r.ok) throw new Error(u); return r.json(); }); pool.start();
  const base = [0, 52150, 589003, 1242193], cnt = [52150, 536853, 653190, 1251540]; SUN = 2493733; let n = 0; const tick = p => p.then(v => (bar(++n / 6), v));
  sw.postMessage({ t: 'load', k: 0, url: '../data/stars0.bin', base: 0 }); const [N, X, CN, gb, gn] = await Promise.all([tick(J('names.json')), tick(J('exo.json')), tick(J('const.json')), tick(fetch('data/galaxies.bin').then(r => r.arrayBuffer())), tick(J('galnames.json'))]);
  nameList = N; names = new Map(N.map(q => [q[0], q[1]])); names.set(SUN, 'Sun'); exo = X; exoBy = new Map(X.map(e => [e[0], e])); gals = new Galaxies(gb); galN = gn; scene.add(gals.mesh); await waitFor(() => loaded > 0, 40); bar(1);
  { const need = [...new Set(CN.flatMap(q => q[1].flat()))], r = await getStars(need), m = new Map(r.filter(Boolean).map(s => [s.i, s.p])), a = []; for (const [, seg] of CN) for (const l of seg) for (let i = 1; i < l.length; i++) { const p = m.get(l[i - 1]), q = m.get(l[i]); if (p && q) a.push(...p, ...q); } conL.geometry.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); }
  { const r = await getStars(exo.map(e => e[0])); r.forEach((s, i) => { if (s) { exoD.set(exo[i][0], len(s.p)); exoP.set(exo[i][0], s.p); } }); } fillLists();
  // Begin above the daylight side of Earth, today
  setSys(sol); const e = sol.body('Earth'), sd = nrm(mul(e.pos, -1)), v = nrm(add(sd, nrm([sd[1], -sd[0], .55]))); S.m = add(e.pos, mul(v, e.R * 3)); S.q.copy(lookQ(mul(v, -1), [0, 0, 1])); attach(); S.force = true; selStars(true); pickT(T.body(sol.body('Moon')), 1); 
  for (let k = 1; k < 4; k++) sw.postMessage({ t: 'load', k, urls: [0, 1, 2].slice(0, k).map(i => `../data/stars${k}${k > 1 ? '_' + i : ''}.bin`), base: base[k] }); [0, 1, 2, 3].forEach(k => fetch(`data/ids${k}.bin`).then(r => r.arrayBuffer()).then(b => ids.push({ base: base[k], a: new Uint32Array(b) })).catch(() => { }));
  layout(); $('go').hidden = false; $('load').hidden = true; let vr = false; try { vr = await navigator.xr?.isSessionSupported('immersive-vr'); } catch { } if (vr) { $('vr').hidden = false; $('play').className = 'alt'; }
  if (!params.has('test')) R.setAnimationLoop(frame);
}
$('play').onclick = () => { heard = true; sound.start(); $('intro').hidden = true; say('Tap anything to target it', 'eye', 'Then travel. Menu has every destination.'); };
$('vr').onclick = async () => { heard = true; sound.start(); try { const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'] }); s.addEventListener('end', () => { $('intro').hidden = false; const back = () => { if (R.xr.isPresenting) { setTimeout(back, 30); return; } cam.position.set(0, 0, 0); cam.quaternion.identity(); cam.scale.set(1, 1, 1); cam.zoom = 1; pitch = 0; size(); }; setTimeout(back, 0); }); s.addEventListener('visibilitychange', () => { if (s.visibilityState !== 'hidden') sound.start(); }); await R.xr.setSession(s); if (s.updateTargetFrameRate && s.supportedFrameRates?.includes(72)) s.updateTargetFrameRate(72).catch(() => { }); $('intro').hidden = true; layout(); say('Point and pull the right trigger', 'eye', 'A travel, B menu, X land'); } catch (e) { $('err').textContent = 'VR could not start here: ' + e.message; } };
let heard = false; document.addEventListener('visibilitychange', () => { if (document.hidden) sound.suspend(); else if (heard || navigator.userActivation?.hasBeenActive) sound.start(); });
window.OU = { BUILDS, TP, DEP, nebF, GEAR, PARTS, TREK, METRICS, ACTIONS, KIT, INSTR, WARP, LANDING, ARMS, SHOP, lookQ, Lander, P, PL, ask, find, drill, suit, nav, startCh, endCh, CHAL, CH, markHere, putBeacon, hud, fx, SC, MP, openMap, mapPick, mapDraw, scanHere, padList, talk, gate, craftNow: k => PL.craft(P, PL.CRAFT.find(c => c.k === k)),  PF, governor,  jumpTo,  sky, EVENTS, eventPose, nextEclipse, lookDown() { const d = nrm(S.pB); S.qB.copy(lookQ(mul(d, -1), [0, 0, 1])); fromB(); }, rover, toggleRover, scan, planetScan, light, shN, shF, marks, S, T, sol, travel, land, board, step, R, scene, cam, pickT, toggleMenu, lists, M, set, save, stars, gals: () => gals, holes, nebs, getStars, waitFor, mw, turn, pool, exoBy, menu, menuT, menuR, card, dashP, toast, perf, MENUS, get fps() { return fps; } };
for (const m of MODS) m.init?.();
boot().catch(e => { console.error(e); $('err').textContent = 'Could not load: ' + e.message; });
// Shared with the other parts of the game. They may read these while the game runs, never while their own file is loading.
export { HAM, HRD, MODS, V3, QT, $, add, sub, mul, len, nrm, dot, rot, inv, clamp, smooth, lookQ, ua, quest, phone, params, store, save, persist, set, P, career, TIER, R, scene, rig, cam, sunL, amb, size, JD0, S, upos, SUN, names, nameList, exo, exoBy, gals, galN, consts, ids, setSys, sol, starName, tyc, sysFor, moveTo, reanchor, starM, glowM, one, starLook, sky, stars, own, mw, cloudG, cloudMW, nebs, holeO, holes, conL, sw, selBusy, selAt, gets, gid, loaded, getStars, selStars, entering, nearCheck, GL, models, flatten, model, craft, cg, craftPos, addCraft, clearCraft, siteG, sites, dirLL, shipX, marks, rover, head, shN, shF, shT, plumes, gnd, fadeM, vigM, menu, menuT, menuR, card, dashP, toast, perf, talk, panels, layout, toastT, toastA, say, nextToast, T, distTo, vecTo, pickT, far0, gate, travel, leg, waitFor, autoStep, attach, fromB, sunEl, fixSun, dateS, shipB, land, stepOut, board, toggleRover, rCol, drive, level, walk, rocks, nSam, MIS, HID, has, log, visit, note, check, ELC, M, lists, CATS, jumping, jumpTo, fillLists, exoD, surprise, toggleMenu, hud, fx, imgs, V3a, spl, getImg, palC, angR, statsOf, MP, mapDraw, openMap, mapPick, goCat, scanHere, HP, padList, trailB, hudT, hudStep, SC, learn, scanR, canScan, scanOf, scan, scanStep, pct, sub1, place, TR, CH, speak, INDEX, index, find, SUGGEST, nearest, exoP, goTo, ask, listen, spotT, markHere, markOf, toggleMark, markT, beaconG, bGeo, bMat, sameW, beacons, putBeacon, canScoop, drill, drillStep, suit, cond, condT, survive, nav, ring, ring2, flame, startCh, endCh, finish, chStep, dateSof, ringTex, tags, tagsReset, tagT, labels, ray, keys, hits, activeP, ordOf, cast, aim, press, cv, drag, mdir, turn, pitch, K, stick, ctr, beam, buzz, snapped, xrInput, flatInput, reference, galNear, slow, fly, last, acc, fps, tmpQ, up1, frame, PF, goal, spot, governor, step, bar, boot, THREE, PL, D, AU, PC, LY, jd, MENUS, STOPS, LAUNCH, atoms, planetScan, wlRGB, EVENTS, SHOP, GEAR, PARTS, ACTIONS, METRICS, TREK, tempRGB, noise, tex, RS, RE, G, C, SITES, CRAFT, GTYPES, NEBULAE, HOLES, GC, fromGal, EL, NAMES, CHAL, MEDAL, Lander, Dock, sound, voice };
export const put = { shipB: v => { shipB = v; }, pitch: v => { pitch = v; }, cond: v => { cond = v; } };   // to change one of these from another file
