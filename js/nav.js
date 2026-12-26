// Surface map and compass. The map is worked out a little each frame, so it never causes a hitch.
const N = 88, SP = [400, 1600, 8000, 40000];
export class Nav {
  constructor() { this.N = N; this.h = new Float32Array(N * N); this.z = 1; this.i = 0; this.b = null; this.path = []; this.pan = [0, 0]; }   // pan: how far the map is moved away from you, in meters east and north
  frame(d) { const n = Math.hypot(d[0], d[1]) || 1e-9, e = [-d[1] / n, d[0] / n, 0]; return { d, e, n: [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]] }; }
  begin(b, d) { this.next = { b, F: this.frame(d), sp: SP[this.z], R: b.R }; this.i = 0; this.again = false; }
  at(M, p) { const R = Math.hypot(p[0], p[1], p[2]), F = M.F, k = M.R / R, u = F.d[0] * p[0] + F.d[1] * p[1] + F.d[2] * p[2]; if (u < 0) return [1e9, 1e9]; return [(F.e[0] * p[0] + F.e[1] * p[1]) * k, (F.n[0] * p[0] + F.n[1] * p[1] + F.n[2] * p[2]) * k]; }
  dir(M, x, y) { const F = M.F, a = x / M.R, c = y / M.R, v = [0, 1, 2].map(i => F.d[i] + F.e[i] * a + F.n[i] * c), l = Math.hypot(...v); return v.map(q => q / l); }
  mid(d, R) { return this.pan[0] || this.pan[1] ? this.dir({ F: this.frame(d), R }, this.pan[0], this.pan[1]) : d; }
  far(p) { const q = this.at(this.M, p); return Math.hypot(q[0] + this.pan[0], q[1] + this.pan[1]); }
  step(b, p) {
    const l = Math.hypot(...p), d = p.map(v => v / l); if (this.b !== b) { this.b = b; this.M = null; this.next = null; this.path = []; this.pan = [0, 0]; } const L = this.path[this.path.length - 1]; if (!L || Math.hypot(p[0] - L[0], p[1] - L[1], p[2] - L[2]) > 6) { this.path.push(p.slice()); if (this.path.length > 400) this.path.splice(0, 80); }
    if (!this.next && (!this.M || this.again || this.M.sp !== SP[this.z] || this.far(p) > this.M.sp * .16)) this.begin(b, this.mid(d, b.R)); const m = this.next; if (!m) return false;
    for (let k = 0; k < 130 && this.i < N * N; k++, this.i++) { const x = (this.i % N / (N - 1) - .5) * m.sp, y = (.5 - (this.i / N | 0) / (N - 1)) * m.sp, h = b.ground(this.dir(m, x, y)); this.h[this.i] = h; }
    if (this.i < N * N) return false; this.next = null; this.M = m; const H = this.h; let lo = 1e9, hi = -1e9; for (const v of H) { if (v < lo) lo = v; if (v > hi) hi = v; } m.lo = lo; m.hi = hi; return true;
  }
}
