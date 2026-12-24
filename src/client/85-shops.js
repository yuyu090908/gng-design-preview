// ---------- お店ランキング：集計の記録、順位の反映、AI の説明 ----------
const BEEN_KEY = 'gng:been';
const noTrack = navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true;
// 記録するのは店の ID と行動の種類だけ
function pulse(id, kind, undo = false) {
  if (!/^[a-z0-9-]{2,40}$/.test(id || '') || (noTrack && kind !== 'been')) return;
  fetch('/api/pulse/', { method: 'POST', body: JSON.stringify({ id, kind, ...(undo ? { undo: true } : {}) }), headers: { 'content-type': 'application/json' }, keepalive: true, credentials: 'omit' }).catch(() => {});
}
const pulsed = new Set();
const pulseOnce = (id, kind) => { const k = `${kind}:${id}`; if (!pulsed.has(k)) { pulsed.add(k); pulse(id, kind); } };
for (const type of ['click', 'auxclick']) document.addEventListener(type, (e) => {
  const a = e.target.closest?.('a[data-shop-link]');
  if (a && e.button < 2) pulseOnce(a.dataset.shopLink, 'link');
});
// 体験レポートは、10 秒以上開いていたら閲覧として数える
$$('meta[name="gng-shop"]').forEach((m) => setTimeout(() => { if (!document.hidden) pulseOnce(m.content, 'view'); }, 10000));

(() => {
  const root = $('[data-shops]');
  if (!root) return;
  const list = $('[data-shop-list]', root), more = $('[data-shop-more]', root), medals = $('[data-shop-medals]', root).content.children, PAGE = 12;
  let items = $$('[data-shop]', list), shown = PAGE, kind = '', country = '', ready = false;

  const draw = () => {
    const hit = items.filter((li) => (!kind || li.dataset.kind === kind) && (!country || li.dataset.country === country));
    items.forEach((li) => { li.hidden = true; });
    hit.forEach((li, i) => {
      li.hidden = i >= shown;
      const ranked = ready && li.dataset.level;
      li.classList.toggle('shop--top', i < 3);
      [1, 2, 3].forEach((n) => li.classList.toggle(`shop--${n}`, Boolean(ranked) && i === n - 1));
      const no = $('[data-shop-no]', li);
      no.hidden = !ready; // 集計中は順位に見える番号を出さない
      if (ranked && i < 3) no.replaceChildren(medals[i].cloneNode(true)); else no.textContent = ranked ? `${i + 1}位` : '集計中';
    });
    $('[data-shop-none]', root).hidden = hit.length > 0;
    more.hidden = hit.length <= shown;
    $('[data-shop-count]', root).textContent = `${hit.length}店を表示できます`;
  };
  $('[data-shop-filter]', root).hidden = false;
  $$('[data-shop-kind]', root).forEach((b) => b.addEventListener('click', () => {
    kind = b.dataset.shopKind; shown = PAGE;
    $$('[data-shop-kind]', root).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  }));
  $('[data-shop-country]', root).addEventListener('change', (e) => { country = e.target.value; shown = PAGE; draw(); });
  more.addEventListener('click', () => { const from = shown; shown += PAGE; draw(); const next = items.filter((li) => !li.hidden)[from]; $('a,button:not([hidden])', next)?.focus({ preventScroll: true }); });

  // AI の説明：質問を押すと答えを切り替える
  $$('[data-ask]', root).forEach((box) => {
    const id = box.closest('[data-shop]').dataset.shop, rows = $$('[data-ask-k]', box), bar = $('[data-ask-q]', box);
    box.classList.add('ask--on');
    $('.ask__a', box).setAttribute('aria-live', 'polite');
    const show = (k) => { rows.forEach((r) => { r.hidden = r.dataset.askK !== k; }); $$('button', bar).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k))); };
    rows.forEach((r) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.k = r.dataset.askK; b.textContent = $('dt', r).textContent;
      b.addEventListener('click', () => { show(r.dataset.askK); pulseOnce(id, 'view'); });
      bar.append(b);
    });
    bar.hidden = false;
    show('about');
  });

  // 「行った」：この端末に覚えておき、集計には 1 回だけ送る
  const readBeen = () => { try { const v = JSON.parse(localStorage.getItem(BEEN_KEY)); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); } };
  const been = readBeen();
  const paint = (b) => { const on = been.has(b.dataset.been); b.setAttribute('aria-pressed', String(on)); $('span', b).textContent = on ? '行った（記録済み）' : '行った'; };
  $$('[data-been]', root).forEach((b) => {
    b.hidden = false;
    paint(b);
    b.addEventListener('click', () => {
      const id = b.dataset.been, on = !been.has(id);
      if (on) been.add(id); else been.delete(id);
      try { localStorage.setItem(BEEN_KEY, JSON.stringify([...been])); } catch {}
      paint(b); pulse(id, 'been', !on);
      toast(on ? '「行った」を記録しました' : '「行った」を取り消しました');
    });
  });

  const HEAT = ['', '人気が出はじめ', 'じわじわ人気', '人気', 'かなり人気', 'とても人気'];
  const person = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="12" cy="7" r="4.5"/><path d="M3.5 22c0-5 3.6-8.5 8.5-8.5s8.5 3.5 8.5 8.5z"/></svg>';
  const apply = (rank) => {
    const pos = new Map(rank.map((r, i) => [r.id, i]));
    rank.forEach((r) => {
      const li = items.find((x) => x.dataset.shop === r.id), n = Math.min(5, Math.max(1, Math.round(r.level) || 1));
      if (!li) return;
      li.dataset.level = String(n);
      const h = $('[data-shop-heat]', li);
      h.innerHTML = `<span class="heat" aria-hidden="true">${[1, 2, 3, 4, 5].map((x) => `<i class="${x <= n ? 'on' : ''}">${person}</i>`).join('')}</span><b>${HEAT[n]}</b><span class="sr">（5段階の${n}）</span>`;
      h.hidden = false;
    });
    items = items.map((li, i) => [li, pos.has(li.dataset.shop) ? pos.get(li.dataset.shop) : 1000 + i]).sort((a, b) => a[1] - b[1]).map(([li]) => li);
    list.append(...items);
    ready = true;
    root.classList.add('shops--ready');
    $('[data-shop-base-t]', root).textContent = '直近28日間の人気順です';
    $('[data-shop-base-d]', root).textContent = '「行った」の記録、公式サイトへの移動、説明や体験レポートの閲覧から計算しています。人のマークが多いお店ほど人気です。来店数そのものではありません。';
  };
  draw();
  fetch('/api/ranking/', { credentials: 'omit' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (d?.status === 'ready' && Array.isArray(d.list) && d.list.length) { apply(d.list); draw(); }
  }).catch(() => {});
})();
