// Movement, as on the books site: the opening logo, cards rising in, and the slide between sections. Looks are in css/midad.css.
(function () {
  const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)'), SMOOTH = 'cubic-bezier(.22,1,.36,1)';
  function play() {
    const s = $('splash'), later = (ms, f) => setTimeout(f, ms);
    const end = () => { s.classList.add('done'); later(250, () => s.classList.add('gone')); };
    if (calm.matches) { s.classList.add('still'); return later(1000, end); }
    // Timers, not frames: a page opened in the background draws none, and would stay covered.
    later(40, () => s.classList.add('playing'));
    later(1250, () => s.classList.replace('playing', 'leaving'));
    later(1660, end);
  }
  // Cards rise in a wave the first time each one comes on screen.
  const met = new Set();
  const eye = new IntersectionObserver(es => es.filter(e => e.isIntersecting).forEach((e, i) => {
    eye.unobserve(e.target);
    const k = e.target.closest('section').id + e.target.dataset.id;
    if (met.has(k)) return;
    met.add(k);
    if (!calm.matches) e.target.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 210, delay: Math.min(i, 20) * 18, easing: SMOOTH, fill: 'backwards' });
  }));
  let opened = false;
  const start = () => { if (!opened) { opened = true; play(); } };
  addEventListener('drawn', () => { eye.disconnect(); document.querySelectorAll('.tk, .mc, .rr-book, .fx-book').forEach(el => eye.observe(el)); start(); });
  setTimeout(start, 4000);               // if the list can't be loaded, the page still has to say so
  $('tabs').addEventListener('click', e => {
    const a = e.target.closest('a'), all = [...$('tabs').querySelectorAll('a')];
    if (!a || calm.matches || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const from = all.findIndex(x => x.hasAttribute('aria-current')), to = all.indexOf(a);
    $(a.dataset.k).scrollIntoView({ behavior: 'instant' });
    if (from !== to) $(a.dataset.k).animate([{ opacity: .32, transform: `translateX(${to > from ? 18 : -18}px)` }, { opacity: 1, transform: 'none' }], { duration: 210, easing: SMOOTH });
  });
})();
