# Shashty · شاشتي

A personal library of films and series: what I saw, what I'm watching, and what I want to watch. The sister of the
[books](https://github.com/SamehBilal/books) and [anime](https://github.com/SamehBilal/anime) libraries, with the same top section and look.

Open `index.html` in a browser. There is nothing to install or build.

An empty library shows samples (`js/samples.js`: real titles, invented scores and dates), so every section can be seen.
**More > Remove the samples** clears them. Importing, pasting or restoring your own list replaces them, and they are left out of backups.

## Sections
| Section | What goes there | Design from the `templates` repo |
|---|---|---|
| Up next | The 3D shelf at the top: what to watch next | 3D Book Shelf (Sumit) |
| Watching | A ticket for each. Tear off the stub to mark the film or the next episode | Cinema Ticket |
| Want to watch | Cards with how much you want it, and **Pick one for me** | Manga Reading List |
| What I saw | Everything finished, with scores, on shelves | Reading Room (Pavel Troshkin) |
| On hold and dropped | Spines, with the episode you stopped at | Book Shelf (realvjy) |

## What it does
- **Add**: type any name (English, Arabic or the original), pick from the suggestions, keep typing the next. `Dune (2021)` tells two of one name apart.
- **More**: paste a list of titles, or open an export from IMDb or Letterboxd (`.csv`).
- **Did I see it?** in the search box answers from your lists, by any of a title's names.
- Series are kept by season and episode. Marking the last episode moves the series to What I saw, dates it and asks for a score.
- A series you finished that gets a new season is marked with its new episodes, and you go on from where you stopped.
- An opened title shows its story, who is in it, its seasons, when the next episode airs, and its sequels and spin-offs.
- Changes and moves between lists can be undone.
- **Reports**: hours, episodes, scores, genres, directors, networks, months and years.
- Arabic, English, or both, from **More**.

## Your data
Everything is saved in the browser (IndexedDB), so each browser and device has its own library.
Use **More** to save a backup file and to restore it elsewhere. Restoring removes nothing, and the newer version of each title wins.

The page asks [TVmaze](https://www.tvmaze.com) (CC BY-SA) about series, and [Wikidata](https://www.wikidata.org) and Wikipedia about films. No key is needed.
They are sent the titles you search or add and the numbers of titles you have. Your scores, notes and progress are not sent.
Covers are shrunk and kept in the browser, so the library opens offline.

`js/mytitles.js` holds lists that go into every browser that opens the page, once per batch. Anything put there is public if the repo is.

## Code
| File | What it holds |
|---|---|
| `js/app.js` | The page: sections, opened title, forms, actions |
| `js/store.js` | IndexedDB, and the shape of a title |
| `js/sources.js`, `js/import.js` | TVmaze, Wikidata and Wikipedia; IMDb and Letterboxd files |
| `js/match.js` | Deciding when two titles are the same |
| `js/shelf3d.js`, `js/cover.js`, `js/fx.js` | The 3D shelf, worn covers, animations |
| `js/reports.js`, `js/i18n.js`, `js/pwa.js`, `sw.js` | Reports, languages, the installed app and offline copy |
| `css/screen.css` | What is particular to this site. The other files come from the books library |

A new file also goes in the list in `sw.js`, or it will be missing offline.

    node tests/match.test.js      # tests
    node tools/serve.js . 8797    # http://localhost:8797, add ?sw to try the offline copy
