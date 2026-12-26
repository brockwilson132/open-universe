// Holds all 2.49 million stars and sends back only those bright enough to see from where you are.
const tiers = []; let total = 0, bytes = 0;
function decode(k, buf, base) {
  const v = new DataView(buf), nl = v.getUint32(4, true), n = v.getUint32(8, true); let o = 12;
  const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), m = new Uint8Array(n), c = new Uint8Array(n), L = [];
  for (let i = 0, s = 0; i < nl; i++, o += 20) { const q = [0, 4, 8, 12].map(a => v.getFloat32(o + a, true)), cnt = v.getUint32(o + 16, true); L.push([...q, s, cnt]); s += cnt; }
  for (const [cx, cy, cz, h, s, cnt] of L) for (let i = s; i < s + cnt; i++, o += 8) {
    x[i] = cx + v.getInt16(o, true) / 32767 * h; y[i] = cy + v.getInt16(o + 2, true) / 32767 * h; z[i] = cz + v.getInt16(o + 4, true) / 32767 * h; m[i] = v.getUint8(o + 6); c[i] = v.getUint8(o + 7);
  }
  tiers[k] = { x, y, z, m, c, L, base, n }; total += n;
}
// the Sun, as seen from elsewhere
tiers[9] = { x: new Float32Array(1), y: new Float32Array(1), z: new Float32Array(1), m: new Uint8Array([135]), c: new Uint8Array([98]), L: [[0, 0, 0, 1e-3, 0, 1]], base: 2493733, n: 1 };
const d2 = new Float64Array(256);
function select({ p, lim, cap, req }) {
  const [px, py, pz] = p;
  let out, idx, n, near = -1, nd;
  for (let pass = 0; pass < 5; pass++) {
    for (let i = 0; i < 256; i++) d2[i] = 100 * 10 ** ((lim - (i / 8 - 12)) / 2.5);
    out = new Float32Array(cap * 5); idx = new Uint32Array(cap); n = 0; nd = 1e30; near = -1; let over = 0;
    for (const t of tiers) {
      if (!t) continue; const { x, y, z, m, c, L, base } = t;
      for (const [cx, cy, cz, h, s, cnt] of L) {
        const q = Math.max(0, Math.hypot(cx - px, cy - py, cz - pz) - h * 1.7321), qq = q * q, e = s + cnt;
        for (let i = s; i < e; i++) {
          const lim2 = d2[m[i]]; if (qq > lim2 && qq > nd) break;                 // each block is sorted brightest first
          const a = x[i] - px, b = y[i] - py, g = z[i] - pz, r = a * a + b * b + g * g;
          if (r < nd) { nd = r; near = base + i; }
          if (r > lim2) continue;
          if (n < cap) { const w = n * 5; out[w] = a; out[w + 1] = b; out[w + 2] = g; out[w + 3] = m[i] / 8 - 12; out[w + 4] = c[i] / 85 - .5; idx[n] = base + i; } else over++;
          n++;
        }
      }
    }
    if (n <= cap) break;
    lim -= Math.min(2.2, Math.log(n / cap) * 1.15 + .12);
  }
  n = Math.min(n, cap);
  postMessage({ t: 'sel', p, out, idx, n, lim, near, nd: Math.sqrt(nd), total, req }, [out.buffer, idx.buffer]);
}
// Stars for fast flight: all those within rad of the line ahead (thinned from the outside in when there are too many), plus the brightest in the sky.
const RB = new Uint32Array(64);
function rush({ p, h, len, back, rad, lim, cap, v }) {
  const [px, py, pz] = p, [hx, hy, hz] = h, out = new Float32Array(cap * 5); let n = 0, cand = null, cs = 1e9;
  const near = (cx, cy, cz, r) => { const a = cx - px, b = cy - py, g = cz - pz, k = a * hx + b * hy + g * hz; if (k < -back - r || k > len + r) return false; return a * a + b * b + g * g - k * k < (rad + r) ** 2; };
  const each = f => { for (const t of tiers) if (t) for (const L of t.L) if (near(L[0], L[1], L[2], L[3] * 1.7321)) { const { x, y, z } = t, e = L[4] + L[5]; for (let i = L[4]; i < e; i++) { const a = x[i] - px, b = y[i] - py, g = z[i] - pz, k = a * hx + b * hy + g * hz; if (k < -back || k > len) continue; const q = a * a + b * b + g * g - k * k; if (q < rad * rad) f(t, i, a, b, g, k, q); } } };
  // brightest first, at most half of the room
  let room = Math.floor(cap / 2), count = 0; for (let ps = 0; ps < 6; ps++) { for (let i = 0; i < 256; i++) d2[i] = 100 * 10 ** ((lim - (i / 8 - 12)) / 2.5); count = 0; n = 0;
    for (const t of tiers) { if (!t) continue; const { x, y, z, m, c, L } = t; for (const [cx, cy, cz, bh, s, cnt] of L) { const q = Math.max(0, Math.hypot(cx - px, cy - py, cz - pz) - bh * 1.7321), qq = q * q, e = s + cnt; for (let i = s; i < e; i++) { const l2 = d2[m[i]]; if (qq > l2) break; const a = x[i] - px, b = y[i] - py, g = z[i] - pz; if (a * a + b * b + g * g > l2) continue; if (n < room) { const w = n * 5; out[w] = a; out[w + 1] = b; out[w + 2] = g; out[w + 3] = m[i] / 8 - 12; out[w + 4] = c[i] / 85 - .5; n++; } count++; } } }
    if (count <= room) break; lim -= Math.min(2, Math.log(count / room) + .1); }
  RB.fill(0); const r2 = rad * rad; each((t, i, a, b, g, k, q) => { RB[Math.min(63, Math.sqrt(q / r2) * 64 | 0)]++; if (k > v * 1.2 && k < v * 9 && t.m[i] < 158) { const s = Math.sqrt(q) / k + k / v * .004; if (s < cs) { cs = s; cand = [t, i]; } } });
  let sum = 0, bin = 0; while (bin < 64 && sum + RB[bin] <= cap - n) sum += RB[bin++]; const cut = rad * Math.max(1, bin) / 64, c2 = cut * cut;
  each((t, i, a, b, g, k, q) => { if (q >= c2 || n >= cap) return; const l2 = d2[t.m[i]]; if (a * a + b * b + g * g <= l2) return; const w = n * 5; out[w] = a; out[w + 1] = b; out[w + 2] = g; out[w + 3] = t.m[i] / 8 - 12; out[w + 4] = t.c[i] / 85 - .5; n++; });
  if (cand) { const [t, i] = cand, c = t.c[i] / 85 - .5; cand = { p: [t.x[i], t.y[i], t.z[i]], am: t.m[i] / 8 - 12, i: t.base + i, rgb: c < .2 ? [.7, .82, 1] : c < .8 ? [1, .92, .8] : [1, .62, .36] }; }
  postMessage({ t: 'rush', p, out, n, rad: cut, len, lim, cand }, [out.buffer]);
}
function get(i) { for (const t of tiers) if (t && i >= t.base && i < t.base + t.n) { const k = i - t.base; return { i, p: [t.x[k], t.y[k], t.z[k]], am: t.m[k] / 8 - 12, ci: t.c[k] / 85 - .5 }; } return null; }
let q = Promise.resolve();
onmessage = ({ data: m }) => {
  if (m.t === 'load') q = q.then(async () => {
    const P = await Promise.all((m.urls || [m.url]).map(async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.arrayBuffer(); })); const buf = await new Blob(P).arrayBuffer(); decode(m.k, buf, m.base); postMessage({ t: 'loaded', k: m.k, total });
  }).catch(e => postMessage({ t: 'err', e: String(e) }));
  else if (m.t === 'sel') select(m);
  else if (m.t === 'rush') rush(m);
  else if (m.t === 'get') postMessage({ t: 'got', req: m.req, r: m.ids.map(get) });
};
