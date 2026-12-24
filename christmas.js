/* Independent, fail-open enhancement. No network or study data access. */
(() => {
  'use strict';
  const flag = 'data-christmas-2026';
  const key = 'med2-christmas-gift-2026-fullscreen-seen';
  const start = Date.UTC(2026, 11, 23, 15);
  const end = Date.UTC(2026, 11, 25, 15);
  let badge, dialog, timer;
  const active = () => Date.now() >= start && Date.now() < end;
  function removeSeason() {
    document.documentElement.removeAttribute(flag);
    badge?.remove();
    if (dialog?.open) dialog.close();
    dialog?.remove();
    clearTimeout(timer);
  }
  function scheduleExpiry() {
    clearTimeout(timer);
    if (!active()) { removeSeason(); return; }
    // Also check when returning from sleep/background.
    timer = setTimeout(removeSeason, Math.max(0, end - Date.now()));
  }
  try {
    if (!active()) return;
    document.documentElement.setAttribute(flag, '');
    const header = document.querySelector('.home-hero,.subject-header,.lecture-header,main > header.panel');
    if (header) {
      badge = document.createElement('span');
      badge.className = 'christmas-label';
      badge.textContent = '✦  MERRY CHRISTMAS';
      badge.setAttribute('aria-label', 'メリークリスマス');
      header.prepend(badge);
    }
    scheduleExpiry();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleExpiry(); });
    window.addEventListener('pageshow', scheduleExpiry);
    // If persistent state is not available, keep the decoration but do not repeatedly interrupt.
    if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch { return; }
    const previous = document.activeElement;
    dialog = document.createElement('dialog');
    dialog.className = 'christmas-dialog';
    dialog.setAttribute('aria-labelledby', 'christmas-heading');
    dialog.setAttribute('aria-describedby', 'christmas-copy');
    dialog.innerHTML = '<button type="button" class="christmas-close" aria-label="閉じる">×</button><p class="christmas-kicker">DEC 24 – 25 / 2026</p><h2 id="christmas-heading">Merry Christmas!</h2><p id="christmas-copy" class="christmas-copy">今日も勉強、おつかれさま。<br>小さなプレゼントを開けてみてね。</p><button type="button" class="christmas-gift" aria-label="プレゼントを開ける" autofocus><span class="christmas-gift-scene" aria-hidden="true"><span class="christmas-gift-star">✦ ✧ ✦</span><span class="christmas-gift-body"></span><span class="christmas-gift-lid"></span></span><span class="christmas-gift-label">タップして開ける</span></button><p class="christmas-copy christmas-reveal" role="status" hidden>きょうの努力が、未来の自分へのプレゼント。<br>あなたのペースで、ひとつずつ。</p><button type="button" class="christmas-start" hidden>勉強をはじめる</button><button type="button" class="christmas-skip">スキップして勉強へ</button>';
    const wrapping = document.createElement('div');
    wrapping.className = 'christmas-wrap';
    wrapping.setAttribute('aria-hidden', 'true');
    const stage = document.createElement('div');
    stage.className = 'christmas-stage';
    stage.append(...Array.from(dialog.childNodes));
    dialog.append(wrapping, stage);
    const gift = dialog.querySelector('.christmas-gift');
    const startButton = dialog.querySelector('.christmas-start');
    function dismiss() { if (dialog.open) dialog.close(); }
    dialog.querySelector('.christmas-close').addEventListener('click', dismiss);
    dialog.querySelector('.christmas-skip').addEventListener('click', dismiss);
    startButton.addEventListener('click', dismiss);
    gift.addEventListener('click', () => {
      if (dialog.hasAttribute('data-opened')) return;
      dialog.setAttribute('data-opened', '');
      gift.querySelector('.christmas-gift-label').textContent = 'Happy holidays!';
      gift.disabled = true;
      dialog.querySelector('#christmas-copy').hidden = true;
      dialog.querySelector('.christmas-reveal').hidden = false;
      startButton.hidden = false;
      startButton.focus({preventScroll: true});
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (previous && previous !== document.body && previous.isConnected) previous.focus({preventScroll: true});
    }, {once:true});
    document.body.append(dialog);
    dialog.showModal();
  } catch {
    // A failure of this optional decoration must never block learning.
    try { removeSeason(); } catch {}
  }
})();
