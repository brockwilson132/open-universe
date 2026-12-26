// Everything you can do, by name, with its icon, label, state and value. The console, the ring, the arms and the menus all read from here.
// Each entry: { k, icon, label, f, hot, on, off, value, frac }. byKey(k) gives one, list(where) gives the set for 'console' | 'foot' | 'arm' | 'map'.
import { S, P, PL, set, gnd, land, board, travel, toggleRover, drill, scan, scanHere, canScan, canScoop, openMap, toggleMenu, listen, goCat, markHere, putBeacon, fixSun, nrm, len, sunEl, say, sound, persist, hud, SC, MP, mapDraw, CH, career, gate, distTo, R } from './main.js';
import { d, u } from './hud.js';
import { fmtD } from './ui.js';
const spl = s => { const i = s.indexOf(' '); return i < 0 ? [d(s)] : [d(s.slice(0, i)), u(s.slice(i + 1))]; }, act = (k, icon, label, f, o = {}) => ({ k, icon, label, f: () => { sound.blip(); f(); }, ...o });
export const extra = new Map();   // other parts of the game add their own here: extra.set('warp', () => act-like object or null)
export function byKey(k) {
  const b = S.att, t = S.tgt, w = gnd(), dr = S.dr ? S.dr.t : null, near = b && b.landable && !w && len(S.pB) < b.R * 6; if (extra.has(k)) return extra.get(k)();
  switch (k) {
    case 'menu': return act(k, 'map', 'Menu', () => toggleMenu());
    case 'ask': return act(k, CH.mic === 'on' ? 'mic' : 'chat', 'Ask', listen, { on: CH.mic === 'on' });
    case 'travel': return t ? act(k, 'go', 'Travel', () => { if (MP.on) openMap(false); travel(t); }, { hot: 1, value: spl(fmtD(distTo(t))), warn: career() && !!gate(t) }) : act(k, 'find', 'Search', () => goCat('find'), { hot: 1 });
    case 'land': return near ? act(k, 'land', 'Land', land, { hot: !t || t.b === b, value: spl(fmtD(Math.max(0, len(S.pB) - b.R))) }) : null;
    case 'scan': return w ? act(k, 'scan', 'Scan', scanHere, { frac: SC.k && !SC.res ? SC.p : null, on: !!SC.k && !SC.res }) : t && canScan(t) ? act(k, 'scan', SC.k === t.k && !SC.res ? 'Stop' : 'Scan', scan, { frac: SC.k && !SC.res ? SC.p : null, on: !!SC.k && !SC.res }) : null;
    case 'drill': return w || canScoop() ? act(k, w ? 'drill' : 'air', w ? 'Drill' : 'Scoop', drill, { frac: dr, on: dr !== null, value: dr !== null ? [d(Math.round(dr * 100)), u('%')] : null }) : null;
    case 'rover': return w ? act(k, S.mode === 'drive' ? 'foot' : 'rover', S.mode === 'drive' ? 'Walk' : 'Rover', toggleRover, { hot: S.mode !== 'drive' }) : null;
    case 'ship': return w ? act(k, 'ship', 'Ship', board) : null;
    case 'map': return w ? act(k, 'world', 'Map', () => { hud.wOn = !hud.wOn; }, { on: hud.wOn && !R.xr.isPresenting }) : act(k, 'planet', MP.on ? 'Close' : 'Map', () => openMap(), { on: MP.on });
    case 'lamp': return act(k, 'lamp', 'Lamp', () => { set.lamp = set.lamp === 'on' ? 'off' : 'on'; persist(); }, { on: set.lamp === 'on' });
    case 'mark': return act(k, 'mark', 'Mark', markHere);
    case 'beacon': return w ? act(k, 'lamp', 'Beacon', putBeacon, { off: !P.items.beacon, value: [d(P.items.beacon)] }) : null;
    case 'morning': return b && sunEl(b, nrm(S.pB)) < .10 && (w || len(S.pB) < b.R * 1.5) ? act(k, 'sun', 'Morning', () => fixSun(b, nrm(S.pB)).then(ok => { if (!ok) say('The Sun is already up', 'sun'); })) : null;
  } return null;
}
const SETS = { console: ['menu', 'warp', 'land', 'travel', 'scan', 'drill', 'map'], foot: ['menu', 'rover', 'drill', 'scan', 'ship'], arm: ['rover', 'drill', 'scan', 'lamp', 'mark', 'beacon', 'morning', 'ship', 'warp', 'travel', 'land', 'map', 'ask', 'menu'], map: ['menu', 'travel', 'map'] };
export const list = where => SETS[where].map(byKey).filter(Boolean);
