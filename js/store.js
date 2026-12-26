// The films and series live in this browser's IndexedDB. Backups are plain JSON files.
// The books site shares this address on GitHub Pages, so every name kept here has "screen" in it.
(function () {
  const TEXT = ['title', 'native', 'alt', 'by', 'genres', 'series', 'where', 'notes'];
  const PICK = {
    status: ['', 'want', 'watching', 'done', 'paused', 'dropped'],
    level: ['', 'now', 'soon', 'maybe'],
    format: ['', 'MOVIE', 'SHORT', 'TV', 'MINI'],
    airing: ['', 'FINISHED', 'RELEASING', 'NOT_YET_RELEASED', 'CANCELLED', 'HIATUS'],
  };
  // Whole numbers and their largest value. 0 = not known.
  const NUM = { at: 9999, episodes: 9999, duration: 999, score: 10, year: 2200, wd: 1e10, tvmaze: 1e9, times: 99, nextEp: 9999, nextAt: 1e11, community: 100 };
  const DAY = /^\d{4}-\d\d-\d\d$/;
  const COVER = /^(data:image\/(webp|jpeg|png);base64,[\w+/=]+|https:\/\/(static\.tvmaze\.com|upload\.wikimedia\.org)\/[\w./%(),!~:*'+-]+)$/;

  const film = b => b.format === 'MOVIE' || b.format === 'SHORT';

  // A link to watch on: web addresses only, so a backup file can't slip in anything that runs.
  function link(raw) {
    let text = String(raw?.url ?? '').trim();
    if (!text) return null;
    if (!/^[a-z][a-z\d+.-]*:/i.test(text)) text = 'https://' + text;
    try {
      const u = new URL(text);
      if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') || text.length > 2000) return null;
      return { name: String(raw.name ?? '').trim().slice(0, 80), url: u.href };
    } catch { return null; }
  }
  // Only known fields, in known shapes: backup files are checked through here too.
  function clean(raw) {
    const b = {};
    b.id = typeof raw.id === 'string' && /^[\w-]{4,64}$/.test(raw.id) ? raw.id : globalThis.crypto?.randomUUID?.() || 's' + Date.now() + Math.random().toString(36).slice(2);
    for (const k of TEXT) b[k] = raw[k] == null ? '' : String(raw[k]).trim().slice(0, 5000);
    for (const k in PICK) b[k] = PICK[k].includes(raw[k]) ? raw[k] : '';
    for (const k in NUM) { const n = Math.round(+raw[k]); b[k] = n > 0 ? Math.min(NUM[k], n) : 0; }
    for (const k of ['top', 'fav', 'sample', 'offlist']) b[k] = raw[k] === true;
    for (const k of ['started', 'finished']) b[k] = DAY.test(raw[k]) ? raw[k] : '';
    b.imdb = /^tt\d{5,12}$/.test(raw.imdb) ? raw.imdb : '';
    if (film(b)) b.episodes = 1;
    // How many episodes each season has. Once they don't add up to the total (it was typed by hand), they are dropped.
    b.seasons = (Array.isArray(raw.seasons) ? raw.seasons : []).filter(n => Number.isInteger(n) && n > 0).slice(0, 200);
    if (b.seasons.reduce((s, n) => s + n, 0) !== b.episodes) b.seasons = [];
    b.links = (Array.isArray(raw.links) ? raw.links : []).map(link).filter(Boolean).slice(0, 20);
    // The episode reached on each day, oldest first.
    b.log = (Array.isArray(raw.log) ? raw.log : []).filter(e => Array.isArray(e) && DAY.test(e[0]) && Number.isInteger(e[1]) && e[1] >= 0 && e[1] < 1e4).map(e => [e[0], e[1]]).slice(-800);
    b.tint = /^#[0-9a-f]{6}$/i.test(raw.tint) ? raw.tint : '';
    b.cover = COVER.test(raw.cover) ? raw.cover : '';
    b.added = Number(raw.added) || Date.now();
    b.updated = Number(raw.updated) || Date.now();
    // What doesn't go with the list it is on is dropped.
    if (b.status === 'done') { b.times = b.times || 1; b.at = b.at || b.episodes; }
    if (b.status === 'want') b.at = 0; else { b.top = false; b.level = ''; }
    if (b.episodes && b.at > b.episodes) b.at = b.episodes;
    return b;
  }

  let db;
  const open = () => new Promise((ok, no) => {
    const r = indexedDB.open('my-screen', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('titles', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  const run = (mode, fn) => new Promise((ok, no) => {
    const tx = db.transaction('titles', mode), req = fn(tx.objectStore('titles'));
    tx.oncomplete = () => ok(req && req.result);
    tx.onerror = tx.onabort = () => no(tx.error);
  });
  // Other open tabs load their list again after a change here.
  const channel = typeof window !== 'undefined' && 'BroadcastChannel' in window ? new BroadcastChannel('my-screen') : null;
  const tell = r => { channel?.postMessage('changed'); return r; };

  const api = {
    clean, link, film,
    // Episodes seen on each day: what each entry adds to the one before it.
    daily(b) { const out = []; for (let i = 1; i < b.log.length; i++) { const n = b.log[i][1] - b.log[i - 1][1]; if (n > 0) out.push([b.log[i][0], n]); } return out; },
    // Every episode seen, with the times it was watched again. A series seen may have had episodes since.
    seen: b => b.status === 'done' ? b.times * (b.at || 1) : b.times * (b.episodes || 1) + b.at,
    // Where the nth episode falls: its season, and its number there.
    spot(b, n) { let e = n; for (let i = 0; i < b.seasons.length; i++) { if (e <= b.seasons[i]) return { s: i + 1, e }; e -= b.seasons[i]; } return { s: 0, e: n }; },
    async all() { db = db || await open(); return run('readonly', s => s.getAll()); },
    put: list => run('readwrite', s => { list.forEach(b => s.put(b)); }).then(tell),
    remove: ids => run('readwrite', s => { ids.forEach(id => s.delete(id)); }).then(tell),
    onChange: fn => channel?.addEventListener('message', fn),
  };
  if (typeof module !== 'undefined') module.exports = api; else window.Store = api;
})();
