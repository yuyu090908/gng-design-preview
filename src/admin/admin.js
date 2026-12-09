// GLOBAL NIGHT GUIDE 管理ページ
// 記事・固定ページ・画像を WordPress（REST API）で作成・編集し、公開サイトへの反映（再ビルド）を呼ぶ。
// サーバー側は /api/admin（lib/admin-api.mjs）。ライブラリは使わない。
(() => {
  'use strict';

  // ---------- 小さな道具 ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const decode = (s) => { const t = document.createElement('textarea'); t.innerHTML = String(s ?? ''); return t.value; };
  const stripTags = (s) => decode(String(s ?? '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
  const pad = (n) => String(n).padStart(2, '0');
  const fmtDate = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const toLocalInput = (iso) => (iso ? iso.slice(0, 16) : '');
  const sitePath = (link) => { try { return decodeURI(new URL(link).pathname); } catch { return ''; } };
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  const ICON = {
    posts: '<path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    pages: '<path d="M6 3h9l3 3v15H6z"/><path d="M15 3v3h3"/>',
    media: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v6H4V6h6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    out: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
    img: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 8"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    ul: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    ol: '<path d="M10 6h10M10 12h10M10 18h10M4 5h1v4M4 15h2l-2 3h2"/>',
    quote: '<path d="M7 7H4v6h3l-1 4M17 7h-3v6h3l-1 4"/>',
    hr: '<path d="M3 12h18"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
    code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4"/>',
    swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  };
  const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;

  const STATUS = {
    publish: { label: '公開中', cls: 'ok' },
    future: { label: '予約', cls: 'info' },
    draft: { label: '下書き', cls: 'muted' },
    pending: { label: 'レビュー待ち', cls: 'warn' },
    private: { label: '非公開', cls: 'muted' },
    trash: { label: 'ゴミ箱', cls: 'danger' },
  };
  const badge = (s) => `<span class="badge ${STATUS[s]?.cls || 'muted'}">${esc(STATUS[s]?.label || s)}</span>`;
  const TYPES = { posts: { one: '記事', many: '記事' }, pages: { one: '固定ページ', many: '固定ページ' } };

  // ---------- 状態 ----------
  const state = { user: null, deploy: false, origin: '', cats: null, tags: new Map(), dirty: false, deploying: false, lastDeploy: 0 };

  // ---------- API ----------
  class ApiError extends Error { constructor(message, status, code) { super(message); this.status = status; this.code = code; } }
  async function call(op, { method = 'GET', params = {}, body, headers = {} } = {}) {
    const q = new URLSearchParams({ op, ...params });
    const init = { method, headers: { accept: 'application/json', ...headers }, credentials: 'same-origin' };
    if (method !== 'GET') init.headers['x-gng-admin'] = '1';
    if (body !== undefined) {
      if (body instanceof Blob) init.body = body;
      else { init.body = JSON.stringify(body); init.headers['content-type'] = 'application/json'; }
    }
    let res;
    try { res = await fetch('/api/admin/?' + q.toString(), init); } catch { throw new ApiError('通信できませんでした。インターネット接続を確かめてください。', 0, 'network'); }
    let data = null;
    try { data = await res.json(); } catch { /* 空 */ }
    if (!res.ok) {
      const err = new ApiError(data?.error?.message || `エラーが起きました（${res.status}）`, res.status, data?.error?.code);
      if (res.status === 401 && op !== 'login' && state.user && data?.error?.code === 'no_session') { state.user = null; showLogin('ログインの有効期限が切れました。もう一度ログインしてください。'); }
      throw err;
    }
    return { data, total: Number(res.headers.get('x-wp-total') || 0), pages: Number(res.headers.get('x-wp-totalpages') || 0) };
  }
  const wp = (path, opts = {}) => call('wp', { ...opts, params: { path, ...(opts.params || {}) } });

  // ---------- 通知・ダイアログ ----------
  function toast(msg, kind = 'ok', ms = 4200) {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = `${icon(kind === 'error' ? 'x' : 'check')}<span>${esc(msg)}</span>`;
    $('#toasts').append(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, ms);
  }

  function modal(html, { wide = false, label = '', onClose = null } = {}) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(label)}">${html}</div>`;
    document.body.append(wrap);
    const prev = document.activeElement;
    let closed = false;
    const close = () => { if (closed) return; closed = true; wrap.remove(); document.removeEventListener('keydown', onKey); prev?.focus?.(); onClose?.(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
    $$('[data-close]', wrap).forEach((b) => b.addEventListener('click', close));
    setTimeout(() => ($('[autofocus]', wrap) || $('input, button, textarea', wrap))?.focus(), 0);
    return { el: wrap, close };
  }

  function confirmBox(title, text, { ok = 'OK', danger = false } = {}) {
    return new Promise((resolve) => {
      let answer = false;
      const m = modal(`<h2 class="modal-title">${esc(title)}</h2><p class="modal-text">${esc(text)}</p>
        <div class="modal-actions"><button class="btn ghost" data-no>キャンセル</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes autofocus>${esc(ok)}</button></div>`, { label: title, onClose: () => resolve(answer) });
      $('[data-yes]', m.el).onclick = () => { answer = true; m.close(); };
      $('[data-no]', m.el).onclick = () => m.close();
    });
  }

  // ---------- 公開サイトへの反映 ----------
  async function deploy({ auto = false } = {}) {
    if (!state.deploy) { if (!auto) toast('自動反映が設定されていません。', 'error'); return; }
    if (state.deploying) return;
    state.deploying = true; renderDeploy();
    try {
      await call('deploy', { method: 'POST' });
      state.lastDeploy = Date.now();
      toast(auto ? '公開サイトへの反映を始めました。3〜5 分ほどで表示が変わります。' : '公開サイトの更新を始めました。3〜5 分ほどで反映されます。', 'ok', 6000);
    } catch (e) { toast(e.message, 'error', 7000); }
    finally { state.deploying = false; renderDeploy(); }
  }
  function renderDeploy() {
    const b = $('#deploy-btn');
    if (!b) return;
    b.disabled = state.deploying;
    const ago = state.lastDeploy ? Math.round((Date.now() - state.lastDeploy) / 60000) : null;
    b.innerHTML = `${icon('refresh', state.deploying ? 'spin' : '')}<span>${state.deploying ? '反映を開始中…' : 'サイトに反映'}</span>${ago !== null && ago < 10 ? `<small>${ago ? ago + ' 分前に開始' : 'たった今開始'}</small>` : ''}`;
  }

  // ---------- ログイン ----------
  function showLogin(message = '') {
    state.dirty = false;
    $('#app').innerHTML = `
      <main class="login">
        <form class="login-card" id="login-form" novalidate>
          <div class="brand big">${icon('globe')}<div><b>GLOBAL NIGHT GUIDE</b><span>記事の管理</span></div></div>
          ${message ? `<p class="alert">${esc(message)}</p>` : ''}
          <label class="field"><span>WordPress のユーザー名</span><input name="username" autocomplete="username" required autofocus></label>
          <label class="field"><span>アプリケーションパスワード</span><input name="password" type="password" autocomplete="current-password" required></label>
          <button class="btn primary block" type="submit">ログイン</button>
          <details class="help">
            <summary>アプリケーションパスワードとは？</summary>
            <ol>
              <li>WordPress の管理画面（globalnightguide.com/wp-admin/）にいつも通りログインします。</li>
              <li>左のメニューの「ユーザー」→「プロフィール」を開きます。</li>
              <li>下のほうの「アプリケーションパスワード」に「記事の管理」などの名前を入れ、「新しいアプリケーションパスワードを追加」を押します。</li>
              <li>表示された 24 文字のパスワードを、ここに貼り付けます（空白は入れたままで大丈夫です）。</li>
            </ol>
            <p>このパスワードはいつでも WordPress から取り消せます。ふだんのログイン用パスワードは使いません。</p>
          </details>
        </form>
      </main>`;
    $('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      const btn = $('button[type=submit]', f);
      btn.disabled = true; btn.textContent = '確認しています…';
      try {
        const { data } = await call('login', { method: 'POST', body: { username: f.username.value, password: f.password.value } });
        Object.assign(state, { user: data.user, deploy: data.deploy, origin: data.origin });
        route();
      } catch (err) {
        showLogin(err.message);
      }
    });
  }

  // ---------- 画面の枠 ----------
  function shell(active, inner) {
    const u = state.user;
    const nav = [['posts', '記事', '#/posts'], ...(u.can.pages ? [['pages', '固定ページ', '#/pages']] : []), ...(u.can.upload ? [['media', '画像', '#/media']] : [])];
    $('#app').innerHTML = `
      <header class="top">
        <a class="brand" href="#/posts">${icon('globe')}<div><b>GLOBAL NIGHT GUIDE</b><span>記事の管理</span></div></a>
        <nav class="tabs" aria-label="メニュー">${nav.map(([k, l, h]) => `<a href="${h}" class="${active === k ? 'on' : ''}">${icon(k)}<span>${l}</span></a>`).join('')}</nav>
        <div class="top-right">
          ${state.deploy ? `<button class="btn gold-outline" id="deploy-btn" title="公開サイトを最新の記事で作り直します"></button>` : ''}
          <span class="who" title="${esc(u.roles.join(', '))}">${esc(u.name)}</span>
          <button class="btn icon-only ghost" id="logout" title="ログアウト" aria-label="ログアウト">${icon('out')}</button>
        </div>
      </header>
      <main class="main" id="main">${inner}</main>`;
    renderDeploy();
    $('#deploy-btn')?.addEventListener('click', () => deploy());
    $('#logout').addEventListener('click', async () => {
      if (state.dirty && !(await confirmBox('保存していない変更があります', 'ログアウトすると、保存していない変更は消えます。', { ok: 'ログアウト', danger: true }))) return;
      await call('logout', { method: 'POST' }).catch(() => {});
      state.user = null; state.dirty = false;
      showLogin('ログアウトしました。');
    });
  }

  // ---------- カテゴリ・タグ ----------
  async function loadCats(force = false) {
    if (state.cats && !force) return state.cats;
    const all = [];
    for (let page = 1; page < 20; page++) {
      const r = await wp('/wp/v2/categories', { params: { per_page: 100, page, _fields: 'id,name,parent,count', orderby: 'name' } });
      all.push(...r.data);
      if (page >= r.pages) break;
    }
    // 親子の順に並べる
    const kids = new Map();
    for (const c of all) { c.name = decode(c.name); if (!kids.has(c.parent)) kids.set(c.parent, []); kids.get(c.parent).push(c); }
    const out = [];
    const walk = (pid, depth) => (kids.get(pid) || []).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja')).forEach((c) => { c.depth = depth; out.push(c); walk(c.id, depth + 1); });
    walk(0, 0);
    for (const c of all) if (!out.includes(c)) { c.depth = 0; out.push(c); }
    state.cats = out;
    return out;
  }

  async function tagNames(ids) {
    const need = ids.filter((id) => !state.tags.has(id));
    if (need.length) {
      const r = await wp('/wp/v2/tags', { params: { include: need.join(','), per_page: 100, _fields: 'id,name' } });
      for (const t of r.data) state.tags.set(t.id, decode(t.name));
    }
    return ids.map((id) => state.tags.get(id)).filter(Boolean);
  }

  async function tagIds(names) {
    const ids = [];
    for (const name of names) {
      const found = [...state.tags].find(([, n]) => n === name);
      if (found) { ids.push(found[0]); continue; }
      const r = await wp('/wp/v2/tags', { params: { search: name, per_page: 20, _fields: 'id,name' } });
      const hit = r.data.find((t) => decode(t.name) === name);
      if (hit) { state.tags.set(hit.id, name); ids.push(hit.id); continue; }
      const c = await wp('/wp/v2/tags', { method: 'POST', body: { name } });
      state.tags.set(c.data.id, name); ids.push(c.data.id);
    }
    return ids;
  }

  // ---------- 一覧 ----------
  const listState = { posts: { status: 'any', search: '', cat: '', page: 1 }, pages: { status: 'any', search: '', cat: '', page: 1 } };

  async function listView(type) {
    const ls = listState[type];
    const T = TYPES[type];
    const tabs = [['any', 'すべて'], ['publish', '公開中'], ['draft', '下書き'], ['future', '予約'], ['pending', 'レビュー待ち'], ['private', '非公開'], ['trash', 'ゴミ箱']];
    shell(type, `
      <div class="page-head">
        <div><h1>${T.many}</h1><p class="sub">${type === 'posts' ? '記事を書く・直す・公開する' : 'サイト情報などの固定ページ'}</p></div>
        <a class="btn primary" href="#/${type}/new">${icon('plus')}<span>新しい${T.one}を書く</span></a>
      </div>
      <div class="filters">
        <div class="seg" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-status="${k}" class="${ls.status === k ? 'on' : ''}" aria-selected="${ls.status === k}">${l}<span class="cnt" data-cnt="${k}"></span></button>`).join('')}</div>
        <div class="filter-row">
          <label class="search">${icon('search')}<input type="search" id="q" placeholder="タイトル・本文で検索" value="${esc(ls.search)}"></label>
          ${type === 'posts' ? `<select id="cat" aria-label="カテゴリで絞り込み"><option value="">すべてのカテゴリ</option></select>` : ''}
        </div>
      </div>
      <div id="list" class="list"><div class="skeleton-list">${'<div class="sk"></div>'.repeat(6)}</div></div>
      <div id="pager" class="pager"></div>`);

    $$('[data-status]').forEach((b) => b.addEventListener('click', () => { ls.status = b.dataset.status; ls.page = 1; listView(type); }));
    $('#q').addEventListener('input', debounce((e) => { ls.search = e.target.value.trim(); ls.page = 1; loadList(type); }, 350));
    if (type === 'posts') {
      loadCats().then((cats) => {
        const sel = $('#cat');
        if (!sel) return;
        sel.innerHTML += cats.map((c) => `<option value="${c.id}" ${String(ls.cat) === String(c.id) ? 'selected' : ''}>${'　'.repeat(c.depth)}${esc(c.name)}（${c.count}）</option>`).join('');
        sel.addEventListener('change', () => { ls.cat = sel.value; ls.page = 1; loadList(type); });
      }).catch(() => {});
    }
    loadList(type);
    loadCounts(type);
  }

  function baseParams(type) {
    const p = { context: 'edit', per_page: 20 };
    if (type === 'posts' && !state.user.can.others) p.author = state.user.id;
    return p;
  }

  async function loadCounts(type) {
    for (const s of ['any', 'publish', 'draft', 'future', 'pending', 'private', 'trash']) {
      wp(`/wp/v2/${type}`, { params: { ...baseParams(type), per_page: 1, status: s, _fields: 'id' } })
        .then((r) => { const el = $(`[data-cnt="${s}"]`); if (el) el.textContent = r.total; })
        .catch(() => {});
    }
  }

  async function loadList(type) {
    const ls = listState[type];
    const box = $('#list');
    const params = { ...baseParams(type), status: ls.status, page: ls.page, orderby: 'modified', order: 'desc', _embed: 'wp:featuredmedia', _fields: 'id,title,status,date,modified,link,categories,featured_media,_links,_embedded' };
    if (ls.search) params.search = ls.search;
    if (ls.cat && type === 'posts') params.categories = ls.cat;
    try {
      const r = await wp(`/wp/v2/${type}`, { params });
      if (!$('#list')) return;
      const cats = type === 'posts' ? await loadCats().catch(() => []) : [];
      const catName = (id) => cats.find((c) => c.id === id)?.name;
      if (!r.data.length) {
        box.innerHTML = `<div class="empty">${icon(type)}<p>${ls.search ? `「${esc(ls.search)}」に一致する${TYPES[type].one}はありません。` : `この条件の${TYPES[type].one}はありません。`}</p><a class="btn primary" href="#/${type}/new">${icon('plus')}<span>新しい${TYPES[type].one}を書く</span></a></div>`;
      } else {
        box.innerHTML = r.data.map((p) => {
          const fm = p._embedded?.['wp:featuredmedia']?.[0];
          const th = fm?.media_details?.sizes?.thumbnail?.source_url || fm?.media_details?.sizes?.medium?.source_url || fm?.source_url || '';
          const title = decode(p.title?.raw ?? p.title?.rendered ?? '') || '（タイトルなし）';
          const cn = (p.categories || []).map(catName).filter(Boolean);
          const live = p.status === 'publish' && p.link ? sitePath(p.link) : '';
          return `<article class="row">
            <a class="row-main" href="#/${type}/${p.id}">
              <span class="thumb">${th ? `<img src="${esc(th)}" alt="" loading="lazy">` : icon('img')}</span>
              <span class="row-body">
                <span class="row-title">${esc(title)}</span>
                <span class="row-meta">${badge(p.status)}${cn.length ? `<span class="chip">${esc(cn.slice(0, 2).join('・'))}${cn.length > 2 ? ` ほか${cn.length - 2}` : ''}</span>` : ''}<span>${p.status === 'future' ? '公開予定 ' + fmtDate(p.date) : '更新 ' + fmtDate(p.modified)}</span></span>
              </span>
            </a>
            <span class="row-actions">
              ${live ? `<a class="btn icon-only ghost" href="${esc(live)}" target="_blank" rel="noopener" title="サイトで見る" aria-label="サイトで見る">${icon('ext')}</a>` : ''}
              <a class="btn small" href="#/${type}/${p.id}">編集</a>
            </span>
          </article>`;
        }).join('');
      }
      const pager = $('#pager');
      pager.innerHTML = r.pages > 1 ? `<button class="btn small ghost" data-pg="${ls.page - 1}" ${ls.page <= 1 ? 'disabled' : ''}>前へ</button><span>${ls.page} / ${r.pages} ページ（全 ${r.total} 件）</span><button class="btn small ghost" data-pg="${ls.page + 1}" ${ls.page >= r.pages ? 'disabled' : ''}>次へ</button>` : (r.total ? `<span>全 ${r.total} 件</span>` : '');
      $$('[data-pg]', pager).forEach((b) => b.addEventListener('click', () => { ls.page = Number(b.dataset.pg); loadList(type); window.scrollTo(0, 0); }));
    } catch (e) {
      if (e.status === 401) return;
      box.innerHTML = `<div class="empty error"><p>${esc(e.message)}</p><button class="btn" id="retry">もう一度読み込む</button></div>`;
      $('#retry').onclick = () => loadList(type);
    }
  }

  // ---------- 画像の準備（大きな写真はブラウザで縮める） ----------
  const MAX_SIDE = 2400;
  const MAX_BYTES = 3.8 * 1024 * 1024;
  async function prepareImage(file) {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new Error(`${file.name}：JPEG・PNG・WebP・GIF の画像だけアップロードできます。`);
    if (file.type === 'image/gif') { if (file.size > MAX_BYTES) throw new Error(`${file.name}：GIF は 3.8MB までです。`); return file; }
    const bmp = await createImageBitmap(file).catch(() => null);
    if (!bmp) { if (file.size > MAX_BYTES) throw new Error(`${file.name}：画像を読み込めませんでした。`); return file; }
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size <= 1.5 * 1024 * 1024) return file;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const type = file.type === 'image/png' && file.size < MAX_BYTES ? 'image/png' : 'image/jpeg';
    for (const q of [0.86, 0.78, 0.68]) {
      const blob = await new Promise((r) => c.toBlob(r, type, q));
      if (blob && blob.size <= MAX_BYTES) return new File([blob], file.name.replace(/\.\w+$/, type === 'image/png' ? '.png' : '.jpg'), { type });
    }
    throw new Error(`${file.name}：画像が大きすぎます。`);
  }

  async function uploadFiles(files, onProgress) {
    const out = [];
    let i = 0;
    for (const f of files) {
      i++;
      onProgress?.(`アップロード中… ${i} / ${files.length}`);
      try {
        const img = await prepareImage(f);
        const r = await wp('/wp/v2/media', { method: 'POST', body: img, headers: { 'content-type': 'application/octet-stream', 'x-file-type': img.type, 'x-file-name': encodeURIComponent(img.name) } });
        out.push(r.data);
      } catch (e) { toast(e.message, 'error', 7000); }
    }
    onProgress?.('');
    if (out.length) toast(`${out.length} 枚の画像をアップロードしました。`);
    return out;
  }

  const mediaThumb = (m) => m.media_details?.sizes?.medium?.source_url || m.media_details?.sizes?.thumbnail?.source_url || m.source_url;
  const mediaLarge = (m) => m.media_details?.sizes?.large?.source_url || m.source_url;

  function dropzone(el, onFiles) {
    el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drag'); });
    el.addEventListener('dragleave', () => el.classList.remove('drag'));
    el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('drag'); const fs = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith('image/')); if (fs.length) onFiles(fs); });
  }

  // ---------- 画像を選ぶ（モーダル） ----------
  function pickMedia({ title = '画像を選ぶ', current = 0 } = {}) {
    return new Promise((resolve) => {
      let page = 1, search = '', chosen = null, done = false;
      const m = modal(`
        <div class="modal-head"><h2 class="modal-title">${esc(title)}</h2><button class="btn icon-only ghost" data-close aria-label="閉じる">${icon('x')}</button></div>
        <div class="picker-tools">
          ${state.user.can.upload ? `<label class="btn primary upload-btn">${icon('upload')}<span>パソコン・スマホから追加</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden></label>` : ''}
          <label class="search">${icon('search')}<input type="search" placeholder="画像を検索" data-q></label>
          <span class="progress" data-prog></span>
        </div>
        <div class="picker-grid drop" data-grid><div class="skeleton-grid">${'<div class="sk"></div>'.repeat(12)}</div></div>
        <div class="picker-foot">
          <button class="btn ghost" data-more hidden>もっと見る</button>
          <div class="picked" data-picked>画像を 1 枚選んでください（ここに画像をドラッグしても追加できます）</div>
          <button class="btn primary" data-use disabled>この画像を使う</button>
        </div>`, { wide: true, label: title, onClose: () => { if (!done) { done = true; resolve(null); } } });
      const grid = $('[data-grid]', m.el);
      const finish = (v) => { if (done) return; done = true; m.close(); resolve(v); };

      const select = (item) => {
        chosen = item;
        $$('.pick', grid).forEach((b) => b.classList.toggle('on', Number(b.dataset.id) === item.id));
        $('[data-use]', m.el).disabled = false;
        $('[data-picked]', m.el).innerHTML = `<b>${esc(decode(item.title?.rendered || '') || '画像')}</b> ${item.media_details?.width ? `${item.media_details.width}×${item.media_details.height}` : ''}`;
      };
      const card = (it) => `<button type="button" class="pick ${it.id === current ? 'current' : ''}" data-id="${it.id}" title="${esc(decode(it.title?.rendered || ''))}"><img src="${esc(mediaThumb(it))}" alt="${esc(it.alt_text || '')}" loading="lazy">${it.id === current ? '<span class="cur">使用中</span>' : ''}</button>`;
      const items = new Map();
      const bind = () => $$('.pick', grid).forEach((b) => { b.onclick = () => select(items.get(Number(b.dataset.id))); b.ondblclick = () => finish(items.get(Number(b.dataset.id))); });
      async function load(reset) {
        if (reset) { page = 1; grid.innerHTML = `<div class="skeleton-grid">${'<div class="sk"></div>'.repeat(12)}</div>`; }
        try {
          const params = { media_type: 'image', per_page: 40, page, _fields: 'id,title,alt_text,source_url,media_details' };
          if (search) params.search = search;
          const r = await wp('/wp/v2/media', { params });
          r.data.forEach((it) => items.set(it.id, it));
          const html = r.data.map(card).join('');
          if (reset) grid.innerHTML = html || `<p class="empty-inline">画像がありません。${state.user.can.upload ? '「パソコン・スマホから追加」で追加できます。' : ''}</p>`;
          else grid.insertAdjacentHTML('beforeend', html);
          $('[data-more]', m.el).hidden = page >= r.pages;
          bind();
        } catch (e) { grid.innerHTML = `<p class="empty-inline">${esc(e.message)}</p>`; }
      }
      $('[data-q]', m.el).addEventListener('input', debounce((e) => { search = e.target.value.trim(); load(true); }, 350));
      $('[data-more]', m.el).addEventListener('click', () => { page++; load(false); });
      $('[data-use]', m.el).addEventListener('click', () => chosen && finish(chosen));
      const add = async (files) => {
        const prog = $('[data-prog]', m.el);
        const up = await uploadFiles(files, (t) => { prog.textContent = t; });
        if (!up.length) return;
        if (grid.querySelector('.empty-inline')) grid.innerHTML = '';
        up.forEach((it) => items.set(it.id, it));
        grid.insertAdjacentHTML('afterbegin', up.map(card).join(''));
        bind();
        select(up[0]);
      };
      $('input[type=file]', m.el)?.addEventListener('change', (e) => { add([...e.target.files]); e.target.value = ''; });
      if (state.user.can.upload) dropzone(grid, add);
      load(true);
    });
  }

  // ---------- 本文エディター ----------
  // 貼り付けたときに残す要素と属性（Word・Google ドキュメントの余計な装飾を落とす）
  const PASTE_KEEP = { P: [], H2: [], H3: [], H4: [], STRONG: [], B: [], EM: [], I: [], U: [], UL: [], OL: [], LI: [], A: ['href'], BR: [], BLOCKQUOTE: [], IMG: ['src', 'alt'], TABLE: [], THEAD: [], TBODY: [], TR: [], TH: [], TD: [], FIGURE: [], FIGCAPTION: [] };
  function cleanPaste(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const walk = (node) => {
      for (const el of [...node.children]) {
        walk(el);
        if (!PASTE_KEEP[el.tagName]) {
          if (['SCRIPT', 'STYLE', 'META', 'LINK', 'TITLE', 'IFRAME', 'OBJECT'].includes(el.tagName)) el.remove();
          else el.replaceWith(...el.childNodes);
          continue;
        }
        for (const a of [...el.attributes]) if (!PASTE_KEEP[el.tagName].includes(a.name)) el.removeAttribute(a.name);
        if (el.tagName === 'A' && !/^(https?:|mailto:|\/|#)/i.test(el.getAttribute('href') || '')) el.removeAttribute('href');
        if (el.tagName === 'IMG' && !/^https?:/i.test(el.getAttribute('src') || '')) el.remove();
      }
    };
    walk(doc.body);
    return doc.body.innerHTML.replace(/<!--[\s\S]*?-->/g, '');
  }

  function figureHtml(m, { size = 'large' } = {}) {
    const src = m.media_details?.sizes?.[size]?.source_url || m.source_url;
    const w = m.media_details?.sizes?.[size]?.width || m.media_details?.width || '';
    const h = m.media_details?.sizes?.[size]?.height || m.media_details?.height || '';
    return `<figure class="wp-block-image size-${size}"><img src="${esc(src)}" alt="${esc(m.alt_text || '')}" class="wp-image-${m.id}"${w ? ` width="${w}" height="${h}"` : ''}></figure><p><br></p>`;
  }

  function editorBlock(initial) {
    return `
      <div class="editor" data-editor>
        <div class="toolbar" role="toolbar" aria-label="書式">
          <select data-block aria-label="段落の種類"><option value="p">本文</option><option value="h2">大見出し</option><option value="h3">中見出し</option><option value="h4">小見出し</option></select>
          <span class="sep"></span>
          <button type="button" data-cmd="bold" title="太字（Ctrl+B）" aria-label="太字"><b>B</b></button>
          <button type="button" data-cmd="italic" title="斜体（Ctrl+I）" aria-label="斜体"><i>I</i></button>
          <button type="button" data-cmd="underline" title="下線" aria-label="下線"><u>U</u></button>
          <span class="sep"></span>
          <button type="button" data-cmd="insertUnorderedList" title="箇条書き" aria-label="箇条書き">${icon('ul')}</button>
          <button type="button" data-cmd="insertOrderedList" title="番号付きリスト" aria-label="番号付きリスト">${icon('ol')}</button>
          <button type="button" data-quote title="引用" aria-label="引用">${icon('quote')}</button>
          <button type="button" data-cmd="insertHorizontalRule" title="区切り線" aria-label="区切り線">${icon('hr')}</button>
          <span class="sep"></span>
          <button type="button" data-link title="リンク" aria-label="リンク">${icon('link')}</button>
          <button type="button" data-image class="wide" title="画像を入れる">${icon('img')}<span>画像</span></button>
          <span class="sep"></span>
          <button type="button" data-cmd="undo" title="元に戻す（Ctrl+Z）" aria-label="元に戻す">${icon('undo')}</button>
          <button type="button" data-cmd="redo" title="やり直す" aria-label="やり直す">${icon('redo')}</button>
          <span class="grow"></span>
          <button type="button" data-html class="wide" title="HTML で直接編集" aria-pressed="false">${icon('code')}<span>HTML</span></button>
        </div>
        <div class="img-bar" data-imgbar hidden>
          <span>選択中の画像：</span>
          <button type="button" class="btn small" data-img-swap>${icon('swap')}<span>差し替える</span></button>
          <button type="button" class="btn small ghost" data-img-alt>説明文（alt）</button>
          <button type="button" class="btn small ghost danger-text" data-img-del>${icon('trash')}<span>削除</span></button>
        </div>
        <div class="content-edit article-preview" contenteditable="true" data-content role="textbox" aria-multiline="true" aria-label="本文" data-ph="ここに本文を書きます。見出し・画像・リンクは上のボタンから入れられます。">${initial}</div>
        <textarea class="html-edit" data-source hidden spellcheck="false" aria-label="本文の HTML"></textarea>
        <div class="editor-foot"><span data-wc></span><span class="hint">画像はクリックすると差し替え・削除できます</span></div>
      </div>`;
  }

  // 前後の空白を飛ばして、隣のノード（ブロックエディターのコメントなど）を探す
  const sib = (n, dir) => { let x = n?.[dir]; while (x && x.nodeType === 3 && !x.data.trim()) x = x[dir]; return x; };

  function setupEditor(root, onChange) {
    const ed = $('[data-content]', root);
    const src = $('[data-source]', root);
    const bar = $('[data-imgbar]', root);
    const blockSel = $('[data-block]', root);
    let selImg = null;
    let htmlMode = false;
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { /* 古いブラウザ */ }

    const words = () => { const n = (htmlMode ? stripTags(src.value) : ed.innerText).replace(/\s/g, '').length; $('[data-wc]', root).textContent = `${n.toLocaleString()} 文字・読了 約 ${Math.max(1, Math.round(n / 500))} 分`; };
    const changed = () => { words(); onChange(); };
    const exec = (cmd, val = null) => { ed.focus(); document.execCommand(cmd, false, val); changed(); };
    const selectImg = (img) => {
      $$('img.is-selected', ed).forEach((i) => i.classList.remove('is-selected'));
      selImg = img;
      if (img) img.classList.add('is-selected');
      bar.hidden = !img;
    };
    const clean = (html) => html.replace(/\s*class="is-selected"/g, '').replace(/\s+is-selected/g, '');
    const getHtml = () => (htmlMode ? src.value : clean(ed.innerHTML)).replace(/<p><br><\/p>\s*$/, '').trim();

    // 範囲選択を覚えておく（ダイアログを開くと消えるため）
    let saved = null;
    const saveRange = () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); };
    const restoreRange = () => { ed.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } };
    document.addEventListener('selectionchange', () => {
      if (!document.contains(ed)) return;
      saveRange();
      const s = getSelection();
      if (!s.rangeCount || !ed.contains(s.anchorNode)) return;
      let n = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement;
      while (n && n !== ed && !/^(P|H2|H3|H4)$/.test(n.tagName)) n = n.parentElement;
      blockSel.value = n && n !== ed ? n.tagName.toLowerCase() : 'p';
    });

    ed.addEventListener('input', changed);
    ed.addEventListener('click', (e) => { selectImg(e.target.tagName === 'IMG' ? e.target : null); });
    ed.addEventListener('keydown', (e) => {
      if (selImg && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); removeImg(); }
    });
    ed.addEventListener('paste', (e) => {
      const html = e.clipboardData?.getData('text/html');
      const txt = e.clipboardData?.getData('text/plain');
      e.preventDefault();
      if (html) document.execCommand('insertHTML', false, cleanPaste(html));
      else if (txt) document.execCommand('insertHTML', false, txt.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join(''));
      changed();
    });
    ed.addEventListener('drop', (e) => {
      const fs = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith('image/'));
      if (!fs.length || !state.user.can.upload) return;
      e.preventDefault();
      const range = document.caretRangeFromPoint?.(e.clientX, e.clientY);
      uploadFiles(fs).then((up) => {
        if (!up.length) return;
        ed.focus();
        if (range) { const s = getSelection(); s.removeAllRanges(); s.addRange(range); }
        document.execCommand('insertHTML', false, up.map((m) => figureHtml(m)).join(''));
        changed();
      });
    });

    blockSel.addEventListener('change', () => exec('formatBlock', `<${blockSel.value}>`));
    $$('[data-cmd]', root).forEach((b) => b.addEventListener('mousedown', (e) => { e.preventDefault(); exec(b.dataset.cmd); }));
    $('[data-quote]', root).addEventListener('mousedown', (e) => {
      e.preventDefault();
      const s = getSelection();
      let n = s.anchorNode?.nodeType === 1 ? s.anchorNode : s.anchorNode?.parentElement;
      while (n && n !== ed && n.tagName !== 'BLOCKQUOTE') n = n.parentElement;
      exec('formatBlock', n && n !== ed ? '<p>' : '<blockquote>');
    });
    $('[data-link]', root).addEventListener('mousedown', async (e) => {
      e.preventDefault();
      saveRange();
      const s = getSelection();
      let a = s.anchorNode?.nodeType === 1 ? s.anchorNode : s.anchorNode?.parentElement;
      while (a && a !== ed && a.tagName !== 'A') a = a.parentElement;
      const cur = a && a !== ed ? a.getAttribute('href') : '';
      const m = modal(`<h2 class="modal-title">リンク</h2>
        <label class="field"><span>リンク先の URL</span><input data-url value="${esc(cur)}" placeholder="https://globalnightguide.com/…" autofocus></label>
        ${s.isCollapsed && !cur ? `<label class="field"><span>表示する文字</span><input data-text placeholder="例：詳しくはこちら"></label>` : ''}
        <label class="check"><input type="checkbox" data-blank> 新しいタブで開く</label>
        <div class="modal-actions">${cur ? '<button class="btn ghost danger-text" data-unlink>リンクを外す</button>' : ''}<span class="grow"></span><button class="btn ghost" data-close>キャンセル</button><button class="btn primary" data-ok>入れる</button></div>`, { label: 'リンク' });
      $('[data-ok]', m.el).onclick = () => {
        const url = $('[data-url]', m.el).value.trim();
        if (!url) return;
        if (!/^(https?:\/\/|mailto:|\/|#)/i.test(url)) { toast('URL は https:// から始めてください。', 'error'); return; }
        const text = $('[data-text]', m.el)?.value.trim();
        const blank = $('[data-blank]', m.el).checked;
        m.close(); restoreRange();
        if (text) document.execCommand('insertHTML', false, `<a href="${esc(url)}"${blank ? ' target="_blank" rel="noopener"' : ''}>${esc(text)}</a>`);
        else {
          document.execCommand('createLink', false, url);
          if (blank) { const sel = getSelection(); let el = sel.anchorNode?.parentElement; while (el && el !== ed && el.tagName !== 'A') el = el.parentElement; if (el && el.tagName === 'A') { el.target = '_blank'; el.rel = 'noopener'; } }
        }
        changed();
      };
      $('[data-unlink]', m.el)?.addEventListener('click', () => { m.close(); restoreRange(); if (a && a !== ed) { a.replaceWith(...a.childNodes); } changed(); });
      $('[data-url]', m.el).addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); $('[data-ok]', m.el).click(); } });
    });
    $('[data-image]', root).addEventListener('mousedown', async (e) => {
      e.preventDefault();
      saveRange();
      const mItem = await pickMedia({ title: '本文に入れる画像' });
      if (!mItem) return;
      restoreRange();
      if (!saved) { const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
      document.execCommand('insertHTML', false, figureHtml(mItem));
      changed();
    });

    // 画像の差し替え・説明文・削除
    $('[data-img-swap]', root).addEventListener('click', async () => {
      if (!selImg) return;
      const img = selImg;
      const curId = Number((img.className.match(/wp-image-(\d+)/) || [])[1] || 0);
      const mItem = await pickMedia({ title: '差し替える画像を選ぶ', current: curId });
      if (!mItem) return;
      const sizeCls = (img.closest('figure')?.className.match(/size-(\w+)/) || [, 'large'])[1];
      const sz = mItem.media_details?.sizes?.[sizeCls] || mItem.media_details?.sizes?.large;
      img.src = sz?.source_url || mItem.source_url;
      img.removeAttribute('srcset'); img.removeAttribute('sizes'); img.removeAttribute('data-src'); img.removeAttribute('data-srcset');
      if (sz?.width || mItem.media_details?.width) { img.setAttribute('width', sz?.width || mItem.media_details.width); img.setAttribute('height', sz?.height || mItem.media_details.height); }
      img.className = img.className.replace(/wp-image-\d+/, '').trim() + ` wp-image-${mItem.id}`;
      img.alt = mItem.alt_text || img.alt || '';
      const a = img.closest('a');
      if (a && /\.(jpe?g|png|webp|gif)(\?|$)/i.test(a.getAttribute('href') || '')) a.href = mItem.source_url;
      // ブロックエディターの属性（id）も合わせる
      const fig = img.closest('figure');
      const prev = sib(fig, 'previousSibling');
      if (prev && prev.nodeType === 8 && /wp:image/.test(prev.data)) prev.data = prev.data.replace(/"id":\d+/, `"id":${mItem.id}`);
      selectImg(img);
      changed();
      toast('画像を差し替えました。保存すると反映されます。');
    });
    $('[data-img-alt]', root).addEventListener('click', () => {
      if (!selImg) return;
      const img = selImg;
      const m = modal(`<h2 class="modal-title">画像の説明文（alt）</h2><p class="modal-text">目の不自由な方の読み上げや検索エンジンに使われます。写っているものを短く書いてください。</p>
        <label class="field"><span>説明文</span><input data-alt value="${esc(img.alt)}" placeholder="例：バンコクの夜景" autofocus></label>
        <div class="modal-actions"><button class="btn ghost" data-close>キャンセル</button><button class="btn primary" data-ok>決定</button></div>`, { label: '説明文' });
      $('[data-ok]', m.el).onclick = () => { img.alt = $('[data-alt]', m.el).value.trim(); m.close(); changed(); };
    });
    const removeImg = () => {
      if (!selImg) return;
      const fig = selImg.closest('figure');
      const target = fig && ed.contains(fig) ? fig : (selImg.closest('a') || selImg);
      const prev = sib(target, 'previousSibling'), next = sib(target, 'nextSibling');
      if (prev?.nodeType === 8 && /wp:image/.test(prev.data)) prev.remove();
      if (next?.nodeType === 8 && /\/wp:image/.test(next.data)) next.remove();
      target.remove();
      selectImg(null);
      changed();
    };
    $('[data-img-del]', root).addEventListener('click', removeImg);

    // HTML で編集
    const htmlBtn = $('[data-html]', root);
    htmlBtn.addEventListener('click', () => {
      htmlMode = !htmlMode;
      htmlBtn.setAttribute('aria-pressed', htmlMode);
      htmlBtn.classList.toggle('on', htmlMode);
      if (htmlMode) { selectImg(null); src.value = clean(ed.innerHTML); src.style.height = Math.max(420, ed.offsetHeight) + 'px'; }
      else ed.innerHTML = src.value;
      ed.hidden = htmlMode; src.hidden = !htmlMode;
      $$('.toolbar button:not([data-html]), .toolbar select', root).forEach((b) => { b.disabled = htmlMode; });
      words();
    });
    src.addEventListener('input', changed);
    words();
    return { getHtml };
  }

  // ---------- 記事の編集 ----------
  const backupKey = (type, id) => `gng-admin:backup:${type}:${id || 'new'}`;

  async function editView(type, id) {
    const T = TYPES[type];
    const isNew = !id;
    shell(type, `<div class="loading-block">読み込み中…</div>`);
    let post = { id: 0, status: 'draft', title: { raw: '' }, content: { raw: '' }, excerpt: { raw: '' }, categories: [], tags: [], featured_media: 0, slug: '', date: null, link: '' };
    let fm = null;
    try {
      if (!isNew) {
        const r = await wp(`/wp/v2/${type}/${id}`, { params: { context: 'edit', _embed: 'wp:featuredmedia' } });
        post = r.data;
        fm = post._embedded?.['wp:featuredmedia']?.[0] || null;
        if (fm && fm.code) fm = null;
      }
    } catch (e) {
      if (e.status === 401) return;
      $('#main').innerHTML = `<div class="empty error"><p>${esc(e.message)}</p><a class="btn" href="#/${type}">一覧に戻る</a></div>`;
      return;
    }
    const cats = type === 'posts' ? await loadCats().catch(() => []) : [];
    const tags = type === 'posts' && post.tags?.length ? await tagNames(post.tags).catch(() => []) : [];
    const can = state.user.can;
    const orig = { status: post.status };

    $('#main').innerHTML = `
      <div class="edit-head">
        <a class="btn ghost small" href="#/${type}" data-back>${icon('back')}<span>${T.many}の一覧</span></a>
        <div class="edit-state">${isNew ? `<span class="badge muted">新規</span>` : badge(post.status)}<span class="saved" data-saved>${isNew ? 'まだ保存していません' : '最終更新 ' + fmtDate(post.modified)}</span></div>
      </div>
      <div class="restore" data-restore hidden></div>
      <div class="edit-grid">
        <section class="edit-main">
          <textarea class="title-input" data-title rows="1" placeholder="タイトルを入力" aria-label="タイトル">${esc(post.title?.raw ?? decode(post.title?.rendered))}</textarea>
          ${editorBlock(post.content?.raw ?? post.content?.rendered ?? '')}
        </section>
        <aside class="edit-side">
          <div class="panel">
            <h3>公開</h3>
            <dl class="kv">
              <dt>状態</dt><dd data-status-label>${isNew ? '新規（未保存）' : esc(STATUS[post.status]?.label || post.status)}</dd>
              ${!isNew && post.status === 'publish' && post.link ? `<dt>サイト</dt><dd><a href="${esc(sitePath(post.link))}" target="_blank" rel="noopener">サイトで見る ${icon('ext')}</a></dd>` : ''}
            </dl>
            <label class="field small"><span>公開日時 <em>（未来にすると予約投稿）</em></span><input type="datetime-local" data-date value="${esc(toLocalInput(post.status === 'draft' && !post.date_gmt ? '' : post.date))}"></label>
            <div class="actions-stack">
              ${can.publish
                ? `<button class="btn primary block" data-save="publish">${icon('globe')}<span>${post.status === 'publish' ? '更新して公開' : post.status === 'future' ? '予約を更新' : '公開する'}</span></button>`
                : `<button class="btn primary block" data-save="pending">${icon('check')}<span>レビュー待ちで送る</span></button>`}
              <button class="btn block" data-save="draft">${post.status === 'publish' || post.status === 'future' ? '非公開にして下書きへ戻す' : '下書き保存'}</button>
              <button class="btn ghost block" data-preview>${icon('eye')}<span>プレビュー</span></button>
              ${!isNew && post.status !== 'trash' ? `<button class="btn ghost block danger-text" data-trash>${icon('trash')}<span>ゴミ箱へ移動</span></button>` : ''}
              ${post.status === 'trash' ? `<button class="btn ghost block" data-save="draft">ゴミ箱から戻す（下書き）</button>` : ''}
            </div>
            <p class="note">${state.deploy ? '公開・更新すると、公開サイトへの反映が自動で始まります（3〜5 分）。' : '公開サイトへの反映は Vercel で再デプロイが必要です。'}</p>
          </div>
          <div class="panel">
            <h3>アイキャッチ画像</h3>
            <div class="fm" data-fm></div>
          </div>
          ${type === 'posts' ? `
          <div class="panel">
            <h3>カテゴリ</h3>
            ${cats.length > 12 ? `<label class="search small">${icon('search')}<input type="search" data-catq placeholder="カテゴリを探す"></label>` : ''}
            <div class="cats" data-cats>${cats.map((c) => `<label class="check" style="--d:${c.depth}" data-cname="${esc(c.name)}"><input type="checkbox" value="${c.id}" ${post.categories?.includes(c.id) ? 'checked' : ''}> ${esc(c.name)}</label>`).join('') || '<p class="note">カテゴリを読み込めませんでした。</p>'}</div>
          </div>
          <div class="panel">
            <h3>タグ</h3>
            <label class="field small"><span>読点（、）かカンマで区切る</span><input data-tags value="${esc(tags.join('、'))}" placeholder="例：バンコク、ゴーゴーバー"></label>
          </div>` : ''}
          <div class="panel">
            <h3>抜粋 <em>（一覧や検索結果に出る紹介文）</em></h3>
            <textarea class="field-area" data-excerpt rows="4" placeholder="空なら本文の最初の文が使われます">${esc(post.excerpt?.raw ?? stripTags(post.excerpt?.rendered))}</textarea>
          </div>
          <details class="panel adv">
            <summary>詳しい設定</summary>
            <label class="field small"><span>URL（スラッグ）</span><input data-slug value="${esc(decodeURIComponent(post.slug || ''))}" placeholder="空なら自動で決まります"></label>
            ${post.link ? `<p class="note">今の URL：${esc(sitePath(post.link))}</p>` : ''}
            <p class="note">公開中の記事の URL を変えると、外部からのリンクが切れることがあります。</p>
          </details>
        </aside>
      </div>`;

    const titleEl = $('[data-title]');
    const autosize = () => { titleEl.style.height = 'auto'; titleEl.style.height = titleEl.scrollHeight + 'px'; };
    autosize();
    titleEl.addEventListener('input', autosize);
    titleEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('[data-content]').focus(); } });

    let featured = post.featured_media || 0;
    const renderFm = () => {
      const box = $('[data-fm]');
      box.innerHTML = featured && fm
        ? `<img src="${esc(mediaLarge(fm))}" alt="${esc(fm.alt_text || '')}"><div class="fm-actions"><button class="btn small" data-fm-pick>${icon('swap')}<span>差し替える</span></button><button class="btn small ghost danger-text" data-fm-del>外す</button></div>`
        : `<button class="fm-empty" data-fm-pick>${icon('img')}<span>画像を選ぶ</span><small>一覧・SNS で表示されます（横長がおすすめ）</small></button>`;
      $('[data-fm-pick]', box).onclick = async () => {
        const m = await pickMedia({ title: 'アイキャッチ画像を選ぶ', current: featured });
        if (m) { featured = m.id; fm = m; renderFm(); markDirty(); }
      };
      const del = $('[data-fm-del]', box);
      if (del) del.onclick = () => { featured = 0; fm = null; renderFm(); markDirty(); };
    };
    renderFm();
    if (state.user.can.upload) dropzone($('[data-fm]'), async (files) => { const up = await uploadFiles(files.slice(0, 1)); if (up[0]) { featured = up[0].id; fm = up[0]; renderFm(); markDirty(); } });

    const markDirty = () => { state.dirty = true; $('[data-saved]').textContent = '保存していない変更があります'; $('[data-saved]').classList.add('warn'); backup(); };
    const editor = setupEditor($('[data-editor]'), markDirty);
    titleEl.addEventListener('input', markDirty);
    $$('[data-excerpt], [data-tags], [data-slug], [data-date]').forEach((el) => el.addEventListener('input', markDirty));
    $('[data-cats]')?.addEventListener('change', markDirty);
    $('[data-catq]')?.addEventListener('input', (e) => { const q = e.target.value.trim(); $$('[data-cats] .check').forEach((l) => { l.hidden = q && !l.dataset.cname.includes(q); }); });

    // ブラウザに一時保存（閉じてしまったときの保険）
    const key = backupKey(type, post.id);
    const snapshot = () => ({ title: titleEl.value, content: editor.getHtml(), excerpt: $('[data-excerpt]').value, t: Date.now() });
    const backup = debounce(() => { try { localStorage.setItem(key, JSON.stringify(snapshot())); } catch { /* 容量不足 */ } }, 800);
    try {
      const b = JSON.parse(localStorage.getItem(key) || 'null');
      const serverT = post.modified_gmt ? Date.parse(post.modified_gmt + 'Z') : 0;
      if (b && b.t > serverT && (b.content !== (post.content?.raw || '').trim() || b.title !== (post.title?.raw || ''))) {
        const box = $('[data-restore]');
        box.hidden = false;
        box.innerHTML = `<span>${fmtDate(new Date(b.t).toISOString())} に書きかけた内容が残っています。</span><button class="btn small primary" data-r-yes>復元する</button><button class="btn small ghost" data-r-no>捨てる</button>`;
        $('[data-r-yes]', box).onclick = () => { titleEl.value = b.title; autosize(); $('[data-content]').innerHTML = b.content; $('[data-excerpt]').value = b.excerpt; box.hidden = true; markDirty(); };
        $('[data-r-no]', box).onclick = () => { localStorage.removeItem(key); box.hidden = true; };
      }
    } catch { /* 読めない */ }

    // 保存
    let saving = false;
    async function save(status) {
      if (saving) return;
      const title = titleEl.value.trim();
      const content = editor.getHtml();
      if (status !== 'draft' && !title) { toast('タイトルを入力してください。', 'error'); titleEl.focus(); return; }
      if ((status === 'publish' || status === 'pending') && !stripTags(content) && !/<img/i.test(content)) { toast('本文が空です。', 'error'); return; }
      const dateVal = $('[data-date]').value;
      const future = dateVal && new Date(dateVal) > new Date();
      if (status === 'publish' && orig.status !== 'publish' && !future && !(await confirmBox(`この${T.one}を公開しますか？`, 'すぐに公開サイトに載ります。', { ok: '公開する' }))) return;
      if (status === 'draft' && (orig.status === 'publish' || orig.status === 'future') && !(await confirmBox('公開をやめて下書きに戻しますか？', '公開サイトからこの記事が消えます。', { ok: '下書きに戻す', danger: true }))) return;
      saving = true;
      $$('[data-save]').forEach((b) => { b.disabled = true; });
      $('[data-saved]').textContent = '保存しています…';
      const body = { title, content, excerpt: $('[data-excerpt]').value.trim(), status, featured_media: featured };
      if (dateVal) body.date = dateVal.length === 16 ? dateVal + ':00' : dateVal;
      else if (status === 'publish' && orig.status !== 'publish') body.date = null;
      const slug = $('[data-slug]').value.trim();
      if (slug !== decodeURIComponent(post.slug || '')) body.slug = slug;
      try {
        if (type === 'posts') {
          body.categories = $$('[data-cats] input:checked').map((i) => Number(i.value));
          body.tags = await tagIds([...new Set($('[data-tags]').value.split(/[、,，]/).map((s) => s.trim()).filter(Boolean))]);
        }
        const r = await wp(`/wp/v2/${type}${post.id ? '/' + post.id : ''}`, { method: 'POST', body });
        const saved = r.data;
        state.dirty = false;
        try { localStorage.removeItem(key); localStorage.removeItem(backupKey(type, 0)); } catch { /* 無視 */ }
        const msg = { publish: '公開しました。', future: `予約しました（${fmtDate(saved.date)} に公開）。`, draft: '下書きを保存しました。', pending: 'レビュー待ちで送りました。', private: '保存しました。' }[saved.status] || '保存しました。';
        toast(msg);
        const affectsSite = saved.status === 'publish' || orig.status === 'publish';
        if (affectsSite && state.deploy) deploy({ auto: true });
        if (saved.status === 'future' && state.deploy) toast('予約投稿は、公開時刻を過ぎたあとに「サイトに反映」を押すと公開サイトに載ります。', 'ok', 8000);
        if (isNew) location.replace(`#/${type}/${saved.id}`);
        else editView(type, saved.id);
      } catch (e) {
        if (e.status !== 401) toast(e.message, 'error', 8000);
        $('[data-saved]').textContent = '保存できませんでした';
      } finally {
        saving = false;
        $$('[data-save]').forEach((b) => { b.disabled = false; });
      }
    }
    $$('[data-save]').forEach((b) => b.addEventListener('click', () => save(b.dataset.save)));
    document.onkeydown = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's' && $('[data-editor]')) { e.preventDefault(); save(orig.status === 'publish' && can.publish ? 'publish' : (orig.status === 'pending' ? 'pending' : 'draft')); } };

    $('[data-trash]')?.addEventListener('click', async () => {
      if (!(await confirmBox('ゴミ箱へ移動しますか？', `${T.one}はゴミ箱に入ります。WordPress のゴミ箱から 30 日以内なら戻せます。`, { ok: 'ゴミ箱へ', danger: true }))) return;
      try {
        await wp(`/wp/v2/${type}/${post.id}`, { method: 'DELETE' });
        state.dirty = false;
        toast('ゴミ箱へ移動しました。');
        if (orig.status === 'publish' && state.deploy) deploy({ auto: true });
        location.hash = `#/${type}`;
      } catch (e) { toast(e.message, 'error'); }
    });

    $('[data-preview]').addEventListener('click', () => {
      const cn = type === 'posts' ? $$('[data-cats] input:checked').map((i) => cats.find((c) => c.id === Number(i.value))?.name).filter(Boolean) : [];
      modal(`<div class="modal-head"><h2 class="modal-title">プレビュー <em>（実際の表示とは少し異なります）</em></h2><button class="btn icon-only ghost" data-close aria-label="閉じる">${icon('x')}</button></div>
        <article class="preview-doc">
          ${cn.length ? `<p class="pv-cat">${esc(cn.join(' / '))}</p>` : ''}
          <h1>${esc(titleEl.value || '（タイトルなし）')}</h1>
          ${fm && featured ? `<img class="pv-hero" src="${esc(mediaLarge(fm))}" alt="">` : ''}
          <div class="article-preview">${editor.getHtml()}</div>
        </article>`, { wide: true, label: 'プレビュー' });
    });
  }

  // ---------- 画像の管理 ----------
  async function mediaView() {
    let page = 1, search = '';
    shell('media', `
      <div class="page-head">
        <div><h1>画像</h1><p class="sub">アップロード済みの画像。クリックで説明文の変更・URL のコピー・削除ができます。</p></div>
        <label class="btn primary upload-btn">${icon('upload')}<span>画像を追加</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden data-file></label>
      </div>
      <div class="filters"><div class="filter-row"><label class="search">${icon('search')}<input type="search" data-q placeholder="画像を検索"></label><span class="progress" data-prog></span></div></div>
      <div class="drop-hint drop" data-drop>ここに画像をドラッグしても追加できます</div>
      <div class="media-grid" data-grid><div class="skeleton-grid">${'<div class="sk"></div>'.repeat(18)}</div></div>
      <div class="pager"><button class="btn ghost" data-more hidden>もっと見る</button></div>`);
    const grid = $('[data-grid]');
    const items = new Map();
    const card = (m) => `<button type="button" class="pick" data-id="${m.id}"><img src="${esc(mediaThumb(m))}" alt="${esc(m.alt_text || '')}" loading="lazy"><span class="cap">${esc(decode(m.title?.rendered || ''))}</span></button>`;
    const bind = () => $$('.pick', grid).forEach((b) => { b.onclick = () => detail(items.get(Number(b.dataset.id))); });
    async function load(reset) {
      if (reset) page = 1;
      try {
        const params = { media_type: 'image', per_page: 48, page, _fields: 'id,title,alt_text,source_url,media_details,date,post,link' };
        if (search) params.search = search;
        const r = await wp('/wp/v2/media', { params });
        r.data.forEach((m) => items.set(m.id, m));
        if (reset) grid.innerHTML = r.data.map(card).join('') || '<p class="empty-inline">画像がありません。</p>';
        else grid.insertAdjacentHTML('beforeend', r.data.map(card).join(''));
        $('[data-more]').hidden = page >= r.pages;
        bind();
      } catch (e) { if (e.status !== 401) grid.innerHTML = `<p class="empty-inline">${esc(e.message)}</p>`; }
    }
    const add = async (files) => {
      const up = await uploadFiles(files, (t) => { $('[data-prog]').textContent = t; });
      if (!up.length) return;
      if (grid.querySelector('.empty-inline')) grid.innerHTML = '';
      up.forEach((m) => items.set(m.id, m));
      grid.insertAdjacentHTML('afterbegin', up.map(card).join(''));
      bind();
    };
    $('[data-file]').addEventListener('change', (e) => { add([...e.target.files]); e.target.value = ''; });
    dropzone($('[data-drop]'), add);
    dropzone(grid, add);
    $('[data-q]').addEventListener('input', debounce((e) => { search = e.target.value.trim(); load(true); }, 350));
    $('[data-more]').addEventListener('click', () => { page++; load(false); });

    function detail(m) {
      const d = m.media_details || {};
      const md = modal(`<div class="modal-head"><h2 class="modal-title">${esc(decode(m.title?.rendered || '') || '画像')}</h2><button class="btn icon-only ghost" data-close aria-label="閉じる">${icon('x')}</button></div>
        <div class="media-detail">
          <img src="${esc(mediaLarge(m))}" alt="${esc(m.alt_text || '')}">
          <div>
            <dl class="kv"><dt>大きさ</dt><dd>${d.width ? `${d.width} × ${d.height}` : '—'}</dd><dt>追加日</dt><dd>${fmtDate(m.date)}</dd></dl>
            <label class="field small"><span>説明文（alt）</span><input data-alt value="${esc(m.alt_text || '')}" placeholder="写っているものを短く"></label>
            <label class="field small"><span>画像の URL</span><input readonly value="${esc(m.source_url)}" data-url></label>
            <div class="actions-stack">
              <button class="btn primary" data-save-alt>説明文を保存</button>
              <button class="btn ghost" data-copy>URL をコピー</button>
              <button class="btn ghost danger-text" data-del>${icon('trash')}<span>この画像を削除</span></button>
            </div>
            <p class="note">記事で使っている画像を削除すると、その記事では画像が表示されなくなります。</p>
          </div>
        </div>`, { wide: true, label: '画像の詳細' });
      $('[data-save-alt]', md.el).onclick = async () => {
        try { const r = await wp(`/wp/v2/media/${m.id}`, { method: 'POST', body: { alt_text: $('[data-alt]', md.el).value.trim() } }); items.set(m.id, { ...m, ...r.data }); toast('説明文を保存しました。'); md.close(); } catch (e) { toast(e.message, 'error'); }
      };
      $('[data-copy]', md.el).onclick = async () => { try { await navigator.clipboard.writeText(m.source_url); toast('URL をコピーしました。'); } catch { $('[data-url]', md.el).select(); } };
      $('[data-del]', md.el).onclick = async () => {
        md.close();
        if (!(await confirmBox('この画像を削除しますか？', '画像は完全に削除され、元に戻せません。', { ok: '削除する', danger: true }))) return;
        try { await wp(`/wp/v2/media/${m.id}`, { method: 'DELETE', params: { force: 'true' } }); grid.querySelector(`[data-id="${m.id}"]`)?.remove(); items.delete(m.id); toast('画像を削除しました。'); } catch (e) { toast(e.message, 'error'); }
      };
    }
    load(true);
  }

  // ---------- 画面の切り替え ----------
  let lastHash = location.hash;
  async function route() {
    if (!state.user) {
      try { const { data } = await call('me'); Object.assign(state, { user: data.user, deploy: data.deploy, origin: data.origin }); }
      catch (e) { if (e.status !== 401) { showLogin(e.message); } else if (!$('#login-form')) showLogin(); return; }
    }
    document.onkeydown = null;
    const [, type = 'posts', id] = (location.hash.match(/^#\/(posts|pages|media)(?:\/(\w+))?/) || []);
    lastHash = location.hash;
    window.scrollTo(0, 0);
    if (type === 'media') return mediaView();
    if (type === 'pages' && !state.user.can.pages) { location.hash = '#/posts'; return; }
    if (id) return editView(type, id === 'new' ? null : Number(id));
    return listView(type);
  }

  window.addEventListener('hashchange', async () => {
    if (state.dirty && location.hash !== lastHash) {
      const target = location.hash;
      history.replaceState(null, '', lastHash);
      if (!(await confirmBox('保存していない変更があります', 'このページを離れると、保存していない変更は消えます（書きかけの内容はこのブラウザに一時保存されています）。', { ok: '移動する', danger: true }))) return;
      state.dirty = false;
      location.hash = target;
      return;
    }
    route();
  });
  window.addEventListener('beforeunload', (e) => { if (state.dirty) { e.preventDefault(); e.returnValue = ''; } });
  setInterval(renderDeploy, 30000);
  route();
})();
