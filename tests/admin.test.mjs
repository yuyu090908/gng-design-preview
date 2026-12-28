// 管理ページ（/admin/ と /api/admin）のテスト。テスト用の WordPress（tests/mock-wp.mjs）を使い、本番には接続しない。
// 実行：npm run build のあと npm run test:admin
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { createHandler, seal, unseal, COOKIE } from '../lib/admin-api.mjs';
import { createMockWp } from './mock-wp.mjs';
import { startAdminServer } from '../scripts/admin-dev.mjs';

const SECRET = 'test-secret-0123456789abcdef';
const HOOK = 'https://deploy-hook.test/x';

// ---------- API（ブラウザなし） ----------
function setup(env = {}) {
  const wp = createMockWp();
  const hooks = [];
  const fetchImpl = async (url, init) => { if (String(url) === HOOK) { hooks.push(init?.method); return new Response('{}', { status: 201 }); } return wp.fetch(url, init); };
  const handler = createHandler({ env: { ADMIN_SESSION_SECRET: SECRET, VERCEL_DEPLOY_HOOK_URL: HOOK, WP_ORIGIN: wp.origin, ...env }, fetchImpl });
  async function call(op, { method = 'GET', body, headers = {}, cookie = '', query = '' } = {}) {
    const raw = body === undefined ? Buffer.alloc(0) : Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
    const req = Readable.from(raw.length ? [raw] : []);
    Object.assign(req, { method, url: `/api/admin/?op=${op}${query}`, headers: { 'x-gng-admin': method === 'GET' ? undefined : '1', cookie, ...headers } });
    const out = { status: 200, headers: {}, body: '' };
    const res = { setHeader: (k, v) => { out.headers[k.toLowerCase()] = v; }, set statusCode(v) { out.status = v; }, end: (b) => { out.body = b; } };
    await handler(req, res);
    return { ...out, json: out.body ? JSON.parse(out.body) : null };
  }
  const login = async (username = 'editor', password = 'abcd efgh ijkl mnop qrst uvwx') => {
    const r = await call('login', { method: 'POST', body: { username, password } });
    const c = r.headers['set-cookie'];
    return { r, cookie: c ? c.split(';')[0] : '' };
  };
  return { wp, hooks, call, login };
}

test('API：鍵が未設定なら使えない', async () => {
  const { call } = setup({ ADMIN_SESSION_SECRET: '' });
  const r = await call('me');
  assert.equal(r.status, 503);
  assert.match(r.json.error.message, /ADMIN_SESSION_SECRET/);
});

test('API：パスワード違い・権限なしはログインできない', async () => {
  const { login } = setup();
  const bad = await login('editor', 'wrong');
  assert.equal(bad.r.status, 401);
  assert.match(bad.r.json.error.message, /アプリケーションパスワード/);
  assert.equal(bad.cookie, '');
  const sub = await login('reader', 'readerpass');
  assert.equal(sub.r.status, 403);
  assert.equal(sub.cookie, '');
});

test('API：ログインすると暗号化した HttpOnly の Cookie が付き、パスワードは読めない', async () => {
  const { login, call } = setup();
  const { r, cookie } = await login();
  assert.equal(r.status, 200);
  assert.equal(r.json.user.name, '編集部');
  assert.equal(r.json.user.can.publish, true);
  assert.equal(r.json.deploy, true);
  const sc = r.headers['set-cookie'];
  assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Strict/); assert.match(sc, /Path=\/api\/admin/);
  assert.ok(!sc.includes('abcd') && !Buffer.from(cookie.split('=')[1], 'base64url').toString('latin1').includes('abcd'));
  const me = await call('me', { cookie });
  assert.equal(me.status, 200);
  assert.equal(me.json.user.id, 1);
});

test('API：Cookie の改ざん・期限切れ・他の鍵は通らない', async () => {
  const { login, call } = setup();
  const { cookie } = await login();
  const v = cookie.split('=')[1];
  const flipped = v.slice(0, -2) + (v.at(-2) === 'A' ? 'B' : 'A') + v.at(-1);
  assert.equal((await call('me', { cookie: `${COOKIE}=${flipped}` })).status, 401);
  const expired = seal({ u: 'editor', p: 'x', user: {}, exp: Date.now() - 1 }, SECRET);
  assert.equal((await call('me', { cookie: `${COOKIE}=${expired}` })).status, 401);
  const other = seal({ u: 'editor', p: 'x', user: {}, exp: Date.now() + 60000 }, 'another-secret-xxxxxxxx');
  assert.equal((await call('me', { cookie: `${COOKIE}=${other}` })).status, 401);
  assert.equal(unseal('garbage', SECRET), null);
});

test('API：独自ヘッダーの無い書き込み（他サイトからの送信）は断る', async () => {
  const { login, call } = setup();
  const { cookie } = await login();
  const r = await call('wp', { method: 'POST', cookie, query: '&path=/wp/v2/posts', body: { title: 'x' }, headers: { 'x-gng-admin': undefined } });
  assert.equal(r.status, 403);
});

test('API：許可した WordPress の API 以外は中継しない', async () => {
  const { login, call, wp } = setup();
  const { cookie } = await login();
  for (const path of ['/wp/v2/users', '/wp/v2/users/1', '/wp/v2/settings', '/wp/v2/plugins', '/wp/v2/posts/../users', '/wp/v2/posts?x=1', '/wp/v2/posts/1/revisions', '//evil.test/x']) {
    const r = await call('wp', { cookie, query: `&path=${encodeURIComponent(path)}` });
    assert.equal(r.status, 404, path);
  }
  assert.equal((await call('wp', { method: 'PUT', cookie, query: '&path=/wp/v2/posts' })).status, 404);
  assert.ok(!wp.db.log.some((l) => /users\/1|settings|plugins/.test(l.path)));
});

test('API：記事の作成・更新・ゴミ箱、件数のヘッダー', async () => {
  const { login, call, wp } = setup();
  const { cookie } = await login();
  const list = await call('wp', { cookie, query: '&path=/wp/v2/posts&status=any&context=edit' });
  assert.equal(list.status, 200);
  assert.equal(list.headers['x-wp-total'], '3');
  const c = await call('wp', { method: 'POST', cookie, query: '&path=/wp/v2/posts', body: { title: '新しい記事', content: '<p>本文</p>', status: 'draft', categories: [3] } });
  assert.equal(c.status, 201);
  const id = c.json.id;
  const u = await call('wp', { method: 'POST', cookie, query: `&path=/wp/v2/posts/${id}`, body: { status: 'publish' } });
  assert.equal(u.json.status, 'publish');
  const d = await call('wp', { method: 'DELETE', cookie, query: `&path=/wp/v2/posts/${id}` });
  assert.equal(d.status, 200);
  assert.equal(wp.db.posts.find((p) => p.id === id).status, 'trash');
});

test('API：権限は WordPress のまま（投稿者は公開できず、分かる言葉で返る）', async () => {
  const { login, call } = setup();
  const { r, cookie } = await login('writer', 'writerpass');
  assert.equal(r.json.user.can.publish, false);
  const c = await call('wp', { method: 'POST', cookie, query: '&path=/wp/v2/posts', body: { title: 'x', status: 'publish' } });
  assert.equal(c.status, 403);
  assert.match(c.json.error.message, /レビュー待ち/);
});

test('API：画像のアップロードは画像だけ・4MB まで', async () => {
  const { login, call, wp } = setup();
  const { cookie } = await login();
  const ok = await call('wp', { method: 'POST', cookie, query: '&path=/wp/v2/media', body: Buffer.from('fakejpeg'), headers: { 'x-file-type': 'image/jpeg', 'x-file-name': encodeURIComponent('夜景 photo.JPG') } });
  assert.equal(ok.status, 201);
  assert.equal(wp.db.media[0].uploaded, 8);
  const bad = await call('wp', { method: 'POST', cookie, query: '&path=/wp/v2/media', body: Buffer.from('<svg/>'), headers: { 'x-file-type': 'image/svg+xml' } });
  assert.equal(bad.status, 415);
  const big = await call('wp', { method: 'POST', cookie, query: '&path=/wp/v2/media', body: Buffer.alloc(4 * 1024 * 1024 + 2048), headers: { 'x-file-type': 'image/jpeg' } });
  assert.equal(big.status, 413);
});

test('API：「サイトに反映」は Deploy Hook を呼ぶ（未設定なら断る）', async () => {
  const s = setup();
  const { cookie } = await s.login();
  const r = await s.call('deploy', { method: 'POST', cookie });
  assert.equal(r.status, 200);
  assert.deepEqual(s.hooks, ['POST']);
  const n = setup({ VERCEL_DEPLOY_HOOK_URL: '' });
  const l = await n.login();
  assert.equal(l.r.json.deploy, false);
  assert.equal((await n.call('deploy', { method: 'POST', cookie: l.cookie })).status, 503);
});

test('ビルド：管理ページは noindex で、robots.txt・サイトマップに載らない', async () => {
  const html = await readFile('dist/admin/index.html', 'utf8');
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.ok(!/__V__/.test(html));
  assert.ok(!(await readFile('dist/sitemap.xml', 'utf8')).includes('/admin/'));
  const vercel = JSON.parse(await readFile('vercel.json', 'utf8'));
  assert.ok(vercel.headers.some((h) => h.source.startsWith('/admin/') && h.headers.some((x) => x.key === 'X-Robots-Tag')));
});

// ---------- 画面（Playwright） ----------
let chromium;
try { ({ chromium } = await import('playwright')); } catch { /* 入っていなければ画面のテストは飛ばす */ }
let srv, browser;
before(async () => {
  if (!chromium) return;
  srv = await startAdminServer({ mock: true });
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await srv?.close(); });

async function open({ width = 1440, height = 900, user = 'editor', pass = 'abcd efgh ijkl mnop qrst uvwx', path = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: width < 768, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/401|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(srv.origin + '/admin/' + path);
  await page.fill('[name=username]', user);
  await page.fill('[name=password]', pass);
  await page.click('#login-form button[type=submit]');
  await page.waitForSelector('.top');
  return { ctx, page, errors };
}
const ui = (name, fn) => test(name, { skip: !chromium && 'playwright なし' }, fn);

ui('画面：ログインして一覧が出る（状態ごとの件数・絞り込み）', async () => {
  const { ctx, page, errors } = await open();
  await page.waitForSelector('.row');
  assert.equal(await page.locator('.row').count(), 3);
  await page.waitForFunction(() => document.querySelector('[data-cnt="draft"]')?.textContent === '1');
  await page.click('[data-status="draft"]');
  await page.waitForFunction(() => document.querySelectorAll('.row').length === 1);
  assert.match(await page.textContent('.row'), /ソウル/);
  await page.click('[data-status="any"]');
  await page.fill('#q', 'バンコク');
  await page.waitForFunction(() => document.querySelectorAll('.row').length === 1 && document.querySelector('.row').textContent.includes('バンコク'));
  assert.deepEqual(errors, []);
  await ctx.close();
});

ui('画面：パスワード違いは分かる言葉で出る', async () => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(srv.origin + '/admin/');
  await page.fill('[name=username]', 'editor');
  await page.fill('[name=password]', 'nope');
  await page.waitForSelector('#login-form');
  assert.equal(await page.locator('.alert').count(), 0, '初めて開いたときにエラーを出さない');
  await page.click('#login-form button[type=submit]');
  await page.waitForSelector('.alert');
  assert.match(await page.textContent('.alert'), /アプリケーションパスワード/);
  await ctx.close();
});

ui('画面：新しい記事を書いて、カテゴリ・アイキャッチを付けて公開すると、サイトへの反映が始まる', async () => {
  const { ctx, page, errors } = await open();
  const before = srv.deploys.length;
  await page.click('text=新しい記事を書く');
  await page.waitForSelector('[data-content]');
  await page.fill('[data-title]', 'テスト記事：ハノイの夜');
  await page.click('[data-content]');
  await page.keyboard.type('ハノイの旧市街は夜がにぎやかです。');
  await page.selectOption('[data-block]', 'h2');
  await page.click('[data-cats] [data-cname="タイ風俗"] input');
  await page.fill('[data-tags]', 'ハノイ、バンコク');
  await page.click('[data-fm-pick]');
  await page.click('.modal .pick >> nth=1');
  await page.click('[data-use]');
  await page.waitForSelector('[data-fm] img');
  await page.click('[data-save="publish"]');
  await page.click('[data-yes]');
  await page.waitForFunction(() => /#\/posts\/\d+/.test(location.hash));
  await page.waitForSelector('.edit-state .badge.ok');
  const p = srv.wp.db.posts.find((x) => x.title.raw === 'テスト記事：ハノイの夜');
  assert.equal(p.status, 'publish');
  assert.match(p.content.raw, /<h2>ハノイの旧市街は夜がにぎやかです。<\/h2>/);
  assert.deepEqual(p.categories, [3]);
  assert.equal(p.tags.length, 2);
  assert.ok(srv.wp.db.tags.some((t) => t.name === 'ハノイ'));
  assert.ok(p.featured_media > 0);
  for (let i = 0; i < 30 && srv.deploys.length <= before; i++) await new Promise((r) => setTimeout(r, 100));
  assert.ok(srv.deploys.length > before, 'Deploy Hook が呼ばれていない');
  assert.deepEqual(errors, []);
  await ctx.close();
});

ui('画面：本文の画像をクリックして差し替え、下書きは反映を呼ばない', async () => {
  const { ctx, page, errors } = await open();
  const post = srv.wp.db.posts.find((x) => x.title.raw.startsWith('バンコク'));
  const oldId = post.featured_media;
  await page.goto(`${srv.origin}/admin/#/posts/${post.id}`);
  await page.waitForSelector('[data-content] img');
  await page.click('[data-content] img');
  await page.waitForSelector('[data-imgbar]:not([hidden])');
  await page.click('[data-img-swap]');
  const target = srv.wp.db.media.find((m) => m.id !== oldId);
  await page.click(`.modal .pick[data-id="${target.id}"]`);
  await page.click('[data-use]');
  await page.waitForFunction((id) => document.querySelector('[data-content] img').className.includes('wp-image-' + id), target.id);
  const before = srv.deploys.length;
  await page.click('[data-save="publish"]');
  await page.waitForFunction(() => document.querySelector('[data-saved]')?.textContent.startsWith('最終更新'));
  assert.match(post.content.raw, new RegExp(`wp-image-${target.id}`));
  assert.match(post.content.raw, new RegExp(`<!-- wp:image \\{"id":${target.id}\\} -->`));
  assert.ok(!post.content.raw.includes('is-selected'));
  assert.ok(srv.deploys.length > before);

  // 下書きの記事を保存しても公開サイトは変わらないので、反映は呼ばない
  const draft = srv.wp.db.posts.find((x) => x.status === 'draft');
  await page.goto(`${srv.origin}/admin/#/posts/${draft.id}`);
  await page.waitForSelector('[data-content]');
  await page.fill('[data-title]', 'ソウルの最新バー事情（改訂）');
  const n = srv.deploys.length;
  await page.click('[data-save="draft"]');
  await page.waitForFunction(() => document.querySelector('[data-saved]')?.textContent.startsWith('最終更新'));
  assert.equal(draft.title.raw, 'ソウルの最新バー事情（改訂）');
  assert.equal(draft.status, 'draft');
  assert.equal(srv.deploys.length, n);
  assert.deepEqual(errors, []);
  await ctx.close();
});

ui('画面：画像をアップロードできる（画像ページ）', async () => {
  const { ctx, page, errors } = await open({ path: '#/media' });
  await page.waitForSelector('.media-grid .pick');
  const n = srv.wp.db.media.length;
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.setInputFiles('[data-file]', { name: 'night.png', mimeType: 'image/png', buffer: png });
  await page.waitForFunction((k) => document.querySelectorAll('.media-grid .pick').length > k, n);
  assert.equal(srv.wp.db.media.length, n + 1);
  await page.click('.media-grid .pick >> nth=0');
  await page.fill('[data-alt]', '夜の街');
  await page.click('[data-save-alt]');
  await page.waitForFunction(() => !document.querySelector('.modal'));
  assert.equal(srv.wp.db.media[0].alt_text, '夜の街');
  assert.deepEqual(errors, []);
  await ctx.close();
});

ui('画面：投稿者には「公開」が無く、「レビュー待ちで送る」になる', async () => {
  const { ctx, page } = await open({ user: 'writer', pass: 'writerpass' });
  await page.click('text=新しい記事を書く');
  await page.waitForSelector('[data-content]');
  assert.equal(await page.locator('[data-save="publish"]').count(), 0);
  assert.equal(await page.locator('[data-save="pending"]').count(), 1);
  assert.equal(await page.locator('.tabs a[href="#/pages"]').count(), 0);
  await ctx.close();
});

ui('画面：保存していない変更があると、移動の前に確かめる', async () => {
  const { ctx, page } = await open();
  await page.click('text=新しい記事を書く');
  await page.waitForSelector('[data-content]');
  await page.fill('[data-title]', '書きかけ');
  await page.click('[data-back]');
  await page.waitForSelector('.modal [data-yes]');
  await page.click('[data-no]');
  assert.match(await page.evaluate(() => location.hash), /new/);
  assert.equal(await page.inputValue('[data-title]'), '書きかけ');
  await ctx.close();
});

ui('画面：スマホ（390px）でも横にはみ出さない', async () => {
  const { ctx, page, errors } = await open({ width: 390, height: 844 });
  await page.waitForSelector('.row');
  for (const hash of ['#/posts', `#/posts/${srv.wp.db.posts.find((p) => p.title.raw.startsWith('バンコク')).id}`, '#/media', '#/pages']) {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForTimeout(250);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(sw <= 390, `${hash}: ${sw}`);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});
