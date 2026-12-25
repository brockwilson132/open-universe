// All sound is synthesised, so there is nothing to download.
let ctx, master, eng, wind, pad, on = true;
export const sound = {
  start() { if (ctx) { ctx.resume(); return; } try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    master = ctx.createGain(); master.gain.value = on ? .55 : 0; master.connect(ctx.destination);
    const nb = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = nb.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .1; d[i] = l; }
    const noise = (f, q, type) => { const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(master); s.start(); return { b, g }; };
    eng = noise(90, 1.5, 'lowpass'); wind = noise(420, .8, 'bandpass');
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 42; const of = ctx.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 130; og.gain.value = 0; o.connect(of).connect(og).connect(master); o.start(); eng.o = o; eng.og = og;
    pad = ctx.createGain(); pad.gain.value = .05; pad.connect(master); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.connect(pad);
    for (const [f, a] of [[55, .5], [82.4, .4], [110.3, .3], [164.6, .22], [220.5, .12]]) { const p = ctx.createOscillator(), g = ctx.createGain(), lf = ctx.createOscillator(), lg = ctx.createGain(); p.type = 'sine'; p.frequency.value = f; g.gain.value = a * .5; lf.frequency.value = .03 + Math.random() * .06; lg.gain.value = a * .45; lf.connect(lg).connect(g.gain); p.connect(g).connect(lp); p.start(); lf.start(); }
  },
  set(speed, air, walking) { if (!ctx) return; const t = ctx.currentTime; eng.g.gain.setTargetAtTime(walking ? 0 : .25 + speed * .9, t, .15); eng.b.frequency.setTargetAtTime(80 + speed * 420, t, .15); eng.og.gain.setTargetAtTime(walking ? 0 : .015 + speed * .07, t, .15); eng.o.frequency.setTargetAtTime(38 + speed * 46, t, .2); wind.g.gain.setTargetAtTime(air, t, .4); wind.b.frequency.setTargetAtTime(330 + 160 * Math.sin(t * .4) + 90 * Math.sin(t * 1.1), t, .3); },
  blip(f = 660, d = .09, v = .12, type = 'sine') { if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.blip(f, .5, .12), i * 95)); },
  step() { if (!ctx) return; const s = ctx.createBufferSource(), n = ctx.sampleRate * .09, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; s.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420 + Math.random() * 200; const g = ctx.createGain(); g.gain.value = .16; s.connect(f).connect(g).connect(master); s.start(); },
  toggle() { on = !on; if (master) master.gain.value = on ? .55 : 0; return on; }, get on() { return on; }, suspend() { ctx?.suspend(); }
};
