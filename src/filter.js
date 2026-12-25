{
  // The wheel is endless: stop 0 is All, 1 is this year, then back in time and round to All again.
  // `pos` is where it is turned to, in stops, and may be fractional or out of range while it spins.
  const el = (id) => document.getElementById(id);
  const filter = el('filter'), drum = el('drum'), input = el('year'), lists = el('lists');
  const buttons = [...filter.querySelectorAll('[data-pick]')];
  const NOW = new Date().getFullYear();
  const COUNT = NOW - Number(filter.dataset.first) + 2;
  const STEP = (17 * Math.PI) / 180;
  const REACH = 1.45 / STEP;
  const RIDGES = 5;
  let pos = 0, index = 0, kind = 'Me', frame = 0, drag = null;
  let words = [], bodies = {}, loading = null;

  const wrap = (n) => ((n % COUNT) + COUNT) % COUNT;
  const yearAt = (i) => (i === 0 ? null : NOW + 1 - i);
  const pool = (tag, size) => Array.from({ length: size }, () => drum.appendChild(document.createElement(tag)));
  const marks = pool('b', Math.ceil(REACH * 2) + 1);
  const ridges = pool('i', Math.ceil(REACH * 2 * RIDGES) + 1);
  input.max = COUNT - 1;

  const draw = () => {
    const place = (nodes, per, paint) => {
      let k = Math.ceil((pos - REACH) * per);
      for (const node of nodes) {
        const angle = (k / per - pos) * STEP, cos = Math.cos(angle);
        node.hidden = k / per > pos + REACH;
        if (!node.hidden) { node.style.left = `${50 + 50 * Math.sin(angle)}%`; paint(node, k, cos); }
        k++;
      }
    };
    place(marks, 1, (node, k, cos) => {
      node.textContent = yearAt(wrap(k)) ?? 'All';
      node.style.transform = `scaleX(${cos.toFixed(3)})`;
      node.style.opacity = Math.abs(k - pos) < 0.5 ? 1 : 0.25 + 0.5 * cos;
    });
    place(ridges, RIDGES, (node, k, cos) => {
      node.className = k % RIDGES === 0 ? 'long' : '';
      node.style.opacity = 0.15 + 0.6 * cos;
    });
  };

  // Search ignores case and accents, one character for one, so positions in the folded text match the original.
  const fold = (text) => Array.from(text, (c) => (c === 'ı' ? 'i' : c.normalize('NFD')[0].toLowerCase())[0]).join('');
  const rows = [...lists.querySelectorAll('li')].map((item) => ({ item, what: item.lastElementChild, text: fold(item.textContent) }));

  /** Shows where an article mentions the words, when its title and description don't. */
  const excerpt = (row) => {
    row.item.querySelector('.hit')?.remove();
    const body = bodies[row.item.dataset.id];
    const word = words.find((w) => !row.text.includes(w));
    if (!body || !word) return;
    const at = body.folded.indexOf(word);
    const start = at < 40 ? 0 : body.chars.indexOf(' ', at - 40) + 1;
    const from = Math.min(start, at), to = at + word.length;
    const hit = document.createElement('span'), mark = document.createElement('mark');
    hit.className = 'hit';
    mark.textContent = body.chars.slice(at, to).join('');
    hit.append(`${from ? '…' : ''}${body.chars.slice(from, at).join('')}`, mark, `${body.chars.slice(to, to + 50).join('').replace(/\s\S*$/, '')}…`);
    row.what.append(hit);
  };
  const matches = (row) => {
    const body = bodies[row.item.dataset.id]?.folded ?? '';
    return words.every((w) => row.text.includes(w) || body.includes(w));
  };

  const apply = (changed) => {
    const year = yearAt(index);
    let total = 0;
    for (const section of lists.querySelectorAll('section')) {
      let shown = 0;
      for (const row of rows.filter((r) => section.contains(r.item))) {
        const { item } = row, { from, to } = item.dataset;
        const fits = year === null || (from !== undefined && year >= Number(from) && year <= Number(to ?? Infinity));
        const found = fits && matches(row);
        item.hidden = !found;
        if (found) { shown++; excerpt(row); }
      }
      section.hidden = section.dataset.kind === 'Me' ? kind !== 'Me' : shown === 0 || (kind !== null && section.dataset.kind !== kind);
      if (!section.hidden) total += shown;
    }
    const nothing = { Work: 'No jobs in', Write: 'No writing from', Build: 'Nothing built in' }[kind] ?? 'Nothing from';
    el('empty').hidden = total > 0 || kind === 'Me';
    el('empty').textContent = words.length ? `Nothing found for “${el('q').value.trim()}”${year === null ? '' : ` in ${year}`}.` : `${nothing} ${year}.`;
    el('reset').hidden = year === null && kind === null && words.length === 0;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.pick === kind));
    buttons[0].parentElement.classList.toggle('picked', kind !== null && kind !== 'Me');
    input.value = index;
    input.setAttribute('aria-valuetext', year === null ? 'All years' : String(year));
    lists.classList.add('ready');
    if (!changed) return;
    // The address remembers the view, so Back returns to it and it can be shared: #write, #work-2018, #all.
    const view = kind === 'Me' ? '' : `#${(kind ?? 'all').toLowerCase()}${year === null ? '' : `-${year}`}`;
    if (view !== location.hash) history.replaceState(null, '', view || location.pathname);
    el('status').textContent = kind === 'Me' ? 'About me' : total === 1 ? '1 result' : `${total} results`;
    // Halfway down a long list, bring the start of the new results into view.
    const top = lists.offsetTop - filter.offsetHeight;
    if (scrollY > top) scrollTo(0, top);
  };

  const spinTo = (target) => {
    cancelAnimationFrame(frame);
    const from = pos, start = performance.now(), time = Math.min(700, 220 + 70 * Math.abs(target - from));
    const land = () => {
      const changed = wrap(target) !== index;
      pos = index = wrap(target);
      // Me has no years, so turning the wheel moves on to the lists.
      if (index !== 0 && kind === 'Me') kind = null;
      draw();
      if (changed) { apply(true); track('filter_year', { filter: String(yearAt(index) ?? 'All') }); }
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return land();
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / time));
      if (t === 1) return land();
      pos = from + (target - from) * (1 - (1 - t) ** 3);
      draw();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };

  const radius = () => drum.clientWidth / 2;
  drum.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    cancelAnimationFrame(frame);
    drum.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, from: pos, moved: false, trail: [[e.timeStamp, e.clientX]] };
  });
  drum.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.x) > 5) drag.moved = true;
    if (!drag.moved) return;
    drag.trail = drag.trail.filter(([time]) => e.timeStamp - time < 90).concat([[e.timeStamp, e.clientX]]);
    pos = drag.from - (e.clientX - drag.x) / (radius() * STEP);
    draw();
  });
  const release = (e) => {
    if (!drag) return;
    const { moved, trail } = drag;
    drag = null;
    if (!moved && e.type === 'pointerup') {
      const box = drum.getBoundingClientRect();
      const side = Math.max(-1, Math.min(1, (e.clientX - box.left) / radius() - 1));
      return spinTo(Math.round(pos + Math.asin(side) / STEP));
    }
    const [t0, x0] = trail[0], [t1, x1] = trail[trail.length - 1];
    const speed = e.timeStamp - t1 < 60 && t1 > t0 ? (x1 - x0) / (t1 - t0) : 0;
    const coast = Math.max(-7, Math.min(7, (-speed * 160) / (radius() * STEP)));
    spinTo(Math.round(pos + coast));
  };
  drum.addEventListener('pointerup', release);
  drum.addEventListener('pointercancel', release);

  const nearest = (stop) => {
    let step = stop - index;
    if (step > COUNT / 2) step -= COUNT;
    if (step < -COUNT / 2) step += COUNT;
    return index + step;
  };
  input.addEventListener('input', () => spinTo(nearest(Number(input.value))));
  for (const button of buttons) button.addEventListener('click', () => {
    kind = kind === button.dataset.pick ? null : button.dataset.pick;
    track('filter_type', { filter: kind ?? 'All' });
    apply(true);
    if (kind === 'Me' && index !== 0) spinTo(nearest(0));
  });
  const search = el('search'), query = el('q'), types = buttons[0].parentElement;
  const load = () => loading ??= fetch('/search.json').then((r) => r.json()).then((found) => {
    for (const [id, text] of Object.entries(found)) bodies[id] = { chars: Array.from(text), folded: fold(text) };
    if (words.length) apply(true);
  }).catch(() => { loading = null; });
  const clearSearch = () => { query.value = ''; words = []; search.hidden = true; types.hidden = false; };
  const openSearch = () => {
    // Search looks through everything; the wheel can narrow it down afterwards.
    search.hidden = false; types.hidden = true;
    query.focus({ preventScroll: true });
    load();
    kind = null;
    if (index === 0) apply(false); else spinTo(nearest(0));
  };
  const closeSearch = () => { clearSearch(); apply(true); el('find').focus({ preventScroll: true }); };
  el('find').addEventListener('click', openSearch);
  el('close').addEventListener('click', closeSearch);
  search.addEventListener('submit', (e) => { e.preventDefault(); query.blur(); });
  let typing = 0;
  query.addEventListener('input', () => {
    words = fold(query.value).split(/\s+/).filter(Boolean);
    apply(true);
    clearTimeout(typing);
    // Count a search once the visitor stops typing.
    if (words.length) typing = setTimeout(() => track('search', { search_term: query.value.trim(), results: rows.filter((r) => !r.item.hidden).length }), 1200);
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !search.hidden) closeSearch();
    if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); openSearch(); }
  });
  el('reset').addEventListener('click', (e) => {
    if (e.target.tagName !== 'BUTTON') return;
    clearSearch();
    kind = null;
    if (index === 0) apply(true); else { spinTo(nearest(0)); }
    buttons[0].focus({ preventScroll: true });
  });

  const openView = () => {
    const [, name, year] = /^#(all|work|write|build)(?:-(\d{4}))?$/.exec(location.hash) ?? [];
    kind = name ? buttons.map((b) => b.dataset.pick).find((k) => k.toLowerCase() === name) ?? null : 'Me';
    const stop = year ? NOW + 1 - Number(year) : 0;
    pos = index = stop > 0 && stop < COUNT ? stop : 0;
    draw();
    apply(false);
  };
  addEventListener('hashchange', openView);
  openView();
}
