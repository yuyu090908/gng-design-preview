{
  const motionPref = matchMedia('(prefers-reduced-motion: reduce)');
  const portraits = document.querySelectorAll('video[data-gng-portrait]');
  const inView = new Set();
  const refreshPortraits = () => {
    for (const v of portraits) {
      if (store.read().settings.video === "off" || navigator.connection?.saveData || motionPref.matches || document.hidden || !inView.has(v)) {
        v.pause();
        continue;
      }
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
    portraits.forEach(v => io.observe(v));
    document.addEventListener('gng:store', refreshPortraits);
    document.addEventListener('visibilitychange', refreshPortraits);
    motionPref.addEventListener('change', refreshPortraits);
  }
}
