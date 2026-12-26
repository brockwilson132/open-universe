// Measured worlds: real elevation maps, close-up terrain around famous places, and sharper color near you.
import * as THREE from 'three';
import { makeHeight, loadHgz } from './terrain.js';
import { pool, Q } from './bodies.js';
import { PATCHES, TILES } from './mapdata.js';
import { R } from './main.js';

const w = (n, k, o = {}) => ({ dem: n, demAt: 'map/h_' + n + '.hz', demK: k, patches: PATCHES[n], ...o });
// What bodies.js lays over the entry in BODIES. demK: meters per unit in the file.
export const WORLD = {
  Earth: w('earth', 8, { rugged: 'map/earth_r.bin', tex: '../map/earth' }), Moon: w('moon', 8, { tex: '../map/moon' }), Mars: w('mars', 8, { tex: '../map/mars' }), Mercury: w('mercury', 6), Venus: w('venus', 8, { tex: '../map/venus' }), Ceres: w('ceres', 4), Vesta: w('vesta', 4), Phobos: w('phobos', 1), Pluto: w('pluto', 5, { tex: '../map/pluto' }), Charon: w('charon', 5, { tex: '../map/charon' }), Uranus: { tex: '../map/uranus', rings: { tex: '../map/uranus_rings', a: 41800, b: 51200, op: .5 } },
};
const D = Math.PI / 180, dir = p => p.d ??= [Math.cos(p.lat * D) * Math.cos(p.lon * D), Math.cos(p.lat * D) * Math.sin(p.lon * D), Math.sin(p.lat * D)];

// ---------- close-up terrain, fetched when you come near
const got = b => b.spec.got ??= new Map();   // patch -> 1 loading, 2 here, 3 failed. Lives and dies with the loaded world
const apart = (b, p, d) => { const q = dir(p), x = q[0] - d[0], y = q[1] - d[1], z = q[2] - d[2]; return Math.sqrt(x * x + y * y + z * z) * b.R; };
const covers = (b, p, d) => apart(b, p, d) < p.W * p.mpp * .72;
function fetchPatch(b, p) {
  const sp = b.spec, G = got(b), old = G.get(p); if (old) return old.job; const e = { st: 1 }; G.set(p, e);
  return e.job = loadHgz('map/p/' + p.f + '.hz', p.W, p.W).then(m => {
    if (b.spec !== sp) return; const r = { lat: p.lat, lon: p.lon, W: p.W, H: p.W, mpp: p.mpp, z: p.z, k: p.k, data: m.data }; sp.regions.push(r); b.height = makeHeight(sp); pool.all({ t: 'region', id: b.id, r });
    e.st = 2; b.lod?.renew(dir(p), p.W * p.mpp * .72 / b.R);
  }).catch(x => { e.st = 3; console.warn('terrain', p.f, x.message); });
}
export const fine = (b, d) => !b.patches || !!b.spec && b.patches.every(p => !covers(b, p, d) || (got(b).get(p)?.st || 0) > 1);
export async function close(b, d) { // never waits longer than 12 seconds
  if (!b.patches || !b.spec) return; await Promise.race([Promise.all(b.patches.filter(p => covers(b, p, d)).map(p => fetchPatch(b, p))), new Promise(r => setTimeout(r, 12000))]);
}

// ---------- color tiles: a 4 x 4 window that follows you over the world map. Tile (x, y) always sits at (x mod 4, y mod 4), so moving on only loads the new ones
const N = 4, PX = 512, blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
let tm = null, own = null, slot = [], empty = null, live = 0; const box = new THREE.Box2(), at = new THREE.Vector2(), here = [0, 0, 0];
export const win = () => tm || blank;
function open(b) {
  if (!tm) { const n = N * PX; tm = new THREE.DataTexture(new Uint8Array(n * n * 4), n, n); tm.magFilter = tm.minFilter = THREE.LinearFilter; tm.wrapS = tm.wrapT = THREE.RepeatWrapping; tm.needsUpdate = true; empty = new THREE.DataTexture(new Uint8Array(PX * PX * 4), PX, PX); empty.needsUpdate = true; R.initTexture(tm); tm.image = { data: null, width: n, height: n }; }   // it lives on the graphics chip only
  if (own && own.u) own.u.uT.value.z = 0; own = b; slot = Array(N * N).fill(null); if (b) b.u.tm.value = tm;
}
const put = (t, i, j) => { box.min.set(0, 0); box.max.set(PX, PX); at.set(i * PX, j * PX); R.copyTextureToTexture(t, tm, box, at); };
const has = (T, x, y) => { const i = y * T.nx + x, s = T.bits ??= atob(T.has); return s.charCodeAt(i >> 3) >> (i & 7) & 1; };
async function tile(b, T, x, y, k) {
  live++; let bm; try { const r = await fetch('map/' + T.dir + '/' + y + '_' + x + '.webp'); if (!r.ok) throw new Error(r.status); bm = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); } catch (e) { console.warn('color tile', x, y, e.message); }
  live--; if (!bm) return; ready.push([b, k, x, y, bm]);
}
const ready = [];
function color(b, cam, l, alt) {
  const T = TILES[b.n]; if (!T) return; const on = alt < T.top && Q.tex > 0; if (!on) { if (own === b) b.u.uT.value.z = 0; return; }
  if (own !== b) { if (own && own.at < alt / b.R) return; open(b); } b.at = alt / b.R;
  const u = b.u.uT.value, px = (Math.atan2(cam[1], cam[0]) / (2 * Math.PI) + .5) * T.nx, py = (.5 - Math.asin(cam[2] / l) / Math.PI) * T.ny; if (!u.z || Math.abs(px - u.x) > .6 || Math.abs(py - u.y) > .6) { u.x = Math.round(px); u.y = Math.min(T.ny - 1, Math.max(1, Math.round(py))); }
  u.z = T.nx; u.w = T.ny;
  const q = ready.shift(); if (q) { const [qb, k, x, y, bm] = q, s = slot[k]; if (qb === own && s === y * T.nx + x) { const t = new THREE.Texture(bm); put(t, k % N, k / N | 0); t.dispose(); } bm.close(); }   // one a frame, about a millisecond
  let need = 0; for (let j = -2; j < 2; j++) for (let i = -2; i < 2; i++) { const y = u.y + j; if (y < 0 || y >= T.ny) continue; const x = ((u.x + i) % T.nx + T.nx) % T.nx, k = (y % N) * N + x % N, id = y * T.nx + x; if (slot[k] === id) continue; if (need || live > 3) continue; need = 1; slot[k] = id; put(empty, x % N, y % N); if (has(T, x, y)) tile(b, T, x, y, k); }
}
let tick = 0;
export function step(b, cam, l) { // every frame for each loaded world
  const alt = l - b.R; if (alt > b.R * 1.5) { if (own === b) b.u.uT.value.z = 0; return; } color(b, cam, l, alt);
  if (!b.patches || (tick = (tick + 1) % 23)) return; here[0] = cam[0] / l; here[1] = cam[1] / l; here[2] = cam[2] / l; const G = got(b); let n = 0; for (const e of G.values()) if (e.st === 1) n++;
  for (const p of b.patches) { if (n > 1) break; if (G.has(p)) continue; const s = p.W * p.mpp, a = Math.max(0, apart(b, p, here) - s * .7); if (Math.hypot(a, alt) < Math.max(3e4, s * 1.6)) { fetchPatch(b, p); n++; } }
}
