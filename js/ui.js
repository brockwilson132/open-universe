// Panels drawn on canvases, so the same interface works in the headset, on a laptop and on a phone.
import * as THREE from 'three';
// One look everywhere: white readings, green things you can choose, orange for your target, red for danger.
export const C = { bg: 'rgba(3,9,12,.80)', line: '#35534f', ink: '#ffffff', dim: '#b4cbc7', acc: '#ff9a4d', cy: '#bdf7e6', ok: '#7df0c4', red: '#ff5f43', cell: 'rgba(189,247,230,.075)' };
const F = 'Raj,"Arial Narrow",system-ui,sans-serif', N = 'Doto,Raj,monospace', K = 1.17;
export const fonts = Promise.all([['Doto', 'doto', '100 900'], ['Raj', 'raj500', '500'], ['Raj', 'raj600', '600'], ['Raj', 'raj700', '700']].map(([n, f, w]) => new FontFace(n, `url(${new URL('../fonts/' + f + '.woff2', import.meta.url)})`, { weight: w }).load().then(q => document.fonts.add(q)).catch(() => { })));
const W8 = w => w >= 650 ? 700 : w >= 540 ? 600 : 500;
export class Panel {
  constructor(w, h, width, res = 1.5) {
    this.w = w; this.h = h; this.res = res; this.cv = Object.assign(document.createElement('canvas'), { width: Math.round(w * res), height: Math.round(h * res) }); this.x = this.cv.getContext('2d'); this.hits = []; this.hover = null; this.dirty = true;
    this.t = new THREE.CanvasTexture(this.cv); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4; this.t.generateMipmaps = true; this.t.minFilter = THREE.LinearMipmapLinearFilter;
    const g = new THREE.PlaneGeometry(width, width * h / w, 24, 1), a = g.attributes.position, fx = Array.from({ length: a.count }, (_, i) => a.getX(i)); this.bend = rr => { if (this.rr === rr) return; this.rr = rr; for (let i = 0; i < a.count; i++) { const q = fx[i] / rr; a.setX(i, Math.sin(q) * rr); a.setZ(i, (1 - Math.cos(q)) * rr); } a.needsUpdate = true; g.computeBoundingSphere(); }; this.bend(1.25);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); this.mesh.renderOrder = 90; this.mesh.frustumCulled = false; this.mesh.panel = this; this.draw = () => { };
  }
  refresh() { if (!this.dirty || !this.mesh.visible) return; this.dirty = false; this.hits = []; this.x.setTransform(this.res, 0, 0, this.res, 0, 0); this.x.clearRect(0, 0, this.w, this.h); this.draw(this.x, this); this.t.needsUpdate = true; }
  at(uv) { const x = uv.x * this.w, y = (1 - uv.y) * this.h; for (let i = this.hits.length - 1; i >= 0; i--) { const h = this.hits[i]; if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h; } return null; }
  hot(uv) { const h = uv && this.at(uv), k = h ? h.k : null; if (k !== this.hover) { this.hover = k; this.dirty = true; return !!k; } return false; }
  click(uv) { this.uv = uv; const h = this.at(uv); if (h) { h.f(); this.dirty = true; return true; } return false; }
  // drawing helpers
  dots(x, y, w, h, r, col, gap = 10, sz = 3.6) { const c = this.x; c.save(); c.setLineDash([.01, gap]); c.lineCap = 'round'; c.lineWidth = sz; c.strokeStyle = col; c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2)); c.stroke(); c.restore(); }
  box(x, y, w, h, r = 18, f = C.bg, s) { const c = this.x; if (f) { c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2)); c.fillStyle = f; c.fill(); } if (s) this.dots(x + 3, y + 3, w - 6, h - 6, r - 2, s === C.line ? '#4f7a73' : s, 11, 3.4); }
  f(wt, sz) { this.x.font = `${W8(wt)} ${Math.max(sz, 17) * K}px ${F}`; }
  mw(s, wt, sz) { this.f(wt, sz); return this.x.measureText(s).width; }
  txt(s, x, y, sz = 26, col = C.ink, al = 'left', wt = 500, max) {
    const c = this.x; s = String(s); c.textBaseline = 'middle'; c.fillStyle = col; const m = sz >= 27 && /^([−\-~+]?\d[\d.,/ ]*)(.*)$/.exec(s);
    if (m) { const a = m[1].trimEnd(), b = m[2].trim(), z = sz * 1.06; c.font = `900 ${z}px ${N}`; const wa = c.measureText(a).width; let wb = 0; if (b) { this.f(600, sz * .74); wb = c.measureText(b).width + sz * .2; } let q = al === 'center' ? x - (wa + wb) / 2 : al === 'right' ? x - wa - wb : x; c.textAlign = 'left'; c.font = `900 ${z}px ${N}`; c.fillText(a, q, y); if (b) { this.f(600, sz * .74); c.globalAlpha *= .85; c.fillText(b, q + wa + sz * .2, y + sz * .08); c.globalAlpha /= .85; } return wa + wb; }
    this.f(wt, sz); c.textAlign = al; if (max && c.measureText(s).width > max) { while (s.length > 1 && c.measureText(s + '…').width > max) s = s.slice(0, -1); s += '…'; } c.fillText(s, x, y); return c.measureText(s).width; }
  wrap(s, x, y, w, sz, col, lh = 1.3, maxl = 9) { const c = this.x; this.f(500, sz); let l = '', n = 0; for (const q of s.split(' ')) { if (c.measureText(l + q).width > w && l) { this.line(l.trim(), x, y, sz, col); y += sz * lh * 1.08; l = ''; if (++n >= maxl) return y; } l += q + ' '; } this.line(l.trim(), x, y, sz, col); return y + sz * lh * 1.08; }
  line(s, x, y, sz, col) { const c = this.x; this.f(500, sz); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); }
  lines(s, w, sz) { const c = this.x; this.f(500, sz); let l = '', n = 1; for (const q of s.split(' ')) { if (c.measureText(l + q).width > w && l) { n++; l = ''; } l += q + ' '; } return n; }
  bar(x, y, w, f, col = C.cy, rows = 2, off = '#2b4541') { const c = this.x, p = 9, n = Math.floor(w / p), on = Math.max(f > 0 ? 1 : 0, Math.round(n * Math.min(1, f))); for (let i = 0; i < n; i++) { c.fillStyle = i < on ? col : off; for (let j = 0; j < rows; j++) { c.beginPath(); c.arc(x + 4 + i * p, y + (j - (rows - 1) / 2) * 8.5, i < on ? 3.5 : 2.3, 0, 7); c.fill(); } } }
  arc(x, y, r, f, col = C.acc, n = 30, off = '#2f4c48', sz = 3.4) { const c = this.x; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i / n * 2 * Math.PI, on = i < Math.round(n * Math.min(1, f)); c.fillStyle = on ? col : off; c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, on ? sz : sz * .62, 0, 7); c.fill(); } }
  btn(k, x, y, w, h, f, o = {}) {
    const hv = this.hover === k, c = this.x, r = o.r2 ?? Math.min(h / 2, w / 2, 27), ink = o.fill ? '#241002' : o.ink || C.ink;
    if (o.fill) { this.box(x + 6, y + 6, w - 12, h - 12, r - 5, hv ? '#ffb87f' : C.acc); this.dots(x + 2, y + 2, w - 4, h - 4, r, hv ? '#ffd0a6' : C.acc, 10, 3.8); }
    else { this.box(x + 3, y + 3, w - 6, h - 6, r - 2, hv ? 'rgba(189,247,230,.26)' : o.on ? 'rgba(189,247,230,.20)' : o.bare ? null : C.cell); if (!o.bare || hv || o.on) this.dots(x + 3, y + 3, w - 6, h - 6, r - 2, hv || o.on ? '#e6fff8' : '#63948b', o.on || hv ? 9 : 11, hv || o.on ? 4 : 3); }
    this.hits.push({ k, x, y, w, h, f });
    if (o.v) { this.icon(o.i, x + w / 2, y + h * .36, o.is || h * .42, o.fill ? ink : o.ic || (o.on ? C.ink : C.cy)); this.txt(o.t, x + w / 2, y + h * .76, o.sz || 17, ink, 'center', 600, w - 14); return; }
    const is = o.i ? o.is || Math.min(h * .5, 40) : 0, t = o.t; this.f(600, o.sz || 26); const lim = w - is - (o.i ? 40 : 18), tw = t ? Math.min(c.measureText(t).width, lim) : 0, tot = is + (t && o.i ? 12 : 0) + tw; let q = o.l ? x + 18 : x + (w - tot) / 2; if (o.i) { this.icon(o.i, q + is / 2, y + h / 2, is, o.fill ? ink : o.ic || (o.on ? C.ink : C.cy)); q += is + 12; } if (t) { this.f(600, o.sz || 26); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = ink; let s = String(t); if (c.measureText(s).width > lim) { while (s.length > 1 && c.measureText(s + '…').width > lim) s = s.slice(0, -1); s += '…'; } c.fillText(s, q, y + h / 2 + 1.5); }
  }
  icon(n, x, y, s, col = C.cy) {
    const c = this.x, r = s / 2; c.save(); c.translate(x, y); c.strokeStyle = c.fillStyle = col; c.lineWidth = Math.max(2, s * .085); c.lineCap = c.lineJoin = 'round'; c.beginPath(); const L = (...p) => { c.moveTo(p[0] * r, p[1] * r); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i] * r, p[i + 1] * r); }, O = (a, b, q, f) => { c.moveTo((a + q) * r, b * r); c.arc(a * r, b * r, q * r, 0, 7); if (f) c.fill(); };
    switch (n) {
      case 'planet': O(0, 0, .55); c.stroke(); c.beginPath(); c.ellipse(0, 0, r * .98, r * .3, -.4, 0, 7); break;
      case 'world': O(0, 0, .75); L(-.7, -.2, -.2, -.1, .1, .3, .65, .35); L(-.4, .55, .1, .6); break;
      case 'star': for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? .38 : .92; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q * r, Math.sin(a) * q * r); } c.closePath(); c.fill(); break;
      case 'galaxy': for (const k of [0, Math.PI]) for (let i = 0; i < 24; i++) { const a = k + i * .16, q = .12 + i * .037; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q * r, Math.sin(a) * q * r * .7); } c.stroke(); c.beginPath(); O(0, 0, .16, 1); break;
      case 'nebula': c.arc(-r * .3, r * .1, r * .4, 0, 7); c.moveTo(r * .75, 0); c.arc(r * .3, 0, r * .45, 0, 7); c.moveTo(r * .35, -r * .4); c.arc(0, -r * .35, r * .35, 0, 7); break;
      case 'hole': O(0, 0, .42, 1); c.beginPath(); c.ellipse(0, 0, r * .95, r * .26, 0, 0, 7); O(0, 0, .68); break;
      case 'craft': L(-.15, -.55, .15, -.55, .15, .55, -.15, .55, -.15, -.55); L(-.95, -.3, -.4, -.3, -.4, .3, -.95, .3, -.95, -.3); L(.95, -.3, .4, -.3, .4, .3, .95, .3, .95, -.3); break;
      case 'flag': L(-.5, .85, -.5, -.85, .65, -.45, -.5, -.05); break;
      case 'go': L(-.8, 0, .8, 0); L(.25, -.55, .8, 0, .25, .55); break;
      case 'land': L(0, -.85, 0, .3); L(-.5, -.15, 0, .35, .5, -.15); L(-.8, .8, .8, .8); break;
      case 'up': L(0, .85, 0, -.75); L(-.5, -.25, 0, -.75, .5, -.25); break;
      case 'foot': c.ellipse(-r * .3, -r * .15, r * .24, r * .42, 0, 0, 7); c.moveTo(r * .52, r * .2); c.ellipse(r * .3, r * .2, r * .22, r * .4, 0, 0, 7); c.fill(); break;
      case 'check': L(-.7, .05, -.2, .55, .75, -.5); break;
      case 'x': L(-.55, -.55, .55, .55); L(.55, -.55, -.55, .55); break;
      case 'gear': O(0, 0, .35); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; L(Math.cos(a) * .6, Math.sin(a) * .6, Math.cos(a) * .92, Math.sin(a) * .92); } break;
      case 'map': L(-.85, -.6, -.3, -.8, .3, -.6, .85, -.8, .85, .6, .3, .8, -.3, .6, -.85, .8, -.85, -.6); L(-.3, -.8, -.3, .6); L(.3, -.6, .3, .8); break;
      case 'cup': L(-.5, -.8, .5, -.8, .4, 0, 0, .3, -.4, 0, -.5, -.8); L(0, .3, 0, .75); L(-.4, .8, .4, .8); L(.5, -.6, .85, -.5, .45, -.1); L(-.5, -.6, -.85, -.5, -.45, -.1); break;
      case 'gem': L(-.8, -.2, -.4, -.7, .4, -.7, .8, -.2, 0, .8, -.8, -.2, .8, -.2); L(-.3, -.2, 0, .8, .3, -.2); break;
      case 'dice': c.roundRect(-r * .7, -r * .7, r * 1.4, r * 1.4, r * .25); c.stroke(); c.beginPath(); O(-.3, -.3, .13, 1); O(.3, .3, .13, 1); O(0, 0, .13, 1); break;
      case 'clock': O(0, 0, .8); L(0, -.45, 0, 0, .35, .2); break;
      case 'sun': O(0, 0, .35, 1); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; L(Math.cos(a) * .6, Math.sin(a) * .6, Math.cos(a) * .9, Math.sin(a) * .9); } break;
      case 'lines': L(-.8, .5, -.3, -.4, .3, .1, .8, -.7); c.stroke(); c.beginPath(); for (const p of [[-.8, .5], [-.3, -.4], [.3, .1], [.8, -.7]]) O(p[0], p[1], .13, 1); break;
      case 'left': L(.35, -.7, -.4, 0, .35, .7); break; case 'right': L(-.35, -.7, .4, 0, -.35, .7); break;
      case 'tag': L(-.8, -.4, .3, -.4, .85, 0, .3, .4, -.8, .4, -.8, -.4); break;
      case 'eye': c.ellipse(0, 0, r * .9, r * .5, 0, 0, 7); O(0, 0, .22, 1); break;
      case 'ship': L(0, -.9, .3, .1, .85, .6, .2, .5, 0, .75, -.2, .5, -.85, .6, -.3, .1, 0, -.9); break;
      case 'atom': for (const a of [0, 1.047, 2.094]) { c.moveTo(Math.cos(a) * r * .92, Math.sin(a) * r * .92); c.ellipse(0, 0, r * .92, r * .34, a, 0, 7); } c.stroke(); c.beginPath(); O(0, 0, .15, 1); break;
      case 'scan': L(-.85, -.45, -.85, -.85, -.45, -.85); L(.45, -.85, .85, -.85, .85, -.45); L(.85, .45, .85, .85, .45, .85); L(-.45, .85, -.85, .85, -.85, .45); L(-.6, 0, .6, 0); break;
      case 'rover': L(-.85, .2, -.85, -.15, .1, -.15, .35, -.6, .75, -.6); L(-.85, .2, .85, .2, .85, -.15, .1, -.15); c.moveTo(-r * .22, r * .5); c.arc(-r * .5, r * .5, r * .28, 0, 7); c.moveTo(r * .78, r * .5); c.arc(r * .5, r * .5, r * .28, 0, 7); break;
      case 'lamp': L(-.7, -.3, -.2, -.3, .1, -.6, .1, .6, -.2, .3, -.7, .3, -.7, -.3); L(.4, 0, .9, 0); L(.35, -.35, .8, -.65); L(.35, .35, .8, .65); break;
      case 'air': for (const y of [-.45, 0, .45]) { c.moveTo(-r * .85, y * r); c.bezierCurveTo(-r * .3, (y - .35) * r, r * .3, (y + .35) * r, r * .85, y * r); } break;
      case 'flask': L(-.25, -.85, .25, -.85); L(-.15, -.85, -.15, -.2, -.7, .7, -.55, .85, .55, .85, .7, .7, .15, -.2, .15, -.85); L(-.45, .3, .45, .3); break;
      case 'fuel': c.moveTo(0, -r * .9); c.bezierCurveTo(r * .75, 0, r * .75, r * .85, 0, r * .85); c.bezierCurveTo(-r * .75, r * .85, -r * .75, 0, 0, -r * .9); break;
      case 'drill': L(-.45, -.85, .45, -.85, .45, -.45, -.45, -.45, -.45, -.85); L(-.32, -.45, 0, .9, .32, -.45); L(-.24, -.1, .2, -.25); L(-.14, .3, .14, .12); break;
      case 'speed': c.arc(0, r * .15, r * .85, Math.PI * .85, Math.PI * 2.15); L(0, .2, .45, -.3); break; case 'size': O(-.28, 0, .62); O(.72, 0, .2); break;
      case 'find': O(-.18, -.18, .52); L(.22, .22, .8, .8); break; case 'mark': L(-.5, -.85, .5, -.85, .5, .85, 0, .4, -.5, .85, -.5, -.85); break;
      case 'chat': L(-.85, -.7, .85, -.7, .85, .35, -.1, .35, -.5, .8, -.5, .35, -.85, .35, -.85, -.7); break; case 'mic': c.roundRect(-r * .28, -r * .9, r * .56, r * 1.05, r * .28); c.moveTo(r * .6, -r * .1); c.arc(0, -r * .1, r * .6, 0, Math.PI); L(0, .5, 0, .85); break;
      case 'suit': O(0, -.3, .52); L(-.35, -.35, .35, -.35, .35, -.1, -.35, -.1, -.35, -.35); L(-.8, .85, -.6, .35, .6, .35, .8, .85); break; case 'heat': c.moveTo(-r * .15, r * .25); c.lineTo(-r * .15, -r * .7); c.arc(0, -r * .7, r * .15, Math.PI, 0); c.lineTo(r * .15, r * .25); c.arc(0, r * .52, r * .32, -1.1, Math.PI + 1.1); break;
      case 'bolt': L(.15, -.9, -.5, .15, -.05, .15, -.15, .9, .5, -.2, .05, -.2, .15, -.9); break; case 'rad': O(0, 0, .16, 1); c.beginPath(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.0944; c.moveTo(Math.cos(a - .5) * r * .32, Math.sin(a - .5) * r * .32); c.arc(0, 0, r * .85, a - .5, a + .5); c.arc(0, 0, r * .32, a + .5, a - .5, true); } c.fill(); c.beginPath(); break;
      case 'home': L(-.85, 0, 0, -.8, .85, 0); L(-.55, -.1, -.55, .75, .55, .75, .55, -.1); break; case 'in': L(-.6, 0, .6, 0); L(0, -.6, 0, .6); break; case 'out': L(-.6, 0, .6, 0); break; case 'up2': L(-.6, .1, 0, -.5, .6, .1); L(-.6, .65, 0, .05, .6, .65); break; case 'lock': c.roundRect(-r * .55, -r * .1, r * 1.1, r * .85, r * .12); c.moveTo(-r * .32, -r * .1); c.lineTo(-r * .32, -r * .4); c.arc(0, -r * .4, r * .32, Math.PI, 0); c.lineTo(r * .32, -r * .1); break;
      case 'sound': L(-.8, -.25, -.45, -.25, 0, -.65, 0, .65, -.45, .25, -.8, .25, -.8, -.25); c.moveTo(r * .35, -r * .35); c.arc(0, 0, r * .5, -.8, .8); c.moveTo(r * .62, -r * .6); c.arc(0, 0, r * .86, -.8, .8); break;
    } c.stroke(); c.restore();
  }
}
const n3 = (x, d = 3) => { const a = Math.abs(x); return a >= 1000 ? Math.round(x).toLocaleString('en-US') : String(+x.toPrecision(d)); };
const PC = 3.0856775814913673e16, LY = 9.4607304725808e15, AU = 149597870700;
export const fmtD = m => m < 1000 ? n3(m) + ' m' : m < 1e9 ? n3(m / 1000) + ' km' : m < .02 * AU ? n3(m / 1e9) + ' million km' : m < .1 * LY ? n3(m / AU) + ' AU' : m < 1e5 * LY ? n3(m / LY) + ' ly' : m < 1e9 * LY ? n3(m / LY / 1e6) + ' million ly' : n3(m / LY / 1e9) + ' billion ly';
export const fmtV = v => v < 1000 ? n3(v, 2) + ' m/s' : v < 3e7 ? n3(v / 1000) + ' km/s' : v < 3e11 ? n3(v / 299792458) + ' × light' : v < .05 * PC ? n3(v / AU) + ' AU/s' : v < 1e6 * LY ? n3(v / LY) + ' ly/s' : n3(v / LY / 1e6) + ' million ly/s';
export const fmtLight = m => { const s = m / 299792458; return s < 60 ? n3(s, 2) + ' s' : s < 3600 ? n3(s / 60, 2) + ' min' : s < 86400 ? n3(s / 3600, 2) + ' h' : s < 3.15e7 ? n3(s / 86400, 2) + ' days' : s < 3.15e13 ? n3(s / 3.15576e7) + ' years' : s < 3.15e16 ? n3(s / 3.15576e13) + ' million years' : n3(s / 3.15576e16) + ' billion years'; };
export const fmtF = K => Math.round((K - 273.15) * 1.8 + 32).toLocaleString('en-US') + ' °F';
export { n3, F, N };
export const drawIcon = (c, n, x, y, s, col) => Panel.prototype.icon.call({ x: c }, n, x, y, s, col);
// Text tag that floats in space
export function tagTex(name, sub) {
  const z = 44, cv = document.createElement('canvas'), c = cv.getContext('2d'); c.font = `700 ${z}px ${F}`; let w = c.measureText(name).width; c.font = `900 ${z * .74}px ${N}`; w = Math.ceil(Math.max(w, sub ? c.measureText(sub).width : 0)) + 28; cv.width = w; cv.height = sub ? 96 : 58; c.textBaseline = 'middle'; for (const p of [0, 1]) { c.shadowColor = p ? 'rgba(189,247,230,.5)' : '#000'; c.shadowBlur = p ? 6 : 11; c.font = `700 ${z}px ${F}`; c.fillStyle = '#fff'; c.fillText(name, 14, 29); if (sub) { c.font = `900 ${z * .74}px ${N}`; c.fillStyle = '#cfe9e3'; c.fillText(sub, 14, 73); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return { t, w, h: cv.height };
}
