// Fast flight: speed levels, and stars and worlds rushing past. Also the path every trip follows, so that it never cuts through a world.
import * as THREE from 'three';
import { S, P, PL, set, scene, cam, R, stars, sw, sol, head, hud, add, sub, mul, len, nrm, dot, rot, inv, clamp, smooth, upos, gnd, career, say, toastA, sound, persist, ctr, gals, glowM, stick, keys, menu, RS, PC, D } from './main.js';
import { extra } from './actions.js';
import { stat } from './parts.js';
import { fmtV } from './ui.js';
import { d as dg, u as un } from './hud.js';
const V3 = THREE.Vector3, C0 = 299792458, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// ---------- the path of a trip
// Every trip is flown around the world you leave and the world you reach: height above it changes smoothly, and you only move sideways once you are high enough.
const STILL = new THREE.Quaternion(), ZERO = [0, 0, 0], own = new Map();
const starBody = s => { let b = own.get(s); if (!b) { own.clear(); own.set(s, b = { n: s.sol ? 'Sun' : s.n, pos: ZERO, quat: STILL, R: s.hole ? s.hole.rs * 6 : s.star.R * RS, sun: 1, hole: s.hole }); } return b; };
let sB = null, sL = [];
export const solids = s => { if (s !== sB || !s) { sB = s; sL = s ? s.star || s.hole ? [...s.bodies, starBody(s)] : s.bodies : []; } return sL; };
function around(s, m) { let b = null, bd = 20; for (const o of solids(s)) { const q = len(sub(m, o.pos)) / o.R * (o.p ? .5 : 1); if (q < bd) { bd = q; b = o; } } return b; }
const slerp = (a, b, w, ax) => { const c = clamp(dot(a, b), -1, 1), t = Math.acos(c); if (t < 1e-7) return b; let s = sub(b, mul(a, c)); if (len(s) < 1e-4) s = ax; s = nrm(s); return add(mul(a, Math.cos(t * w)), mul(s, Math.sin(t * w))); };
const side = d => nrm(Math.abs(d[2]) < .9 ? [d[1], -d[0], 0] : [0, d[2], -d[1]]), gr = (b, n) => b.height ? b.ground(n) : b.sun ? 0 : b.R * .007;
export function plan(A, e, ts) { // fixed facts about a trip, worked out once at the start
  const a = S.att, CA = a || around(S.sys, A.m), CB = around(ts, e.m), o = { A, CA, CB, pA: a ? S.pB.slice() : CA ? rot(inv(CA.quat), sub(A.m, CA.pos)) : ZERO, same: !!CA && CA === CB };
  if (o.same) { const n0 = nrm(o.pA), v = rot(inv(CA.quat), sub(e.m, CA.pos)), n1 = nrm(v), th = Math.acos(clamp(dot(n0, n1), -1, 1)), R0 = CA.R, r0 = len(o.pA), r1 = len(v); let g = 0;
    if (CA.height && th * R0 > 30) { const n = clamp(Math.round(th * R0 / 4000), 8, 90); g = -1e9; for (let i = 0; i <= n; i++) g = Math.max(g, CA.ground(slerp(n0, n1, i / n, side(n0)))); }
    o.th = th; o.top = th * R0 < 30 ? Math.max(r0, r1) : Math.max(r0, r1, R0 + g + 300 + Math.min(th * R0 * .3, R0 * .8)); o.safe = [r0, r1].map(r => Math.max(R0 * .004 * Math.min(1, th * 40), R0 + g + 200 - r, 1)); o.len = Math.abs(o.top - r0) + Math.abs(o.top - r1) + th * R0; }
  else o.len = len(add(mul(sub(e.pc, A.pc), PC), sub(e.m, A.m)));
  return o;
}
const grow = (a, H, k) => a * (Math.pow(H / a + 1, k) - 1), lg = (x, a) => Math.log(x / a + 1);
// Where you are at s (0..1). Returns { pc, m, c: the body you fly around, r: position from it, half }
export function along(o, s, e) {
  const { A, CA, CB, a, b } = o, cA = CA ? CA.pos : A.m, a0 = CA ? rot(CA.quat, o.pA) : ZERO, r0 = len(a0);
  if (o.same) { const v = sub(e.m, cA), r1 = len(v), n0 = nrm(a0), n1 = nrm(v), H1 = Math.max(0, o.top - r0), H2 = Math.max(0, o.top - r1), l1 = lg(H1, a), l2 = lg(H2, b), q = l1 + l2 < 1e-6 ? .5 : l1 / (l1 + l2);
    const s0 = H1 < 1 ? 0 : q * Math.min(.96, lg(Math.min(o.safe[0], H1), a) / l1), s1 = H2 < 1 ? 1 : 1 - (1 - q) * Math.min(.96, lg(Math.min(o.safe[1], H2), b) / l2), r = s < q ? r0 + grow(a, H1, s / q) : r1 + grow(b, H2, (1 - s) / (1 - q || 1)), n = slerp(n0, n1, smooth(clamp((s - s0) / Math.max(s1 - s0, 1e-3), 0, 1)), side(n0)); const p = mul(n, r); return { pc: e.pc, m: add(cA, p), c: CA, r: p, half: s >= .5 }; }
  const cB = CB ? CB.pos : e.m, a1 = CB ? sub(e.m, cB) : ZERO, r1 = len(a1), sys = o.ts === o.from, G = add(mul(sub(e.pc, A.pc), PC), sub(cB, cA)), L = len(G) || 1, dir = mul(G, 1 / L), RA = CA?.R || 0, RB = CB?.R || 0;
  const rm = sys && RA && RB ? clamp(L * clamp(RA / (RA + RB), .02, .98), RA * 1.15, Math.max(RA * 1.15, L - RB * 1.15)) : L / 2, H1 = Math.abs(rm - r0), H2 = Math.abs(L - rm - r1), l1 = Math.max(lg(H1, a), .01), l2 = Math.max(lg(H2, b), .01), q = l1 / (l1 + l2), first = s < q;
  const C = first ? CA : CB, c = first ? cA : cB, n0 = nrm(first ? a0 : a1), rs = first ? r0 : r1, H = first ? H1 : H2, x = first ? grow(a, H1, s / q) : grow(b, H2, (1 - s) / (1 - q)), dr = first ? dir : mul(dir, -1), sg = (first ? rm : L - rm) < rs ? -1 : 1, r = rs + x * sg;
  let n = dr; if (C) { const k = Math.max(C.R * .04, (rs - C.R) * .3), X = Math.min(H, C.R * 4 + k * 6); n = slerp(n0, dr, smooth(clamp(lg(x, k) / lg(X, k), 0, 1)), side(n0)); }
  let p = mul(n, r); const Z = first ? o.from : o.ts;
  for (const w of solids(Z)) { if (w === CA && sys || w === CB && sys || w === C) continue; const v = sub(w.pos, c), k = dot(v, dr); if (k <= 0 || k >= L) continue; const f = sub(mul(dr, k), v), m = len(f), Rs = w.R * 1.6; if (m >= Rs) continue; const W = Math.min(w.R * 6, k * .95, (L - k) * .95), z = (dot(p, dr) - k) / W; if (Math.abs(z) < 1) p = add(p, mul(m > w.R * 1e-3 ? mul(f, 1 / m) : side(dr), (Rs - m) * (1 - z * z) ** 2)); }   // bend around anything in the way
  return { pc: first ? A.pc : e.pc, m: add(c, p), c: C, r: p, half: !first };
}
// Where to look on the way: while the target is still behind the world you leave, look over its edge, not down into the ground
export function look(o, w, d) {
  if (!w.c || w.half && !o.same || o.same && o.th < .1) return { d, hid: false }; const l = len(w.r), up = mul(w.r, 1 / l), c = dot(d, up), fade = o.same ? smooth(clamp((o.t - .2) / .3, 0, 1)) : 0, lo = Math.sin(-Math.acos(Math.min(1, w.c.R / l)) + .16) * (1 - fade) - fade; if (c >= lo) return { d, hid: false };
  let f = sub(d, mul(up, c)); if (len(f) < .02) f = side(up); f = nrm(f); return { d: add(mul(f, Math.sqrt(1 - lo * lo)), mul(up, lo)), hid: true, up };
}
export function pushOut(m, s) { // last guard: never inside a world
  for (const b of solids(s)) { const v = sub(m, b.pos), l = len(v); if (l > b.R * 1.02 + 3e4) continue; const n = nrm(v), g = b.R + (b.kind === 'gas' ? 1500 : gr(b, b.height ? rot(inv(b.quat), n) : n) + 2); if (l < g) { m = add(b.pos, mul(n, g)); W.pushed = (W.pushed || 0) + 1; } } return m;
}

// ---------- speed levels
// Named by their real speed: [short name, times the speed of light]
export const LEVELS = [['Cruise', 0], ['1× light', 1], ['100×', 100], ['10,000×', 1e4], ['1 million×', 1e6], ['100 million×', 1e8], ['1 billion×', 1e9], ['10 billion×', 1e10], ['1,000 trillion×', 1e15]];
const REACH = [2, 3, 5, 7, 8], BURN = [0, .25, .6, 1, 1.3, 1.6, 2, 2.6, 3.5];   // top level for each star drive in Career, and fuel a second
export const W = { lv: 0, last: 0, k: 0, v: 0, h: [0, 0, -1], eps: 0, trail: 0, amp: 0, acc: 0, cand: null, near: null };
export const top = () => career() ? REACH[PL.lv(P, 'drive')] : 8, pull = () => PL.SPEED[PL.lv(P, 'drive')];   // PL.tune() has already counted the ship's parts
const can = () => !gnd() && !S.auto && !S.ch;
export function level(n, quiet) {
  if (!can()) return; if (n > top()) { say('Star drive at its limit', 'lock', career() && PL.lv(P, 'drive') < 4 ? 'Upgrade it to go faster' : ''); sound.blip(200, .2, .1, 'square'); n = top(); if (n === W.lv) return; }
  n = clamp(n, 0, 8); if (n === W.lv) return; const up = n > W.lv; if (n > 0 && career() && P.fuel < 2) { say('Not enough fuel', 'fuel', 'Drill for hydrogen'); return; }
  if (n) W.last = n; W.lv = n; W.dirty = true; if (!quiet) { for (let i = toastA.length; i--;) if (toastA[i][1] === 'speed') toastA.splice(i, 1); say(LEVELS[n][0], 'speed', n ? fmtV(LEVELS[n][1] * C0) : 'Slows near worlds'); sound.blip(up ? 440 + n * 70 : 360 + n * 40, .16, .1, 'triangle'); } pulse(.35, 30);
}
export const toggle = () => W.lv ? level(0) : level(Math.min(top(), S.sys ? clamp(W.last, 1, 4) === W.last ? W.last : 2 : W.last > 4 ? W.last : 5));
export function drop(b, why = 'Dropped to cruise') { if (!W.lv) return; W.lv = 0; W.k = 0; W.v = 0; S.cv = Math.min(S.cv || 0, S.ref * .12); say(why, b?.sun ? 'sun' : b ? 'planet' : 'speed', b && why[0] === 'D' ? 'Close to ' + b.n : ''); sound.jump?.(0); pulse(.7, 120); }
function pulse(a, ms) { for (const o of ctr) o.gp?.hapticActuators?.[0]?.pulse?.(a, ms); }
const target = () => { const t = S.tgt; return t && (t.t === 'star' || t.t === 'hole') ? t : null; };

// How fast you may go here: slower close to a world on your path, and never into it
let cap = 1e40, room = 1e40, wall = null;
function limits(h) {
  cap = 1e40; room = 1e40; wall = null; W.near = null; let nt = 1e9; const gaze = W.gaze || h;
  for (const b of solids(S.sys)) {
    const v = sub(b.pos, S.m), l = len(v), k = dot(v, h), m = Math.sqrt(Math.max(0, l * l - k * k)), q = m / b.R, alt = Math.max(l - b.R - (b === S.att && b.height ? b.ground(nrm(S.pB)) : 0), 1), look = dot(v, gaze) > l * .994, stop = b.R * (b.hole ? 5 : b.sun ? 12 : b.rings ? 4 : 2.6);
    if (k > 0 && m < stop * .55) { const r = l < stop ? 0 : k - Math.sqrt(Math.max(0, stop * stop - m * m)); if (r < room) { room = r; wall = b; } cap = Math.min(cap, Math.max(r * 2.4, b.R * .5)); }
    cap = Math.min(cap, (k > 0 ? look ? 1.2 : 1.8 : 4) * (b.sun ? 2 : 1) * (1 + (q / 9) ** 2) * Math.max(alt, m * .7));
    if (k > 0 && q < 45 && !b.sun) { const t = k / b.R; if (t < nt) { nt = t; W.near = { b, v, k, m }; } }
  }
  if (!S.sys || W.v > PC * .01) { const t = target(), c = t || W.cand; if (c) { const v = mul(sub(t ? t.pc() : c.p, upos()), PC), l = len(v), k = dot(v, h), m = Math.sqrt(Math.max(0, l * l - k * k)), look = dot(v, gaze) > l * .994; if (k > 0 ? m < PC * 2 : l < PC * .5) { const hit = t && k > l * .9; cap = Math.min(cap, (hit ? 2 : look ? 2.2 : 14) * Math.max(l, PC * (hit ? 2e-3 : .012)) * (hit || look ? 1 : Math.max(1, W.v / PC / 3))); W.star = { v, k, m, hit }; } else W.star = null; } else W.star = null; } else W.star = null;
  if (!S.sys && W.lv === 8 && W.gn) { const i = W.gn.i * 3, p = upos(); cap = Math.min(cap, 4 * Math.max(Math.hypot(gals.p[i] - p[0], gals.p[i + 1] - p[1], gals.p[i + 2] - p[2]), gals.r[W.gn.i] * .5) * PC); }
}
export function speed(dt, a) { // called while flying by hand: your speed in m/s, or null for normal cruise
  if (!can()) { W.lv = 0; W.k = 0; } const go = W.lv > 0 && S.mv.z > .12; if (!go && W.k <= 0) { W.on = false; W.v = 0; return null; }
  W.on = true; const h = W.h = rot(S.q, [0, 0, -1]), was = W.k; W.k = clamp(W.k + (go ? dt * pull() ** .5 / 2.1 : -dt / .7), 0, 1); if (was < .28 && W.k >= .28 && go) { sound.jump?.(1); pulse(.8, 160); }
  if (W.k <= 0) { W.on = false; W.v = 0; S.cv = Math.min(S.cv, S.ref * .1); return null; } if (go) W.tv = LEVELS[W.lv][1] * C0 * Math.max(.1, Math.min(1, S.mv.z) ** 2) * (1 + S.boost * 2);
  limits(h); const e = smooth(clamp((W.k - .28) / .72, 0, 1)), vc = Math.min(Math.max(S.ref * .25, 5), W.tv), v = Math.min(Math.exp(Math.log(vc) + (Math.log(W.tv) - Math.log(vc)) * e), cap); W.v = Math.min(v, Math.max(W.v, vc) * Math.exp(dt * 14 * pull() ** .5));
  if (wall && room < wall.R * .3) { drop(wall, was < .3 && room <= 0 ? 'Point away from ' + wall.n : undefined); W.on = false; return null; } W.v = Math.min(W.v, room / dt * .5); if (career()) { P.fuel = Math.max(0, P.fuel - BURN[W.lv] * dt); W.used = (W.used || 0) + dt; if (P.fuel <= 0) { drop(null, 'Out of fuel'); return null; } }
  steer(dt, h); return W.v;
}
function steer(dt, h) { // drift sideways a little, without turning, so that real worlds and suns pass close by
  const s = W.star, n = W.near; let f, k, m, want; if (s && !n) { k = s.k; m = s.m; want = s.hit ? 0 : Math.min(PC * .03, m); f = sub(s.v, mul(h, k)); if (!s.hit && W.v > PC * 30) return; } else if (n) { k = n.k; m = n.m; want = S.tgt?.b === n.b && m < k * .06 ? 0 : n.b.R * (n.b.rings ? 5.5 : 3.4); if (m > n.b.R * 1.3 || !want) f = sub(n.v, mul(h, k)); else return; } else return;
  if (k <= 0 || m <= 0) return; const mv = clamp((m - want) / Math.max(k / W.v, .3), -W.v * .035, W.v * .035) * dt; if (S.att || !isFinite(mv)) return; S.m = add(S.m, mul(f, mv / m));
}

// ---------- the streaks: one draw call, the real stars drawn out along your motion
let mesh, buf, U, CAP = 3000, pend = 0, asked = 0, ref = null, rh = [0, 0, 0], limT = 0;
function build() {
  CAP = [2600, 3600, 6000][set.q] || 3200; buf = new THREE.InstancedInterleavedBuffer(new Float32Array(CAP * 5), 5); buf.setUsage(THREE.DynamicDrawUsage);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('sp', new THREE.InterleavedBufferAttribute(buf, 3, 0)); g.setAttribute('mc', new THREE.InterleavedBufferAttribute(buf, 2, 3)); g.instanceCount = 0;
  U = { off: { value: new V3() }, h: { value: new V3(0, 0, -1) }, trail: { value: 0 }, eps: { value: 0 }, lim: stars.u.lim, gain: { value: 0 }, pa: { value: .001 }, zone: { value: new V3(10, 40, 4) } };
  mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: `attribute vec3 sp;attribute vec2 mc;uniform vec3 off,h,zone;uniform float trail,eps,lim,gain,pa;varying vec3 vC;varying vec2 q;
void main(){vec3 p=sp-off;float d=max(length(p),1e-7),m=mc.x+5.*log2(d/10.)*.30103,al=dot(p,h),pr=length(p-h*al);
 float far=1.-smoothstep(zone.z-.9,zone.z,m),near=(1.-smoothstep(zone.x*.7,zone.x,pr))*(1.-smoothstep(zone.y*.7,zone.y,al)),vis=max(far,near);
 vec3 t=normalize(p+h*(trail+eps*d)),a=p/d;vec3 A=mat3(viewMatrix)*a,B=mat3(viewMatrix)*t,L=B-A;float ln=length(L);vec3 sd=cross(A,L);float sl=length(sd);
 float f=pow(10.,-.4*(m-lim)),s=clamp(1.5+pow(f,.24)*.62,1.8,46.),b=min(pow(f,.46)*.085,1.6),px=ln/pa;
 if(vis<.01||px<.8||sl<1e-7){gl_Position=vec4(2.,2.,2.,1.);vC=vec3(0.);q=vec2(0.);return;}
 float c=mc.y;vec3 k=c<0.?vec3(.55,.70,1.):c<.4?mix(vec3(.55,.70,1.),vec3(1.,.97,.93),c/.4):c<.9?mix(vec3(1.,.97,.93),vec3(1.,.78,.52),(c-.4)/.5):mix(vec3(1.,.78,.52),vec3(1.,.48,.24),min((c-.9)/.9,1.));
 float w=clamp(s*.42,1.15,5.5)*pa*mix(1.,.35,position.y);vC=k*(b*1.5+.05)*vis*gain*smoothstep(.8,7.,px)*(.45+.75*smoothstep(.1,.9,length(cross(a,h))));q=position.xy;
 vec3 v=mix(A,B,position.y)+sd/sl*w*position.x;gl_Position=projectionMatrix*vec4(v*100.,1.);gl_Position.z=gl_Position.w*.9999994;}`, fragmentShader: `precision mediump float;varying vec3 vC;varying vec2 q;void main(){float x=1.-q.x*q.x,y=1.-q.y;gl_FragColor=vec4(vC*x*x*y*sqrt(y),1.);}` }));
  mesh.frustumCulled = false; mesh.renderOrder = -3.5; mesh.visible = false; scene.add(mesh);
}
export function rush(m) { // the star worker answers: stars around the path ahead, plus the brightest in the sky
  pend = 0; buf.array.set(m.out.subarray(0, m.n * 5)); buf.clearUpdateRanges(); buf.addUpdateRange(0, m.n * 5); buf.needsUpdate = true; mesh.geometry.instanceCount = m.n; ref = m.p; U.zone.value.set(m.rad, m.len, m.lim); W.n = m.n;
  if (m.cand) { const c = W.cand, v = c && sub(c.p, upos()); if (!c || dot(v, W.h) < -.4 * Math.max(.05, W.v / PC) || len(v) > W.v / PC * 14) W.cand = m.cand; }
}
function ask(p, v) { // v: speed in parsecs a second
  const now = performance.now(), turn = dot(rh, W.h) < .9985; if (pend && now - asked < 2500 || now - asked < 110) return; const L = v > 3000 ? clamp(v * 5, 6e6, 1.2e8) : clamp(v * 3.2, 60, 3000); if (ref && !turn && !W.dirty && len(sub(p, ref)) < Math.max(L * .14, 1)) return;
  W.dirty = false; asked = now; rh = W.h.slice(); if (v > 3000) { galaxies(p, v); return; }
  pend = 1; sw.postMessage({ t: 'rush', p: add(p, mul(W.h, v * .12)), h: rh, len: L, back: Math.max(4, v * .5), rad: clamp(v * 1.1, 24, 500), lim: Math.min(stars.u.lim.value - 1, 6.8), cap: Math.round(CAP * Math.max(.7, S.gov ?? 1)), v });
}
function galaxies(p, v) { // between galaxies the same streaks are drawn from the galaxy map
  const G = gals.p, n = gals.r.length, a = buf.array, h = W.h, rad = clamp(v * 3, 3e6, 4e7), L = clamp(v * 5, 6e6, 1.2e8); let k = 0; for (let i = 0, j = 0; i < n && k < CAP; i++, j += 3) { const x = G[j] - p[0], y = G[j + 1] - p[1], z = G[j + 2] - p[2], al = x * h[0] + y * h[1] + z * h[2]; if (al < -rad * .4 || al > L || x * x + y * y + z * z - al * al > rad * rad) continue; const w = k * 5; a[w] = x; a[w + 1] = y; a[w + 2] = z; a[w + 3] = -24.5; a[w + 4] = (i * 7 % 10) * .11; k++; }
  buf.clearUpdateRanges(); buf.addUpdateRange(0, k * 5); buf.needsUpdate = true; mesh.geometry.instanceCount = k; ref = p.slice(); U.zone.value.set(rad, L, -99); W.n = k; W.cand = null;
}
export const selStep = () => { const v = S.auto || W.on ? Math.min(W.v, 1e30) / PC : 0; return v > .02 ? v * .3 : 0; };   // do not reload the sky for every tiny step at high speed

// ---------- each frame
const TINT = { Earth: [.45, .65, 1], Mars: [1, .55, .32], Jupiter: [1, .82, .62], Saturn: [1, .88, .62], Uranus: [.6, .95, 1], Neptune: [.35, .55, 1], Venus: [1, .92, .7], Titan: [1, .7, .3], Io: [1, .9, .45], Sun: [1, .9, .75] };
const pass = new WeakMap(); let pv = 0, lamp = 0, lampOn = false, tap = { t: 9, d: 0, rest: 1 }, saved = 0; const HQ = new THREE.Quaternion(), lp = [0, 0, 1], TC = new THREE.Color();
export function init() {
  set.streaks ??= .7; build();
  const base = stars.set.bind(stars); stars.set = m => { const l = stars.u.lim.value; base(m); limT = m.lim; if (stars.n && Math.abs(l - m.lim) < 3) stars.u.lim.value = l; };   // brightness follows a new selection smoothly
  addEventListener('keydown', e => { if (e.repeat || menu.mesh.visible || e.ctrlKey || e.metaKey || e.altKey) return; const n = /^Digit([1-9])$/.exec(e.code); if (n) level(+n[1] - 1); else if (e.code === 'Equal' || e.code === 'NumpadAdd') level(W.lv + 1); else if (e.code === 'Minus' || e.code === 'NumpadSubtract') level(W.lv - 1); else if (e.code === 'KeyX' || e.code === 'Escape' && (S.trip || W.lv)) { if (S.trip) S.trip.stop(); else level(0); e.stopImmediatePropagation(); } }, true);
  // The older console has no place for these keys, so add them to its row. A console that already lists 'warp' is left alone.
  const pads = hud.setPads?.bind(hud), key = (k, short) => { const q = extra.get(k)(); return q && { k: 'w' + k, parts: ['icon:' + q.icon, ...(short ? [] : [q.label])], on: q.on, f: () => { sound.blip(); q.f(); } }; };
  if (pads) hud.setPads = (L, mode) => { if (L && mode === 'ship' && L[0]?.parts && !L.some(q => q.k === 'mx') && !L.some(q => /warp/.test(q.k))) { if (S.trip) L = [L[0], key('warp')]; else if (can() && W.lv) L = [L[0], key('warpDown', 1), key('warp'), key('warpUp', 1), L.find(q => q.k === 'go')].filter(Boolean); else if (can()) { L = L.slice(); if (L.length > 5) L = L.filter(q => q.k !== 'ak'); L.splice(1, 0, key('warp')); } } pads(L, mode); };
  const act = (k, icon, label, f, o) => ({ k, icon, label, f, ...o });
  extra.set('warp', () => S.trip ? act('warp', 'x', 'Stop', () => S.trip?.stop(), { warn: true }) : !can() ? null : act('warp', 'speed', W.lv ? LEVELS[W.lv][0] : 'Fast', toggle, { on: W.lv > 0, frac: W.lv / 8, value: W.lv ? null : [un(LEVELS[Math.min(top(), S.sys ? W.last >= 1 && W.last <= 4 ? W.last : 2 : W.last > 4 ? W.last : 5)][0])] }));
  extra.set('warpUp', () => can() ? act('warpUp', 'in', 'Faster', () => level(W.lv + 1), { off: W.lv >= top(), frac: W.lv / 8 }) : null);
  extra.set('warpDown', () => can() ? act('warpDown', 'out', 'Slower', () => level(W.lv - 1), { off: !W.lv, frac: W.lv / 8 }) : null);
}
export function input(dt, xr) { // push the stick fully forward twice for faster, back twice for slower
  if (!can()) return; const y = xr ? S.mv.z : stick.y; tap.t += dt; if (Math.abs(y) < .35) tap.rest = 1; else if (Math.abs(y) > .9 && tap.rest) { tap.rest = 0; const d = Math.sign(y), low = S.att && S.ref < S.att.R * .02; if (tap.t < .42 && tap.d === d && !low) { tap.t = 9; level(W.lv + d); } else { tap.t = 0; tap.d = d; } }
}
export function step(dt, xr, time) {
  const w = gnd(); if (w) { W.lv = 0; W.k = 0; W.on = false; } if (S.auto) { W.on = false; W.lv = 0; W.k = 0; W.v = S.v; W.h = S.auto.h || W.h; } else if (!W.on) { W.v = S.mode === 'fly' ? S.v : 0; if (S.wd) W.h = rot(S.q, S.wd); } if (W.used > 5) { W.used = 0; persist(); }
  const hq = cam.getWorldQuaternion(HQ); W.gaze = rot(hq, [0, 0, -1]); const v = W.v, vp = v / PC, p = upos(); S.fast = (W.on || S.auto) && vp > .15;
  if (limT) stars.u.lim.value += (limT - stars.u.lim.value) * Math.min(1, dt * 5);
  // how strongly the sky stretches
  const lv = Math.log10(Math.max(v, 1)), a = dt > 0 ? clamp((Math.log(Math.max(v, 1)) - pv) / dt, -20, 20) : 0; pv = Math.log(Math.max(v, 1)); W.acc += (a - W.acc) * Math.min(1, dt * 7);
  const act = W.on || S.auto, k = act ? sm(7.4, 10.2, lv) : 0, charge = W.on && W.lv ? sm(0, .28, W.k) * (1 - k) : 0, want = k * (.10 + .014 * clamp(lv - 8.5, 0, 9) + .042 * clamp(W.acc, 0, 9)) + charge * .02; W.eps += (Math.min(want, .6) - W.eps) * Math.min(1, dt * (want > W.eps ? 7 : 4.5));
  const tr = act || vp > .05 ? vp * .26 : 0; W.trail += (tr - W.trail) * Math.min(1, dt * 9); const am = set.streaks ?? .7, show = am > .01 && !w && (W.eps > .0015 || W.trail > .004);
  if (W.lv || S.auto || vp > .02) ask(p, Math.max(vp, W.on ? 0 : 0)); mesh.visible = show && !!ref && stars.u.gain.value > .01;
  if (mesh.visible) { U.off.value.set(p[0] - ref[0], p[1] - ref[1], p[2] - ref[2]); U.h.value.set(...W.h); U.trail.value = W.trail; U.eps.value = W.eps * (xr ? .85 : 1) * (.4 + .85 * am); U.gain.value = stars.u.gain.value * am * 2.1; stars.u.gain.value *= 1 - .6 * Math.min(1, W.eps * 5) * Math.min(1, am * 1.5); U.pa.value = xr ? .0013 : cam.fov * D / innerHeight; }
  if (W.lv === 8 && gals && (W.gt = (W.gt || 0) + dt) > .12) { W.gt = 0; W.gn = gals.scan(p); }
  const c = act && !S.sys && W.cand; if (c) { const q = sub(c.p, p), l = len(q), g = clamp(.10 / l, 0, 1), G = glowM.material.uniforms; if (g > .12) { glowM.visible = true; G.d.value.set(q[0] / l, q[1] / l, q[2] / l); G.s.value = .02 + .17 * g; G.disc.value = 0; G.a.value = sm(.12, .4, g); G.col.value.set(...c.rgb); } }   // a star that passes close shows as a sun
  flybys(dt, w, act);
  sound.warp?.(w ? 0 : act ? Math.max(k * .8, charge) : 0, clamp(lv / 25, 0, 1), W.shake || 0); if (act && xr) { W.hz = (W.hz || 0) + dt; const r = Math.max(charge * .35, clamp(W.acc / 14, 0, .35) * k, W.shake || 0); if (W.hz > .09 && r > .04) { W.hz = 0; pulse(clamp(r, 0, .8), 60); } }
}
function flybys(dt, w, act) { // worlds and suns whip past: a rumble, a pulse, and their light across the cockpit
  let best = 0, bv = null, col = null, shake = 0; if (act && !w) { for (const b of solids(S.sys)) { const v = sub(b.pos, S.m), l = len(v), k = dot(v, W.h) / l, a = clamp(b.R / l, 0, 1); if (a > .003) { const ph = b.sun ? 1 : .15 + .85 * clamp(.5 - .5 * dot(nrm(b.pos), mul(v, -1 / l)) , 0, 1), q = a * ph; if (q > best) { best = q; bv = mul(v, 1 / l); col = TINT[b.n] || (b.sun ? S.sys.col : b.tint) || [.9, .92, 1]; } if (W.v > 3e6) shake = Math.max(shake, a * 1.6 * sm(-.2, .5, 1 - Math.abs(k))); if (pass.get(b) > 0 && k <= 0 && a > .018 && W.v > b.R * .8) whoosh(clamp(a * 3 + .25, 0, 1), dot(v, rot(S.q, [1, 0, 0])) / l, b); } pass.set(b, k); }
    const c = W.cand; if (c && !best) { const v = sub(c.p, upos()), l = len(v), k = dot(v, W.h) / l, a = clamp(.02 / l, 0, 1); if (a > .01) { best = a * .6; bv = mul(v, 1 / l); col = c.rgb; shake = a * .4 * (1 - Math.abs(k)); if (c.k > 0 && k <= 0 && a > .05) whoosh(clamp(a + .2, 0, 1), dot(v, rot(S.q, [1, 0, 0])) / l); } c.k = k; } }
  W.shake = (W.shake || 0) + (clamp(shake, 0, .7) - (W.shake || 0)) * Math.min(1, dt * 12); lamp += ((bv ? Math.min(1, Math.sqrt(best) * 1.5) : 0) - lamp) * Math.min(1, dt * 14);
  if (w) { if (lampOn) { lampOn = false; lamp = 0; head.position.set(0, .3, 0); head.target.position.set(0, -.12, -4); head.color.set(0xffeccf); head.angle = .42; } return; }
  if (lamp > .01) { lampOn = true; if (bv) { const q = rot(inv(S.q), bv); lp[0] = q[0]; lp[1] = q[1]; lp[2] = q[2]; TC.setRGB(...col); head.color.lerp(TC, .3); } head.position.set(lp[0] * 5, lp[1] * 5 + .3, lp[2] * 5); head.target.position.set(0, -.5, -.3); head.angle = .5; head.intensity = lamp * 260; } else if (lampOn) head.intensity = 0;
}
function whoosh(a, pan, b) { sound.whoosh?.(a, clamp(pan, -1, 1)); pulse(clamp(a, .2, 1), 90 + a * 160); W.passed = (W.passed || 0) + 1; W.lastPass = b?.n || 'star'; }
export const hits = () => [];
