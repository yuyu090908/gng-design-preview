{
  const sets = [...document.querySelectorAll('.nav-set')];
  const wide = matchMedia('(min-width:1024px)');
  const mouse = matchMedia('(any-hover:hover)');
  let hover, closeTimer, enterTimer;
  function dismiss(keep) {
    clearTimeout(closeTimer);
    clearTimeout(enterTimer);
    for (const d of sets) if (d !== keep) d.open = false;
    hover = null;
  }
  function place(d) {
    if (!d.open || !d.closest('#sidebar')) return;
    const panel = d.querySelector('.nav-sheet');
    const rect = d.querySelector('summary').getBoundingClientRect();
    panel.style.left = Math.round(rect.right) + 'px';
    panel.style.top = Math.max(8,Math.min(rect.top - 10,innerHeight - panel.offsetHeight - 12)) + 'px';
  }
  function reveal(d, auto) {
    dismiss(d);
    d.open = true;
    if (auto) hover = d;
    place(d);
  }
  for (const d of sets) {
    const trigger = d.querySelector('summary');
    const mobile = !!d.closest('#drawer');
    trigger.addEventListener('click', e => {
      e.preventDefault();
      if (!d.open || hover === d) {
        reveal(d,false);
        if (mobile) {
          const panel = d.closest('.drawer__panel');
          const y = trigger.getBoundingClientRect().top - panel.querySelector('.drawer__hd').offsetHeight - 8;
          if (d.getBoundingClientRect().bottom > innerHeight || y < 0) panel.scrollTop += y;
        }
      }
      else dismiss();
    });
    if (!mobile) {
      d.addEventListener('pointerenter', e => {
        if (e.pointerType !== 'mouse' || !wide.matches || !mouse.matches) return;
        clearTimeout(closeTimer);
        if (d.open || sets.some(x=>x.open && x.contains(document.activeElement) && document.activeElement.matches(':focus-visible'))) return;
        clearTimeout(enterTimer);
        enterTimer = setTimeout(()=>reveal(d,true),120);
      });
      d.addEventListener('pointerleave', () => {
        clearTimeout(enterTimer);
        if (hover === d) closeTimer = setTimeout(()=>{ if (hover === d && !d.contains(document.activeElement)) dismiss(); },240);
      });
    }
    d.addEventListener('keydown', e => {
      if (e.key === 'Tab') setTimeout(()=>{ if (!d.contains(document.activeElement)) d.open = false; },0);
      if (e.key === 'Escape' && d.open) {
        e.stopPropagation(); e.preventDefault(); dismiss(); trigger.focus();
      }
      if (e.target === trigger && ['ArrowRight','ArrowDown'].includes(e.key)) {
        e.preventDefault(); reveal(d,false); d.querySelector('.nav-sheet a, .nav-sheet summary')?.focus();
      }
    });
    d.querySelectorAll('details').forEach(child=>child.addEventListener('toggle',()=>place(d)));
  }
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.nav-set')) dismiss()});
  document.addEventListener('click',e=>{if(e.target.closest('.nav-set a')) dismiss()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape') dismiss()});
  document.querySelector('#sidebar')?.addEventListener('scroll',()=>sets.forEach(place));
  window.addEventListener('resize',()=>sets.forEach(place));
  wide.addEventListener('change',()=>{dismiss();if(wide.matches) document.querySelector('#drawer:not([hidden]) [data-drawer-close]')?.click()});
}
