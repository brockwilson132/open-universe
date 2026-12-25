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
  return r;
}

const D2R = Math.PI / 180;
// spec: {R, kind, seed, amp, sea, rough, crater, map:{W,H,data}, regions:[{lat,lon,mpp,W,H,data,base}], tri:[a,b,c]}
export function makeHeight(spec) {
  const { R, kind, seed = 1, map, regions = [] } = spec;
  const rough = spec.rough ?? 1, cr = spec.crater ?? 0, amp = spec.amp ?? R * .0015;
  const px = map ? 2 * Math.PI * R / map.W : 0;
  for (const g of regions) {
    const la = g.lat * D2R, lo = g.lon * D2R;
    g.n = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
    g.e = [-Math.sin(lo), Math.cos(lo), 0];
    g.o = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)];
    g.ext = Math.max(g.W, g.H) * g.mpp * .75 / R;
    if (map) g.base = sampleMap(map, lo, la);
  }
  if (kind === 'gas') return () => 0;
  // Returns metres above the reference radius. minL = smallest wavelength (m) worth adding.
  return function height(x, y, z, minL = 2) {
    let h = 0, detail = 1, L0 = R * .9;
    if (map) {
      const lat = Math.asin(Math.max(-1, Math.min(1, z))), lon = Math.atan2(y, x);
      h = sampleMap(map, lon, lat); L0 = px * 1.4;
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
    for (const g of regions) {
      const dn = x * g.n[0] + y * g.n[1] + z * g.n[2];
      if (dn < Math.cos(g.ext)) continue;
      const e = (x * g.e[0] + y * g.e[1] + z * g.e[2]) * R / g.mpp + g.W / 2 + (g.ox || 0), n = g.H / 2 + (g.oy || 0) - (x * g.o[0] + y * g.o[1] + z * g.o[2]) * R / g.mpp;
      const ed = Math.min(e, n, g.W - 1 - e, g.H - 1 - n);
      if (ed <= 1) continue;
      const w = Math.min(1, (ed - 1) / (g.W * .13)), ws = w * w * (3 - 2 * w);
      const xi = Math.floor(e), yi = Math.floor(n), fx = e - xi - .5, fy = n - yi - .5;
      const wx = [.5 * (.5 - fx) ** 2, .75 - fx * fx, .5 * (.5 + fx) ** 2], wy = [.5 * (.5 - fy) ** 2, .75 - fy * fy, .5 * (.5 + fy) ** 2];
      let q = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) q += wx[i] * wy[j] * g.data[Math.max(0, Math.min(g.H - 1, yi + j - 1)) * g.W + Math.max(0, Math.min(g.W - 1, xi + i - 1))];
      h = h * (1 - ws) + (q + (g.base || 0)) * ws; if (ws > .5) { L0 = Math.min(L0, g.mpp * 1.5); detail = .75; }
    }
    const sea = spec.sea, wet = sea !== undefined ? Math.max(0, Math.min(1, (h - sea) / 60)) : 1;
    if (wet <= 0) return h;
    // Fractal detail from the map's resolution down to about 2 m
    let L = L0, s = seed + 100, mask = .45 + .75 * Math.max(0, .5 + noise(x * R / 9e4, y * R / 9e4, z * R / 9e4, seed + 77));
    if (kind === 'lump') mask = .8;
    const X = x * R, Y = y * R, Z = z * R;
    let sum = 0;
    while (L > minL) {
      const k = 1 / L, a = L * (L > 3000 ? .030 : L > 300 ? .042 : L > 30 ? .036 : .026) * rough;
      sum += a * noise(X * k, Y * k, Z * k, s++); L *= .47;
    }
    h += sum * mask * detail * wet;
    if (cr > 0) {
      let c = Math.min(L0 * 2.2, R * .35), q = 0, i = 0;
      while (c > minL * 3 && c > 14 && i < 7) { const k = 1 / c; q += c * craters(X * k, Y * k, Z * k, seed + 300 + i, Math.min(.75, cr * (.5 + i * .06))); c *= .27; i++; }
      h += q * (L0 > 3e4 ? .55 : .8);
    }
    return h;
  };
}

export async function loadHgz(url, W, H) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  let buf = await r.arrayBuffer(); const u = new Uint8Array(buf, 0, 2);
  if (u[0] === 0x1f && u[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const b = new Uint8Array(buf), n = W * H, data = new Int16Array(n);
  for (let y = 0, i = 0; y < H; y++) { let v = 0; for (let x = 0; x < W; x++, i++) { v = (v + (b[i] | b[n + i] << 8)) << 16 >> 16; data[i] = v; } }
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
