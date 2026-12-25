{
  // Google Analytics loads only after the visitor says yes. Until then track() does nothing.
  const ID = 'GA_ID';
  const ask = document.getElementById('ask');
  const local = !/(^|\.)kucukkanat\.com$/.test(location.hostname);
  const read = () => { try { return localStorage.getItem('analytics'); } catch { return null; } };
  const save = (answer) => { try { localStorage.setItem('analytics', answer); } catch {} };
  let on = false;

  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  window.track = (name, params) => { if (on) gtag('event', name, params); };

  const start = () => {
    if (on) return;
    on = true;
    window[`ga-disable-${ID}`] = false;
    gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    gtag('js', new Date());
    gtag('config', ID, {
      allow_google_signals: false, allow_ad_personalization_signals: false,
      content_group: document.querySelector('[data-article]') ? 'Article' : location.pathname === '/' ? 'Home' : 'Other',
      ...(local ? { debug_mode: true } : {}),
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
    document.head.append(script);
  };
  const stop = () => {
    on = false;
    window[`ga-disable-${ID}`] = true;
    for (const cookie of document.cookie.split('; ')) {
      const name = cookie.split('=')[0];
      if (name.startsWith('_ga')) for (const domain of ['', `; domain=.${location.hostname}`]) document.cookie = `${name}=; max-age=0; path=/${domain}`;
    }
  };

  const answer = read();
  if (answer === 'yes') start();
  // Browsers that send Global Privacy Control have already answered no.
  else if (answer === null && !navigator.globalPrivacyControl) ask.hidden = false;
  ask.addEventListener('click', (e) => {
    const picked = e.target.dataset.answer;
    if (!picked) return;
    save(picked);
    ask.hidden = true;
    if (picked === 'yes') start(); else stop();
  });
  document.getElementById('ask-again')?.addEventListener('click', () => { ask.hidden = false; ask.querySelector('button').focus(); });

  // Which project, article, job link or profile was opened, and from where.
  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href]');
    if (!link) return;
    const area = link.closest('[data-kind]')?.dataset.kind ?? (link.closest('.more') ? 'Read next' : link.closest('footer') ? 'Footer' : link.closest('article') ? 'Article text' : 'Other');
    track('open_link', { link_text: link.textContent.trim().slice(0, 100), link_url: link.href, area });
  });

  // How far an article was read, and after how many seconds.
  const article = document.querySelector('[data-article]');
  if (article) {
    const text = article.querySelector('article'), left = [25, 50, 75, 100], began = Date.now();
    const check = () => {
      if (!on) return;
      const box = text.getBoundingClientRect();
      const seen = ((innerHeight - box.top) / box.height) * 100;
      while (left.length && seen >= left[0]) track('read_progress', { article: article.dataset.article, percent: left.shift(), seconds: Math.round((Date.now() - began) / 1000) });
    };
    addEventListener('scroll', check, { passive: true });
  }
}
