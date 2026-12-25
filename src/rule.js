{
  const input = document.getElementById('year');
  const glass = document.querySelector('.glass');
  const shown = document.getElementById('shown');
  const items = document.querySelectorAll('[data-from]');
  const update = () => {
    const year = Number(input.value), first = Number(input.min), last = Number(input.max);
    glass.style.left = ((year - first) / (last - first)) * 100 + '%';
    shown.textContent = year;
    const orgs = [];
    for (const el of items) {
      const on = year >= Number(el.dataset.from) && year <= Number(el.dataset.to);
      if (el.tagName === 'LI') {
        el.hidden = !on;
        if (on) orgs.push(el.firstElementChild.textContent);
      } else el.classList.toggle('on', on);
    }
    input.setAttribute('aria-valuetext', orgs.length ? `${year}: ${orgs.join(', ')}` : String(year));
  };
  if (input) {
    input.addEventListener('input', update);
    update();
  }
}
