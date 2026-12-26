// Rules: research points, upgrades, mining, crafting and suit survival. No drawing here.
export const AU = 149597870700, LY = 9.4607304725808e15;
const AW = { H: 1, He: 4, Li: 7, C: 12, N: 14, O: 16, F: 19, Ne: 20, Na: 23, Mg: 24, Al: 27, Si: 28, P: 31, S: 32, Cl: 35.5, Ar: 40, K: 39, Ca: 40, Ti: 48, Fe: 56, Ni: 59, Cu: 64 };
// Six tracks, five levels. need[n] is what level n+2 costs in kilograms.
export const TRACKS = [
  { k: 'drive', i: 'ship', n: 'Star drive', v: { career: ['6 AU', '200 AU', '100 ly', 'Milky Way', 'Everywhere'], explore: ['1×', '1.3×', '1.7×', '2.2×', '3×'] }, need: [{ Fe: 12, Al: 6 }, { Ti: 3, Mg: 20 }, { S: 15, Ni: 6 }, { C: 20, Pt: 3 }] },
  { k: 'scan', i: 'scan', n: 'Scanner', v: ['Same system', '10 ly', '100 ly', '5,000 ly', 'Anywhere'], need: [{ Si: 12 }, { Si: 20, Cu: 4 }, { Al: 25, Au: 2 }, { Ti: 8, Nd: 3 }] },
  { k: 'drill', i: 'drill', n: 'Drill', v: ['1×', '1.6×', '2.5×', '4×', '6×'], need: [{ Fe: 15 }, { Fe: 30, C: 5 }, { Ti: 6, Co: 3 }, { Ni: 10, W: 2 }] },
  { k: 'rover', i: 'rover', n: 'Rover motor', v: ['29 mph', '38 mph', '47 mph', '58 mph', '72 mph'], need: [{ Al: 12, Fe: 8 }, { Al: 20, Cu: 4 }, { Mg: 30, Li: 3 }, { Ti: 8, Nd: 2 }] },
  { k: 'suit', i: 'suit', n: 'Suit', v: ['12 min', '20 min', '35 min', '60 min', '2 h'], need: [{ C: 4, Al: 6 }, { Si: 15, Ti: 2 }, { Mg: 25, Li: 3 }, { Ti: 8, Au: 2 }] },
  { k: 'tank', i: 'fuel', n: 'Fuel tank', v: ['100', '160', '250', '400', '700'], need: [{ Al: 10 }, { Al: 20, Mg: 10 }, { Ti: 5, Ni: 4 }, { Ti: 12, C: 15 }] },
];
export const RP = [80, 250, 700, 1800];
export const RANGE = [6 * AU, 200 * AU, 100 * LY, 120000 * LY, Infinity], SPEED = [1, 1.3, 1.7, 2.2, 3], SCAN = [0, 10 * LY, 100 * LY, 5000 * LY, Infinity], DRILL = [1, 1.6, 2.5, 4, 6], ROVER = [13, 17, 21, 26, 32], AIR = [12, 20, 35, 60, 120], TANK = [100, 160, 250, 400, 700];
// Extras fitted to the ship change the numbers above by a share: { speed, range, fuel, scan }
const BASE = { RANGE: RANGE.slice(), SPEED: SPEED.slice(), SCAN: SCAN.slice(), TANK: TANK.slice() };
export function tune(s = {}) { const k = v => Math.max(.4, 1 + (v || 0)); for (let i = 0; i < 5; i++) { RANGE[i] = BASE.RANGE[i] * k(s.range); SPEED[i] = BASE.SPEED[i] * k(s.speed); SCAN[i] = BASE.SCAN[i] * k(s.scan); TANK[i] = Math.round(BASE.TANK[i] * k(s.fuel)); } TRACKS[5].v = TANK.map(String); }
export const CRAFT = [
  { k: 'fuel', i: 'fuel', n: 'Fuel', get: '+30', need: { H: 2 } }, { k: 'air', i: 'air', n: 'Air tank', need: { O: 12 } }, { k: 'cell', i: 'bolt', n: 'Battery', need: { Si: 8, Fe: 4 } }, { k: 'beacon', i: 'lamp', n: 'Beacon', need: { Al: 4, Si: 3 } },
];
// Trace metals: only found in the glowing samples. Placement is imagined.
const TRACE = [['Ni', 20], ['Cu', 16], ['Li', 14], ['Co', 11], ['Zn', 9], ['Cr', 8], ['Mn', 8], ['Nd', 5], ['W', 5], ['Ag', 4], ['Au', 4], ['Pt', 4], ['U', 2]];
export const start = () => ({ rp: 0, mode: 'explore', up: { drive: 1, scan: 1, drill: 1, rover: 1, suit: 1, tank: 1 }, mat: {}, items: { air: 0, cell: 0, beacon: 0 }, fuel: 100, marks: [], best: {}, beacons: [], dug: {} });
export const LOAD = { k: 1 };   // builds: how much more or less than one load you can carry
export const lv = (p, k) => p.up[k] - 1;
export const cost = (p, t) => p.up[t.k] >= 5 ? null : p.mode !== 'career' || p.up[t.k] < (p.top?.[t.k] || 1) ? { rp: 0, need: {} } : { rp: RP[p.up[t.k] - 1], need: t.need[p.up[t.k] - 1] };   // free in Explore, and for a level you already own
export const has = (p, need) => Object.entries(need).every(([e, n]) => (p.mat[e] || 0) >= n);
const pay = (p, need) => { for (const [e, n] of Object.entries(need)) { p.mat[e] = +(p.mat[e] - n).toFixed(2); if (p.mat[e] <= .004) delete p.mat[e]; } };
export function upgrade(p, t) { const c = cost(p, t); if (!c || p.rp < c.rp || !has(p, c.need)) return false; p.rp -= c.rp; pay(p, c.need); p.top = p.top || {}; p.top[t.k] ??= p.up[t.k]; p.up[t.k]++; if (p.mode === 'career') p.top[t.k] = Math.max(p.top[t.k], p.up[t.k]); return true; }
export function craft(p, c) { if (!has(p, c.need) || c.k === 'fuel' && p.fuel >= TANK[lv(p, 'tank')]) return false; pay(p, c.need); if (c.k === 'fuel') p.fuel = Math.min(TANK[lv(p, 'tank')], p.fuel + 30); else p.items[c.k]++; return true; }
export const fuelFor = d => Math.round(Math.max(1, 2 + 3 * Math.log10(Math.max(1, d / 1e6))));
// What a load of ground contains, element by element. list: [formula, percent or null]
export function split(list, kg) {
  const w = list.map(([, v], i) => v ?? (i === 0 ? 60 : 40 / Math.max(1, list.length - 1))), sum = w.reduce((a, b) => a + b, 0) || 1, out = {};
  list.forEach(([f], i) => { const parts = [...f.matchAll(/([A-Z][a-z]?)(\d*)/g)].map(m => [m[1], (+m[2] || 1) * (AW[m[1]] || 50)]), tot = parts.reduce((a, b) => a + b[1], 0); for (const [e, m] of parts) out[e] = (out[e] || 0) + kg * w[i] / sum * m / tot; });
  return out;
}
export function gain(p, o) { for (const [e, n] of Object.entries(o)) if (n >= .01) p.mat[e] = +((p.mat[e] || 0) + n).toFixed(2); }
export function trace(r) { let x = r * TRACE.reduce((a, b) => a + b[1], 0); for (const [e, w] of TRACE) { x -= w; if (x <= 0) return e; } return 'Ni'; }

// ---------- suit
const RAD = { Io: 36000, Europa: 5400, Ganymede: 80, Callisto: .1, Moon: 1.4, Mars: .67, Mercury: 3, Earth: .007, Titan: .05, Enceladus: 1, Venus: .02 }; // millisieverts a day, rounded
export function conditions(b, sun, near) { // sun = height of the sun, -1..1
  const airy = b.atm && !b.atm.thin; let T = b.T; if (!airy) T = sun > 0 ? Math.max(b.T * .45, b.T * 1.35 * Math.max(.05, sun) ** .25 * 1.05) : b.T * .42; else if (b.n !== 'Venus' && b.n !== 'Titan') T += sun > 0 ? 25 * sun : -25;
  return { T, P: airy ? b.atm.p ?? .3 : 0, rad: (b.sys?.sol ? RAD[b.n] ?? 1.5 : airy ? .3 : 2), breathe: b.n === 'Earth' };
}
export class Suit {
  constructor() { this.fill(); }
  fill() { this.air = 1; this.pow = 1; this.dose = 0; this.hp = 1; this.warn = ''; }
  step(dt, p, c, load) { // load: 0 rover, 1 walking, 2 running
    const L = lv(p, 'suit'), tol = 1 + L * .55, ev = []; if (c.breathe) { this.air = Math.min(1, this.air + dt / 20); this.hp = Math.min(1, this.hp + dt / 30); }
    else this.air = Math.max(0, this.air - dt / (AIR[L] * 60) * (load === 0 ? .35 : load === 2 ? 1.7 : 1));
    const off = Math.max(0, Math.abs(c.T - 294) - 25) / 100; this.pow = Math.max(0, this.pow - dt / (AIR[L] * 60) * (.35 + off ** 1.3 / tol * .75) * (load === 0 ? .4 : 1)); this.off = off / tol;
    this.dose += c.rad * dt / 86400 * 60 / tol; // sped up 60 times so it matters within a visit
    if (this.air < .12 && p.items.air > 0) { p.items.air--; this.air = Math.min(1, this.air + .7); ev.push('air'); } if (this.pow < .12 && p.items.cell > 0) { p.items.cell--; this.pow = Math.min(1, this.pow + .7); ev.push('cell'); }
    const hurt = (this.air <= 0 ? 1 / 25 : 0) + (this.pow <= 0 ? Math.min(1 / 12, off / 60 + 1 / 120) : 0) + (this.dose > 1000 ? 1 / 60 : 0) + (c.T > 600 ? 1 / 240 / tol : 0) + (c.P > 50 ? 1 / 240 / tol : 0); this.hp = Math.max(0, this.hp - hurt * dt);
    const w = this.air < .2 ? 'air' : this.pow < .2 ? 'bolt' : this.dose > 700 ? 'rad' : ''; if (w && w !== this.warn) ev.push('low-' + w); this.warn = w; if (this.hp <= 0) ev.push('dead'); return ev;
  }
}
