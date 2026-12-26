// Where titles come from. Series, their episodes and air times: TVmaze (tvmaze.com). Films, Arabic names and series TVmaze
// doesn't know: Wikidata, with posters and stories from Wikipedia. None of them needs a key. They are sent only the title
// being looked up, or the numbers of titles already here when their details are checked.
(function (root) {
  const Match = root.Match || require('./match.js');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const HEAD = typeof window === 'undefined' ? { 'User-Agent': 'screen-library/1.0' } : {};
  async function get(url, again = 2) {
    const r = await fetch(url, { headers: { ...HEAD, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    // Too many questions in a short while: wait as long as asked.
    if (r.status === 429 && again) { await wait(Math.min(30, +r.headers.get('Retry-After') || 5) * 1000); return get(url, again - 1); }
    if (!r.ok) throw Object.assign(new Error(r.status), { status: r.status });
    return r.json();
  }
  const plain = s => String(s || '').replace(/<\/p>\s*<p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' })[k]).trim();
  const arabic = s => /\p{Script=Arabic}/u.test(s);

  // The sources word genres in many ways ("science fiction film", "Science-Fiction"); here each has one name.
  const GENRES = [[/super ?hero/i, 'Superhero'], [/action|martial/i, 'Action'], [/adventure/i, 'Adventure'], [/animat/i, 'Animation'], [/comed|sitcom|parody|satir/i, 'Comedy'], [/crime|gangster|heist|police/i, 'Crime'], [/document/i, 'Documentary'], [/drama/i, 'Drama'],
    [/family|child/i, 'Family'], [/fantasy/i, 'Fantasy'], [/histor|biograph|period/i, 'History'], [/horror/i, 'Horror'], [/music/i, 'Music'], [/myster|detective/i, 'Mystery'], [/roman/i, 'Romance'], [/science.fiction|dystopia|cyberpunk/i, 'Science Fiction'], [/sport/i, 'Sports'], [/thriller|suspense|espionage|spy/i, 'Thriller'], [/\bwar\b/i, 'War'], [/^western/i, 'Western']];
  const genres = all => [...new Set(all.flatMap(g => GENRES.filter(([re]) => re.test(g)).map(x => x[1])))].slice(0, 5).join(', ');

  // ---------- TVmaze ----------
  const TV = 'https://api.tvmaze.com';
  const STATUS = { Running: 'RELEASING', Ended: 'FINISHED', 'To Be Determined': 'HIATUS', 'In Development': 'NOT_YET_RELEASED' };
  function fromShow(s) {
    const b = {
      title: s.name || '', native: '', alt: '', by: (s.network || s.webChannel)?.name || '', genres: genres([...(s.genres || []), s.type || '']), format: 'TV',
      airing: STATUS[s.status] || '', duration: s.averageRuntime || s.runtime || 0, year: +String(s.premiered || '').slice(0, 4) || 0, community: Math.round((s.rating?.average || 0) * 10),
      episodes: 0, seasons: [], tvmaze: s.id, imdb: s.externals?.imdb || '', cover: s.image?.original || '', weight: s.weight || 0,
    };
    const all = s._embedded?.episodes;
    if (all) {
      const eps = all.filter(e => e.number), seasons = [], now = Date.now();
      eps.forEach(e => { const last = seasons.at(-1); last && last.no === e.season ? last.n++ : seasons.push({ no: e.season, n: 1 }); });
      const next = eps.findIndex(e => e.airstamp && Date.parse(e.airstamp) > now);
      Object.assign(b, { episodes: eps.length, seasons: seasons.map(x => x.n), nextEp: next + 1, nextAt: next < 0 ? 0 : Date.parse(eps[next].airstamp) / 1000 | 0 });
      if (b.airing === 'FINISHED' && seasons.length === 1) b.format = 'MINI';
    }
    return b;
  }
  const show = async (id, ...embed) => get(`${TV}/shows/${id}?${['episodes', ...embed].map(e => `embed[]=${e}`).join('&')}`);

  // ---------- Wikidata ----------
  const FILM = { Q11424: 'MOVIE', Q29168811: 'MOVIE', Q202866: 'MOVIE', Q506240: 'MOVIE', Q93204: 'MOVIE', Q226730: 'MOVIE', Q20650540: 'MOVIE', Q24862: 'SHORT', Q17517379: 'SHORT' };
  const SHOW = { Q5398426: 'TV', Q1259759: 'MINI', Q581714: 'TV', Q117467246: 'TV', Q526877: 'TV', Q15416: 'TV' };
  const KIND = { ...SHOW, ...FILM };
  const wiki = (host, q) => get(`https://${host}/w/api.php?${new URLSearchParams({ format: 'json', formatversion: 2, origin: '*', ...q })}`);
  const num = q => +q.slice(1);
  const sparql = async (q, again) => (await get('https://query.wikidata.org/sparql?' + new URLSearchParams({ format: 'json', query: q }), again)).results.bindings;

  // Everything needed about many films or series in one question, a row for each fact.
  const WORDS = [['by', 'P57'], ['net', 'P449'], ['genre', 'P136']], VALUES = [['date', 'P577'], ['from', 'P580'], ['end', 'P582'], ['imdb', 'P345'], ['tvmaze', 'P8600'], ['name', 'P1476'], ['mins', 'P2047'], ['eps', 'P1113']];
  // "Part of the series" also covers lists of the best films, so only film series and franchises count.
  const SAGA = s => `${s} wdt:P31/wdt:P279* ?saga. VALUES ?saga { wd:Q24856 wd:Q196600 }`;
  async function items(ids) {
    if (!ids.length) return [];
    const rows = await sparql(`SELECT ?i ?p ?v WHERE { VALUES ?i { ${ids.map(i => 'wd:Q' + i).join(' ')} }
      { ?i rdfs:label ?v. FILTER(LANG(?v) IN ("en","ar","mul")) BIND("label" AS ?p) } UNION { ?i wdt:P31 ?v. BIND("kind" AS ?p) } UNION { ?i wikibase:sitelinks ?v. BIND("weight" AS ?p) }
      ${WORDS.map(([k, p]) => `UNION { ?i wdt:${p} ?${k}. ?${k} rdfs:label ?v. FILTER(LANG(?v) IN ("en","mul")) BIND("${k}" AS ?p) }`).join('\n')}
      UNION { ?i wdt:P179 ?part. ${SAGA('?part')} ?part rdfs:label ?v. FILTER(LANG(?v) IN ("en","mul")) BIND("part" AS ?p) }
      ${VALUES.map(([k, p]) => `UNION { ?i wdt:${p} ?v. BIND("${k}" AS ?p) }`).join('\n')}
      ${['en', 'ar'].map(l => `UNION { ?a schema:about ?i; schema:isPartOf <https://${l}.wikipedia.org/>; schema:name ?v. BIND("${l}wiki" AS ?p) }`).join('\n')} }`);
    const by = new Map(ids.map(i => [i, {}]));
    for (const r of rows) { const f = by.get(num(r.i.value.split('/').pop())); if (f) (f[r.p.value] ||= []).push({ v: r.v.value, l: r.v['xml:lang'] }); }
    return ids.map(id => [id, by.get(id)]).filter(([, f]) => f.label).map(([id, f]) => fromItem(id, f));
  }
  function fromItem(id, f) {
    const all = k => [...new Set((f[k] || []).map(x => x.v))], first = k => all(k)[0] || '', label = l => f.label.find(x => x.l === l)?.v || '';
    const kinds = all('kind').map(u => u.split('/').pop()), format = kinds.map(k => FILM[k]).find(Boolean) || kinds.map(k => SHOW[k]).find(k => k === 'MINI') || kinds.map(k => SHOW[k]).find(Boolean) || '';
    const film = format === 'MOVIE' || format === 'SHORT', native = f.name?.[0] || { v: '', l: '' }, ar = label('ar'), dates = [...all('date'), ...(film ? [] : all('from'))].map(d => Date.parse(d)).filter(Boolean).sort((a, b) => a - b), out = dates[0] || 0;
    const mins = Math.round(+first('mins')) || 0, eps = +first('eps') || 0, own = native.l.startsWith('ar') ? native.v : '';
    return {
      // Arabic films and series go by their Arabic name.
      title: own || label('en') || label('mul') || native.v || ar, native: native.v, alt: [...new Set([ar, own && label('en')])].filter(Boolean).join(' | '),
      by: (film ? all('by').slice(0, 2).join(', ') : first('net') || first('by')), genres: genres([...all('genre'), ...(kinds.some(k => ['Q29168811', 'Q202866', 'Q20650540', 'Q17517379', 'Q581714', 'Q117467246'].includes(k)) ? ['animated'] : []), ...(kinds.includes('Q93204') ? ['documentary'] : [])]),
      format, airing: film ? '' : f.end || (out && Date.now() - out > 3 * 31536e6) ? 'FINISHED' : '', episodes: film ? 1 : eps, seasons: [], duration: mins > 900 ? Math.round(mins / 60) : mins, year: out ? new Date(out).getUTCFullYear() : 0,
      nextAt: film && out > Date.now() ? out / 1000 | 0 : 0, series: first('part'), wd: id, imdb: all('imdb').find(x => /^tt/.test(x)) || '', tvmaze: +first('tvmaze') || 0,
      en: first('enwiki'), ar: first('arwiki'), weight: Math.min(100, +first('weight') || 0), cover: '',
    };
  }
  // Posters are the pictures at the top of the Wikipedia articles. A wide one is a still or a logo, so it isn't taken.
  async function posters(list) {
    for (const [host, k] of [['en.wikipedia.org', 'en'], ['ar.wikipedia.org', 'ar']]) {
      const some = list.filter(b => !b.cover && b[k]);
      for (let i = 0; i < some.length; i += 50) {
        const part = some.slice(i, i + 50), q = (await wiki(host, { action: 'query', prop: 'pageimages', piprop: 'original', pilicense: 'any', pilimit: 50, titles: part.map(b => b[k]).join('|') })).query, was = new Map((q.normalized || []).map(n => [n.from, n.to]));
        for (const b of part) { const o = q.pages.find(p => p.title === (was.get(b[k]) || b[k]))?.original; if (o && o.height > o.width && /\.(jpe?g|png|webp)(\?|$)/i.test(o.source)) b.cover = o.source.split('?')[0]; }
      }
    }
    return list;
  }
  // The best known by that name, and as typed with the last word unfinished. Asked through the query service, since
  // Wikidata's own search page allows only a few questions a minute.
  async function searchItems(text, n) {
    const kinds = 'haswbstatement:' + Object.keys(KIND).map(k => 'P31=' + k).join('|'), clean = text.replace(/["*?~:|\\()[\]{}<>]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    const look = (q, sort, n) => `{ SERVICE wikibase:mwapi { bd:serviceParam wikibase:endpoint "www.wikidata.org"; wikibase:api "Search"; wikibase:limit ${n}; mwapi:srlimit "${n}"; mwapi:srsort "${sort}"; mwapi:srsearch ${JSON.stringify(q)}. ?t wikibase:apiOutput mwapi:title. } }`;
    const rows = await sparql(`SELECT DISTINCT ?t WHERE { ${look(`inlabel:"${clean}" ${kinds}`, 'incoming_links_desc', 25)} UNION ${look(`${clean}* ${kinds}`, 'relevance', n)} }`, 0);
    return items(rows.map(r => num(r.t.value)));
  }
  const bare = ({ weight, en, ar, ...b }) => b;
  // The same title from both places becomes one: TVmaze's, with the Arabic name and Wikidata's number. TVmaze has some
  // under their own language's name only (La casa de papel); those go by the English one (Money Heist).
  const join = (s, w) => ({ ...s, title: Match.norm(s.title) === Match.norm(w.native) && !arabic(w.native) ? w.title : s.title, wd: w.wd, alt: w.alt, native: w.native, series: w.series, cover: s.cover || w.cover });

  const api = {
    genres, fromShow, fromItem,
    async find(text, n = 12) {
      const { title, year } = Match.parseTitle(text), [a, b] = await Promise.allSettled([get(`${TV}/search/shows?q=${encodeURIComponent(title)}`), searchItems(title, n)]);
      if (a.status === 'rejected' && b.status === 'rejected') throw a.reason;
      const shows = (a.value || []).map(r => fromShow(r.show)), rest = b.value || [];
      for (const w of [...rest]) { const i = shows.findIndex(s => (w.tvmaze && s.tvmaze === w.tvmaze) || (w.imdb && s.imdb === w.imdb)); if (i >= 0) { shows[i] = { ...join(shows[i], w), weight: Math.max(shows[i].weight, w.weight) }; rest.splice(rest.indexOf(w), 1); } }
      const q = Match.norm(title), names = b => [b.title, b.native, ...b.alt.split(' | ')].map(Match.norm);
      const rank = b => (names(b).includes(q) ? 100 : names(b).some(x => x.startsWith(q)) ? 45 : names(b).some(x => x.includes(q)) ? 20 : 0) + b.weight * .7 + (year && b.year ? (Math.abs(b.year - year) <= 1 ? 80 : -80) : 0);
      // TVmaze also gives names that only look alike: useful for a misspelling, noise beside real matches.
      const near = b => names(b).some(x => x.includes(q)), sure = [...shows, ...rest].some(near);
      const some = [...shows.filter(b => !sure || near(b)), ...rest].filter(b => b.title && b.format).sort((x, y) => rank(y) - rank(x)).slice(0, n);
      // Said on the page when only one of the two answered.
      return Object.assign((await posters(some).catch(() => some)).map(bare), { missing: a.status === 'rejected' ? 'shows' : b.status === 'rejected' ? 'films' : '' });
    },
    // Everything about one that is already known by a number. Undefined when nothing is.
    async details(b) {
      if (b.tvmaze) {
        const s = fromShow(await show(b.tvmaze));
        if (b.wd && b.alt) return bare({ ...s, title: b.title, alt: b.alt, native: b.native, series: b.series, wd: b.wd });
        const w = s.imdb && (await api.byImdb([s.imdb]).catch(() => []))[0];
        return bare(w ? join(s, w) : s);
      }
      if (!b.wd && !b.imdb) return;
      const [w] = b.wd ? await posters(await items([b.wd])) : await api.byImdb([b.imdb]);
      if (w && !['MOVIE', 'SHORT'].includes(w.format)) {
        const id = w.tvmaze || (w.imdb && (await get(`${TV}/lookup/shows?imdb=${w.imdb}`).catch(() => null))?.id);
        if (id) return bare(join(fromShow(await show(id)), w));
      }
      return w && bare(w);
    },
    async byImdb(ids) {
      const out = [];
      for (let i = 0; i < ids.length; i += 40) {
        const rows = await sparql(`SELECT ?i WHERE { VALUES ?t { ${ids.slice(i, i + 40).filter(x => /^tt\d+$/.test(x)).map(x => `"${x}"`).join(' ')} } ?i wdt:P345 ?t }`);
        out.push(...await posters(await items([...new Set(rows.map(r => num(r.i.value.split('/').pop())))])));
      }
      return out;
    },
    // Many by Wikidata number, for films on their way.
    many: async ids => { const out = []; for (let i = 0; i < ids.length; i += 40) out.push(...await items(ids.slice(i, i + 40))); return out.map(bare); },
    // What an opened title shows besides: its story, who is in it, where it streams, and what goes with it.
    async more(b, lang = 'en') {
      const out = { story: '', lang: 'en', cast: [], links: [], kin: [] };
      const jobs = [];
      if (b.tvmaze) jobs.push(show(b.tvmaze, 'cast').then(s => {
        out.story = out.story || plain(s.summary);
        out.cast = [...new Set((s._embedded.cast || []).map(c => c.person.name))].slice(0, 8);
        const on = s.webChannel || s.network, url = s.officialSite || on?.officialSite;
        if (url) out.links.push({ name: on?.name || '', url });
      }));
      if (b.wd) jobs.push((async () => {
        const rows = await sparql(`SELECT ?p ?v ?n WHERE { { wd:Q${b.wd} p:P161 ?s. ?s ps:P161 ?c. OPTIONAL { ?s pq:P1545 ?n } ?c rdfs:label ?v. FILTER(LANG(?v) IN ("en","mul")) BIND("cast" AS ?p) }
          UNION { wd:Q${b.wd} wdt:P179 ?s2. ${SAGA('?s2')} ?v wdt:P179 ?s2. BIND("kin" AS ?p) } UNION { wd:Q${b.wd} wdt:P155|wdt:P156 ?v. BIND("kin" AS ?p) } UNION { wd:Q${b.wd} wdt:P2512|^wdt:P2512 ?v. BIND("off" AS ?p) }
          ${['en', 'ar'].map(l => `UNION { ?a schema:about wd:Q${b.wd}; schema:isPartOf <https://${l}.wikipedia.org/>; schema:name ?v. BIND("${l}" AS ?p) }`).join(' ')} }`);
        const of = p => rows.filter(r => r.p.value === p), ids = p => of(p).map(r => num(r.v.value.split('/').pop()));
        if (!b.tvmaze) out.cast = [...new Set(of('cast').map(r => r.v.value))].slice(0, 8);
        const l = lang === 'ar' && of('ar')[0] ? 'ar' : 'en', page = of(l)[0]?.v.value;
        const off = new Set(ids('off')), kin = [...new Set([...ids('kin'), ...off])].filter(i => i && i !== b.wd).slice(0, 40);
        const [text, others] = await Promise.all([
          page && (!b.tvmaze || l === 'ar') ? wiki(`${l}.wikipedia.org`, { action: 'query', prop: 'extracts', exintro: 1, explaintext: 1, titles: page }) : null,
          items(kin).then(all => posters(all.filter(k => k.format).sort((x, y) => Math.abs((x.year || 9999) - b.year) - Math.abs((y.year || 9999) - b.year)).slice(0, 14).sort((x, y) => (x.year || 9999) - (y.year || 9999)))),
        ]);
        const story = text?.query.pages[0].extract;
        if (story) { out.story = story.trim(); out.lang = l; }
        if (page) out.links.push({ name: 'Wikipedia', url: `https://${l}.wikipedia.org/wiki/${encodeURIComponent(page.replace(/ /g, '_'))}` });
        out.kin = others.map(k => ({ how: off.has(k.wd) ? 'SPIN_OFF' : !k.year || !b.year || k.year === b.year ? 'SAME' : k.year < b.year ? 'BEFORE' : 'AFTER', ...bare(k) }));
      })());
      const done = await Promise.allSettled(jobs);
      if (done.length && done.every(d => d.status === 'rejected')) throw done[0].reason;
      if (b.imdb) out.links.push({ name: 'IMDb', url: `https://www.imdb.com/title/${b.imdb}/` });
      return out;
    },
    // Asked for afresh: the browser's own copy, from showing the picture, isn't one a page may read.
    picture: async url => { const r = await fetch(url, { cache: 'reload' }); if (!r.ok) throw new Error(r.status); return Cover.fromBlob(await r.blob()); },
  };
  if (typeof module !== 'undefined') module.exports = api; else root.Source = api;
})(typeof window === 'undefined' ? globalThis : window);
