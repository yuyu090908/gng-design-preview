// ビルド結果（dist/）の回帰テスト：URL の維持、内部リンク、SEO、セキュリティ、アクセシビリティの基本
// 実行：npm run build のあと npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import * as cheerio from 'cheerio';

const DIST = 'dist';
async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p))); else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}
const exists = async (p) => { try { await stat(p); return true; } catch { return false; } };
const files = await walk(DIST);
const pages = await Promise.all(files.map(async (f) => ({ f, $: cheerio.load(await readFile(f, 'utf8')) })));
const index = JSON.parse(await readFile(join(DIST, 'search-index.json'), 'utf8'));

test('記事がすべてページになっている（URL を維持）', async () => {
  assert.ok(index.length > 0);
  for (const p of index) assert.ok(await exists(join(DIST, decodeURI(p.u), 'index.html')), `missing ${p.u}`);
});

test('主要ページがある', async () => {
  for (const p of ['/', '/new/', '/features/', '/search/', '/my-dashboard/', '/404.html', '/sitemap.xml', '/robots.txt']) {
    assert.ok(await exists(p.endsWith('/') ? join(DIST, p, 'index.html') : join(DIST, p)), p);
  }
});

test('本番サイトのページへのリンクが無い（画像と公式お問い合わせ窓口を除く）', () => {
  for (const { f, $ } of pages) {
    $('a[href]').each((_, a) => {
      const h = $(a).attr('href');
      if (f === 'dist/contact/index.html' && $(a).is('[data-origin-form]') && h === 'https://globalnightguide.com/contact/') return;
      assert.ok(!/^https?:\/\/(www\.)?globalnightguide\.com(?!\/wp-content\/)/.test(h), `${f}: ${h}`);
    });
  }
});

test('サイト内リンクが切れていない', async () => {
  const seen = new Set();
  for (const { f, $ } of pages) {
    for (const a of $('a[href^="/"]').toArray()) {
      const h = $(a).attr('href').split('#')[0].split('?')[0];
      if (!h || seen.has(h)) continue;
      seen.add(h);
      const p = decodeURI(h);
      const ok = (await exists(join(DIST, p, 'index.html'))) || (await exists(join(DIST, p)));
      assert.ok(ok, `${f} → ${h}`);
    }
  }
});

test('危険なリンク・インラインスクリプト・style 属性が無い（XSS / CSP）', () => {
  for (const { f, $ } of pages) {
    assert.equal($('a[href^="javascript:"]').length, 0, f);
    $('script').each((_, s) => {
      const t = $(s).attr('type');
      if (t === 'application/ld+json') return;
      assert.ok($(s).attr('src'), `${f}: inline script`);
    });
    assert.equal($('[style]').length, 0, `${f}: style 属性`);
    $('[onclick],[onload],[onerror]').each(() => assert.fail(`${f}: on* 属性`));
    $('a[target="_blank"]').each((_, a) => assert.match($(a).attr('rel') || '', /noopener/, f));
  }
});

test('各ページに h1 が 1 つ、title・description・canonical・OGP がある', () => {
  for (const { f, $ } of pages) {
    assert.equal($('h1').length, 1, `${f}: h1 = ${$('h1').length}`);
    assert.ok($('title').text().trim(), f);
    assert.ok($('link[rel=canonical]').attr('href')?.startsWith('https://'), f);
    assert.ok($('meta[property="og:title"]').attr('content'), f);
    assert.equal($('html').attr('lang'), 'ja');
  }
});

test('構造化データが正しい JSON で、記事には Article と BreadcrumbList がある', () => {
  for (const { f, $ } of pages) {
    const types = $('script[type="application/ld+json"]').toArray().map((s) => JSON.parse($(s).text())['@type']);
    if ($('[data-article]').length) {
      assert.ok(types.includes('Article'), f);
      assert.ok(types.includes('BreadcrumbList'), f);
    }
  }
});

test('ID の重複が無く、画像に alt 属性がある', () => {
  for (const { f, $ } of pages) {
    const ids = $('[id]').toArray().map((e) => $(e).attr('id'));
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    assert.deepEqual(dup, [], `${f}: 重複 ID ${dup.join(',')}`);
    $('img').each((_, im) => assert.ok($(im).attr('alt') !== undefined, `${f}: alt なし ${$(im).attr('src')}`));
  }
});

test('ボタンとリンクに名前がある（スクリーンリーダー）', () => {
  for (const { f, $ } of pages) {
    $('button, a[href]').each((_, el) => {
      const $el = $(el);
      const name = ($el.attr('aria-label') || $el.attr('aria-labelledby') || $el.text() || $el.attr('title') || $el.find('img[alt]').attr('alt') || '').trim();
      assert.ok(name, `${f}: 名前の無い ${el.tagName} ${$el.attr('class') || ''}`);
    });
  }
});

test('サイトマップに全記事が入っている', async () => {
  const sm = await readFile(join(DIST, 'sitemap.xml'), 'utf8');
  for (const p of index) assert.ok(sm.includes(`${p.u}</loc>`), p.u);
});

test('架空のデモデータが残っていない', () => {
  for (const { f, $ } of pages) {
    const t = $('body').text();
    assert.ok(!/lorem ipsum|ダミー|サンプル記事|dummy/i.test(t), f);
  }
});
test("一覧ページの見出しの形", () => { for (const { f, $ } of pages) if ($("[data-listing]").length) assert.ok($(".chero h1").length, f); });

// 4.2：画像・映像の上に説明の文字を重ねない／国別ページはその国のヒーローを使う
test('画像・映像の上に「イメージ映像（AI生成）」などの表記がない', () => {
  for (const { f, $ } of pages) assert.equal($('.art-note').length, 0, f);
});

// 4.4：ジャンル・テーマごとのヒーロー、ジャンルカード、はじめての方への帯
test('ジャンルのページはそのジャンルの背景を使い、映像はページに 1 本まで', async () => {
  const media = await exists(join(DIST, 'assets/media')) ? await readdir(join(DIST, 'assets/media/heroes')).catch(() => []) : [];
  const has = (k) => media.some((n) => n.startsWith(`${k}-poster-640`));
  const want = { 'ソープランド': 'genre-soap', '高級デリヘル': 'genre-luxury', 'キャバクラ': 'genre-lounge', '激安デリヘル': 'genre-casual' };
  for (const { f, $ } of pages) {
    if ($('[data-listing]').length) assert.ok($('[data-cv]').length <= 1, `${f}: 映像が ${$('[data-cv]').length} 本`);
    const h1 = $('.chero h1').first().text().replace(/（.*$/, '');
    const k = want[h1];
    if (k && has(k) && $('[data-listing]').length) assert.ok($(`.chero .cv--${k}`).length, `${f}: ${k} の背景がない`);
  }
});
test('国内ジャンルとテーマの一覧・特集ページに、ジャンルのカードとはじめての方への帯がある', () => {
  const feat = pages.find((p) => p.f === join(DIST, 'features/index.html'));
  if (!feat) return;
  if (!feat.$('.area--genre').length) return; // 素材が無いビルドでは出さない
  assert.ok(feat.$('.gband').length, '特集ページに帯がない');
  for (const { f, $ } of pages) if ($('.area--genre[aria-current="page"]').length) assert.ok($('.carousel--genre .carousel__item').first().find('[aria-current="page"]').length, `${f}: いまのジャンルが先頭にない`);
});

test('5.1.1：画像ごとの注記は出さず、AI 生成・架空のモデルの説明はフッターに 1 か所だけ示す', () => {
  for (const { f, $ } of pages) {
    assert.ok(!$('.aitag, .ainote, .mfig__note, .chero__note').length, `${f}: 画像ごとの注記が残っている`);
    assert.ok($('.ft__c').text().includes('人物は架空のモデル'), `${f}: フッターに AI 生成の説明がない`);
    assert.ok(!$('.area--genre .cv--genre-lounge-cast, .area--genre img[src*="genre-lounge-cast"]').length, `${f}: ジャンルカードにヒーロー用の素材`);
  }
});

test('エリア・ジャンルのカードとラウンジ紹介には夜景や店内の素材を使う', () => {
  for (const { f, $ } of pages) {
    assert.equal($('.area--art img[src*="/cards/"], .mfig img[src*="lineup-"], .cv--premium-trio').length, 0, f);
    if ($('.pband').length) assert.ok($('.pband img[src*="stage-premium"]').length, f);
    if ($('.lline').length) {
      assert.ok($('.lline img[src*="night-live"], .lline img[src*="community-question"]').length, f);
    }
  }
});

test('5.2：ヒーロー・見出しの背景・帯の画像や動画は、ほかのページと重ならない', () => {
  const group = (f) => {
    let p = f.replace(/^dist/, '').replace(/index\.html$/, '');
    if (/^\/page\/\d+\/$/.test(p)) return '/new/';
    return p.replace(/page\/\d+\/$/, '');
  };
  const use = new Map();
  const add = (k, g) => { if (!k) return; if (!use.has(k)) use.set(k, new Set()); use.get(k).add(g); };
  const name = (src) => (src || '').split('/').pop().replace(/-(poster-\d+|\d+)\.[0-9a-f]+\.(webp|avif)$/, '');
  for (const { f, $ } of pages) {
    const g = group(f);
    $('.hero .cv, .chero .cv, .ph .cv, .pband .cv, .gband .cv').each((_, el) => add(($(el).attr('class').match(/cv--([a-z0-9-]+)/) || [])[1], g));
    $('.ph__art, .nf__bg, .gband__bg, .chero__bg, .hero__bg').each((_, el) => { const s = $(el).attr('src'); if (s && s.includes('/assets/media/')) add(name(s), g); });
  }
  const dup = [...use].filter(([, s]) => s.size > 1).map(([k, s]) => `${k}: ${[...s].slice(0, 4).join(', ')}`);
  assert.deepEqual(dup, [], `同じ素材を複数のページで使っている：\n${dup.join('\n')}`);
});

test('案内とライブラリのパネルには用途に合わせた装飾画像を付ける', async () => {
  const art = new Set();
  for (const { f, $ } of pages) {
    for (const el of $('.step, .lib__p, .safe__a, .gstep, .src__h').toArray()) {
      const pic = $(el).find('img.panel-art, img.tile-art');
      assert.equal(pic.length, 1, f);
      assert.equal(pic.attr('alt'), '', f);
      art.add(pic.attr('src'));
    }
    if ($('.steps').length) {
      const imgs = $('.step .panel-art').toArray().map((el) => $(el).attr('src').split('/').pop().split('.')[0]);
      assert.deepEqual(imgs, ['panel-pin', 'panel-search', 'panel-bookmark', 'panel-shield'], f);
    }
  }
  for (const path of art) assert.ok(await exists(join(DIST, path)), path);
});

// 6.0：軌道から路地へ
test('6.0：衛星マップのピンは記事のある国を指し、NASA の出典を示す', async () => {
  const area = pages.find((p) => p.f === join(DIST, 'area/index.html'));
  if (!area.$('.omap').length) return;
  const links = area.$('.omap__p').toArray().map((a) => area.$(a).attr('href'));
  assert.equal(links.length, area.$('.areas .area').length, 'カードとピンの国の数が違う');
  for (const h of links) assert.ok(await exists(join(DIST, decodeURI(h), 'index.html')), h);
  for (const { f, $ } of pages) for (const el of $('.omap, .sat').toArray()) assert.ok($(el).find('.credit a[href*="science.nasa.gov"]').length, `${f}: 出典がない`);
});
test('6.0：国別ページにはその国の衛星画像と時差があり、2 ページ目以降には出さない', () => {
  for (const { f, $ } of pages) {
    if (!$('.sat').length) continue;
    assert.ok(!/page\/\d+\//.test(f), f);
    const pin = $('.sat__pin').attr('class').match(/sat__pin--(\w+)/)[1];
    assert.ok($('.sat__img').attr('src').includes(`/sat-${pin}-`), f);
    assert.match($('.sat [data-tz-diff]').text(), /^日本(と同じ時刻|より.+(早|遅)い)$/, f);
  }
});
test('6.0：1 回だけ再生する映像は TOP の「国と街から探す」の帯だけ', () => {
  for (const { f, $ } of pages) assert.equal($('[data-once]').length, f === join(DIST, 'index.html') && $('.oband [data-cv]').length ? 1 : 0, f);
});

// 7.0：ステージ、条件検索、名鑑、話題と種類
test('7.0：TOP の並びと、条件で探すフォームの選択肢が正しい', () => {
  const { $ } = pages.find((p) => p.f === join(DIST, 'index.html'));
  assert.ok($('.stage h1').length === 1 && $('.stage .slide').length === 5);
  const form = $('[data-finder]');
  assert.equal(form.attr('action'), '/search/');
  assert.equal(form.attr('method') || 'get', 'get');
  for (const n of ['cat', 'g', 'y', 'q']) assert.ok(form.find(`[name="${n}"]`).attr('aria-label') || form.find(`label:has([name="${n}"]), label[for="${form.find(`[name="${n}"]`).attr('id')}"]`).length, `${n} にラベルがない`);
});
test('7.0：セラピスト名鑑は 20 歳以上だけを載せ、すべて紹介記事につながる', async () => {
  const cast = pages.find((p) => p.f === join(DIST, 'cast/index.html'));
  if (!cast) return; // 紹介記事が無いビルドでは出さない
  const li = cast.$('[data-cast-list] > li').toArray();
  assert.ok(li.length > 0);
  for (const el of li) {
    assert.ok(Number(cast.$(el).attr('data-age')) >= 20);
    assert.ok(await exists(join(DIST, decodeURIComponent(cast.$(el).find('a.ac__a').attr('href')), 'index.html')));
  }
});
test('7.0：検索データの話題と種類は、画面の選択肢にあるものだけ', async () => {
  const idx = JSON.parse(await readFile(join(DIST, 'search-index.json'), 'utf8'));
  const { $ } = pages.find((p) => p.f === join(DIST, 'index.html'));
  const opts = (n) => new Set($(`[data-finder] select[name="${n}"] option`).toArray().map((o) => $(o).attr('value')));
  const g = opts('g'), y = opts('y');
  assert.ok(g.size > 1 && y.size > 1);
  for (const p of idx) { assert.ok(g.has(p.g), `${p.u}: ${p.g}`); assert.ok(y.has(p.y), `${p.u}: ${p.y}`); }
});

test('7.1：話題のパネルの件数は検索データと一致し、立体文字は中身の文字と同じ', () => {
  const { $ } = pages.find((p) => p.f === join(DIST, 'index.html'));
  const tp = $('.tp').toArray();
  assert.ok(tp.length >= 6);
  for (const el of tp) {
    const k = new URL($(el).attr('href'), 'https://x').searchParams.get('g');
    assert.equal(parseInt($(el).find('.tp__n').text(), 10), index.filter((p) => p.g === k).length, k);
  }
  for (const { f, $: q } of pages) q('.lx').each((_, el) => assert.equal(q(el).attr('data-t'), q(el).text(), f));
});

test('7.4：TOP に 16 種のバナーが 1 回ずつあり、どのページにも自分へのバナーと同じバナーの重複が無い', () => {
  for (const { f, $ } of pages) {
    const self = f.slice(DIST.length).replace(/index\.html$/, '');
    const src = $('.bnr img').toArray().map((e) => $(e).attr('src'));
    assert.equal(new Set(src).size, src.length, f);
    if (self === '/') assert.equal(src.length, 16);
    $('.bnr').each((_, e) => { assert.notEqual(decodeURI($(e).attr('href')), decodeURI(self), f); assert.ok($(e).find('.bnr__c b').text() && $(e).find('img').attr('alt'), f); });
  }
});
test('7.4：提供バナーを AI 生成・架空と断定しない（確認できていないため）', async () => {
  for (const { f, $ } of pages) {
    const t = $('.ft__c').text();
    assert.ok(t.includes('当サイトが AI で生成したイメージ画像・映像の人物は架空のモデルです'), f);
    assert.ok(t.includes('「GLOBAL NIGHT GUIDE」の文字が入ったバナーは、この説明の対象に含みません'), f);
    assert.ok(!t.includes('バナーや見出し、記事カードの画像'), f);
    $('.bnr').each((_, e) => assert.ok(!/AI|架空|実在/.test($(e).text() + $(e).find('img').attr('alt')), f));
  }
  const m = JSON.parse(await readFile('src/media/manifest.json', 'utf8'));
  const b = m.assets.filter((a) => a.key.startsWith('g7/bnr-'));
  assert.equal(b.length, 16);
  for (const a of b) assert.ok(a.rights.includes('未確認') && !a.source.includes('Higgsfield'), a.key);
});

test('ランキングの画像がない記事には空の画像URLを出力しない', () => {
  for (const { f, $ } of pages) {
    $('.rtop__m').each((_, el) => {
      const media = $(el);
      assert.ok(media.find('img').attr('src')?.trim() || media.find('.noimg').length, f);
    });
  }
});

test('外部の送信フォームは公式サイトにだけ移動し、個人情報をURLには含めない', () => {
  for (const { $, f } of pages) {
    assert.equal($('.form--wp').length, 0, f);
    $('[data-origin-form]').each((_, a) => {
      const url = new URL($(a).attr('href'));
      assert.equal(url.origin, 'https://globalnightguide.com', f);
      assert.equal(url.search, '', f);
      assert.equal($(a).attr('rel'), 'noopener noreferrer', f);
    });
  }
});
