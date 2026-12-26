// Lists from elsewhere as titles for this library: the CSV files IMDb and Letterboxd give.
(function (root) {
  // Rows of a CSV file. Quoted fields may hold commas, quotes and line breaks.
  function rows(text) {
    const out = [[]];
    let field = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c !== '"') field += c; else if (text[i + 1] === '"') { field += c; i++; } else quoted = false; }
      else if (c === '"') quoted = true;
      else if (c === ',') { out.at(-1).push(field); field = ''; }
      else if (c === '\n') { out.at(-1).push(field); field = ''; out.push([]); }
      else if (c !== '\r') field += c;
    }
    out.at(-1).push(field);
    return out.filter(r => r.some(Boolean));
  }
  const table = text => { const [head, ...all] = rows(text.replace(/^\ufeff/, '')); return all.map(r => Object.fromEntries((head || []).map((h, i) => [h.trim(), (r[i] || '').trim()]))); };
  const TYPES = [[/episode|game|podcast|music/i, null], [/mini/i, 'MINI'], [/short/i, 'SHORT'], [/movie|film|video|special/i, 'MOVIE'], [/series/i, 'TV']];
  // Ratings are of what was seen. A list without one is of what to see, unless its name says otherwise.
  function imdb(all) {
    return all.map(r => {
      const format = (TYPES.find(([re]) => re.test(r['Title Type'])) || [0, ''])[1], score = +r['Your Rating'] || 0;
      return format === null ? null : { title: r.Title, native: r['Original Title'] || '', imdb: r.Const, format, year: +r.Year || 0, score, genres: r.Genres || '', by: r.Directors || '', community: Math.round((+r['IMDb Rating'] || 0) * 10),
        duration: ['MOVIE', 'SHORT'].includes(format) ? +r['Runtime (mins)'] || 0 : 0, status: score ? 'done' : 'want', times: score ? 1 : 0 };
    });
  }
  // One film may be there several times, once for each day it was watched.
  function letterboxd(all, name) {
    const want = /watchlist/i.test(name), by = new Map();
    for (const r of all) {
      const key = r.Name + '|' + r.Year, old = by.get(key), day = r['Watched Date'] || '', score = Math.round((+r.Rating || 0) * 2);
      if (old) { old.times++; if (day > old.finished) old.finished = day; old.score = score || old.score; }
      else by.set(key, { title: r.Name, year: +r.Year || 0, format: 'MOVIE', status: want ? 'want' : 'done', times: want ? 0 : 1, finished: day, score, notes: r.Review || '' });
    }
    return [...by.values()];
  }
  // Null when the file is neither.
  function list(text, name = '') {
    const all = table(text), first = all[0] || {};
    const got = 'Const' in first && 'Title' in first ? imdb(all) : 'Name' in first && 'Letterboxd URI' in first ? letterboxd(all, name) : null;
    return got && got.filter(b => b?.title);
  }
  const api = { list };
  if (typeof module !== 'undefined') module.exports = api; else root.Import = api;
})(this);
