// The owner's own films and series, for lists sent in a chat or typed by hand. Each browser gets every batch once, and what
// is deleted stays deleted. Add new ones with the next batch number:
//   { batch: 1, title: 'Inception', year: 2010, status: 'done', score: 9 }
// status: want, watching (with at: the episode reached, counted from the very first), done, paused or dropped. The rest (cover,
// episodes, director) is found by title and year; add wd: <Wikidata number>, tvmaze: <number> or imdb: 'tt…' when a title
// could be mistaken for another. offlist: true is for what none of them has, so nothing else is taken for it.
window.MY_TITLES = [
];
