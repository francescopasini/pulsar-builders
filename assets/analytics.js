/* Pulsar Builders — Google Analytics + Google Ads, loaded only after the visitor accepts cookies.
   Fill in the ids below; leave an id empty to switch that service off. */
const GA_ID = 'G-8VYWXSSC6Z'; // Google Analytics 4 measurement id (property "Pulsar Builders")
const ADS_ID = '';           // Google Ads tag id, e.g. 'AW-1234567890'
const ADS_LEAD_LABEL = '';   // Google Ads conversion label for a sent demo request, e.g. 'AbC-D_efG-h12_34-567'

(() => {
  const KEY = 'pb-consent';  // 'granted' | 'denied'
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  // Consent Mode v2: nothing is stored until the visitor says yes
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });

  let loaded = false;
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
    if (!loaded) return;
    gtag('event', name, params);
    if (name === 'generate_lead' && ADS_ID && ADS_LEAD_LABEL) gtag('event', 'conversion', { send_to: ADS_ID + '/' + ADS_LEAD_LABEL });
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
