/* App installation only. Does not read or change learning progress. */
(() => {
  'use strict';
  const script = document.currentScript;
  const root = new URL('./', script?.src || location.href);
  const display = matchMedia('(display-mode: standalone)');
  const standalone = () => display.matches || navigator.standalone === true;
  let deferred = null;
  const buttons = () => Array.from(document.querySelectorAll('[data-pwa-native]'));
  function update() {
    const installed = standalone();
    document.documentElement.toggleAttribute('data-pwa-standalone', installed);
    for (const b of buttons()) b.hidden = !deferred || installed;
    for (const e of document.querySelectorAll('[data-pwa-status]')) {
      e.hidden = !installed;
      if (installed) e.textContent = 'アプリ表示で開いています';
    }
  }
  window.addEventListener('beforeinstallprompt', e => {
    // Leave the browser's own installation UI alone on pages without a custom button.
    if (!buttons().length || standalone()) return;
    e.preventDefault();
    deferred = e;
    update();
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest?.('[data-pwa-native]');
    if (!b || !deferred) return;
    const promptEvent = deferred;
    deferred = null;
    update();
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
    } catch { /* Manual browser route remains available. */ }
    update();
  });
  window.addEventListener('appinstalled', () => { deferred = null; update(); });
  display.addEventListener?.('change', update);
  window.addEventListener('pageshow', update);
  update();
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register(new URL('sw.js', root), {scope: root.pathname, updateViaCache: 'none'}).catch(() => {});
  }
})();
