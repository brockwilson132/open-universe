// Keeps the game's files on this device. files.json lists every file with a fingerprint, so an update downloads only what changed.
// An update is all or nothing: the old version stays, complete, until every changed file has arrived. Then the new one takes over, and only once it runs are the old files removed.
const STORE = 'open-universe', ROOT = new URL('./', self.location).href; let list = null, busy = null, upd = null;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const fresh = async (path, ms) => { const r = await fetch(ROOT + path + '?t=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(path + ' ' + r.status); return r; };
const key = (path, h) => ROOT + path + '?v=' + h;
async function getList() { if (list) return list; const r = await (await caches.open(STORE)).match(ROOT + 'files.json'); return list ??= r ? await r.json() : {}; }
async function keep(c, path, h, r) { const b = await r.arrayBuffer(), d = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(v => v.toString(16).padStart(2, '0')).join(''); if (!d.startsWith(h)) return false; await c.put(key(path, h), new Response(b, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } })); return true; }
// Fetches the newest version. Resolves true when it is complete and in use, false when nothing could be fetched or something is missing.
async function update() {
  const c = await caches.open(STORE), old = await getList(), [a, b] = await Promise.all([fresh('files.json', 6000), fresh('index.html', 6000)]), next = await a.clone().json(), first = !Object.keys(old).length;
  if (!first) { // everything this device already had, and all code, in its new form
    const have = new Set((await c.keys()).map(q => q.url)), need = Object.entries(next).filter(([p, h]) => !have.has(key(p, h)) && (old[p] ? have.has(key(p, old[p])) : /\.(js|css|html|woff2)$/.test(p))); let bad = 0;
    await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { while (need.length && !bad) { const [p, h] = need.pop(); try { const r = await fetch(ROOT + p + '?v=' + h); if (!r.ok || !await keep(c, p, h, r)) bad = 1; } catch { bad = 1; } } })); if (bad) return false;
  }
  await c.put(ROOT + 'index.html', b); await c.put(ROOT + 'files.json', a); list = next; return true;
}
async function tidy() { const c = await caches.open(STORE), L = await getList(), n = new Set(Object.entries(L).map(([p, h]) => key(p, h))); if (!n.size || upd) return; for (const q of await c.keys()) if (q.url.includes('?v=') && !n.has(q.url)) await c.delete(q); }
async function page() { // waits a little for an update; a slow one goes on in the background and is used next time
  const c = await caches.open(STORE), L = await getList(), has = Object.keys(L).length && await c.match(ROOT + 'index.html'); if (!upd) { list = L; upd = update().catch(() => false).finally(() => { upd = null; }); } const u = upd;
  if (!has) { if (await u) return await c.match(ROOT + 'index.html'); return fetch(ROOT + 'index.html', { cache: 'no-store' }); }
  const late = Symbol(), r = await Promise.race([u, new Promise(q => setTimeout(q, 9000, late))]); if (r !== late) return r ? await c.match(ROOT + 'index.html') : has; const run = L; hold = run; u.then(() => { }); return has;
}
let hold = null;   // the version the open page started with, when a newer one arrived after it
async function file(e, path) {
  if (busy) await busy.catch(() => { }); const L = hold || await getList(), h = L[path]; if (!h) return fetch(e.request); const c = await caches.open(STORE), hit = await c.match(key(path, h)); if (hit) return hit;
  const r = await fetch(ROOT + path + '?v=' + h); if (!r.ok) return r; const copy = r.clone(); e.waitUntil(keep(c, path, h, copy).catch(() => { })); return r;
}
self.addEventListener('message', e => { if (e.data === 'works' && !hold) e.waitUntil(tidy().catch(() => { })); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(ROOT) || u.search.startsWith('?v=') || u.search.startsWith('?t=')) return;
  const path = decodeURIComponent(u.href.slice(ROOT.length).split(/[?#]/)[0]);
  if (e.request.mode === 'navigate') { if (!path || path === 'index.html') { hold = null; const p = page(); busy = p; e.waitUntil(p.then(() => upd).catch(() => { })); e.respondWith(p); } return; }
  e.respondWith(file(e, path));
});
