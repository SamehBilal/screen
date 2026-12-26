// node tests/match.test.js
const assert = require('assert'), M = require('../js/match.js'), Import = require('../js/import.js'), Store = require('../js/store.js'), Source = require('../js/sources.js');
const a = (title, x = {}) => ({ title, ...x });
// The same title under its other names and small misspellings.
assert(M.same(a('Money Heist', { native: 'La casa de papel' }), a('la casa de papel')));
assert(M.same(a('Inception'), a('Incepton')));
assert(M.same(a('The Godfather Part II'), a('Godfather Part 2')));
assert(M.same(a('x', { alt: 'الفيل الأزرق' }), a('الفيل الازرق')));
// Sequels, remakes, and a film and series of one name are different.
assert(!M.same(a('The Godfather'), a('The Godfather Part II')));
assert(!M.same(a('Dune', { year: 1984 }), a('Dune', { year: 2021 })));
assert(M.same(a('Dune', { year: 2020 }), a('Dune', { year: 2021 })));
assert(!M.same(a('Fargo', { format: 'MOVIE' }), a('Fargo', { format: 'TV' })));
assert(M.same(a('Fargo', { format: 'TV' }), a('Fargo')));
assert(!M.same(a('Up', { wd: 1 }), a('Up', { wd: 2 })));
assert(M.same(a('Up', { imdb: 'tt1' }), a('Là-haut', { imdb: 'tt1' })));
// Search: by another name, by the start of a word, by director.
const lib = [a('Inception', { by: 'Christopher Nolan', alt: 'استهلال' }), a('Breaking Bad', { by: 'AMC' })];
assert.equal(M.search(lib, 'استه')[0].item.title, 'Inception');
assert.equal(M.search(lib, 'breking ba')[0].item.title, 'Breaking Bad');
assert.equal(M.search(lib, 'nolan').length, 1);
assert.equal(M.search(lib, 'friends').length, 0);
assert.equal(M.parseLine('3. Inception'), 'Inception');
assert.equal(M.parseLine('24'), '24');
assert.equal(M.parseLine('12 Angry Men'), '12 Angry Men');
assert.deepEqual(M.parseTitle('Dune (2021)'), { title: 'Dune', year: 2021 });
assert.deepEqual(M.parseTitle('1917'), { title: '1917', year: 0 });
// IMDb's export: rated is seen, the rest is wanted, single episodes are left out.
const imdb = Import.list(`Const,Your Rating,Date Rated,Title,Original Title,URL,Title Type,IMDb Rating,Runtime (mins),Year,Genres,Num Votes,Release Date,Directors
tt0060196,9,2024-01-02,"The Good, the Bad and the Ugly","Il buono, il brutto, il cattivo",u,Movie,8.8,161,1966,"Adventure, Western",1,1966-12-23,Sergio Leone
tt0944947,,,Game of Thrones,Game of Thrones,u,TV Series,9.2,60,2011,Drama,1,2011-04-17,
tt1,8,2024-01-02,Ozymandias,Ozymandias,u,TV Episode,10,47,2013,Drama,1,2013-09-15,`);
assert.deepEqual(imdb.map(b => [b.title, b.status, b.score, b.format, b.imdb, b.duration]), [['The Good, the Bad and the Ugly', 'done', 9, 'MOVIE', 'tt0060196', 161], ['Game of Thrones', 'want', 0, 'TV', 'tt0944947', 0]]);
// Letterboxd's: stars out of five, a film watched twice is one film.
const diary = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\r\n2024-01-01,Up,2009,x,4.5,,,2023-12-31\r\n2024-05-01,Up,2009,y,,Yes,,2024-04-30\r\n';
assert.deepEqual(Import.list(diary, 'diary.csv').map(b => [b.title, b.status, b.times, b.score, b.finished]), [['Up', 'done', 2, 9, '2024-04-30']]);
assert.equal(Import.list('Date,Name,Year,Letterboxd URI\n2024-01-01,Up,2009,x', 'watchlist.csv')[0].status, 'want');
assert.equal(Import.list('a,b\n1,2'), null);
// What is stored: only known shapes.
const c = Store.clean({ title: 'X', status: 'done', episodes: 12, score: 99, cover: 'javascript:1', imdb: 'x', seasons: [5, 6], links: [{ url: 'javascript:alert(1)' }, { url: 'netflix.com/x' }], top: true });
assert.deepEqual([c.at, c.times, c.score, c.cover, c.imdb, c.seasons.length, c.links.length, c.top], [12, 1, 10, '', '', 0, 1, false]);
assert.equal(Store.clean({ cover: 'https://upload.wikimedia.org/wikipedia/en/2/2e/Inception_%282010%29_theatrical_poster.jpg' }).cover.length > 0, true);
assert.equal(Store.clean({ cover: 'https://example.com/a.jpg' }).cover, '');
assert.deepEqual([Store.clean({ format: 'MOVIE', status: 'done' })].map(b => [b.episodes, b.at, Store.seen(b)])[0], [1, 1, 1]);
assert.equal(Store.seen(Store.clean({ status: 'watching', episodes: 12, at: 5, times: 1 })), 17);
// A series seen before its latest season keeps the number seen.
assert.equal(Store.seen(Store.clean({ status: 'done', episodes: 20, at: 10, times: 1 })), 10);
assert.deepEqual(Store.spot({ seasons: [10, 8] }, 13), { s: 2, e: 3 });
assert.deepEqual(Store.spot({ seasons: [] }, 13), { s: 0, e: 13 });
assert.deepEqual(Store.daily({ log: [['2026-01-01', 0], ['2026-01-01', 3], ['2026-01-02', 5], ['2026-01-03', 0]] }), [['2026-01-01', 3], ['2026-01-02', 2]]);
// Genres under one name, and seasons and the next episode from a list of episodes.
assert.equal(Source.genres(['science fiction film', 'Science-Fiction', 'comedy drama']), 'Science Fiction, Comedy, Drama');
const day = d => new Date(Date.now() + d * 864e5).toISOString(), s = Source.fromShow({ id: 5, name: 'S', status: 'Running', _embedded: { episodes: [[1, 1, -30], [1, 2, -20], [1, null, -15], [2, 1, -1], [2, 2, 6]].map(([season, number, d]) => ({ season, number, airstamp: day(d) })) } });
assert.deepEqual([s.episodes, s.seasons, s.nextEp], [4, [2, 2], 4]);
console.log('ok');
