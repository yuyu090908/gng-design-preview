// ---------- サイト内検索（索引はこのサイトの JSON。入力内容は外部に送信しない） ----------
const results = $('[data-search-results]');
if (results) {
  const input = $('#q');
  const catSel = $('[data-search-cat]');
  const facets = [['g', $('[data-search-topic]')], ['y', $('[data-search-kind]')]].filter(([, el]) => el);
  const status = $('#search-status');
  const idle = $('[data-search-idle]');
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKC');
  const params = new URLSearchParams(location.search);
  input.value = (params.get('q') || '').slice(0, 80);
  if (catSel && params.get('cat')) catSel.value = params.get('cat');
  facets.forEach(([k, el]) => { if ([...el.options].some((o) => o.value === params.get(k))) el.value = params.get(k); });
  let shown = 24, hits = [];
  const draw = () => {
    results.innerHTML = `<div class="agrid">${hits.slice(0, shown).map((p) => cardHTML(p, { level: 2 })).join('')}</div>${shown < hits.length ? `<button class="btn btn--ghost btn--more" type="button" data-more>さらに表示（残り${hits.length - shown}件）</button>` : ''}`;
    syncSaveButtons(results);
  };
  const tools = document.createElement('div');
  tools.className = 'night-tools';
  tools.hidden = true;
  tools.innerHTML = '<label>並び替え <select aria-label="検索結果の並び替え"><option value="index">標準順</option><option value="new">新着順</option><option value="updated">更新日順</option><option value="old">古い順</option></select></label><button type="button">条件をクリア</button>';
  status.after(tools);
  const order = tools.querySelector('select');
  if ([...order.options].some(o => o.value === params.get('sort'))) order.value = params.get('sort');
  let revision = 0;
  const run = async () => {
    const token = ++revision;
    clearTimeout(timer);
    const q = input.value.trim().slice(0, 80);
    const cat = catSel?.value || '';
    const url = new URL(location.href);
    q ? url.searchParams.set('q', q) : url.searchParams.delete('q');
    cat ? url.searchParams.set('cat', cat) : url.searchParams.delete('cat');
    facets.forEach(([k, el]) => { if (el.value) url.searchParams.set(k, el.value); else url.searchParams.delete(k); });
    order.value === 'index' ? url.searchParams.delete('sort') : url.searchParams.set('sort', order.value);
    history.replaceState(null, '', url);
    const on = facets.filter(([, el]) => el.value);
    tools.hidden = !q && !cat && !on.length && order.value === 'index';
    if (!q && !cat && !on.length) { results.removeAttribute('aria-busy'); results.innerHTML = ''; idle.hidden = false; status.textContent = '店名・エリア・キーワードを入力してください'; return; }
    idle.hidden = true;
    results.setAttribute('aria-busy', 'true');
    if (!indexPromise) results.innerHTML = skeleton(6);
    try {
      const idx = await loadIndex();
      if (token !== revision) return;
      const words = norm(q).split(/\s+/).filter(Boolean);
      hits = idx.filter((p) => (!cat || (p.k || []).map(String).includes(cat)) && on.every(([k, el]) => p[k] === el.value) && words.every((w) => norm(`${p.t} ${p.e} ${p.c}`).includes(w)));
      if (order.value !== 'index') {
        const field = order.value === 'updated' ? 'm' : 'd';
        const direction = order.value === 'old' ? 1 : -1;
        hits.sort((a,b) => direction * String(a[field] || a.d).localeCompare(String(b[field] || b.d)));
      }
      shown = 24;
      const label = [q && `「${q}」`, cat && catSel.selectedOptions[0]?.textContent, ...on.map(([, el]) => el.selectedOptions[0]?.textContent.replace(/（\d+）$/, ''))].filter(Boolean).join('・');
      status.textContent = `${label}の検索結果：${hits.length}件`;
      if (hits.length) draw();
      else results.innerHTML = emptyState('search', '該当する記事が見つかりませんでした', 'キーワードを短くするか、別の言葉でお試しください。');
    } catch {
      if (token !== revision) return;
      results.innerHTML = errorState();
      status.textContent = '検索の準備に失敗しました';
    }
    results.removeAttribute('aria-busy');
  };
  let timer;
  order.addEventListener('change', run);
  tools.querySelector('button').onclick = () => {
    input.value = '';
    if (catSel) catSel.selectedIndex = 0;
    facets.forEach(([, el]) => el.selectedIndex = 0);
    order.selectedIndex = 0;
    run();
    input.focus();
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 180); });
  input.form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); run(); });
  facets.forEach(([, el]) => el.addEventListener('change', run));
  catSel?.addEventListener('change', run);
  results.addEventListener('click', (e) => {
    if (e.target.closest('[data-more]')) { shown += 24; draw(); }
    if (e.target.closest('[data-retry]')) run();
  });
  if (input.value || catSel?.value || facets.some(([, el]) => el.value)) run();
  if (!input.value && isDesktop()) input.focus();
}
