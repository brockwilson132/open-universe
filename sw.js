// Keeps the game's files on this device. files.json lists every file with a fingerprint, so an update downloads only what changed.
const STORE = 'open-universe', ROOT = new URL('./', self.location).href; let list = null, busy = null;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const fresh = async (path, ms) => { const r = await fetch(ROOT + path + '?t=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(path + ' ' + r.status); return r; };
const key = (path, h) => ROOT + path + '?v=' + h;
async function getList(renew) {
  if (list && !renew) return list; const c = await caches.open(STORE);
  try { const r = await fresh('files.json', 6000), copy = r.clone(); list = await r.json(); await c.put(ROOT + 'files.json', copy); const keep = new Set(Object.entries(list).map(([p, h]) => key(p, h))); for (const q of await c.keys()) if (q.url.includes('?v=') && !keep.has(q.url)) await c.delete(q); }
  catch { if (!list) { const r = await c.match(ROOT + 'files.json'); list = r ? await r.json() : {}; } }
  return list;
}
async function page() { busy = getList(true); const c = await caches.open(STORE); try { const r = await fresh('index.html', 6000); await busy; await c.put(ROOT + 'index.html', r.clone()); return r; } catch (e) { const r = await c.match(ROOT + 'index.html'); if (r) return r; throw e; } }
async function keep(c, path, h, r) { const b = await r.arrayBuffer(), d = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(v => v.toString(16).padStart(2, '0')).join(''); if (d.startsWith(h)) await c.put(key(path, h), new Response(b, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } })); }
async function file(e, path) {
  if (busy) await busy; const L = await getList(), h = L[path]; if (!h) return fetch(e.request); const c = await caches.open(STORE), hit = await c.match(key(path, h)); if (hit) return hit;
  const r = await fetch(ROOT + path + '?v=' + h); if (!r.ok) return r; const copy = r.clone(); e.waitUntil(keep(c, path, h, copy).catch(() => { })); return r;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(ROOT) || u.search.startsWith('?v=') || u.search.startsWith('?t=')) return;
  const path = decodeURIComponent(u.href.slice(ROOT.length).split(/[?#]/)[0]);
  if (e.request.mode === 'navigate') { if (!path || path === 'index.html') { const p = page(); e.waitUntil(p.catch(() => { })); e.respondWith(p); } return; }
  e.respondWith(file(e, path));
});
