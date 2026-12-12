/* Analytics consent for biddlesystems.com (added 2026-12-09).
 *
 * The site's one tracker is Google Analytics 4. Its measurement ID comes from analytics.json at
 * build time and lands in <meta name="bs-ga4-id">. Rules this file keeps:
 *
 * - NOTHING from Google loads before the visitor presses "Accept". gtag.js is not in the page
 *   markup at all; this file injects it only after an explicit accept (no Consent Mode
 *   "cookieless pings", no preconnect, no pre-consent request of any kind).
 * - "Decline", the close button, ignoring the banner, or a Global Privacy Control signal all mean
 *   no tracking. Declining after an earlier accept also deletes the _ga cookies.
 * - The choice is kept in localStorage ("bs-consent") so the banner does not come back on every
 *   page. "Cookie settings" in the footer (and the button on the privacy page) reopen it.
 * - No measurement ID configured: no banner, no tracking, the settings buttons stay hidden.
 */
(function () {
  'use strict';
  var KEY = 'bs-consent';
  var meta = document.querySelector('meta[name="bs-ga4-id"]');
  var GA_ID = meta ? (meta.getAttribute('content') || '').trim() : '';
  if (!/^G-[A-Z0-9]{4,15}$/.test(GA_ID)) return;
  // Google tag container (2026-12-11, analytics.json "googleTagId"): loaded after Accept in place of gtag/js.
  var TAG_ID = (meta.getAttribute('data-tag') || '').trim();
  if (!/^(GTM|GT)-[A-Z0-9]{4,15}$/.test(TAG_ID)) TAG_ID = '';

  var loaded = false;
  var banner = null;

  function read() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      return v && (v.analytics === 'granted' || v.analytics === 'denied') ? v.analytics : null;
    } catch (e) { return null; }
  }
  function save(choice) {
    try { localStorage.setItem(KEY, JSON.stringify({ v: 1, analytics: choice, at: new Date().toISOString() })); } catch (e) {}
  }
  function gpc() {
    try { return navigator.globalPrivacyControl === true; } catch (e) { return false; }
  }

  function loadAnalytics() {
    if (loaded) return;
    loaded = true;
    window['ga-disable-' + GA_ID] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    // Analytics storage only: every advertising consent signal stays denied.
    window.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    window.gtag('js', new Date());
    // Measurement only: no Google signals (cross-device / demographics), no ad personalization.
    var opts = { allow_google_signals: false, allow_ad_personalization_signals: false };
    var s = document.createElement('script');
    s.async = true;
    if (TAG_ID) {
      // The Google tag container fires its own page_view to its GA4 destination, so set (not config).
      window.gtag('set', opts);
      s.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(TAG_ID);
    } else {
      window.gtag('config', GA_ID, opts);
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
    }
    document.head.appendChild(s);
  }

  function stopAnalytics() {
    // Google's documented opt-out flag: gtag sends nothing further while it is true.
    window['ga-disable-' + GA_ID] = true;
    if (loaded && window.gtag) window.gtag('consent', 'update', { analytics_storage: 'denied' });
    var names = document.cookie.split(';').map(function (c) { return c.split('=')[0].trim(); })
      .filter(function (n) { return n === '_ga' || n.indexOf('_ga_') === 0 || n === '_gid' || n === '_gat'; });
    var host = location.hostname.split('.');
    var domains = [''];
    for (var i = 0; i < host.length - 1; i++) domains.push('; domain=.' + host.slice(i).join('.'));
    names.forEach(function (n) {
      domains.forEach(function (d) { document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d; });
    });
  }

  function choose(choice) {
    save(choice);
    hide();
    if (choice === 'granted') loadAnalytics();
    else stopAnalytics();
    sync();
  }

  function hide() {
    if (banner) banner.hidden = true;
  }

  // Focus moves into the banner only when the visitor opened it (Cookie settings), never on page load.
  function show(e) {
    if (!banner) build();
    banner.hidden = false;
    var cur = read();
    banner.querySelector('.cb-state').textContent = cur === 'granted' ? 'Current choice: analytics on.'
      : cur === 'denied' ? 'Current choice: analytics off.' : '';
    if (e && e.type === 'click') setTimeout(function () { banner.querySelector('.cb-btn').focus({ preventScroll: true }); }, 30);
  }

  function build() {
    var root = meta.getAttribute('data-root');
    if (root == null) root = '/';
    banner = document.createElement('div');
    banner.className = 'consent-banner';
    banner.id = 'consent-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-modal', 'false');
    banner.setAttribute('aria-labelledby', 'cb-title');
    banner.setAttribute('aria-describedby', 'cb-text');
    banner.hidden = true;
    banner.innerHTML =
      '<button type="button" class="cb-x" data-c="denied" aria-label="Close and decline analytics">&times;</button>' +
      '<p class="cb-title" id="cb-title">Can we count your visit?</p>' +
      '<p class="cb-text" id="cb-text">With your OK we use Google Analytics to see which pages get read, so we can improve the site. ' +
      'It sets cookies and sends your device and visit details to Google. Nothing loads unless you accept, and you can change your mind any time from "Cookie settings" at the bottom of every page. ' +
      '<a href="' + root + 'privacy/#analytics">Privacy Policy</a> <span class="cb-state"></span></p>' +
      '<div class="cb-actions">' +
      '<button type="button" class="btn btn-sm cb-btn" data-c="denied">Decline</button>' +
      '<button type="button" class="btn btn-sm cb-btn" data-c="granted">Accept</button>' +
      '</div>';
    banner.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-c]') : null;
      if (b) choose(b.getAttribute('data-c'));
    });
    banner.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') choose('denied');
    });
    document.body.appendChild(banner);
  }

  // Footer "Cookie settings" and the privacy page's button: shown only when analytics is configured.
  function sync() {
    var cur = read();
    var label = cur === 'granted' ? 'Analytics is on. ' : cur === 'denied' ? 'Analytics is off. ' : 'You have not chosen yet. ';
    var els = document.querySelectorAll('[data-consent-open]');
    for (var i = 0; i < els.length; i++) {
      els[i].hidden = false;
      if (!els[i].__bsBound) {
        els[i].__bsBound = true;
        els[i].addEventListener('click', show);
      }
    }
    var st = document.querySelectorAll('[data-consent-status]');
    for (var j = 0; j < st.length; j++) st[j].textContent = label;
  }

  function start() {
    var cur = read();
    if (cur === 'granted') loadAnalytics();
    else if (cur === null && !gpc()) show();
    // denied, or no choice with GPC on: no banner, no tracking.
    sync();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
