(() => {
  const toggle = document.querySelector('.wiki-actions button');
  const english = document.documentElement.lang === 'en';
  function refresh() {
    const night = document.documentElement.dataset.mode === 'night';
    const path = night
      ? 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5'
      : 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z';
    toggle.innerHTML = `<svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true"><path d="${path}"/></svg>`;
    toggle.title = night ? (english ? 'Day mode' : '切换日间模式') : (english ? 'Night mode' : '切换夜间模式');
    toggle.setAttribute('aria-label', toggle.title);
  }
  toggle.hidden = false;
  // The live shortcode example already handles its own modeToggle click.
  if (toggle.id !== 'modeToggle') {
    toggle.addEventListener('click', () => document.dispatchEvent(new Event('glitchct:toggle-mode')));
  }
  document.addEventListener('glitchct:mode', refresh);
  refresh();
})();
