// Playing sounds. sfx(name, { at, vol, pitch, pan, len }) for things that happen, loop(name) for things that go on, setPlace() for where you are, haptic(name) for the hands.
// at: meters from your head, x right, y up, -z ahead of the ship or body (turning your head is taken care of). A name that does not exist does nothing.
// Sounds are baked by synth.js in a worker, a few milliseconds each, and kept. Playing one only starts a buffer through a waiting set of nodes.
import { DEF, LOOP, bake } from './synth.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, VOICES = 16, SPARE = 4;
const last = Object.create(null), LATE = Object.create(null); let ctx = null, on = true, pre, out, conv, echo, air, airLP, airLS, gndG, worker = null, awake = 0; const BUS = {}, BANK = new Map(), ASKED = new Set(), V = [], LOOPS = new Set(), wait = [];
export const ears = { x: 1, y: 0, z: 0, fx: 0, fz: -1 };   // which way your right ear and your nose point, kept up to date by sfx-game.js
export const stats = { played: 0, dropped: 0, stolen: 0, tell: null };   // tell(name, volume): for tests

// ---------- the desk: every sound belongs to a group, and the place decides how each group reaches you
// direct: close to the ear. air: through whatever air there is. gnd: through boots, seat and suit. room: echo of the cabin or the hangar
const ROUTE = { ui: [1, 0, 0, 0], helm: [1, 0, 0, 0], ship: [1, 0, 0, .30], room: [.92, 0, 0, .55], body: [0, 1, .85, 0], seat: [0, .8, 1.1, 0], world: [0, 1, .30, 0], sky: [0, 1, 0, 0], quake: [0, .9, 1.25, 0] };
const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; }, B = (t, f, q = .7) => { const b = ctx.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; return b; };
export function desk(c, dest) { // also used by the tests with an offline context
  ctx = c; pre = G(1); const cp = ctx.createDynamicsCompressor(), post = G(.62), sh = ctx.createWaveShaper(), n = 1025, cu = new Float32Array(n); cp.threshold.value = -9; cp.knee.value = 5; cp.ratio.value = 14; cp.attack.value = .003; cp.release.value = .16;   // the compressor adds about 4 dB by itself, post takes it back
  for (let i = 0; i < n; i++) { const x = i / 512 - 1, a = Math.abs(x); cu[i] = Math.sign(x) * (a < .45 ? a : .45 + .25 * Math.tanh((a - .45) / .25)); } sh.curve = cu; out = G(on ? 1 : 0); pre.connect(cp).connect(post).connect(sh).connect(out).connect(dest || ctx.destination);   // nothing gets past 0.70, which is -3.1 dB
  air = G(1); airLP = B('lowpass', 16000, .5); airLS = B('lowshelf', 260); air.connect(airLP).connect(airLS).connect(pre); gndG = G(0); gndG.connect(B('lowpass', 310, .9)).connect(pre); echo = G(1); conv = ctx.createConvolver(); conv.normalize = false; conv.connect(pre);
  for (const [k, r] of Object.entries(ROUTE)) { const b = BUS[k] = G(1); [pre, air, gndG, echo].forEach((d, i) => { if (r[i] === 1) b.connect(d); else if (r[i]) b.connect(G(r[i])).connect(d); }); }
  if (ctx.createConstantSource) { const k = ctx.createConstantSource(); k.offset.value = 1e-7; for (const b of Object.values(BUS)) k.connect(b); k.start(); }   // far too quiet to hear. Without it the browser puts silent filters to sleep and cuts the next sound short
  V.length = 0; for (const k in last) delete last[k]; for (let i = 0; i < VOICES + SPARE; i++) { const v = { lp: B('lowpass', 16000, .5), g: G(0), p: ctx.createStereoPanner ? ctx.createStereoPanner() : null, src: null, bus: null, pr: 0, end: 0, dying: false }; v.lp.connect(v.g); if (v.p) v.g.connect(v.p); v.last = v.p || v.g; v.done = e => { if (e.target === v.src) { v.src.disconnect(); v.src = null; v.dying = false; } }; V.push(v); }
  room = undefined; place.key = ''; for (const L of LOOPS) L.up = false; setPlace(place); return pre;
}
const store = m => { if (m.err) { console.warn('sound', m.k, m.err); return; } const bf = ctx.createBuffer(m.data2 ? 2 : 1, m.data.length, m.rate); bf.copyToChannel(m.data, 0); if (m.data2) bf.copyToChannel(m.data2, 1); let L = BANK.get(m.k); if (!L) BANK.set(m.k, L = { v: [], g: [], i: 0 }); L.v[m.v] = bf; L.g[m.v] = m.g; if (m.k === room) echoes(room); const q = LATE[m.k]; if (q) { delete LATE[m.k]; if (ctx.currentTime - q.t < 1.2) sfx(m.k, q.o); } };
let slow = false; function drain() { slow = false; const j = wait.shift(); if (!j) return; store({ ...j, ...bake(j.k, j.v) }); if (wait.length) { slow = true; setTimeout(drain, 30); } }   // only where workers are missing
export function need(names, first) { // have these ready: group names, sound names, or pieces of loops
  if (!ctx) return; const jobs = []; for (const q of names) for (const k of ROUTE[q] ? Object.keys(DEF).filter(k => DEF[k].b === q) : [q]) { if (ASKED.has(k)) continue; ASKED.add(k); for (let v = 0; v < (DEF[k]?.n || 1); v++) jobs.push({ k, v }); } if (!jobs.length) return;
  if (worker === null) { try { worker = new Worker(new URL('./synth.js', import.meta.url), { type: 'module' }); worker.onmessage = e => store(e.data); worker.onerror = () => { worker = false; const L = ASKED; for (const k of L) if (!BANK.has(k)) for (let v = 0; v < (DEF[k]?.n || 1); v++) wait.push({ k, v }); if (!slow) { slow = true; setTimeout(drain, 30); } }; } catch { worker = false; } }
  if (worker) worker.postMessage({ jobs, first }); else { first ? wait.unshift(...jobs) : wait.push(...jobs); if (!slow) { slow = true; setTimeout(drain, 30); } }
}
const FIRST = ['press', 'open', 'close', 'target', 'hum', 'vent', 'ui', 'cabin', 'engine', 'whine', 'roar', 'ship', 'helm', 'fan'], GROUND = ['body', 'world', 'quake', 'wind', 'jet', 'drill', 'bite', 'heater', 'pump'];
export function start() { if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { desk(new A({ latencyHint: 'interactive' })); } catch { try { desk(new A()); } catch { ctx = null; return; } } need(FIRST); }
export const suspend = () => { ctx?.suspend(); };
export const ready = k => BANK.has(k), context = () => ctx, output = () => pre, playing = () => { let n = 0; for (const v of V) if (v.src) n++; return n; }, isOn = () => on;
export function toggle() { on = !on; if (ctx) out.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .02); return on; }

// ---------- where you are
const place = { inside: true, pressure: 1, helmet: false, temp: 294, room: 'cabin', key: '' }; let room;
export const here = place; function echoes(k) { const L = k && BANK.get(k); echo.disconnect(); if (!L) return; const o = L.v[0], sr = ctx.sampleRate; if (L.fit?.sampleRate !== sr) { const q = o.sampleRate / sr, n = Math.floor((o.length - 1) / q), b = L.fit = ctx.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const x = o.getChannelData(c), y = b.getChannelData(c); for (let i = 0; i < n; i++) { const p = i * q, j = p | 0; y[i] = (x[j] + (x[j + 1] - x[j]) * (p - j)) * q; } } } conv.buffer = L.fit; echo.connect(conv); }   // an echo has to be in the headset's own sample rate
export function setPlace(p) { // inside: ship or hangar. pressure: in atmospheres. temp: kelvin, optional. room: 'cabin' | 'hangar'
  for (const k of ['inside', 'pressure', 'helmet', 'temp', 'room']) if (p[k] !== undefined) place[k] = p[k]; if (!ctx) return; const rho = place.pressure * 294 / Math.max(60, place.temp), key = place.inside + place.room + place.helmet + Math.round(Math.log2(rho + 1e-5) * 6); if (key === place.key) return; place.key = key; const t = ctx.currentTime, to = (q, v) => q.setTargetAtTime(v, t, .12);
  const vac = rho < 3e-4, thin = Math.min(1, rho), g = vac ? 0 : clamp(thin ** .20 * Math.max(1, rho) ** .05, 0, 1.2), lp = vac ? 200 : rho < 1 ? 15000 * rho ** .46 : 15000 * rho ** -.5, hull = place.inside;   // thin air carries little and loses the highs first; dense air is loud, low and close
  to(air.gain, hull ? g * .35 : g * (place.helmet ? .85 : 1)); to(airLP.frequency, clamp(hull ? Math.min(lp, 520) : place.helmet ? Math.min(lp, 6500) : lp, 180, 16000)); to(airLS.gain, rho > 1 ? Math.min(8, 6.4 * Math.log10(rho)) : 0); to(gndG.gain, hull ? .5 : vac ? 1.8 : 1.15 - .3 * Math.min(1, g));
  const k = hull ? place.room : null; if (k !== room) { room = k; if (k) need([k], true); echoes(k); } if (!hull) need(GROUND);
}

// ---------- things that happen
const ALIAS = { step_deep: 'step_dust', step_mud: 'step_water', step_rubble: 'step_gravel', step_crust: 'step_gravel', step_soil: 'step_sand', pickupLight: 'pickup', lock: 'lockM', drop: 'putback' }, NONE = {};
const num = (o, i, k) => o[i] ?? o[k] ?? 0;
export function sfx(name, o = NONE) {
  if (!ctx || !on || ctx.state === 'suspended' && !ctx.startRendering) return; name = ALIAS[name] || name; const d = Object.prototype.hasOwnProperty.call(DEF, name) ? DEF[name] : null; if (!d) return; const L = BANK.get(name); if (!L) { need([name], true); if (d.p >= 3) LATE[name] = { o, t: ctx.currentTime }; return; }   // the big ones may come a moment late, the first time
  const t = ctx.currentTime, was = last[name] ?? -9; if (t - was < d.gap) return; const n = L.v.length; let i = L.i + 1 + Math.floor(Math.random() * Math.max(1, n - 1)); i %= n; if (!L.v[i]) i = L.v.findIndex(Boolean); L.i = i; const bf = L.v[i];
  let vol = L.g[i] * clamp(o.vol ?? 1, 0, 2), pan = o.pan || 0, lp = 16000, a = o.at; if (a) { const x = num(a, 0, 'x'), y = num(a, 1, 'y'), z = num(a, 2, 'z'), m = Math.hypot(x, y, z); if (!(m < 1e6)) return; if (m > .05) { pan = (x * ears.x + y * ears.y + z * ears.z) / m * Math.min(1, m / .6) * .85; if ((x * ears.fx + z * ears.fz) < -.3 * m) lp = 6500; } if (m > 1.5) { vol *= 1 / (1 + (m - 1.5) * .11); lp = Math.min(lp, 16000 / (1 + m * .018)); } }
  if (!(vol > .0008) || gone(d.b)) return; last[name] = t; let v = null, live = 0, low = null; for (const q of V) { if (!q.src) v ??= q; else if (!q.dying) { live++; if (!low || q.pr < low.pr || q.pr === low.pr && q.end < low.end) low = q; } }
  if (live >= VOICES) { if (low.pr > d.p) { stats.dropped++; return; } stats.stolen++; low.dying = true; low.g.gain.cancelScheduledValues(t); low.g.gain.setTargetAtTime(0, t, .006); low.src.stop(t + .04); } if (!v) { stats.dropped++; return; }
  const s = ctx.createBufferSource(); s.buffer = bf; const pr = (o.pitch || 1) * (1 + (Math.random() - .5) * (d.b === 'ui' ? .012 : .05)); s.playbackRate.value = clamp(pr, .25, 4); if (v.bus !== d.b) { if (v.bus) v.last.disconnect(); v.last.connect(BUS[d.b]); v.bus = d.b; }
  const gg = v.g.gain, T = bf.duration / pr; gg.cancelScheduledValues(t); gg.setValueAtTime(vol, t); v.lp.frequency.cancelScheduledValues(t); v.lp.frequency.setValueAtTime(lp, t); if (v.p) v.p.pan.setValueAtTime(clamp(pan, -1, 1), t); s.connect(lp < 15000 ? v.lp : v.g); s.onended = v.done; v.src = s; v.pr = d.p; v.dying = false; v.end = t + T; s.start(t); if (o.len && o.len < T) { gg.setTargetAtTime(0, t + o.len, .02); s.stop(t + o.len + .12); v.end = t + o.len; } stats.played++; stats.tell?.(name, vol);
}
const gone = b => b === 'sky' && place.inside === false && place.pressure < 1e-4;   // nothing carries it here, so do not spend a voice on it

// ---------- things that go on: pieces of sound mixed by what the thing is doing. fn(p, g, r, f) writes gain, rate and filter for each piece; 1 is -20 dB
const WHEEL = { dust: [1, .10, 0], deep: [1.15, 0, 0], sand: [1, .22, .10], soil: [.9, .3, 0], grass: [1, .1, .12], gravel: [.3, 1.1, 0], rubble: [.25, 1.2, 0], rock: [.25, .8, 0], crust: [.3, .8, .5], ice: [.25, .15, .8], snow: [.7, 0, .75], mud: [1.2, .15, 0], water: [1.2, 0, 0], metal: [.2, .5, 0] }, s01 = v => clamp(v || 0, 0, 1);
const RUN = {
  cabin: { b: 'ship', q: ['hum', 'vent'], fn: (p, g) => { const v = p.v ?? 1; g[0] = .13 * v; g[1] = .10 * v; } },
  engine: { b: 'ship', q: ['engine', 'roar', 'whine'], lp: [0, 1, 0], fn: (p, g, r, f) => { const t = s01(p.throttle); g[0] = .10 + .75 * t; r[0] = .78 + .85 * t; g[1] = .62 * t * t; r[1] = .8 + .4 * t; f[1] = 380 + 3200 * t; g[2] = .012 + .085 * t; r[2] = .62 + 1.7 * t; if (p.idle === 0) { const k = Math.min(1, t * 20); g[0] *= k; g[2] *= k; } } },
  rush: { b: 'ship', q: ['rush', 'engine', 'geyser'], fn: (p, g, r) => { const k = s01(p.k), f = s01(p.f); g[0] = .60 * k * (.4 + .6 * f); r[0] = .55 + 1.0 * f; g[1] = .30 * k; r[1] = 1.05 + 1.1 * f; g[2] = 1.1 * s01(p.r); r[2] = .8 + .4 * s01(p.r); } },
  scoop: { b: 'ship', q: ['roar', 'rush'], fn: (p, g, r) => { const v = s01(p.v ?? 1); g[0] = .7 * v; r[0] = .8; g[1] = .35 * v; r[1] = 1.2 + .4 * v; } },
  suit: { b: 'helm', q: ['fan', 'heater', 'pump'], fn: (p, g, r) => { g[0] = .10 + .10 * s01(p.work); r[0] = 1 + .18 * s01(p.work); g[1] = .16 * s01(p.heat); g[2] = .20 * s01(p.cool); } },
  jet: { b: 'body', q: ['jet'], lp: [1], tau: .04, fn: (p, g, r, f) => { const v = s01(p.power ?? 1); g[0] = .95 * v; r[0] = .9 + .2 * v; f[0] = 700 + 4300 * v; } },
  wind: { b: 'sky', q: ['wind'], lp: [1], tau: .4, fn: (p, g, r, f) => { const v = s01(p.v); g[0] = 1.3 * v; r[0] = (.72 + .6 * v) * (p.pitch || 1); f[0] = 900 + 6000 * v; } },
  patter: { b: 'helm', q: ['grit', 'drops', 'vent'], tau: .4, fn: (p, g, r) => { g[0] = .55 * s01(p.grit); r[0] = .8 + .4 * s01(p.grit); g[1] = .75 * s01(p.rain); r[1] = p.big ? .72 : 1.5; g[2] = p.big ? 0 : .5 * s01(p.rain); r[2] = 1.7; } },
  drill: { b: 'body', q: ['drill', 'bite'], tau: .05, fn: (p, g, r) => { const l = s01(p.load), h = s01(p.hard); g[0] = .5 + .2 * l; r[0] = 1.18 - .30 * l + .04 * h; g[1] = (.35 + .75 * h) * l; r[1] = .62 + .85 * h; } },
  beam: { b: 'body', q: ['beam', 'weld'], tau: .04, fn: (p, g, r) => { const v = s01(p.on ?? 1), h = s01(p.heat); g[0] = .55 * v; r[0] = 1 + .45 * h; g[1] = .5 * v * (p.hit === 0 ? 0 : 1); r[1] = 1.1 + .3 * h; } },
  reel: { b: 'body', q: ['winch'], tau: .05, fn: (p, g, r) => { g[0] = .5; r[0] = 1.5 + 1.2 * s01(p.speed); } },
  weld: { b: 'room', q: ['weld'], tau: .02, fn: (p, g, r) => { g[0] = .75 * s01(p.v ?? 1); r[0] = 1; } },
  spray: { b: 'room', q: ['spray'], tau: .03, fn: (p, g, r) => { g[0] = .55 * s01(p.v ?? 1); r[0] = 1.12 - .24 * s01(p.wide); } },
  align: { b: 'room', q: ['align'], tau: .05, fn: (p, g, r) => { const n = s01(p.near); g[0] = .62 * n * n; r[0] = (.75 + .75 * n) * (1.25 - .55 * s01(p.size ?? .4)); } },
  hall: { b: 'room', q: ['hall'], tau: .5, fn: (p, g) => { g[0] = .16 * s01(p.v ?? 1); } },
  drone: { b: 'world', q: ['rotor', 'jets'], tau: .08, fn: (p, g, r) => { const s = s01(p.speed), a = p.air ?? 1; g[0] = a ? .55 : 0; r[0] = .85 + .45 * s; g[1] = a ? 0 : .5; r[1] = .8 + .6 * s; } },
  motor: { b: 'seat', q: ['motor', 'whine'], tau: .06, fn: (p, g, r) => { const s = s01(p.speed), l = s01(p.load); g[0] = Math.min(1, s * 12 + l * 3) * (.08 + .22 * l + .11 * s); r[0] = .42 + 2.3 * s; g[1] = .10 * s * (.4 + .6 * l); r[1] = .5 + 2.6 * s; } },
  wheels: { b: 'seat', q: ['rollSoft', 'rollHard', 'rollIce', 'skid', 'drops'], tau: .07, fn: (p, g, r) => { const s = s01(p.speed), K = WHEEL[p.kind] || WHEEL.dust, on1 = p.air ? 0 : Math.min(1, s * 14) * (.22 + .78 * s ** .7) * (1 + s01(p.bump) * .5), q = .62 + .85 * s; for (let i = 0; i < 3; i++) { g[i] = K[i] * .55 * on1; r[i] = q; } g[3] = p.air ? 0 : .36 * s01(p.slip) * Math.min(1, s * 6 + .3); r[3] = .75 + .5 * s; g[4] = p.kind === 'water' || p.kind === 'mud' ? .5 * on1 : 0; r[4] = 1 + s; } },
  winch: { b: 'seat', q: ['winch'], fn: (p, g, r) => { const l = s01(p.load); g[0] = .5 + .25 * l; r[0] = 1.1 - .3 * l; } },
  geyser: { b: 'quake', q: ['geyser'], tau: .4, fn: (p, g, r) => { g[0] = 1.2 * s01(p.v ?? 1); r[0] = .75 + .4 * s01(p.v ?? 1); } },
};
const eps = (a, b) => Math.abs(a - b) > .004 + .012 * Math.abs(b);
class Loop {
  constructor(name, d) { this.name = name; this.d = d; const n = d.q.length; this.g = new Float32Array(n); this.r = new Float32Array(n).fill(1); this.f = new Float32Array(n).fill(16000); this.G = new Float32Array(n); this.R = new Float32Array(n).fill(1); this.F = new Float32Array(n).fill(16000); this.p = NONE; this.t = -9; this.dirty = true; this.up = false; this.off = 0; this.vol = 1; this.V = -1; this.P = 0; LOOPS.add(this); need(d.q, true); }
  build() { if (!d0(this.d.q)) return false; const c = ctx, t = c.currentTime; this.o = G(0); this.pn = c.createStereoPanner ? c.createStereoPanner() : null; if (this.pn) this.o.connect(this.pn); (this.pn || this.o).connect(BUS[this.d.b]); this.V = 0; this.L = this.d.q.map((k, i) => { const B0 = BANK.get(k), s = c.createBufferSource(), g = G(0), m = B0.g[0]; s.buffer = B0.v[0]; s.loop = true; let h = s, f = null; if (this.d.lp?.[i]) { f = B('lowpass', 1000, .6); s.connect(f); h = f; } h.connect(g).connect(this.o); s.start(t, Math.random() * s.buffer.duration); this.G[i] = 0; this.R[i] = 1; return { s, g, f, m }; }); this.up = true; this.dirty = true; return true; }
  set(p) { if (this.off) return; if (p) this.p = p; this.dirty = true; if (ctx && ctx.currentTime - this.t > .045) this.apply(); }
  apply() { // at most about twenty times a second, and only what changed
    if (!ctx || !on && this.up || this.off || !this.up && !this.build()) return; const t = this.t = ctx.currentTime, p = this.p, tau = this.d.tau || .1; this.dirty = false; this.d.fn(p, this.g, this.r, this.f); let v = clamp(p.vol ?? 1, 0, 2), pan = p.pan || 0; const a = p.at; if (a) { const x = num(a, 0, 'x'), y = num(a, 1, 'y'), z = num(a, 2, 'z'), m = Math.hypot(x, y, z) || 1; pan = (x * ears.x + y * ears.y + z * ears.z) / m * Math.min(1, m) * .85; if (m > 1.5) v *= 1 / (1 + (m - 1.5) * .11); }
    if (eps(this.V, v)) { this.V = v; this.o.gain.setTargetAtTime(v, t, tau * .5); } if (this.pn && Math.abs(pan - this.P) > .02) { this.P = pan; this.pn.pan.setTargetAtTime(clamp(pan, -1, 1), t, .05); }
    for (let i = 0; i < this.L.length; i++) { const l = this.L[i]; if (eps(this.G[i], this.g[i])) { this.G[i] = this.g[i]; l.g.gain.setTargetAtTime(this.g[i] * l.m, t, tau); } if (eps(this.R[i], this.r[i])) { this.R[i] = this.r[i]; l.s.playbackRate.setTargetAtTime(clamp(this.r[i], .1, 4), t, tau * 1.3); } if (l.f && eps(this.F[i], this.f[i])) { this.F[i] = this.f[i]; l.f.frequency.setTargetAtTime(clamp(this.f[i], 60, 15000), t, tau); } }
  }
  stop(fade = .08) { if (this.off) return; this.off = 1; LOOPS.delete(this); if (!this.up) return; const t = ctx.currentTime; this.o.gain.cancelScheduledValues(t); this.o.gain.setTargetAtTime(0, t, fade); const e = t + fade * 6; for (const l of this.L) l.s.stop(e); this.L[0].s.onended = () => { (this.pn || this.o).disconnect(); this.L = null; }; }
}
const d0 = q => { for (const k of q) if (!BANK.has(k)) return false; return true; }, MUTE = { set() { }, stop() { }, up: false };
export function loop(name) { const d = Object.prototype.hasOwnProperty.call(RUN, name) ? RUN[name] : null; if (!d || !ctx) return MUTE; const l = new Loop(name, d); l.apply(); return l; }
export const pump = () => { if (!ctx) return; const t = ctx.currentTime; for (const l of LOOPS) if ((l.dirty || !l.up) && t - l.t > .045) { l.t = t; l.apply(); } };   // finishes what set() held back
export const live = () => [...LOOPS].filter(l => l.up && l.V > .01).map(l => l.name + ' ' + [...l.G].map(v => +v.toFixed(2)).join('/'));   // what is running now, for tests
export const names = () => ({ sfx: Object.keys(DEF), loops: Object.keys(RUN) });

// ---------- hands. [which, strength 0..1, milliseconds, then again after a pause: pause, strength, milliseconds]
const HAPTIC = {
  touch: ['r', .12, 10], press: ['r', .35, 18], denied: ['r', .5, 30, 90, .4, 30], on: ['r', .4, 18, 50, .3, 14], tab: ['r', .25, 14], target: ['r', .3, 20, 60, .2, 14], mark: ['r', .4, 25], warn: ['b', .7, 120, 90, .7, 120], danger: ['b', 1, 220, 100, 1, 220], success: ['r', .5, 60], discovery: ['b', .5, 70, 80, .7, 130],
  pickup: ['r', .3, 25], pickupHeavy: ['b', .55, 90], align: ['r', .14, 14], lockS: ['r', .7, 40], lockM: ['b', .85, 70, 60, .5, 40], lockL: ['b', 1, 130, 90, .7, 80], bolt: ['r', .55, 90], unfit: ['r', .5, 45], spray: ['r', .12, 20], weld: ['r', .22, 20], decal: ['r', .4, 30], door: ['b', .3, 160],
  jump: ['b', 1, 260], dropout: ['b', .8, 160], whoosh: ['b', .3, 90], gear: ['b', .35, 60], touchdown: ['b', .9, 180, 90, .4, 90], takeoff: ['b', .5, 350], bump: ['b', .9, 160],
  thud: ['b', .5, 60], jet: ['b', .16, 20], drill: ['r', .45, 30], split: ['r', 1, 130], fire: ['r', .9, 60], hit: ['r', 1, 70], reel: ['r', .14, 20], camera: ['r', .4, 18, 55, .3, 16], collect: ['r', .4, 60], equip: ['r', .4, 25],
  knock: ['b', .4, 50], hardland: ['b', 1, 200], bang: ['b', 1, 320], horn: ['r', .4, 120], switch: ['r', .4, 20], lever: ['r', .4, 25], impact: ['b', .6, 200],
}; let hands = null;
export const link = f => { hands = f; };   // f(which, strength, ms), given by sfx-game.js so that this file needs nothing from the game
export function haptic(name, k = 1) { const h = HAPTIC[name]; if (!h || !hands) return; hands(h[0], Math.min(1, h[1] * k), h[2]); if (h[3]) setTimeout(() => hands(h[0], Math.min(1, h[4] * k), h[5]), h[2] + h[3]); }
