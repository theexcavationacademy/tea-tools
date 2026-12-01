/* T.E.A. Field Tools — install-as-app layer.
   One <script src="tea-pwa.js" defer></script> on any page gives it:
   - manifest + theme-color + iOS home-screen tags
   - service worker registration (offline)
   - an "Add to Home Screen" banner (Android/desktop: one-tap install; iOS: 2-step hint)
*/
(function () {
  var BASE = '/tea-tools/';
  var head = document.head;

  function addTag(tag, attrs) {
    var el = document.createElement(tag);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    head.appendChild(el);
    return el;
  }
  if (!document.querySelector('link[rel="manifest"]')) addTag('link', { rel: 'manifest', href: BASE + 'manifest.webmanifest' });
  if (!document.querySelector('meta[name="theme-color"]')) addTag('meta', { name: 'theme-color', content: '#12161c' });
  addTag('link', { rel: 'apple-touch-icon', href: BASE + 'tea-icon-180.png' });
  addTag('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  addTag('meta', { name: 'mobile-web-app-capable', content: 'yes' });
  addTag('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' });
  addTag('meta', { name: 'apple-mobile-web-app-title', content: 'T.E.A. Tools' });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register(BASE + 'sw.js', { scope: BASE }).catch(function () {});
    });
  }

  // ---- Install banner ----
  var isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone) return;
  var dismissedAt = 0;
  try { dismissedAt = parseInt(localStorage.getItem('tea-install-dismissed') || '0', 10); } catch (e) {}
  if (dismissedAt && Date.now() - dismissedAt < 7 * 864e5) return; // asked within the last week — leave them alone

  var ua = navigator.userAgent || '';
  var isIOS = /iPhone|iPad|iPod/i.test(ua) && !window.MSStream;
  var deferredPrompt = null;

  var css = document.createElement('style');
  css.textContent =
    '#teaInstall{position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;background:#12161c;color:#f3f6f8;border:1px solid #f5c400;' +
    'box-shadow:0 8px 30px rgba(0,0,0,.45);padding:14px 16px;display:none;align-items:center;gap:14px;font-family:Barlow,system-ui,sans-serif;' +
    'border-radius:6px;max-width:560px;margin:0 auto;animation:teaSlide .35s ease-out}' +
    '#teaInstall.show{display:flex}' +
    '@keyframes teaSlide{from{transform:translateY(120%);opacity:0}to{transform:none;opacity:1}}' +
    '#teaInstall img{width:44px;height:44px;border-radius:8px;flex:none}' +
    '#teaInstall .t{flex:1;min-width:0}' +
    '#teaInstall .h{font-family:"Barlow Condensed",Impact,sans-serif;letter-spacing:2px;font-size:18px;color:#f5c400;line-height:1}' +
    '#teaInstall .s{font-size:13px;color:#bbb;margin-top:4px;line-height:1.35}' +
    '#teaInstall .s b{color:#fff}' +
    '#teaInstall button{font-family:"Bebas Neue",Impact,sans-serif;letter-spacing:2px;font-size:16px;border:0;cursor:pointer;padding:10px 14px;border-radius:4px}' +
    '#teaInstall .go{background:#f5c400;color:#1a1400}' +
    '#teaInstall .x{background:none;color:#888;font-size:20px;padding:6px 8px;line-height:1}' +
    '@media(max-width:480px){#teaInstall{padding:12px}#teaInstall img{width:38px;height:38px}}';
  head.appendChild(css);

  var bar = document.createElement('div');
  bar.id = 'teaInstall';
  bar.innerHTML =
    '<img src="' + BASE + 'tea-icon-192.png" alt="">' +
    '<div class="t"><div class="h">INSTALL T.E.A. TOOLS</div><div class="s" id="teaInstallMsg">Put every calculator on your home screen. Opens full-screen, works with no signal.</div></div>' +
    '<button class="go" id="teaInstallGo">INSTALL</button>' +
    '<button class="x" id="teaInstallX" aria-label="Dismiss">&times;</button>';

  function mount() { if (!bar.parentNode) document.body.appendChild(bar); }
  function show() { mount(); bar.classList.add('show'); }
  function dismiss() {
    bar.classList.remove('show');
    try { localStorage.setItem('tea-install-dismissed', String(Date.now())); } catch (e) {}
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    show();
  });
  window.addEventListener('appinstalled', function () { dismiss(); });

  document.addEventListener('DOMContentLoaded', function () {
    mount();
    bar.querySelector('#teaInstallX').addEventListener('click', dismiss);
    bar.querySelector('#teaInstallGo').addEventListener('click', function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function () { deferredPrompt = null; dismiss(); });
      } else {
        // No native prompt available (iOS Safari, or already installed elsewhere): show the manual steps
        var msg = bar.querySelector('#teaInstallMsg');
        msg.innerHTML = isIOS
          ? 'Tap the <b>Share</b> button <span style="font-size:15px">&#x2B06;&#xFE0E;</span> at the bottom of Safari, then <b>Add to Home Screen</b>.'
          : 'Open your browser menu (<b>&#8942;</b>) and tap <b>Add to Home screen</b> or <b>Install app</b>.';
        bar.querySelector('#teaInstallGo').style.display = 'none';
      }
    });
    if (isIOS) {
      // iOS never fires beforeinstallprompt — show the banner after a short delay so it doesn't fight the page load
      setTimeout(show, 2500);
    }
  });
})();
