// The parts every screen, console, arm and workshop is built from. One look, one behavior.
// The names, arguments and fields below are a fixed contract: change how things look and move in here, never how they are called.
import * as THREE from 'three';
import { Dots, Label, W, GR, AM, RD, DM } from './hud.js';
const V = THREE.Vector3;
export const TONE = { read: W, choose: GR, main: AM, bad: RD, off: DM };   // white readings, green things you can choose, orange the main action or target, red danger
export const HEX = { read: 0xffffff, choose: 0xbdf7e6, main: 0xff9a4d, bad: 0xff5f43, glass: 0x071014, metal: 0x4a535c };
const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; r = Math.min(r, h / 2, w / 2); s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI); return s; };
export class Key { // something you press, by pointing or with a fingertip
  // opts: h height in meters, w fixed width (left out: as wide as its label), ord draw order. Local axes: x right, y up, z toward the person.
  constructor(parent, { h = .05, w = 0, ord = 80 } = {}) {
    this.h = h; this.fixW = w; this.w = w || h * 1.6; this.hov = false; this.down = 0; this.arm = false; this.o = null; this.t = 0; const g = this.g = new THREE.Group(); parent.add(g); g.visible = false; this.cap = new THREE.Group(); g.add(this.cap);
    this.plate = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: HEX.glass, transparent: true, opacity: .82, depthTest: false, depthWrite: false, toneMapped: false })); this.plate.renderOrder = ord; this.plate.frustumCulled = false; this.cap.add(this.plate);
    this.line = new Dots([], { p: this.cap, max: 40, ord: ord + 1 }); this.ic = new Label(this.cap, h * .46, { ord: ord + 3, face: false }); this.tx = new Label(this.cap, h * .25, { ord: ord + 3, face: false }); this.va = new Label(this.cap, h * .22, { ord: ord + 3, face: false });
    this.hit = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ visible: false })); this.hit.pad = this; g.add(this.hit);
  }
  get fn() { return this.o && !this.o.off ? this.o.f : null; }
  set(o) { // o: { k, icon, label, value: Label parts, frac: 0..1, hot: the main action, on, off, warn, f } or null
    this.g.visible = !!o; this.o = o || null; if (!o) return this; const h = this.h, c = o.off ? DM : o.warn ? RD : o.hot ? AM : GR;
    this.ic.set(['icon:' + o.icon], o.off ? DM : o.hot || o.warn ? c : W); this.tx.set(o.label ? [o.label] : null, o.off ? DM : W); this.va.set(o.value || null, c); const w = this.fixW || Math.max(h * 1.25, (this.tx.wd || 0) + h * .34, (o.value ? this.va.wd : 0) + h * .34); const k = [w.toFixed(4), c, o.on, this.hov, Math.round((o.frac ?? -1) * 24)].join();
    if (k !== this.key) { this.key = k; if (Math.abs(w - (this.gw || 0)) > 1e-4) { this.gw = this.w = w; this.plate.geometry.dispose(); this.plate.geometry = new THREE.ShapeGeometry(rr(w, h, h * .16), 5); this.hit.scale.set(w, h, 1); } this.plate.material.color.setHex(o.hot ? 0x2a1407 : o.on || this.hov ? 0x15302f : HEX.glass); const n = 22, L = []; for (let i = 0; i < n; i++) { const f = i / (n - 1), lit = o.frac === undefined || o.frac === null ? 1 : f <= o.frac ? 1 : .2; L.push([[(f - .5) * w * .86, -h * .43, .001], c.map(v => v * lit * (this.hov || o.on ? 1 : .62)), h * (this.hov ? .036 : .026)]); } this.line.set(L); }
    const v = !!o.value; this.ic.at([0, h * (v ? .23 : .15), .002]); this.tx.at([0, h * (v ? -.09 : -.22), .002]); this.va.at([0, -h * .28, .002]); return this;
  }
  step(dt) { this.t += dt; const go = this.hov ? .004 : 0; this.lift = (this.lift || 0) + (go - (this.lift || 0)) * Math.min(1, dt * 16); this.kick = Math.max(0, (this.kick || 0) - dt * 5); this.cap.position.z = this.lift - this.down * .010 - this.kick * .006; }
  hover(v) { if (v !== this.hov) { this.hov = v; if (this.o) this.set(this.o); return true; } return false; }
  press() { const f = this.fn; if (!f) return false; this.kick = 1; f(); return true; }
  poke(p) { // p: fingertip in world space. Returns 'touch' while resting on the key, 'press' once when pushed through, else null
    if (!this.g.visible || !this.o || this.o.off) return null; const l = this.g.worldToLocal(TMP.copy(p)), inn = Math.abs(l.x) < this.w / 2 + .004 && Math.abs(l.y) < this.h / 2 + .004; if (!inn || l.z > .035 || l.z < -.035) { this.arm = false; this.down = 0; return null; }
    if (l.z > .010) { this.arm = true; this.down = 0; return null; } this.down = Math.min(1, Math.max(0, (.010 - l.z) / .010)); if (this.arm && l.z < .001) { this.arm = false; this.press(); return 'press'; } return 'touch';
  }
  free() { this.g.removeFromParent(); this.line.free(); this.plate.geometry.dispose(); this.plate.material.dispose(); for (const q of [this.ic, this.tx, this.va]) { q.t?.dispose(); q.m.material.dispose(); } }
}
const TMP = new V();
// Lay keys out along an arc by their real widths, with a real gap. put(key, azimuthDegrees) places each one. Returns the total span in degrees.
export function arcRow(keys, radius, gap, put) { const L = keys.filter(k => k.o), tot = L.reduce((a, k) => a + k.w, 0) + gap * Math.max(0, L.length - 1); let x = -tot / 2; for (const k of L) { put(k, (x + k.w / 2) / radius * 180 / Math.PI); x += k.w + gap; } return tot / radius * 180 / Math.PI; }
