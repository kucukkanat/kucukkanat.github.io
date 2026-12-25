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
  let pos = 0, index = 0, kind = null, frame = 0, drag = null;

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

  const apply = (changed) => {
    const year = yearAt(index);
    let total = 0;
    for (const section of lists.querySelectorAll('section')) {
      let shown = 0;
      for (const item of section.querySelectorAll('li')) {
        const { from, to } = item.dataset;
        const fits = year === null || (from !== undefined && year >= Number(from) && year <= Number(to ?? Infinity));
        item.hidden = !fits;
        if (fits) shown++;
      }
      section.hidden = shown === 0 || (kind !== null && section.dataset.kind !== kind);
      if (!section.hidden) total += shown;
    }
    const nothing = { Work: 'No jobs in', Write: 'No writing from', Build: 'Nothing built in' }[kind] ?? 'Nothing from';
    el('empty').hidden = total > 0;
    el('empty').textContent = `${nothing} ${year}.`;
    el('reset').hidden = year === null && kind === null;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.pick === kind));
    buttons[0].parentElement.classList.toggle('picked', kind !== null);
    input.value = index;
    input.setAttribute('aria-valuetext', year === null ? 'All years' : String(year));
    if (!changed) return;
    el('status').textContent = total === 1 ? '1 result' : `${total} results`;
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
      draw();
      if (changed) apply(true);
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
    apply(true);
  });
  el('reset').addEventListener('click', (e) => {
    if (e.target.tagName !== 'BUTTON') return;
    kind = null;
    if (index === 0) apply(true); else { spinTo(nearest(0)); }
    buttons[0].focus({ preventScroll: true });
  });

  draw();
  apply(false);
}
