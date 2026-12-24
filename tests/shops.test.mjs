// お店ランキングのテスト：順位の計算、記録の API（Redis は手元の模型を使う）、ページの表示
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import * as cheerio from 'cheerio';

const shops = JSON.parse(await readFile('src/data/shops.json', 'utf8'));
const db = { z: new Map(), kv: new Map() };
const run = ([c, ...a]) => {
  if (c === 'INCR') { const n = (db.kv.get(a[0]) || 0) + 1; db.kv.set(a[0], n); return n; }
  if (c === 'SET') { if (db.kv.has(a[0])) return null; db.kv.set(a[0], a[1]); return 'OK'; }
  if (c === 'DEL') return db.kv.delete(a[0]) ? 1 : 0;
  if (c === 'EXPIRE') return 1;
  if (c === 'ZINCRBY') { const z = db.z.get(a[0]) || new Map(); z.set(a[2], (z.get(a[2]) || 0) + Number(a[1])); db.z.set(a[0], z); return z.get(a[2]); }
  if (c === 'ZUNION') { const o = new Map(); for (const k of a.slice(1, 1 + Number(a[0]))) for (const [m, s] of db.z.get(k) || []) o.set(m, (o.get(m) || 0) + s); return [...o].flat().map(String); }
  throw new Error(c);
};
let server, api, pulse, ranking, tally;
before(async () => {
  server = http.createServer(async (q, r) => { let b = ''; for await (const x of q) b += x; r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(JSON.parse(b).map((c) => ({ result: run(c) })))); }).listen(0);
  process.env.KV_REST_API_URL = `http://localhost:${server.address().port}`;
  process.env.KV_REST_API_TOKEN = 'test';
  tally = await import('../lib/tally.mjs');
  pulse = (await import('../api/pulse.mjs')).POST;
  ranking = (await import('../api/ranking.mjs')).GET;
  api = (body, { ip = '1.1.1.1', origin = 'https://x.test', ua = 'Safari' } = {}) => pulse(new Request('https://x.test/api/pulse', { method: 'POST', body: JSON.stringify(body), headers: { origin, host: 'x.test', 'x-real-ip': ip, 'user-agent': ua } }));
});
after(() => server.close());
const count = (kind, id) => db.z.get(`gng:shop:d:${kind}:${tally.day()}`)?.get(id) || 0;

test('同じ人の記録は 1 日 1 回だけ数え、「行った」は取り消せる', async () => {
  const id = shops[0].id;
  for (let i = 0; i < 3; i++) assert.equal((await api({ id, kind: 'been' })).status, 204);
  assert.equal(count('been', id), 1);
  await api({ id, kind: 'been' }, { ip: '2.2.2.2' });
  assert.equal(count('been', id), 2);
  await api({ id, kind: 'been', undo: true });
  await api({ id, kind: 'been', undo: true });
  assert.equal(count('been', id), 1);
  assert.ok(![...db.kv.keys()].some((k) => k.includes('1.1.1.1')), 'IP アドレスを保存していない');
});
test('知らない店・種類、ほかのサイト、ボットの記録は受け付けない', async () => {
  assert.equal((await api({ id: 'nope', kind: 'view' })).status, 400);
  assert.equal((await api({ id: shops[1].id, kind: '__proto__' })).status, 400);
  assert.equal((await api({ id: shops[1].id, kind: 'view' }, { origin: 'https://evil.test' })).status, 403);
  await api({ id: shops[1].id, kind: 'view' }, { ua: 'Googlebot' });
  assert.equal(count('view', shops[1].id), 0);
});
test('1 人が 1 日に記録できる回数に上限がある', async () => {
  for (const s of shops) await api({ id: s.id, kind: 'view' }, { ip: '3.3.3.3' });
  assert.equal(shops.reduce((a, s) => a + count('view', s.id), 0), Math.min(80, shops.length));
});
test('記録が少ないうちは順位を出さず、たまると順位と 5 段階だけを返す', async () => {
  assert.deepEqual(await (await ranking()).json(), { status: 'collecting' });
  for (let i = 0; i < 12; i++) for (let n = 0; n < 30 - i * 2; n++) await api({ id: shops[i].id, kind: 'link' }, { ip: `9.0.${i}.${n}` });
  const r = await (await ranking()).json();
  assert.equal(r.status, 'ready');
  assert.equal(r.list[0].id, shops[0].id);
  for (const x of r.list) { assert.deepEqual(Object.keys(x), ['id', 'level']); assert.ok(x.level >= 1 && x.level <= 5); }
});
test('ランキングページ：店ごとに AI の説明と記事へのリンクがあり、集計中と表示する', async () => {
  const $ = cheerio.load(await readFile('dist/ranking/index.html', 'utf8'));
  assert.ok($('[data-shop]').length >= shops.length * .8, `店が ${$('[data-shop]').length} 件しかない`);
  assert.match($('[data-shop-base]').text(), /集計中/);
  $('[data-shop]').each((_, el) => {
    assert.ok($(el).find('[data-ask-k="about"] dd').text().trim(), $(el).attr('id'));
    assert.match($(el).find('.shop__act a').first().attr('href'), /^\/\d+\/$/);
    assert.ok($(el).find('[data-shop-no]').is('[hidden]'));
  });
});
test('AI の説明に出てくる数字は、もとの記事に書かれている', async () => {
  const cache = new Map();
  const norm = (s) => s.normalize('NFKC').replace(/\s+/g, '');
  const text = async (id) => { if (!cache.has(id)) cache.set(id, norm(cheerio.load(await readFile(`dist/${id}/index.html`, 'utf8'))('article').text())); return cache.get(id); };
  for (const s of shops) {
    const src = (await Promise.all(s.articles.map((id) => text(id).catch(() => '')))).join('\n');
    for (const n of norm(s.ai.about + s.ai.fit + s.ai.tip).match(/\d[\d,]*/g) || []) assert.ok(src.includes(n), `${s.id}: ${n}`);
  }
});
