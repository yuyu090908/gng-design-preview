// お店ランキングのデータ。src/data/shops.json（記事から取り出した店の情報と、AI が記事だけをもとに書いた説明）を、
// ビルドのたびに記事と照合する。記事から消えた店や、記事の内容と合わなくなった値は表示しない。
import { readFile } from 'node:fs/promises';
import { text } from './data.mjs';

export const SHOP_KINDS = [['ktv', 'カラオケ・KTV'], ['bar', 'バー・クラブ'], ['cabaret', 'キャバクラ・ラウンジ'], ['barber', '理髪店'], ['soap', 'ソープランド'], ['deli', 'デリヘル']];
const COVER = { ktv: 'ktv', bar: 'bar', cabaret: 'cabaret', barber: 'barber', soap: 'soap', deli: 'delivery' };
const norm = (s) => String(s || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();

export async function loadShops(site, media) {
  const list = JSON.parse(await readFile('src/data/shops.json', 'utf8'));
  const byId = new Map(site.posts.map((p) => [p.id, p]));
  const cache = new Map();
  const body = (p) => { if (!cache.has(p.id)) cache.set(p.id, norm(p.title + text(p.content))); return cache.get(p.id); };
  const used = {};
  const cover = (kind) => {
    const n = (used[kind] = (used[kind] || 0) + 1);
    let max = 0;
    while (media(`g7/cover-${COVER[kind]}-${max + 1}-480.webp`)) max++;
    return max ? media(`g7/cover-${COVER[kind]}-${((n - 1) % max) + 1}-480.webp`) : '';
  };
  const shops = [];
  for (const s of list) {
    const names = s.match.map(norm);
    const posts = s.articles.map((id) => byId.get(id)).filter((p) => p && names.some((n) => body(p).includes(n)));
    if (!posts.length) { console.warn(`shops: ${s.id} は記事に見つからないため表示しない`); continue; }
    const facts = {};
    for (const [k, f] of Object.entries(s.facts)) { const p = byId.get(f.from); if (p && body(p).includes(norm(f.v))) facts[k] = f.v; }
    // 店名が題名に入っている体験レポート
    const reports = posts.filter((p) => p.kind === 'report' && names.some((n) => norm(p.title).includes(n.replace(/[「」]/g, ''))));
    shops.push({ ...s, facts, posts: [...reports, ...posts.filter((p) => !reports.includes(p))], reports, updated: posts.reduce((m, p) => (p.modified > m ? p.modified : m), '') });
  }
  // 集計がたまるまでの並び：紹介している記事の数 → 体験レポートの数 → 新しく更新された順
  shops.sort((a, b) => b.posts.length - a.posts.length || b.reports.length - a.reports.length || b.updated.localeCompare(a.updated));
  for (const s of shops) s.cover = cover(s.kind);
  return shops;
}

// 記事の中にある公式サイトへのリンクと、体験レポートのページに印を付ける（クリックと閲覧の集計用）
export function markShops(html, p, shops) {
  for (const s of shops) {
    if (s.link && s.posts.includes(p)) html = html.replaceAll(`<a href="${s.link.replace(/&/g, '&amp;')}"`, `<a data-shop-link="${s.id}" href="${s.link.replace(/&/g, '&amp;')}"`);
    if (s.reports.includes(p)) html = html.replace('</head>', `<meta name="gng-shop" content="${s.id}"></head>`);
  }
  return html;
}
