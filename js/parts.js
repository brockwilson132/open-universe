// What a workshop bay is. The ship, the rover, the suit, the hand tools and the scout drone each describe one; the workshop shows them, lets you fit parts by hand, and saves the result.
// A bay: { k: 'ship' | 'rover' | 'suit' | 'tool' | 'drone', name, icon, model() -> THREE.Object3D at real size in meters (x right, y up, -z forward), slots: [Slot], parts: [Part], colors: [...], changed(fit) }
//   Slot: { k, name, icon, pos: [x, y, z], dir: [x, y, z] outward, size: meters }          where a part goes
//   Part: { k, slot, name, icon, need: { Fe: 12 }, rp: 80, level: 1, stats: { speed: .3 }, track: 'drive', make() -> THREE.Object3D with its mounting point at the origin and +y pointing out }
// A part with track and level is the physical form of that upgrade level: fitting it sets P.up[track], so all existing rules in play.js keep working. Parts without a track are extras and only add stats.
// What is fitted is saved in P.fit = { ship: { slotKey: partKey, _color, _glow, _name }, rover: { ... } }, what is owned in P.own = { ship: [partKey], rover: [partKey] }.
// A bay may also have: zones: [{ k, name }] that can be painted (meshes carry userData.zone; 'glow' and 'light' are lamps), marks: { name: [z, y, w, h], decal: [z, y, w, h] } where the name and the decal sit on the sides, box: [[min], [max]] that patterns stretch over.
// A slot may have mirror: true, then its part is fitted on both sides of x = 0. A part may have start: true (everyone owns it and an empty slot falls back to it) and show: { speed: .2 }, shown on its bars without being added to stats.
import * as THREE from 'three';
import { P, persist, career } from './main.js';
import { has, gain, TRACKS, RP } from './play.js';
import { bake } from './paint.js';
export { paint, bake, recolor, free } from './paint.js';
export const fit = k => (P.fit ??= {})[k] ??= {}, owned = k => (P.own ??= {})[k] ??= [];
const top = t => (P.top ??= {})[t] ??= P.up[t] || 1;   // the highest level of a track you ever paid for
export const isStart = p => p.start ?? (!p.track && !p.rp && !Object.keys(p.need || {}).length);   // free parts come with the craft
export const isOwned = (k, p) => !career() || isStart(p) || (p.track ? (p.level || 1) <= top(p.track) : owned(k).includes(p.k));
export const price = p => p.track && p.level > 1 ? { rp: RP[p.level - 2], need: TRACKS.find(t => t.k === p.track)?.need[p.level - 2] || p.need || {} } : { rp: p.rp || 0, need: p.need || {} };   // a level costs the same here and in the Upgrades menu
export const nextUp = p => !p.track || p.level <= top(p.track) + 1;   // levels are built in order
export const lacks = p => p.from && career() && !owned('rover').includes(p.from) ? p.from : null;   // builds: a few parts need something you found
export const mods = [];   // builds: each (bay, fit, stats) may change what the fitted parts add up to
export const canBuild = (k, p) => { if (isOwned(k, p)) return true; if (lacks(p)) return false; const c = price(p); return nextUp(p) && P.rp >= c.rp && has(P, c.need); };   // in Explore everything is free
export function build(k, p) { if (isOwned(k, p)) return true; if (!canBuild(k, p)) return false; const c = price(p); P.rp -= c.rp; for (const [e, n] of Object.entries(c.need)) { P.mat[e] = +((P.mat[e] || 0) - n).toFixed(2); if (P.mat[e] <= .004) delete P.mat[e]; } if (p.track) P.top[p.track] = Math.max(top(p.track), p.level); if (!owned(k).includes(p.k)) owned(k).push(p.k); persist(); return true; }
export function mount(bay, slot, partKey) { const f = fit(bay.k), old = bay.parts.find(x => x.k === f[slot]); if (partKey) f[slot] = partKey; else delete f[slot]; const q = bay.parts.find(x => x.k === partKey); if (q?.track) { top(q.track); P.up[q.track] = Math.max(1, q.level || 1); } else if (old?.track) { top(old.track); P.up[old.track] = 1; } persist(); bay.changed?.(f); }
export const BAYS = new Map(); export const register = b => { BAYS.set(b.k, b); return b; };
export const stat = (k, n) => BAYS.has(k) ? stats(BAYS.get(k))[n] || 0 : 0;   // stat('ship', 'speed') from anywhere in the game
export function stats(bay, f = fit(bay.k)) { const o = {}; for (const p of bay.parts) if (f[p.slot] === p.k) for (const [a, v] of Object.entries(p.stats || {})) o[a] = (o[a] || 0) + v; for (const m of mods) m(bay, f, o); return o; }   // everything the fitted parts add up to
// ---------- keeping the workshop, the Upgrades menu and the two game modes in step
const copy = o => JSON.parse(JSON.stringify(o));
export function sync() { // returns the bays that changed. Levels bought in the menu appear as parts, and nothing already bought is ever lost
  const ch = new Set(); P.fit ??= {}; P.own ??= {}; P.top ??= {}; for (const t of TRACKS) P.top[t.k] ??= P.up[t.k] || 1;
  if (P.kitMode !== P.mode) { if (P.kitMode) { const K = P.kits ??= {}; K[P.kitMode] = { fit: copy(P.fit), up: copy(P.up), top: copy(P.top) }; const n = K[P.mode]; for (const t of TRACKS) P.up[t.k] = career() ? !n ? Math.min(P.up[t.k], P.top[t.k]) : P.top[t.k] > n.top[t.k] ? P.top[t.k] : Math.min(n.up[t.k], P.top[t.k]) : n ? Math.max(n.up[t.k], 1) : P.up[t.k];
      const looks = copy(P.fit); if (n) for (const b of BAYS.keys()) { const o = {}; for (const [k, v] of Object.entries(looks[b] || {})) if (k[0] === '_') o[k] = v; for (const [k, v] of Object.entries(n.fit[b] || {})) if (k[0] !== '_') o[k] = v; const f = fit(b); for (const k in f) delete f[k]; Object.assign(f, o); } for (const b of BAYS.keys()) ch.add(b); } P.kitMode = P.mode; }
  for (const b of BAYS.values()) { if (!b.parts.length) continue; const f = fit(b.k); for (const s of b.slots) { const L = b.parts.filter(p => p.slot === s.k), tr = L.filter(p => p.track), t = tr[0]?.track; let now = L.find(p => p.k === f[s.k]); if (now && !isOwned(b.k, now)) { delete f[s.k]; now = null; ch.add(b.k); }
    if (t) { P.top[t] = Math.max(P.top[t] ?? 1, career() ? P.up[t] : 1); if (!now || now.track) { const w = tr.find(p => (p.level || 1) === P.up[t]) || tr.filter(p => p.level <= P.up[t]).pop(); if (w && w !== now) { f[s.k] = w.k; ch.add(b.k); } } } else if (!now) { const d = L.find(isStart); if (d && !(f._off || []).includes(s.k)) { f[s.k] = d.k; ch.add(b.k); } } } }
  if (ch.size) { persist(); for (const k of ch) BAYS.get(k)?.changed?.(fit(k)); } return ch;
}
// ---------- putting a craft together
const Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
export const slotMatrix = (s, out = new THREE.Matrix4()) => out.compose(new THREE.Vector3(...s.pos), Q.setFromUnitVectors(Y, D.set(...s.dir).normalize()), ONE);   // from the frame of a part to the frame of its craft
export function seat(slot, obj) { // a part in place: a group in the frame of the craft, with its twin on the other side if the slot is mirrored
  const g = new THREE.Group(), a = new THREE.Group(); a.applyMatrix4(slotMatrix(slot, M)); a.add(obj); g.add(a); if (slot.mirror) { const m = new THREE.Group(); m.scale.x = -1; const b = a.clone(); m.add(b); g.add(m); } return g;
}
export function assemble(bay, f = fit(bay.k)) { // the whole craft with every fitted part, not merged: { root, base, slots: Map }
  const root = new THREE.Group(), base = bay.model?.() || null, slots = new Map(); if (base) root.add(base); if (bay.whole) return { root, base, slots }; for (const s of bay.slots) { const p = bay.parts.find(x => x.k === f[s.k] && x.slot === s.k), o = p?.inside ? null : p?.make?.(); if (!o) continue; const g = seat(s, o); slots.set(s.k, g); root.add(g); } return { root, base, slots };
}
const count = o => { let n = 0; o?.traverse(m => { if (m.isMesh) { n += m.geometry.attributes.position.count * 31 + m.geometry.attributes.position.array.slice(0, 900).reduce((a, b) => a + b, 0); m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); } }); return n; };
export function isWhole(bay) { // does model() already contain the fitted parts? Found out once by changing one
  if (bay.whole === undefined) { const s = bay.slots.find(q => bay.parts.filter(p => p.slot === q.k && !p.track).length > 1), f = fit(bay.k); if (!s) return bay.whole = false; const was = f[s.k], L = bay.parts.filter(p => p.slot === s.k && !p.track), n = [0, 1].map(i => { f[s.k] = L[i].k; return count(bay.model()); }); if (was === undefined) delete f[s.k]; else f[s.k] = was; bay.whole = Math.abs(n[0] - n[1]) > 1e-3; } return bay.whole; }
export function finished(bay, f = fit(bay.k)) { const { root } = assemble(bay, f), out = bake(root, bay.k, f); root.traverse(m => { if (m.isMesh && !m.material.map) m.geometry.dispose(); }); return out; }   // the same craft, painted and merged into a few meshes
