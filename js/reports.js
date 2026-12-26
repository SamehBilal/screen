// Reports: how much was watched, and what it is made of. Everything is counted on the spot; every bar opens the titles behind it.
(function () {
  const $ = id => document.getElementById(id), esc = Cover.esc, { L, S, N, num } = I18N, { list, look, film, genres, format, days, ymd, status } = App;
  const is = s => b => b.status === s, eps = Store.seen, minutes = b => eps(b) * (b.duration || (film(b) ? 110 : 45));
  const sum = (l, f) => l.reduce((s, b) => s + f(b), 0);
  let picks = [];
  const names = b => b.by.split(/[,،]/).map(s => s.trim()).filter(Boolean);
  const pick = (title, all) => picks.push({ title, ids: all.map(b => b.id) }) - 1;
  // Titles by one value or several, the biggest group first.
  function group(all, of) {
    const m = new Map();
    for (const b of all) for (const k of [of(b)].flat().filter(Boolean)) m.has(k) ? m.get(k).push(b) : m.set(k, [b]);
    return [...m].map(([label, some]) => ({ label: String(label), list: some })).sort((a, b) => b.list.length - a.list.length);
  }
  const card = (en, ar, body, note = '', wide = false) => `<section class="rp-card ${wide ? 'wide' : ''}"><h3>${I18N.mode === 'mixed' ? `${en} <span lang="ar" class="ar">${ar}</span>` : S(en, ar)}</h3>${note && `<p class="rp-note">${note}</p>`}${body}</section>`;
  const tile = (n, en, ar, small = '') => `<div class="rp-tile"><b>${n}</b><span>${L(en, ar)}</span>${small && `<small>${small}</small>`}</div>`;
  function bars(en, ar, rows, { note, show = r => num(r.n), of = r => r.list.length, say = r => N(r.n, 'title') } = {}) {
    rows = rows.map(r => ({ ...r, n: of(r) })).filter(r => r.n > 0);
    if (!rows.length) return '';
    const max = Math.max(...rows.map(r => r.n));
    return card(en, ar, `<div class="rp-bars">${rows.map(r => `<button type="button" class="rp-row" ${r.id ? `data-one="${r.id}"` : `data-pick="${pick(r.label, r.list)}"`} aria-label="${esc(`${r.label}: ${say(r)}`)}"><span class="rp-l"><bdi>${esc(r.label)}</bdi></span><b>${show(r)}</b><span class="rp-t"><i class="rk1" style="width:${(r.n / max * 100).toFixed(1)}%"></i></span></button>`).join('')}</div>`, note);
  }
  function cols(en, ar, rows, note, wide) {
    const n = r => r.n ?? r.list.length, max = Math.max(...rows.map(n));
    return max > 0 ? card(en, ar, `<div class="rp-cols ${rows.length > 12 ? 'many' : ''}">${rows.map(r => `<button type="button" ${n(r) ? '' : 'disabled'} data-pick="${pick(r.label, r.list)}" title="${esc(`${r.label}: ${num(n(r))}`)}" aria-label="${esc(`${r.label}: ${num(n(r))}`)}"><span class="rp-c"><b>${n(r) || ''}</b><i style="height:${(n(r) / max * 145).toFixed(1)}px"></i></span><small>${esc(r.short)}</small></button>`).join('')}</div>`, note, wide) : '';
  }

  function draw() {
    const all = list(), done = all.filter(is('done')), begun = all.filter(b => eps(b) && b.status !== ''), rated = all.filter(b => b.score);
    picks = [];
    if (!all.length) { $('rpBody').innerHTML = `<p class="rp-none">${S('Add some films or series and the reports will fill up.', 'أضف أفلامًا أو مسلسلات وستمتلئ التقارير.')}</p>`; return; }
    const hours = sum(begun, minutes) / 60, locale = I18N.mode === 'ar' ? 'ar-EG-u-nu-latn' : 'en';
    const daily = new Map(), who = new Map();
    all.forEach(b => Store.daily(b).forEach(([d, n]) => { daily.set(d, (daily.get(d) || 0) + n); who.set(d, new Set([...(who.get(d) || []), b])); }));
    const month = Array.from({ length: 30 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 29 + i); const k = ymd(d); return { label: d.toLocaleDateString(locale, { day: 'numeric', month: 'long' }), short: String(d.getDate()), n: daily.get(k) || 0, list: [...(who.get(k) || [])] }; });
    const year = Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 11 + i); const k = ymd(d).slice(0, 7); return { label: d.toLocaleDateString(locale, { month: 'long', year: 'numeric' }), short: d.toLocaleDateString(locale, { month: I18N.mode === 'ar' ? 'numeric' : 'short' }), list: done.filter(b => b.finished.startsWith(k)) }; });
    const states = [['done', 'Saw it', 'شاهدته', 'rk1'], ['watching', 'Watching', 'أشاهده', 'rk2'], ['want', 'Want to watch', 'أريد مشاهدته', 'rk3'], ['paused', 'On hold', 'متوقف', 'rk4'], ['dropped', 'Dropped', 'تركته', 'rk4']].map(([k, en, ar, cls]) => ({ en, ar, cls, list: all.filter(is(k)) })).filter(r => r.list.length);
    const decades = group(begun, b => b.year && Math.floor(b.year / 10) * 10).sort((a, b) => a.label - b.label).map(r => ({ ...r, label: S(`${r.label}s`, `عقد ${r.label}`), short: r.label }));
    const best = group(rated.filter(film), names).filter(r => r.list.length > 1).map(r => ({ ...r, avg: sum(r.list, b => b.score) / r.list.length })).sort((a, b) => b.avg - a.avg).slice(0, 8);
    const one = f => [...begun].sort((a, b) => f(b) - f(a)).slice(0, 8).map(b => ({ label: b.title, id: b.id, list: [b] }));
    const timed = done.filter(b => !film(b) && b.started && b.finished >= b.started);
    $('rpBody').innerHTML = `<div class="rp-top"><div class="rp-hero"><b>${num(hours)}</b><p>${L('hours watched', 'ساعة مشاهدة')}</p><small>${S(`${N(done.length, 'title')} finished, of ${num(all.length)} on my lists`, `أنهيت ${N(done.length, 'title')} من ${num(all.length)} في قوائمي`)}</small></div>
      <div class="rp-tiles">${tile(num(sum(begun.filter(b => !film(b)), eps)), 'episodes watched', 'حلقة شاهدتها', S(`${(hours / 24).toFixed(1)} days in all, without stopping`, `${(hours / 24).toFixed(1)} يومًا بلا توقف مع الأفلام`))}
        ${tile(num(done.filter(film).length), 'films', 'أفلام')}${tile(num(done.filter(b => !film(b)).length), 'series finished', 'مسلسلات أنهيتها')}
        ${tile(rated.length ? (sum(rated, b => b.score) / rated.length).toFixed(1) : '–', 'my average score', 'متوسط تقييمي', rated.length ? S(`over ${N(rated.length, 'title')}`, `من ${N(rated.length, 'title')}`) : '')}
        ${tile(num(sum(all, b => Math.max(0, b.times - 1))), 'watched again', 'أعدت مشاهدتها')}
        ${timed.length ? tile(num(sum(timed, b => days(b.started, b.finished)) / timed.length), 'days to finish a series, on average', 'متوسط الأيام للمسلسل') : tile(num(all.filter(b => b.fav).length), 'favourites', 'المفضلة')}</div></div>
      ${card('My lists', 'قوائمي', `<div class="rp-whole">${states.map(r => `<button type="button" class="${r.cls}" style="flex-grow:${r.list.length}" data-pick="${pick(S(r.en, r.ar), r.list)}" aria-label="${esc(`${S(r.en, r.ar)}: ${r.list.length}`)}"></button>`).join('')}</div><p class="rp-key">${states.map(r => `<span><i class="${r.cls}"></i><span>${L(r.en, r.ar)}</span> <b>${r.list.length}</b></span>`).join('')}</p>`)}
      ${cols('Watched each day', 'مشاهداتي كل يوم', month, S('The last 30 days, from the episodes and films marked as you watch.', 'آخر 30 يومًا، من الحلقات والأفلام التي تسجلها.'), true)}
      <div class="rp-grid">${cols('Finished each month', 'ما أنهيته كل شهر', year)}
        ${bars('Genres', 'الأنواع', group(begun, genres).slice(0, 12))}
        ${cols('My scores', 'تقييماتي', Array.from({ length: 10 }, (_, i) => ({ label: S(`Score ${i + 1}`, `تقييم ${i + 1}`), short: String(i + 1), list: rated.filter(b => b.score === i + 1) })))}
        ${bars('Directors', 'المخرجون', group(begun.filter(film), names).slice(0, 10))}
        ${bars('Networks', 'الشبكات', group(begun.filter(b => !film(b)), names).slice(0, 10))}
        ${bars('Directors I rate highest', 'أعلى المخرجين في تقييمي', best, { of: r => r.avg, show: r => r.avg.toFixed(1), say: r => r.avg.toFixed(1), note: S('With two or more films rated.', 'ممن قيّمت له فيلمين أو أكثر.') })}
        ${bars('Most time spent on', 'أكثر ما أخذ من وقتي', one(minutes), { of: r => minutes(r.list[0]) / 60, say: r => N(Math.round(r.n), 'hour'), show: r => r.n < 1 ? '<1' : num(r.n), note: S('In hours, with the times watched again.', 'بالساعات، مع مرات الإعادة.') })}
        ${bars('Kinds', 'الأشكال', group(begun, format))}
        ${cols('Years they came out', 'سنوات العرض', decades)}</div>
      <p class="rp-note rp-end">${S('A series with no known length is counted as 45 minutes an episode, and a film as 110 minutes.', 'المسلسل مجهول المدة يُحسب بـ45 دقيقة للحلقة، والفيلم بـ110 دقائق.')}</p>`;
  }
  $('rpBody').onclick = e => {
    const one = e.target.closest('[data-one]'), p = picks[e.target.closest('[data-pick]')?.dataset.pick];
    if (one) return look(one.dataset.one);
    if (!p) return;
    $('rpl-h').innerHTML = `<bdi>${esc(p.title)}</bdi><small>${N(p.ids.length, 'title')}</small>`;
    $('rpRows').innerHTML = p.ids.map(id => list().find(b => b.id === id)).filter(Boolean).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).map(b => `<li><button type="button" data-act="look" data-id="${b.id}"><div class="mini">${Cover.html(b)}</div><span><b dir="auto">${esc(b.title)}</b><small>${esc([b.by, b.year].filter(Boolean).join(' · '))}</small></span><em>${esc(b.score ? `${b.score}/10` : status(b))}</em></button></li>`).join('');
    $('rpList').showModal();
  };
  addEventListener('drawn', () => { if ($('reports').open) draw(); });
  window.Reports = { open() { draw(); $('reports').showModal(); } };
})();
