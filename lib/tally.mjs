// お店ランキングの集計（/api/pulse と /api/ranking で使う）。
// 保存先は Upstash Redis（Vercel の Storage から接続すると、環境変数が自動で入る）。未接続なら集計しない。
// 残すのは「日ごと・店ごとの回数」だけ。IP アドレスや閲覧履歴は保存しない。
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
export const enabled = () => Boolean(URL_ && TOKEN);
export const IDS = new Set(JSON.parse(readFileSync(new URL('../src/data/shops.json', import.meta.url), 'utf8')).map((s) => s.id));

// 行動の種類と重み。「行った」は本人の申告、link は公式サイトへの移動、view は説明や体験レポートの閲覧
export const WEIGHT = { been: 5, link: 3, view: 1 };
export const DAYS = 28;
// 順位を出す条件：全体で 200 回以上、かつ 5 回以上の記録がある店が 10 店以上
export const MIN_TOTAL = 200, MIN_SHOP = 5, MIN_SHOPS = 10;
const DAY_LIMIT = 80; // 1 人が 1 日に記録できる回数

async function redis(cmds) {
  const res = await fetch(`${URL_}/pipeline`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!res.ok) throw new Error(`redis ${res.status}`);
  return (await res.json()).map((r) => { if (r.error) throw new Error(r.error); return r.result; });
}
// 日本時間の日付
export const day = (t = Date.now()) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10).replaceAll('-', '');
const env = process.env.VERCEL_ENV === 'production' ? 'p' : 'd'; // プレビューの操作を本番の順位に混ぜない
const key = (kind, d) => `gng:shop:${env}:${kind}:${d}`;

export async function record({ id, kind, undo, who }) {
  const d = day();
  // 重複を防ぐ印。1 日で消え、元の IP アドレスには戻せない
  const seen = createHmac('sha256', TOKEN).update(`${d}|${who}`).digest('base64url').slice(0, 22);
  const mark = `gng:seen:${env}:${seen}:${kind}:${id}`;
  if (undo) {
    const [had] = await redis([['DEL', mark]]);
    if (had) await redis([['ZINCRBY', key(kind, d), '-1', id]]);
    return;
  }
  const [n] = await redis([['INCR', `gng:cap:${env}:${seen}`], ['EXPIRE', `gng:cap:${env}:${seen}`, '86400']]);
  if (n > DAY_LIMIT) return;
  const [fresh] = await redis([['SET', mark, '1', 'NX', 'EX', '86400']]);
  if (fresh) await redis([['ZINCRBY', key(kind, d), '1', id], ['EXPIRE', key(kind, d), String((DAYS + 7) * 86400)]]);
}

// 回数は外に出さず、順位と 5 段階の人気の目安だけを返す
export function rank(counts) {
  const rows = [...counts].map(([id, c]) => ({ id, n: 0, s: 0, ...Object.entries(WEIGHT).reduce((a, [k, w]) => ({ n: a.n + (c[k] || 0), s: a.s + (c[k] || 0) * w }), { n: 0, s: 0 }) })).filter((r) => IDS.has(r.id) && r.n > 0);
  const total = rows.reduce((a, r) => a + r.n, 0);
  const list = rows.filter((r) => r.n >= MIN_SHOP).sort((a, b) => b.s - a.s || b.n - a.n || a.id.localeCompare(b.id));
  if (total < MIN_TOTAL || list.length < MIN_SHOPS) return { status: 'collecting' };
  const top = list[0].s;
  const level = (s) => (s >= top * .6 ? 5 : s >= top * .35 ? 4 : s >= top * .18 ? 3 : s >= top * .08 ? 2 : 1);
  return { status: 'ready', list: list.map((r) => ({ id: r.id, level: level(r.s) })) };
}
export async function ranking() {
  const kinds = Object.keys(WEIGHT);
  const days = Array.from({ length: DAYS }, (_, i) => day(Date.now() - i * 86400e3));
  const res = await redis(kinds.map((k) => ['ZUNION', String(DAYS), ...days.map((d) => key(k, d)), 'WITHSCORES']));
  const counts = new Map();
  kinds.forEach((k, i) => { for (let j = 0; j < res[i].length; j += 2) { const c = counts.get(res[i][j]) || {}; c[k] = Math.max(0, Number(res[i][j + 1])); counts.set(res[i][j], c); } });
  return rank(counts);
}
