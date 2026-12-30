// ---------- 記事一覧：タブ（すべて／新着／更新された記事／特集）・並び替え・表示切り替え ----------
// 「すべて＋新着順」はサーバーで作ったページ（検索エンジンが読む一覧）をそのまま使う。
// それ以外は記事の索引から画面側で並べ替える。状態は URL（?tab= / ?sort= / ?g=話題）に入れるので、戻る・進むで元に戻る。
const listing = $('[data-listing]');
if (listing) {
  const VIEW_KEY = 'gng:view';
  const serverBox = $('[data-list-server]', listing);
  const clientBox = $('[data-list-client]', listing);
  const countEl = $('[data-list-count]', listing);
  const count0 = countEl?.textContent || '';
  const panel = $('#lt-panel', listing);
  const tabs = $$('[role="tab"]', listing);
  const sel = $('[data-sort]', listing);
  const cat = listing.dataset.cat;
  const PER = 12;
  const TABS = tabs.map((t) => t.dataset.tab);
  const SORTS = sel ? [...sel.options].map((o) => o.value) : ['new'];
  const topics = $$('[data-topics] [data-topic]');
  const TOPICS = topics.map((t) => t.dataset.topic);
  let shown = PER, sorted = [], state = { tab: 'all', sort: 'new', g: '' };

  const setView = (v) => {
    listing.dataset.view = v;
    $$('[data-view]', listing).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
    try { sessionStorage.setItem(VIEW_KEY, v); } catch {}
  };
  $$('[data-view]', listing).forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  let v0 = 'grid';
  try { v0 = sessionStorage.getItem(VIEW_KEY) || 'grid'; } catch {}
  setView(v0);

  const fromURL = () => {
    const q = new URLSearchParams(location.search);
    const tab = TABS.includes(q.get('tab')) ? q.get('tab') : 'all';
    const sort = SORTS.includes(q.get('sort')) ? q.get('sort') : 'new';
    const g = TOPICS.includes(q.get('g')) ? q.get('g') : '';
    return { tab, sort, g };
  };
  const toURL = (s, push) => {
    const url = new URL(location.href);
    if (s.tab === 'all') url.searchParams.delete('tab'); else url.searchParams.set('tab', s.tab);
    if (s.sort === 'new') url.searchParams.delete('sort'); else url.searchParams.set('sort', s.sort);
    if (s.g) url.searchParams.set('g', s.g); else url.searchParams.delete('g');
    if (url.href !== location.href) history[push ? 'pushState' : 'replaceState'](null, '', url);
  };

  const render = () => {
    const label = state.tab === 'updated' ? '公開後に更新された記事はまだありません' : '該当する記事がありません';
    clientBox.innerHTML = sorted.length
      ? `<div class="agrid">${sorted.slice(0, shown).map((p) => cardHTML(p, { level: 3 })).join('')}</div>${shown < sorted.length ? `<button class="btn btn--ghost btn--more" type="button" data-more>さらに表示（残り${sorted.length - shown}件）</button>` : ''}`
      : emptyState('file', label, '「すべて」タブから全記事を見られます。');
    if (countEl) countEl.textContent = sorted.length ? `${sorted.length}件中 1〜${Math.min(shown, sorted.length)}件目` : '0件';
    syncSaveButtons(clientBox);
  };

  let revision = 0;
  const reset = document.createElement('button');
  reset.className = 'night-reset';
  reset.type = 'button';
  reset.hidden = true;
  reset.textContent = '条件をクリア';
  countEl?.setAttribute('aria-live', 'polite');
  countEl?.after(reset);
  reset.onclick = () => {
    go({ tab:'all', sort:'new', g:'' }, true);
    tabs[0]?.focus();
  };
  const strip = document.querySelector('[data-topics]');
  if (strip && topics.length > 5) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'night-topics';
    strip.id ||= 'night-genres';
    toggle.setAttribute('aria-controls', strip.id);
    const expand = value => {
      strip.classList.toggle('night-expanded', value);
      toggle.setAttribute('aria-expanded',String(value));
      toggle.textContent = value ? '閉じる −' : '全ジャンル ＋';
    };
    expand(false);
    toggle.onclick = () => expand(!strip.classList.contains('night-expanded'));
    const actions = document.createElement('div');
    actions.className = 'night-jump';
    const jump = document.createElement('button');
    jump.type = 'button';
    jump.textContent = '記事一覧へ ↓';
    jump.addEventListener('click', () => {
      tabs.find(t => t.getAttribute('aria-selected') === 'true')?.focus({preventScroll:true});
      listing.scrollIntoView({block:'start'});
    });
    actions.append(jump, toggle);
    strip.before(actions);
    strip.addEventListener('click', e => { if (e.target.closest('[data-topic]')) expand(false); });
  }
  const apply = async () => {
    const token = ++revision;
    reset.hidden = !state.g && state.tab === 'all' && state.sort === 'new';
    clientBox.removeAttribute('aria-busy');
    const { tab, sort, g } = state;
    topics.forEach((t) => { if (t.dataset.topic === g) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
    tabs.forEach((t) => { const on = t.dataset.tab === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    const selected = topics.find(t => t.dataset.topic === g);
    if (strip && selected && strip.scrollWidth > strip.clientWidth)
      strip.scrollLeft = selected.offsetLeft - topics[0].offsetLeft;
    const cur = tabs.find((t) => t.dataset.tab === tab);
    if (panel && cur) panel.setAttribute('aria-labelledby', cur.id);
    if (sel) { sel.value = sort; sel.closest('.sel').hidden = tab !== 'all'; }
    if (tab === 'all' && sort === 'new' && !g) {
      clientBox.hidden = true; serverBox.hidden = false;
      if (countEl) countEl.textContent = count0;
      return;
    }
    serverBox.hidden = true; clientBox.hidden = false;
    if (countEl) countEl.textContent = '記事を読み込み中…';
    clientBox.innerHTML = skeleton(6);
    clientBox.setAttribute('aria-busy', 'true');
    try {
      const idx = await loadIndex();
      if (token !== revision) return;
      const list = idx.filter((p) => (!cat || (p.k || []).map(String).includes(cat)) && (!g || p.g === g));
      const by = (k, asc = false) => (a, b) => (asc ? String(a[k]).localeCompare(String(b[k])) : String(b[k]).localeCompare(String(a[k])));
      if (tab === 'new') sorted = list.sort(by('d')).slice(0, PER);
      else if (tab === 'updated') sorted = list.filter((p) => String(p.m).slice(0, 10) !== String(p.d).slice(0, 10)).sort(by('m'));
      else if (tab === 'feature') sorted = list.sort((a, b) => (Number(b.r) || 0) - (Number(a.r) || 0)).slice(0, PER);
      else sorted = list.sort(sort === 'updated' ? by('m') : by('d', sort === 'old'));
      shown = PER;
      render();
    } catch {
      if (token !== revision) return;
      if (countEl) countEl.textContent = '読み込みに失敗しました';
      clientBox.innerHTML = errorState();
    }
    clientBox.removeAttribute('aria-busy');
  };
  const go = (next, push) => { state = { ...state, ...next }; toURL(state, push); apply(); };

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => go({ tab: t.dataset.tab }, true));
    t.addEventListener('keydown', (e) => {
      const n = tabs.length;
      const k = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (k === undefined) return;
      e.preventDefault(); tabs[k].focus(); go({ tab: tabs[k].dataset.tab }, true);
    });
  });
  // 話題のチップ：JS が無いときは検索ページへのリンクとして働く
  topics.forEach((t) => t.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go({ g: t.dataset.topic }, true); }));
  sel?.addEventListener('change', () => go({ sort: sel.value }, false));
  clientBox.addEventListener('click', (e) => {
    if (e.target.closest('[data-more]')) { shown += PER; render(); }
    if (e.target.closest('[data-retry]')) apply();
  });
  window.addEventListener('popstate', () => { state = fromURL(); apply(); });

  // スマホ：並び替えと表示方法はボトムシートで選ぶ
  $('[data-list-sheet]', listing)?.addEventListener('click', () => {
    const sorts = sel ? [...sel.options].map((o) => [o.value, o.textContent]) : [];
    openSheet({
      title: '並び替え・表示',
      html: `${state.tab === 'all' && sorts.length ? `<fieldset class="opt"><legend>並び替え</legend>${chips('bs-sort', sorts, state.sort)}</fieldset>` : ''}<fieldset class="opt"><legend>表示方法</legend>${chips('bs-view', [['grid', 'カード'], ['list', 'リスト']], listing.dataset.view)}</fieldset>`,
      onOpen: (body) => body.addEventListener('change', (e) => {
        if (e.target.name === 'bs-sort') go({ sort: e.target.value }, false);
        if (e.target.name === 'bs-view') setView(e.target.value);
      }),
    });
  });

  state = fromURL();
  if (state.tab !== 'all' || state.sort !== 'new' || state.g) apply();
}

// Decorative image failures retain the reserved frame. Profile images remain untouched.
{
  const hideFailed = img => {
    if (img instanceof HTMLImageElement && img.matches('.cfacts > .cfacts__m')) {
      if (!img.classList.contains('night-failed')) {
        const message = document.createElement('div');
        message.className = 'night-photo-error';
        message.textContent = '写真を読み込めませんでした';
        img.classList.add('night-failed');
        img.after(message);
      }
      return;
    }
    if(img instanceof HTMLImageElement && img.matches('.ac__media img,.area__img img,.maison-visual img,.pick-photo img,.shead__bg,.shead__deco,.ph__bg') && !img.alt)
      img.classList.add('night-failed');
  };
  document.addEventListener('error',e=>hideFailed(e.target),true);
  document.addEventListener('load',e=>{
    if (e.target instanceof HTMLImageElement) {
      e.target.classList.remove('night-failed');
      if (e.target.nextElementSibling?.matches('.night-photo-error')) e.target.nextElementSibling.remove();
    }
  },true);
  for(const img of document.images) if(img.complete && !img.naturalWidth) hideFailed(img);
}
