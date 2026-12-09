// テスト用の小さな WordPress（REST API の一部だけ）。fetch と同じ形で呼べる。
// 管理ページのテストと、手元での確認（scripts/admin-dev.mjs の WP_MOCK=1）で使う。
export function createMockWp({ origin = 'https://wp.test', users = null } = {}) {
  const now = () => new Date().toISOString().slice(0, 19);
  const db = {
    users: users || [
      { id: 1, name: '編集部', login: 'editor', pass: 'abcd efgh ijkl mnop qrst uvwx', roles: ['editor'], caps: { edit_posts: true, publish_posts: true, edit_pages: true, edit_others_posts: true, upload_files: true, manage_categories: true } },
      { id: 2, name: 'ライター', login: 'writer', pass: 'writerpass', roles: ['contributor'], caps: { edit_posts: true } },
      { id: 3, name: '購読者', login: 'reader', pass: 'readerpass', roles: ['subscriber'], caps: { read: true } },
    ],
    categories: [
      { id: 1, name: '未分類', parent: 0, count: 0 },
      { id: 2, name: '海外風俗', parent: 0, count: 3 },
      { id: 3, name: 'タイ風俗', parent: 2, count: 2 },
      { id: 4, name: '韓国風俗', parent: 2, count: 1 },
      { id: 5, name: '国内風俗', parent: 0, count: 1 },
      { id: 6, name: 'キャバクラ', parent: 5, count: 0 },
    ],
    tags: [{ id: 50, name: 'バンコク' }],
    media: [],
    posts: [],
    pages: [],
    seq: 1000,
    files: new Map(),
    log: [],
  };
  // 見た目の確認用に、色の違うグラデーションの SVG を返す
  const art = (a, b) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="160" height="90" fill="url(#g)"/><circle cx="118" cy="30" r="12" fill="#fff" opacity=".35"/><path d="M0 90 30 55 55 75 90 40 160 90z" fill="#000" opacity=".3"/></svg>`);
  const PALETTE = [['#1d2b64', '#f8cdda'], ['#42275a', '#734b6d'], ['#0f2027', '#2c5364'], ['#b24592', '#f15f79'], ['#c79081', '#dfa579']];
  const addMedia = (title, w = 1600, h = 900) => {
    const id = ++db.seq;
    const url = `${origin}/wp-content/uploads/2026/12/${encodeURIComponent(title)}-${id}.svg`;
    const [a, b] = PALETTE[id % PALETTE.length];
    db.files.set(new URL(url).pathname, { body: art(a, b), type: 'image/svg+xml' });
    const sizes = {};
    for (const [n, sw] of [['thumbnail', 150], ['medium', 300], ['large', 1024]]) sizes[n] = { source_url: url, width: sw, height: Math.round((sw * h) / w) };
    const m = { id, date: now(), title: { rendered: title, raw: title }, alt_text: '', source_url: url, media_type: 'image', mime_type: 'image/png', media_details: { width: w, height: h, sizes }, post: null, link: url };
    db.media.unshift(m);
    return m;
  };
  const m1 = addMedia('bangkok-night');
  const m2 = addMedia('seoul-bar');
  addMedia('tokyo-street');
  const addPost = (type, o) => {
    const id = ++db.seq;
    const p = { id, type: type === 'posts' ? 'post' : 'page', status: 'publish', slug: `p${id}`, date: '2026-11-20T10:00:00', date_gmt: '2026-11-20T01:00:00', modified: '2026-11-21T10:00:00', modified_gmt: '2026-11-21T01:00:00', author: 1, categories: [], tags: [], featured_media: 0, excerpt: { raw: '' }, ...o };
    p.title = { raw: o.title, rendered: o.title };
    p.content = { raw: o.content || '', rendered: o.content || '' };
    p.link = `${origin}/${id}/`;
    db[type].unshift(p);
    return p;
  };
  addPost('posts', { title: 'バンコクの夜の歩き方 2026 年版', content: `<!-- wp:heading -->\n<h2>はじめに</h2>\n<!-- /wp:heading -->\n<p>バンコクの夜は長い。</p>\n<!-- wp:image {"id":${m1.id}} -->\n<figure class="wp-block-image size-large"><img src="${m1.source_url}" alt="夜景" class="wp-image-${m1.id}"/></figure>\n<!-- /wp:image -->\n<p>続きの本文です。</p>`, categories: [3], tags: [50], featured_media: m1.id });
  addPost('posts', { title: 'ソウルの最新バー事情', content: '<p>ソウルの記事。</p>', categories: [4], featured_media: m2.id, status: 'draft', date_gmt: null });
  addPost('posts', { title: '東京・新宿のキャバクラ入門', content: '<p>東京の記事。</p>', categories: [6], status: 'future', date: '2027-01-10T20:00:00' });
  addPost('pages', { title: '運営者情報', content: '<p>運営者の情報です。</p>' });

  const json = (status, data, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } });
  const err = (status, code, message) => json(status, { code, message, data: { status } });
  const view = (type, p, q) => {
    const out = { ...p };
    if (q.get('context') !== 'edit') { out.title = { rendered: p.title.rendered }; out.content = { rendered: p.content.rendered }; }
    if (/featuredmedia/.test(q.get('_embed') || '') && p.featured_media) {
      const m = db.media.find((x) => x.id === p.featured_media);
      out._embedded = { 'wp:featuredmedia': [m || { code: 'rest_post_invalid_id' }] };
    }
    return out;
  };
  const page = (list, q) => {
    const per = Number(q.get('per_page') || 10), pg = Number(q.get('page') || 1);
    const total = list.length, pages = Math.max(1, Math.ceil(total / per));
    return { items: list.slice((pg - 1) * per, pg * per), headers: { 'x-wp-total': String(total), 'x-wp-totalpages': String(pages) } };
  };

  async function fetchImpl(input, init = {}) {
    const url = new URL(String(input));
    const method = (init.method || 'GET').toUpperCase();
    // 画像ファイル
    if (url.pathname.startsWith('/wp-content/')) {
      const f = db.files.get(url.pathname);
      return f ? new Response(f.body, { headers: { 'content-type': f.type } }) : new Response('', { status: 404 });
    }
    const path = url.pathname.replace(/^\/wp-json/, '');
    const q = url.searchParams;
    const auth = String(init.headers?.authorization || '');
    const [lu, lp] = Buffer.from(auth.replace(/^Basic /, ''), 'base64').toString().split(':');
    const user = db.users.find((u) => u.login === lu && u.pass.replace(/\s/g, '') === lp);
    db.log.push({ method, path, user: user?.login });
    if (!user) return err(401, lu && db.users.some((u) => u.login === lu) ? 'incorrect_password' : 'invalid_username', 'bad');
    const body = init.body && !(init.body instanceof Uint8Array) && typeof init.body === 'string' ? JSON.parse(init.body) : null;

    if (path === '/wp/v2/users/me') return json(200, { id: user.id, name: user.name, roles: user.roles, capabilities: user.caps });

    let m;
    if ((m = path.match(/^\/wp\/v2\/(categories|tags)$/))) {
      let list = db[m[1]];
      if (method === 'POST') { const t = { id: ++db.seq, name: body.name, parent: 0, count: 0 }; db[m[1]].push(t); return json(201, t); }
      if (q.get('include')) { const ids = q.get('include').split(',').map(Number); list = list.filter((x) => ids.includes(x.id)); }
      if (q.get('search')) list = list.filter((x) => x.name.includes(q.get('search')));
      const r = page(list, q);
      return json(200, r.items, r.headers);
    }
    if ((m = path.match(/^\/wp\/v2\/(posts|pages)(?:\/(\d+))?$/))) {
      const type = m[1], id = Number(m[2] || 0);
      if (!id && method === 'GET') {
        let list = db[type];
        const st = q.get('status') || 'publish';
        list = st === 'any' ? list.filter((p) => p.status !== 'trash') : list.filter((p) => p.status === st);
        if (q.get('search')) list = list.filter((p) => p.title.raw.includes(q.get('search')) || p.content.raw.includes(q.get('search')));
        if (q.get('categories')) list = list.filter((p) => p.categories.includes(Number(q.get('categories'))));
        if (q.get('author')) list = list.filter((p) => p.author === Number(q.get('author')));
        const r = page(list, q);
        return json(200, r.items.map((p) => view(type, p, q)), r.headers);
      }
      const save = (p) => {
        if (body.status === 'publish' && !user.caps.publish_posts) return err(403, 'rest_cannot_publish', 'no');
        for (const k of ['status', 'categories', 'tags', 'featured_media', 'slug']) if (k in body) p[k] = body[k];
        if ('title' in body) p.title = { raw: body.title, rendered: body.title };
        if ('content' in body) p.content = { raw: body.content, rendered: body.content };
        if ('excerpt' in body) p.excerpt = { raw: body.excerpt, rendered: `<p>${body.excerpt}</p>` };
        if ('date' in body) p.date = body.date || now();
        if (p.status === 'publish' && p.date > now()) p.status = 'future';
        if (p.status === 'future' && p.date <= now()) p.status = 'publish';
        p.date_gmt = p.status === 'draft' && !body.date ? null : p.date;
        p.modified = now(); p.modified_gmt = now();
        return null;
      };
      if (!id && method === 'POST') {
        const p = { id: ++db.seq, type: type === 'posts' ? 'post' : 'page', status: 'draft', slug: '', date: now(), date_gmt: null, author: user.id, categories: [], tags: [], featured_media: 0, title: { raw: '' }, content: { raw: '' }, excerpt: { raw: '' } };
        const e = save(p);
        if (e) return e;
        p.link = `${origin}/${p.id}/`;
        db[type].unshift(p);
        return json(201, view(type, p, new URLSearchParams('context=edit')));
      }
      const p = db[type].find((x) => x.id === id);
      if (!p) return err(404, 'rest_post_invalid_id', 'none');
      if (method === 'GET') return json(200, view(type, p, q));
      if (method === 'POST') { const e = save(p); return e || json(200, view(type, p, new URLSearchParams('context=edit'))); }
      if (method === 'DELETE') { p.status = 'trash'; return json(200, view(type, p, q)); }
    }
    if ((m = path.match(/^\/wp\/v2\/media(?:\/(\d+))?$/))) {
      const id = Number(m[1] || 0);
      if (!id && method === 'GET') {
        let list = db.media;
        if (q.get('search')) list = list.filter((x) => x.title.raw.includes(q.get('search')));
        const r = page(list, q);
        return json(200, r.items, r.headers);
      }
      if (!id && method === 'POST') {
        if (!user.caps.upload_files) return err(403, 'rest_cannot_create', 'no');
        const name = (String(init.headers['content-disposition'] || '').match(/filename="([^"]+)"/) || [, 'upload'])[1].replace(/\.\w+$/, '');
        const it = addMedia(name);
        it.mime_type = init.headers['content-type'];
        it.uploaded = Buffer.from(init.body).length;
        return json(201, it);
      }
      const it = db.media.find((x) => x.id === id);
      if (!it) return err(404, 'rest_post_invalid_id', 'none');
      if (method === 'POST') { if ('alt_text' in body) it.alt_text = body.alt_text; return json(200, it); }
      if (method === 'DELETE') { db.media = db.media.filter((x) => x !== it); return json(200, { deleted: true, previous: it }); }
      return json(200, it);
    }
    return err(404, 'rest_no_route', 'no route');
  }

  return { fetch: fetchImpl, db, origin };
}
