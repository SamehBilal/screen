(function () {
  const $ = id => document.getElementById(id), esc = Cover.esc, { L, S, N, tip, num } = I18N;
  let list = [], sawFilter = 'all', sawGenre = '', sawAll = false, wantFilter = 'all', wantAll = false, holdFilter = 'all', holdPick = null, rowSize = 0;
  const byId = id => list.find(b => b.id === id);

  // ---------- What each title is ----------
  const on = s => b => b.status === s;
  const held = b => b.status === 'paused' || b.status === 'dropped';
  const film = Store.film;
  const SECTIONS = [['next', 'Up next', 'التالي', b => b.top], ['watching', 'Watching', 'أشاهده', on('watching')], ['want', 'Want to watch', 'أريده', on('want')], ['saw', 'I saw', 'شاهدته', on('done')], ['hold', 'On hold', 'متوقف', held]];
  const STATUS = { want: ['Want to watch', 'أريد مشاهدته', 'keep'], watching: ['Watching', 'أشاهده الآن', 'play'], done: ['Saw it', 'شاهدته', 'check'], paused: ['On hold', 'متوقف', 'pause'], dropped: ['Dropped', 'تركته', 'cross'] };
  const LEVELS = [['now', 'Right away', 'حالًا'], ['soon', 'Soon', 'قريبًا'], ['', 'Not set', 'غير محدد'], ['maybe', 'Maybe', 'ربما']];
  const rank = b => LEVELS.findIndex(l => l[0] === b.level);
  const FORMATS = { MOVIE: ['Film', 'فيلم'], SHORT: ['Short film', 'فيلم قصير'], TV: ['Series', 'مسلسل'], MINI: ['Miniseries', 'مسلسل قصير'] };
  const format = b => FORMATS[b.format] ? S(...FORMATS[b.format]) : '';
  // Episodes that are out: all of them, or up to the one before the next to air. A film is one episode.
  const out = b => film(b) ? +(b.nextAt * 1000 < Date.now()) : b.airing === 'NOT_YET_RELEASED' ? 0 : b.nextEp ? (b.nextAt * 1000 < Date.now() ? b.nextEp : b.nextEp - 1) : b.episodes;
  const waiting = b => Math.max(0, out(b) - b.at);
  // A series seen to its end that has had more episodes since.
  const fresh = b => b.status === 'done' && !film(b) && b.tvmaze && b.at ? waiting(b) : 0;
  // "season 2, episode 5", or the number alone when the seasons aren't known.
  const eps = (b, n) => { const x = Store.spot(b, n); return x.s && b.seasons.length > 1 ? [`season ${x.s}, episode ${x.e}`, `الموسم ${x.s}، الحلقة ${x.e}`] : [`episode ${n}`, `الحلقة ${n}`]; };
  const ep = (b, n) => S(...eps(b, n));
  const Ep = (b, n) => ep(b, n).replace(/^[a-z]/, c => c.toUpperCase());
  const size = b => film(b) ? '' : b.seasons.length > 1 ? N(b.seasons.length, 'season') : b.episodes ? N(b.episodes, 'ep') : '';
  const again = b => b.times > 0 && b.status !== 'done';
  const status = b => [
    b.status === 'done' ? S('You saw it', 'شاهدته') + (b.times > 1 ? ` ${N(b.times, 'time')}` : '') + (fresh(b) ? S(`, ${N(fresh(b), 'ep')} out since`, `، وصدرت بعدها ${N(fresh(b), 'ep')}`) : '') : b.status === 'watching' ? (again(b) ? S('Watching it again', 'تشاهده من جديد') : S('You’re watching it', 'تشاهده الآن')) + (film(b) || !b.at ? '' : S(', ', '، ') + ep(b, b.at))
      : b.status === 'want' ? S('You want to watch it', 'تريد مشاهدته') + (again(b) ? S(' again', ' مرة أخرى') : '') : held(b) && (!b.at || film(b)) ? S(...STATUS[b.status]) : b.status === 'paused' ? S(`On hold at ${ep(b, b.at)}`, `متوقف عند ${ep(b, b.at)}`) : b.status === 'dropped' ? S(`Dropped at ${ep(b, b.at)}`, `تركته عند ${ep(b, b.at)}`) : S('Not on any list', 'ليس في أي قائمة'),
    b.top && S('on the Up next shelf', 'على رف التالي'), b.fav && S('a favourite', 'من المفضلة'), b.score && `${b.score}/10`,
  ].filter(Boolean).join(' · ');
  const meta = b => [b.by, b.year, format(b), size(b)].filter(Boolean);
  const metaLine = b => meta(b).map(v => `<bdi>${esc(v)}</bdi>`).join(' · ');

  // When the next episode airs or the film comes out, in this device's own time.
  const locale = I18N.mode === 'ar' ? 'ar-EG-u-nu-latn' : 'en';
  const at = (b, o) => new Date(b.nextAt * 1000).toLocaleString(locale, o);
  function airs(b) {
    if (!b.nextAt || b.nextAt * 1000 < Date.now()) return '';
    const h = (b.nextAt * 1000 - Date.now()) / 36e5, when = h < 1 ? N(Math.max(1, h * 60 | 0), 'minute') : h < 48 ? N(Math.round(h), 'hour') : N(Math.round(h / 24), 'day');
    const day = at(b, h < 24 * 6 ? { weekday: 'long', hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'long' });
    if (film(b)) return S(`Comes out ${at(b, { day: 'numeric', month: 'long', year: 'numeric' })}`, `يُعرض ${at(b, { day: 'numeric', month: 'long', year: 'numeric' })}`);
    return S(`${Ep(b, b.nextEp)} airs ${day}, in ${when}`, `${ep(b, b.nextEp)} تُعرض ${day}، بعد ${when}`);
  }

  // ---------- Pieces ----------
  const glyph = i => `<i class="gl i-${i}" aria-hidden="true"></i>`;
  const ibtn = (act, b, en, ar, icon, cls = '') => `<button type="button" class="btn small ${cls}" data-act="${act}" data-id="${b.id}">${glyph(icon)}<span>${L(en, ar)}</span></button>`;
  const ico = (act, b, en, ar, icon, cls = '') => `<button type="button" class="ico i-${icon} ${cls}" data-act="${act}" data-id="${b.id}" data-tip="${esc(tip(en, ar))}" aria-label="${esc(`${S(en, ar)}: ${b.title}`)}"></button>`;
  const tog = (act, b, yes, en, ar, icon, v = '') => `<button type="button" class="tog lbl" data-act="${act}" data-id="${b.id}" data-v="${v}" aria-pressed="${yes}">${glyph(icon)}<span>${L(en, ar)}</span></button>`;
  const chip = (act, k, en, ar, n, yes) => `<button type="button" class="chip" data-act="${act}" data-k="${esc(k)}" aria-pressed="${yes}">${L(en, ar)} <i>${n}</i></button>`;
  const empty = (text, as, en, ar) => `<div class="empty"><p>${text}</p>${as ? `<button class="btn cobalt" data-act="quick" data-as="${as}">${L(en, ar)}</button>` : ''}</div>`;
  const more = (act, n) => `<div class="acts rr-more"><button class="btn cobalt" data-act="${act}">${L('Show all', 'اعرض الكل')} <span>(${n})</span></button></div>`;
  const opener = b => `<button class="plain" data-act="look" data-id="${b.id}">${esc(b.title)}</button>`;
  const site = u => new URL(u).hostname.replace(/^www\./, '');
  const watchOn = b => b.links.map(l => `<a class="ico i-screen" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" data-tip="${esc(l.name || site(l.url))} ↗" aria-label="${esc(`${l.name || site(l.url)}: ${b.title}`)}"></a>`).join('');
  // Every other list, as a round menu on the card.
  const options = b => Object.entries(STATUS).filter(([k]) => k !== b.status).map(([k, [en, ar]]) => `<option value="${k}">${esc(tip(en, ar))}</option>`).join('');
  const mover = b => `<span class="ico i-move" data-tip="${esc(tip('Move to', 'انقل إلى'))}"><select data-move data-id="${b.id}" aria-label="${esc(S(`Move ${b.title} to another list`, `انقل ${b.title} إلى قائمة أخرى`))}"><option value="">${esc(tip('Move to', 'انقل إلى'))}</option>${options(b)}</select></span>`;

  // ---------- Saving ----------
  const ymd = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), today = () => ymd(new Date());
  const days = (from, to = today()) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
  // What moving to a list changes besides the list itself.
  // Going on with a series that has new episodes isn't watching it again.
  function moved(b, to) {
    if (to === b.status) return {};
    if (to === 'watching') return { status: to, ...(fresh(b) ? { times: b.times - 1, finished: '' } : b.status === 'done' ? { at: 0, started: today(), finished: '' } : { started: b.started || today() }) };
    // Finished just now, or seen long ago: only the first one is dated.
    if (to === 'done') return { status: to, at: b.id ? out(b) || b.at : 0, times: b.times + 1, finished: b.status === 'watching' || b.status === 'paused' ? today() : b.finished };
    if (to === 'want') return { status: to, at: 0 };
    return { status: to };
  }
  const SAID = { want: ['Moved to Want to watch', 'انتقل إلى أريد مشاهدته'], watching: ['Now watching', 'بدأت مشاهدته'], done: ['Saved as seen', 'سُجّل أنك شاهدته'], paused: ['Put on hold', 'أوقفته مؤقتًا'], dropped: ['Marked as dropped', 'سُجّل أنك تركته'] };
  // The episode reached, noted for its day; a day keeps where it started from and its latest episode.
  function track(b, o) {
    const log = [...b.log], t = today(), note = n => {
      if (n && log.length > 1 && log.at(-1)[0] === t && log.at(-2)[0] === t) log[log.length - 1] = [t, n]; else log.push([t, n]);
    };
    if (b.status === 'watching' && o?.status !== 'watching') { if (log.at(-1)?.[1] !== b.at) note(b.at); }
    else if (o && b.at !== o.at && o.status === 'watching' && b.status !== 'want') note(b.at);
    return log;
  }
  async function save(changed, message, removed = [], extra) {
    const ids = new Set([...changed, ...removed].map(b => b.id)), before = list.filter(b => ids.has(b.id));
    const fresh = changed.map(b => { const c = Store.clean({ ...b, updated: Date.now() }); return { ...c, log: track(c, before.find(o => o.id === c.id)) }; });
    try {
      if (fresh.length) await Store.put(fresh);
      if (removed.length) await Store.remove(removed.map(b => b.id));
    } catch (e) {
      toast(S('That wasn’t saved: this browser refused to store it. Save a backup file and free up some space.', 'لم يُحفظ: المتصفح رفض التخزين. احفظ نسخة احتياطية وأفرغ بعض المساحة.'));
      throw e;
    }
    list = list.filter(b => !ids.has(b.id)).concat(fresh);
    render();
    if (message) toast(message, async () => {
      const made = fresh.filter(b => !before.some(o => o.id === b.id)).map(b => b.id);
      if (before.length) await Store.put(before);
      if (made.length) await Store.remove(made);
      await load();
    }, S('Undo', 'تراجع'), extra);
    return fresh;
  }
  const change = (b, patch, message, extra) => save([{ ...b, ...patch }], message, [], extra);
  function move(b, to) {
    const rate = to === 'done' && !b.score ? [S('Rate it', 'قيّمه'), () => look(b.id)] : null;
    return change(b, moved(b, to), to === 'watching' && b.status === 'done' && !fresh(b) ? S('Watching it again', 'تشاهده من جديد') : S(...SAID[to]), rate);
  }
  function reach(b, n) {
    n = Math.max(0, Math.min(b.episodes || 9999, Math.round(+n) || 0));
    if (b.episodes && n >= b.episodes && b.status !== 'done') return move(b, 'done');
    // Setting an episode on something not being watched starts it.
    return change(b, { ...(b.status === 'watching' ? {} : moved(b, 'watching')), at: n }, n ? S(`${Ep(b, n)} saved`, `حُفظت ${ep(b, n)}`) : S('Back to the start', 'عدت إلى البداية'));
  }
  // Details that arrive on their own go in quietly: nothing is redrawn until the end, and changes made meanwhile are kept.
  async function quiet(patches) {
    const put = [];
    for (const [id, patch] of patches) { const b = byId(id); if (b) { const c = Store.clean({ ...b, ...patch }); list[list.indexOf(b)] = c; put.push(c); } }
    if (put.length) await Store.put(put);
  }
  async function load() { list = (await Store.all()).map(Store.clean); render(); }

  let toastTimer;
  function toast(text, run, label, extra) {
    const t = $('toast');
    if (t.matches(':popover-open')) t.hidePopover();
    ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(t);   // a modal blocks clicks outside itself
    t.textContent = text;
    for (const [name, f] of [extra, run && [label, run]].filter(Boolean)) {
      const u = document.createElement('button');
      u.textContent = name; u.onclick = () => { t.hidePopover(); f(); };
      t.append(u);
    }
    t.showPopover();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.matches(':popover-open') && t.hidePopover(), extra ? 12000 : 7000);
  }
  // Closing a dialog would take an open toast with it.
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('close', () => {
    const t = $('toast');
    if (!d.contains(t)) return;
    const open = t.matches(':popover-open');
    ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(t);
    if (open) t.showPopover();
  }));

  // ---------- Sections ----------
  const drawn = new Map();
  const put = (id, html) => { if (drawn.get(id) !== html) { drawn.set(id, html); $(id).innerHTML = html; } };
  const newest = (a, b) => b.added - a.added, order = (a, b) => a.localeCompare(b, undefined, { numeric: true });

  // The shelf at the top: 3D Book Shelf (Sumit).
  const EXAMPLES = ['Christopher Nolan|Inception', 'NBC|Friends', 'Francis Ford Coppola|The Godfather', 'AMC|Breaking Bad', 'Peter Jackson|The Fellowship of the Ring', 'HBO|Chernobyl', 'Pete Docter|Up', 'BBC One|Sherlock', 'Bong Joon Ho|Parasite', 'HBO|Game of Thrones', 'Damien Chazelle|Whiplash', 'Netflix|Dark']
    .map((s, i) => { const [by, title] = s.split('|'); return { id: 'example-' + i, title, by, native: '', example: true }; });
  const why = b => b.example ? S('An example. Yours will stand here', 'مثال. أفلامك ومسلسلاتك ستقف هنا') : b.status === 'watching' && waiting(b) && !film(b) ? S(`${Ep(b, b.at + 1)} is next`, `${ep(b, b.at + 1)} هي التالية`) : airs(b) || status(b);
  const shelf = Shelf3D($('next'), { onOpen: (id, rect) => byId(id) ? look(id, rect) : openQuick(), caption: b => [b.title, Cover.second(b), b.example ? b.by : meta(b).join(' · '), why(b)] });
  let shelfKey = '';
  function drawNext() {
    // Nothing chosen yet: what is being watched, then what is wanted, then everything, then examples.
    let all = list.filter(b => b.top).sort((a, b) => rank(a) - rank(b) || a.added - b.added);
    for (const f of [on('watching'), on('want'), () => true]) if (!all.length) all = list.filter(f).sort(newest).slice(0, 24);
    if (!all.length) all = EXAMPLES;
    $('openText').innerHTML = list.length ? L('Open', 'افتح') : L('Add your first one', 'أضف أول عنوان');
    $('endCount').textContent = list.length ? S(`${N(list.filter(on('done')).length, 'title')} seen`, `شاهدت ${N(list.filter(on('done')).length, 'title')}`) : '';
    put('e-next', list.length ? '' : `<div class="acts"><button class="btn" data-act="import">${L('Import my list', 'استورد قائمتي')}</button><button class="btn" data-act="bulk">${L('Paste a list', 'الصق قائمة')}</button><button class="btn" data-act="samples">${L('Try it with samples', 'جرّبه بأمثلة')}</button></div>`);
    const key = JSON.stringify(all.map(b => [b.id, b.updated, b.cover.length, b.title, b.native, b.format]));
    if (key !== shelfKey) { shelfKey = key; shelf.set(all); }
  }
  EXAMPLES.forEach(b => { b.cover = ''; });

  // Watching: a cinema ticket for each, whose stub tears off with every episode (Cinema Ticket).
  function drawWatching() {
    const all = list.filter(on('watching')).sort((a, b) => !!waiting(b) - !!waiting(a) || (b.log.at(-1)?.[0] || '').localeCompare(a.log.at(-1)?.[0] || '') || newest(a, b));
    const soon = list.filter(b => ['watching', 'want'].includes(b.status) && b.nextAt * 1000 > Date.now() && b.nextAt * 1000 < Date.now() + 7 * 864e5).sort((a, b) => a.nextAt - b.nextAt);
    const week = soon.length ? `<div class="wk"><h3 class="mg-h">${L('Out in the next 7 days', 'يُعرض خلال 7 أيام')}</h3><ul>${soon.map(b => `<li><button data-act="look" data-id="${b.id}"><span class="mini">${Cover.html(b)}</span><span><b dir="auto">${esc(b.title)}</b><em>${film(b) ? format(b) : Ep(b, b.nextEp)}</em><em>${at(b, film(b) ? { weekday: 'long' } : { weekday: 'long', hour: 'numeric', minute: '2-digit' })}</em></span></button></li>`).join('')}</ul></div>` : '';
    put('b-watching', !all.length ? empty(S('What you’re watching goes here, with the episode you reached.', 'هنا ما تشاهده الآن مع الحلقة التي وصلت إليها.'), 'watching', 'Add what I’m watching', 'أضف ما أشاهده') + week
      : stats() + `<div class="tk-list">${all.map(ticket).join('')}</div>` + week);
  }
  function stats() {
    const daily = new Map(), back = k => { const d = new Date(); d.setDate(d.getDate() - k); return ymd(d); };
    list.forEach(b => Store.daily(b).forEach(([d, n]) => daily.set(d, (daily.get(d) || 0) + n)));
    const week = [0, 1, 2, 3, 4, 5, 6].reduce((s, k) => s + (daily.get(back(k)) || 0), 0);
    let streak = 0;
    for (let i = 0; ; i++) { if (daily.get(back(i))) streak++; else if (i) break; }
    const left = list.filter(on('watching')).reduce((s, b) => s + waiting(b), 0);
    return `<div class="nw-stats">${[[week, 'episodes this week', 'حلقات هذا الأسبوع'], [streak, streak === 1 ? 'day in a row' : 'days in a row', 'أيام متتالية'], [left, 'episodes ready to watch', 'حلقات تنتظرك']].map(([n, en, ar]) => `<p><b>${num(n)}</b><span>${L(en, ar)}</span></p>`).join('')}</div>`;
  }
  const bar = b => b.episodes ? `<div class="prog-bar ${b.episodes <= 26 ? 'cells' : ''}" style="--n:${b.episodes}" role="img" aria-label="${S(`${b.at} of ${b.episodes} seen`, `شاهدت ${b.at} من ${b.episodes}`)}"><i style="width:${(b.at / b.episodes * 100).toFixed(1)}%"></i></div>` : '';
  const epBox = b => `<label class="tk-ep"><span class="lbl">${L('Episode', 'الحلقة')}</span><span><input data-at data-id="${b.id}" value="${b.at}" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="${esc(S(`The episode you reached in ${b.title}`, `الحلقة التي وصلت إليها في ${b.title}`))}"><i>/ ${b.episodes || '؟'.replace('؟', S('?', '؟'))}</i></span></label>`;
  function ticket(b) {
    const n = b.at + 1, x = Store.spot(b, n), ready = waiting(b), last = b.episodes && n >= b.episodes, blocked = !ready && b.nextAt * 1000 > Date.now();
    return `<article class="tk" data-id="${b.id}"><div class="tk-main">
        <div class="tk-pic" data-act="look" data-id="${b.id}" aria-hidden="true">${Cover.html(b)}</div>
        <div class="tk-in"><p class="lbl tk-by" dir="auto">${esc(b.by)}</p><h3 dir="auto">${opener(b)}</h3>${Cover.also(b, 'p', 'tk-ar')}
          ${film(b) ? `<p class="prog-note">${esc(meta(b).slice(1).join(' · '))}</p>` : `${epBox(b)}${bar(b)}`}
          <p class="prog-note">${airs(b) || [b.at && b.seasons.length > 1 && Ep(b, b.at), ready && !film(b) && S(`${N(ready, 'ep')} left`, `باقي ${N(ready, 'ep')}`)].filter(Boolean).join(' · ')}</p>
          <div class="acts icos">${ico('done', b, 'Finished it', 'أنهيته', 'check')}${ico('pause', b, 'Put on hold', 'أوقفه مؤقتًا', 'pause')}${ico('drop', b, 'Drop it', 'اتركه', 'cross')}${watchOn(b)}${mover(b)}</div></div></div>
      <button class="tk-stub" data-act="plus" data-id="${b.id}" ${blocked ? 'disabled' : ''} aria-label="${esc(film(b) || last ? S(`Watched the ${film(b) ? 'film' : 'last episode'}: ${b.title}`, `شاهدت ${film(b) ? 'الفيلم' : 'الحلقة الأخيرة'}: ${b.title}`) : S(`Watched ${ep(b, n)}: ${b.title}`, `شاهدت ${ep(b, n)}: ${b.title}`))}">
        <span class="lbl">${blocked ? S('Not out yet', 'لم تُعرض بعد') : S('I watched', 'شاهدت')}</span><b>${film(b) ? glyph('check') : x.e}</b><span class="lbl">${film(b) ? S('the film', 'الفيلم') : last ? S('the last one', 'الأخيرة') : b.seasons.length > 1 ? S(`of season ${x.s}`, `من الموسم ${x.s}`) : S('episode', 'الحلقة')}</span><i class="tk-code" aria-hidden="true"></i></button></article>`;
  }

  // Want to watch: Manga Reading List.
  const wanted = () => list.filter(b => b.status === 'want' && (wantFilter === 'all' || (wantFilter === 'film' ? film(b) : wantFilter === 'series' ? !film(b) : b.level === wantFilter.slice(1))));
  function drawWant() {
    const all = list.filter(on('want'));
    const tabs = [['all', 'All', 'الكل', all.length], ['series', 'Series', 'مسلسلات', all.filter(b => !film(b)).length], ['film', 'Films', 'أفلام', all.filter(film).length], ...LEVELS.filter(l => l[0]).map(([k, en, ar]) => ['.' + k, en, ar, all.filter(b => b.level === k).length])].filter(t => t[3]);
    if (!tabs.some(t => t[0] === wantFilter)) wantFilter = 'all';
    const full = wanted().sort((a, b) => b.top - a.top || rank(a) - rank(b) || newest(a, b)), some = wantAll || full.length <= 30 ? full : full.slice(0, 24);
    put('b-want', !all.length ? empty(S('Films and series you want to watch go here.', 'هنا ما تريد مشاهدته.'), 'want', 'Add something to watch', 'أضف ما تريد مشاهدته')
      : `<div class="want-top"><div class="chips" role="group" aria-label="${S('Show', 'اعرض')}">${tabs.map(([k, en, ar, n]) => chip('wanttab', k, en, ar, n, k === wantFilter)).join('')}</div>${full.length > 1 ? `<button class="btn solid" data-act="lucky">${glyph('dice')}<span>${L('Pick one for me', 'اختر لي')}</span></button>` : ''}</div>
      <div class="mc-grid">${some.map(b => `<article class="mc" data-id="${b.id}" style="--avg:${Cover.tint(b)}">
        <div class="mc-pic" data-act="look" data-id="${b.id}" aria-hidden="true">${Cover.html(b)}</div>
        <h3 dir="auto">${opener(b)}</h3>${Cover.also(b, 'p', 'mc-ar')}<p class="prog-note" dir="auto">${metaLine(b)}</p>${b.airing === 'NOT_YET_RELEASED' ? `<p class="lbl">${L('Not out yet', 'لم يُعرض بعد')}</p>` : airs(b) ? `<p class="prog-note">${airs(b)}</p>` : ''}
        <div class="acts icos">${ico('start', b, 'Start watching', 'ابدأ المشاهدة', 'play', 'solid')}${ico('done', b, 'I already saw it', 'شاهدته من قبل', 'check')}${ico('top', b, ...(b.top ? ['Take off Up next', 'أزله من التالي', 'starred'] : ['Up next', 'التالي', 'star']))}
          <span class="ico i-flag ${b.level}" data-tip="${esc(b.level ? tip(...LEVELS[rank(b)].slice(1)) : tip('How soon', 'متى'))}"><select data-level data-id="${b.id}" aria-label="${esc(S(`How soon you want to watch ${b.title}`, `متى تريد مشاهدة ${b.title}`))}">${LEVELS.map(([k, en, ar]) => `<option value="${k}"${k === b.level ? ' selected' : ''}>${esc(tip(en, ar))}</option>`).join('')}</select></span>${watchOn(b)}${mover(b)}</div></article>`).join('')}</div>${some.length < full.length ? more('wantall', full.length) : ''}`);
  }

  // What I saw: Reading Room, every one on its board.
  const SAW = [['all', 'All', 'الكل', () => true], ['fav', 'Favourites', 'المفضلة', b => b.fav], ['series', 'Series', 'مسلسلات', b => !film(b)], ['film', 'Films', 'أفلام', film], ['new', 'New episodes', 'حلقات جديدة', fresh], ['again', 'Seen again', 'أعدت مشاهدته', b => b.times > 1], ['unrated', 'Not rated', 'بلا تقييم', b => !b.score]];
  const SORT = {
    finished: ['Last finished', 'آخر ما أنهيته', (a, b) => b.finished.localeCompare(a.finished) || newest(a, b)], score: ['My score', 'تقييمي', (a, b) => b.score - a.score || b.fav - a.fav || order(a.title, b.title)],
    title: ['Title', 'الاسم', (a, b) => order(a.title, b.title)], year: ['Year', 'السنة', (a, b) => b.year - a.year || order(a.title, b.title)], added: ['Last added', 'آخر إضافة', newest],
  };
  const genres = b => b.genres.split(/[,،]/).map(s => s.trim()).filter(Boolean);
  function perRow() {
    const box = $('b-saw'), w = box.clientWidth, n = w < 520 ? 3 : Math.max(3, Math.round((w / 160 - .11) / 1.17));
    box.style.setProperty('--size', Math.max(1, (w - 1) / (n * 1.17 + .11)) + 'px');
    return n;
  }
  function drawSaw() {
    const mine = list.filter(on('done'));
    $('tools').hidden = !mine.length;
    $('count').textContent = mine.length ? [[mine.filter(film).length, 'film'], [mine.filter(b => !film(b)).length, 'show']].filter(x => x[0]).map(x => N(...x)).join(' / ') : '';
    const tabs = SAW.map(([k, en, ar, f]) => [k, en, ar, mine.filter(f).length]).filter(t => t[3]);
    if (!tabs.some(t => t[0] === sawFilter)) sawFilter = 'all';
    put('chips', tabs.map(([k, en, ar, n]) => chip('sawtab', k, en, ar, n, k === sawFilter)).join(''));
    const by = new Map();
    mine.forEach(b => genres(b).forEach(g => by.set(g, (by.get(g) || 0) + 1)));
    if (!by.has(sawGenre)) sawGenre = '';
    $('genrePick').hidden = !by.size;
    put('genre', `<option value="">${tip('All', 'الكل')}</option>` + [...by].sort((a, b) => b[1] - a[1]).map(([g, n]) => `<option value="${esc(g)}">${esc(g)} (${n})</option>`).join(''));
    $('genre').value = sawGenre;
    const full = mine.filter(b => SAW.find(s => s[0] === sawFilter)[3](b) && (!sawGenre || genres(b).includes(sawGenre))).sort(SORT[$('sort').value][2]);
    const n = rowSize = perRow(), rows = [], some = Math.ceil(36 / n) * n, show = sawAll || full.length <= some + n ? full : full.slice(0, some);
    for (let i = 0; i < show.length; i += n) rows.push(show.slice(i, i + n));
    put('b-saw', !mine.length ? empty(S('Everything you saw will line up on these shelves.', 'كل ما شاهدته سيصطف على هذه الرفوف.'), 'done', 'Add what I saw', 'أضف ما شاهدته')
      : !show.length ? empty(S('None here.', 'لا شيء هنا.'))
      : rows.map(r => `<div class="rr-row">${r.map(b => `<button class="rr-book" data-act="look" data-id="${b.id}" aria-label="${esc(`${b.title}. ${status(b)}`)}">${Cover.html(b)}<span class="rr-marks">${fresh(b) ? `<i class="need">+${fresh(b)}</i>` : ''}${b.score ? `<i>${b.score}</i>` : ''}${b.fav ? '<i class="need heart">♥</i>' : ''}</span></button>`).join('')}</div><div class="rr-names" aria-hidden="true">${r.map(b => `<span data-act="look" data-id="${b.id}"><b dir="auto">${esc(b.title)}</b>${Cover.also(b, 'b', 'rr-too')}</span>`).join('')}</div>`).join('') + (show.length < full.length ? more('sawall', full.length) : ''));
  }

  // On hold and dropped: Book Shelf (realvjy). The picked one faces you, the rest show their spines.
  function drawHold() {
    const all = list.filter(held), tabs = [['all', 'All', 'الكل', all.length], ['paused', 'On hold', 'متوقف', all.filter(on('paused')).length], ['dropped', 'Dropped', 'تركته', all.filter(on('dropped')).length]].filter(t => t[3]);
    if (!tabs.some(t => t[0] === holdFilter)) holdFilter = 'all';
    put('holdTabs', tabs.map(([k, en, ar, n]) => chip('holdtab', k, en, ar, n, k === holdFilter)).join(''));
    const some = all.filter(b => holdFilter === 'all' || b.status === holdFilter).sort((a, b) => b.updated - a.updated), b = some.find(x => x.id === holdPick) || some[0];
    holdPick = b?.id;
    const x = document.querySelector('.fx-row')?.scrollLeft || 0;
    put('b-hold', !b ? empty(S('What you stopped, for now or for good, waits here with the episode you reached.', 'ما أوقفته مؤقتًا أو تركته ينتظر هنا عند الحلقة التي وصلت إليها.'))
      : `<div class="fx-scene"><div class="fx-row">${some.map(i => `<button class="fx-book" data-act="pick" data-id="${i.id}" aria-label="${esc(i.title)}"><span class="fx-spine">${Cover.spine(i)}</span><span class="fx-cover">${Cover.html(i)}</span></button>`).join('')}</div></div><div class="fx-info" id="fxInfo"></div>`);
    if (!b) return;
    document.querySelector('.fx-row').scrollLeft = x;
    pick(b);
  }
  // Picking only swaps classes, so the cases slide instead of being redrawn.
  function pick(b) {
    holdPick = b.id;
    document.querySelectorAll('.fx-book').forEach(el => { const yes = el.dataset.id === b.id; el.classList.toggle('on', yes); el.setAttribute('aria-pressed', yes); });
    $('fxInfo').innerHTML = `<h3 dir="auto">${esc(b.title)}</h3>${Cover.also(b, 'p', 'fx-ar')}<p class="lbl cob" dir="auto">${metaLine(b)}</p><p>${esc(status(b))}</p>${b.notes ? `<p dir="auto">${esc(b.notes)}</p>` : ''}
      <div class="acts">${ibtn('start', b, 'Pick it up again', 'أكمل المشاهدة', 'play', 'solid')}${b.status === 'paused' ? ibtn('drop', b, 'Drop it', 'اتركه', 'cross') : ibtn('want', b, 'Give it another chance', 'فرصة أخرى', 'keep')}${ibtn('look', b, 'Open', 'افتح', 'screen')}</div>`;
  }

  function drawFoot() {
    const mine = list.filter(on('done')).sort(newest), step = Math.max(1, Math.floor(mine.length / 70));
    put('footSpines', mine.filter((b, i) => i % step === 0).slice(0, 70).map((b, i) => `<i style="--h:${[100, 92, 96, 88, 98, 90][i % 6]}%">${Cover.spine(b)}</i>`).join(''));
    $('footSpines').hidden = !mine.length;
    put('footLists', SECTIONS.map(([k, en, ar]) => `<a class="lbl" href="#${k}">${L(en, ar)}</a>`).join(''));
    put('footCount', [[mine.length, 'seen', 'شاهدتها'], [list.filter(on('watching')).length, 'watching', 'أشاهدها'], [list.filter(on('want')).length, 'to watch', 'أريدها']].map(([n, en, ar]) => `<span><b>${n}</b> ${L(en, ar)}</span>`).join(''));
  }

  const ICONS = { next: 'star', watching: 'play', want: 'keep', saw: 'check', hold: 'pause' };
  function render() {
    // Redrawing replaces buttons, so put the keyboard focus back where it was.
    const f = document.activeElement?.closest?.('main [data-act], main [data-at], main select'), home = f?.closest('section')?.id;
    const sel = f && (f.dataset.act ? `[data-act="${f.dataset.act}"]` : 'at' in f.dataset ? '[data-at]' : 'level' in f.dataset ? '[data-level]' : '[data-move]') + (f.dataset.id ? `[data-id="${f.dataset.id}"]` : f.dataset.k ? `[data-k="${CSS.escape(f.dataset.k)}"]` : '');
    if (!$('tabs').firstChild) $('tabs').innerHTML = '<div class="tab-ind" aria-hidden="true"></div>' + SECTIONS.map(([k, en, ar]) => `<a class="lbl i-${ICONS[k]}" href="#${k}" data-k="${k}" data-n="${S(en, ar)}">${L(en, ar)} <i></i></a>`).join('');
    SECTIONS.forEach(([k, , , is]) => { $('tabs').querySelector(`[data-k=${k}] i`).textContent = list.filter(is).length; });
    drawNext(); drawWatching(); drawWant(); drawSaw(); drawHold(); drawFoot(); spy();
    if (sel && home) document.querySelector(`#${home} ${sel}`)?.focus({ preventScroll: true });
    if (!$('answer').hidden) answer();
    if ($('look').open) drawLook();
    $('clearSamples').hidden = !samples().length;
    $('detailsBtn').hidden = !list.some(bare);
    const last = localStorage.getItem('screen-backup');
    $('backupNote').textContent = last ? S(`Last backup: ${new Date(+last).toLocaleDateString()}`, `آخر نسخة: ${new Date(+last).toLocaleDateString(locale)}`) : S('Your lists are stored in this browser only. Save a backup file now and then.', 'قوائمك محفوظة في هذا المتصفح فقط. احفظ نسخة احتياطية بين حين وآخر.');
    dispatchEvent(new Event('drawn'));
  }

  // ---------- "Did I see it?" ----------
  function answer() {
    const q = $('q').value.trim(), box = $('answer');
    if (!q) { box.hidden = true; return; }
    const hits = Match.search(list, q), one = hits.find(h => Match.same(h.item, { title: q }))?.item || (hits.length === 1 ? hits[0].item : null), seen = hits.filter(h => h.item.status === 'done').length;
    const [kind, head] = one ? [one.status === 'done' ? 'own' : 'want', status(one)] : hits.length ? ['some', S(`${hits.length} matches, ${seen ? `${seen} you saw` : 'none you saw'}`, `${hits.length} نتائج، شاهدت منها ${seen}`)] : ['none', S('You haven’t seen it', 'لم تشاهده')];
    box.innerHTML = `<p class="verdict ${kind}">${esc(head)}</p><ul>${hits.slice(0, 30).map(({ item: b }) => `<li><button data-act="look" data-id="${b.id}"><span class="mini">${Cover.html(b)}</span><span><b dir="auto">${esc(b.title)}</b><span dir="auto">${metaLine(b)}</span><em>${esc(status(b))}</em></span></button></li>`).join('')}</ul>
      <div class="acts"><button class="btn small" data-act="online">${glyph('plus')}<span>${L('Find it online and add it', 'ابحث عنه وأضفه')}</span></button></div>`;
    box.hidden = false;
  }
  $('q').oninput = $('q').onfocus = answer;
  $('find').addEventListener('keydown', e => {
    if (e.key === 'Escape') { $('q').focus(); $('answer').hidden = true; }
    if (e.key === 'Enter' && e.target === $('q') && $('q').value.trim()) { e.preventDefault(); const b = $('answer').querySelector('li button'); b ? b.click() : ACT.online(); }
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#find, dialog, #toast')) $('answer').hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === '/' && !e.target.closest('input, textarea, select, dialog')) { e.preventDefault(); $('q').focus(); $('q').select(); } });

  // ---------- One title, opened ----------
  let looking, season = null, from = null, folding = false;
  const extras = new Map();          // what the sources add to an opened title, for as long as the page is open
  const known = b => b.wd || b.tvmaze;
  const fact = (k, v) => v ? `<div><dt class="lbl">${k}</dt><dd dir="auto">${esc(v)}</dd></div>` : '';
  const rise = html => html ? `<div class="d-mask"><div class="d-rise">${html}</div></div>` : '';
  const HOW = { BEFORE: ['Before it', 'قبله'], AFTER: ['After it', 'بعده'], SPIN_OFF: ['Spin-off', 'قصة فرعية'], SAME: ['Same series', 'السلسلة نفسها'] };
  // The episodes of one season, with the other seasons above: the one being watched unless another is picked.
  function episodes(b) {
    const all = b.seasons.length ? b.seasons : b.episodes && b.episodes <= 64 ? [b.episodes] : [];
    if (!all.length) return epBox(b) + bar(b);
    const now = Math.min(season ?? (Store.spot(b, b.at + 1).s || all.length) - 1, all.length - 1), i = Math.max(0, now), before = all.slice(0, i).reduce((s, n) => s + n, 0);
    const tabs = all.length > 1 ? `<div class="ep-seasons" role="group" aria-label="${S('Season', 'الموسم')}">${all.map((n, k) => { const past = all.slice(0, k + 1).reduce((s, x) => s + x, 0) <= b.at; return `<button type="button" data-act="season" data-id="${b.id}" data-v="s${k}" class="${past ? 'seen' : ''}" aria-pressed="${k === i}" aria-label="${S(`Season ${k + 1}`, `الموسم ${k + 1}`)}">${S('S', 'م')}${k + 1}</button>`; }).join('')}</div>` : '';
    return tabs + `<div class="eps" role="group" aria-label="${S('Press the last episode you saw', 'اضغط آخر حلقة شاهدتها')}">${Array.from({ length: all[i] }, (_, k) => k + 1).map(k => { const n = before + k; return `<button type="button" data-act="ep" data-id="${b.id}" data-v="${n}" class="${n <= b.at ? 'seen' : ''}" ${n > out(b) && b.airing !== 'FINISHED' ? 'disabled' : ''} aria-label="${S(`Seen up to ${ep(b, n)}`, `شاهدت حتى ${ep(b, n)}`)}">${k}</button>`; }).join('')}</div>`;
  }
  function page(b) {
    const x = extras.get(b.id), links = [...b.links, ...(x?.links || []).map(Store.link).filter(l => l && !b.links.some(m => site(m.url) === site(l.url)))];
    const other = Cover.also(b, 'bdi', '');
    const main = b.status === 'watching' && !film(b) ? ibtn('plus', b, `Watched ${eps(b, b.at + 1)[0]}`, `شاهدت ${eps(b, b.at + 1)[1]}`, 'plus', 'cobalt') : fresh(b) ? ibtn('start', b, 'Watch the new episodes', 'شاهد الحلقات الجديدة', 'play', 'cobalt') : b.status === 'done' ? ibtn('start', b, 'Watch it again', 'شاهده من جديد', 'renew') : b.status === 'watching' ? ibtn('done', b, 'Finished it', 'أنهيته', 'check', 'cobalt') : ibtn('start', b, ...(held(b) ? ['Pick it up again', 'أكمل المشاهدة'] : ['Start watching', 'ابدأ المشاهدة']), 'play', 'cobalt');
    const info = `<div class="pg-info">${rise(b.by && `<p class="pg-by lbl" dir="auto">${esc(b.by)}</p>`)}${rise(`<h2 dir="auto">${esc(b.title)}</h2>`)}${rise(other && `<p class="pg-other">${other}</p>`)}
      ${rise(`<p class="pg-meta lbl">${[format(b), b.year, b.seasons.length > 1 && size(b), !film(b) && b.episodes && N(b.episodes, 'ep'), b.duration && N(b.duration, 'minute')].filter(Boolean).join(' / ')}</p>`)}${rise(`<p class="pg-status">${esc(status(b))}.${airs(b) ? ' ' + airs(b) + '.' : ''}</p>`)}
      ${rise(`<dl>${fact(S('Genres', 'الأنواع'), b.genres)}${fact(S('Series', 'السلسلة'), b.series)}${fact(S('Started', 'بدأته'), b.started)}${fact(S('Finished', 'أنهيته'), b.finished)}${b.started && b.finished >= b.started ? fact(S('Took', 'أخذ'), N(days(b.started, b.finished), 'day')) : ''}${fact(S('Seen', 'شاهدته'), b.times > 1 && N(b.times, 'time'))}${fact(b.tvmaze ? 'TVmaze' : 'IMDb', b.community && `${(b.community / 10).toFixed(1)}/10`)}${fact(S('With', 'بطولة'), x?.cast.slice(0, 5).join(', '))}${fact(S('I watch on', 'أشاهده على'), b.where)}</dl>`)}
      ${rise(`<div class="acts">${main}${ibtn('edit', b, 'Edit', 'تعديل', 'pen')}</div>`)}
      ${rise(links.length ? `<p class="pg-links lbl">${S('Links', 'روابط')}: ${links.slice(0, 7).map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer"><bdi>${esc(l.name || site(l.url))}</bdi> ↗</a>`).join(' ')}</p>` : '')}</div>`;
    const marks = `<div class="pg-marks"><div><h3>${S('My lists', 'قوائمي')}</h3><div class="togs">${Object.entries(STATUS).map(([k, [en, ar, icon]]) => tog('status', b, b.status === k, en, ar, icon, k)).join('')}</div></div>
      ${b.status === 'want' ? `<div><h3>${S('How soon', 'متى')}</h3><div class="togs">${tog('top', b, b.top, 'Up next', 'التالي', b.top ? 'starred' : 'star')}${LEVELS.filter(l => l[0]).map(([k, en, ar]) => tog('level', b, b.level === k, en, ar, 'flag', k)).join('')}</div></div>`
        : `<div><h3>${S('My score', 'تقييمي')}</h3><div class="togs rate" role="group" aria-label="${S('My score', 'تقييمي')}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button type="button" class="tog${n < b.score ? ' under' : ''}" data-act="score" data-id="${b.id}" data-v="${n}" aria-pressed="${n === b.score}">${n}</button>`).join('')}${tog('fav', b, b.fav, 'Favourite', 'المفضلة', b.fav ? 'hearted' : 'heart')}</div></div>`}
      ${film(b) || b.status === 'done' ? '' : `<div><h3>${S('Episodes', 'الحلقات')}</h3>${episodes(b)}</div>`}
      <div><h3>${S('Notes', 'ملاحظات')}</h3><p class="pg-notes"${b.notes ? ' dir="auto" tabindex="0"' : ''}>${esc(b.notes) || `<span class="hint">${S('No notes yet. Use Edit to write some.', 'لا ملاحظات بعد. اكتبها من تعديل.')}</span>`}</p></div></div>`;
    // What goes with it: Wikidata's when it answers, or the same series here.
    const mine = list.filter(k => k !== b && b.series && Match.norm(k.series) === Match.norm(b.series)), kin = [...(x?.kin || []).map((k, i) => [k, list.find(m => Match.same(m, k)), HOW[k.how], i]), ...mine.filter(m => !x?.kin.some(k => Match.same(k, m))).map(m => [m, m, ['Same series', 'السلسلة نفسها']])];
    const extra = `<div class="pg-more">${x?.story ? `<div class="pg-story"><h3>${S('The story', 'القصة')}</h3><p class="pg-notes" dir="${x.lang === 'ar' ? 'rtl' : 'ltr'}" lang="${x.lang}" tabindex="0">${esc(x.story)}</p></div>` : ''}
      ${kin.length ? `<div class="pg-kin"><h3>${S('More of the same story', 'من السلسلة نفسها')}</h3><ul class="kin">${kin.map(([k, m, how, i]) => `<li><button ${m ? `data-act="look" data-id="${m.id}"` : `data-act="kin" data-v="${i}"`}><span class="mini">${Cover.html(Store.clean(m || k))}</span><span><b dir="auto">${esc((m || k).title)}</b><em>${S(...how)}${k.year ? ` · ${k.year}` : ''}</em><em>${m ? esc(status(m)) : `+ ${S('Want to watch', 'أريد مشاهدته')}`}</em></span></button></li>`).join('')}</ul></div>` : ''}${!x && known(b) ? `<p class="hint" id="extraNote">${S('Looking for the story and who is in it…', 'نبحث عن القصة والممثلين…')}</p>` : ''}</div>`;
    return info + `<div class="pg-cover"><div class="poster">${Cover.html(b)}</div></div>` + marks + extra;
  }
  // Long titles and small windows: the contents get a little smaller until they fit without scrolling.
  const narrow = matchMedia('(max-width: 900px), (max-height: 480px)');
  function fit() {
    const pg = $('look').querySelector('.pg');
    if (!$('look').open || !pg) return;
    $('look').classList.toggle('tall', narrow.matches);
    let z = 1;
    do pg.style.setProperty('--z', z.toFixed(2)); while (!narrow.matches && pg.scrollHeight > pg.clientHeight + 1 && (z -= .04) >= .65);
    if (narrow.matches) pg.style.setProperty('--z', 1);
  }
  addEventListener('resize', fit);
  document.fonts?.ready.then(fit);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function look(id, rect) {
    const b = byId(id), d = $('look');
    if (!b) return;
    const opening = !d.open;
    if (opening) from = rect || null;
    looking = id; season = null;
    $('answer').hidden = true;
    if (d.contains($('toast'))) document.body.append($('toast'));
    d.setAttribute('aria-label', b.title);
    d.innerHTML = `<div class="look-in"><div class="pg">${page(b)}</div></div><div class="look-top"><button class="btn box" data-close>${glyph('cross')}<span>${L('Close', 'إغلاق')}</span></button><div class="logo" aria-hidden="true"><svg class="logo-mark" viewBox="0 0 32 19" fill="currentColor"><use href="#mark"/></svg></div></div>`;
    if (opening) d.showModal();
    fit();
    if (opening && !calm.matches) unfold(d);
    if (known(b) && !extras.has(id)) Source.more(b, I18N.mode === 'ar' ? 'ar' : 'en').then(x => { extras.set(id, x); if (looking === id && d.open && !folding) drawLook(); },
      () => { if (looking === id && $('extraNote')) $('extraNote').textContent = S('The story couldn’t be loaded. Check your connection.', 'تعذّر تحميل القصة. تأكد من الاتصال.'); });
  }
  // After a change, the open page is rewritten in place.
  function drawLook() {
    const b = byId(looking), d = $('look'), a = document.activeElement?.dataset || {}, pg = d.querySelector('.pg');
    if (!b) return d.close();
    const y = pg.scrollTop, x = pg.querySelector('.kin')?.scrollLeft || 0;
    pg.innerHTML = page(b);
    fit();
    pg.scrollTop = y;
    if (x && pg.querySelector('.kin')) pg.querySelector('.kin').scrollLeft = x;
    if (a.act) d.querySelector(`[data-act="${a.act}"]${a.v ? `[data-v="${a.v}"]` : ''}`)?.focus({ preventScroll: true });
  }
  // The 3D shelf's opening: a sheet unfolds from the tilted cover, the words rise, and the cover comes through like ink.
  function clipFrom() {
    const r = typeof from === 'function' ? from() : from, w = innerWidth, h = innerHeight, ok = r && r.width && r.bottom > 0 && r.top < h, b = ok ? r : new DOMRect(w * .4, h * .25, w * .2, h * .5), px = n => `${Math.max(0, n).toFixed(1)}px`;
    $('look').style.transformOrigin = `${b.x + b.width / 2}px ${b.y + b.height / 2}px`;
    return { clipPath: `inset(${px(b.top)} ${px(w - b.right)} ${px(h - b.bottom)} ${px(b.left)} round 2px)`, transform: 'rotate(-4.5deg)' };
  }
  const FLAT = { clipPath: 'inset(0px 0px 0px 0px round 0px)', transform: 'rotate(0deg)' };
  function unfold(d) {
    d.animate([clipFrom(), FLAT], { duration: 1050, easing: 'cubic-bezier(.76,0,.18,1)' });
    d.querySelectorAll('.d-rise').forEach((el, i) => el.animate([{ transform: 'translateY(110%)' }, { transform: 'none' }], { duration: 900, delay: 620 + i * 75, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    // Beside the page's contents, which may be rewritten while the ink is still moving.
    d.querySelector('.poster').insertAdjacentHTML('beforeend', `<svg class="ink" viewBox="-22 -37 419 699" preserveAspectRatio="none" aria-hidden="true"><defs>
      <filter id="ink-f" x="-40%" y="-40%" width="180%" height="180%"><feTurbulence type="fractalNoise" baseFrequency=".013" numOctaves="3" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="95" xChannelSelector="R" yChannelSelector="G"/></filter>
      <mask id="ink-m" maskUnits="userSpaceOnUse" x="-150" y="-150" width="675" height="925"><rect x="-150" y="-150" width="675" height="925" fill="#fff"/><g filter="url(#ink-f)">${[[118, 230], [268, 417], [196, 83], [72, 528], [315, 174], [206, 597], [182, 326]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0"/>`).join('')}</g></mask></defs>
      <rect x="-22" y="-37" width="419" height="699" fill="#EBE9E4" mask="url(#ink-m)"/></svg>`);
    const svg = d.querySelector('.ink'), blobs = [...svg.querySelectorAll('circle')], wait = [0, 120, 220, 300, 360, 420, 180], start = performance.now() + 520;
    (function tick(now) {
      blobs.forEach((b, i) => { const p = Math.max(0, Math.min(1, (now - start - wait[i]) / 1250)); b.setAttribute('r', ((1 - (1 - p) ** 3) * 580).toFixed(1)); });
      if (now - start < 1700 && svg.isConnected) requestAnimationFrame(tick); else svg.remove();
    })(performance.now());
    setTimeout(() => svg.remove(), 3000);
  }
  function fold() {
    const d = $('look');
    if (folding) return;
    if (calm.matches) return d.close();
    folding = true;
    d.querySelectorAll('.look-top, .pg > *').forEach(el => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' }));
    const all = [d.animate([FLAT, clipFrom()], { duration: 780, easing: 'cubic-bezier(.76,0,.18,1)', fill: 'forwards' }), d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 480, easing: 'ease-out', fill: 'forwards' })];
    setTimeout(() => { d.close(); all.forEach(a => a.cancel()); folding = false; }, 790);
  }
  $('look').addEventListener('cancel', e => { e.preventDefault(); fold(); });

  // ---------- Add and edit ----------
  const form = $('form'), F = form.elements, FIELDS = ['title', 'status', 'level', 'at', 'episodes', 'score', 'started', 'finished', 'times', 'by', 'series', 'format', 'year', 'duration', 'genres', 'native', 'alt', 'where', 'notes'];
  let editing = null, base = {}, asked = 0, found = [];
  F.format.innerHTML = `<option value="">${S('Not set', 'غير محدد')}</option>` + Object.entries(FORMATS).map(([k, f]) => `<option value="${k}">${tip(...f)}</option>`).join('');
  function fill(b) {
    FIELDS.forEach(k => { F[k].value = b[k] || ''; });
    ['status', 'level'].forEach(k => F[k].forEach(r => { r.checked = r.value === b[k]; }));
    F.top.checked = b.top; F.fav.checked = b.fav;
    F.link.value = b.links[0]?.url || '';
  }
  function openForm(b, isNew) {
    editing = isNew ? null : b;
    base = Store.clean({ status: 'want', ...b });
    form.reset(); fill(base); asked++;
    $('edit-h').textContent = isNew ? S('Add a film or series', 'أضف فيلمًا أو مسلسلًا') : S('Edit', 'تعديل');
    $('del').hidden = isNew;
    $('found').innerHTML = '';
    $('seriesList').innerHTML = [...new Set(list.map(x => x.series).filter(Boolean))].map(v => `<option value="${esc(v)}">`).join('');
    sync();
    $('edit').showModal();
  }
  const draft = () => ({ ...base, ...Object.fromEntries(FIELDS.map(k => [k, F[k].value])), top: F.top.checked, fav: F.fav.checked, links: F.link.value.trim() ? [{ ...(base.links[0]?.url === F.link.value.trim() ? base.links[0] : {}), url: F.link.value }, ...base.links.slice(1)] : base.links.slice(1) });
  function sync() {
    const d = draft();
    form.querySelectorAll('[data-when]').forEach(el => { el.hidden = !el.dataset.when.split(' ').includes(d.status); });
    $('noPic').hidden = !base.cover;
    $('pic').innerHTML = Cover.html({ ...d, title: d.title || S('Title', 'الاسم') });
    const twin = d.title.trim() && list.find(b => b.id !== editing?.id && Match.same(b, d));
    $('dupe').hidden = !twin;
    $('dupe').innerHTML = twin ? `<b dir="auto">${esc(twin.title)}</b><br>${esc(status(twin))}` : '';
  }
  form.addEventListener('input', e => { e.target.setCustomValidity?.(''); sync(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const bad = !F.title.value.trim() ? [F.title, S('Write the title first.', 'اكتب الاسم أولًا.')] : F.link.value.trim() && !Store.link({ url: F.link.value }) ? [F.link, S('That isn’t a web address.', 'هذا ليس رابطًا.')] : null;
    if (bad) { bad[0].setCustomValidity(bad[1]); bad[0].reportValidity(); return; }
    const d = draft();
    // Moving it to another list here dates it, as the buttons do; a date typed in wins.
    if (editing && d.status !== editing.status) { const m = moved(editing, d.status); for (const k of ['started', 'finished']) if (d[k] === editing[k] && m[k] !== undefined) d[k] = m[k]; if (+d.times === editing.times && m.times) d.times = m.times; }
    // A series seen in full stays so when its number of episodes is corrected.
    if (d.status === 'done' && +d.episodes !== base.episodes) d.at = 0;
    $('edit').close();
    const [made] = await save([d], editing ? S('Changes saved', 'حُفظت التغييرات') : S('Added', 'أُضيف'));
    made.tvmaze && !made.episodes ? enrich([made.id]) : localise([made.id]);
  });
  $('del').onclick = async () => { const b = editing; $('edit').close(); if ($('look').open) $('look').close(); await save([], S('Deleted', 'حُذف'), [b]); };
  $('photo').onchange = async e => {
    const f = e.target.files[0], turn = asked;
    e.target.value = '';
    try { const p = await Cover.fromBlob(f); if (turn === asked) { Object.assign(base, p); sync(); } } catch { toast(S('That picture couldn’t be opened. Try a JPG or PNG.', 'تعذّر فتح الصورة. جرّب JPG أو PNG.')); }
  };
  $('noPic').onclick = () => { base.cover = base.tint = ''; sync(); };
  const thumb = x => x.cover ? `<img src="${esc(x.cover)}" alt="" loading="lazy">` : '<span class="nopic"></span>';
  const OFFLINE = () => S('TVmaze and Wikidata can’t be reached. Check your connection and try again.', 'تعذّر الوصول إلى TVmaze وWikidata. تأكد من الاتصال وحاول مجددًا.');
  $('lookup').onclick = async () => {
    const q = F.title.value.trim(), turn = ++asked;
    if (!q) return F.title.focus();
    $('found').innerHTML = `<p class="hint">${S('Looking…', 'نبحث…')}</p>`;
    let html;
    try { const r = await Source.find(+F.year.value > 1900 && !Match.parseTitle(q).year ? `${q} (${F.year.value})` : q); if (turn !== asked) return; found = r; html = r.length ? `<ul class="found">${r.map((x, i) => `<li><button type="button" data-n="${i}">${thumb(x)}<span><b dir="auto">${esc(x.title)}</b><span>${metaLine(x)}</span></span></button></li>`).join('')}</ul>` : `<p class="hint">${S('Nothing found. Try its English or original name.', 'لم نجد شيئًا. جرّب الاسم الإنجليزي أو الأصلي.')}</p>`; } catch { html = `<p class="hint">${OFFLINE()}</p>`; }
    if (turn === asked) $('found').innerHTML = html;
  };
  $('found').onclick = e => {
    const x = found[e.target.closest('[data-n]')?.dataset.n];
    if (!x) return;
    // What was typed about watching it stays; the facts come from the sources. Episodes follow once it is saved.
    base = Store.clean({ ...draft(), wd: 0, tvmaze: 0, imdb: '', seasons: [], ...x, episodes: x.tvmaze ? 0 : x.episodes }); fill(base);
    $('found').innerHTML = ''; sync();
  };

  // ---------- Quick add: type, pick, next ----------
  const Q = $('quickForm').elements;
  let picks = [], sel = -1, added = [], webTimer, turnNo = 0, sure = '';
  const HELP = S('Pick one from the results, or press Enter to add the first exact match.', 'اختر من النتائج، أو اضغط إدخال لإضافة المطابق تمامًا.');
  function openQuick(as, text = '') {
    if (as) $('quickForm').querySelector(`[name=as][value=${as}]`).checked = true;
    added = []; picks = []; sel = -1; sure = '';
    $('qTitle').value = text; $('qHelp').textContent = HELP; say(''); drawPicks(); drawAdded();
    $('quick').showModal(); $('qTitle').focus();
    if (text) hunt(0);
  }
  function say(html) { $('qMsg').innerHTML = html; $('qMsg').hidden = !html; }
  // Samples (js/samples.js) never count as the owner's: a real list replaces them.
  const samples = () => list.filter(b => b.sample), own = () => list.filter(b => !b.sample);
  const mineOf = p => list.find(x => Match.same(x, p));
  function drawPicks() {
    $('qList').innerHTML = picks.map((p, i) => { const m = mineOf(p); return `<li role="option" id="qo${i}" data-n="${i}" aria-selected="${i === sel}">${thumb(p)}<span><b dir="auto">${esc(p.title)}</b><span>${metaLine(p)}</span></span>${m ? `<em>${S(...STATUS[m.status || 'want'])}</em>` : ''}</li>`; }).join('');
    $('qTitle').setAttribute('aria-expanded', picks.length > 0);
    sel >= 0 ? $('qTitle').setAttribute('aria-activedescendant', 'qo' + sel) : $('qTitle').removeAttribute('aria-activedescendant');
    $('qo' + sel)?.scrollIntoView({ block: 'nearest' });
  }
  function drawAdded() {
    const all = added.map(byId).filter(Boolean);
    $('qAdded').innerHTML = all.length ? `<h3>${S(`${N(all.length, 'title')} added`, `أضفت ${N(all.length, 'title')}`)}</h3><ul class="added">${all.map(b => `<li><span class="mini">${Cover.html(b)}</span><span><b dir="auto">${esc(b.title)}</b><span>${esc(status(b))}</span></span><button type="button" class="link" data-undo="${b.id}">${S('Remove', 'أزله')}</button></li>`).join('')}</ul>` : '';
  }
  function hunt(delay = 450) {
    const text = $('qTitle').value.trim(), turn = ++turnNo;
    clearTimeout(webTimer);
    if (text.length < 2) { picks = []; drawPicks(); $('qHelp').textContent = HELP; return; }
    webTimer = setTimeout(async () => {
      $('qHelp').textContent = S('Looking…', 'نبحث…');
      try { const r = await Source.find(text); if (turn !== turnNo) return; picks = r; $('qHelp').textContent = r.missing ? S(...MISSING[r.missing]) : r.length ? HELP : S('Nothing by that name. Try its English or original name, or press Enter to add it as typed.', 'لا شيء بهذا الاسم. جرّب الاسم الإنجليزي أو الأصلي، أو اضغط إدخال لإضافته كما كتبته.'); }
      catch { if (turn !== turnNo) return; picks = []; $('qHelp').textContent = S('The search can’t be reached. Press Enter to add it as typed, and find its details later.', 'تعذّر الوصول إلى البحث. اضغط إدخال لإضافته كما كتبته وابحث عن تفاصيله لاحقًا.'); }
      sel = -1; drawPicks();
    }, delay);
  }
  $('qTitle').oninput = () => { sure = ''; say(''); hunt(); };
  $('qTitle').onkeydown = e => {
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || !picks.length) return;
    e.preventDefault();
    sel = e.key === 'ArrowDown' ? Math.min(picks.length - 1, sel + 1) : Math.max(-1, sel - 1);
    drawPicks();
  };
  // As on each list: something seen counts as seen once; something being watched starts today.
  const placed = (p, to) => Store.clean({ ...p, ...moved({ status: '', times: 0, started: '', finished: '' }, to), at: 0, added: Date.now() });
  const MISSING = { films: ['Films can’t be searched right now, so only series are shown. Try again in a minute.', 'تعذّر البحث عن الأفلام الآن، فهذه مسلسلات فقط. حاول بعد دقيقة.'], shows: ['Series can’t be searched on TVmaze right now. Try again in a minute.', 'تعذّر البحث عن المسلسلات في TVmaze الآن. حاول بعد دقيقة.'] };
  async function quickAdd(p) {
    const m = mineOf(p), to = Q.as.value;
    const old = m?.sample ? [m] : [];            // a sample gives way to the real one
    if (m && !m.sample && m.status === to) { say(`<b dir="auto">${esc(m.title)}</b><br>${esc(status(m))}`); return; }
    if (m && !m.sample) { await change(m, moved(m, to)); say(`<b dir="auto">${esc(m.title)}</b><br>${S('Was already here, and moved.', 'كان هنا، وانتقل إلى القائمة الجديدة.')}`); drawPicks(); return; }
    const [made] = await save([placed(p, to)], '', old);
    added.unshift(made.id); say(''); drawAdded(); drawPicks();
    bare(made) ? enrich([made.id]).then(drawAdded) : localise([made.id]);
  }
  $('quickForm').onsubmit = async e => {
    e.preventDefault();
    const text = $('qTitle').value.trim();
    if (!text) return;
    const exact = sel >= 0 ? picks[sel] : picks.find(p => Match.same(p, Match.parseTitle(text)));
    if (!exact && picks.length && sure !== text) { sure = text; say(S('Pick the right one from the results, or press Enter again to add it as typed.', 'اختر الصحيح من النتائج، أو اضغط إدخال مرة أخرى لإضافته كما كتبته.')); return; }
    turnNo++; clearTimeout(webTimer);
    await quickAdd(exact || Match.parseTitle(text));
    $('qTitle').value = ''; picks = []; sel = -1; drawPicks(); $('qHelp').textContent = HELP; $('qTitle').focus();
  };
  // Clicking keeps the results open, so several films go in with one click each.
  $('qList').onclick = async e => { const p = picks[e.target.closest('[data-n]')?.dataset.n]; if (p) { await quickAdd(p); $('qTitle').focus(); } };
  $('qAdded').onclick = async e => { const b = byId(e.target.dataset.undo); if (b) { added = added.filter(x => x !== b.id); await save([], '', [b]); drawAdded(); drawPicks(); } };
  $('qFull').onclick = () => { const p = { ...(picks[sel] || { title: $('qTitle').value }), status: Q.as.value }; $('quick').close(); openForm(p, true); };

  // ---------- Add a list ----------
  const bulk = $('bulkForm').elements;
  function bulkParse() {
    const add = [], skip = [];
    for (const p of bulk.list.value.split('\n').map(Match.parseLine).filter(Boolean).map(Match.parseTitle)) ([...own(), ...add].some(x => Match.same(x, p)) ? skip : add).push(p);
    return { add, skip };
  }
  $('bulkForm').oninput = () => {
    const { add, skip } = bulkParse();
    $('bulkGo').disabled = !add.length;
    $('bulkGo').textContent = add.length ? S(`Add ${N(add.length, 'title')}`, `أضف ${N(add.length, 'title')}`) : S('Add', 'أضف');
    $('bulkNote').innerHTML = skip.length ? `<div class="dupe"><p>${S('Already here or repeated, so skipped:', 'موجودة أو مكررة، فلن تُضاف:')}</p><ul>${skip.map(b => `<li dir="auto">${esc(b.title)}</li>`).join('')}</ul></div>` : '';
  };
  $('bulkForm').onsubmit = async e => {
    e.preventDefault();
    const { add } = bulkParse(), now = Date.now();
    if (!add.length) return;
    $('bulk').close();
    const made = await save(add.map((p, i) => ({ ...placed(p, bulk.as.value), added: now - i })), S(`${N(add.length, 'title')} added. Finding their covers…`, `أضفت ${N(add.length, 'title')}. نبحث عن أغلفتها…`), samples());
    enrich(made.map(b => b.id));
  };

  // ---------- Details and covers in the background ----------
  const bare = b => !b.offlist && (!known(b) || !b.cover || (b.tvmaze > 0 && !b.episodes));
  // What was found about a title, as changes to the one here. What is the owner's own stays, and so does an Arabic title.
  function facts(b, { status, at, score, notes, times, started, finished, ...m }) {
    const p = Object.fromEntries(Object.entries(m).filter(([k, v]) => v || k.startsWith('next')));
    if (/\p{Script=Arabic}/u.test(b.title)) delete p.title;
    if (b.cover.startsWith('data:')) { delete p.cover; delete p.tint; }
    if (b.status === 'done' && !b.at) p.at = out(Store.clean({ ...b, ...p }));
    return p;
  }
  let busy = Promise.resolve();
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const queue = f => (busy = busy.then(f, f));       // one errand at a time
  // Finds each by number, or by a title that matches in full. Anything less certain is left for Edit.
  const enrich = ids => queue(async () => {
    let got = 0, failed = 0;
    const todo = ids.map(byId).filter(b => b && bare(b)), listed = todo.filter(b => b.imdb && !known(b));
    const take = async (id, m) => { const now = byId(id); if (m && now && !list.some(x => x !== now && known(m) && ((m.wd && x.wd === m.wd) || (m.tvmaze && x.tvmaze === m.tvmaze)))) { await quiet([[id, facts(now, m)]]); return true; } };
    // An imported list has IMDb's numbers: many in one question.
    if (listed.length > 1) try { const all = await Source.byImdb(listed.map(b => b.imdb)); for (const b of listed) if (await take(b.id, all.find(m => m.imdb === b.imdb)) && !bare(byId(b.id))) got++; render(); } catch { failed = 1; }
    for (const { id } of todo) {
      const b = byId(id);
      if (!b || !bare(b)) continue;
      if (failed >= 3) break;
      try {
        let m = known(b) || b.imdb ? await Source.details(b) : null;
        if (!m && !known(b)) { m = (await Source.find(b.year ? `${b.title} (${b.year})` : b.title, 8)).find(x => Match.same(x, b)); if (m?.tvmaze) m = await Source.details(m); }
        failed = 0;
        if (await take(id, m)) { got++; render(); }
      } catch { failed++; }
      await wait(600);                                // TVmaze allows twenty questions in ten seconds
    }
    localise(ids);
    return { got, offline: failed >= 3 };
  });
  // Covers are kept here, small, so the library opens without internet.
  async function localise(ids) {
    const todo = ids.filter(id => byId(id)?.cover.startsWith('https:')), done = [];
    const worker = async () => {
      while (todo.length) {
        const id = todo.shift(), url = byId(id)?.cover;
        if (!url) continue;
        try { const p = await Source.picture(url); if (byId(id)?.cover === url) done.push([id, { cover: p.cover, tint: p.tint }]); } catch { /* shown from where it is until next time */ }
        if (done.length >= 12) await quiet(done.splice(0));
      }
    };
    await Promise.all([1, 2, 3].map(worker));
    if (done.length) await quiet(done.splice(0));
  }
  // New episodes and air times, for series still going, those seen included, and films on their way. On its own at most every six hours.
  async function refresh(byHand) {
    const due = list.filter(b => b.status !== 'dropped' && (film(b) ? b.wd && b.nextAt : b.tvmaze && b.airing !== 'FINISHED'));
    if (!byHand && (Date.now() - (+localStorage.getItem('screen-checked') || 0) < 6 * 36e5 && !due.some(b => b.nextAt && b.nextAt * 1000 < Date.now()))) return;
    if (!due.length) { if (byHand) toast(S('Nothing on your lists is still coming out', 'لا شيء في قوائمك ما زال يُعرض')); return; }
    if (byHand) toast(S('Checking…', 'نفحص…'));
    const before = new Map(due.map(b => [b.id, out(b)])), found = [], films = due.filter(film);
    let failed = 0;
    try {
      if (films.length) { const now = await Source.many(films.map(b => b.wd)); films.forEach(b => { const m = now.find(x => x.wd === b.wd); if (m) found.push([b.id, { nextAt: m.nextAt, year: m.year || b.year }]); }); }
    } catch { failed++; }
    for (const b of due.filter(b => !film(b))) {
      try { const m = await Source.details({ ...b, wd: b.wd || 1, alt: b.alt || ' ' }); found.push([b.id, { airing: m.airing, episodes: m.episodes, seasons: m.seasons, nextEp: m.nextEp, nextAt: m.nextAt, community: m.community }]); failed = 0; } catch { if (++failed >= 3) break; }
      await wait(550);
    }
    await quiet(found);
    if (found.length) localStorage.setItem('screen-checked', Date.now());
    render();
    const news = due.filter(b => byId(b.id) && out(byId(b.id)) > before.get(b.id)).length;
    if (byHand) toast(!found.length ? OFFLINE() : news ? S(`Something new in ${N(news, 'title')}`, `جديد في ${N(news, 'title')}`) : S('Everything is up to date', 'كل شيء محدّث'));
  }

  // ---------- Backup and import ----------
  function backup() {
    if (samples().length && !own().length) return toast(S('Only samples are here, so there is nothing to back up', 'هنا أمثلة فقط، فلا شيء لحفظه'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'my-screen', version: 1, saved: new Date().toISOString(), titles: own() }, null, 1)], { type: 'application/json' }));
    a.download = `shashty-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    localStorage.setItem('screen-backup', Date.now());
    render();
  }
  async function bringIn(all) {
    const add = [];
    for (const b of all) if (![...own(), ...add].some(x => Match.same(x, b))) add.push(b);
    const had = all.length - add.length;
    if (!add.length) return toast(all.length ? S('Those are all here already', 'كلها موجودة هنا') : S('That list is empty', 'القائمة فارغة'));
    const now = Date.now(), made = await save(add.map((b, i) => ({ ...b, added: now - i })), S(`${N(add.length, 'title')} added${had ? `, ${had} already here` : ''}`, `أضفت ${N(add.length, 'title')}${had ? `، و${had} موجودة` : ''}`), samples());
    enrich(made.map(b => b.id));
  }
  $('file').onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let text = '', data;
    try { text = await f.text(); } catch { /* answered below */ }
    if ($('import').open) $('import').close();
    const come = /^\s*\{/.test(text) ? null : Import.list(text, f.name);
    if (come) return bringIn(come);
    try { data = JSON.parse(text); } catch { /* answered below */ }
    if (data?.app !== 'my-screen' || !Array.isArray(data.titles)) return toast(S('That isn’t a Shashty backup, or a list from IMDb or Letterboxd.', 'هذا ليس نسخة من شاشتي ولا قائمة من IMDb أو Letterboxd.'));
    // The newer version of each wins, and nothing here is removed.
    const back = data.titles.filter(b => b?.title).map(Store.clean).filter(b => !byId(b.id) || b.updated > byId(b.id).updated);
    if (back.length) { await Store.put(back); await Store.remove(samples().map(b => b.id)); }
    await load();
    toast(back.length ? S(`${N(back.length, 'title')} restored`, `استُرجع ${N(back.length, 'title')}`) : S('Everything in that backup is already here', 'كل ما في النسخة موجود هنا'));
  };
  // ---------- Clicks ----------
  function redraw(draw, box, k) { draw(); dispatchEvent(new Event('drawn')); $(box).querySelector(`.chip[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); }
  const ACT = {
    quick: (b, el) => openQuick(el.dataset.as),
    online: () => { const q = $('q').value.trim(); $('answer').hidden = true; $('q').value = ''; openQuick('', q); },
    look: (b, el) => look(b.id, (el.closest('li, article, .rr-book, .fx-book') || el).querySelector('.cov')?.getBoundingClientRect()),
    pick, edit: b => openForm(b),
    start: b => move(b, 'watching'), done: b => move(b, 'done'), pause: b => move(b, 'paused'), drop: b => move(b, 'dropped'), want: b => move(b, 'want'),
    // The stub tears off, then the next episode's is there.
    plus: async (b, el) => {
      if (el.matches('.tk-stub')) { if (el.classList.contains('torn')) return; el.classList.add('torn'); if (!calm.matches) await wait(380); b = byId(b.id); if (!b) return; }
      return film(b) ? move(b, 'done') : reach(b, b.at + 1);
    },
    // Pressing the episode already reached takes it back by one.
    ep: (b, el) => reach(b, +el.dataset.v === b.at ? b.at - 1 : +el.dataset.v),
    season: (b, el) => { season = +el.dataset.v.slice(1); drawLook(); },
    status: (b, el) => b.status === el.dataset.v ? null : move(b, el.dataset.v),
    score: (b, el) => change(b, { score: b.score === +el.dataset.v ? 0 : +el.dataset.v }),
    fav: b => change(b, { fav: !b.fav }),
    top: b => change(b, { top: !b.top }, b.top ? S('Off the Up next shelf', 'أُزيل من رف التالي') : S('On the Up next shelf', 'على رف التالي')),
    level: (b, el) => change(b, { level: b.level === el.dataset.v ? '' : el.dataset.v }),
    kin: async (b, el) => { const k = extras.get(looking)?.kin[+el.dataset.v]; if (k) { const [made] = await save([placed(k, 'want')], S(...SAID.want)); enrich([made.id]); } },
    wanttab: (b, el) => { wantFilter = el.dataset.k; wantAll = false; redraw(drawWant, 'b-want', wantFilter); },
    wantall: () => { wantAll = true; redraw(drawWant, 'b-want', wantFilter); },
    sawtab: (b, el) => { sawFilter = el.dataset.k; sawAll = false; redraw(drawSaw, 'chips', sawFilter); },
    sawall: () => { sawAll = true; redraw(drawSaw, 'chips', sawFilter); },
    holdtab: (b, el) => { holdFilter = el.dataset.k; redraw(drawHold, 'holdTabs', holdFilter); },
    // A light runs over the cards and stops on one that is out.
    lucky: async (b, el) => {
      const can = wanted().filter(x => x.airing !== 'NOT_YET_RELEASED' && (!film(x) || out(x))), one = can[Math.random() * can.length | 0];
      if (!one) return toast(S('None of these is out yet', 'لم يُعرض أي منها بعد'));
      const cards = [...document.querySelectorAll('.mc')];
      el.disabled = true;
      if (!calm.matches) for (let i = 0; i < 9 && cards.length > 1; i++) { const c = cards[Math.random() * Math.min(12, cards.length) | 0]; c.classList.add('lit'); await wait(70 + i * 12); c.classList.remove('lit'); }
      el.disabled = false;
      look(one.id, cards.find(c => c.dataset.id === one.id)?.querySelector('.cov').getBoundingClientRect());
    },
    bulk: () => { $('bulkForm').reset(); $('bulkForm').oninput(); $('bulk').showModal(); },
    import: () => $('import').showModal(),
    details: async () => {
      const ids = list.filter(bare).map(b => b.id);
      toast(S(`Looking for ${N(ids.length, 'title')}. You can keep using the page.`, `نبحث عن ${N(ids.length, 'title')}. يمكنك متابعة استخدام الصفحة.`));
      const { got, offline } = await enrich(ids);
      toast(offline ? OFFLINE() : got ? S(`Found ${N(got, 'title')}`, `وجدنا ${N(got, 'title')}`) : S('No sure match. Open one, choose Edit, then Find details.', 'لا مطابقة مؤكدة. افتح العنوان واختر تعديل ثم ابحث عن التفاصيل.'));
    },
    refresh: () => refresh(true),
    samples: showSamples,
    'clear-samples': () => save([], S('Samples removed', 'أُزيلت الأمثلة'), samples()),
    colours: () => { const yes = document.documentElement.classList.toggle('true-colours'); localStorage.setItem('screen-colours', yes ? 'own' : 'print'); $('colours').setAttribute('aria-pressed', yes); },
    reports: () => Reports.open(), install: () => dispatchEvent(new Event('install')), backup, restore: () => $('file').click(),
  };
  document.addEventListener('click', e => {
    const lang = e.target.closest('[data-ui]:not(html)');
    if (lang) return I18N.set(lang.dataset.ui);
    const el = e.target.closest('[data-act], [data-close]');
    if (!el) return;
    if ('close' in el.dataset) return el.closest('dialog') === $('look') ? fold() : el.closest('dialog').close();
    if (el.closest('#menu')) $('menu').hidePopover();
    const b = el.dataset.id && byId(el.dataset.id);
    if (!el.dataset.id || b) ACT[el.dataset.act](b, el);
  });
  document.addEventListener('change', e => {
    const el = e.target, b = byId(el.dataset?.id);
    if (!b) return;
    if ('move' in el.dataset && el.value) move(b, el.value);
    if ('level' in el.dataset) change(b, { level: el.value });
    if ('at' in el.dataset) reach(b, el.value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('[data-at]')) { e.preventDefault(); e.target.blur(); } });

  $('sort').innerHTML = Object.entries(SORT).map(([k, [en, ar]]) => `<option value="${k}">${tip(en, ar)}</option>`).join('');
  if (SORT[localStorage.getItem('screen-sort')]) $('sort').value = localStorage.getItem('screen-sort');
  $('sort').onchange = e => { localStorage.setItem('screen-sort', e.target.value); drawSaw(); };
  $('genre').onchange = e => { sawGenre = e.target.value; sawAll = false; drawSaw(); };
  $('menu').querySelectorAll('[data-ui]').forEach(x => x.setAttribute('aria-pressed', x.dataset.ui === I18N.mode));
  if (localStorage.getItem('screen-colours') !== 'print') { document.documentElement.classList.add('true-colours'); $('colours').setAttribute('aria-pressed', true); }

  // Cases on the shelf lean toward the pointer.
  $('b-saw').addEventListener('pointermove', e => {
    const b = e.target.closest('.rr-book');
    if (!b || e.pointerType === 'touch') return;
    const r = b.getBoundingClientRect();
    b.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3));
    b.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3));
  });
  new ResizeObserver(() => { if (rowSize && perRow() !== rowSize) drawSaw(); }).observe($('b-saw'));

  // Highlight the section on screen.
  let here = 'next';
  function spy() {
    $('tabs').querySelectorAll('a').forEach(a => a.dataset.k === here ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    const a = $('tabs').querySelector('[aria-current]'), ind = $('tabs').querySelector('.tab-ind');
    if (!a) return;
    ind.style.width = a.offsetWidth + 'px'; ind.style.transform = `translateX(${a.offsetLeft}px)`;
    const t = $('tabs').getBoundingClientRect(), r = a.getBoundingClientRect();
    $('tabs').scrollLeft += r.left + r.width / 2 - (t.left + t.width / 2);
  }
  const seen = new IntersectionObserver(es => { es.forEach(x => { if (x.isIntersecting) here = x.target.id; }); spy(); }, { rootMargin: '-35% 0px -60% 0px' });
  SECTIONS.forEach(([k]) => seen.observe($(k)));
  addEventListener('resize', spy);
  document.fonts?.ready.then(spy);

  // Made-up lists of real films and series. An empty library gets them on its own once; after that they come only when asked for.
  async function showSamples() {
    const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); }, now = Date.now();
    const add = SAMPLES.map((b, i) => Store.clean({ ...b, id: 'sample-' + (b.wd || b.tvmaze), sample: true, started: b.started ? ago(b.started) : '', finished: b.finished ? ago(b.finished) : '', log: (b.log || []).map(([d, n]) => [ago(d), n]), added: now - i }));
    localStorage.setItem('screen-samples', 'shown');
    await Store.put(add);
    await load();
    toast(S('These are samples. Remove them from More.', 'هذه أمثلة. أزلها من المزيد.'));
    localise(add.map(b => b.id));
  }
  // The owner's own titles (js/mytitles.js) go in once per browser, batch by batch, skipping any already here.
  async function mine() {
    const had = +localStorage.getItem('screen-mine') || 0, last = Math.max(0, ...MY_TITLES.map(b => b.batch || 1)), now = Date.now();
    if (had >= last) return;
    const add = MY_TITLES.filter(b => (b.batch || 1) > had && !own().some(x => Match.same(x, b))).map((b, i) => Store.clean({ ...b, added: now - i }));
    if (add.length) { const old = samples().map(b => b.id); await Store.put(add); await Store.remove(old); list = own().concat(add); render(); enrich(add.map(b => b.id)); }
    // A cover found later for one that was added without any.
    await quiet(MY_TITLES.filter(b => b.offlist && b.cover).map(b => [own().find(x => x.offlist && !x.cover && Match.same(x, b))?.id, { cover: b.cover }]).filter(x => x[0]));
    render();
    localStorage.setItem('screen-mine', last);
  }
  window.App = { list: () => list, out, look, toast, status, film, genres, format, days, ymd, ACT, SORT: order };
  Store.onChange(load);
  navigator.storage?.persist?.();
  load().then(mine).then(() => list.length || localStorage.getItem('screen-samples') ? null : showSamples()).then(() => {
    refresh();
    localise(list.map(b => b.id));
    const what = new URLSearchParams(location.search).get('do');
    if (what === 'quick' || what === 'reports') ACT[what](null, document.body); else if (what === 'search') $('q').focus();
  }).catch(e => { console.error(e); toast(S('Your lists couldn’t be loaded. This browser may be blocking storage for this page.', 'تعذّر تحميل قوائمك. ربما يمنع المتصفح التخزين لهذه الصفحة.')); });
})();
