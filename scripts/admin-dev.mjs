// 管理ページを手元で動かす（npm run build のあと）。
//   WP_MOCK=1 node scripts/admin-dev.mjs   テスト用の WordPress（tests/mock-wp.mjs）で動かす。ログインは editor / abcd efgh ijkl mnop qrst uvwx
//   node scripts/admin-dev.mjs             本番 WordPress（WP_ORIGIN）に接続する。ADMIN_SESSION_SECRET が必要
// PORT（既定 4321）で http://localhost:4321/admin/ を開く。
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { createHandler } from '../lib/admin-api.mjs';
import { createMockWp } from '../tests/mock-wp.mjs';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };

export async function startAdminServer({ port = 0, mock = true, env = process.env, dist = 'dist' } = {}) {
  let handler, wp = null;
  const deploys = [];
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/api/admin' || u.pathname === '/api/admin/') return handler(req, res);
    if (wp && (u.pathname.startsWith('/wp-content/') || u.pathname.startsWith('/wp-json/'))) {
      const r = await wp.fetch(wp.origin + u.pathname + u.search);
      res.writeHead(r.status, { 'content-type': r.headers.get('content-type') || '' });
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    let f = join(dist, decodeURIComponent(u.pathname));
    try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); await stat(f); } catch { res.statusCode = 404; return res.end('not found'); }
    res.setHeader('content-type', TYPES[extname(f)] || 'application/octet-stream');
    res.end(await readFile(f));
  });
  await new Promise((r) => server.listen(port, r));
  const origin = `http://localhost:${server.address().port}`;
  if (mock) {
    wp = createMockWp({ origin });
    const hook = 'https://deploy-hook.test/hook';
    const fetchImpl = async (url, init) => { if (String(url) === hook) { deploys.push(Date.now()); return new Response('{}', { status: 201 }); } return wp.fetch(url, init); };
    handler = createHandler({ env: { ADMIN_SESSION_SECRET: 'local-test-secret-0123456789', VERCEL_DEPLOY_HOOK_URL: hook, WP_ORIGIN: origin }, fetchImpl });
  } else {
    handler = createHandler({ env });
  }
  return { server, origin, wp, deploys, close: () => new Promise((r) => server.close(r)) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await startAdminServer({ port: Number(process.env.PORT || 4321), mock: process.env.WP_MOCK === '1' });
  console.log(`${s.origin}/admin/ ${s.wp ? '（テスト用 WordPress。ユーザー名 editor / パスワード abcd efgh ijkl mnop qrst uvwx）' : ''}`);
}
