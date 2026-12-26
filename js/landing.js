// Choosing where to land, landing, flying low, standing on water, and what grows around you on Earth.
import * as THREE from 'three';
import { sfx } from './sfx.js';
import { S, MP, T, P, R, tags, rig, cam, menu, shipX, rover, set, put, sol, $, ctr, beam, cast, mdir, cv, phone, gnd, board, leg, attach, fromB, fixSun, waitFor, travel, pickT, say, sound, buzz, visit, dashP, level, craft, toggleRover, career, nrm, len, add, sub, mul, dot, rot, inv, clamp, lookQ, AU, RS } from './main.js';
import { Body, pool, wave, basisQuat, tex, light, detail } from './bodies.js';
import { nameAt as region0, SHAPES } from './places.js';
import { SITES } from './solar.js';
import { extra } from './actions.js';
import { d as dn, u as un, W, AM, RD, GR } from './hud.js';
import { Panel, fmtD, n3, F, N, drawIcon } from './ui.js';
import * as SH from './shaders.js';
const V3 = THREE.Vector3, QT = THREE.Quaternion, D = Math.PI / 180, now = () => performance.now();
export const L = { spot: null, cand: null, hov: false, pin: false, on: false, raft: null, bio: null, wade: 1, v: 0, alt: 0 };   // on: flying low
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], flatTo = (v, d) => sub(v, mul(d, dot(v, d)));
const spl = s => { const i = s.indexOf(' '); return i < 0 ? [dn(s)] : [dn(s.slice(0, i)), un(s.slice(i + 1))]; };

// The name of a spot: a famous place if you are at one, else the town or region
function nameAt(b, d, w) { const r = region0(b, d, w); if (b.sys?.sol) { let k = Math.min(3500, b.R * .02), n = null; for (const s of SITES) if (s.b === b.n && (!w || s.sea)) { const c = Math.cos(s.lat * D), a = len(sub(d, [c * Math.cos(s.lon * D), c * Math.sin(s.lon * D), Math.sin(s.lat * D)])) * b.R; if (a < k) { k = a; n = s.n; } } if (n) { r.n = n; r.near = null; } } return r; }
// ---------- the ground, as a place to stand
const frameOf = d => { const e = nrm(Math.abs(d[2]) > .9999 ? [0, 1, 0] : [-d[1], d[0], 0]); return [e, cross(d, e)]; };
const off = (d, r, a, R) => { const [e, n] = frameOf(d), k = r / R, s = Math.sin(k), c = Math.cos(k); return nrm([0, 1, 2].map(i => d[i] * c + (e[i] * Math.sin(a) + n[i] * Math.cos(a)) * s)); };
const wet = (b, d, L0 = 20) => b.sea !== undefined && b.height(d[0], d[1], d[2], L0) <= b.sea + .3;
function normal(b, d, s) { const [e, n] = frameOf(d), k = s / b.R, h = v => b.ground(nrm(add(d, mul(v, k)))), gx = (h(e) - h(mul(e, -1))) / (2 * s), gy = (h(n) - h(mul(n, -1))) / (2 * s); return { up: nrm(sub(d, add(mul(e, gx), mul(n, gy)))), slope: Math.atan(Math.hypot(gx, gy)) / D }; }
export const lean = (b, d, s, max) => { const n = normal(b, d, s), t = Math.min(1, max / Math.max(1, n.slope)); return nrm(add(mul(d, 1 - t), mul(n.up, t))); };   // up, tilted with the ground but never more than max degrees
const lies = (b, d) => normal(b, d, 5).slope;
function gentle(b, d, max = 16, reach = 400) { // the flattest dry spot close by, if this one is too steep
  if (lies(b, d) <= max) return d; let best = d, bs = 1e9; for (let r = 25; r <= reach; r *= 1.7) for (let i = 0; i < 9; i++) { const q = off(d, Math.min(r, b.R * .3), i / 9 * 6.283 + r, b.R); if (wet(b, q)) continue; const s = lies(b, q) + r / reach * 8; if (s < bs) { bs = s; best = q; } } return best;
}
export function coast(b, d) { // nearest shore: a gentle spot a little inland, looking at the water
  const dry = (q, l) => b.height(q[0], q[1], q[2], l) > b.sea + 6; let hit = null, r = 800; for (; r < b.R * 3.1 && !hit; r *= 1.25) for (let i = 0; i < 24; i++) { const q = off(d, r, i / 24 * 6.283185, b.R); if (dry(q, clamp(r * .1, 60, 3000))) { hit = q; break; } }
  if (!hit) return null; let a = d, c = hit; for (let i = 0; i < 26 && len(sub(a, c)) * b.R > 6; i++) { const m = nrm(add(a, c)); if (wet(b, m, 8)) a = m; else c = m; } const sea = a;
  let best = c, bs = 1e9; for (const s of [40, 80, 140, 230, 380, 620]) for (const t of [-.5, 0, .5]) { const [e, n] = frameOf(c), f = flatTo(sub(c, sea), c), l = len(f), q0 = l > 0 ? Math.atan2(dot(f, e), dot(f, n)) : 0, q = off(c, s, q0 + t, b.R); if (wet(b, q)) continue; const h = b.ground(q) - b.sea, sc = lies(b, q) + s / 60 + (h < 1.5 ? 20 : 0) + Math.max(0, h - 40) * .2; if (sc < bs) { bs = sc; best = q; } }
  if (b.height(best[0], best[1], best[2], 2) < b.sea + 1.5) { let hi = -1e9; for (const q0 of [hit, c]) for (const r2 of [0, 150, 400, 900, 1800]) for (let i = 0; i < (r2 ? 8 : 1); i++) { const q = off(q0, r2, i * .785, b.R), h = b.height(q[0], q[1], q[2], 2); if (h > hi) { hi = h; best = q; } } }   // a small island: its highest point
  return { d: best, look: nrm(flatTo(sub(sea, best), best)), km: Math.acos(clamp(dot(best, d), -1, 1)) * b.R / 1000 };
}
const sunB = b => rot(inv(b.quat), nrm(mul(b.pos, -1)));
function clock(b, d) { const s = sunB(b), dir = (b.pole ? b.pole[3] : b.P || 1) < 0 ? -1 : 1; let h = 12 + (Math.atan2(d[1], d[0]) - Math.atan2(s[1], s[0])) * dir * 12 / Math.PI; h = (h % 24 + 24) % 24; const m = Math.floor(h * 60) % 60, H = Math.floor(h); return { t: ((H + 11) % 12 + 1) + ':' + String(m).padStart(2, '0'), ap: H < 12 ? 'am' : 'pm', day: dot(s, d) > 0 }; }

// ---------- landing
async function hop(b, e, look, up, minT, seen) { // fly to a point above this world, going around it rather than through it
  const a = nrm(S.pB), t = nrm(e), ang = Math.acos(clamp(dot(a, t), -1, 1)), at = p => () => ({ pc: S.sys.pc, m: add(b.pos, rot(b.quat, p)) }), sgm = sub(e, S.pB), k = clamp(-dot(S.pB, sgm) / dot(sgm, sgm), 0, 1), low = len(add(S.pB, mul(sgm, k)));
  if (ang > .002 && low < b.R + (b.atm && ang > .02 ? 3000 : 0) && low < Math.min(len(S.pB), len(e)) - .5) { const n = Math.ceil(ang / 1.05), ax = nrm(sub(t, mul(a, dot(a, t)))), r = b.R / Math.cos(Math.min(1.05, ang / n)) * 1.01 + Math.min(4000, b.R * .1); for (let i = 1; i <= Math.max(1, n - 1); i++) { const f = n === 1 ? .5 : i / n, q = nrm(add(mul(a, Math.cos(ang * f)), mul(ax, Math.sin(ang * f)))); await leg({ pc: S.pc.slice(), m: S.m.slice() }, at(mul(q, Math.max(r, n === 1 ? b.R / Math.cos(ang / 2) * 1.004 + 2500 : r))), S.sys, () => add(b.pos, rot(b.quat, mul(t, b.R))), () => rot(b.quat, q), null); } }
  await leg({ pc: S.pc.slice(), m: S.m.slice() }, at(e), S.sys, () => add(b.pos, rot(b.quat, look)), () => rot(b.quat, up), null, minT);
}
const vecAt = s => { const c = Math.cos(s.lat * D); return [c * Math.cos(s.lon * D), c * Math.sin(s.lon * D), Math.sin(s.lat * D)]; };
async function light0(b, d) { // morning if there is one, else the brightest moment of the day; far north and south in winter there may be none
  if (await fixSun(b, d)) return true; const el = () => dot(d, sunB(b)); if (el() > .10) return false; const day = b.pole ? 360 / Math.abs(b.pole[3]) : b.P ? Math.abs(b.P) : b.day || 1, J = S.JD; let bj = J, be = el(); for (let i = 1; i <= 96; i++) { S.sys.time(J + day * i / 96); const e = el(); if (e > be) { be = e; bj = J + day * i / 96; } } if (be < .015) bj = J; S.JD = bj; S.sys.time(bj); return bj !== J;
}
async function ready(b) { if (!b.height) { say('Scanning the surface', 'land'); await waitFor(() => b.height || S.att !== b && S.tgt?.b !== b, 20); } take(b); return !!b.height && S.att === b; }
function take(b) { if (S.att === b || S.auto || gnd() || len(sub(S.m, b.pos)) > b.R * 6) return; const i = inv(b.quat); S.att = b; S.ride = null; S.pB = rot(i, sub(S.m, b.pos)); S.qB = i.multiply(S.q); }   // a small moon you came for counts, even close to its planet
function refuse(b) { // why you cannot land here, or null
  if (S.ch) return ['Finish the challenge first', 'cup']; if (b && b.landable) return null;
  if (b) return [b.n + ' has no solid ground', 'x', 'You can fly along the cloud tops']; const st = S.sys?.star; if (st && len(S.m) < st.R * RS * 25) return [(S.sys.sol ? 'The Sun' : S.sys.n) + ' has no ground', 'sun', 'Glowing gas at ' + Math.round((st.T - 273.15) * 1.8 + 32).toLocaleString('en-US') + ' °F'];
  return ['No world close enough', 'land', 'Travel to one first'];
}
export async function land(at) { // at: a direction chosen by hand (water is fine then), else the spot you point at, else straight down; over water without choosing it, the nearest coast
  if (gnd() || S.auto || L.busy) return; const tb = S.tgt?.t === 'body' && S.tgt.b; if (tb && tb.landable && tb.sys === S.sys && !S.ch) take(tb); const b = S.att, no = refuse(b); if (no) { say(...no); sound.blip(200, .3, .1, 'square'); return; } L.busy = true;
  try {
    if (!await ready(b)) return; const d0 = nrm(S.pB), st = S.tgt?.t === 'site' && S.tgt.b === b ? vecAt(S.tgt.s) : null, there = st && len(sub(st, d0)) * b.R < 600 && len(S.pB) - b.R - b.ground(d0) < 600, sp = L.spot && L.spot.b === b && (L.pin || L.hov && !there) ? L.spot : null, ts = there && S.tgt.s.sea ? st : null, hand = Array.isArray(at) ? at : L.pin ? sp?.d : !sp && ts ? ts : null, own = hand || sp?.d; let d = own || d0, look = null; const water = wet(b, d);
    if (water && !hand) { const c = coast(b, d); if (c) { d = c.d; look = c.look; const n = nameAt(b, d, false); say('Water below. Going to the coast', 'waves', (n.n === b.n ? '' : n.n + ', ') + fmtD(c.km * 1000)); } } else if (!own) d = gentle(b, d);
    low(false);
    const dry = !wet(b, d, 2), nn = dry && !look ? normal(b, d, 5) : null; if (nn && nn.slope > 22) look = nrm(flatTo(nn.up, d));   // on a steep slope, look down the valley and not into the rock
    const f = look || nrm(len(sub(d, d0)) > 1e-4 ? flatTo(sub(d, d0), d) : flatTo(rot(S.qB, Math.abs(dot(rot(S.qB, [0, 0, -1]), d)) > .95 ? [0, 1, 0] : [0, 0, -1]), d)); if (await light0(b, d)) fromB(); clear();
    const g = b.R + (dry ? b.ground(d) : b.sea + DECK), far = len(sub(S.pB, mul(d, g))); await hop(b, mul(d, g + 2.6), add(mul(d, g + 2), mul(f, Math.min(5000, b.R))), d, far < 400 ? 2 : 5.5); S.att = null; attach(); if (S.att !== b) return; out(!dry);
  } finally { L.busy = false; }
}
const DECK = .95;
let raftM = null; function raft() { // a floating deck that folds out under the ship
  if (raftM) return raftM; const P = [], N = [], C = [], ix = []; const box = (w, h, l, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, l), o = P.length / 3; for (let i = 0; i < g.attributes.position.count; i++) { P.push(g.attributes.position.getX(i) + x, g.attributes.position.getY(i) + y, g.attributes.position.getZ(i) + z); N.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); C.push(...c); } for (const q of g.index.array) ix.push(q + o); };
  const or = [.55, .16, .04], dk = [.05, .058, .066], lt = [.32, .345, .36], lamp = [1.5, 2.1, 1.95]; for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) box(2.36, .08, 2.36, i * 2.4, -.04, j * 2.4, (i * 7 + j * 3) & 3 ? [.115, .128, .14] : [.145, .16, .172]); box(16.9, .30, 12.1, 0, -.23, 0, dk); for (const x of [-1, 1]) for (const z of [-1, 1]) { box(1.5, .012, .10, x * 7.4, .004, z * 5.2, or); box(.10, .012, 1.5, x * 8.1, .004, z * 4.5, or); } for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; box(.34, .012, .10, 2.6 + Math.sin(a) * 3.3, .004, Math.cos(a) * 3.3, lt); } for (const s of [-1, 1]) { box(17.6, .62, .8, 0, -.42, s * 6.2, dk); box(.8, .62, 12.4, s * 8.6, -.42, 0, dk); box(17.6, .05, .14, 0, .005, s * 6.02, lt); box(.14, .05, 12, s * 8.42, .005, 0, lt); for (const t of [-1, 1]) { box(.10, .95, .10, s * 8.42, .45, t * 6.02, lt); box(.13, .05, .13, s * 8.42, .95, t * 6.02, lamp); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); raftM = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .25 })); raftM.frustumCulled = false; raftM.layers.enable(3); return raftM;
}
const euY = y => new QT().setFromEuler(new THREE.Euler(Math.PI / 2, y, 0));
export function out(water) { // step out of the ship
  const b = S.att; if (!b || !b.height) return; const d = nrm(S.pB); S.mode = 'walk'; S.vy = 0; S.air = false; S.dr = 0; const r = nrm(flatTo(rot(S.qB, [1, 0, 0]), d)), f = cross(d, r); let p, q;
  if (water) { const c = nrm(add(mul(d, b.R), add(mul(r, 3.6), mul(f, -1.6)))); L.raft = { b, c, r, f: cross(c, r), y: DECK }; const m = raft(); b.group.add(m); q = basisQuat(c, r).multiply(euY(0)); m.quaternion.copy(q); m.position.set(...mul(c, b.R + b.sea + DECK)); const s = nrm(add(mul(c, b.R), mul(r, 2.6))); p = mul(s, b.R + b.sea + DECK); L.raft.s = s; q = q.clone().multiply(new QT().setFromAxisAngle(new V3(0, 1, 0), .35)); }
  else { let best = null, bs = 1e9; const a0 = Math.atan2(9, -7); for (let i = 0; i < 12; i++) { const a = a0 + i / 12 * 6.283185, w = Math.min(11.4, b.R * .2), c = nrm(add(mul(d, b.R), add(mul(r, Math.sin(a) * w), mul(f, Math.cos(a) * w)))), z = Math.min(i, 12 - i), n = normal(b, c, Math.min(2.3, b.R * .02)), rise = Math.abs(b.ground(c) - b.ground(d)), sc = n.slope + z * 1.6 + rise * 1.5 + (Math.cos(a) > .5 ? 6 : 0) + (wet(b, c, 2) ? 60 : 0); if (sc < bs) { bs = sc; best = { c, n }; } }
    const t = Math.min(1, 24 / Math.max(1, best.n.slope)), up = nrm(add(mul(best.c, 1 - t), mul(best.n.up, t))), [e, n] = frameOf(best.c); let h = 0; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) h += b.ground(nrm(add(mul(best.c, b.R), add(mul(e, x * 1.9), mul(n, y * 1.9))))) / 4; p = mul(best.c, b.R + Math.max(h, b.ground(best.c) - .25)); q = basisQuat(up, r).multiply(euY(.6)); }
  put.shipB(p); b.group.add(shipX); shipX.visible = true; shipX.position.set(...p); shipX.quaternion.copy(q); S.gh = floor(b, d); level(d);
  const n = nameAt(b, d, water); say(water ? 'Afloat' : 'You are standing on ' + b.n, water ? 'waves' : 'foot', (n.n !== b.n && n.n !== n.grid ? n.n + ', ' : '') + 'gravity ' + n3(b.g / 9.80665, 2) + ' g'); visit(b, 'walk'); dashP.dirty = true;
}
export function leave() { L.raft = null; raftM?.removeFromParent(); L.wade = 1; dress.clear(); }
// Height of whatever holds you up: ground, sea bed near the shore, water once it is too deep, or the deck
export function floor(b, d) {
  if (L.raft?.b === b) return b.sea + L.raft.y; if (b.sea === undefined) { L.wade = 1; return b.ground(d); }
  const h = b.height(d[0], d[1], d[2], 2), dp = b.sea - h; L.wade = dp > 1.25 ? .4 : dp > .3 ? 1 - .55 * (dp - .3) / .95 : 1; return dp > 1.25 ? b.sea - 1.25 + wave(mul(d, b.R), S.wt || 0) * .5 : h;
}
export function keep(b, d) { // stay on the deck
  const q = L.raft; if (!q || q.b !== b) return d; const v = mul(sub(d, q.c), b.R), x = clamp(dot(v, q.r), -7.9, 7.9), z = clamp(dot(v, q.f), -5.5, 5.5); return nrm(add(mul(q.c, b.R), add(mul(q.r, x), mul(q.f, z))));
}
export function noRover() { if (S.ch) { say('Finish the challenge first', 'cup'); return true; } const b = S.att; if (b && S.mode === 'walk' && (L.raft || wet(b, nrm(S.pB), 2) && L.wade < .7)) { say('The rover needs solid ground', 'rover', 'Take the ship to the coast'); return true; } return false; }

// ---------- pointing at the ground
const usable = () => { const b = S.att; return S.mode === 'fly' && b && b.landable && b.height && !S.auto && !S.ch && !MP.on && !L.busy && $('intro').hidden && !(menu.mesh.visible && !R.xr.isPresenting) && len(S.pB) < b.R * 6; };
function hitGround(b, o, v) { // follow a ray in this world's frame to the ground
  const top = b.kind === 'lump' ? b.R * 1.35 : b.R + 9500, lo = dot(o, v), c = dot(o, o) - top * top; let t = 0; if (c > 0) { const q = lo * lo - c; if (q < 0 || lo > 0) return null; t = -lo - Math.sqrt(q); } let t0 = t;
  for (let i = 0; i < 70; i++) { const p = [o[0] + v[0] * t, o[1] + v[1] * t, o[2] + v[2] * t], l = len(p), h = Math.max(b.height(p[0] / l, p[1] / l, p[2] / l, Math.max(6, t * .008)), b.sea ?? -1e9), a = l - b.R - h; if (a < .4 + t * .0006) { let x = t0, y = t; for (let k = 0; k < 7 && a < 0; k++) { const m = (x + y) / 2, q = [o[0] + v[0] * m, o[1] + v[1] * m, o[2] + v[2] * m], s = len(q); if (s - b.R - Math.max(b.height(q[0] / s, q[1] / s, q[2] / s, Math.max(6, t * .008)), b.sea ?? -1e9) > 0) x = m; else y = m; } const q = [0, 1, 2].map(k => o[k] + v[k] * y); return { d: nrm(q), t: y }; } if (l > top + 1 && dot(p, v) > 0) return null; t0 = t; t += Math.max(1.5 + t * .003, a * .62); }
  return null;
}
const pick = new THREE.Object3D(); pick.pad = { fn: () => choose(), hover() { } }; let rayT = 0, rayK = null;
pick.raycast = (rc, outL) => {
  if (!usable()) return; const w = rc.ray.direction, o = rc.ray.origin, t = now(); let c = rayK; if (!c || t - rayT > 30 || Math.abs(w.x - c.w[0]) + Math.abs(w.y - c.w[1]) + Math.abs(w.z - c.w[2]) > .02) {
    rayT = t; const b = S.att, iq = inv(b.quat), v = rot(iq, [w.x, w.y, w.z]), h = hitGround(b, add(S.pB, rot(iq, [o.x, o.y, o.z])), v); rayK = c = { w: [w.x, w.y, w.z], h, b };
    if (h) { const front = (p, r) => { const q = sub(p, S.m), l = len(q); return l < h.t && Math.acos(clamp(dot(q, c.w) / l, -1, 1)) < Math.asin(Math.min(1, r / l)) + .012; }; for (const q of S.sys.bodies) if (q !== b && front(q.pos, q.R)) c.h = null; if (S.sys.sol) for (const q of craft) if (front(q.pos, q.size)) c.h = null; } }
  if (c.h && c.b === S.att) { L.cand = c; outL.push({ distance: c.h.t, object: pick, point: new V3(...mul(c.w, c.h.t)) }); }
};
export const hits = () => usable() ? [pick] : [];
let ptr = null, touch = false;
function choose() { // the trigger, a click or a tap on the ground
  const b = S.att, c = L.cand; if (!c || !c.h || c.b !== b) return; const t = S.tgt, other = t && t.b !== b && len(S.pB) > b.R * 1.02; sfx('mark'); buzz(.3, 25);
  if (touch || other) { const s = L.spot, close = L.pin && s && s.b === b && Math.acos(clamp(dot(s.d, c.h.d), -1, 1)) * b.R < s.r * 2.2; if (close && !other) { land(s.d); return; } if (other) pickT(T.body(b), 1); aim(c.h.d); L.pin = true; return; }
  aim(c.h.d); land(c.h.d);
}
function clear() { L.spot = null; L.pin = L.hov = false; if (ring) ring.visible = tag.visible = false; }
let ring, tag; const NSEG = 72;
function mkRing() {
  const nv = (NSEG + 1) * 2 + 12, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 4), 4)); const ix = []; for (let i = 0; i < NSEG; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const o = (NSEG + 1) * 2; for (const k of [0, 4, 8]) ix.push(o + k, o + k + 1, o + k + 2, o + k + 1, o + k + 3, o + k + 2); g.setIndex(ix);
  ring = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); ring.frustumCulled = false; ring.renderOrder = 40; ring.visible = false; const cv2 = document.createElement('canvas'); cv2.width = 1024; cv2.height = 256; const t = new THREE.CanvasTexture(cv2); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  tag = new THREE.Mesh(new THREE.PlaneGeometry(4, 1).translate(0, .5, 0), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); tag.renderOrder = 87; tag.frustumCulled = false; tag.visible = false; tag.key = ''; rig.add(tag);
}
const css = c => `rgb(${c.map(v => Math.round(v * 255))})`;
function write(title, parts) { // name on top, values with their icons below, on one plate
  const k = JSON.stringify([title, parts]); if (k === tag.key) return; tag.key = k; const cv2 = tag.material.map.image, c = cv2.getContext('2d'); c.clearRect(0, 0, 1024, 256); let z = 78; const f1 = () => `900 ${z}px ${N}`; c.font = f1(); while (c.measureText(title).width > 900 && z > 40) { z -= 4; c.font = f1(); } const w1 = c.measureText(title).width; let w = 0; const f2 = q => q.f === 'd' ? `900 58px ${N}` : `600 ${q.s ? 44 : 54}px ${F}`;
  const L2 = parts.map((q, i) => { if (typeof q === 'string') { if (!q.startsWith('icon:')) q = { t: q }; else { w += i ? 34 : 0; const o = { i: q.slice(5), x: w }; w += 60; return o; } } c.font = f2(q); const o = { ...q, x: w }; w += c.measureText(q.t).width + 12; return o; }); const sc = Math.min(1, 940 / w), W2 = Math.max(w1, w * sc) + 76; tag.w = W2 / 256;
  c.fillStyle = 'rgba(4,11,14,.74)'; c.beginPath(); c.roundRect(512 - W2 / 2, 14, W2, 216, 26); c.fill(); c.fillStyle = css(AM); c.beginPath(); c.roundRect(512 - 46, 226, 92, 7, 3); c.fill(); c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = f1(); c.fillText(title, 512, 78); c.save(); c.translate(512 - w * sc / 2, 172); c.scale(sc, sc); c.textAlign = 'left'; for (const q of L2) if (q.i) drawIcon(c, q.i, q.x + 26, 0, 50, css(GR)); else { c.font = f2(q); c.fillStyle = css(q.c || W); c.fillText(q.t, q.x, q.s ? 6 : 0); } c.restore(); tag.material.map.needsUpdate = true;
}
function aim(d) { // read the ground at d
  const b = S.att, h = b.height(d[0], d[1], d[2], 8), w = b.sea !== undefined && h <= b.sea + .3, s = L.spot; if (s && s.b === b && dot(s.d, d) > 1 - 1e-14) return s; const t = len(sub(S.pB, mul(d, b.R + Math.max(h, b.sea ?? -1e9)))); return L.spot = { b, d, c: s?.b === b ? s.c : d, wet: w, h, slope: w ? 0 : lies(b, d), n: null, r: clamp(t * .032, 8, b.R * .3), k: '' };
}
function drape(s) { // lay the ring on the ground, leave out what is behind the horizon
  const b = s.b, d = s.d, [e, n] = frameOf(d), C = mul(d, b.R + Math.max(b.height(d[0], d[1], d[2], 8), b.sea ?? -1e9)), t = len(sub(S.pB, C)), r = s.r = clamp(t * .032, 8, b.R * .3), w = Math.max(.12, t * .0030), p = ring.geometry.attributes.position.array, c = ring.geometry.attributes.color.array, col = s.slope > 38 ? RD : AM, mn = clamp(r * .12, 4, 6000); let k = 0;
  const put1 = (q, a) => { for (let i = 0; i < 3; i++) { p[k * 3 + i] = q[i] - C[i]; c[k * 4 + i] = col[i]; } c[k * 4 + 3] = a; k++; }, see = q => clamp(dot(nrm(sub(S.pB, q)), nrm(q)) * 14, 0, 1);
  for (let i = 0; i <= NSEG; i++) { const a = i / NSEG * 6.283185, sn = Math.sin(a), cs = Math.cos(a); let h = 0; for (const s2 of [-1, 1]) { const an = (r + s2 * w * (i % 18 === 0 ? 2.4 : 1)) / b.R, q = nrm([0, 1, 2].map(j => d[j] * Math.cos(an) + (e[j] * sn + n[j] * cs) * Math.sin(an))); if (s2 < 0) h = Math.max(b.height(q[0], q[1], q[2], mn), b.sea ?? -1e9) + t * .0006; const v = mul(q, b.R + h); put1(v, see(v) * .95); } }
  const vw = nrm(sub(S.pB, C)), sd = nrm(cross(d, Math.abs(dot(d, vw)) > .995 ? e : vw)), bar = (a, b1, w1, x, y) => { put1(add(C, add(a, mul(sd, -w1))), x); put1(add(C, add(a, mul(sd, w1))), x); put1(add(C, add(b1, mul(sd, -w1))), y); put1(add(C, add(b1, mul(sd, w1))), y); }; const sc = see(C); bar([0, 0, 0], mul(d, r * 1.5), w * .55, .9 * sc, 0); for (const v of [e, n]) { const q = mul(v, w * 1.7), m = cross(d, v), g = t * .0008; for (const [x, y] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) put1(add(C, add(add(mul(q, x), mul(m, w * .6 * y)), mul(d, g))), sc); }
  ring.geometry.attributes.position.needsUpdate = ring.geometry.attributes.color.needsUpdate = true; s.C = C; ring.position.set(...C); if (ring.parent !== b.group) b.group.add(ring); ring.visible = true;
}
let lookT = 0, dirty = 0; const FM = new THREE.Matrix4(), FU = new V3(0, 1, 0);
function showSpot(dt, xr) {
  if (S.auto) ptr = null;   // after a trip the mouse counts again once it moves
  if (!usable()) { if (L.spot && !L.busy) clear(); return; } lookT += dt; dirty += dt;
  if (lookT > .055) { lookT = 0; let h = null; if (xr) { const o = ctr.find(q => q.gp && q.hand !== 'left'); if (o) h = cast(...beam(o)); } else if (ptr && !touch) h = cast(new V3(), mdir(ptr)); const on = h?.object === pick && !L.pin; if (on) aim(L.cand.h.d); if (!on && L.hov && !L.pin) clear(); L.hov = on;
    if (L.pin && L.spot && (L.spot.b !== S.att || dot(nrm(sub(S.pB, L.spot.C || S.pB)), L.spot.d) < -.05)) clear(); if (L.pin && h?.object === pick && !touch && Math.acos(clamp(dot(L.spot.d, L.cand.h.d), -1, 1)) * S.att.R > L.spot.r * 3) L.pin = false; }
  const s = L.spot; if (!s) return; if (dirty > .055) { dirty = 0; drape(s); }
  if (!s.at || now() - s.at > 250 || s.n === null) { s.at = now(); s.n = nameAt(s.b, s.d, s.wet); const c = clock(s.b, s.d), parts = [];
    if (s.wet) parts.push('icon:waves', 'Water'); else { parts.push('icon:peak', ...spl(fmtD(Math.round(Math.abs(s.h))).replace(/^/, s.h < -.5 ? '-' : '')), 'icon:slope', { t: String(Math.round(s.slope)), f: 'd', c: s.slope > 38 ? RD : undefined }, un('°', 1.1)); }
    parts.push('icon:' + (c.day ? 'sun' : 'moon'), dn(c.t), un(c.ap)); if (s.n.near) parts.push('icon:mark', { t: s.n.near[0], w: 600 }, dn(n3(s.n.near[1], 2)), un('km')); write(s.n.n, parts); }
  const v = rot(inv(S.q), rot(s.b.quat, sub(s.C || mul(s.d, s.b.R), S.pB))), t = len(v), u = mul(v, 1 / t), port = !xr && innerWidth < innerHeight, G = 9, hz = xr ? 34 : Math.atan(Math.tan(cam.fov * D / 2) * cam.aspect) / D, wd = tag.w || 3, h = Math.min(G * Math.tan((xr ? 6.2 : port ? 11 : 12) * D), G * Math.tan(hz * .94 * D) * 2 / wd);
  // above the ring, or below it where the view ends
  const rr = G * Math.min(.35, s.r / t) * 1.25 + h * .10, by = u[1] / Math.max(.2, -u[2]) > .30 && !xr ? -rr - h : rr; let x = 0; if (!xr) { const lim = Math.tan(hz * D) * G, px = v[0] / -v[2] * G, e = Math.max(0, lim - h * wd / 2 - .15); x = clamp(px, -e, e) - px; } tag.scale.set(h, h, 1); if (xr) { tag.position.set(...mul(u, G)); tag.quaternion.setFromRotationMatrix(FM.lookAt(cam.position, tag.position, FU)); tag.translateY(by); } else { tag.quaternion.copy(cam.quaternion); tag.position.set(...mul(u, G)); tag.translateX(x); tag.translateY(by); } tag.visible = true;
}

// ---------- flying low
export async function low(on = !L.on) {
  if (!on) { if (L.on) { L.on = false; S.low = false; S.cv = 0; S.wd = null; if (S.att) S.att.lead = null; for (const b of S.sys?.bodies || []) b.lead = null; } return; } if (L.on || S.auto || L.busy) return; const b = S.att, no = refuse(b); if (no) { say(...no); return; } L.busy = true;
  try { if (gnd()) board(); if (!await ready(b)) return; let d = nrm(S.pB); const sp = L.spot && (L.pin || L.hov) ? L.spot : null; let a = len(S.pB) - b.R - b.ground(d); if (sp && a > 3000) d = sp.d; const cap = Math.min(700, b.R * .15);
    if (a > 3000 || a > b.R * .4) { const [e, n] = frameOf(d); let f = nrm(flatTo(sub(d, nrm(S.pB)), d)); if (!(len(f) > .5) || !sp) f = nrm(flatTo(rot(S.qB, [0, 1, 0]), d)); if (await light0(b, d)) fromB(); clear(); const g = b.R + b.ground(d) + cap; await hop(b, mul(d, g), add(mul(d, g - cap * .2), mul(f, b.R * .02 + 3000)), d, 4); S.att = null; attach(); if (S.att !== b) return; a = cap; }
    L.on = S.low = true; L.b = b; L.alt = clamp(a, Math.min(120, cap), cap); L.vt = Math.min(260, b.R * .03); L.v = 60; L.vz = 0; L.f = null; say('Flying low', 'low', R.xr.isPresenting ? 'Left stick: speed. Right stick: turn. Trigger: set down' : touch ? 'Stick: speed and turn. Tap the ground twice to set down' : 'W S speed, A D turn, R F height. Click the ground to set down'); sound.blip(620, .3); } finally { L.busy = false; }
}
const TT = [0, .25, .6, 1.1, 1.8, 2.7, 3.9, 5.4];
function flyLow(dt, xr) {
  const b = S.att; if (!b || b !== L.b || S.auto || gnd() || S.ch || !b.height) { low(false); return; }
  const mv = S.mv, top = Math.min(6000, b.R * .004 + 40 > 400 ? 6000 : b.R * .06), slowest = Math.min(25, top * .1); let d = nrm(S.pB), z = len(S.pB) - b.R; if (mv.z > .05) L.vt = Math.min(top, Math.max(L.vt, slowest) * Math.exp(mv.z * dt * 1.15)); else if (mv.z < -.05) { L.vt *= Math.exp(mv.z * dt * 2.4); if (L.vt < slowest) L.vt = 0; }
  const want = Math.min(top * 1.3, L.vt * (1 + 2 * S.boost)); L.v += (want - L.v) * Math.min(1, dt * 1.4);
  let f = rot(S.qB, [0, 0, -1]), el = Math.asin(clamp(dot(f, d), -1, 1)); let h = flatTo(f, d); if (len(h) < .05) h = flatTo(rot(S.qB, [0, 1, 0]), d); h = nrm(h); const yr = -mv.x * (xr ? .7 : .95); L.yr = (L.yr || 0) + (yr - (L.yr || 0)) * Math.min(1, dt * 5); if (Math.abs(L.yr) > 1e-4) h = rot(new QT().setFromAxisAngle(new V3(...d), L.yr * dt), h);
  if (xr) el *= Math.max(0, 1 - dt * 5); else el = clamp(el, -1.15, .7); if (touch && !xr && Math.abs(el) > .2) L.alt *= Math.exp(el * dt * .7); L.alt = clamp(L.alt * Math.exp(mv.y * dt * 1.4), Math.min(30, b.R * .05), Math.min(3000, b.R * .3));
  const g0 = L.f ? nrm(flatTo(L.f, d)) : h; L.f = nrm(add(g0, mul(sub(h, g0), Math.min(1, dt * 3.2)))); const r0 = b.R + z, sn = L.v * dt / r0, d2 = nrm(add(d, mul(L.f, sn))), df = nrm(flatTo(L.f, d2)); const cl = Math.max(L.alt, Math.min(20 + L.v * .075, b.R * .2)), ml = Math.max(12, L.v * .05); let need = -1e9, gh = 0;
  for (let i = 0; i < TT.length; i++) { const a = L.v * TT[i] / r0, ca = Math.cos(a), sa = Math.sin(a), x = d2[0] * ca + df[0] * sa, y = d2[1] * ca + df[1] * sa, w = d2[2] * ca + df[2] * sa, g = Math.max(b.height(x, y, w, ml), b.sea ?? -1e9); if (!i) gh = g; need = Math.max(need, (g + cl - z) / (TT[i] + .9)); }
  need = clamp(need, -(30 + L.v * .22), 60 + L.v * 1.3); L.vz += (need - L.vz) * Math.min(1, dt * (need > L.vz ? 3.4 : 1.7)); z += L.vz * dt; const mn = gh + Math.min(12, b.R * .03); if (z < mn) { z = mn; L.vz = Math.max(L.vz, 0); }
  S.pB = mul(d2, b.R + z); h = nrm(flatTo(h, d2)); const look = add(mul(h, Math.cos(el)), mul(d2, Math.sin(el))); S.qB.copy(lookQ(look, d2)); if (!xr) S.qB.multiply(new QT().setFromAxisAngle(new V3(0, 0, 1), L.yr * .22 * clamp(L.v / 300, 0, 1))); fromB();
  mv.x = mv.y = mv.z = 0; S.boost = 0; S.roll = 0; S.wd = null; S.cv = (S.ref || 1) * .28 * clamp(L.v / 1500, 0, 1); S.thr = .25 + .6 * clamp(L.v / 3000, 0, 1); b.lead = { p: mul(nrm(add(S.pB, mul(df, Math.min(L.v * 1.8, b.R * .3)))), b.R + z), v: L.v };
}

// ---------- Earth up close: ground textures by region, grass, bushes and trees
const dress = (() => {
  let at = null, busy = false, m = null, g = null, A = null, Ad = null, cells = new Map(), free = [[], []], live = new Set(), key = '', need = [], bd = null, grassT = null; const cfg = () => [{ sz: 26, n: 4, r: set.q === 2 ? 10 : set.q ? 8 : 6 }, { sz: 4, n: set.q === 2 ? 22 : set.q ? 15 : 9, r: set.q === 2 ? 7 : 6 }];
  function atlas() { // painted once: conifer, leafy tree, palm, bush / grass, dry grass, dry shrub, soft shade
    const Z = 256, cv2 = document.createElement('canvas'); cv2.width = Z * 4; cv2.height = Z * 2; const c = cv2.getContext('2d'); let s = 5; const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, cell = (i, f) => { c.save(); c.beginPath(); c.rect((i % 4) * Z, (i >> 2) * Z, Z, Z); c.clip(); c.translate((i % 4) * Z + Z / 2, (i >> 2) * Z + Z); f(); c.restore(); }, col = (a, b, k, l) => `rgb(${a.map((v, i) => Math.round((v + (b[i] - v) * k) * l))})`;
    const wood = [92, 76, 60], G1 = [66, 88, 48], G2 = [118, 138, 74], C1 = [42, 66, 46], C2 = [84, 110, 70], Y1 = [142, 126, 78], Y2 = [196, 178, 120]; const stem = (x0, y0, x1, y1, w0, w1) => { c.fillStyle = `rgb(${wood})`; const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2, X = Math.cos(a), Y = Math.sin(a); c.beginPath(); c.moveTo(x0 + X * w0, y0 + Y * w0); c.lineTo(x1 + X * w1, y1 + Y * w1); c.lineTo(x1 - X * w1, y1 - Y * w1); c.lineTo(x0 - X * w0, y0 - Y * w0); c.fill(); };
    const blade = (x, w, h, lean, st) => { c.fillStyle = st; c.beginPath(); c.moveTo(x - w, 0); c.quadraticCurveTo(x - w + lean * .3, -h * .6, x + lean, -h); c.quadraticCurveTo(x + w + lean * .3, -h * .6, x + w, 0); c.fill(); };
    cell(0, () => { stem(0, 0, 0, -238, 7, 1.5); for (let y = 26; y < 246; y += 3.4) { const w = (250 - y) * .40 * (.72 + .5 * r()); for (const e of [-1, 1]) for (let k = 0; k < 7; k++) { const x = e * w * (k + r()) / 7, l = .55 + .45 * (y / 250) + .25 * r() - .15 * (1 - Math.abs(x) / w); c.strokeStyle = col(C1, C2, r(), l); c.lineWidth = 2 + 2 * r(); c.beginPath(); c.moveTo(x, -y + Math.abs(x) * .28); c.lineTo(x + e * (7 + 8 * r()), -y + Math.abs(x) * .28 + 4 + 9 * r()); c.stroke(); } } });
    cell(1, () => { stem(0, 0, 2, -92, 8, 5); const br = (x, y, a, l, w) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; stem(x, y, X, Y, w, w * .55); if (l > 18) for (let i = 0; i < 3; i++) br(X, Y, a + (r() - .5) * 1.5, l * (.62 + .2 * r()), w * .55); }; for (const a of [-2.35, -1.95, -1.57, -1.15, -.8]) br(1, -84, a, 33, 4); const bl = []; for (let i = 0; i < 30; i++) { const a = r() * 6.283, q = Math.sqrt(r()); bl.push([Math.cos(a) * q * 92, -158 + Math.sin(a) * q * 68, 15 + 17 * r()]); } bl.sort((a, b) => b[1] - a[1]); for (const [X, Y, q] of bl) for (let k = 0; k < 70; k++) { const a = r() * 6.283, u = Math.sqrt(r()) * q, x = X + Math.cos(a) * u, y = Y + Math.sin(a) * u * .8, l = .58 + .42 * clamp((-y - 80) / 150, 0, 1) - .16 * Math.sin(a) + .16 * (r() - .5); c.fillStyle = col(G1, G2, r(), l); c.beginPath(); c.ellipse(x, y, 2.4 + 2.2 * r(), 1.6 + 1.2 * r(), r() * 3, 0, 7); c.fill(); } });
    cell(2, () => { let x = 0; for (let y = 0; y < 170; y += 4) { const X = 14 * Math.sin(y / 120); stem(x, -y, X, -y - 5, 5.5 - y * .012, 5.4 - y * .012); x = X; } for (let i = 0; i < 17; i++) { const a = -Math.PI * (.02 + .96 * i / 16) + (r() - .5) * .15, l = 74 + 24 * r(), X = x + Math.cos(a) * l, Y = -172 + Math.sin(a) * l * .7 + 26; for (let k = 0; k <= 26; k++) { const t = k / 26, u = 1 - t, qx = u * u * x + 2 * u * t * (x + Math.cos(a) * l * .55) + t * t * X, qy = u * u * -172 + 2 * u * t * (-172 + Math.sin(a) * l * .95) + t * t * Y; c.strokeStyle = col(G1, G2, r(), .7 + .4 * r()); c.lineWidth = 2; c.beginPath(); c.moveTo(qx, qy); c.lineTo(qx + (r() - .5) * 8, qy + 9 + 9 * (1 - t)); c.stroke(); } } });
    cell(3, () => { for (let i = 0; i < 26; i++) stem(0, 0, (r() - .5) * 170, -40 - 120 * r(), 2.4, .8); for (let k = 0; k < 1500; k++) { const a = -Math.PI * r(), q = Math.sqrt(r()), x = Math.cos(a) * q * 108, y = Math.sin(a) * q * 178 * (.72 + .28 * Math.sin(x * .09 + 1)), l = .5 + .5 * clamp(-y / 170, 0, 1) + .18 * (r() - .5); c.fillStyle = col(G1, G2, r(), l); c.beginPath(); c.ellipse(x, y - 4, 3.4 + 2.4 * r(), 2 + 1.4 * r(), r() * 3, 0, 7); c.fill(); } });
    for (const [i, a, b] of [[4, [62, 88, 38], [128, 150, 70]], [5, Y1, Y2]]) cell(i, () => { for (let k = 0; k < 74; k++) { const x = (r() - .5) * 200, h = (90 + 150 * r()) * (1 - Math.abs(x) / 190); blade(x, 2 + 2.2 * r(), h, (r() - .5) * 74 + x * .25, col(a, b, r(), .6 + .5 * r())); } });
    cell(6, () => { const br = (x, y, a, l, w) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; c.strokeStyle = col([98, 84, 64], [142, 126, 100], r(), 1); c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke(); if (l > 13) for (let i = 0; i < 3; i++) br(X, Y, a + (r() - .5) * 1.3, l * .7, w * .7); else { c.fillStyle = col([96, 100, 62], [150, 148, 98], r(), 1); c.beginPath(); c.arc(X, Y, 2.8, 0, 7); c.fill(); } }; for (let i = 0; i < 9; i++) br((r() - .5) * 20, 0, -Math.PI * (.1 + .8 * i / 8), 56, 3.4); });
    cell(7, () => { const q = c.createRadialGradient(0, -Z / 2, 0, 0, -Z / 2, Z / 2); q.addColorStop(0, 'rgba(0,0,0,.62)'); q.addColorStop(.6, 'rgba(0,0,0,.36)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(-Z / 2, -Z, Z, Z); });
    const t = new THREE.CanvasTexture(cv2); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.premultiplyAlpha = false; return t;
  }
  function grass() { // a tiling carpet of blades in the same form as the other ground textures: red and green slope, blue height
    if (grassT) return grassT; const Z = 256, cv2 = document.createElement('canvas'); cv2.width = cv2.height = Z; const c = cv2.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#4a4a4a'; c.fillRect(0, 0, Z, Z); for (let i = 0; i < 4200; i++) { const x = Math.random() * Z, y = Math.random() * Z, a = Math.random() * 6.283, l = 5 + 8 * Math.random(), v = 60 + Math.round(120 * Math.random() * (i / 4200 * .6 + .4)); c.strokeStyle = `rgb(${v},${v},${v})`; c.lineWidth = 1 + Math.random(); for (const [ox, oy] of [[0, 0], [x < 14 ? Z : x > Z - 14 ? -Z : 0, y < 14 ? Z : y > Z - 14 ? -Z : 0]]) { c.beginPath(); c.moveTo(x + ox, y + oy); c.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); c.stroke(); } }
    const s = c.getImageData(0, 0, Z, Z).data, o = new Uint8Array(Z * Z * 4), v = (x, y) => s[(((y + Z) % Z) * Z + (x + Z) % Z) * 4]; for (let y = 0; y < Z; y++) for (let x = 0; x < Z; x++) { const i = (y * Z + x) * 4; o[i] = clamp(128 + (v(x + 1, y) - v(x - 1, y)) * .5, 0, 255); o[i + 1] = clamp(128 - (v(x, y + 1) - v(x, y - 1)) * .5, 0, 255); o[i + 2] = clamp(128 + (v(x, y) - 104) * .8, 0, 255); o[i + 3] = 255; }
    grassT = new THREE.DataTexture(o, Z, Z); grassT.wrapS = grassT.wrapT = THREE.RepeatWrapping; grassT.magFilter = THREE.LinearFilter; grassT.minFilter = THREE.LinearMipmapLinearFilter; grassT.generateMipmaps = true; grassT.anisotropy = 8; grassT.needsUpdate = true; return grassT;
  }
  async function region(b, d) { // what the map says about this place
    const im = b.big?.image; if (busy || !im?.width) return; busy = true; try { const x = Math.floor((Math.atan2(d[1], d[0]) / 6.283185 + .5) * im.width), y = Math.floor((.5 - Math.asin(clamp(d[2], -1, 1)) / Math.PI) * im.height), Z = 9, bm = await createImageBitmap(im, clamp(x - 4, 0, im.width - Z), clamp(y - 4, 0, im.height - Z), Z, Z), c = Object.assign(document.createElement('canvas'), { width: Z, height: Z }).getContext('2d'); c.drawImage(bm, 0, 0); bm.close?.(); const p = c.getImageData(0, 0, Z, Z).data; let r = 0, g1 = 0, b1 = 0, w = 0; for (let i = 0; i < Z * Z; i++) { const q = [p[i * 4] / 255, p[i * 4 + 1] / 255, p[i * 4 + 2] / 255], dx = i % Z - 4, dy = Math.floor(i / Z) - 4; if (q[2] > q[0] * 1.12) continue; const k = 1 / (1 + dx * dx + dy * dy); r += q[0] ** 2 * k; g1 += q[1] ** 2 * k; b1 += q[2] ** 2 * k; w += k; }
      const C = w ? [r / w, g1 / w, b1 / w] : [.10, .10, .055], lum = .3 * C[0] + .6 * C[1] + .1 * C[2], green0 = Math.max(clamp((C[1] / C[0] - .72) / .30, 0, 1), clamp((.16 - lum) / .09, 0, 1) * .75) * (1 - clamp((lum - .4) / .2, 0, 1)), lat = Math.abs(Math.asin(d[2])) / D, line = 5400 * Math.cos(Math.min(lat * 1.22, 90) * D), h = b.height(d[0], d[1], d[2], 500), green = green0 * (1 - clamp((h - line + 1500) / 800, 0, 1)), snow = lum > .5 && (C[0] - C[2]) / C[0] < .25 || h > line + 100, km = b.R / 1000, dune = SHAPES.Earth.dunes.some(q => Math.acos(clamp(dot(d, [Math.cos(q[0] * D) * Math.cos(q[1] * D), Math.cos(q[0] * D) * Math.sin(q[1] * D), Math.sin(q[0] * D)]), -1, 1)) * km < q[2] * 1.05), dark = clamp((.13 - lum) / .08, 0, 1);
      const o = L.bio = { C, lum, green, snow, dune, line, dry: clamp(1.15 - green * 1.1 + (lat < 23 ? -.1 : 0), .04, 1), grass: snow || dune ? 0 : clamp(green * 1.35 + (1 - green) * clamp((.26 - lum) / .2, 0, 1) * .4, 0, 1), tree: snow || dune ? 0 : clamp(green * dark * 1.05 + green * .06, 0, .85), bush: snow ? 0 : dune ? .02 : clamp(.10 + .25 * (1 - Math.abs(green - .4) * 1.6), .06, .35), con: clamp((lat - 34) / 22 + h / Math.max(line, 500) * .9 - .15, 0, 1), palm: lat < 26 ? clamp(.4 - h / 1500, .04, .4) : 0 };
      o.con = Math.min(o.con, lat < 23 && h < 1800 ? 0 : 1); if (!b.u) return; b.u.uLand.value.set(...C); b.u.uMat.value.x = dune ? 1 : snow ? 0 : clamp(.45 - green * .35, .10, .45); b.u.mA.value = snow || dune ? tex('m_sand') : green > .3 ? grass() : tex('m_regolith'); at = d; wipe(); } catch (e) { at = d; } finally { busy = false; } }
  function build(b) { const C = cfg(), n = C.map(q => (2 * q.r + 1) ** 2); g = new THREE.InstancedBufferGeometry(); const p = [], u = [], ix = []; for (let i = 0; i < 3; i++) { const a = i * 1.0472, X = Math.cos(a) * .5, Z = Math.sin(a) * .5, o = p.length / 3; p.push(-X, 0, -Z, X, 0, Z, X, 1, Z, -X, 1, -Z); u.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } { const o = p.length / 3; p.push(-.5, 0, -.5, .5, 0, -.5, .5, 0, .5, -.5, 0, .5); u.push(0, -2, 1, -2, 1, -1, 0, -1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); const tot = Math.ceil(n[0] * .82) * C[0].n + Math.ceil(n[1] * .82) * C[1].n; g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(tot * 4), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(tot * 4), 4)); g.instanceCount = tot; free = [[], []]; let s = 0; C.forEach((q, k) => { for (let i = 0; i < Math.ceil(n[k] * .82); i++) { free[k].push(s); s += q.n; } });
    m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SH.plantVS, fragmentShader: SH.plantFS, side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...b.u, atl: { value: atlas() }, uE: { value: new V3() }, uN: { value: new V3() }, upB: { value: new V3() }, uDens: { value: 1 }, uFar: { value: C[0].sz * C[0].r * .97 } } })); m.frustumCulled = false; m.renderOrder = -1; m.visible = false; bd = b; }
  const up = (s, n) => { for (const k of ['iA', 'iB']) { const a = g.attributes[k]; a.addUpdateRange(s * 4, n * 4); a.needsUpdate = true; } };
  function wipe() { if (g) { for (const [, c] of cells) free[c.k].push(c.s); g.attributes.iA.array.fill(0); for (const k of ['iA', 'iB']) { g.attributes[k].clearUpdateRanges(); g.attributes[k].addUpdateRange(0, g.attributes[k].array.length); g.attributes[k].needsUpdate = true; } } cells.clear(); need = []; key = ''; A = null; }
  return {
    clear() { wipe(); if (m) { m.visible = false; m.removeFromParent(); } }, info: () => ({ cells: cells.size, need: need.length, plants: g ? g.attributes.iA.array.filter((v, i) => i % 4 === 3 && v > 0).length : 0 }),
    step(dt) { const b = S.att; if (!b || !b.real || b.n !== 'Earth' || !b.height || !b.u) { if (m?.visible) this.clear(); return; } const d = nrm(S.pB), a = len(S.pB) - b.R - b.ground(d); if (a < 9000 && (!at || len(sub(at, d)) * b.R > 4000)) region(b, d);
      if (a > 60 || L.on && L.v > 60 || !L.bio || S.auto) { if (m?.visible) this.clear(); return; } if (!m) build(b); if (bd !== b) return; m.visible = true; if (m.parent !== b.group) b.group.add(m); const U = m.material.uniforms, [e, n] = frameOf(d); U.uE.value.set(...e); U.uN.value.set(...n); U.upB.value.set(...d); U.uDens.value = clamp(((S.gov ?? 1) - .4) * 1.7, .2, 1);
      if (!A || len(sub(d, Ad)) * b.R > 1500) { wipe(); Ad = d; A = mul(d, b.R + b.ground(d)); m.position.set(...A); } const lat = Math.asin(d[2]), lon = Math.atan2(d[1], d[0]), la0 = Math.round(clamp(lat, -1.4, 1.4) * b.R / 5e4) * 5e4 / b.R, C = cfg(), k0 = Math.floor(lat * b.R / 4) + ',' + Math.floor(lon * b.R * Math.cos(la0) / 4);
      if (k0 !== key) { key = k0; live.clear(); need = []; C.forEach((q, k) => { const ci = Math.floor(lat * b.R / q.sz), cj = Math.floor(lon * b.R * Math.cos(la0) / q.sz); for (let i = -q.r; i <= q.r; i++) for (let j = -q.r; j <= q.r; j++) { const r = i * i + j * j; if (r > q.r * q.r) continue; const id = q.sz + '|' + (ci + i) + '|' + (cj + j) + '|' + la0; live.add(id); if (!cells.has(id)) need.push([r * (k ? 1 : 8), id, k, ci + i, cj + j]); } }); need.sort((x, y) => y[0] - x[0]); for (const [id, c] of cells) if (!live.has(id)) { g.attributes.iA.array.fill(0, c.s * 4, (c.s + C[c.k].n) * 4); up(c.s, C[c.k].n); free[c.k].push(c.s); cells.delete(id); } }
      for (let i = 0; i < 3 && need.length && pool.free; i++) { const [, id, k, ci, cj] = need.pop(), q = C[k], s = free[k].pop(); if (s === undefined) break; const c = { s, k }; cells.set(id, c); const o = L.bio, A0 = A; pool.run({ t: 'plants', id: b.id, key: id, sz: q.sz, i: ci, j: cj, la0, n: q.n, A: A0, o: { grass: o.grass, tree: o.tree, bush: o.bush, dry: o.dry, con: o.con, palm: o.palm, line: o.line } }, 'plants', r => { if (!r.out || cells.get(id) !== c || A !== A0) return; const x = g.attributes.iA.array, y = g.attributes.iB.array; for (let j = 0; j < q.n; j++) for (let t = 0; t < 4; t++) { x[(s + j) * 4 + t] = r.out[j * 8 + t]; y[(s + j) * 4 + t] = r.out[j * 8 + 4 + t]; } up(s, q.n); }); }
    },
  };
})();
export { dress };

// ---------- wiring
const ICONS = { waves: (c, r) => { for (const y of [-.3, .3]) { c.moveTo(-r * .9, y * r); c.quadraticCurveTo(-r * .6, (y - .45) * r, -r * .3, y * r); c.quadraticCurveTo(0, (y + .45) * r, r * .3, y * r); c.quadraticCurveTo(r * .6, (y - .45) * r, r * .9, y * r); } }, peak: (c, r) => { c.moveTo(-r * .95, r * .7); c.lineTo(-r * .2, -r * .75); c.lineTo(r * .3, r * .15); c.lineTo(r * .5, -r * .15); c.lineTo(r * .95, r * .7); c.closePath(); }, slope: (c, r) => { c.moveTo(r * .85, r * .65); c.lineTo(-r * .85, r * .65); c.lineTo(r * .75, -r * .6); c.moveTo(r * .05, r * .65); c.arc(-r * .85, r * .65, r * .9, 0, -.66, true); }, moon: (c, r) => { c.arc(0, 0, r * .75, .6, 5.0); c.quadraticCurveTo(-r * .35, r * .1, r * .62, r * .42); }, low: (c, r) => { c.moveTo(-r * .9, r * .75); c.lineTo(-r * .35, r * .2); c.lineTo(r * .1, r * .6); c.lineTo(r * .5, r * .3); c.lineTo(r * .9, r * .75); c.moveTo(-r * .85, -r * .3); c.lineTo(r * .8, -r * .3); c.moveTo(r * .35, -r * .72); c.lineTo(r * .8, -r * .3); c.lineTo(r * .35, r * .06); } };
export function init() {
  for (const m of P.marks) { const n = { 'Mount Everest region': 'Mount Everest', 'Grand Canyon region': 'Grand Canyon' }[m.n]; if (n && m.t === 'site') { m.n = n; m.k = 'p' + n; } }   // bookmarks from before these two were renamed
  mkRing(); const old = Panel.prototype.icon; Panel.prototype.icon = function (n, x, y, s, col = '#bdf7e6') { const f = ICONS[n]; if (!f) return old.call(this, n, x, y, s, col); const c = this.x; c.save(); c.translate(x, y); c.strokeStyle = col; c.lineWidth = Math.max(2, s * .085); c.lineCap = c.lineJoin = 'round'; c.beginPath(); f(c, s / 2); c.stroke(); c.restore(); };
  extra.set('low', () => { const b = S.att; if (!b || !b.landable || S.auto || S.ch || len(S.pB) > b.R * 6) return null; return { k: 'low', icon: 'low', label: L.on ? 'Climb out' : 'Fly low', on: L.on, value: L.on ? spl(fmtD(Math.round(L.alt))) : null, f: () => { sound.blip(); L.on ? low(false) : low(true); } }; });
  cv.addEventListener('pointermove', e => { touch = e.pointerType !== 'mouse'; ptr = { clientX: e.clientX, clientY: e.clientY }; }); cv.addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; ptr = { clientX: e.clientX, clientY: e.clientY }; }, true); cv.addEventListener('pointerleave', () => { ptr = null; });
  addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey || menu.mesh.visible) return; if (e.code === 'KeyJ' && $('intro').hidden && !gnd()) low(); });
}
let was = false;
export function input(dt, xr) {
  if (xr) { const o = ctr.find(q => q.gp && q.hand === 'right'), p = !!o?.gp.buttons[3]?.pressed; if (p && !was && !gnd()) low(); was = p; }
  if (L.on) flyLow(dt, xr);
}
const TV = new V3(), TU = new V3(), TL = new V3();
function hush(b) { // name tags never show through the ground, or behind the plate that names your landing spot
  if (!b || S.mode !== 'fly' || !tags) return; const l = len(S.pB), low = l < b.R * 1.1, spot = tag.visible; if (!low && !spot) return; const u = rot(b.quat, mul(S.pB, 1 / l)), edge = -Math.sqrt(Math.max(0, 1 - Math.min(1, b.R / l) ** 2)) - .005; TU.set(u[0], u[1], u[2]); if (spot) tag.getWorldPosition(TL).normalize();
  for (const t of tags) if (t.m?.visible || t.r?.visible) { TV.copy(t.r.position).normalize(); if (low && TV.dot(TU) < edge || spot && TV.dot(TL) > .955) t.m.visible = t.r.visible = false; }
}
let slow = 0;
export function step(dt, xr, time) {
  S.wt = time; if (L.on) S.v = L.v; const b = S.att; if (S.mode === 'fly' && L.raft) leave();
  if (L.raft && b === L.raft.b) { const q = L.raft, p = mul(q.c, b.R); q.y = DECK + clamp(wave(p, time) * .3, -.2, .2); const r = b.R + b.sea + q.y; raftM.position.set(...mul(q.c, r)); shipX.position.set(...mul(q.s, r)); }
  showSpot(dt, xr); hush(b); dress.step(dt); slow += dt; if (slow > 1) { slow = 0; Body.tidy(b); }
}
