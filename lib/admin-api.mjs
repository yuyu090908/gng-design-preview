// 管理ページ（/admin/）のサーバー側。Vercel の関数 api/admin.js から呼ばれる。
//
// 記事の正本は本番 WordPress のまま。管理ページは WordPress の REST API を通して
// 記事・固定ページ・画像を読み書きし、公開サイト（このリポジトリの静的サイト）の再ビルドを呼ぶ。
//
// ログイン：WordPress のユーザー名と「アプリケーションパスワード」で入る。
//   - 入力を WordPress（/wp/v2/users/me）で確かめ、記事を書ける権限（edit_posts）がある人だけ通す
//   - 確かめた認証情報は AES-256-GCM で暗号化し、HttpOnly の Cookie に入れる（サーバーには保存しない）
//   - 権限は WordPress のまま（投稿者は自分の記事だけ・公開できない、など）
//
// 環境変数
//   ADMIN_SESSION_SECRET   Cookie の暗号化の鍵（32 文字以上のランダムな文字列）。無いと管理ページは使えない
//   VERCEL_DEPLOY_HOOK_URL 公開サイトを再ビルドする Vercel の Deploy Hook の URL（無ければ「反映」ボタンを出さない）
//   WP_ORIGIN              WordPress の URL（既定：https://globalnightguide.com）
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export const COOKIE = 'gng_admin';
const MAX_AGE = 60 * 60 * 12; // 12 時間
const MAX_UPLOAD = 4 * 1024 * 1024; // Vercel の関数の上限（4.5MB）より少し小さく。大きな写真はブラウザ側で縮める

// WordPress に中継してよい API（それ以外は 404）
const ALLOWED = [
  /^\/wp\/v2\/(posts|pages)$/,
  /^\/wp\/v2\/(posts|pages)\/\d+$/,
  /^\/wp\/v2\/media$/,
  /^\/wp\/v2\/media\/\d+$/,
  /^\/wp\/v2\/(categories|tags)$/,
  /^\/wp\/v2\/users\/me$/,
];
const METHODS = new Set(['GET', 'POST', 'DELETE']);
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const cfg = (env) => ({
  secret: env.ADMIN_SESSION_SECRET || '',
  hook: env.VERCEL_DEPLOY_HOOK_URL || '',
  origin: (env.WP_ORIGIN || 'https://globalnightguide.com').replace(/\/$/, ''),
});

// ---------- セッション（暗号化した Cookie） ----------
const keyOf = (secret) => createHash('sha256').update('gng-admin:' + secret).digest();

export function seal(data, secret) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', keyOf(secret), iv);
  const body = Buffer.concat([c.update(JSON.stringify(data), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}

export function unseal(token, secret, now = Date.now()) {
  try {
    const b = Buffer.from(token, 'base64url');
    if (b.length < 29) return null;
    const d = createDecipheriv('aes-256-gcm', keyOf(secret), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    const data = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
    return data && data.exp > now ? data : null;
  } catch { return null; }
}

function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

const secure = (req) => (req.headers['x-forwarded-proto'] || '').includes('https') || process.env.VERCEL ? '; Secure' : '';
const setSession = (req, res, value, maxAge) => res.setHeader('set-cookie', `${COOKIE}=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure(req)}`);

// ---------- 入出力 ----------
async function rawBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body);
  if (req.body && typeof req.body === 'object') return Buffer.from(JSON.stringify(req.body));
  const chunks = [];
  let n = 0;
  for await (const c of req) {
    n += c.length;
    if (n > MAX_UPLOAD + 1024) throw Object.assign(new Error('too large'), { status: 413 });
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

async function jsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  const b = await rawBody(req);
  if (!b.length) return {};
  try { return JSON.parse(b.toString('utf8')); } catch { throw Object.assign(new Error('JSON を読めません'), { status: 400 }); }
}

function send(res, status, data, headers = {}) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  for (const [k, v] of Object.entries(headers)) if (v != null) res.setHeader(k, v);
  res.end(JSON.stringify(data));
}

const fail = (res, status, message, code) => send(res, status, { error: { message, code } });

// ---------- WordPress ----------
const basic = (s) => 'Basic ' + Buffer.from(`${s.u}:${s.p}`).toString('base64');

async function wp(origin, session, path, { method = 'GET', query = '', body, headers = {} } = {}, fetchImpl = fetch) {
  const url = `${origin}/wp-json${path}${query ? (query.startsWith('?') ? query : '?' + query) : ''}`;
  const res = await fetchImpl(url, {
    method,
    headers: { authorization: basic(session), accept: 'application/json', 'user-agent': 'GNG-Admin/1.0', ...headers },
    body,
    redirect: 'manual',
  });
  const text = await res.text();
  let data;
  try { data = text ? JSON.parse(text) : null; } catch { data = { code: 'invalid_json', message: 'WordPress から読めない応答が返りました（' + res.status + '）' }; }
  return { status: res.status, data, total: res.headers.get('x-wp-total'), pages: res.headers.get('x-wp-totalpages') };
}

// WordPress のエラーを、非エンジニアにも分かる言葉に直す
export function explain(status, data) {
  const code = data?.code || '';
  const map = {
    incorrect_password: 'パスワードが違います。WordPress の「アプリケーションパスワード」を入力してください（ログイン用のパスワードではありません）。',
    invalid_username: 'ユーザー名が見つかりません。',
    invalid_email: 'メールアドレスが見つかりません。',
    rest_not_logged_in: 'ログインできませんでした。ユーザー名とアプリケーションパスワードを確かめてください。',
    application_passwords_disabled: 'WordPress でアプリケーションパスワードが無効になっています。セキュリティ系のプラグインの設定を確かめてください。',
    rest_cannot_edit: 'この記事を編集する権限がありません。',
    rest_cannot_publish: '公開する権限がありません。「レビュー待ち」で送ってください。',
    rest_cannot_create: '作成する権限がありません。',
    rest_cannot_delete: '削除する権限がありません。',
    rest_post_invalid_id: '記事が見つかりません（削除された可能性があります）。',
    rest_upload_sideload_error: '画像をアップロードできませんでした。',
    rest_upload_file_too_big: '画像が大きすぎます。',
  };
  if (map[code]) return map[code];
  if (status === 401 || status === 403) return '権限がないか、ログインの有効期限が切れました。もう一度ログインしてください。';
  if (status >= 500) return 'WordPress 側でエラーが起きました。少し待ってからもう一度お試しください。';
  return data?.message ? String(data.message).replace(/<[^>]+>/g, '') : `エラーが起きました（${status}）`;
}

// ---------- 本体 ----------
export function createHandler({ env = process.env, fetchImpl = fetch, now = () => Date.now() } = {}) {
  return async function handler(req, res) {
    const { secret, hook, origin } = cfg(env);
    const url = new URL(req.url, 'http://local');
    const op = url.searchParams.get('op') || '';
    const method = (req.method || 'GET').toUpperCase();
    try {
      if (!secret || secret.length < 16) return fail(res, 503, '管理ページの設定が終わっていません（Vercel の環境変数 ADMIN_SESSION_SECRET を設定してください）。', 'not_configured');
      // 他のサイトからの書き込みを防ぐ（Cookie は SameSite=Strict。加えて独自ヘッダーを必須にする）
      if (method !== 'GET' && req.headers['x-gng-admin'] !== '1') return fail(res, 403, '不正なリクエストです。', 'csrf');

      if (op === 'login' && method === 'POST') {
        const { username = '', password = '' } = await jsonBody(req);
        const u = String(username).trim();
        const p = String(password).replace(/\s+/g, ''); // アプリケーションパスワードは空白入りで表示されるので取り除く
        if (!u || !p) return fail(res, 400, 'ユーザー名とアプリケーションパスワードを入力してください。', 'empty');
        const r = await wp(origin, { u, p }, '/wp/v2/users/me', { query: 'context=edit&_fields=id,name,roles,capabilities' }, fetchImpl);
        if (r.status !== 200 || !r.data?.id) return fail(res, r.status === 200 ? 401 : r.status, explain(r.status, r.data), r.data?.code || 'login_failed');
        const caps = r.data.capabilities || {};
        if (!caps.edit_posts) return fail(res, 403, 'このアカウントには記事を書く権限がありません。', 'no_caps');
        const user = { id: r.data.id, name: r.data.name, roles: r.data.roles || [], can: { publish: !!caps.publish_posts, pages: !!caps.edit_pages, others: !!caps.edit_others_posts, upload: !!caps.upload_files, categories: !!caps.manage_categories } };
        setSession(req, res, seal({ u, p, user, exp: now() + MAX_AGE * 1000 }, secret), MAX_AGE);
        return send(res, 200, { user, deploy: !!hook, origin });
      }

      if (op === 'logout') {
        setSession(req, res, '', 0);
        return send(res, 200, { ok: true });
      }

      const session = unseal(cookies(req)[COOKIE] || '', secret, now());
      if (!session) return fail(res, 401, 'ログインしてください。', 'no_session');

      if (op === 'me') return send(res, 200, { user: session.user, deploy: !!hook, origin });

      if (op === 'deploy' && method === 'POST') {
        if (!hook) return fail(res, 503, '自動反映が設定されていません（Vercel の環境変数 VERCEL_DEPLOY_HOOK_URL）。', 'no_hook');
        const r = await fetchImpl(hook, { method: 'POST' });
        if (!r.ok) return fail(res, 502, `公開サイトの更新を始められませんでした（${r.status}）。`, 'hook_failed');
        return send(res, 200, { ok: true, at: new Date(now()).toISOString() });
      }

      if (op === 'wp') {
        const path = url.searchParams.get('path') || '';
        if (!ALLOWED.some((re) => re.test(path)) || !METHODS.has(method)) return fail(res, 404, 'この操作はできません。', 'not_allowed');
        const q = new URLSearchParams(url.searchParams);
        q.delete('op'); q.delete('path');
        let body, headers = {};
        if (method === 'POST' && path === '/wp/v2/media') {
          // 画像のアップロード：中身はそのまま、ファイル名と種類はヘッダーで受け取る
          const type = String(req.headers['x-file-type'] || '').toLowerCase();
          if (!IMAGE_TYPES.has(type)) return fail(res, 415, 'JPEG・PNG・WebP・GIF の画像だけアップロードできます。', 'bad_type');
          body = await rawBody(req);
          if (!body.length) return fail(res, 400, '画像が空です。', 'empty');
          if (body.length > MAX_UPLOAD) return fail(res, 413, '画像が大きすぎます（4MB まで）。', 'too_large');
          const name = decodeURIComponent(String(req.headers['x-file-name'] || 'image')).replace(/[^\w.\-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'image';
          const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[type];
          headers = { 'content-type': type, 'content-disposition': `attachment; filename="${name.replace(/\.[^.]*$/, '')}.${ext}"` };
        } else if (method === 'POST') {
          body = JSON.stringify(await jsonBody(req));
          headers = { 'content-type': 'application/json' };
        }
        const r = await wp(origin, session, path, { method, query: q.toString(), body, headers }, fetchImpl);
        if (r.status >= 400) return fail(res, r.status, explain(r.status, r.data), r.data?.code);
        return send(res, r.status, r.data, { 'x-wp-total': r.total, 'x-wp-totalpages': r.pages });
      }

      return fail(res, 404, 'この操作はできません。', 'unknown_op');
    } catch (e) {
      if (e.status) return fail(res, e.status, e.status === 413 ? '画像が大きすぎます（4MB まで）。' : e.message, 'bad_request');
      console.error('admin:', e);
      return fail(res, 502, 'WordPress に接続できませんでした。少し待ってからもう一度お試しください。', 'upstream');
    }
  };
}
