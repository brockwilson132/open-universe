// What a workshop bay is. The ship, the rover, the suit, the hand tools and the scout drone each describe one; the workshop shows them, lets you fit parts by hand, and saves the result.
// A bay: { k: 'ship' | 'rover' | 'suit' | 'tool' | 'drone', name, icon, model() -> THREE.Object3D at real size in meters (x right, y up, -z forward), slots: [Slot], parts: [Part], colors: [...], changed(fit) }
//   Slot: { k, name, icon, pos: [x, y, z], dir: [x, y, z] outward, size: meters }          where a part goes
//   Part: { k, slot, name, icon, need: { Fe: 12 }, rp: 80, level: 1, stats: { speed: .3 }, track: 'drive', make() -> THREE.Object3D with its mounting point at the origin and +y pointing out }
// A part with track and level is the physical form of that upgrade level: fitting it sets P.up[track], so all existing rules in play.js keep working. Parts without a track are extras and only add stats.
// What is fitted is saved in P.fit = { ship: { slotKey: partKey, _color, _glow, _name }, rover: { ... } }, what is owned in P.own = { ship: [partKey], rover: [partKey] }.
import { P, persist, career } from './main.js';
import { has, gain } from './play.js';
export const fit = k => (P.fit ??= {})[k] ??= {}, owned = k => (P.own ??= {})[k] ??= [];
export const canBuild = (k, p) => !career() || owned(k).includes(p.k) || P.rp >= p.rp && has(P, p.need);   // in Explore everything is free
export function build(k, p) { if (owned(k).includes(p.k)) return true; if (!canBuild(k, p)) return false; if (career()) { P.rp -= p.rp; for (const [e, n] of Object.entries(p.need)) { P.mat[e] = +((P.mat[e] || 0) - n).toFixed(2); if (P.mat[e] <= .004) delete P.mat[e]; } } owned(k).push(p.k); persist(); return true; }
export function mount(bay, slot, partKey) { const f = fit(bay.k); if (partKey) f[slot] = partKey; else delete f[slot]; const q = bay.parts.find(x => x.k === partKey); if (q?.track) P.up[q.track] = Math.max(1, q.level || 1); persist(); bay.changed?.(f); }
export const BAYS = new Map(); export const register = b => { BAYS.set(b.k, b); return b; };
export const stat = (k, n) => BAYS.has(k) ? stats(BAYS.get(k))[n] || 0 : 0;   // stat('ship', 'speed') from anywhere in the game
export function stats(bay) { const f = fit(bay.k), o = {}; for (const p of bay.parts) if (f[p.slot] === p.k) for (const [a, v] of Object.entries(p.stats || {})) o[a] = (o[a] || 0) + v; return o; }   // everything the fitted parts add up to
