// Listens to the game and plays what it hears: engines, trips, steps, breath, rover, weather, tools, workshop. Nothing here changes the game.
// Everything is read through the modules' own exports. What a branch does not have yet is simply not heard.
import * as M from './main.js';
import * as FX from './sfx.js';
import * as LANDING from './landing.js';
import * as TREK from './expedition.js';
import * as GEAR from './gear.js';
import * as SHOP from './workshop.js';
import * as ROVER from './rover.js';
import { VENTS } from './plumes.js';
const { sfx, loop, haptic } = FX, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const feed = { weather: null, drone: null, room: null };   // hooks: feed.weather = W from weather.js, feed.drone = D from drone.js
let t = 0, last = 0, uiAt = -9, winAt = false; const later = [], soon = (name, s, vol = 1) => { if (later.length < 12) later.push({ name, at: t + s, vol }); };
const P = {}, LP = {}, IDLE = {}; function run(name, want, dt) { // keep a loop alive while it is wanted, and a moment longer
  const p = P[name] ??= { vol: 1 }; let l = LP[name]; if (want) { IDLE[name] = 0; p.vol = 1; if (!l) l = LP[name] = loop(name); l.set(p); } else if (l) { p.vol = 0; l.set(p); if ((IDLE[name] += dt) > 1.2) { l.stop(); LP[name] = null; } } return p; }
export const heard = () => { uiAt = t; };
export const won = () => { winAt = true; };
const PU = { weld: 0, spray: 0, reel: 0, jets: 0, rotor: 0 }, rot = { s: 0, v: 1 }; export function pulse(k, s, v) { PU[k] = t + (k === 'spray' ? .42 : k === 'weld' ? .14 : .4); if (k === 'rotor') { rot.s = s; rot.v = clamp(v / .02, 0, 1); } }
export function now(c) { const S = M.S, G = GEAR.G; c.dig = !!S.dr; c.cut = !!G?.cut; c.drive = S.mode === 'drive'; c.foot = S.mode === 'walk'; c.menu = !!M.menu?.mesh.visible; c.shop = SHOP.state?.on || SHOP.state?.want ? SHOP.state : null; }

// ---------- the ground under you
const KNOWN = { dust: 1, deep: 1, sand: 1, gravel: 1, rock: 1, ice: 1, snow: 1, mud: 1, rubble: 1, crust: 1, soil: 1, water: 1, grass: 1, metal: 1 }; let kindOff = false;
export function ground() { // one of the names above
  const S = M.S, b = S.att; if (!b) return 'dust'; if (LANDING.L?.raft && LANDING.L.raft.b === b) return 'metal'; const p = S.pB, l = Math.hypot(p[0], p[1], p[2]), z = p[2] / l, h = b.height ? b.ground([p[0] / l, p[1] / l, z]) : 0; if (b.sea !== undefined && h <= b.sea + .15) return 'water';
  if (b.n === 'Earth') { const a = Math.abs(z); return a > .93 ? 'snow' : h > 3600 ? 'rock' : a > .25 && a < .52 && ROVER.kindAt ? tell(b, p, l, h) : 'grass'; } return tell(b, p, l, h);
}
function tell(b, p, l, h) { if (ROVER.kindAt && !kindOff) try { const k = ROVER.kindAt(b, [p[0] / l, p[1] / l, p[2] / l], h, .99, M.rover.rgb || null, 0); if (KNOWN[k]) return k; } catch { kindOff = true; } const air = b.atm && !b.atm.thin; return b.kind === 'ice' ? b.n === 'Enceladus' || b.n === 'Pluto' || b.n === 'Triton' ? 'snow' : 'ice' : b.kind === 'lava' || air && b.T > 600 ? 'rock' : air ? 'sand' : 'dust'; }
const F = { air: false, vy: 0, dt0: 0, thudAt: -9 };
export function foot() { // called by walk(): a step, or a hard landing
  const S = M.S; if (S.air) { bump(Math.abs(S.vy)); return; } const run = S.boost > .3; sfx('step_' + ground(), run ? RUNO : WALKO); if (run) WORK.e = Math.min(1, WORK.e + .05); }
const RUNO = { vol: 1.35, pitch: .96 }, WALKO = { vol: 1, pitch: 1 }, WORK = { e: 0 }; function bump(v) { if (t - F.thudAt < .2) return; F.thudAt = t; sfx('thud', { vol: clamp(v / 9, .25, 1.4), pitch: clamp(1.25 - v * .025, .8, 1.25) }); sfx('step_' + ground(), RUNO); if (v > 5) haptic('thud', v / 8); }

// ---------- fast flight, driven by warp.js once it is there
const WP = { t: -9, k: 0, f: 0, r: 0 }; export function warp(k, f, r) { WP.t = t; WP.k = k; WP.f = f; WP.r = r || 0; }
const TR = { o: null, land: false, big: false, st: 0, gear: false }; function trip(o) { TR.o = o; TR.st = 0; TR.gear = false; TR.land = false; if (!o) return; const L = o.len ?? o.L ?? 0; TR.big = L > 3e8; try { const e = o.end(), s = o.ts; if (s && L < 1e10) for (const b of s.bodies) { const x = e.m[0] - b.pos[0], y = e.m[1] - b.pos[1], z = e.m[2] - b.pos[2], d = Math.hypot(x, y, z) - b.R; if (d < Math.min(2e4, b.R * .2) && b.height) { const q = M.rot(M.inv(b.quat), [x, y, z]), l = Math.hypot(q[0], q[1], q[2]); TR.land = l - b.R - Math.max(b.ground([q[0] / l, q[1] / l, q[2] / l]), b.sea ?? -1e9) < 12; } } } catch { } }

// ---------- suit: breath, fans, warnings
const BR = { t: 1, inn: true }; function breath(dt, low) { WORK.e = Math.max(0, WORK.e - dt * .06); const e = Math.max(WORK.e * .8, low); BR.t -= dt; if (BR.t > 0) return; const vol = .5 + .8 * e, pitch = 1 + .16 * e; if (BR.inn) { sfx('inhale', { vol, pitch }); BR.t = 1.25 / pitch + .12; } else { sfx('exhale', { vol, pitch }); BR.t = 1.35 / pitch + 2.1 * (1 - e) ** 1.4 + .1; } BR.inn = !BR.inn; }

// ---------- workshop
const SH = { on: false, held: null, near: 0, bay: '', seam: null, n: 0, done: false, tick: 0 }; const wt = s => s < .42 ? 'S' : s < 1.05 ? 'M' : 'L';
function shop(Z, dt) {
  if (!SH.on) { SH.on = true; SH.bay = Z.bay; SH.seam = Z.seam; FX.need(['room', 'hangar', 'hall', 'align', 'weld', 'spray'], true); } run('hall', true, dt); if (Z.bay !== SH.bay) { SH.bay = Z.bay; sfx('bay'); }
  const h = Z.held, sz = (h?.s?.size || .5) * (Z.bay === 'tool' || Z.bay === 'drone' || Z.bay === 'suit' ? .5 : 1); if (h !== SH.held) { if (h) sfx(sz > .8 ? 'pickupHeavy' : 'pickup'); SH.held = h; SH.tick = 0; } const p = run('align', !!h && h.a > .02, dt); if (h) { p.near = h.a; p.size = Math.min(1, sz); if (h.a > .5 && (SH.tick -= dt) <= 0) { SH.tick = .30 - .2 * h.a; haptic('align', h.a); } }
  const q = Z.seam; if (q !== SH.seam) { SH.seam = q; SH.done = false; if (q) { const s = (q.s.size || .5) * (Z.bay === 'tool' || Z.bay === 'drone' || Z.bay === 'suit' ? .5 : 1); sfx('lock' + wt(s)); for (let i = 0; i < (s < .42 ? 1 : s < 1.05 ? 2 : 3); i++) soon('bolt', .34 + i * .52, .8 - i * .08); } } if (q && !SH.done && q.pts && q.n >= q.pts.length) { SH.done = true; soon('cool', .1); if (Z.bay === 'ship' && /engine|drive|thrust|nozzle/i.test(q.s.k + (q.s.name || ''))) soon('engineTest', .9); }
  run('weld', t < PU.weld, dt); run('spray', t < PU.spray, dt);
}
function shopOff(dt) { if (!SH.on) return; for (const k of ['hall', 'align', 'weld', 'spray']) { run(k, false, dt); if (LP[k]) { LP[k].stop(.1); LP[k] = null; } } SH.on = false; SH.held = SH.seam = null; }

// ---------- every frame
const Q = { mode: 'fly', out: 0, dr: null, dug: 0, sc: null, done: -1, el: 0, wet: 0, relay: 6, creak: 25, toast: 0, res: null, tow: false, mast: 0, airT: 0, wAir: false, c: [0, 0, 0, 0], low: 0, flash: 0, bolt: 14, gust: 0, vent: 0, ventT: 0, cond: 9, kind: 'dust', kt: 0, S3: 0, tcut: false }, PLACE = { inside: true, pressure: 0, helmet: false, temp: 294, room: 'cabin' };
export function step(speed, air, walking) {
  const c = FX.context(); if (!c) return; const n = performance.now() / 1000, dt = clamp(n - last, 0, .1); last = n; t += dt; if (!dt) return; const S = M.S, b = S.att, w = S.mode !== 'fly', dv = S.mode === 'drive', Z = SHOP.state?.on ? SHOP.state : null, X = TREK.state, G = GEAR.G, q = M.cam?.quaternion;
  if (q) { const { x, y, z, w: k } = q, e = FX.ears; e.x = 1 - 2 * (y * y + z * z); e.y = 2 * (x * y + k * z); e.z = 2 * (x * z - k * y); const fx = -2 * (x * z + k * y), fz = -(1 - 2 * (x * x + y * y)), l = Math.hypot(fx, fz) || 1; e.fx = fx / l; e.fz = fz / l; }
  for (let i = later.length - 1; i >= 0; i--) if (t >= later[i].at) { sfx(later[i].name, { vol: later[i].vol }); later.splice(i, 1); }
  // where you are. The hull stays closed for a moment after touching down
  if (w) Q.out += dt; else Q.out = 0; const inside = !!Z || !w || Q.out < 1.7, atm = b?.atm && !b.atm.thin ? b.atm.p ?? .3 : b?.atm ? Math.min(b.atm.p ?? 0, 1e-4) : 0, alt = b ? Math.hypot(S.pB[0], S.pB[1], S.pB[2]) - b.R : 1e9; PLACE.inside = inside; PLACE.pressure = Z ? 1 : b?.atm ? atm * Math.exp(-Math.max(0, alt) / (b.atm.H || 8000)) : 0; PLACE.temp = b && !Z ? b.T : 294; PLACE.helmet = !inside && b?.n !== 'Earth'; PLACE.room = Z || feed.room === 'hangar' ? 'hangar' : 'cabin'; FX.setPlace(PLACE);
  // a success sounds different when something new was found
  const dn = M.save.done.length, el = M.save.el.length; if (winAt) { winAt = false; const fresh = Q.done >= 0 && (dn > Q.done || el > Q.el), dug = (M.P.dugN || 0) > Q.dug; if (dug) sfx('collect'); if (fresh) dug ? soon('discovery', .75) : sfx('discovery'); else if (!dug) sfx('success'); uiAt = t; } Q.done = dn; Q.el = el; Q.dug = M.P.dugN || 0;
  const ts = M.toastT; if (ts > Q.toast + 1 && t - uiAt > .3) sfx('message'); Q.toast = ts;
  if (Z) { shop(Z, dt); for (const k in LP) if (LP[k] && k !== 'hall' && k !== 'align' && k !== 'weld' && k !== 'spray') run(k, false, dt); FX.pump(); return; } shopOff(dt); const quiet = Q.out > .4 && w;

  // changes of place
  if (S.mode !== Q.mode) { const a = Q.mode; Q.mode = S.mode; if (a === 'fly') { sfx('touchdown'); haptic('touchdown'); soon('hatch', 1.25, .8); Q.kt = 0; FX.need(['body', 'world', 'quake', 'seat'], false); } else if (!w) { sfx('hatch', { vol: .8 }); if (!S.auto) { soon('takeoff', .7, .85); haptic('takeoff'); } } else if (dv) { sfx('roverOn'); FX.need(['motor', 'rollSoft', 'rollHard', 'rollIce', 'skid', 'seat'], true); } else sfx('roverOff'); F.air = S.air; Q.wAir = false; Q.airT = 0; }

  // ship
  const o = S.auto, near = t - WP.t < .2; if (o !== TR.o) { const had = TR.o; trip(o); if (o) { if (TR.big) sfx('spool'); } else if (had && !w && !TR.big && !had.land) { } }
  if (o) { const x = clamp(o.t || 0, 0, 1); if (TR.big && TR.st === 0 && x > .16) { TR.st = 1; sfx('jump'); haptic('jump'); } if (TR.big && TR.st === 1 && x > .82) { TR.st = 2; sfx('dropout'); haptic('dropout'); } if (TR.land && !TR.gear && (1 - x) * o.T < 3) { TR.gear = true; sfx('gear'); haptic('gear'); } }
  const ship = !quiet; { const p = run('cabin', ship, dt), e = run('engine', ship, dt); e.throttle = o ? TR.big ? .62 : .55 * Math.sin(Math.PI * clamp(o.t || 0, 0, 1)) + .15 : clamp(speed, 0, 1); const h = o && !near ? Math.sin(Math.PI * clamp(((o.t || 0) - .14) / .72, 0, 1)) : 0, r = run('rush', ship && (near ? WP.k > .01 || WP.r > .02 : TR.big && h > .01), dt); r.k = near ? WP.k : h; r.f = near ? WP.f : h * .7; r.r = near ? WP.r : 0; }
  if (ship) { if ((Q.relay -= dt) < 0) { Q.relay = 7 + Math.random() * 16; sfx('relay', { pan: Math.random() * 1.6 - .8 }); } if ((Q.creak -= dt * (1 + speed * 2)) < 0) { Q.creak = 26 + Math.random() * 40; sfx('creak', { pan: Math.random() * 1.6 - .8 }); } }
  const cr = S.ch?.res || null; if (cr && cr !== Q.res && cr.ok && S.ch.sim?.alt !== undefined) { sfx('touchdown'); haptic('touchdown'); } Q.res = cr;

  // wind: past the hull, or around you
  const gust = Q.gust += dt, gu = .6 + .25 * Math.sin(gust * .37) + .15 * Math.sin(gust * .83 + 1), W = feed.weather ?? TREK.weather, ws = W?.T ? W.local || 0 : 0, blow = W?.T?.wind || 0, wp = run('wind', PLACE.pressure > 2e-4, dt); wp.v = w ? clamp(.16 * gu + (dv ? clamp(S.v / 34, 0, .6) : 0) + ws * clamp(.35 + blow / 16, 0, 1) * (.8 + .2 * gu), 0, 1) : clamp(S.v / 420, 0, 1) * clamp(air * 3, 0, 1); wp.pitch = b?.T < 150 ? .72 : b?.T > 600 ? .62 : 1;
  { const k = W?.k, on = w && ws > .02, p = run('patter', on, dt); p.grit = k === 'dust' ? ws : k === 'snow' || k === 'acid' ? ws * .3 : 0; p.rain = k === 'rain' || k === 'storm' ? ws : 0; p.big = k === 'rain'; if (on && k === 'storm' && ws > .25 && (Q.bolt -= dt) < 0) { Q.bolt = 9 + Math.random() * 24; const nr = Math.random() < .3; sfx(nr ? 'crack' : 'thunder', { vol: nr ? 1 : .5 + Math.random() * .5, pan: Math.random() * 1.4 - .7 }); } }
  const fl = M.sky?.flash || 0; if (fl > .3 && Q.flash <= .3 && w) { if (PLACE.pressure > 1e-3) soon('thunder', 2.5 + Math.random() * 3, .5); else soon('impact', .5, .45); } Q.flash = fl;
  if ((Q.ventT -= dt) < 0) { Q.ventT = .7; Q.vent = 0; if (w && b?.real) for (const v of VENTS) if (v.b === b.n) { const la = v.lat * .0174533, lo = v.lon * .0174533, l = b.R + alt, dd = (Math.cos(la) * Math.cos(lo) * S.pB[0] + Math.cos(la) * Math.sin(lo) * S.pB[1] + Math.sin(la) * S.pB[2]) / l, m = Math.acos(clamp(dd, -1, 1)) * b.R; Q.vent = Math.max(Q.vent, clamp(1 - m / 45000, 0, 1) ** 2); } } run('geyser', Q.vent > .02, dt).v = Q.vent;

  // suit
  const suit = M.suit, sv = !!M.set.surv, low = sv && suit ? clamp(1 - suit.air / .3, 0, 1) : 0, helm = quiet && PLACE.helmet, T = M.cond?.T ?? b?.T ?? 294, sp = run('suit', helm, dt); sp.work = WORK.e; sp.heat = clamp((235 - T) / 180, 0, 1); sp.cool = clamp((T - 320) / 200, 0, 1); if (helm) breath(dt, low); if (sv && w && suit && Math.min(suit.air, suit.pow) < .1) { if ((Q.low -= dt) < 0) { Q.low = 12; sfx('warn3'); haptic('danger'); } } else Q.low = 0;

  // on foot
  if (S.mode === 'walk') { if (S.air && !F.air && S.vy > .3 && !S.jet) sfx('hop'); if (!S.air && F.air) { if (F.vy < -.9 && t - F.thudAt > .2) bump(-F.vy); } F.air = S.air; if (S.air) F.vy = S.vy; } const jt = S.mode === 'walk' && S.jet && S.air; run('jet', jt, dt).power = .75 + .25 * gu; if (jt) { WORK.e = Math.min(1, WORK.e + dt * .03); if ((Q.S3 -= dt) < 0) { Q.S3 = .09; haptic('jet'); } }

  // tools
  const d = S.dr, gas = d?.gas, dug = !!d && !gas; if (d && !Q.dr) { if (!gas) sfx(d.water ? 'pickup' : 'drillStart'); Q.kind = dv && KNOWN[M.rover.kind] ? M.rover.kind : ground(); } else if (!d && Q.dr && !Q.dr.gas) sfx('drillStop'); Q.dr = d || null;
  run('scoop', !!gas, dt); const bite = dug && !d.water && !(G?.hot) && !(d.hold && G && !G.trig), p = run('drill', bite, dt); if (bite) { p.load = clamp(d.t * 5, 0, 1) * (.75 + .25 * gu); p.hard = d.dep ? LAY[d.lay] ?? .5 : HARD[Q.kind] ?? .5; } const cut = !!G?.cut, bm = run('beam', cut, dt); if (cut) bm.heat = clamp(G.cut.t || 0, 0, 1); run('reel', t < PU.reel, dt).speed = .5;
  const D = feed.drone ?? GEAR.drone, fly = D ? D.on === 1 : t < PU.rotor || t < PU.jets, dp = run('drone', fly, dt); if (fly) { dp.air = D ? D.own ?? (PU.rotor > PU.jets || t >= PU.jets) : t < PU.rotor; dp.speed = D?.v ? clamp(Math.hypot(D.v[0], D.v[1], D.v[2]) / 14, 0, 1) : clamp(rot.s, 0, 1); if (D?.p) { const m = dp.at ??= [0, 0, 0], r = M.rot(M.inv(S.qB), M.sub(D.p, S.pB)); m[0] = r[0]; m[1] = r[1]; m[2] = r[2]; } else dp.vol = rot.v; }

  // rover
  const R = M.rover, go = dv && R?.on, mo = run('motor', go, dt), wh = run('wheels', go, dt); if (go) {
    const v = S.v, top = Math.max(10, R.top || 13), th = Math.abs(S.mv.z) * (R.power ?? 1), ar = !!R.air; if ((Q.kt -= dt) < 0) { Q.kt = .3; Q.kind = KNOWN[R.kind] ? R.kind : ground(); } mo.speed = clamp(v / 34, 0, 1); mo.load = th * clamp(1.15 - v / top, .25, 1) + S.boost * th * .3; wh.kind = Q.kind; wh.speed = clamp(v / 30, 0, 1); wh.slip = clamp((R.slip || 0) * .9 - .12, 0, 1); wh.air = ar; wh.bump = clamp((R.gr?.bump || 0) * 8, 0, 1);
    for (let i = 0; i < 4; i++) { const c1 = R.wh[i].c || 0, k = Math.abs(c1 - Q.c[i]) / dt; Q.c[i] = c1; if (R.wh[i].hit && !Q.wAir && k > 1.1 && v > 1.5) sfx('knock', { vol: clamp(k / 4, .2, 1), pan: (i & 1 ? 1 : -1) * .35, pitch: i < 2 ? 1.08 : .94 }); }
    if (ar) Q.airT += dt; else { if (Q.wAir && Q.airT > .4 && !R.jump) { sfx('hardland', { vol: clamp(Q.airT / 1.6, .3, 1.2) }); haptic('hardland', clamp(Q.airT / 2, .3, 1)); } Q.airT = 0; } Q.wAir = ar; }
  const tow = go && X?.tow > 0; run('winch', tow, dt).load = .6; if (Q.tow && !tow) sfx('lever'); Q.tow = tow;
  FX.pump();
}
const LAY = [.25, .75, 1], HARD = { dust: .25, deep: .15, sand: .3, soil: .3, grass: .3, snow: .2, mud: .15, water: .1, gravel: .65, rubble: .7, crust: .6, ice: .8, rock: 1, metal: 1 };
export const at = p => { const S = M.S; return M.rot(M.inv(S.qB), M.sub(p, S.pB)); };   // a point on this world as `at` for sfx()
FX.link((who, a, ms) => { if (who === 'r') { M.buzz?.(a, ms); return; } for (const o of M.ctr || []) o.gp?.hapticActuators?.[0]?.pulse?.(a, ms); });
