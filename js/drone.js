// The scout drone: thrown from the hand, it flies ahead, follows, circles, lights the dark, finds things and shows what it sees.
import * as THREE from 'three';
import { S, P, set, career, R, rig, cam, scene, head, hud, ctr, gnd, say, sound, buzz, nrm, len, add, sub, mul, dot, rot, inv, clamp, lookQ, persist, dirLL, SITES, save } from './main.js';
import { fit } from './parts.js';
import { Key, arcRow } from './kit.js';
import { Label, d as D_, u as U, W, AM, RD, sph } from './hud.js';
import { fmtD } from './ui.js';
import { light } from './bodies.js';
import * as DEP from './deposits.js';
import { extra } from './actions.js';
import { DRONE, assemble } from './toolparts.js';
import { ENV, dispose } from './toolkit.js';
import { st, painted, grain, airOf, groundAt, pin, G, equip, tool } from './gear.js';
const V3 = THREE.Vector3, QT = THREE.Quaternion, M4 = THREE.Matrix4, dv = n => st.drone[n] || 0, rnd = (a = 1) => (Math.random() - .5) * a;
const MODES = [['follow', 'foot', 'Follow'], ['ahead', 'up', 'Ahead'], ['circle', 'planet', 'Circle']];
export const D = { on: 0, mode: 'follow', p: null, v: [0, 0, 0], b: null, q: new QT(), bat: 1, g: null, u: null, a: 0, lamp: true, at: null, home: false, view: false, t: 0, spin: 0, seen: new Set(), cells: 0, thrust: 0 };   // on: 0 packed away, 1 flying
export const owns = () => !career() || !!fit('drone').frame;
const lift = b => { const a = b.atm ? b.atm.p ?? .3 : 0, r = dv('rotor'); return r && a >= (dv('dense') ? .08 : .004); };   // do the fitted blades find enough air here
const endur = b => dv('rotor') && !lift(b) ? 70 : 240 * (1 + dv('time')) * (b.g > 8 ? .8 : 1);   // seconds. Without air for the blades it runs on its small reserve jets
const top = b => (lift(b) ? 12 : 9) * (1 + dv('fly') * (dv('dense') && !lift(b) ? 0 : 1));

// ---------- a small camera: the drone's view, and the pictures you take
class Eye {
  constructor(w, h) { this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType }); this.rt.texture.internalFormat = 'RGBA8'; this.rt.texture.colorSpace = THREE.SRGBColorSpace; this.rt.isXRRenderTarget = true; this.c = new THREE.PerspectiveCamera(62, w / h, .05, 1e15); this.calls = this.tris = 0; }   // the same color path as the screen, so no material has to be built twice
  render(p, q, all) { // all: with sky, stars and everything; else only the ground, what stands on it, and the sky's color
    const c = this.c, I = R.info.render, a = I.calls, t = I.triangles, xr = R.xr.enabled, old = R.getRenderTarget(), hid = []; c.position.copy(p); c.quaternion.copy(q); c.updateMatrixWorld(true); if (all) { c.layers.set(0); c.layers.enable(3); for (const o of rig.children) if (o.visible && o !== head && o !== head.target) { o.visible = false; hid.push(o); } } else { c.far = 2.5e4; c.updateProjectionMatrix(); c.layers.set(3); c.layers.enable(5); scene.traverse(o => { if (o.isLight) o.layers.enable(5); }); const b = S.att; b?.sky?.layers.enable(5); b?.cloud?.layers.enable(5); }
    R.xr.enabled = false; R.setRenderTarget(this.rt); R.clear(); R.render(scene, c); R.setRenderTarget(old); R.xr.enabled = xr; for (const o of hid) o.visible = true; this.calls = I.calls - a; this.tris = I.triangles - t;
  }
}
let film = null, mon = null;
export async function shoot(p, q, own) { // one picture, returned as a small image for the journal
  const w = 400, h = 250; film ??= new Eye(w, h); film.c.fov = 55; film.c.updateProjectionMatrix(); const vis = D.g?.visible; if (own && D.g) D.g.visible = false; film.render(p, q, true); if (own && D.g) D.g.visible = vis; const px = new Uint8Array(w * h * 4); try { await R.readRenderTargetPixelsAsync(film.rt, 0, 0, w, h, px); } catch { R.readRenderTargetPixels(film.rt, 0, 0, w, h, px); }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), im = c.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; c.putImageData(im, 0, 0); show(film.rt.texture, 3); return cv.toDataURL('image/jpeg', .74);
}

// ---------- the floating pane and the keys under it
let pane = null, keys = [], bar = null, info = null, still = 0;
function build() {
  bar = new THREE.Group(); rig.add(bar); keys = [0, 1, 2, 3].map(() => new Key(bar, { h: .060, ord: 84 }));
  pane = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1, 20, 1), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, a: { value: 1 } }, vertexShader: 'varying vec2 q;void main(){q=uv;vec3 p=position;p.z+=p.x*p.x*.10;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'precision highp float;varying vec2 q;uniform sampler2D t;uniform float a;void main(){vec2 p=(q-.5)*vec2(1.6,1.),e=abs(p)-vec2(.76,.46);float d=length(max(e,0.))+min(max(e.x,e.y),0.)-.04;if(d>0.)discard;vec3 c=texture2D(t,q).rgb;float w=fwidth(d);c=mix(c,vec3(.74,.97,.90),smoothstep(-2.5*w,-1.2*w,d)*.8);vec2 r=abs(p);float x=step(min(r.x,r.y),w*.8)*step(max(r.x,r.y),.035)*step(.012,max(r.x,r.y));c=mix(c,vec3(1.),x*.8);gl_FragColor=vec4(c,a);}' })); pane.frustumCulled = false; pane.renderOrder = 78; pane.visible = false; rig.add(pane); info = new Label(rig, .018, { ord: 86 }); info.show(false);
}
function show(tex, sec) { if (!pane) build(); pane.material.uniforms.t.value = tex; still = sec; }
function place(xr) { // left of the middle, clear of the ring and the arms
  const par = xr ? rig : cam; for (const o of [pane, bar, info.m]) if (o.parent !== par) par.add(o); const fy = xr ? (hud.fy || 0) : 0, po = hud.port, half = cam.fov / 2, az = xr ? -31 : po ? 0 : -(hud.hh || 40) + 19, el = xr ? 2 : po ? half - 17 : half - 17, r = .85, w = xr ? .235 : po ? .22 : .235, A = az - fy * 57.2958; pane.position.set(...sph(A, el, r)); pane.scale.setScalar(w); if (xr) pane.quaternion.setFromRotationMatrix(LK.lookAt(ZERO, pane.position, UP)); else pane.quaternion.identity(); info.at(sph(A, el - Math.atan(w * .60 / r) * 57.3 - (po ? .4 : .2), r), po ? .016 : .0165);
}
export function view(v = !D.view) { D.view = v && D.on === 1; D.t = 0; if (D.on && !G.foot && S.mode === 'fly') D.view = false; sound.blip(v ? 900 : 500, .08); }
export function eye() { const b = S.att, w = rot(b.quat, sub(D.p, S.pB)), q = b.quat.clone().multiply(D.look || D.q), f = new V3(0, -.006, -.15).applyQuaternion(b.quat.clone().multiply(D.q)); return [new V3(...w).add(f), q]; }

// ---------- launch, orders, recall
export function refit() { if (D.g) { dispose(D.g); D.g = null; } }
export function launch(v) {
  const b = S.att; if (!gnd() || !b?.height || D.on) return; if (!owns()) { say('Build the drone in the workshop first', 'drone'); return; } if (D.bat < .12) { say('The drone is charging', 'bolt', Math.round(D.bat * 100) + '%'); return; }
  D.g ??= painted(assemble(DRONE), 'drone'); D.g.traverse(o => o.isMesh && o.layers.enable(3)); D.u = D.g.userData.u; b.group.add(D.g); D.b = b; const f = v || rot(S.qB, [0, .25, -.97]), up = nrm(S.pB); D.p = add(S.pB, add(mul(f, .55), mul(up, -.25))); D.v = add(mul(f, 3.2), mul(up, 1.4 + b.g * .12)); D.q.copy(S.qB); D.on = 1; D.home = false; D.at = null; D.mode = 'follow'; D.cells = 0; D.air = 0; sound.blip(300, .5, .12, 'triangle'); buzz(.8, 90);
  if (dv('rotor') && !lift(b)) say('No air for the blades', 'drone', 'Reserve jets: ' + Math.round(endur(b) * D.bat) + ' s'); else say('Drone away', 'drone', Math.round(endur(b) * D.bat / 60 * 10) / 10 + ' min');
}
export function recall() { if (!D.on) return; D.home = true; D.back = 0; D.at = null; sound.blip(760, .12); }
export const toggle = () => D.on ? D.home ? pack() : recall() : launch();
function pack(quiet) { D.g?.removeFromParent(); D.on = 0; D.view = D.home = false; D.p = null; if (!quiet) { sound.blip(420, .15); buzz(.5, 50); } G.key = ''; }
export function trigger(aim) { if (!D.on) launch(aim?.v); else if (D.home) return; else if (aim?.h) { D.mode = 'go'; D.at = aim.h.p; sound.blip(1000, .08); buzz(.4, 30); say('Drone sent', 'drone', fmtD(len(sub(D.at, S.pB)))); } else recall(); }
const next = () => { const i = MODES.findIndex(m => m[0] === D.mode); D.mode = MODES[(i + 1) % 3][0]; D.at = null; D.home = false; D.hd = rot(S.qB, [0, 0, -1]); };

// ---------- flight
function want(b, up) { // where it would like to be
  const P0 = S.pB, f0 = rot(S.qB, [0, 0, -1]), h = v => nrm(sub(v, mul(up, dot(v, up)))); let f = h(f0); const r = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]], over = (p, m) => { const n = nrm(p); return mul(n, b.R + b.ground(n) + m); };
  if (D.home) return add(P0, add(mul(f, .7), mul(up, -.25))); if (D.mode === 'follow') { const p = add(P0, add(mul(f, 3.1), mul(r, 1.25))), g = over(p, 1.9); return len(g) > len(add(p, mul(up, .15))) ? g : add(p, mul(up, .15)); }
  if (D.mode === 'ahead') { D.hd = h(S.v > .5 || !D.hd ? f0 : D.hd); return over(add(P0, mul(D.hd, S.mode === 'drive' ? 45 : 24)), 7); } if (D.mode === 'circle') { D.a += D.dt * top(b) * .55 / 13; const e = nrm([up[1], -up[0], 1e-6]), n = [e[1] * up[2] - e[2] * up[1], e[2] * up[0] - e[0] * up[2], e[0] * up[1] - e[1] * up[0]]; return over(add(P0, add(mul(e, Math.cos(D.a) * 13), mul(n, Math.sin(D.a) * 13))), 5); }
  return over(D.at || D.p, 4);
}
function fly(dt, b) {
  D.dt = dt; const up = nrm(D.p), T = want(b, up), to = sub(T, D.p), l = len(to), vm = top(b) * (D.home ? 1 + Math.min(5, (D.back += dt) * .5) : l > 60 ? 1.6 : 1), wv = mul(to, Math.min(vm, l * 1.4) / Math.max(l, 1e-4)), own = lift(b), ac = own ? 9 : 6 + b.g * .2, need = sub(wv, D.v), nl = len(need), acc = mul(need, Math.min(ac, nl * 4) / Math.max(nl, 1e-4)); D.air += dt;
  D.v = add(D.v, mul(acc, dt)); D.p = add(D.p, mul(D.v, dt)); const n = nrm(D.p), g = b.R + b.ground(n) + .55; if (len(D.p) < g) { D.p = mul(n, g); D.v = add(D.v, mul(n, Math.max(0, -dot(D.v, n)) + .4)); }
  // blades lean into the motion; jets keep it level and fire in short pulses
  const lean = own ? nrm(add(mul(up, Math.max(b.g, 2.5)), acc)) : nrm(add(mul(up, 16), acc)), pv = sub(S.pB, D.p), hv = sub(D.v, mul(up, dot(D.v, up))); let f = D.mode === 'circle' && !D.home ? pv : D.mode === 'follow' || len(hv) < .8 ? D.mode === 'go' ? rot(D.q, [0, 0, -1]) : D.mode === 'ahead' ? D.hd || hv : rot(S.qB, [0, 0, -1]) : hv; f = sub(f, mul(lean, dot(f, lean))); if (len(f) < 1e-3) f = rot(D.q, [0, 0, -1]); D.q.slerp(lookQ(nrm(f), lean), 1 - Math.exp(-dt * 4)); const flat = sub(f, mul(up, dot(f, up))), cam0 = lookQ(nrm(add(nrm(flat), mul(up, D.mode === 'follow' ? -.12 : -.42))), up); D.look ? D.look.slerp(cam0, 1 - Math.exp(-dt * 3)) : D.look = cam0;
  if (!own) { D.thrust += dt * (3 + b.g * 2.2 + nl * 1.2); while (D.thrust > 1) { D.thrust--; const m = [[-.172, -.150], [.172, -.150], [-.172, .150], [.172, .150]][Math.random() * 4 | 0], pp = add(D.p, rot(D.q, [m[0], -.03, m[1]])); if (len(sub(pp, S.pB)) < 120) grain(5, pp, add(D.v, add(mul(up, -2.6 - Math.random()), [rnd(.5), rnd(.5), rnd(.5)])), [.80, .87, .95], .022, .28, -1e9, .22); } }
  else { const h = len(D.p) - b.R - b.ground(n), a = airOf(b); if (h < 3 && b.sea === undefined && Math.random() < dt * 10 * a) grain(1, groundAt(b, add(D.p, [rnd(1.4), rnd(1.4), rnd(1.4)])), add(mul(up, .3), [rnd(2), rnd(2), rnd(2)]), [.55, .42, .30], .12, 1.6, -1e9, .07); }
  D.spin += dt * (own ? 46 : 0); D.u.uSpin.value = D.spin; D.g.position.set(...D.p); D.g.quaternion.copy(D.q); const away = len(sub(D.p, S.pB)); D.bat = Math.max(0, D.bat - dt / endur(b)); if (D.bat < .10 && !D.home) { say('Drone battery low', 'drone', 'It is coming back'); recall(); }
  if (D.home && (away < 1.35 || D.back > 14 || D.bat <= 0)) { pack(); return; } if (away > 1500 && !D.home) recall(); if (D.air > .3 && Math.random() < dt * (own ? 7 : 4) && away < 40) sound.blip(own ? 150 + len(D.v) * 8 + rnd(16) : 1900 + rnd(500), own ? .16 : .035, (own ? .020 : .012) / (1 + away * .08), own ? 'sawtooth' : 'triangle');
}

// ---------- looking for things
function seek(b) { // twice a second is plenty: the map squares are worked out once and remembered
  D.sk = (D.sk || 0) - D.dt; if (D.sk > 0) return; D.sk = .5; const R0 = dv('ore') ? 150 : dv('find') ? 100 : 34; for (const o of DEP.around(b, D.p, R0)) { const k = b.n + o.key; if (D.seen.has(k)) continue; D.seen.add(k); if (dv('ore')) { pin(b, o); found(o.ore.n, 'gem', o.p); } else found(o.size === 'small' ? 'Loose sample' : 'Something in the ground', 'gem', o.p); break; }
  if (dv('radio') && Math.random() < .4) { let best = null, bd = 6e4; const t = (p, nm) => { const l = len(sub(p, S.pB)); if (l > 120 && l < bd && !D.seen.has(nm)) { bd = l; best = [p, nm]; } }; if (b.sys.sol) for (const s of SITES) if (s.b === b.n && s.m) t(mul(dirLL(s.lat, s.lon), b.R), s.n.split(',')[0]); for (const q of P.beacons) if (q.b === b.n) t(mul(q.d, b.R), 'Beacon ' + (P.beacons.indexOf(q) + 1)); if (best) { D.seen.add(best[1]); found('Signal: ' + best[1], 'sound', groundAt(b, best[0])); } }
}
function found(t, i, p) { say(t, i, fmtD(len(sub(p, S.pB))) + ' away'); sound.blip(1180, .2, .1); buzz(.6, 60); if (!S.way || len(sub(S.way, S.pB)) < 5) S.way = p; }

// ---------- every frame
export function init() {
  build(); extra.set('drone', () => gnd() ? { k: 'drone', icon: 'drone', label: D.on ? D.home ? 'Pack' : 'Recall' : 'Drone', f: toggle, on: D.on === 1, off: !owns(), value: [D_(Math.round(D.bat * 100)), U('%')], frac: D.bat, warn: D.on === 1 && D.bat < .2 } : null);
  extra.set('dronemode', () => D.on && !D.home ? { k: 'dronemode', icon: mode()[1], label: mode()[2], f: next } : null); extra.set('droneview', () => D.on ? { k: 'droneview', icon: 'eye', label: 'View', f: () => view(), on: D.view } : null); extra.set('dronelamp', () => D.on ? { k: 'dronelamp', icon: 'lamp', label: 'Lamp', f: () => { D.lamp = !D.lamp; }, on: D.lamp } : null);
}
const mode = () => MODES.find(m => m[0] === D.mode) || ['go', 'mark', 'Holding'];
export function input() { }
export function step(dt, xr) {
  const b = S.att; if (D.on && (!gnd() || b !== D.b || S.auto || !b.height)) pack(true); if (!D.on) D.bat = Math.min(1, D.bat + dt / 60); else { D.g || (D.on = 0, launch()); if (D.on) fly(dt, b); if (D.on) seek(b); }
  if (D.on && D.lamp && S.lampK > .01 && len(sub(D.p, S.pB)) < 400 && (D.mode !== 'follow' || dv('light') >= .4 || S.mode === 'walk' && set.lamp !== 'off')) { const f = rot(D.look || D.q, [0, -.12, -1]); { light.lamp.value.set(...nrm(f), 3.4 * (1 + dv('light')) * S.lampK); light.lampO.value.set(...sub(D.p, S.pB)); } } if (D.u) D.u.uOn.value = D.lamp ? 1 : .25;
  // pane
  if (still > 0) still -= dt; const vis = (D.view && D.on === 1 || still > 0) && !!pane; pane.visible = vis; if (D.view && D.on === 1 && still <= 0) { D.t -= dt; mon ??= new Eye(256, 160); pane.material.uniforms.t.value = mon.rt.texture; if (D.t <= 0 && (set.q === 2 || S.tk % 2)) { D.t = set.q === 0 || (S.gov ?? 1) < .8 ? .4 : set.q === 1 ? .22 : .1;   // never in the frame that also draws the shadow map
      const [p, q] = eye(); D.g.visible = false; mon.render(p, q, false); D.g.visible = true; D.cost = [mon.calls, mon.tris]; } D.it = (D.it || 0) - dt; if (D.it <= 0) { D.it = .3; const n = nrm(D.p); info.set(['icon:up', ...sp(Math.max(0, len(D.p) - b.R - b.ground(n))), 'icon:go', ...sp(len(sub(D.p, S.pB))), 'icon:bolt', D_(Math.round(D.bat * 100)), U('%')], D.bat < .2 ? RD : W); } info.show(true); } else info.show(false); if (vis) place(xr);
  // keys while you hold the remote
  const on = D.on === 1 && G.foot && tool()?.k === 'drone'; bar.visible = on; if (on) { const par = xr ? rig : cam; if (bar.parent !== par) par.add(bar); bar.rotation.y = xr ? hud.fy || 0 : 0; const L = ['dronemode', 'dronelamp', 'droneview', 'drone'].map(k => extra.get(k)()); keys.forEach((k, i) => { k.set(L[i] ? { ...L[i], value: i === 3 ? L[i].value : undefined, f: L[i].f } : null); k.step(dt); }); const po = hud.port, r = xr ? .66 : .80, el = xr ? -25 : po ? -13 : -(cam.fov / 2 - 14.5); arcRow(keys, r, .016, (k, az) => { k.g.position.set(...sph(az, el, r)); k.g.quaternion.setFromRotationMatrix(LK.lookAt(ZERO, k.g.position, UP)); }); bar.scale.setScalar(xr ? 1 : po ? .75 : 1.2); }
}
const sp = m => { const s = fmtD(m).split(' '); return [D_(s[0]), U(s[1])]; }, LK = new M4(), ZERO = new V3(), UP = new V3(0, 1, 0);
export const hits = () => bar?.visible ? keys.filter(k => k.g.visible).map(k => k.hit) : [];
