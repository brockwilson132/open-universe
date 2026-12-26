// Builds terrain chunks and, for worlds without real maps, whole-planet colour and height maps.
import { makeHeight, cubeDir, fbm, noise } from './terrain.js';
const bodies = new Map();
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;

function chunk({ id, key, f, lv, i, j, n }) {
  const B = bodies.get(id); if (!B) { postMessage({ t: 'chunk', id, key }); return; }   // always answer, or the queue fills up
  const { R, sea } = B.spec, h = B.h, s = 2 / (1 << lv), u0 = -1 + i * s, v0 = -1 + j * s, st = s / n;
  const d = [0, 0, 0], m = n + 3, minL = Math.max(1.6, R * st * .9);
  const P = new Float64Array(m * m * 3), Hs = new Float32Array(m * m);
  cubeDir(f, u0 + s / 2, v0 + s / 2, d);
  let hc = h(d[0], d[1], d[2], minL); if (sea !== undefined && hc < sea) hc = sea;
  const C = [d[0] * (R + hc), d[1] * (R + hc), d[2] * (R + hc)];
  let lo = 1e9, hi = -1e9;
  for (let y = 0, k = 0; y < m; y++) for (let x = 0; x < m; x++, k++) {
    cubeDir(f, u0 + (x - 1) * st, v0 + (y - 1) * st, d);
    let q = h(d[0], d[1], d[2], minL); Hs[k] = q; if (sea !== undefined && q < sea) q = sea;
    if (q < lo) lo = q; if (q > hi) hi = q;
    const r = R + q; P[k * 3] = d[0] * r - C[0]; P[k * 3 + 1] = d[1] * r - C[1]; P[k * 3 + 2] = d[2] * r - C[2];
  }
  const g = n + 1, nv = g * g + 4 * g, pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), ex = new Float32Array(nv * 4);
  const put = (o, x, y, drop) => {
    const k = (y + 1) * m + x + 1, a = k * 3, l = (k - 1) * 3, r = (k + 1) * 3, b = (k - m) * 3, t = (k + m) * 3;
    const ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[t] - P[b], by = P[t + 1] - P[b + 1], bz = P[t + 2] - P[b + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const q = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
    cubeDir(f, u0 + x * st, v0 + y * st, d); let sg = q; if (nx * d[0] + ny * d[1] + nz * d[2] < 0) sg = -q;
    pos[o * 3] = P[a] - d[0] * drop; pos[o * 3 + 1] = P[a + 1] - d[1] * drop; pos[o * 3 + 2] = P[a + 2] - d[2] * drop;
    nrm[o * 3] = nx * sg; nrm[o * 3 + 1] = ny * sg; nrm[o * 3 + 2] = nz * sg;
    ex[o * 4] = d[0]; ex[o * 4 + 1] = d[1]; ex[o * 4 + 2] = d[2]; ex[o * 4 + 3] = Hs[k];
  };
  for (let y = 0, o = 0; y < g; y++) for (let x = 0; x < g; x++, o++) put(o, x, y, 0);
  const sk = R * s * .02 + 1.5; let o = g * g;
  for (let x = 0; x < g; x++) put(o++, x, 0, sk); for (let x = 0; x < g; x++) put(o++, x, n, sk);
  for (let y = 0; y < g; y++) put(o++, 0, y, sk); for (let y = 0; y < g; y++) put(o++, n, y, sk);
  postMessage({ t: 'chunk', id, key, C, pos, nrm, ex, lo, hi }, [pos.buffer, nrm.buffer, ex.buffer]);
}

// Colour ramps for generated worlds. Every one of these is an artistic guess and is labelled so in the game.
function rgb(h) { return [h >> 16 & 255, h >> 8 & 255, h & 255]; }
function ramp(st, t) { t = clamp(t, 0, 1) * (st.length - 1); const i = Math.min(st.length - 2, Math.floor(t)), k = t - i, a = st[i], b = st[i + 1]; return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; }
function paint(id) {
  if (!bodies.has(id)) { postMessage({ t: 'maps', id }); return; }
  const { spec, h } = bodies.get(id), { kind, seed, sea, amp, T = 250, pal } = spec, W = 1024, H = 512;
  const col = new Uint8Array(W * H * 4), ht = new Float32Array(W * H), P = pal.map(rgb), R = spec.R;
  for (let y = 0, o = 0; y < H; y++) {
    const la = Math.PI * (.5 - (y + .5) / H), cl = Math.cos(la), z = Math.sin(la);
    for (let x = 0; x < W; x++, o++) {
      const lo = 2 * Math.PI * ((x + .5) / W - .5), X = cl * Math.cos(lo), Y = cl * Math.sin(lo); let c;
      if (kind === 'gas') {
        const w = fbm(X * 2, Y * 2, z * 5, seed, 4), tw = noise(X * 5, Y * 5, z * 9, seed + 3) * .035;
        const b = .5 + .5 * Math.sin((z + tw + w * .06) * (spec.bands || 17) + 3 * noise(0, seed * .37, (z + tw) * 6, seed)), e = fbm(X * 6 + w * 2, Y * 6, z * 26, seed + 7, 4);
        c = ramp(P, b * .8 + .1 + e * .55); ht[o] = 0;
      } else {
        const q = h(X, Y, z, R * .012), n = fbm(X * 9, Y * 9, z * 9, seed + 60, 4), t = q / amp; ht[o] = q;
        if (sea !== undefined && q < sea) { const dp = clamp((sea - q) / amp * 2.2, 0, 1); c = ramp([rgb(spec.shoal || 0x2f7f8f), rgb(spec.deep || 0x0a2140)], dp ** .5); }
        else if (kind === 'lava') { c = ramp(P, .35 + t * .5 + n * .7); }
        else c = ramp(P, .42 + t * .42 + n * .75);
        const snow = spec.snow; if (snow) { const k = clamp((Math.abs(la) - snow + n * .35 + Math.max(0, t) * .35) * 7, 0, 1); c = [mix(c[0], 238, k), mix(c[1], 243, k), mix(c[2], 250, k)]; }
      }
      col[o * 4] = clamp(c[0], 0, 255); col[o * 4 + 1] = clamp(c[1], 0, 255); col[o * 4 + 2] = clamp(c[2], 0, 255); col[o * 4 + 3] = 255;
    }
  }
  postMessage({ t: 'maps', id, W, H, col, ht }, [col.buffer, ht.buffer]);
}
// One patch of grass, bushes or trees. Each plant: x, y, z from the anchor, size, picture, turn, width, order (for thinning).
function plants({ id, key, sz, i, j, la0, n, A, o }) {
  const B = bodies.get(id), out = new Float32Array(n * 8); if (!B) { postMessage({ t: 'plants', id, key }); return; }
  const { R, sea } = B.spec, h = B.h; let s = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ sz * 83492791; const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, big = sz > 10;
  for (let k = 0; k < n; k++) {
    const la = (i + r()) * sz / R, lo = (j + r()) * sz / (R * Math.cos(la0)), q = r(), a = r() * 6.283, z = r(), ord = r(), pick = r(), cl = Math.cos(la), d = [cl * Math.cos(lo), cl * Math.sin(lo), Math.sin(la)];
    const patch = .5 + .5 * noise(d[0] * R / (big ? 90 : 14), d[1] * R / (big ? 90 : 14), d[2] * R / (big ? 90 : 14), 901), dn = big ? o.tree * (patch > .42 ? 1 : .25) + o.bush * .5 : o.grass * (.35 + patch); if (q > dn) continue;
    const g = h(d[0], d[1], d[2], 2); if (sea !== undefined && g < sea + (big ? 3 : 1.6) || g > o.line + (big ? -500 : 100)) continue; const e = 1.5 / R, g2 = h(d[0] - Math.sin(lo) * e, d[1] + Math.cos(lo) * e, d[2], 2), g3 = h(d[0] - Math.sin(la) * Math.cos(lo) * e, d[1] - Math.sin(la) * Math.sin(lo) * e, d[2] + cl * e, 2), sl = Math.hypot(g2 - g, g3 - g) / 1.5; if (sl > (big ? .75 : .6)) continue;
    let c, H, w; if (!big) { c = o.dry > pick ? 5 : 4; H = .22 + .34 * z * z + .12 * patch; w = 1.5; } else if (q < o.tree * (patch > .42 ? 1 : .25)) { if (pick < o.con) { c = 0; H = 7 + 13 * z; w = .5; } else if (pick < o.con + o.palm) { c = 2; H = 7 + 8 * z; w = .85; } else { c = 1; H = 5 + 11 * z; w = .95; } } else { c = o.dry > pick ? 6 : 3; H = 1.15 + 1.1 * z; w = 1.35; }
    const y = R + g - H * .015 - sl * w * H * (big ? .06 : .25), p = k * 8; out[p] = d[0] * y - A[0]; out[p + 1] = d[1] * y - A[1]; out[p + 2] = d[2] * y - A[2]; out[p + 3] = H; out[p + 4] = c; out[p + 5] = a; out[p + 6] = w; out[p + 7] = ord;
  }
  postMessage({ t: 'plants', id, key, out }, [out.buffer]);
}
onmessage = ({ data: m }) => {
  if (m.t === 'body') bodies.set(m.id, { spec: m.spec, h: makeHeight(m.spec) });
  else if (m.t === 'region') { const B = bodies.get(m.id); if (B) { B.spec.regions.push(m.r); B.h = makeHeight(B.spec); } }   // close-up terrain that arrived later
  else if (m.t === 'drop') bodies.delete(m.id);
  else if (m.t === 'chunk') chunk(m);
  else if (m.t === 'paint') paint(m.id);
  else if (m.t === 'plants') plants(m);
};
