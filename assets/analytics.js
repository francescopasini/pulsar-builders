/* Pulsar Builders — analytics.
   Umami: cookieless, no personal data, runs on every visit (pages, clicks, demo form steps, ad visits).
   Google Analytics + Google Ads: loaded only after the visitor accepts cookies.
   Fill in the ids below; leave an id empty to switch that service off. */
const UMAMI_ID = '31abf4a1-7311-4178-b711-aaff04b82c7a'; // Umami Cloud website "Pulsar Builders"
const UMAMI_DOMAINS = 'francescopasini.github.io'; // only count the live site, never local testing
const GA_ID = 'G-8VYWXSSC6Z'; // Google Analytics 4 measurement id (property "Pulsar Builders")
const ADS_ID = 'AW-624411899'; // Google Ads tag id (account 182-190-1049)
const ADS_LEAD_LABEL = 'gFiqCI2ls8cdEPuJ36kC'; // conversion "Pulsar Builders - demo request"
const ADS_STEP1_LABEL = 'Nw1LCLO9utEdEPuJ36kC'; // conversion "Pulsar Builders - demo step 1 (email)"

(() => {
  /* ---- Umami (no cookies, no consent needed) ---- */
  const uq = [];
  const um = (name, data) => {
    if (!UMAMI_ID) return;
    if (window.umami && umami.track) { try { umami.track(name, data); } catch (err) {} } else uq.push([name, data]);
  };
  if (UMAMI_ID) {
    const u = document.createElement('script');
    u.defer = true; u.src = 'https://cloud.umami.is/script.js';
    u.dataset.websiteId = UMAMI_ID;
    if (UMAMI_DOMAINS) u.dataset.domains = UMAMI_DOMAINS;
    u.onload = () => { while (uq.length) um(...uq.shift()); };
    document.head.append(u);
  }
  const path = u => u.pathname.replace(/^\/pulsar-builders/, '').replace(/index\.html$/, '') || '/';
  const page = path(location);
  // a visit that came from a Google ad
  const q = new URLSearchParams(location.search);
  if (q.has('gclid') || q.has('gbraid') || q.has('wbraid') || (q.get('utm_medium') || '').toLowerCase() === 'cpc') um('ad_visit', { page });
  // every click on a link or button, named by its text
  document.addEventListener('click', e => {
    const el = e.target.closest('a,button,summary,[role=button]');
    if (!el || el.closest('#consent')) return;
    const label = (el.dataset.track || el.getAttribute('aria-label') || el.textContent || el.title || '').replace(/[→←↗]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40) || '(no label)';
    const where = el.closest('nav') ? 'menu' : el.closest('header,.brand,.top-r') ? 'header' : el.closest('footer') ? 'footer' : el.closest('dialog') ? 'demo form' : 'page';
    const data = { page, where };
    const href = el.getAttribute('href');
    if (href && !href.startsWith('#')) { const t = new URL(href, location.href); data.to = t.origin === location.origin ? path(t) : t.hostname; }
    um(('click: ' + label).slice(0, 50), data);
  }, true);
  // how far down the page people read
  const marks = [50, 90]; let hit = 0;
  addEventListener('scroll', () => {
    const h = document.documentElement.scrollHeight - innerHeight; if (h < 200) return;
    const pct = scrollY / h * 100;
    while (hit < marks.length && pct >= marks[hit]) um('scroll ' + marks[hit++] + '%', { page });
  }, { passive: true });

  const KEY = 'pb-consent';  // 'granted' | 'denied'
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  // Consent Mode v2: nothing is stored until the visitor says yes
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });

  let loaded = false, step1 = false;
  function load() {
    if (loaded || (!GA_ID && !ADS_ID)) return;
    loaded = true;
    const s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + (GA_ID || ADS_ID);
    document.head.append(s);
    gtag('js', new Date());
    if (GA_ID) gtag('config', GA_ID);
    if (ADS_ID) gtag('config', ADS_ID);
  }
  function grant(yes) {
    const v = yes ? 'granted' : 'denied';
    gtag('consent', 'update', { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
    if (yes) load();
  }

  // events the rest of the site can send: track('demo_open'), track('generate_lead', {...})
  window.pbTrack = (name, params = {}) => {
    um(name, Object.assign({ page }, params));
    if (!loaded) return;
    gtag('event', name, params);
    if (name === 'generate_lead' && ADS_ID && ADS_LEAD_LABEL) gtag('event', 'conversion', { send_to: ADS_ID + '/' + ADS_LEAD_LABEL });
    // first step of the demo form done (email given): counted once per page view
    if (name === 'demo_step' && /^Step 1 /.test(params.stage || '') && !step1 && ADS_ID && ADS_STEP1_LABEL) { step1 = true; gtag('event', 'conversion', { send_to: ADS_ID + '/' + ADS_STEP1_LABEL }); }
  };

  function banner() {
    if (!GA_ID && !ADS_ID) return;
    let el = document.getElementById('consent');
    if (el) { el.hidden = false; return; }
    el = document.createElement('div');
    el.id = 'consent'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Cookies');
    const it = document.documentElement.lang === 'it';
    el.innerHTML = (it
      ? '<p>Usiamo i cookie per contare le visite e misurare le nostre pubblicità. Non salviamo nulla finché non accetti. <a href="privacy.html">Privacy</a></p>'
      : '<p>We use cookies to count visits and to measure our ads. Nothing is stored unless you accept. <a href="privacy.html">Privacy</a></p>') +
      '<div><button type="button" class="btn small" data-c="no">' + (it ? 'Rifiuta' : 'Decline') + '</button><button type="button" class="btn small primary" data-c="yes">' + (it ? 'Accetta' : 'Accept') + '</button></div>';
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      const yes = b.dataset.c === 'yes';
      try { localStorage.setItem(KEY, yes ? 'granted' : 'denied'); } catch (err) {}
      grant(yes); el.hidden = true;
    });
    document.body.append(el);
  }

  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (err) {}
  if (saved === 'granted') grant(true);
  const ready = () => {
    if (!saved) banner();
    document.addEventListener('click', e => { if (e.target.closest('[data-cookies]')) { e.preventDefault(); banner(); } });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
