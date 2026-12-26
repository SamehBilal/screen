// The site's own words, in English, Arabic or both. Every piece of text is written with its two forms side by side:
// L() for labels (both shows "Watching / أشاهده"), S() for sentences (both shows the English), N() for counted things.
// In index.html: data-l="en|ar" for labels, data-s for sentences, data-ph and data-al for placeholders and spoken names.
(function () {
  let mode = 'mixed';
  try { mode = localStorage.getItem('screen-lang') || 'mixed'; } catch { /* lasts until the page closes */ }
  if (!['ar', 'en', 'mixed'].includes(mode)) mode = 'mixed';
  const root = document.documentElement;
  root.dataset.ui = mode;
  if (mode === 'ar') { root.lang = 'ar'; root.dir = 'rtl'; }

  const S = (en, ar) => mode === 'ar' ? ar : en;
  const tip = (en, ar) => mode === 'mixed' ? `${en} / ${ar}` : S(en, ar);
  const L = (en, ar) => mode === 'en' ? en : mode === 'ar' ? `<span lang="ar" class="ar">${ar}</span>` : `${en} / <span lang="ar" class="ar">${ar}</span>`;
  // Counting: one, two, 3 to 10, 11 and more.
  const WORDS = {
    title: ['title', 'titles', 'عنوان واحد', 'عنوانان', 'عناوين', 'عنوانًا'],
    film: ['film', 'films', 'فيلم واحد', 'فيلمان', 'أفلام', 'فيلمًا'],
    show: ['series', 'series', 'مسلسل واحد', 'مسلسلان', 'مسلسلات', 'مسلسلًا'],
    season: ['season', 'seasons', 'موسم واحد', 'موسمان', 'مواسم', 'موسمًا'],
    ep: ['episode', 'episodes', 'حلقة واحدة', 'حلقتان', 'حلقات', 'حلقة'],
    hour: ['hour', 'hours', 'ساعة واحدة', 'ساعتان', 'ساعات', 'ساعة'],
    day: ['day', 'days', 'يوم واحد', 'يومان', 'أيام', 'يومًا'],
    minute: ['minute', 'minutes', 'دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة'],
    time: ['time', 'times', 'مرة واحدة', 'مرتان', 'مرات', 'مرة'],
  };
  const num = n => Math.round(n).toLocaleString('en');
  function N(n, word) {
    const [one, many, a1, a2, few, lots] = WORDS[word], r = n % 100;
    if (mode !== 'ar') return `${num(n)} ${n === 1 ? one : many}`;
    return n === 1 ? a1 : n === 2 ? a2 : `${num(n)} ${r >= 3 && r <= 10 ? few : lots}`;
  }
  const cut = s => { const i = s.indexOf('|'); return [s.slice(0, i), s.slice(i + 1)]; };
  function apply(el) {
    el.querySelectorAll('[data-l]').forEach(x => { x.innerHTML = L(...cut(x.dataset.l)); });
    el.querySelectorAll('[data-s]').forEach(x => { x.textContent = S(...cut(x.dataset.s)); });
    el.querySelectorAll('[data-ph]').forEach(x => { x.placeholder = tip(...cut(x.dataset.ph)); });
    el.querySelectorAll('[data-al]').forEach(x => { x.setAttribute('aria-label', S(...cut(x.dataset.al))); });
  }
  window.I18N = { mode, S, L, N, tip, num, apply, set(m) { try { localStorage.setItem('screen-lang', m); } catch { /* stays as it is */ } location.reload(); } };
})();
