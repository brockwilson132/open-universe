// Height functions shared by the terrain worker and the main thread.
// Directions are unit vectors in the body-fixed frame: +z = north pole, +x = longitude 0.

const G = new Float64Array([1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1]);
function hash3(x, y, z, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245); h = Math.imul(h ^ (h >>> 16), 2246822519);
  return (h ^ (h >>> 15)) >>> 0;
}
// Gradient noise in 3D, about -1..1
export function noise(x, y, z, s) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const a = x - X, b = y - Y, c = z - Z;
  const u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), w = c * c * c * (c * (c * 6 - 15) + 10);
  let r = 0;
  for (let i = 0; i < 8; i++) {
    const i0 = i & 1, i1 = (i >> 1) & 1, i2 = i >> 2;
    const g = (hash3(X + i0, Y + i1, Z + i2, s) % 12) * 3;
    r += (G[g] * (a - i0) + G[g + 1] * (b - i1) + G[g + 2] * (c - i2)) * (i0 ? u : 1 - u) * (i1 ? v : 1 - v) * (i2 ? w : 1 - w);
  }
  return r;
}
export function fbm(x, y, z, s, n) {
  let a = 1, r = 0, t = 0;
  for (let i = 0; i < n; i++) { r += a * noise(x, y, z, s + i); t += a; a *= .5; x *= 2.03; y *= 2.03; z *= 2.03; }
  return r / t;
}
// Craters scattered in 3D cells. x,y,z in cell units. Returns relative depth for a crater of radius 1.
function craters(x, y, z, s, dens) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  let r = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const h = hash3(X + i, Y + j, Z + k, s);
    if ((h & 1023) > dens * 1024) continue;
    const cx = X + i + .2 + .6 * ((h >>> 10 & 127) / 127), cy = Y + j + .2 + .6 * ((h >>> 17 & 127) / 127), cz = Z + k + .2 + .6 * ((h >>> 24) / 255);
    const q = .14 + .3 * ((h >>> 5 & 63) / 63) ** 2;
    const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / q;
    if (d > 2) continue;
    const e = d < 1 ? (d * d * 1.25 - 1) : .25 * (2 - d) ** 3;     // bowl, raised rim, ejecta apron
    r += e * q * .42;
  }
  return r;
}

export function sampleMap(m, lon, lat) {        // smooth quadratic B-spline sample
  const { W, H, data } = m;
  const u = ((lon / (2 * Math.PI) + .5) % 1 + 1) % 1 * W, v = Math.min(H - .501, Math.max(.501, (.5 - lat / Math.PI) * H));
  const x = Math.floor(u), y = Math.floor(v), fx = u - x - .5, fy = v - y - .5;
  const wx = [.5 * (.5 - fx) ** 2, .75 - fx * fx, .5 * (.5 + fx) ** 2], wy = [.5 * (.5 - fy) ** 2, .75 - fy * fy, .5 * (.5 + fy) ** 2];
  let r = 0;
  for (let j = 0; j < 3; j++) { const Y = Math.min(H - 1, Math.max(0, y + j - 1)) * W; for (let i = 0; i < 3; i++) r += wx[i] * wy[j] * data[Y + (x + i - 1 + W) % W]; }
  return m.k ? r * m.k : r;
}

const D2R = Math.PI / 180;
// spec: {R, kind, seed, amp, sea, rough, crater, map:{W,H,data}, regions:[{lat,lon,mpp,W,H,data,base}], tri:[a,b,c]}
export function makeHeight(spec) {
  const { R, kind, seed = 1, map, regions = [] } = spec;
  const rough = spec.rough ?? 1, cr = spec.crater ?? 0, amp = spec.amp ?? R * .0015;
  const px = map ? 2 * Math.PI * R / map.W : 0;
  regions.sort((a, b) => b.mpp - a.mpp);   // wide ones first, closer ones over them
  for (const g of regions) {
    const la = g.lat * D2R, lo = g.lon * D2R;
    g.n = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
    g.e = [-Math.sin(lo), Math.cos(lo), 0];
    g.o = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)];
    g.ext = Math.max(g.W, g.H) * g.mpp * .75 / R;
    g.base = g.z ?? (map ? sampleMap(map, lo, la) : 0); g.co = Math.cos(g.ext); g.k ??= 1;
  }
  const kw = [], km = []; let nk = 0;
  const lay = (x, y, z, h) => { nk = 0;   // measured close-up terrain over the global map; kw, km: how much of it counts here and its pixel size
    for (const g of regions) {
      const dn = x * g.n[0] + y * g.n[1] + z * g.n[2];
      if (dn < g.co) continue;
      const e = (x * g.e[0] + y * g.e[1] + z * g.e[2]) * R / g.mpp + g.W / 2 + (g.ox || 0), n = g.H / 2 + (g.oy || 0) - (x * g.o[0] + y * g.o[1] + z * g.o[2]) * R / g.mpp;
      const ed = Math.min(e, n, g.W - 1 - e, g.H - 1 - n);
      if (ed <= 1) continue;
      const w = Math.min(1, (ed - 1) / (g.W * .13)), ws = w * w * (3 - 2 * w);
      const xi = Math.floor(e), yi = Math.floor(n), fx = e - xi - .5, fy = n - yi - .5;
      const wx = [.5 * (.5 - fx) ** 2, .75 - fx * fx, .5 * (.5 + fx) ** 2], wy = [.5 * (.5 - fy) ** 2, .75 - fy * fy, .5 * (.5 + fy) ** 2];
      let q = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) q += wx[i] * wy[j] * g.data[Math.max(0, Math.min(g.H - 1, yi + j - 1)) * g.W + Math.max(0, Math.min(g.W - 1, xi + i - 1))];
      h = h * (1 - ws) + (q * g.k + g.base) * ws; kw[nk] = ws; km[nk++] = g.mpp;
    } return h; };
  if (kind === 'gas') return () => 0;
  // Known summits, valleys along real water courses and dune fields (places.js SHAPES), and how rugged each region is
  const SH = spec.shapes, ruf = spec.ruf, K = R / 1000, dirD = (a, o) => { a *= D2R; o *= D2R; return [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)]; }, disc = (la, lo, km, w = 1) => ({ n: dirD(la, lo), km, c: Math.cos(Math.min(3, km * w / K)) }), rag = (q, x, y, z) => { const k = K / q.km, a = noise(x * k * 2.2, y * k * 2.2, z * k * 2.2, seed + 431), b = noise(x * k * 7, y * k * 7, z * k * 7, seed + 432); return a * .30 + b * .10; };
  const peaks = (SH?.peaks || []).map(q => ({ ...disc(q[0], q[1], q[3], 1.3), up: q[2] - (map ? Math.max(0, lay(...dirD(q[0], q[1]), sampleMap(map, q[1] * D2R, q[0] * D2R))) : 0), el: q[2], isle: !!map && sampleMap(map, q[1] * D2R, q[0] * D2R) < 0 })), dunes = (SH?.dunes || []).map(q => ({ ...disc(q[0], q[1], q[2]), h: q[3], L: 260 + q[3] * 6 })), flats = (SH?.flats || []).map(q => ({ ...disc(q[0], q[1], q[3], 1.3), r: q[2], up: q[4] || 0, k: q[5] || 4 }));
  const cuts = (SH?.cuts || []).map(q => { const p = q.p.map(v => dirD(v[0], v[1])), m = [0, 0, 0]; for (const v of p) for (let i = 0; i < 3; i++) m[i] += v[i]; const l = Math.hypot(...m); for (let i = 0; i < 3; i++) m[i] /= l; let c = 1; for (const v of p) c = Math.min(c, v[0] * m[0] + v[1] * m[1] + v[2] * m[2]); return { ...q, v: p, n: m, c: Math.cos(Math.acos(Math.min(1, c)) + (q.w + q.s) * 1.5 / K) }; });
  const rough01 = (la, lo) => { const W = 512, H = 256, u = (lo / 6.283185307 + .5) * W - .5, v = Math.min(H - 1.001, Math.max(0, (.5 - la / Math.PI) * H - .5)), x = Math.floor(u), y = Math.floor(v), a = u - x, b = v - y, X = (x + W) % W, X1 = (x + 1 + W) % W, i = y * W, j = i + W; return ((ruf[i + X] * (1 - a) + ruf[i + X1] * a) * (1 - b) + (ruf[j + X] * (1 - a) + ruf[j + X1] * a) * b) / 255; };
  // Returns metres above the reference radius. minL = smallest wavelength (m) worth adding.
  return function height(x, y, z, minL = 2) {
    let h = 0, L0 = R * .9, rg = 1, still = 1; nk = 0;
    if (map) {
      const lat = Math.asin(Math.max(-1, Math.min(1, z))), lon = Math.atan2(y, x);
      h = sampleMap(map, lon, lat); L0 = px * 1.4;
      if (ruf) { rg = rough01(lat, lon); const am = 1 - Math.max(0, Math.abs(h) - 300) / 600; if (am > 0 && Math.abs(lat) < 1.4) { // ragged coasts instead of map squares
        let a = 0, b = 0, w = am * Math.min(9, px * .00046) / K; for (const L of [48, 15, 5, 1.6]) { if (L * 1000 < minL) break; const k = K / L; a += noise(x * k, y * k, z * k, seed + 421) * w; b += noise(x * k, y * k, z * k, seed + 422) * w; w *= .42; } h = sampleMap(map, lon + a / Math.cos(lat), lat + b); } }
      h = lay(x, y, z, h);
      if (SH) {
        for (const q of flats) { const c = x * q.n[0] + y * q.n[1] + z * q.n[2]; if (c > q.c) { let r = 1 - Math.sqrt(Math.max(0, 2 - 2 * c)) * K / q.km; if (r > 0) rg += (q.r - rg) * Math.min(1, r * 3); if (q.up && (r += rag(q, x, y, z)) > 0) h = Math.max(h, q.up * Math.min(1, r * q.k)); } }
        for (const q of peaks) { const c = x * q.n[0] + y * q.n[1] + z * q.n[2]; if (c > q.c) { let r = 1 - Math.sqrt(Math.max(0, 2 - 2 * c)) * K / q.km; if (q.isle) r += rag(q, x, y, z) * Math.min(1, (1 - r) * 3); if (r > 0) { if (q.isle) h = Math.max(h, q.el * r ** 1.2 - 12 * (1 - r)); else h += q.up * r ** 1.6; still -= .85 * r ** 8; } } }
        for (const q of cuts) { const c = x * q.n[0] + y * q.n[1] + z * q.n[2]; if (c <= q.c || h <= q.f) continue; let m = 1e9;
          for (let i = 1; i < q.v.length; i++) { const a = q.v[i - 1], b = q.v[i], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]; let t = (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez); t = t < 0 ? 0 : t > 1 ? 1 : t; const d = (px - ex * t) ** 2 + (py - ey * t) ** 2 + (pz - ez * t) ** 2; if (d < m) m = d; }
          m = Math.sqrt(m) * K; if (m > (q.w + q.s) * 1.5) continue; const n1 = noise(x * K / (q.s * .8), y * K / (q.s * .8), z * K / (q.s * .8), seed + 401), n2 = noise(x * K / (q.w * 2.2), y * K / (q.w * 2.2), z * K / (q.w * 2.2), seed + 402);
          let t = (m * (1 + n1 * .55) - q.w * (1 + n2 * .35)) / q.s; if (t >= 1) continue; if (t < 0) t = 0; if (q.step) { const a = t * 6, b = Math.floor(a), f = Math.max(0, (a - b - .5) * 2); t = (b + f * f * (3 - 2 * f)) / 6; } else t = t * t * (3 - 2 * t); h = q.f + (h - q.f) * t; if (t < .02) rg *= .2; else rg = Math.max(rg, .85); }
      }
    } else if (kind === 'lump') {
      h = R * (.2 * fbm(x * 1.3 + 7, y * 1.3, z * 1.3, seed, 4) - .06 * Math.abs(fbm(x * 3, y * 3, z * 3, seed + 9, 3))); L0 = R * .3;
    } else {
      const wx = noise(x * 1.7, y * 1.7, z * 1.7, seed + 50), wy = noise(x * 1.7 + 9, y * 1.7, z * 1.7, seed + 51);
      const a = x + .35 * wx, b = y + .35 * wy, c = z + .35 * noise(x * 1.7, y * 1.7 + 5, z * 1.7, seed + 52);
      const cont = fbm(a * 1.5, b * 1.5, c * 1.5, seed, 5);
      let ridge = 1 - Math.abs(fbm(a * 5, b * 5, c * 5, seed + 20, 5)) * 3.2; ridge = Math.max(0, ridge) ** 2;
      if (kind === 'ice') h = amp * (cont * .35 - .5 * Math.max(0, 1 - Math.abs(fbm(a * 4, b * 4, c * 4, seed + 31, 4)) * 14) * .35);
      else if (kind === 'lava') h = amp * (cont * .9 + ridge * .35 * Math.max(0, cont + .15) * 3 - .08);
      else h = amp * (cont * 1.7 + ridge * .8 * Math.max(0, cont + .1) * 2.5);
      L0 = R * .06;
    }
    if (!map && regions.length) h = lay(x, y, z, h);
    const sea = spec.sea, wet = sea !== undefined ? Math.max(0, Math.min(1, (h - sea) / 60)) : 1;
    if (wet <= 0) return h;
    // Fractal detail from the map's resolution down to about 2 m
    let L = L0, s = seed + 100, mask = .45 + .75 * Math.max(0, .5 + noise(x * R / 9e4, y * R / 9e4, z * R / 9e4, seed + 77));
    if (kind === 'lump') mask = .8;
    const X = x * R, Y = y * R, Z = z * R;
    let sum = 0;
    while (L > minL) {
      const k = 1 / L, a = L * (L > 3000 ? .030 : L > 300 ? .042 : L > 30 ? .036 : .026) * rough * (rg >= 1 ? 1 : L > 300 ? .06 + .94 * rg : L > 30 ? .22 + .78 * rg : .5 + .5 * rg);
      let f = 1; for (let i = 0; i < nk; i++) if (L > km[i] * 1.5) f *= 1 - kw[i];   // no invented relief where it was measured
      if (f > .004) sum += a * f * noise(X * k, Y * k, Z * k, s); s++; L *= .47;
    }
    h += sum * mask * wet * still;
    if (SH) for (const q of dunes) { const c = x * q.n[0] + y * q.n[1] + z * q.n[2]; if (c <= q.c || minL > q.L) continue; const r = Math.min(1, (1 - Math.sqrt(Math.max(0, 2 - 2 * c)) * K / q.km) * 4), k = 1 / q.L, w = noise(X * k * .3, Y * k * .3, Z * k * .3, seed + 411), a = noise(X * k + w, Y * k, Z * k * .6 + w, seed + 412), b = noise(X * k * 3.1, Y * k * 3.1, Z * k * 2.2, seed + 413); h += q.h * r * wet * (Math.max(0, 1 - Math.abs(a) * 2.3) ** 1.5 * .85 + Math.max(0, 1 - Math.abs(b) * 2.6) ** 1.5 * .12); }
    if (cr > 0) {
      let c = Math.min(L0 * 2.2, R * .35), q = 0, i = 0;
      while (c > minL * 3 && c > 14 && i < 7) { const k = 1 / c; let f = 1; for (let j = 0; j < nk; j++) if (c > km[j] * 6) f *= 1 - kw[j]; if (f > .004) q += c * f * craters(X * k, Y * k, Z * k, seed + 300 + i, Math.min(.75, cr * (.5 + i * .06))); c *= .27; i++; }
      h += q * (L0 > 3e4 ? .55 : .8);
    }
    return h;
  };
}

export async function loadHgz(url, W, H) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  let buf = await r.arrayBuffer(); const u = new Uint8Array(buf, 0, 2);
  if (u[0] === 0x1f && u[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const b = new Uint8Array(buf), n = b.length >> 1, two = url.endsWith('.hz'), data = new Int16Array(n); if (W * H !== n) { W = Math.round(Math.sqrt(n * 2)); H = n / W; }   // world maps may be any size, twice as wide as high
  for (let y = 0, i = 0; y < H; y++) { if (y % 192 === 191) await new Promise(r => setTimeout(r)); let v = 0; for (let x = 0; x < W; x++, i++) { let q = b[i] | b[n + i] << 8; if (two) q = q >>> 1 ^ -(q & 1); v = (v + q) << 16 >> 16; data[i] = two && y ? (v + data[i - W]) << 16 >> 16 : v; } }   // .hz: difference from left + upper - upper left
  return { W, H, data };
}

// Cube-sphere mapping. face 0..5, u,v in -1..1 -> unit direction
const T4 = Math.PI / 4;
export function cubeDir(f, u, v, o) {
  u = Math.tan(u * T4); v = Math.tan(v * T4);
  let x, y, z;
  switch (f) { case 0: x = 1; y = u; z = v; break; case 1: x = -1; y = -u; z = v; break; case 2: x = -u; y = 1; z = v; break; case 3: x = u; y = -1; z = v; break; case 4: x = -v; y = u; z = 1; break; default: x = v; y = u; z = -1; }
  const l = 1 / Math.sqrt(x * x + y * y + z * z); o[0] = x * l; o[1] = y * l; o[2] = z * l; return o;
}
