// 変更前（本番）と変更後（手元のビルド）を PC とスマホで撮って、左右に並べる
// usage: node shots52.mjs <dist dir> <out dir>
import { chromium } from '/usr/local/lib/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
const [dist, out] = process.argv.slice(2);
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.xml': 'application/xml' };
const srv = createServer(async (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(join(dist, p)); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { try { r.writeHead(404, { 'content-type': 'text/html' }); r.end(await readFile(join(dist, '404.html'))); } catch { r.end(); } }
}).listen(8052);
const PAGES = [['home', '/'], ['new', '/new/'], ['overseas', '/category/海外風俗/'], ['misc', '/category/未分類/'], ['guide', '/guide/'], ['policy', '/policy/'], ['area', '/area/'], ['domestic', '/category/国内風俗/']];
const b = await chromium.launch();
for (const [vw, vp] of [['pc', { width: 1440, height: 900 }], ['sp', { width: 390, height: 844 }]]) {
  for (const [side, base] of [['before', 'https://gng-design-preview-4dlc.vercel.app'], ['after', 'http://localhost:8052']]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => { try { localStorage.setItem('gng:age', '1'); } catch {} });
    const pg = await ctx.newPage();
    for (const [name, path] of PAGES) {
      try {
        await pg.goto(base + encodeURI(path), { waitUntil: 'networkidle', timeout: 30000 });
        await pg.waitForTimeout(800);
        await pg.screenshot({ path: `${out}/${vw}-${name}-${side}.jpg`, quality: 70, fullPage: false });
        if (name === 'home' || name === 'area' || name === 'domestic') {
          const sel = name === 'area' ? '.areas' : '.area';
          const el = await pg.$(sel);
          if (el) { await el.scrollIntoViewIfNeeded(); await pg.waitForTimeout(800); await pg.screenshot({ path: `${out}/${vw}-${name}2-${side}.jpg`, quality: 70 }); }
          else { await pg.evaluate(() => window.scrollTo(0, window.innerHeight * 2)); await pg.waitForTimeout(500); await pg.screenshot({ path: `${out}/${vw}-${name}2-${side}.jpg`, quality: 70 }); }
        }
      } catch (e) { console.log('fail', vw, side, name, e.message); }
    }
    await ctx.close();
  }
}
await b.close(); srv.close();
