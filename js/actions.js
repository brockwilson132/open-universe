// Everything you can do, by name, with its icon, label, state and value. The console, the ring, the arms and the menus all read from here.
// Each entry: { k, icon, label, f, hot, on, off, value, frac }. byKey(k) gives one, list(where) gives the set for 'console' | 'foot' | 'arm' | 'map'.
import { S, P, PL, set, gnd, land, board, travel, toggleRover, drill, scan, scanHere, canScan, canScoop, openMap, toggleMenu, listen, goCat, markHere, putBeacon, fixSun, nrm, len, sunEl, say, sound, persist, hud, SC, MP, mapDraw, CH, career, gate, distTo, R, T, rocks, rover, shipB, sub } from './main.js';
import { d, u } from './hud.js';
import * as TREK from './expedition.js';
import * as GEAR from './gear.js';
import { fmtD } from './ui.js';
const spl = s => { const i = s.indexOf(' '); return i < 0 ? [d(s)] : [d(s.slice(0, i)), u(s.slice(i + 1))]; }, act = (k, icon, label, f, o = {}) => ({ k, icon, label, f: () => { sound.blip(); f(); }, ...o });
export const extra = new Map();   // other parts of the game add their own here: extra.set('warp', () => act-like object or null)
export function byKey(k) {
  const b = S.att, t = S.tgt, w = gnd(), dr = S.dr ? S.dr.t : null, near = b && b.landable && !w && len(S.pB) < b.R * 6, here = b && t && t.b === b && (near || !b.landable);  if (extra.has(k)) return extra.get(k)();
  switch (k) {
    case 'menu': return act(k, 'map', 'Menu', () => toggleMenu());
    case 'ask': return act(k, CH.mic === 'on' ? 'mic' : 'chat', 'Ask', listen, { on: CH.mic === 'on' });
    case 'travel': if (S.auto) return null; return t ? act(k, 'go', 'Travel', () => { if (MP.on) openMap(false); travel(t); }, { hot: !here, value: spl(fmtD(distTo(t))), warn: career() && !!gate(t) }) : act(k, 'find', 'Search', () => goCat('find'), { hot: 1 });
    case 'land': return near && !S.auto ? act(k, 'land', 'Land', land, { hot: !t || here, value: spl(fmtD(Math.max(0, len(S.pB) - b.R))) }) : null;
    case 'scan': if (S.auto) return null; return w ? act(k, 'scan', 'Scan', scanHere, { value: rocks.gems.size ? [d(rocks.gems.size), u('near')] : null,  frac: SC.k && !SC.res ? SC.p : null, on: !!SC.k && !SC.res }) : t && canScan(t) ? act(k, 'scan', SC.k === t.k && !SC.res ? 'Stop' : 'Scan', scan, { frac: SC.k && !SC.res ? SC.p : null, on: !!SC.k && !SC.res }) : null;
    case 'drill': return w || canScoop() ? act(k, w ? 'drill' : 'air', w ? 'Drill' : 'Scoop', drill, { frac: dr, on: dr !== null, value: dr !== null ? [d(Math.round(dr * 100)), u('%')] : GEAR.G?.heat > .05 ? [d(Math.round(GEAR.G.heat * 100)), u('% hot')] : w && b ? [d(Math.max(0, digs(b))), u('left')] : null, off: w && b && dr === null && digs(b) <= 0 }) : null;
    case 'rover': return w ? act(k, S.mode === 'drive' ? 'foot' : 'rover', S.mode === 'drive' ? 'Walk' : 'Rover', toggleRover, { hot: S.mode !== 'drive', value: rover.on && S.mode !== 'drive' && rover.b === b ? away(rover.p) : TREK.state?.E !== undefined ? [d(Math.round(TREK.state.E * 100)), u('%')] : null }) : null;
    case 'ship': return w ? act(k, 'ship', 'Ship', board, { value: away(shipB) }) : null;
    case 'map': return w ? act(k, 'world', 'Map', () => { hud.wOn = !hud.wOn; }, { on: hud.wOn && !R.xr.isPresenting, value: S.way ? away(S.way) : TREK.state?.goal ? away(TREK.state.goal.p) : null }) : S.auto || !S.sys && !MP.on ? null : act(k, MP.on ? 'x' : 'planet', MP.on ? 'Close' : 'Map', () => openMap(), { on: MP.on });
    case 'lamp': return act(k, 'lamp', 'Lamp', () => { set.lamp = set.lamp === 'on' ? 'off' : 'on'; persist(); }, { on: set.lamp === 'on' });
    case 'mark': return act(k, 'mark', 'Mark', markHere);
    case 'beacon': return w ? act(k, 'lamp', 'Beacon', putBeacon, { off: !P.items.beacon, value: [d(P.items.beacon)] }) : null;
    case 'moons': { if (!MP.on) return null; if (MP.focus) return act(k, 'planet', 'Planets', () => { MP.focus = null; mapDraw(); }); const sel = t?.t === 'body' && !t.b.p && S.sys?.bodies.some(q => q.p === t.b.n) ? t.b : null; return sel ? act(k, 'world', 'Moons', () => { MP.focus = sel; mapDraw(); }) : act(k, 'planet', 'List', () => goCat('sol')); }
    case 'stars': return act(k, 'star', 'Stars', () => goCat('star'));
    case 'galaxies': return act(k, 'galaxy', 'Galaxies', () => goCat('gal'));
    case 'morning': return !S.auto && b && sunEl(b, nrm(S.pB)) < .10 && (w || len(S.pB) < b.R * 1.5) ? act(k, 'sun', 'Morning', () => fixSun(b, nrm(S.pB)).then(ok => { if (!ok) say('The Sun is already up', 'sun'); })) : null;
  } return null;
}
// in the order they stand, left to right. fits() in instruments.js leaves out the last ones of FIRST when there is no room.
const SETS = { console: ['menu', 'ask', 'warp', 'low', 'land', 'travel', 'scan', 'drill', 'map', 'probe', 'morning'], foot: ['menu', 'tool', 'use', 'scan', 'drill', 'study', 'rover', 'map', 'morning', 'call', 'ship'], drive: ['menu', 'map', 'study', 'rover', 'signal', 'ship'], arm: ['rover', 'drill', 'scan', 'tool', 'use', 'drone', 'dronemode', 'droneview', 'dronelamp', 'signal', 'call', 'horn', 'mast', 'winch', 'arm', 'study', 'probe', 'lamp', 'mark', 'beacon', 'morning', 'ship', 'warp', 'travel', 'land', 'map', 'ask', 'menu', 'recentre'], map: ['menu', 'moons', 'stars', 'travel', 'galaxies', 'map'] };
export const FIRST = ['travel', 'land', 'menu', 'use', 'rover', 'ship', 'warp', 'scan', 'drill', 'low', 'tool', 'map', 'call', 'moons', 'morning', 'stars', 'galaxies', 'ask'];
const away = p => p && S.pB ? spl(fmtD(len(sub(p, S.pB)))) : null, digs = b => { const n = nrm(S.pB), k = b.n + '|' + n.map(v => Math.round(v * b.R / 25)).join(','); return 3 - (P.dug[k] || 0); };   // how far something is, and how often this spot can still be drilled
export const list = where => { let L = SETS[where].map(byKey).filter(Boolean); if (where === 'console') { const t = S.tgt, b = S.att; if (t && t.b === b && b && (!b.landable || L.some(q => q.k === 'land'))) L = L.filter(q => q.k !== 'travel'); } if (where === 'foot' && L.some(q => q.k === 'use')) L = L.filter(q => q.k !== 'drill'); return L; };   // over the world you are aiming at, Land takes the place of Travel
