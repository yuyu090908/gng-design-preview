// ---------- 衛星マップと現地時刻 ----------
const tzEls = $$('[data-tz]');
if (tzEls.length) {
  const wall = (tz, now) => {
    const p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(now).forEach((x) => { p[x.type] = Number(x.value); });
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  };
  const diffLabel = (min) => {
    if (!min) return '日本と同じ時刻';
    const h = Math.floor(Math.abs(min) / 60), m = Math.abs(min) % 60;
    return `日本より${h ? `${h}時間` : ''}${m ? `${m}分` : ''}${min < 0 ? '遅い' : '早い'}`;
  };
  const tick = () => {
    if (document.visibilityState !== 'visible') return;
    const now = new Date();
    const jp = wall('Asia/Tokyo', now);
    tzEls.forEach((el) => {
      let t;
      try { t = wall(el.dataset.tz, now); } catch { return; } // 古い端末で時間帯が分からないときは時差だけを残す
      const time = $('[data-tz-time]', el), diff = $('[data-tz-diff]', el), row = $('[data-tz-row]', el);
      if (time) { const d = new Date(t); time.textContent = `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')}`; time.hidden = false; }
      if (diff) diff.textContent = diffLabel(Math.round((t - jp) / 60000));
      if (row) row.hidden = false;
    });
  };
  tick();
  setInterval(tick, 20000);
  document.addEventListener('visibilitychange', tick);
}
// 画面より広いマップは、記事の多い東南アジアから日本が見える位置で開く
$$('[data-omap]').forEach((el) => {
  const center = () => { if (el.scrollWidth > el.clientWidth) el.scrollLeft = el.scrollWidth * 0.75 - el.clientWidth / 2; };
  center();
  addEventListener('load', center, { once: true });
});
