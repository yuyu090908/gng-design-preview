{
  const motionPref = matchMedia('(prefers-reduced-motion: reduce)');
  const portraits = document.querySelectorAll('video[data-gng-portrait]');
  const inView = new Set();
  const connection = navigator.connection;
  const canPlayPortrait = () => store.read().settings.video !== 'off' &&
    !connection?.saveData && !/(^|-)2g$/.test(connection?.effectiveType || '') &&
    !motionPref.matches && !document.hidden;
  const refreshPortraits = () => {
    const allowed = canPlayPortrait();
    for (const v of portraits) {
      const replay = v.parentElement.querySelector('[data-repeat-portrait]');
      if (replay) replay.hidden = !allowed || !v.ended;
      if (v.dataset.held || !allowed || !inView.has(v)) { v.pause(); continue; }
      if (!v.ended && v.paused) {
        v.muted = true;
        v.play().catch(() => {});
      }
    }
  };
  if (portraits.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.intersectionRatio >= 0.5) inView.add(e.target);
        else inView.delete(e.target);
      }
      refreshPortraits();
    }, { threshold: [0, 0.5] });
    portraits.forEach(v => {
      io.observe(v);
      const control = v.parentElement.querySelector('[data-film-toggle]');
      if (control) {
        const sync = () => {
          control.textContent = v.paused ? '▶' : 'Ⅱ';
          control.setAttribute('aria-label', v.paused ? '映像を再生' : '映像を一時停止');
        };
        v.addEventListener('playing', sync);
        v.addEventListener('pause', sync);
        control.onclick = () => {
          if (v.paused) {
            delete v.dataset.held;
            v.muted = true;
            v.play().catch(() => toast('この環境では映像を再生できません'));
          } else {
            v.dataset.held = '1';
            v.pause();
          }
        };
      }
      const replay = v.parentElement.querySelector('[data-repeat-portrait]');
      if (!replay) return;
      v.addEventListener('ended', refreshPortraits);
      replay.addEventListener('click', () => {
        if (!canPlayPortrait()) return;
        v.currentTime = 0;
        replay.hidden = true;
        v.play().catch(() => { replay.hidden = false; });
      });
    });
    document.addEventListener('gng:store', refreshPortraits);
    document.addEventListener('visibilitychange', refreshPortraits);
    connection?.addEventListener?.('change', refreshPortraits);
    motionPref.addEventListener('change', refreshPortraits);
  }
}
