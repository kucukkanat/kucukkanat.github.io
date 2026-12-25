{
  // Follows the device until the visitor picks a side; picking the device's own side goes back to following it.
  const root = document.documentElement;
  const button = document.getElementById('theme');
  const device = matchMedia('(prefers-color-scheme: dark)');
  const current = () => root.dataset.theme ?? (device.matches ? 'dark' : 'light');
  const label = () => {
    const other = current() === 'dark' ? 'light' : 'dark';
    button.textContent = other === 'dark' ? 'Dark' : 'Light';
    button.setAttribute('aria-label', `${button.textContent} mode`);
  };
  button.addEventListener('click', () => {
    const next = current() === 'dark' ? 'light' : 'dark';
    const follows = next === (device.matches ? 'dark' : 'light');
    if (follows) delete root.dataset.theme; else root.dataset.theme = next;
    try { if (follows) localStorage.removeItem('theme'); else localStorage.setItem('theme', next); } catch {}
    label();
    track('theme', { theme: next });
  });
  device.addEventListener('change', label);
  label();
  button.hidden = false;
}
