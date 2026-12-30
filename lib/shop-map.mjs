import {thumbnail} from './shop-art.mjs';
import { load } from 'cheerio';
import { pins } from './pins.mjs';
import { places } from './places.mjs';
import { AppShell, Breadcrumbs, breadcrumbLd, esc, media } from './components.mjs';
import { href } from './content.mjs';
import { icon } from './icons.mjs';

// 地図の中心座標は施設の位置とは限らない。元記事の施設IDが一致する埋め込みだけ使う。
export function mapShops(posts) {
  const byId = new Map(posts.map(p => [p.id, p]));
  const embeds = new Map();
  const shops = [];
  for (const [id, key, country, city, kind, name] of places) {
    const post = byId.get(id);
    if (!post) continue;
    if (!embeds.has(id)) {
      const urls = new Map();
      const $ = load(post.content);
      $('iframe').each((_, el) => {
        for (const src of [$(el).attr('src'), $(el).attr('data-src')]) {
          if (!src?.startsWith('https://www.google.com/maps/embed?pb=')) continue;
          const cid = new URL(src).searchParams.get('pb')?.match(/!1s0x[0-9a-f]+:0x([0-9a-f]+)!/i)?.[1];
          if (cid) urls.set(cid, src);
        }
      });
      embeds.set(id, urls);
    }
    const src = embeds.get(id).get(key);
    if (!src) continue;
    const center = new URL(src).searchParams.get('pb')?.match(/!2d([-.\d]+)!3d([-.\d]+)/);
    const coords = pins[key] || (center ? [+center[2], +center[1]] : []);
    shops.push({ coords, verified: !!pins[key], key, country, city, kind, name, src, path: post.path });
  }
  return shops;
}

export function mapPage(site, assets) {
  const shops = site.mapShops;
  const status = {'7e1b80dc23b58580':'（記事に臨時休業の記載あり）','f1fa674a2617a49b':'（記事に閉業の記載あり）'};
  const crumbs = [{name:'ホーム',path:'/'},{name:'エリア情報',path:'/area/'},{name:'店舗マップ'}];
  const options = field => [...new Set(shops.map(s => s[field]))].map(s => `<option>${esc(s)}</option>`).join('');
  const body = `${Breadcrumbs(crumbs)}
<section class="sm" aria-labelledby="sm-title">
<header class="velvet-map"><img src="${media('noir/seal-search-640.webp')||media('velvet/09-640.webp')}" alt="" width="832" height="467"><div><h1 id="sm-title">${icon('map')} 店舗マップ</h1>
<p>掲載記事から選んだ${new Set(shops.map(s => s.city)).size}エリア・${shops.length}店舗。番号は施設の位置、点線は位置未確認の周辺を示します。</p></div></header>
<div class="sm-filters">
<input type="search" aria-label="店名・地域で検索" placeholder="店名・地域で検索">
<select aria-label="エリア"><option value="">全エリア</option>${options('city')}</select>
<select aria-label="ジャンル"><option value="">全ジャンル</option>${options('kind')}</select>
<button type="button" data-clear>リセット</button></div>
<div class="sm-grid">
<div class="sm-results"><div role="status"></div><div class="sm-list" role="group" aria-label="店舗一覧">
${shops.map((s,i)=>`<button data-num="${i+1}" data-verified="${+s.verified}" data-coords="${s.coords.join(",")}" type="button" data-place="${s.key}" data-city="${esc(s.city)}" data-kind="${esc(s.kind)}" data-map="${esc(s.src)}" data-source-post="${esc(href(s.path))}">${thumbnail(s)}<b>${s.verified?i+1:'周辺'}</b><span><strong>${esc(s.name)}</strong><small>${esc(s.country)}・${esc(s.city)}　${esc(s.kind)}${status[s.key]||''}</small></span></button>`).join('')}
</div></div>
<div class="sm-view" hidden>
<div class="sm-caption" aria-live="polite"><div data-selected-photo></div><div><h2></h2><small></small></div></div>
<div class="sm-frame" aria-label="店舗位置"></div>
<div class="sm-tools"><button type="button" data-focus>選択店へ</button><button type="button" data-around>エリア全体</button><a href="/pickup/">注目店舗 ›</a></div>
<p data-map-error hidden>背景地図を読み込めません。Google マップで場所をご確認ください。</p>
<div class="sm-actions"><a class="btn btn--primary" target="_blank" rel="noopener noreferrer">Google マップで開く ↗</a><a class="btn btn--line">掲載記事を読む</a><a data-review-link class="btn btn--line" href="/rewards/">口コミを試す</a>${site.cast.length?'<a class="btn btn--line" data-cast-link>キャスト名鑑</a>':""}</div>
</div></div>
<noscript>店舗を選ぶには JavaScript を有効にしてください。</noscript>
<p class="sm-note">「イメージ」は業種を表すイラストです。実写は記事掲載時点の写真です。地図が表示されない場合は「Google マップで開く」をお使いください。移転・閉店の可能性があるため、来店前に店舗の公式情報をご確認ください。</p></section>`;
  return AppShell(site,assets,{path:'/map/',title:'店舗マップ',description:'国内・海外の店舗をエリアやジャンルで絞り込み、地図と掲載記事を確認できます。',body,jsonld:[breadcrumbLd(crumbs)]});
}
