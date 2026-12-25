// Flown by hand, with real gravity and limited fuel.
import * as THREE from 'three';
const V3 = THREE.Vector3, QT = THREE.Quaternion, D = Math.PI / 180;
export const LIST = [
  { k: 'a11', i: 'land', n: 'Apollo 11 landing', sub: 'Moon', b: 'Moon', lat: .67408, lon: 23.47, acc: 4.4, fuel: 62, alt: 420, back: 1250, vf: 24, vd: 8, m: 'lm', mh: 7 },
  { k: 'a15', i: 'land', n: 'Apollo 15 landing', sub: 'Moon', b: 'Moon', lat: 26.1322, lon: 3.6305, acc: 4.4, fuel: 56, alt: 620, back: 1500, vf: 28, vd: 11, m: 'lm', mh: 7 },
  { k: 'mars', i: 'land', n: 'Mars landing', sub: 'Mars', b: 'Mars', lat: 18.4447, lon: 77.447, acc: 9.6, fuel: 52, alt: 700, back: 1100, vf: 30, vd: 20, m: 'viking', mh: 2.6 },
  { k: 'iss', i: 'craft', n: 'Dock with the ISS', sub: 'Earth orbit', dock: 1 },
  { k: 'tour', i: 'planet', n: 'Voyager grand tour', sub: 'By hand', tour: 1 },
];
export const MEDAL = ['', '#cd8b52', '#cfd8df', '#ffc94d'];
export class Lander {
  constructor(def, body, land) { // coordinates in the body's own frame
    this.d = def; this.b = body; const la = def.lat * D, lo = def.lon * D; this.t = new V3(...land(def.lat, def.lon)); this.north = new V3(-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)); this.east = new V3(-Math.sin(lo), Math.cos(lo), 0);
    const u = this.t.clone().addScaledVector(this.east, def.back / body.R).normalize(), h = body.R + body.ground([u.x, u.y, u.z]) + def.alt; this.p = [u.x * h, u.y * h, u.z * h]; this.v = this.east.clone().multiplyScalar(-def.vf).addScaledVector(u, -def.vd); this.yaw = 0; this.pit = 0; this.rol = 0; this.fuel = 1; this.thr = 0; this.time = 0; this.q = new QT(); this.done = null; this.frame(0); }
  frame() { const u = new V3(...this.p).normalize(), f = this.east.clone().multiplyScalar(-1).addScaledVector(u, this.east.dot(u)).normalize(), r = new V3().crossVectors(f, u); this.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, f.clone().multiplyScalar(-1))).multiply(new QT().setFromEuler(new THREE.Euler(this.pit, this.yaw, this.rol, 'YXZ'))); this.u = u; return u; }
  step(dt, x, z, yaw, thr) {
    if (this.done) return; this.time += dt; const n = Math.max(1, Math.ceil(dt / .02)), h = dt / n; if (this.fuel <= 0) thr = 0; for (let i = 0; i < n; i++) {
      this.yaw += yaw * h * .9; const k = 1 - Math.exp(-h * 2.6); this.pit += (-z * .5 - this.pit) * k; this.rol += (-x * .5 - this.rol) * k; this.thr += (thr - this.thr) * (1 - Math.exp(-h * 9)); const u = this.frame(), g = this.b.gm / (this.p[0] ** 2 + this.p[1] ** 2 + this.p[2] ** 2); this.v.addScaledVector(u, -g * h).addScaledVector(new V3(0, 1, 0).applyQuaternion(this.q), this.d.acc * this.thr * h); this.fuel = Math.max(0, this.fuel - this.thr * h / this.d.fuel); for (let j = 0; j < 3; j++) this.p[j] += this.v.getComponent(j) * h;
      const l = Math.hypot(...this.p), hh = l - this.b.R - this.b.ground([this.p[0] / l, this.p[1] / l, this.p[2] / l]); this.alt = hh; this.vs = this.v.dot(u); this.hs = Math.sqrt(Math.max(0, this.v.lengthSq() - this.vs ** 2)); this.tilt = Math.acos(Math.min(1, new V3(0, 1, 0).applyQuaternion(this.q).dot(u))) / D; this.off = Math.hypot(this.p[0] / l - this.t.x, this.p[1] / l - this.t.y, this.p[2] / l - this.t.z) * this.b.R;
      if (hh <= 0) { const ok = this.vs > -3.2 && this.hs < 2 && this.tilt < 14, near = this.off; this.done = { ok, medal: !ok ? 0 : near < 30 && this.fuel > .2 && this.vs > -1.6 ? 3 : near < 120 ? 2 : 1, why: ok ? '' : this.vs <= -3.2 ? 'Too fast down' : this.hs >= 2 ? 'Drifting sideways' : 'Tilted over', stat: `${near.toFixed(0)} m from target, ${(-this.vs).toFixed(1)} m/s` }; this.p = this.p.map(q => q * (1 - hh / l)); this.v.set(0, 0, 0); break; }
      if (this.off > 6000) { this.done = { ok: false, medal: 0, why: 'Lost the landing site', stat: '' }; break; } } }
  score() { return Math.round(1000 * Math.max(0, 1 - this.off / 400) + 800 * this.fuel + 400 * Math.max(0, 1 + this.vs / 3)); }
}
export class Dock { // everything relative to the station
  constructor(q) { this.axis = new V3(0, 1, 0).applyQuaternion(q); this.port = this.axis.clone().multiplyScalar(38); const s = new V3(1, 0, 0).applyQuaternion(q), t = new V3(0, 0, 1).applyQuaternion(q); this.up = t; this.r = this.port.clone().addScaledVector(this.axis, 120).addScaledVector(s, 16).addScaledVector(t, -11); this.v = new V3(); this.time = 0; this.done = null; }
  step(dt, x, y, z, boost, q) {
    if (this.done) return; this.time += dt; const a = new V3(x, y, -z).multiplyScalar(.28 * (1 + boost * 2)).applyQuaternion(q); this.v.addScaledVector(a, dt); this.r.addScaledVector(this.v, dt); const nose = new V3(0, 0, -2.4).applyQuaternion(q).add(this.r), rel = nose.sub(this.port); this.range = rel.dot(this.axis); this.lat = rel.clone().addScaledVector(this.axis, -this.range).length(); this.close = -this.v.dot(this.axis); this.ang = Math.acos(Math.min(1, new V3(0, 0, 1).applyQuaternion(q).dot(this.axis))) / D;
    if (this.range < .25 && this.range > -3 && this.lat < 2.2) { const sp = this.v.length(); if (this.lat < .45 && this.ang < 8 && sp < .35) this.done = { ok: true, medal: sp < .14 && this.lat < .2 ? 3 : sp < .24 ? 2 : 1, why: '', stat: `${sp.toFixed(2)} m/s, ${(this.lat * 100).toFixed(0)} cm off center` }; else { this.hit = sp >= .35 ? 'Too fast' : this.ang >= 8 ? 'Not lined up' : 'Off center'; this.v.addScaledVector(this.axis, Math.abs(this.v.dot(this.axis)) * 1.5 + .12); this.r.addScaledVector(this.axis, .4 - this.range); } }
    if (this.r.length() > 900) this.done = { ok: false, medal: 0, why: 'Drifted away', stat: '' }; }
}
export const STOPS = [['Jupiter', 2444063.5], ['Saturn', 2444842.5], ['Uranus', 2446454.5], ['Neptune', 2447763.5]]; // Voyager 2's real encounter dates
export const LAUNCH = 2443375.5; // 20 August 1977, when Voyager 2 left
