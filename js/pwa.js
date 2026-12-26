// The installed app: a saved copy of the page for when there is no connection, and the install button.
(function () {
  const { S } = I18N, { toast } = App, btn = document.getElementById('install');
  let offer = null;
  btn.hidden = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; });
  addEventListener('appinstalled', () => { offer = null; btn.hidden = true; });
  addEventListener('install', () => {
    if (offer) { offer.prompt(); offer = null; return; }           // an offer works once
    toast(/iP(hone|ad|od)/.test(navigator.userAgent) ? S('Tap Share, then Add to Home Screen.', 'اضغط مشاركة، ثم إضافة إلى الشاشة الرئيسية.') : S('Open the browser’s menu and choose Install app.', 'افتح قائمة المتصفح واختر تثبيت التطبيق.'));
  });
  // Off on localhost so edits show at once; ?sw turns it on there.
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
