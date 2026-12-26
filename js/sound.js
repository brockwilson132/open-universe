// The calls the rest of the game already makes, played with the sounds from sfx.js. All sound is made by the game itself, so there is nothing to download.
// blip() used to be a plain tone. Its numbers now say which sound is meant, so every older call fits the new family. New code should call sfx('name') directly.
import * as FX from './sfx.js';
import * as GAME from './sfx-game.js';
const { sfx } = FX, near = (a, b, e = b < 2 ? .006 : 1) => Math.abs(a - b) <= e;
export function meaning(f, d, v, type, c) { // which sound an older blip stands for: [name, volume, pitch], or null for silence. c: what is going on right now
  const sq = type === 'square', saw = type === 'sawtooth', tri = type === 'triangle';
  if (c.shop) { // in the workshop the locks, parts and bays are heard from its state (sfx-game.js)
    if (saw) { GAME.pulse('weld'); return null; } if (sq) return f < 120 ? null : ['denied']; if (tri) { if (near(d, .16)) { GAME.pulse('spray'); return null; } return f === 520 ? ['unfit'] : f === 380 ? ['pickup', .7] : null; }
    if (near(f, 1250) && d <= .03) return ['touch']; if (f === 240 || f === 560 || f === 640 || f === 1318 || f === 620) return null; if (f === 330) return ['putback']; if (f === 520 && d > .2) return ['door']; if (f === 420 && d > .2) return ['hatch']; if (d >= .5) return ['bay', .8, f < 400 ? .9 : 1.1]; if (f === 880) return d > .2 ? null : ['save']; if (f === 980) return ['on']; if (f === 820) return [c.shop.tab === 'pattern' ? 'pattern' : c.shop.tab === 'decal' ? 'decal' : 'press']; if (f === 760) return ['tab']; if (f === 480) return ['off']; if (f === 300) return ['unmark']; if (f === 700 && d <= .03) return ['key']; return ['press'];
  }
  if (sq && d <= .021) return f === 2100 ? ['press'] : ['scroll', 1.4];   // keys and dials on the arm
  if (c.dig && near(d, .22)) return ['split', .4, sq ? .9 : 1.25];   // the drill reaches a harder layer
  if (d <= .07 && (sq || saw || tri) || c.dig && d <= .10 || c.cut && d <= .07 && saw) { if (f === 1500 && sq) return ['camera']; if (f === 900 && sq) return null; if (saw && !c.dig && !c.cut) GAME.pulse('reel'); if (tri && f > 1500) GAME.pulse('jets'); return null; }   // drill, cutter, winch line and drone jets run as loops
  if (saw && near(d, .16, .001)) { GAME.pulse('rotor', (f - 150) / 90, v); return null; }
  if (saw) return near(f, 300) && d > 1 ? ['scan'] : near(f, 110) ? ['fail'] : near(f, 311) || near(f, 155.5) ? ['horn', v > .1 ? 1 : .7] : near(f, 392) || near(f, 196) ? null : near(f, 120) ? ['roverOn', .7] : ['servo'];
  if (sq) return near(f, 200) && near(d, .3, .01) && c.drive ? ['servo'] : near(f, 300) && d >= .5 ? ['warn2'] : near(f, 130) ? ['bump'] : f === 140 ? ['flare'] : f === 880 ? ['hookFire'] : ['denied', Math.min(1, v / .1)];
  if (tri) return f <= 36 ? null : near(f, 70) ? ['split'] : near(f, 120) ? ['hookHit'] : near(f, 240) ? ['hot'] : near(f, 300) ? ['droneOut'] : near(d, .16) ? ['level', 1, Math.min(1.5, Math.max(.75, f / 700))] : ['tone', 1, f / 1320];
  if (f <= 60) { const k = v / .3; return f < 57.95 ? ['impact', Math.min(1.2, k * 1.1), 1.15 - (58 - f) * .012] : k < .5 ? ['knock', .5 + k] : ['hardland', .4 + k * .7]; }
  if (d <= .03 && v <= .05) return ['key']; if (d <= .05 && v <= .06) return ['tick', 1, f / 900]; if (f === 660 && d <= .09) return ['press']; if (near(f, 240) && d <= .06) return ['lever'];
  switch (f) { case 880: return d >= .25 ? ['discovery', .8] : ['target']; case 980: return ['mark']; case 400: return ['unmark']; case 740: return ['open']; case 500: return [c.foot && d < .09 && v < .1 ? 'hookOff' : 'close']; case 700: return d >= .25 ? c.foot ? null : ['arrive'] : ['press']; case 760: return d > .1 ? ['mark'] : ['tab']; case 900: return d <= .06 ? ['press'] : ['target']; case 1000: return ['listen']; case 1180: return ['ping']; case 1040: return [d > .3 ? 'success' : 'on']; case 640: return ['unmark']; case 480: return ['off'];
    case 520: return d >= .25 ? c.foot ? null : ['level'] : d <= .07 ? ['equip'] : ['press']; case 420: return d >= .9 ? ['sweep'] : c.drive && d >= .3 ? ['servo'] : near(d, .15) ? ['dronePack'] : d < .1 ? ['unmark'] : null; case 620: return d >= .3 ? ['level'] : null; case 660: return d > .18 ? ['scan', .8, 1.05] : ['press']; case 330: return ['arrive']; }   // 420 and 620: leaving and calling the rover or the ship are heard from the change itself
  if (d <= .07 && f >= 520 && f <= 960) return c.foot ? ['equip'] : ['press']; if (near(d, .25, .01) && f > 700) return ['gate', 1, .85 + (f - 700) / 900]; return ['tone', Math.min(1.3, v / .12), Math.min(2, Math.max(.4, f / 1000))];
}
let bad = 0; const ctx1 = { dig: false, cut: false, drive: false, foot: false, menu: false, shop: null };
export const sound = {
  start() { FX.start(); },
  set(speed, air, walking) { if (bad < 9) try { GAME.step(speed, air, walking); } catch (e) { if (!bad++) console.warn('sound', e); } },   // called by the main loop in every frame, also while the workshop is open. A fault in here must never stop the game
  blip(f = 660, d = .09, v = .12, type = 'sine') { if (!FX.context()) return; GAME.now(ctx1); const m = meaning(f, d, v, type, ctx1); if (m) { sfx(m[0], { vol: m[1] ?? 1, pitch: m[2] ?? 1 }); GAME.heard(); } },
  win() { GAME.won(); }, step() { GAME.foot(); },
  warp(k, f, r) { GAME.warp(k, f, r); }, jump(up) { sfx(up ? 'jump' : 'dropout'); GAME.heard(); }, whoosh(a = .5, pan = 0) { sfx('whoosh', { vol: .45 + a * .75, pan: pan * .8, pitch: 1.2 - a * .35 }); },   // fast flight
  toggle() { return FX.toggle(); }, get on() { return FX.isOn(); }, suspend() { FX.suspend(); }
};   // sound.ctx is left out on purpose: code that asks for it to make its own wheel noise then stays quiet, and the loops here take over
