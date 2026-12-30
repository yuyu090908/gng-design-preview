// 各ページのテンプレート。共通コンポーネント（components.mjs）を組み合わせて作る。
import { directory, highlights, topPicks } from './discover.mjs';
import { icon } from './icons.mjs';
import { cleanContent, href } from './content.mjs';
import { ORIGIN, COUNTRY, COUNTRY_EN, text } from './data.mjs';
import { KINDS, TOPIC_LABEL } from './facets.mjs';
import { GEO, offsetFromJapan, offsetLabel } from './geo.mjs';
import {
  AppShell, ArticleCard, ArticleGrid, ArticleList, SwipeCarousel, Lux, SectionHead, TabNavigation, Pagination, Breadcrumbs, breadcrumbLd,
  TableOfContents, EmptyState, SkeletonLoader, GlobalSearch, SaveButton, CategoryPills, Globe, cardTags, catBadge, esc, ymd, sameDay, img, SITE, SITE_EN, CANONICAL, setMedia, media, BgImg,
} from './components.mjs';

export const PER_PAGE = 12;

const orgLd = () => ({ '@context': 'https://schema.org', '@type': 'Organization', name: SITE, alternateName: SITE_EN, url: CANONICAL + '/' });
const shortName = (c) => c.name.replace(/風俗$/, '');
const trailOf = (site, c) => { const t = []; for (let x = c; x; x = site.catById.get(x.parent)) t.push(x.id); return t; };

// 背景のイラスト（コードで描いたオリジナルの夜景。写真ではない）
const ART = {};
export function setArt(a, m = {}) { Object.assign(ART, a); ART.tokyo = a['hero-tokyo']; ART.bangkok = a['hero-bangkok']; ART.map = a['asia-map']; setMedia(m); }
// リポジトリ内の素材（src/media）。無いときは undefined を返し、呼び出し側は従来の画像に戻る
const M = media;
function PanelImage(key, cls = 'panel-art') {
  // 写真を使わないビルドでは同じモチーフの SVG を使う。
  const id = {pin:'area',search:'search',bookmark:'bookmark',clock:'clock',shield:'shield',book:'welcome'}[key];
  const object = {pin:'city',search:'search',bookmark:'journal',clock:'travel',book:'journal',help:'search'}[key];
  const src = (object && M('noir/seal-'+object+'-640.webp')) || (id && M(`noir/maison-${id}-640.webp`)) || (key==='help' && M('noir/faq-640.webp')) || M(`panels/panel-${key}.webp`) || ART[`panel-${key}`];
  return src ? `<img class="${cls}" src="${src}" alt="" width="560" height="144" loading="lazy" decoding="async">` : '';
}
// ポスター画像：<名前>-640.webp / -1280.webp / -1920.webp（AVIF があれば優先）
function Poster(base, { cls = '', sizes = '100vw', eager = false, alt = '', w = 1280, h = 731 } = {}) {
  const ws = [480, 640, 960, 1120, 1280, 1920].filter((x) => M(`${base}-${x}.webp`));
  if (!ws.length) return '';
  const set = (ext) => ws.filter((x) => M(`${base}-${x}.${ext}`)).map((x) => `${M(`${base}-${x}.${ext}`)} ${x}w`).join(', ');
  const avif = set('avif');
  const fallback = M(`${base}-${ws.includes(1280) ? 1280 : ws[ws.length - 1]}.webp`);
  const lazy = eager === 'auto' ? '' : eager ? ' fetchpriority="high"' : ' loading="lazy"';
  return `<picture>${avif ? `<source type="image/avif" srcset="${avif}" sizes="${sizes}">` : ''}<img class="${cls}" src="${fallback}" srcset="${set('webp')}" sizes="${sizes}" alt="${esc(alt)}" width="${w}" height="${h}"${lazy} decoding="async"></picture>`;
}
// 背景映像（CinematicVideoBackground）：ポスター → 動画。動画は画面に入ってから JS が読み込む
// key: heroes/home-tokyo など。prio: 1 が最優先
function Cinematic(key, { cls = '', prio = 1, eager = true, sizes = CINE_SIZES, toggle = false, once = false } = {}) {
  const poster = Poster(`${key}-poster`, { cls: 'cv__poster', sizes, eager });
  if (!poster) return '';
  const d = M(`${key}-desktop.mp4`), m = M(`${key}-mobile.mp4`);
  const name = key.split('/').pop();
  return `<div class="cv cv--${name} ${cls}" ${d ? `data-cv${once ? ' data-once' : ''} data-prio="${prio}" data-d="${d}"${m ? ` data-m="${m}"` : ''}` : ''} aria-hidden="true">${poster}</div>${d && toggle ? `<button class="cv__toggle" type="button" data-cv-toggle aria-pressed="false" aria-label="背景の映像を停止する">${icon('pause', { size: 14 })}<span data-cv-toggle-l>映像を停止</span></button>` : ''}`;
}
const CINE_SIZES = '(min-width: 1024px) 84vw, 100vw';
// ポスター画像の先読み（<picture> と同じ候補・同じ sizes を渡し、二重に読み込まないようにする）
const cinematicPreload = (key) => {
  const base = `${key}-poster`;
  const ext = M(`${base}-640.avif`) ? 'avif' : 'webp';
  const list = [640, 960, 1280, 1920].filter((x) => M(`${base}-${x}.${ext}`));
  return list.length ? { srcset: list.map((x) => `${M(`${base}-${x}.${ext}`)} ${x}w`).join(', '), sizes: CINE_SIZES, type: `image/${ext}` } : '';
};
// 動画が利用できない場合は同梱の夜景イラストを使う。
const HERO_MEDIA = { tokyo: 'heroes/home-tokyo', bangkok: 'heroes/overseas-bangkok', domestic: 'heroes/domestic', new: 'night-live/night-live', overseas: 'night-passport/night-passport', misc: 'night-radar/night-radar' };
// 5.2：ヒーローは 1 ページに 1 つの専用素材。専用素材が無いときは画像を出さない（ほかのページと同じ素材を使い回さない）
const DEDICATED = new Set(['new', 'overseas', 'misc']);
// 国別ページのヒーロー（heroes/country-<国名>）。素材が無い国はバンコクの映像を使う
// TOP は 5.0 の世界の夜景（home-global）があればそちらを使う
// 6.0：軌道から路地への素材（orbit/）があれば最優先で使う
const orbitKey = (key) => { const k = `orbit/${key === 'tokyo' ? 'home' : key}`; return M(`${k}-poster-640.webp`) ? k : ''; };
const heroKey = (key) => orbitKey(key) || (/^(country|genre|theme)-/.test(key) ? `heroes/${key}` : key === 'tokyo' && M('heroes/home-global-poster-640.webp') ? 'heroes/home-global' : HERO_MEDIA[key]);
export const hasCountryHero = (en) => !!orbitKey(`country-${en}`) || !!M(`heroes/country-${en}-poster-640.webp`);
function HeroImg(key, cls) {
  const cine = heroKey(key) && Cinematic(heroKey(key), { cls, toggle: true, once: heroKey(key) === 'orbit/home' });
  if (cine) return cine;
  if (DEDICATED.has(key)) return '';
  if (key === 'domestic') key = 'tokyo';
  const svg = ART[key];
  return `<img class="${cls}" src="${svg}" alt="" width="1600" height="560" fetchpriority="high" decoding="async">`;
}
const heroPreload = (key) => (heroKey(key) && cinematicPreload(heroKey(key))) || ART[key === 'domestic' ? 'tokyo' : key];


// ジャンル・テーマごとの背景素材（heroes/<key>-poster / -desktop.mp4）。素材が無いジャンルは従来の夜景に戻る
const GENRE = {
  国内風俗: { g7: 'domestic', cut: 'domestic', key: 'domestic', media: 'heroes/domestic', en: 'JAPAN', scene: 'street' },
  ソープランド: { g7: 'soap', cut: 'soap', key: 'genre-soap', en: 'SOAPLAND' },
  高級デリヘル: { g7: 'luxury', cut: 'luxury', key: 'genre-luxury', en: 'LUXURY', scene: 'coupe' },
  キャバクラ: { g7: 'lounge', cut: 'lounge', key: 'genre-lounge', en: 'LOUNGE', scene: 'lounge' },
  激安デリヘル: { g7: 'casual', cut: 'casual', key: 'genre-casual', en: 'CASUAL' },
  セフレ: { g7: 'encounter', cut: 'encounter', key: 'theme-encounter', en: 'ENCOUNTERS', scene: 'encounter' },
  精力剤: { g7: 'wellness', cut: 'wellness', key: 'theme-wellness', en: 'WELLNESS' },
  HOWTO: { g7: 'howto', cut: 'guide', key: 'theme-guide', en: 'HOW TO' },
};
const genreOf = (c) => {
  const g = c && GENRE[c.name];
  return g && M(`${g.media || `heroes/${g.key}`}-poster-640.webp`) ? g : null;
};

// 国内ジャンルとテーマ（重複を除き、素材のあるものだけ）
function genres(site) {
  const seen = new Set();
  return [site.byName('国内風俗'), ...site.groups.japan, ...site.groups.themes].filter((c) => c && !seen.has(c.id) && seen.add(c.id) && genreOf(c));
}
// 記事に写真がない場合は、具体的な国を優先し、次にジャンルの情景を使う。
export function articleCover(p) {
  if (p.cast) return p.cast.photo || p.hero || '';
  if (p.hero) return p.hero;
  const cats = [p.cat, ...(p.cats || []), p.top].filter(Boolean);
  const country = cats.find((c) => COUNTRY_EN[shortName(c)]);
  const category = country || cats.find(genreOf) || cats.find((c) => c.name === '海外風俗');
  const cover = category && categoryImage(category);
  return cover || M('features/editorial-feature-poster-640.webp') || '';
}

// 一覧と検索には同じ挿絵を使い、見出しの映像は従来どおり残す。
function genrePoster(genre) {
  const motif = {domestic:'street',soap:'soap',luxury:'escort',casual:'delivery',howto:'journal',wellness:'wellness',encounter:'encounter'}[genre.g7];
  if (motif && M('noir/seal-'+motif+'-640.webp')) return 'noir/seal-'+motif;
  if(M(`noir/lumi-${genre.g7}-640.webp`)) return 'noir/lumi-'+genre.g7;
  const mood = { domestic:'noir/street', soap:'noir/sauna', luxury:'noir/luxury', lounge:'noir/japan', casual:'velvet/15', howto:'velvet/02', encounter:'velvet/03', wellness:'noir/wellness' }[genre.g7];
  if (mood && M(`${mood}-640.webp`)) return mood;
  if (M(`g7/genre-${genre.g7}-640.webp`)) return `g7/genre-${genre.g7}`;
  const scene = genre.scene && `panels/${genre.scene}-poster`;
  return scene && M(`${scene}-640.webp`) ? scene : `heroes/${genre.key}-poster`;
}

function categoryImage(c) {
  const region = COUNTRY_EN[shortName(c)]?.toLowerCase();
  const genre = genreOf(c);
  if (region) return M(`noir/${region}-640.webp`) || M(`regions/${region}-480.webp`);
  if (genre) return M(`${genrePoster(genre)}-640.webp`);
  if (c.name === '海外風俗') return M('night-passport/night-passport-poster-640.webp');
  return M('night-radar/night-radar-poster-640.webp');
}

function thumbnail(src) {
  return src ? `<img class="tile-photo" src="${esc(img(src, 256))}" alt="" width="80" height="60" loading="lazy" decoding="async">` : '';
}

function chips(categories) {
  return `<ul class="chips category-tiles">${categories.map((c) => `<li>
    <a class="chip" href="${href(c.path)}">${thumbnail(categoryImage(c))}${catBadge(c)}
      <span>${esc(c.name)}</span><span class="chip__n">${c.posts.length}</span>
    </a></li>`).join('')}</ul>`;
}

function GenreCard(c, cur) {
  const g = genreOf(c);
  const art = Poster(genrePoster(g), { cls: 'area__img', sizes: '(min-width: 1024px) 320px, 60vw', w: 1280, h: 716 });
  return `<a class="area area--art area--genre" href="${href(c.path)}"${c === cur ? ' aria-current="page"' : ''}>${art}${art ? AI_TAG : ''}<span class="area__b"><span class="area__jp">${esc(c.name)}</span><span class="area__en">${esc(g.en)}<span class="area__n">${c.posts.length}<small>記事</small></span>${icon('right', { size: 12 })}</span></span></a>`;
}
const GenreRow = (site, id, cur = null) => { const all = genres(site); const list = cur && all.includes(cur) ? [cur, ...all.filter((c) => c !== cur)] : all; return list.length ? SwipeCarousel({ id, label: 'ジャンル', cls: 'carousel--genre', items: list.map((c) => GenreCard(c, cur)) }) : ''; };
const GenreSection = (site, id, cur = null, { title = 'ジャンル・テーマから探す', sub = '国内のジャンルと読みもののテーマ' } = {}) => { const row = GenreRow(site, `car-${id}`, cur); return row ? `<section class="sec" aria-labelledby="${id}">${SectionHead({ ic: 'layers', title, sub, id })}${row}</section>` : ''; };
// はじめての方への帯（書斎の静止画を背景に、ガイドとよくある質問へ）
function GuideBand() {
  // 各入口の挿絵はガイドやライブラリと揃える。
  const steps = [['book', '記事の読み方', 'カテゴリ・エリア・タグから探す方法', '/guide/'], ['bookmark', '保存と閲覧履歴', 'あとで読む記事をこの端末に保存', '/my-dashboard/#saved'], ['help', 'よくある質問', '使い方と注意点への回答', '/faq/']];
  return `<section class="gband gband--plain" aria-labelledby="gband-t"><div class="gband__in"><h2 class="gband__t" id="gband-t">はじめての方へ</h2><p class="gband__d">法律や現地のルールは地域ごとに異なります。利用前に必ず最新の情報を確認してください。</p></div><ul class="gband__steps">${steps.map(([ic, t, d, h]) => `<li><a class="gstep" href="${h}">${PanelImage(ic, 'tile-art')}<span class="gstep__b"><span class="gstep__t">${t}</span><span class="gstep__d">${d}</span></span>${icon('right', { size: 14 })}</a></li>`).join('')}</ul></section>`;
}
// じっくり読みたい記事（本文の長い順。1 件を大きく、3 件をリストで）
function DeepPick(posts, exclude, title) {
  const ex = new Set(exclude);
  const list = [...posts].filter((p) => !ex.has(p)).sort((a, b) => b.readMin - a.readMin).slice(0, 4);
  if (list.length < 4) return '';
  return `<section class="sec" aria-labelledby="cdp-t">${SectionHead({ ic: 'book', title: 'じっくり読みたい記事', sub: `${title}の中で本文の長い記事`, id: 'cdp-t' })}<div class="bento"><div class="bento__lead">${ArticleCard(list[0], { variant: 'feature' })}</div><div class="bento__subs">${list.slice(1).map((p) => ArticleCard(p, { variant: 'list' })).join('')}</div></div></section>`;
}

const AI_TAG = ''; // 5.1.1：画像ごとの注記はやめ、フッターに 1 行だけ表示する
const aiNote = () => '';
// 7.2：g7 の表紙画像（480・960px）をそのまま使う
function G7Fig(key, { sizes, alt }) {
  const [a, b] = [480, 960].map((w) => M(`${key}-${w}.webp`));
  return a && b ? `<img class="mfig__img" src="${b}" srcset="${a} 480w, ${b} 960w" sizes="${sizes}" width="960" height="542" alt="${esc(alt)}" loading="lazy" decoding="async">` : '';
}
function SceneFig(base, { cls, sizes, w, h, alt }) {
  const pic = base.startsWith('g7/') ? G7Fig(base, { sizes, alt }) : Poster(base, { cls: 'mfig__img', sizes, w, h, alt });
  return pic ? `<figure class="mfig ${cls}">${pic}${base === 'velvet/04' ? '<figcaption class="velvet-label">イメージ画像・架空のモデル</figcaption>' : ''}</figure>` : '';
}
// 横スクロールで街並みから店内、窓外の夜景へ。
function LoungeLineup() {
  const scenes = [
    ['night-live/night-live', '水辺にネオンが映る夜の飲食店街'],
    ['community/community-question', '照明を落としたラウンジのソファ席'],
    ['g7/cover-lounge-1', 'テーブルを囲んで会話を楽しむ二人'],
    M('panels/coupe-poster-640.webp')
      ? ['panels/coupe', 'チェリーを添えたカクテルグラス']
      : ['heroes/theme-encounter', '夜景を望むカウンターに並ぶグラス'],
    ['heroes/home-tokyo', '東京タワーと都心の夜景'],
  ];
  const figs = scenes.map(([key, alt]) => SceneFig(key.startsWith('g7/') ? key : `${key}-poster`, {
    cls: 'mfig--line', sizes: '(min-width: 1024px) 240px, (min-width: 640px) 30vw, 44vw',
    w: 1280, h: 716, alt: `${alt}（AI生成）`,
  })).filter(Boolean);
  return figs.length ? `<section class="sec lline" aria-labelledby="ll-t">${SectionHead({ ic: 'sparkles', title: 'ラウンジの華やかな夜', sub: 'お店の雰囲気を伝えるイメージ。実在の店舗・キャストとは関係ありません', id: 'll-t' })}<div class="lline__row" tabindex="0" role="group" aria-label="夜の街並みとラウンジの風景">${figs.join('')}</div></section>` : '';
}
// TOP の PREMIUM NIGHT 帯
function PremiumBand(site) {
  const lounge = site.byName('キャバクラ'), luxury = site.byName('高級デリヘル');
  const pic = StageImg('stage-premium', { cls: 'pband__img', eager: false });
  if (!pic) return '';
  return `<section class="pband" aria-labelledby="pband-t">${pic}<div class="pband__in"><h2 class="pband__t" id="pband-t">${Lux('大人の夜を、<br>いちばん華やかに。', 'pink')}</h2><p class="pband__d">ラウンジ・キャバクラの楽しみ方と、高級店の選び方。料金の目安と遊び方を、はじめての方にもわかるように整理しています。</p><div class="pband__act">${lounge ? `<a class="btn btn--primary" href="${href(lounge.path)}">キャバクラの記事${icon('right', { size: 14 })}</a>` : ''}${luxury ? `<a class="btn btn--line" href="${href(luxury.path)}">高級デリヘルの記事${icon('right', { size: 14 })}</a>` : ''}</div></div></section>`;
}
function LoungeIntro() {
  const counter = SceneFig('community/community-empty-poster', { cls: 'mfig--portrait', sizes: '(min-width: 1024px) 280px, 100vw', w: 1280, h: 716, alt: 'ボトルが並ぶバーのカウンター席（AI生成）' });
  const welcome = SceneFig('g7/cover-lounge-2', { cls: 'mfig--wide', sizes: '(min-width: 1024px) 420px, 100vw', w: 1280, h: 716, alt: 'ラウンジの入口で客を迎えるスタッフ（AI生成）' });
  if (!counter && !welcome) return '';
  return `<section class="sec lintro" aria-labelledby="li-t">${SectionHead({ ic: 'sparkles', title: 'キャバクラの楽しみ方', sub: 'はじめての方へ、お店の雰囲気と料金の目安', id: 'li-t' })}<div class="lintro__grid">${counter}<div class="lintro__b panel"><p>キャバクラは、ドレス姿のキャストがお酒の席で会話を楽しませてくれる接客のお店です。料金はセット料金（時間制）に、指名料・ドリンク代・サービス料などが加わる仕組みが一般的です。</p><p>このカテゴリでは、エリアごとの相場や遊び方、気をつけたい点を記事にまとめています。料金や営業時間は変わることがあるため、最新の情報は各店舗の公式情報で確認してください。</p></div>${welcome}</div></section>`;
}

// エリアの一覧（日本＝国内風俗、海外は記事数の多い順）
function areas(site) {
  const jp = site.byName('国内風俗');
  return [...(jp ? [{ c: jp, jp: '日本', en: 'JAPAN' }] : []), ...site.groups.world.map((c) => ({ c, jp: shortName(c), en: COUNTRY_EN[shortName(c)] || '' }))];
}
function AreaCard({ c, jp, en }, { eager = false } = {}) {
  const key = (en || '').toLowerCase();
  const land = key && M(`g7/land-${key}-420.webp`);
  const portrait = key && Poster(`noir/${key}`, { cls:'area__img', sizes:'(min-width: 1024px) 280px, 48vw', eager, w:640, h:360 });
  const art = (!land && portrait) || (land ? `<img class="area__img" src="${land}" srcset="${land} 420w, ${M(`g7/land-${key}-760.webp`)} 760w" sizes="(min-width: 1024px) 240px, 45vw" alt="" width="420" height="560" loading="lazy" decoding="async">` : key && Poster(`regions/${key}`, { sizes: '(min-width: 1024px) 260px, 45vw', eager: false, w: 960, h: 720 }));
  if (art) return `<a class="area area--art area--land" href="${href(c.path)}">${art}${AI_TAG}<span class="area__b"><span class="area__jp">${esc(jp)}</span><span class="area__en">${esc(en)}<span class="area__n">${c.posts.length}<small>記事</small></span></span></span></a>`;
  const cover = c.posts.find((p) => p.thumb)?.thumb;
  return `<a class="area" href="${href(c.path)}">${cover ? `<img src="${esc(img(cover, 384))}" alt="" width="520" height="293" loading="${eager ? 'eager' : 'lazy'}" decoding="async">` : `<span class="noimg" aria-hidden="true">${Globe(28)}</span>`}<span class="area__b"><span class="area__jp">${esc(jp)}</span><span class="area__en">${esc(en)}<span class="sr">（${c.posts.length}記事）</span>${icon('right', { size: 12 })}</span></span></a>`;
}
const AreaRow = (list, id) => SwipeCarousel({ id, label: 'エリア', cls: 'carousel--area', items: list.map((a, i) => AreaCard(a, { eager: i < 4 })) });

// ランキング（元サイトの人気記事ウィジェットの順番。閲覧数は持っていないので表示しない）
function RankList(list, { ranked = true } = {}) {
  return `<ol class="rkl${ranked ? '' : ' rkl--plain'}">${list.map((p, i) => `<li><a class="rki" href="${href(p.path)}">${ranked ? `<span class="rk rk--${Math.min(i + 1, 4)}"><span class="sr">第</span>${i + 1}<span class="sr">位</span></span>` : ''}<span class="rki__img">${p.thumb ? `<img src="${esc(img(p.thumb, 256))}" alt="" width="520" height="293" loading="lazy" decoding="async">` : `<span class="noimg">${Globe(18)}</span>`}</span><span class="rki__b"><span class="rki__t">${esc(p.title)}</span><span class="rki__m">${icon('calendar', { size: 12 })}<time datetime="${esc(p.date)}">${ymd(p.date)}</time></span></span></a></li>`).join('')}</ol>`;
}
// マイライブラリ（保存・続きから読む）。中身はこの端末の保存データだけを使って画面側で描く
function LibraryPanels() {
  return `<section class="sec" aria-labelledby="sec-lib">
  ${SectionHead({ ic: 'bookmark', title: 'マイライブラリ', sub: 'この端末だけに保存されます', id: 'sec-lib', more: '/my-dashboard/', moreLabel: 'マイページを開く' })}
  <div class="lib">
    <div class="panel lib__p" data-saved-mini>
      ${PanelImage('bookmark')}
      <h3 class="lib__t">${icon('bookmark', { size: 18 })}保存した記事<span class="pnl__n" data-saved-total></span></h3>
      <ul class="smini" data-saved-mini-list></ul>
      <a class="smini__add" href="/my-dashboard/#saved">${icon('right', { size: 14 })}<span data-saved-mini-hint>記事の保存ボタンを押すと、ここに表示されます</span></a>
    </div>
    <div class="panel lib__p" data-continue>
      ${PanelImage('clock')}
      <h3 class="lib__t">${icon('clock', { size: 18 })}続きから読む</h3>
      <ul class="smini" data-continue-list></ul>
      <p class="lib__empty" data-continue-empty>閲覧履歴はオフになっています。オンにすると、読みかけの記事をここから再開できます。</p>
      <a class="smini__add" href="/my-dashboard/#settings">${icon('shield', { size: 14 })}<span data-continue-hint>閲覧履歴の設定を開く</span></a>
    </div>
  </div>
</section>`;
}

// 安全・法律・文化の情報（断定的な法律情報は書かず、確認先と注意点の入口だけを置く）
function SafetyPanel() {
  const items = [
    ['/guide/', 'book', 'はじめての方へ', 'サイトの使い方と、記事を読むときの注意点'],
    ['/faq/', 'help', 'よくある質問', '保存・履歴・表示設定などの疑問'],
    ['/search/?q=' + encodeURIComponent('注意点'), 'search', '注意点の記事を探す', 'トラブルを避けるためのポイント'],
    ['/my-dashboard/#settings', 'shield', 'プライバシー設定', '履歴・保存データの管理と削除'],
  ];
  return `<section class="sec" aria-labelledby="sec-safe">
  ${SectionHead({ ic: 'shield', title: '安全・法律・文化の情報', id: 'sec-safe' })}
  <div class="safe">
    ${BgImg('backgrounds/editorial-information.webp', { cls: 'safe__bg', w: 1280, h: 716 })}
    <p class="safe__note">${icon('alert', { size: 18 })}<span>法律・条例や現地のルールは国・地域ごとに異なり、変わることがあります。利用前に必ず現地の最新情報を確認してください。当サイトは違法なサービスの利用を勧めるものではありません。</span></p>
    <ul class="safe__list">${items.map(([to, ic, t, d]) => `<li><a class="safe__a" href="${to}">${PanelImage(ic, 'tile-art')}<span><b>${t}</b><small>${d}</small></span>${icon('right', { size: 16 })}</a></li>`).join('')}</ul>
  </div>
</section>`;
}

// 現地時刻と日本との時差。時刻は画面側で入れる（JS が無いときは時差だけを表示）
const LocalTime = (g) => `<span class="ltime" data-tz="${g.tz}">${esc(g.city)}<b data-tz-time hidden></b><span data-tz-diff>${offsetLabel(offsetFromJapan(g.tz))}</span></span>`;
const SAT_CREDIT = '衛星画像：<a href="https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps" target="_blank" rel="noopener">NASA Earth Observatory「Black Marble」2016年</a>（明るさを調整）';

// 衛星夜景マップ：NASA の実際の夜間衛星画像に、記事のある国をピンで重ねる
function OrbitMap(list) {
  const src = M('orbit/world-2400.webp');
  if (!src) return '';
  const pins = list.map((a) => ({ ...a, key: (a.en || '').toLowerCase() })).filter((a) => GEO[a.key]);
  if (!pins.length) return '';
  const small = M('orbit/world-1600.webp');
  return `<figure class="omap"><div class="omap__scroll" data-omap tabindex="0" role="group" aria-label="夜の衛星マップ。国名を選ぶと記事一覧を開きます"><div class="omap__in"><img class="omap__img" src="${src}"${small ? ` srcset="${small} 1600w, ${src} 2400w" sizes="(min-width: 1024px) 84vw, 920px"` : ''} alt="ヨーロッパから日本までの夜の光を写した衛星画像" width="2400" height="1120" loading="lazy" decoding="async"><ul class="omap__pins">${pins.map((a) => `<li><a class="omap__p omap__p--${a.key}" href="${href(a.c.path)}" data-tz="${GEO[a.key].tz}"><span class="omap__l">${esc(a.jp)}<small>${a.c.posts.length}<span class="sr">記事</span></small><time class="omap__t" data-tz-time hidden></time></span></a></li>`).join('')}</ul></div></div><figcaption class="credit">${SAT_CREDIT}。数字は記事数です。</figcaption></figure>`;
}

// 国別ページ：宇宙から見たその国の夜（実際の衛星画像の切り出し）
function SatelliteBand(key, place, n) {
  const g = GEO[key];
  const art = g && Poster(`orbit/sat-${key}-poster`, { cls: 'sat__img', sizes: '(min-width: 1024px) 56vw, 100vw', alt: `${place}の夜を写した衛星画像`, w: 1200, h: 675 });
  if (!art) return '';
  return `<section class="sat" aria-labelledby="sat-t"><div class="sat__map">${art}<span class="sat__pin sat__pin--${key}"><span>${esc(g.city)}</span></span></div><div class="sat__b"><h2 class="sat__t" id="sat-t">宇宙から見た、${esc(place)}の夜</h2><p class="sat__d">${esc(g.note)}</p><dl class="sat__dl" data-tz="${g.tz}"><div data-tz-row hidden><dt>${esc(g.city)}の時刻</dt><dd data-tz-time></dd></div><div><dt>時差</dt><dd data-tz-diff>${offsetLabel(offsetFromJapan(g.tz))}</dd></div><div><dt>掲載記事</dt><dd>${n}件</dd></div></dl><p class="credit">${SAT_CREDIT}</p></div></section>`;
}

// ---------- 7.0：バナー・切り抜き人物・話題 ----------
// 透明な飾り（花、王冠、リボンなど）。読み上げには出さない
const Deco = (k, cls, { big = false } = {}) => { const u = M(`g7/deco-${k}-${big ? 900 : 360}.webp`); return u ? `<img class="deco ${cls}" src="${u}" alt="" width="360" height="360" loading="lazy" decoding="async">` : ''; };
// 横長の画像（左 4 割は文字のための余白）。スマホでは人物の側を切り出した -m を使う
const LIGHT = new Set(['main', 'guide', 'features']); // 明るい絵柄。上に載せる文字を濃い色にする
function StageImg(name, { cls = 'stage__img', eager = true } = {}) {
  const k = `g7/${name}`;
  const ws = [960, 1600, 2200].filter((w) => M(`${k}-${w}.webp`));
  if (!ws.length) return '';
  const m = M(`${k}-m.webp`);
  return `<picture>${m ? `<source media="(max-width: 767px)" srcset="${m}">` : ''}<img class="${cls}" src="${M(`${k}-${ws[Math.min(1, ws.length - 1)]}.webp`)}" srcset="${ws.map((w) => `${M(`${k}-${w}.webp`)} ${w}w`).join(', ')}" sizes="(min-width: 1024px) 84vw, 100vw" alt="" width="1600" height="686"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"></picture>`;
}
// 国・ジャンルのヒーローの右側に立つ人物（背景を抜いた画像）
function CutOut(key) {
  const a = key && M(`g7/cut-${key}-760.webp`);
  const b = key && M(`g7/cut-${key}-420.webp`);
  return a ? `<img class="chero__cut chero__cut--${key}" src="${a}"${b ? ` srcset="${b} 420w, ${a} 760w" sizes="(min-width: 1024px) 320px, 170px"` : ''} alt="" width="760" height="1500" decoding="async">` : '';
}
// 画像つきの見出し（エリア・ランキング・特集・検索・名鑑）
const HEAD_TONE = { cast: 'pink', features: 'pink' };
const HEAD_DECO = { ranking: 'crown', cast: 'peony', features: 'rose', area: 'peony' };
function movingPortrait(name, cls = '') {
  const base = 'noir/cine-' + name;
  const poster = M(base + '.webp'), mp4 = M(base + '.mp4'), webm = M(base + '.webm');
  if (!poster || !mp4 || !webm) return '';
  return `<video class="${cls}" data-gng-portrait aria-hidden="true" muted playsinline preload="none" poster="${poster}" width="312" height="312"><source src="${mp4}" type="video/mp4"><source src="${webm}" type="video/webm"></video>`;
}

function titlePortrait(name) {
  const clip = movingPortrait(name, 'portrait-film');
  return clip ? `<div class="portrait-ring">${clip}<button type="button" hidden data-repeat-portrait aria-label="イメージ映像をもう一度再生"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/></svg></button></div>` : '';
}
function galaSlide(site) {
  const wide = M('noir/gala-1920.webp'), compact = M('noir/gala-1120.webp');
  const photo = wide ? `<img class="gala-photo" src="${wide}" srcset="${compact ? compact + ' 1120w, ' : ''}${wide} 1920w" sizes="(max-width:767px) 160vw, 100vw" fetchpriority="high" width="1920" height="768" alt="">` : StageImg('stage-main', { eager:true });
  return `<div class="slide slide--main gala">
    <div class="gala-art"><div class="jewel-film"><img class="jewel-cover" alt="" width="1120" height="630" src="${M('noir/diadem-hero.webp')}" fetchpriority="high">${M('noir/night-edition.mp4') && M('noir/night-edition.webm') ? `<video class="toast-film" loop data-gng-portrait aria-hidden="true" muted playsinline preload="none" poster="${M('noir/diadem-hero.webp')}" width="960" height="540"><source src="${M('noir/night-edition.mp4')}" type="video/mp4"><source src="${M('noir/night-edition.webm')}" type="video/webm"></video><button class="toast-repeat" data-film-toggle type="button" aria-label="映像を再生">▶</button>` : photo}</div><i></i><i></i><i></i><i></i></div>
    <div class="gala-frame" aria-hidden="true"></div>
    <div class="gala-body">
      <p class="gala-label" lang="en"><svg width="29" height="21" viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M2 6l8 6 6-10 6 10 8-6-4 13H6ZM6 22h20M9 12l7 7 7-7"/><path fill="currentColor" d="M16 8l2 4-2 3-2-3Z"/></svg>GLOBAL NIGHT GUIDE</p>
      <h1>世界の夜を、<br><span>遊び尽くす。</span></h1>
      <p class="gala-copy">日本と海外${site.groups.world.length}か国の夜遊びガイド<br>お店の料金・遊び方・体験レポートをチェック</p>
      <div class="gala-links">
        <a class="btn btn--primary" href="#finder">${icon('search',{size:17})}条件で探す</a>
        <a class="btn btn--line" href="/guide/">${movingPortrait('hair','gala-host')}はじめての方へ${icon('right',{size:13})}</a>
      </div>
    </div>
  </div>`;
}
const StageHead = (key, crumbs, title, desc = '', inner = '') => {
  const panel = { area: '13', features: '14', ranking: '15' }[key];
  const art = panel && M(`editorial15/${panel}.webp`);
  const bg = key === 'search' ? Poster('velvet/12', {cls:'shead__bg velvet-banner', eager:true}) : art ? `<picture><img class="shead__bg" src="${esc(art)}" alt="" width="1440" height="356" fetchpriority="high"></picture>` : StageImg(`head-${key}`, { cls: 'shead__bg' });
  const film = { ranking:'breeze', area:'hair' }[key];
  const portrait = film ? titlePortrait(film) : key === 'features' && movingPortrait('read', 'gng-reading');
  const heading = `<h1 class="shead__t">${Lux(title, HEAD_TONE[key] || 'gold')}</h1>`;
  const series = {cast:'CAST DIRECTORY', area:'WORLD GUIDE', features:'SPECIAL FEATURES', search:'ARTICLE SEARCH'}[key];
  if (series && M(`noir/maison-${key}-640.webp`)) {
    const visual = Poster(({area:'noir/seal-city',search:'noir/seal-search',features:'noir/seal-journal'})[key] || 'noir/maison-'+key,{w:1120,h:630,eager:true,sizes:'(max-width:899px) 100vw,56vw'});
    return `<header class="maison-hero maison-hero--${key}"><div class="maison-visual">${visual}<small>AI生成イメージ</small></div><div class="maison-info">${Breadcrumbs(crumbs)}<span class="maison-eyebrow">✦　${series}</span>${portrait ? `<div class="reading-title">${heading}${portrait}</div>` : heading}${desc ? `<p>${desc}</p>` : ''}</div>${inner ? `<div class="maison-tools">${inner}</div>` : ''}</header>`;
  }
  return `<header class="shead shead--${key}${art ? ' shead--editorial' : ''}${bg ? ' shead--art' : ''}${LIGHT.has(key) ? ' shead--light' : ''}">${bg}${Deco(HEAD_DECO[key], `shead__deco shead__deco--${HEAD_DECO[key]}`)}<div class="shead__in">${Breadcrumbs(crumbs)}${portrait ? `<div class="reading-title">${heading}${portrait}</div>` : heading}${desc ? `<p class="shead__d">${desc}</p>` : ''}${inner}</div></header>`;
};
// 記事の話題ごとの件数（多い順）
const topicCounts = (posts, min = 1) => {
  const n = {};
  for (const p of posts) if (p.topic) n[p.topic.key] = (n[p.topic.key] || 0) + 1;
  return Object.entries(n).filter(([, v]) => v >= min).sort((a, b) => b[1] - a[1]);
};

// TOP のバナー。1 枚目だけが h1 を持つ。自動では動かさない
function Stage(site) {
  const c = (n) => site.byName(n);
  const th = c('タイ風俗'), kr = c('韓国風俗'), jp = c('国内風俗');
  const slides = [
    { key: 'main' },
    th && { key: 'thailand', tone: 'pink', k: `タイ　${th.posts.length}記事`, t: 'バンコクの夜を、<br>迷わず歩く。', d: 'マッサージ、カラオケ、ゴーゴーバー。料金の目安と行き方をまとめています。', a: [[th.path, 'タイの記事を見る', 1], ...(site.cast.length ? [['/cast/', 'おすすめキャスト名鑑']] : [])] },
    kr && { key: 'korea', tone: 'ice', k: `韓国　${kr.posts.length}記事`, t: 'ソウルの夜は、<br>下調べで決まる。', d: '按摩、ルームサロン、エスコート。体験レポートと行き方を読めます。', a: [[kr.path, '韓国の記事を見る', 1]] },
    jp && { key: 'japan', tone: 'gold', k: `日本　${jp.posts.length}記事`, t: '国内の名店を、<br>街から選ぶ。', d: '吉原、すすきの、中洲、六本木。街ごとのおすすめ記事を比べられます。', a: [[jp.path, '国内の記事を見る', 1]] },
    { key: 'guide', tone: 'gold', k: 'はじめての方へ', t: '探し方から、<br>順番にわかる。', d: '会員登録は不要です。記事の探し方と、読むときの注意点を4つにまとめました。', a: [['/guide/', '使い方を見る', 1], ['/faq/', 'よくある質問']] },
  ].filter(Boolean);
  const items = slides.map((x, i) => {
    if (x.key === 'main') return galaSlide(site);
    const H = 'h2';
    const image = M(`noir/nocturne-${x.key}.webp`);
    const photo = image ? `<picture><img class="stage__img" src="${image}" alt="" width="834" height="468" loading="lazy" decoding="async"></picture>` : StageImg(`stage-${x.key}`, { eager: i === 0 });
    return `<div class="slide slide--${x.key} nocturne">${photo}<div class="slide__b">${x.k ? `<p class="slide__k"><span>${esc(x.k)}</span></p>` : ''}<${H} class="slide__t">${Lux(x.t, x.tone)}</${H}><p class="slide__d">${esc(x.d)}</p><p class="slide__act">${x.a.map(([to, l, main]) => `<a class="btn ${main ? 'btn--primary' : 'btn--line'}" href="${href(to)}">${esc(l)}${icon('right', { size: 14 })}</a>`).join('')}</p></div></div>`;
  });
  return `<div class="stage">${SwipeCarousel({ id: 'car-stage', label: '注目のバナー', cls: 'carousel--stage', items })}</div>`;
}

// 7.4：バナー画像 16 種。文字は画像に入っているので alt に書き、行き先は下の帯に本物の文字で示す
// [画像, 画像の文字, 行き先, 帯の文字, 件数]。行き先が無いもの（カテゴリが無い、名鑑が空など）は出さない
function banners(site) {
  const cat = (name, label) => { const c = site.byName(name); return c && [c.path, label, c.posts.length]; };
  const topic = (k, label) => { const n = site.posts.filter((p) => p.topic?.key === k).length; return n && [`/search/?g=${k}`, label, n]; };
  const pick = site.posts.filter((p) => p.kind === 'pick').length;
  const all = {
    bangkok: ['バンコクの夜', cat('タイ風俗', 'タイの記事')],
    star: ['今夜の主役', site.cast.length && ['/cast/', 'おすすめキャスト名鑑']],
    city: ['星降る街', ['/area/', '国と街から探す']],
    pink: ['ピンクの誘惑', topic('massage', 'マッサージの記事')],
    love: ['恋する夜', cat('国内風俗', '国内の記事')],
    paradise: ['大人の楽園', cat('海外風俗', '海外の記事')],
    shine: ['輝く夜へ', cat('韓国風俗', '韓国の記事')],
    supreme: ['極上の夜', ['/ranking/', '人気ランキング']],
    jewel: ['夜の宝石', cat('高級デリヘル', '高級デリヘルの記事')],
    charm: ['魅惑の時間', cat('キャバクラ', 'キャバクラの記事')],
    heart: ['夜にときめく', ['/new/', '新着記事']],
    moment: ['ときめく瞬間', cat('セフレ', '出会いの記事')],
    flower: ['花咲く夜', cat('台湾風俗', '台湾の記事') || cat('台湾', '台湾の記事')],
    moon: ['月夜の秘密', ['/features/', '特集']],
    beauty: ['美の競演', pick && ['/search/?y=pick', 'おすすめ・比較', pick]],
    dream: ['夢のひととき', ['/guide/', 'はじめての方へ']],
  };
  return Object.fromEntries(Object.entries(all).filter(([k, [, to]]) => to && M(`g7/bnr-${k}-834.webp`)));
}
function Banner(all, key, { sizes, eager = false } = {}) {
  const [name, [to, label, n, unit = '件']] = all[key];
  const motif = {city:'city',heart:'journal',moment:'encounter',moon:'backstage',beauty:'search',dream:'travel',pink:'massage',jewel:'escort',charm:'cabaret'}[key];
  const art = (motif && M('noir/seal-'+motif+'-640.webp')) || M(`noir/diadem-${key}.webp`);
  if (art) {
    return `<a class="bnr diadem diadem--${key}" href="${href(to)}"><span class="bnr__m"><img src="${art}" width="681" height="375" alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"><strong>${esc(name)}</strong></span><span class="bnr__c"><b>${label}</b>${key==='star' ? '<small>AIイメージ</small>' : n ? `<small>${n}${unit}</small>` : ''}${icon('right',{size:14})}</span></a>`;
  }
  const [a, b] = [480, 834].map((w) => M(`g7/bnr-${key}-${w}.webp`));
  return `<a class="bnr" href="${href(to)}"><span class="bnr__m"><img src="${b}" srcset="${a} 480w, ${b} 834w" sizes="${sizes}" alt="${name}" width="834" height="468"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"></span><span class="bnr__c"><b>${label}</b>${n ? `<small>${n}${unit}</small>` : ''}${icon('right', { size: 14 })}</span></a>`;
}
// 本文の区切りに置く 2 枚組。いま見ているページへ戻るバナーは飛ばし、次の候補を使う
function BannerPair(site, keys, path = '') {
  const all = banners(site);
  const list = [...new Set(keys)].filter((k) => all[k] && href(all[k][1][0]) !== href(path)).slice(0, 2);
  return list.length === 2 ? `<nav class="bnrs" aria-label="おすすめの入口">${list.map((k) => Banner(all, k, { sizes: '(min-width: 1024px) 40vw, 50vw' })).join('')}</nav>` : '';
}
const PAIRS = [['bangkok', 'pink', 'shine'], ['love', 'jewel', 'charm'], ['paradise', 'flower', 'city'], ['heart', 'moon', 'dream'], ['star', 'supreme', 'beauty'], ['moment', 'charm', 'heart'], ['beauty', 'bangkok', 'love'], ['shine', 'paradise', 'moon']];
// 国・ジャンルごとに近い話題のバナーを選ぶ
const PAIR_OF = { タイ風俗: ['pink', 'star'], 韓国風俗: ['flower', 'paradise'], 台湾風俗: ['shine', 'bangkok'], 台湾: ['shine', 'bangkok'], 海外風俗: ['bangkok', 'shine'], 国内風俗: ['jewel', 'charm'], ソープランド: ['love', 'supreme'], 高級デリヘル: ['charm', 'love'], 激安デリヘル: ['jewel', 'beauty'], キャバクラ: ['jewel', 'love'], セフレ: ['charm', 'heart'], HOWTO: ['dream', 'beauty'], 精力剤: ['moment', 'moon'] };
const pairFor = (site, c, seed = 0) => BannerPair(site, [...(PAIR_OF[c?.name] || []), ...PAIRS[(c ? c.id : seed) % PAIRS.length], 'heart', 'supreme'], c?.path);

// TOP：検索欄の下に最大 3 枚、下段に残りを横並び
function BannerTrio(site) {
  const all = banners(site);
  const list = ['bangkok', 'star', 'city'].filter((k) => all[k]);
  if (!list.length) return '';
  return `<nav class="bnrs bnrs--trio" aria-label="注目のバナー">${list.map((k, i) => Banner(all, k, { sizes: i ? '(min-width: 768px) 30vw, 50vw' : '(min-width: 768px) 30vw, 100vw' })).join('')}</nav>`;
}
function BannerRow(site) {
  const all = banners(site);
  const list = ['heart', 'moment', 'flower', 'moon', 'beauty', 'dream', 'supreme'].filter((k) => all[k]);
  return list.length < 4 ? '' : `<section class="sec" aria-labelledby="sec-mood">${SectionHead({ title: '今夜の気分で選ぶ', sub: 'バナーを押すと、それぞれの記事や案内が開きます', id: 'sec-mood', lux: 'gold' })}${SwipeCarousel({ id: 'car-mood', label: 'バナー', cls: 'carousel--bnr', items: list.map((k) => Banner(all, k, { sizes: '(min-width: 1024px) 28vw, 78vw' })) })}</section>`;
}

// 話題のパネル：広告のような大きな文字と人物。下の説明は記事数と国の内訳だけ（実データ）
const PANELS = [['massage', 'pink'], ['sauna', 'ice'], ['ktv', 'pink'], ['bar', 'pink'], ['street', 'red'], ['city', 'ice'], ['delivery', 'gold'], ['cabaret', 'pink'], ['encounter', 'gold']];
function TopicPanels(site) {
  const mood = { massage:'noir/massage', sauna:'noir/sauna', ktv:'noir/korea', bar:'noir/thailand', street:'noir/street', city:'velvet/09', delivery:'noir/luxury', cabaret:'noir/japan', encounter:'velvet/03' };
  const panelImage = k => (!['cabaret','encounter','ktv'].includes(k) && M('noir/seal-'+k+'-640.webp')) || M(`noir/diadem-${k === 'city' ? 'atlas' : k}.webp`) || M(`noir/lumi-${k}-640.webp`) || M(`${mood[k]}-640.webp`) || M(`g7/panel-${k}-560.webp`);
  const n = Object.fromEntries(topicCounts(site.posts));
  const list = PANELS.filter(([k]) => n[k] && panelImage(k));
  if (list.length < 6) return '';
  const where = (k) => {
    const c = [...site.groups.world, site.byName('国内風俗'), ...site.groups.themes].filter(Boolean).map((x) => [x.name === '国内風俗' ? '国内' : shortName(x), x.posts.filter((p) => p.topic?.key === k).length]).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
    return c.slice(0, 3).map(([l, v]) => `${l}${v}`).join('・');
  };
  return `<section class="sec" aria-labelledby="sec-topic">${SectionHead({ title: '話題から選ぶ', sub: '気になるパネルを押すと、記事の一覧が開きます', id: 'sec-topic', lux: 'pink' })}<ul class="tpanels">${list.map(([k, tone]) => `<li><a class="tp tp--${k}" href="/search/?g=${k}"><span class="tp__m"><img src="${panelImage(k)}" alt="" width="640" height="360" loading="lazy" decoding="async"><span class="tp__t">${Lux(PANEL_T[k] || TOPIC_LABEL[k], tone)}</span></span><span class="tp__b"><b>${TOPIC_LABEL[k]}の記事</b><span class="tp__n">${n[k]}<small>件</small></span>${where(k) ? `<small class="tp__w">${esc(where(k))}</small>` : ''}</span></a></li>`).join('')}</ul></section>`;
}
const PANEL_T = { sauna: 'サウナ・按摩', ktv: 'カラオケ・KTV', bar: 'バー・クラブ', city: '街のガイド' };

// 条件で探す：国・ジャンル × 話題 × 記事の種類 × キーワード。件数はこの端末の中で数える
const catOptions = (site) => {
  const o = (c, l = c.name) => `<option value="${c.id}">${esc(l)}</option>`;
  const { japan, world, worldAll, themes } = site.groups;
  return `<optgroup label="海外">${worldAll ? o(worldAll, '海外すべて') : ''}${world.map((c) => o(c, shortName(c))).join('')}</optgroup><optgroup label="国内">${japan.map((c) => o(c, c.name === '国内風俗' ? '国内' : c.name)).join('')}</optgroup>${themes.length ? `<optgroup label="テーマ">${themes.map((c) => o(c)).join('')}</optgroup>` : ''}`;
};
const topicOptions = (site) => topicCounts(site.posts).map(([k, n]) => `<option value="${k}">${TOPIC_LABEL[k]}（${n}）</option>`).join('');
const kindOptions = (site) => KINDS.filter(([k]) => site.posts.some((p) => p.kind === k)).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
const Sel = (id, name, label, first, options, attr = '') => `<label class="fsel" for="${id}"><span class="fsel__l">${label}</span><span class="fsel__b"><select id="${id}" name="${name}"${attr}><option value="">${first}</option>${options}</select>${icon('down', { size: 16 })}</span></label>`;
const shopMapLink = site => site.mapShops?.length ? `<a class="sm-link" href="/map/">${icon('map')} 店舗マップで探す <small>${site.mapShops.length}店舗</small>${icon('right')}</a>` : '';

function Finder(site) {
  const quick = [];
  for (const c of site.groups.world.slice(0, 5)) for (const [k, n] of topicCounts(c.posts, 3)) if (k !== 'city') quick.push([c, k, n]);
  quick.sort((a, b) => b[2] - a[2]);
  return `<section class="finder" id="finder" aria-labelledby="finder-t">
<div class="finder__h"><h2 class="finder__t" id="finder-t">${icon('search', { size: 20 })}条件で記事を探す</h2><p class="finder__n" data-finder-count aria-live="polite">全${site.posts.length}件から探せます</p></div>
<form class="finder__f" action="/search/" method="get" role="search" data-finder>
${Sel('f-cat', 'cat', '国・エリア', 'すべての国', catOptions(site))}
${Sel('f-g', 'g', '話題', 'すべての話題', topicOptions(site))}
${Sel('f-y', 'y', '記事の種類', 'すべての種類', kindOptions(site))}
<label class="fsel fsel--q" for="hero-q"><span class="fsel__l">キーワード</span><span class="fsel__b"><input id="hero-q" type="search" name="q" placeholder="例：バンコク、吉原" autocomplete="off" enterkeyhint="search" maxlength="80"></span></label>
<button class="btn btn--primary finder__go" type="submit">${icon('search', { size: 18 })}<span>この条件で探す</span></button>
</form>
${quick.length ? `<div class="finder__q"><span>よく使う条件</span><ul>${quick.slice(0, 7).map(([c, k, n]) => `<li><a href="/search/?cat=${c.id}&amp;g=${k}">${esc(shortName(c))} × ${TOPIC_LABEL[k]}<small>${n}</small></a></li>`).join('')}</ul></div>` : ''}
</section>`;
}

// 信頼の根拠：このサイトで実際に確かめられることだけを並べる
function TrustStrip(site) {
  const rep = site.posts.filter((p) => p.kind === 'report').length;
  const items = [
    ['file', `${site.posts.length}件の記事`, `うち体験レポート${rep}件`],
    ['refresh', `最終更新 ${ymd(site.updated)}`, '公開日と更新日を全記事に表示'],
    ['shield', '登録なしで使える', '保存と履歴はこの端末の中だけ'],
    ['flag', '誤りを報告できる', '全記事に訂正・報告の窓口'],
  ];
  return `<ul class="trust" aria-label="このサイトについて">${items.map(([ic, t, d]) => `<li>${icon(ic, { size: 22 })}<span><b>${t}</b><small>${d}</small></span></li>`).join('')}</ul>`;
}

// セラピストのカード（写真・年齢・店・駅・料金はすべて紹介記事の内容）
function CastCard(p, { level = 3 } = {}) {
  const c = p.cast, H = `h${level}`;
  return `<article class="cast"><div class="cast__m">${c.photo ? `<img src="${esc(img(c.photo, 384))}" alt="${esc(c.kana)}さんの写真" width="300" height="400" loading="lazy" decoding="async">` : `<span class="noimg" aria-hidden="true">${Globe(28)}</span>`}</div><div class="cast__b"><${H} class="cast__n"><a class="ac__a" href="${href(p.path)}">${esc(c.kana)}${c.latin ? `<small>${esc(c.latin)}</small>` : ''}</a></${H}><p class="cast__p"><b>${c.age}</b>歳${c.height ? `<span>${esc(c.height)}</span>` : ''}</p>${highlights[p.id]?`<p class="cast-point">${esc(highlights[p.id])}</p>`:""}<ul class="cast__i">${c.shop ? `<li>${icon('home', { size: 13 })}${esc(c.shop)}</li>` : ''}${c.near ? `<li>${icon('pin', { size: 13 })}${esc(c.near.split('から')[0])}</li>` : ''}</ul>${c.price ? `<p class="cast__y">${esc(c.price)}</p>` : ''}</div>${SaveButton(p)}</article>`;
}
function CastSection(site) {
  if (site.cast.length < 4) return '';
  return `<section class="sec" aria-labelledby="sec-cast">${SectionHead({ title: 'おすすめキャスト名鑑', sub: '紹介記事の写真とプロフィールから', id: 'sec-cast', lux: 'gold', more: '/cast/', moreLabel: '名鑑をすべて見る' })}${SwipeCarousel({ id: 'car-cast', label: 'セラピスト', cls: 'carousel--cast', items: site.cast.slice(0, 12).map((p) => CastCard(p)) })}</section>`;
}

// 人気記事の上位 5 件（元サイトの順位）。1 位を大きく見せる
function RankTop(list) {
  const rankMedia = (p, i) => {
    const src = (i ? p.thumb : p.large) || p.thumb || p.large || p.hero;
    if (!src) return `<span class="noimg" aria-hidden="true">${Globe(28)}</span>`;
    return `<img src="${esc(img(src, 640))}" alt="" width="${i ? 480 : 960}" height="${i ? 271 : 542}" loading="lazy" decoding="async">`;
  };
  return `<ol class="rtop">${list.map((p, i) => `<li class="rtop__i rtop__i--${i + 1}"><a href="${href(p.path)}"><span class="rtop__m">${rankMedia(p, i)}<span class="rtop__n"><span class="sr">第</span>${i + 1}<span class="sr">位</span></span></span><span class="rtop__b"><span class="rtop__t">${esc(p.title)}</span><span class="rtop__d">${p.cat ? esc(shortName(p.cat)) : ''}<time datetime="${esc(p.date)}">${ymd(p.date)}</time></span></span></a></li>`).join('')}</ol>`;
}

// 国 × 話題の早見表。数字は記事数で、押すとその条件の検索結果を開く
function Matrix(site) {
  const rows = site.groups.world.slice(0, 8);
  const cols = ['massage', 'sauna', 'ktv', 'bar', 'escort', 'street', 'city'].filter((k) => rows.filter((c) => c.posts.some((p) => p.topic?.key === k)).length >= 2);
  if (rows.length < 3 || cols.length < 3) return '';
  return `<section class="sec" aria-labelledby="sec-mx">${SectionHead({ ic: 'columns', title: '国と話題の早見表', sub: '数字は記事数。押すと一覧を開きます', id: 'sec-mx', more: '/area/', moreLabel: 'エリア比較' })}<div class="mx panel" tabindex="0" role="group" aria-label="国と話題の早見表"><table><thead><tr><th scope="col">国</th>${cols.map((k) => `<th scope="col">${TOPIC_LABEL[k]}</th>`).join('')}<th scope="col">合計</th></tr></thead><tbody>${rows.map((c) => `<tr><th scope="row"><a href="${href(c.path)}">${catBadge(c)}${esc(shortName(c))}</a></th>${cols.map((k) => { const n = c.posts.filter((p) => p.topic?.key === k).length; return `<td>${n ? `<a href="/search/?cat=${c.id}&amp;g=${k}" aria-label="${esc(shortName(c))}の${TOPIC_LABEL[k]}：${n}件">${n}</a>` : '<span aria-label="記事なし">–</span>'}</td>`; }).join('')}<td class="mx__s">${c.posts.length}</td></tr>`).join('')}</tbody></table></div></section>`;
}

// ---------- TOP ----------
// 並び：バナー → 条件で探す → 信頼の根拠 → 話題のパネル → 名鑑 → ランキング → エリア → ジャンル → 記事 → 帯 → 早見表 → ライブラリ → 安全情報
export function homePage(site, assets) {
  const { world } = site.groups;
  const plain = site.posts.filter((p) => !p.cast);
  const kind = (k) => plain.filter((p) => p.kind === k).slice(0, 8);
  const grid = (list) => `<div class="agrid agrid--limit">${list.map((p) => ArticleCard(p)).join('')}</div>`;
  const tabs = [['新着', plain.slice(0, 8), '/new/'], ['体験レポート', kind('report'), '/search/?y=report'], ['おすすめ・比較', kind('pick'), '/search/?y=pick'], ['遊び方ガイド', kind('guide'), '/search/?y=guide']].filter(([, l]) => l.length);
  const gs = genres(site);
  const rank = site.popular.length >= 3 ? site.popular.slice(0, 5) : [];
  const orbit = Cinematic(M('orbit/home-poster-640.webp') ? 'orbit/home' : 'heroes/home-global', { cls: 'oband__bg', prio: 1, eager: false, toggle: true, once: !!M('orbit/home-poster-640.webp') });
  const body = `
${Stage(site)}
${Finder(site)}
${shopMapLink(site)}
${topPicks(site)}
${TrustStrip(site)}
${BannerTrio(site)}

${TopicPanels(site)}

${CastSection(site)}
${BannerPair(site, ['pink', 'love'])}

${rank.length ? `<section class="sec" aria-labelledby="sec-rank">${SectionHead({ title: '人気記事ランキング', sub: '元サイトの人気記事の順位', id: 'sec-rank', lux: 'gold', more: '/ranking/', moreLabel: 'すべて見る' })}${RankTop(rank)}</section>` : ''}

<section class="sec" aria-labelledby="sec-area">
  <div class="oband${orbit ? ' oband--art' : ''}">${orbit}<div class="oband__in"><h2 class="oband__t" id="sec-area">${Lux('国と街から探す', 'gold')}</h2><p class="oband__d">日本と海外${world.length}か国。夜の衛星マップからも選べます。</p><a class="btn btn--line" href="/area/">${icon('globe', { size: 16 })}衛星マップを開く</a></div></div>
  ${AreaRow(areas(site), 'car-area')}
</section>

${BannerPair(site, ['paradise', 'shine'])}

${gs.length ? `<section class="sec" aria-labelledby="sec-genre">${SectionHead({ title: '国内ジャンルとテーマ', sub: '国内のお店の種類と、読みもののテーマ', id: 'sec-genre', lux: 'pink' })}<div class="gpanels">${gs.map((c) => GenreCard(c)).join('')}</div></section>` : ''}

${BannerPair(site, ['charm', 'jewel'])}

<section class="sec" aria-labelledby="sec-new">
  ${SectionHead({ title: '記事を読む', sub: 'セラピスト紹介は名鑑にまとめています', id: 'sec-new', lux: 'gold', more: '/new/', moreLabel: 'すべての記事' })}
  ${TabNavigation({ id: 'home', label: '記事の種類', tabs: tabs.map(([label, list, to]) => ({ label, panel: `${grid(list)}<p class="more"><a class="btn btn--ghost" href="${to}">${label}をもっと見る${icon('right', { size: 14 })}</a></p>` })) })}
</section>

${PremiumBand(site)}
${Matrix(site)}
${BannerRow(site)}
${LibraryPanels()}
${SafetyPanel()}`;

  return AppShell(site, assets, {
    path: '/', title: SITE, description: '国内・海外のナイトライフ情報を、料金・遊び方・注意点まで実体験ベースで整理したガイドサイト。', body, bodyClass: 'p-home',
    jsonld: [orgLd(), { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE, url: CANONICAL + '/', potentialAction: { '@type': 'SearchAction', target: CANONICAL + '/search/?q={q}', 'query-input': 'required name=q' } }],
    ogImage: site.posts[0]?.hero || '',
  });
}

// ---------- おすすめキャスト名鑑 ----------
export function castPage(site, assets) {
  const crumbs = [{ name: 'ホーム', path: '/' }, { name: 'おすすめキャスト名鑑' }];
  const list = site.cast;
  const shops = [...new Set(list.map((p) => p.cast.shop).filter(Boolean))];
  const c0 = list[0].cast;
  const one = shops.length === 1;
  const dir = directory(site);
  const body = `
${StageHead('cast', crumbs, 'おすすめキャスト名鑑', `全${list.length+dir.additional}名のプロフィールを店舗別に掲載。店舗公式と当サイトの紹介記事を区別してご覧いただけます。現在の在籍や出勤はお店にご確認ください。`)}
${dir.html}
${one ? `<section data-single-store class="sec sec--first" aria-labelledby="cs-shop">${SectionHead({ ic: 'home', title: `${c0.shop} の店舗情報`, sub: '紹介記事に掲載の内容', id: 'cs-shop' })}<dl class="facts panel">${[['エリア', c0.area], ['最寄り', c0.near], ['料金', c0.price], ['営業時間', c0.hours], ['対応言語', c0.lang]].filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p class="credit">料金や営業時間は変わることがあります。最新の情報は店舗の公式情報で確認してください。</p></section>` : ''}
<section class="sec" aria-labelledby="cs-list"><div class="castbar"><h2 class="sh__t" id="cs-list">${icon('userc', { size: 20 })}<span role="status" data-cast-count>紹介記事 ${list.length}名</span></h2><div class="seg" role="group" aria-label="並び替え" data-cast-sort><button class="seg__b" type="button" data-by="new" aria-pressed="true">新着順</button><button class="seg__b" type="button" data-by="age" aria-pressed="false">年齢順</button><button class="seg__b" type="button" data-by="height" aria-pressed="false">身長順</button></div></div><ul class="castgrid" data-cast-list>${list.map((p, i) => `<li data-store="${esc(dir.byPost.get(p))}" data-new="${i}" data-age="${p.cast.age}" data-height="${parseInt(p.cast.height, 10) || 999}">${CastCard(p)}</li>`).join('')}</ul></section>
${BannerPair(site, ['pink', 'bangkok'])}
${GuideBand()}`;
  return AppShell(site, assets, { path: '/cast/', title: 'おすすめキャスト名鑑', description: `店舗公式のプロフィールと紹介記事から${list.length+dir.additional}名の特徴やおすすめの理由を紹介します。`, body, bodyClass: 'p-list', jsonld: [breadcrumbLd(crumbs)] });
}

// ---------- カテゴリ・記事一覧の共通レイアウト（CategoryPageLayout） ----------
// ヒーローは小さく（タイトル・説明・件数）。一覧の上にタブ（すべて／新着／更新された記事／特集）と並び替え
// 立体文字の色：国やジャンルの絵の色に合わせる
const TONE = { thailand: 'pink', korea: 'ice', taiwan: 'gold', philippines: 'pink', singapore: 'ice', mongolia: 'ice', uzbekistan: 'ice', soap: 'ice', lounge: 'pink', casual: 'pink', encounter: 'pink', domestic: 'red', japan: 'red' };
const COOL = new Set(['korea', 'singapore', 'mongolia', 'uzbekistan', 'germany']);
const LIST_TABS = [['all', 'すべて'], ['new', '新着'], ['updated', '更新された記事'], ['feature', '特集']];
function bulletinHero(crumbs, title, cur, count, last) {
  const poster = M('noir/cine-bulletin.webp'), mp4 = M('noir/cine-bulletin.mp4'), webm = M('noir/cine-bulletin.webm');
  if (!poster) return '';
  const video = mp4 && webm && cur === 1;
  return `<section class="chero bulletin" aria-labelledby="ch-t">
    <div class="bulletin__art">
      ${video ? `<video data-gng-portrait aria-hidden="true" muted playsinline preload="none" poster="${poster}" width="548" height="302"><source src="${mp4}" type="video/mp4"><source src="${webm}" type="video/webm"></video>
      <button hidden type="button" data-repeat-portrait aria-label="新着記事の映像をもう一度再生"><svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/></svg></button>` :
      `<img width="548" height="302" src="${poster}" alt="">`}
    </div>
    <div class="bulletin__copy">
      ${Breadcrumbs(crumbs)}
      <div class="bulletin__label" lang="en" aria-hidden="true">LATEST STORIES</div>
      <h1 id="ch-t">${esc(title)}${cur > 1 ? `<small>（${cur}ページ目）</small>` : ''}</h1>
      <p>国内・海外の夜遊び情報を新しい順にお届け。</p>
      <p class="bulletin__date"><span>全 <b>${count}</b> 件</span> 最終更新 <time datetime="${esc(last)}">${ymd(last)}</time></p>
    </div>
  </section>`;
}
function CategoryLayout(site, assets, o) {
  const { path, crumbs, en, title, desc, posts, cur, total, urlOf, cat = null, areaList = [], filterOpts = [], art = 'tokyo', ic = 'globe', extra = '', trail = [], genreRow = false, intro = '', region = '' } = o;
  const geo = GEO[region];
  const head = art === 'theme-wellness' ? Poster('noir/seal-wellness', {cls:'chero__bg velvet-banner', eager:true}) : o.head && StageImg(`head-${o.head}`, { cls: 'chero__bg' });
  const cut = region || (cat && genreOf(cat)?.cut && `g-${genreOf(cat).cut}`);
  const topics = topicCounts(posts);
  const ps = posts.slice((cur - 1) * PER_PAGE, cur * PER_PAGE);
  const last = posts.reduce((m, p) => (p.modified > m ? p.modified : m), '');
  const hero = (art === 'new' && bulletinHero(crumbs, title, cur, posts.length, last)) || `
<section class="chero${head ? ` chero--still${LIGHT.has(o.head) ? ' chero--light' : ''}` : ''}${!head && CutOut(cut) ? ' chero--cut' : ''}" aria-labelledby="ch-t">
  ${head || HeroImg(art, 'chero__bg')}${head ? '' : CutOut(cut)}${cur === 1 ? Deco(COOL.has(region) ? 'rose' : 'peony', 'chero__deco') : ''}
  <div class="chero__in">
    ${Breadcrumbs(crumbs)}
    ${art === 'new' && cur === 1 ? titlePortrait('breeze') : ''}<h1 class="chero__t" id="ch-t">${Lux(title, TONE[region || genreOf(cat)?.cut] || 'gold')}${cur > 1 ? `<small class="chero__pg">（${cur}ページ目）</small>` : ''}</h1>
    ${desc ? `<p class="chero__d">${esc(desc)}</p>` : ''}
        <p class="chero__meta"><span><b>${posts.length}</b>件の記事</span><span>最終更新 <time datetime="${esc(last)}">${ymd(last)}</time></span>${geo ? LocalTime(geo) : ''}</p>
  </div>
</section>`;
  const body = `${hero}
${cur === 1 && genreRow ? GenreSection(site, 'cg-t', cat).replace('class="sec"', 'class="sec sec--first"') : ''}
${cur === 1 && areaList.length ? `<section class="sec${genreRow ? '' : ' sec--first'}" aria-labelledby="ca-t">${SectionHead({ ic: 'pin', title: 'エリアから探す', sub: `${title}の国・エリア`, id: 'ca-t', more: '/area/', moreLabel: 'すべてのエリア' })}${AreaRow(areaList, 'car-carea')}</section>` : ''}
${topics.length > 1 ? `<nav class="tchips" aria-label="${esc(title)}を話題で絞り込む" data-topics><a class="tchip" href="${href(path)}" data-topic="" aria-current="true">すべて<small>${posts.length}</small></a>${topics.map(([k, n]) => `<a class="tchip" href="/search/?${cat ? `cat=${cat.id}&amp;` : ''}g=${k}" data-topic="${k}">${TOPIC_LABEL[k]}<small>${n}</small></a>`).join('')}</nav>` : ''}
<section class="sec lt" data-listing data-cat="${esc(cat ? String(cat.id) : '')}" data-page="${cur}" aria-labelledby="cl-t">
  <h2 class="sr" id="cl-t">${esc(title)}の記事一覧</h2>
  <div class="lt__bar">
    <div class="tabs__list lt__tabs" role="tablist" aria-label="記事の絞り込み">${LIST_TABS.map(([k, l], i) => `<button class="tabs__tab" type="button" role="tab" id="lt-${k}" aria-controls="lt-panel" aria-selected="${i ? 'false' : 'true'}" tabindex="${i ? '-1' : '0'}" data-tab="${k}">${l}</button>`).join('')}</div>
    <div class="fbar" role="group" aria-label="並び替えと表示">
      ${cat ? `<div class="fbar__q">${GlobalSearch({ id: 'cat-q', cls: 'gs--cat', button: false, placeholder: `${title}の中を検索`, cat: String(cat.id), label: `${title}の中で記事を検索` })}</div>` : ''}
      ${filterOpts.length ? `<label class="sel fbar__area"><span class="sel__k">エリア</span><select data-nav-select aria-label="エリア・カテゴリを選ぶ"><option value="">すべて</option>${filterOpts.map((c) => `<option value="${esc(href(c.path))}"${c === cat ? ' selected' : ''}>${esc(c.label || c.name)}</option>`).join('')}</select>${icon('down', { size: 16 })}</label>` : ''}
      <label class="sel fbar__sort"><span class="sel__k">並び替え</span><select data-sort aria-label="並び替え"><option value="new">新着順</option><option value="updated">更新日順</option><option value="old">古い順</option></select>${icon('down', { size: 16 })}</label>
      <div class="seg fbar__view" role="group" aria-label="表示方法">
        <button class="seg__b" type="button" data-view="grid" aria-pressed="true" aria-label="カード表示">${icon('grid', { size: 16 })}</button>
        <button class="seg__b" type="button" data-view="list" aria-pressed="false" aria-label="リスト表示">${icon('list', { size: 16 })}</button>
      </div>
      <button class="btn btn--ghost btn--sm fbar__sheet" type="button" data-list-sheet>${icon('filter', { size: 16 })}並び替え・表示</button>
    </div>
  </div>
  <div id="lt-panel" role="tabpanel" aria-labelledby="lt-all">
    <p class="lt__count" data-list-count>${posts.length}件中 ${(cur - 1) * PER_PAGE + 1}〜${Math.min(cur * PER_PAGE, posts.length)}件目</p>
    <div data-list-server>${ArticleGrid(ps, { eager: 0, level: 3 })}${Pagination(urlOf, cur, total)}</div>
    <div data-list-client hidden></div>
  </div>
</section>
${cur === 1 ? pairFor(site, cat) : ''}
${cur === 1 && geo ? SatelliteBand(region, o.place, posts.length) : ''}
${cur === 1 ? intro : ''}
${cur === 1 ? DeepPick(posts, ps, title) : ''}
${cur === 1 ? extra : ''}
${art === 'theme-guide' ? '' : GuideBand()}`;
  return AppShell(site, assets, {
    path, title: cur > 1 ? `${title}（${cur}ページ目）` : title, description: desc || `${title}に関する記事一覧（${posts.length}件）。`, body, bodyClass: 'p-list', preload: head ? '' : heroPreload(art), trail,
    jsonld: [breadcrumbLd(crumbs), { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url: CANONICAL + href(path), ...(desc ? { description: desc } : {}) }],
    ogImage: ps[0]?.hero || '',
  });
}

export function categoryPages(site, assets, c) {
  const chain = [];
  for (let x = c; x; x = site.catById.get(x.parent)) chain.unshift(x);
  const crumbs = [{ name: 'ホーム', path: '/' }, ...chain.map((x) => ({ name: x.name, path: x.path }))];
  const code = COUNTRY[shortName(c)];
  const { japan, world, worldAll } = site.groups;
  const isWorld = c === worldAll || !!code;
  const isJapan = japan.includes(c);
  const all = areas(site);
  const areaList = c === worldAll ? all.filter((a) => a.c !== site.byName('国内風俗')) : !isWorld && genreOf(c) ? [] : c.children.filter((x) => x.posts.length).map((x) => all.find((a) => a.c === x) || { c: x, jp: shortName(x), en: COUNTRY_EN[shortName(x)] || '' });
  const filterOpts = isWorld ? [...(worldAll ? [{ ...worldAll, label: '海外すべて', path: worldAll.path }] : []), ...world.map((x) => ({ ...x, label: shortName(x) }))] : isJapan ? japan : [];
  // 選択中の判定のため、同じオブジェクトを使う
  const fo = filterOpts.map((x) => ({ name: x.name, label: x.label, path: x.path, id: x.id }));
  const pop = site.popular.filter((p) => p.catIds.includes(c.id));
  // 人気順は本物の順位があるときだけ出す（無ければ何も出さない）
  const extra = pop.length >= 3 ? `<section class="sec" aria-labelledby="crk-t">${SectionHead({ ic: 'crown', title: `${c.name}の人気記事`, sub: '元サイトの人気記事の順位', id: 'crk-t', more: '/ranking/', moreLabel: 'ランキング' })}<div class="panel">${RankList(pop.slice(0, 6))}</div></section>` : '';
  const total = Math.max(1, Math.ceil(c.posts.length / PER_PAGE));
  const intro = c.name === 'キャバクラ' ? LoungeIntro() + LoungeLineup() : '';
  const out = [];
  for (let n = 1; n <= total; n++) {
    const path = n === 1 ? c.path : `${c.path}page/${n}/`;
    out.push({ path, html: CategoryLayout(site, assets, {
      path, crumbs: n === 1 ? crumbs : [...crumbs.slice(0, -1), { name: c.name, path: c.path }, { name: `${n}ページ目` }],
      en: isWorld ? (code ? `${COUNTRY_EN[shortName(c)] || code} NIGHTLIFE GUIDE` : 'OVERSEAS NIGHTLIFE GUIDE') : isJapan ? 'JAPAN NIGHTLIFE GUIDE' : 'NIGHTLIFE GUIDE',
      title: c.name, desc: c.description || (isWorld ? `${c.name}の記事をまとめています。エリアごとの特徴・遊び方・注意点まで、現地での体験をもとに解説します。` : `${c.name}の記事をまとめています。`),
      posts: c.posts, cur: n, total, urlOf: (k) => (k === 1 ? c.path : `${c.path}page/${k}/`), cat: c, areaList, filterOpts: fo.map((x) => (x.id === c.id ? c : x)),
      art: isWorld ? (code && hasCountryHero((COUNTRY_EN[shortName(c)] || '').toLowerCase()) ? `country-${COUNTRY_EN[shortName(c)].toLowerCase()}` : code ? 'bangkok' : 'overseas') : genreOf(c)?.key || (isJapan || c === site.byName('国内風俗') ? 'domestic' : 'misc'), head: c === worldAll ? 'overseas' : '', genreRow: !isWorld, intro, ic: isWorld ? 'globe' : isJapan ? 'pin' : 'tag', extra, trail: trailOf(site, c),
      region: c.name === '国内風俗' ? 'japan' : code ? (COUNTRY_EN[shortName(c)] || '').toLowerCase() : '', place: c.name === '国内風俗' ? '日本' : shortName(c),
    }) });
  }
  return out;
}

export function newPages(site, assets) {
  const total = Math.max(1, Math.ceil(site.posts.length / PER_PAGE));
  const urlOf = (k) => (k === 1 ? '/new/' : `/page/${k}/`);
  const out = [];
  for (let n = 1; n <= total; n++) {
    const path = urlOf(n);
    out.push({ path, html: CategoryLayout(site, assets, {
      path, crumbs: [{ name: 'ホーム', path: '/' }, { name: '新着記事', path: '/new/' }, ...(n > 1 ? [{ name: `${n}ページ目` }] : [])],
      en: 'ALL ARTICLES', title: '新着記事', desc: '国内・海外のすべての記事を新しい順に掲載しています。', posts: site.posts, cur: n, total, urlOf, ic: 'file',
      areaList: [], genreRow: true, art: 'new', head: 'new',
    }) });
  }
  return out;
}

// ---------- 特集 ----------
// 見出しだけの小さなページヘッダー
// art：見出しの背景の静止画（heroes/<art>-poster）。素材が無ければ文字だけの見出し
const PageHead = (crumbs, en, title, desc = '', art = '') => {
  const bg = art ? Poster(({ 'page-guide': 'noir/seal-travel', 'page-faq': 'noir/seal-search' })[art] || `heroes/${art}-poster`, { cls: 'bgi ph__bg ph__art velvet-banner', sizes: '(min-width: 1024px) 70vw, 100vw', eager: 'auto', w: 1280, h: 716 }) : '';
  return `<header class="ph${bg ? ` ph--bg ph--art ph--${esc(art)}` : ''}">${bg}${Breadcrumbs(crumbs)}${art === 'page-guide' ? '<div class="reading-title">' : ''}<h1 class="ph__t">${esc(title)}</h1>${art === 'page-guide' ? titlePortrait('read') + '</div>' : ''}${desc ? `<p class="ph__d">${desc}</p>` : ''}${bg ? aiNote('ph__note') : ''}</header>`;
};

export function featuresPage(site, assets) {
  const crumbs = [{ name: 'ホーム', path: '/' }, { name: '特集' }];
  const deep = [...site.posts].sort((a, b) => b.readMin - a.readMin).slice(0, 8);
  const body = `
${StageHead('features', crumbs, '特集', '新着記事と、じっくり読める長めの記事をまとめています。')}
<section class="sec sec--first" aria-labelledby="f-new">${SectionHead({ ic: 'layers', title: '新しく公開された記事', id: 'f-new', more: '/new/', moreLabel: 'すべて見る' })}<div class="bento"><div class="bento__lead">${ArticleCard(site.posts[0], { variant: 'feature', eager: true })}</div><div class="bento__subs">${site.posts.slice(1, 4).map((p) => ArticleCard(p, { variant: 'list' })).join('')}</div></div></section>
${site.popular.length >= 3 ? `<section class="sec" aria-labelledby="f-rk">${SectionHead({ ic: 'crown', title: '人気の記事', sub: '元サイトの人気記事の順位', id: 'f-rk', more: '/ranking/', moreLabel: 'ランキング' })}<div class="panel">${RankList(site.popular.slice(0, 6))}</div></section>` : ''}
${BannerPair(site, ['supreme', 'beauty'])}
${GenreSection(site, 'f-genre', null, { title: 'ジャンル別の特集', sub: 'ジャンル・テーマごとに記事をまとめています' })}
<section class="sec" aria-labelledby="f-deep">${SectionHead({ ic: 'book', title: '読みごたえのある記事', sub: '本文の長い順', id: 'f-deep' })}${ArticleGrid(deep)}</section>
<section class="sec" aria-labelledby="f-area">${SectionHead({ ic: 'pin', title: 'エリアから探す', id: 'f-area', more: '/area/', moreLabel: 'すべてのエリアを見る' })}${AreaRow(areas(site), 'car-farea')}</section>
${GuideBand()}`;
  return AppShell(site, assets, { path: '/features/', title: '特集', description: '新着記事、よく読まれている記事、長めの解説記事をまとめた特集ページ。', body, bodyClass: 'p-list', jsonld: [breadcrumbLd(crumbs)] });
}

// ---------- エリア情報（国・エリアとカテゴリの一覧。記事数は実際の件数） ----------
export function areaPage(site, assets) {
  const crumbs = [{ name: 'ホーム', path: '/' }, { name: 'エリア情報' }];
  const list = areas(site);
  const max = Math.max(...list.map((a) => a.c.posts.length), 1);
  const row = (a) => `<li><a class="cmp" href="${href(a.c.path)}"><span class="cmp__n">${esc(a.jp)}<small>${esc(a.en)}</small></span><span class="cmp__bar"><span class="cmp__fill" data-w="${Math.round((a.c.posts.length / max) * 100)}"></span></span><span class="cmp__c">${a.c.posts.length}<small>記事</small></span><span class="cmp__d">${a.c.posts[0] ? `最新 ${ymd(a.c.posts[0].date)}` : ''}</span></a></li>`;
  const body = `
${StageHead('area', crumbs, 'エリア情報', `国内と海外${site.groups.world.length}か国の記事を、国・エリア別にまとめています。`)}
${shopMapLink(site)}
${topPicks(site)}
${OrbitMap(list)}
<section class="sec sec--tight" aria-labelledby="a-cards">${SectionHead({ ic: 'pin', title: '国・エリア', sub: '記事の多い順', id: 'a-cards' })}<ul class="areas">${list.map((a, i) => `<li>${AreaCard(a, { eager: i < 4 })}</li>`).join('')}</ul></section>
${BannerPair(site, ['bangkok', 'paradise'])}
<section class="sec" aria-labelledby="a-cmp">${SectionHead({ ic: 'columns', title: 'エリア比較', sub: '記事数と最新の公開日', id: 'a-cmp' })}<ol class="cmps panel">${list.map(row).join('')}</ol></section>
<section class="sec" aria-labelledby="a-cat">${SectionHead({ ic: 'tag', title: 'ジャンル・テーマ', id: 'a-cat' })}<div class="panel">${chips([...site.groups.japan, ...site.groups.themes])}</div></section>`;
  return AppShell(site, assets, { path: '/area/', title: 'エリア情報', description: '国内・海外の国やエリアごとの記事一覧と記事数の比較。', body, bodyClass: 'p-list', jsonld: [breadcrumbLd(crumbs)] });
}

// ---------- ランキング（元サイトの人気記事ウィジェットの順位。無ければ新着を「ピックアップ」として表示） ----------
export function rankingPage(site, assets) {
  const crumbs = [{ name: 'ホーム', path: '/' }, { name: 'ランキング' }];
  const has = site.popular.length >= 3;
  const body = `
${StageHead('ranking', crumbs, has ? '人気記事ランキング' : '編集部のピックアップ', has ? '元サイトの人気記事の順位をそのまま掲載しています。閲覧数のデータは持っていないため表示していません。' : '人気順のデータが取得できなかったため、新しい記事を掲載しています。')}
${topPicks(site)}
${has ? RankTop(site.popular.slice(0, 5)) : ''}${has && site.popular.length > 5 ? `<div class="rank-page panel">${RankList(site.popular.slice(5), { ranked: false })}</div>` : ''}${has ? '' : `<div class="rank-page panel">${RankList(site.posts.slice(0, 10), { ranked: false })}</div>`}
${BannerPair(site, ['star', 'beauty'])}
${site.groups.world.length ? `<section class="sec" aria-labelledby="r-area">${SectionHead({ ic: 'pin', title: 'エリアから探す', id: 'r-area', more: '/area/', moreLabel: 'すべてのエリアを見る' })}${AreaRow(areas(site), 'car-rarea')}</section>` : ''}`;
  return AppShell(site, assets, { path: '/ranking/', title: has ? '人気記事ランキング' : '編集部のピックアップ', description: 'よく読まれている記事のランキング。', body, bodyClass: 'p-list', jsonld: [breadcrumbLd(crumbs)] });
}

// ---------- はじめての方へ・よくある質問（このサイトの機能についての説明だけを書く） ----------
const qa = (items) => `<div class="faq">${items.map(([ic, q, a], i) => `<details class="faq__i"${i === 0 ? ' open' : ''}><summary>${icon(ic, { size: 18 })}<span>${q}</span>${icon('down', { size: 16, cls: 'faq__chev' })}</summary><div class="faq__a">${a}</div></details>`).join('')}</div>`;
export function guidePage(site, assets) {
  const crumbs = [{ name: 'ホーム', path: '/' }, { name: 'はじめての方へ' }];
  const about = site.pages.find((p) => p.slug === 'about');
  const step = (n, ic, t, d) => `<li class="step">${PanelImage(ic)}<span class="step__n">0${n}</span><h2 class="step__t">${t}</h2><p>${d}</p></li>`;
  const body = `
${PageHead(crumbs, 'GETTING STARTED', 'はじめての方へ', 'グローバルナイトガイドの使い方をまとめました。会員登録やログインは必要ありません。', 'page-guide')}
<ol class="steps">
${step(1, 'pin', 'エリアから探す', `国内や海外の国ごとに記事をまとめています。<a href="/area/">エリア情報</a>から国を選ぶか、上部のカテゴリボタンから選んでください。`)}
${step(2, 'search', 'キーワードで探す', '地名・店名・ジャンルなどで記事を検索できます。カテゴリページの検索欄では、そのカテゴリの中だけを検索します。')}
${step(3, 'bookmark', 'あとで読む記事を保存する', '記事カードやページのしおりボタンで保存できます。保存した記事は<a href="/my-dashboard/#saved">マイページ</a>でコレクションに分けられます。')}
${step(4, 'shield', 'データは端末の中だけ', '保存した記事・閲覧履歴・設定は、このブラウザの中だけに保存され、外部には送信されません。閲覧履歴は初期設定でオフです。')}
</ol>
<section class="sec" aria-labelledby="g-read">${SectionHead({ ic: 'book', title: '記事を読むときのポイント', id: 'g-read', level: 2 })}
<div class="panel prose"><ul>
<li>記事には公開日と更新日を表示しています。料金や営業状況は変わることがあるため、最新の情報は各店舗・施設の公式情報で確認してください。</li>
<li>記事ページの「集中閲覧モード」を使うと、メニューを隠して本文だけを読めます。文字サイズも変更できます。</li>
<li>誤りに気づいたら、記事ページの「訂正・報告」から内容をまとめて、お問い合わせページに送ってください。</li>
<li>本サイトは18歳以上の方を対象としています。各国・地域の法律や規則を守って行動してください。</li>
</ul>${about ? `<p><a class="tbtn" href="${href(about.path)}">運営者情報を見る${icon('right', { size: 14 })}</a></p>` : ''}</div></section>
${BannerPair(site, ['city', 'supreme'])}`;
  return AppShell(site, assets, { path: '/guide/', title: 'はじめての方へ', description: 'グローバルナイトガイドの使い方（探し方・保存・プライバシー）。', body, bodyClass: 'p-page', jsonld: [breadcrumbLd(crumbs)] });
}
export function faqPage(site, assets) {
  const crumbs = [{ name: 'ホーム', path: '/' }, { name: 'よくある質問' }];
  const contact = site.pages.find((p) => p.slug === 'contact');
  const body = `
${PageHead(crumbs, 'FAQ', 'よくある質問', 'このサイトの使い方についての質問と回答です。', 'page-faq')}
${qa([
  ['user', '会員登録やログインは必要ですか？', '<p>必要ありません。記事の閲覧・検索・保存は、登録なしで使えます。</p>'],
  ['bookmark', '保存した記事はどこに保存されますか？', '<p>お使いのブラウザの中（この端末）だけに保存されます。サーバーには送信されないため、別の端末やブラウザとは共有されません。</p>'],
  ['history', '閲覧履歴は記録されますか？', '<p>初期設定では記録しません。<a href="/my-dashboard/#settings">プライバシー設定</a>でオンにした場合だけ、この端末に記録します。いつでも削除できます。</p>'],
  ['trash', '保存した記事や設定をすべて消したい', '<p><a href="/my-dashboard/#settings">マイページの設定</a>にある「この端末のデータをすべて削除」から消去できます。</p>'],
  ['crown', 'ランキングは何の順位ですか？', '<p>元サイトに掲載されている人気記事の順位をそのまま使っています。閲覧数のデータは持っていないため、数字は表示していません。</p>'],
  ['flag', '記事の情報が古い・間違っているときは？', `<p>記事ページの「訂正・報告」で内容をまとめ、${contact ? `<a href="${href(contact.path)}">お問い合わせ</a>` : 'お問い合わせ'}から送ってください。</p>`],
  ['type', '文字が小さくて読みにくい', '<p>記事ページの「表示設定」ボタン、またはマイページの設定で4段階から選べます。</p>'],
])}
${BannerPair(site, ['dream', 'heart'])}`;
  return AppShell(site, assets, { path: '/faq/', title: 'よくある質問', description: 'グローバルナイトガイドの使い方についてのよくある質問。', body, bodyClass: 'p-page', jsonld: [breadcrumbLd(crumbs)] });
}

// ---------- 記事 ----------
export function articlePage(site, assets, p, link) {
  const { $root, toc } = cleanContent(p.content, p.path, link);
  const chain = [];
  for (let c = p.cat; c; c = site.catById.get(c.parent)) chain.unshift(c);
  const crumbs = [{ name: 'ホーム', path: '/' }, ...chain.map((c) => ({ name: c.name, path: c.path })), { name: p.title }];
  const related = (p.cat?.posts || []).filter((x) => x !== p).slice(0, 8);
  const i = site.posts.indexOf(p);
  const newer = site.posts[i - 1], older = site.posts[i + 1];
  const updated = !sameDay(p.date, p.modified);
  const author = p.author;
  const body = `
<div class="rd" data-article data-u="${esc(href(p.path))}" data-t="${esc(p.title)}" data-i="${esc(p.thumb ? img(p.thumb, 384) : '')}" data-c="${esc(p.cat?.name || '')}" data-d="${esc(p.date)}">
<header class="rd__hd">
  ${Breadcrumbs(crumbs)}
  ${p.cat ? `<a class="cat" href="${href(p.cat.path)}">${catBadge(p.cat)}${esc(p.cat.name)}</a>` : ''}
  <h1 class="rd__t">${esc(p.title)}</h1>
  <ul class="rd__meta">
    <li>${icon('calendar', { size: 15 })}<span>公開 <time datetime="${esc(p.date)}">${ymd(p.date)}</time></span></li>
    ${updated ? `<li>${icon('refresh', { size: 15 })}<span>更新 <time datetime="${esc(p.modified)}">${ymd(p.modified)}</time></span></li>` : ''}
    <li>${icon('clock', { size: 15 })}<span>約${p.readMin}分で読めます</span></li>
    ${author ? `<li>${icon('user', { size: 15 })}<span>${esc(author.name)}</span></li>` : ''}
  </ul>
  <div class="rd__tools" role="toolbar" aria-label="記事の操作">
    ${SaveButton(p, { withLabel: true })}
    <button class="tool" type="button" data-share>${icon('share', { size: 18 })}<span>共有</span></button>
    <button class="tool" type="button" data-read-settings aria-haspopup="dialog">${icon('type', { size: 18 })}<span>表示設定<span class="tool__v">（文字：<span data-fontsize-label>標準</span>）</span></span></button>
    <button class="tool" type="button" data-focus aria-pressed="false">${icon('focus', { size: 18 })}<span>集中モード</span></button>
    <button class="tool" type="button" data-report-open>${icon('flag', { size: 18 })}<span>訂正・報告</span></button>
  </div>
  <p class="resume" data-resume hidden><button class="btn btn--ghost btn--sm" type="button" data-resume-btn>${icon('clock', { size: 16 })}<span data-resume-label>前回の続きから読む</span></button></p>
  ${p.cast ? CastFacts(p) : p.velvetCover ? `<figure class="rd__img"><img src="${esc(p.velvetCover)}" width="832" height="467" alt="記事のイメージ（AI生成）"></figure>` : p.hero ? `<figure class="rd__img"><img src="${esc(img(p.hero, 960))}"${img(p.hero, 960) !== p.hero ? ` srcset="${img(p.hero, 640)} 640w, ${img(p.hero, 960)} 960w, ${img(p.hero, 1280)} 1280w" sizes="(min-width: 1024px) 800px, 100vw"` : ''} alt="${esc(p.alt)}" width="${p.heroW}" height="${p.heroH}" fetchpriority="high" decoding="async"></figure>` : ''}
</header>
${toc.length >= 2 ? `<aside class="rd__rail" aria-label="目次">${TableOfContents(toc)}</aside>` : ''}
<div class="rd__body">
  <div class="entry" data-entry>${$root.html()}</div>
  <section class="src" aria-labelledby="src-t">
    <h2 class="src__h" id="src-t">${PanelImage('book', 'tile-art')}記事について</h2>
    ${author ? `<div class="au">${author.avatar ? `<img class="au__img" src="${esc(author.avatar)}" alt="" width="48" height="48" loading="lazy">` : `<span class="au__img au__img--ph">${icon('user', { size: 22 })}</span>`}<div><p class="au__n">執筆：${esc(author.name)}</p>${author.description ? `<p class="au__d">${esc(author.description)}</p>` : ''}</div></div>` : ''}
    <dl class="src__dl">
      <div><dt>出典</dt><dd>${SITE}（${ymd(p.date)} 掲載）</dd></div>
      <div><dt>最終更新</dt><dd>${ymd(p.modified)}</dd></div>
      <div><dt>注意</dt><dd>料金や営業状況は変わることがあります。最新の情報は各店舗の公式情報でご確認ください。</dd></div>
    </dl>
    <button class="btn btn--ghost" type="button" data-report-open>${icon('flag', { size: 16 })}情報の誤りを報告する</button>
  </section>
  <nav class="pn" aria-label="前後の記事">${older ? `<a class="pn__a" href="${href(older.path)}" rel="prev">${thumbnail(older.thumb)}<span class="pn__l">${icon('left', { size: 16 })}前の記事</span><span class="pn__t">${esc(older.title)}</span></a>` : '<span></span>'}${newer ? `<a class="pn__a pn__a--next" href="${href(newer.path)}" rel="next">${thumbnail(newer.thumb)}<span class="pn__l">次の記事${icon('right', { size: 16 })}</span><span class="pn__t">${esc(newer.title)}</span></a>` : ''}</nav>
</div>
</div>
${pairFor(site, p.cat, p.id)}
${related.length ? `<section class="sec" aria-labelledby="rel-a">${SectionHead({ ic: 'layers', title: `「${p.cat.name}」の関連記事`, id: 'rel-a', more: p.cat.path })}${SwipeCarousel({ id: 'car-rel', label: '関連記事', items: related.map((x) => ArticleCard(x)) })}</section>` : ''}
${ReportDialog(p)}
${Lightbox()}`;
  return AppShell(site, assets, {
    path: p.path, title: p.title, description: p.excerpt, body, bodyClass: 'p-article', progress: true, trail: p.cat ? trailOf(site, p.cat) : [], ogType: 'article', ogImage: p.hero,
    jsonld: [breadcrumbLd(crumbs), {
      '@context': 'https://schema.org', '@type': 'Article', headline: p.title.slice(0, 110), datePublished: p.date, dateModified: p.modified,
      mainEntityOfPage: CANONICAL + href(p.path), ...(p.hero ? { image: [p.hero] } : {}),
      author: author ? { '@type': 'Person', name: author.name } : { '@type': 'Organization', name: SITE },
      publisher: { '@type': 'Organization', name: SITE, url: CANONICAL + '/' }, ...(p.cat ? { articleSection: p.cat.name } : {}),
    }],
  });
}

// セラピスト紹介の記事の冒頭：写真と基本情報（本文の表と店舗情報から）
function CastFacts(p) {
  const c = p.cast;
  const rows = [['年齢', `${c.age}歳`], ['身長', c.height], ['店舗', c.shop], ['エリア', c.area], ['最寄り', c.near], ['料金', c.price], ['営業時間', c.hours], ['対応言語', c.lang]].filter(([, v]) => v);
  return `<div class="cfacts">${c.photo ? `<img class="cfacts__m" src="${esc(img(c.photo, 640))}" alt="${esc(c.kana)}さんの写真" width="450" height="600" fetchpriority="high" decoding="async">` : ''}<div class="cfacts__b"><p class="cfacts__n">${esc(c.kana)}${c.latin ? `<small>${esc(c.latin)}</small>` : ''}</p><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><a class="btn btn--ghost btn--sm" href="/cast/">名鑑でほかのセラピストを見る${icon('right', { size: 14 })}</a></div></div>`;
}

function ReportDialog(p) {
  return `<div class="modal" id="report" hidden>
<div class="modal__bg" data-modal-close></div>
<div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="rep-t" tabindex="-1">
<div class="modal__hd"><h2 class="modal__t" id="rep-t">${icon('flag', { size: 20 })}情報の訂正・報告</h2><button class="ibtn" type="button" data-modal-close aria-label="閉じる">${icon('x')}</button></div>
<form class="form" data-report-form novalidate>
<fieldset><legend>内容の種類</legend>
${['情報が古い', '内容に誤りがある', 'リンクが切れている', '表示が崩れている', 'その他'].map((v, i) => `<label class="radio"><input type="radio" name="kind" value="${v}"${i === 0 ? ' checked' : ''}><span>${v}</span></label>`).join('')}
</fieldset>
<label class="field"><span>詳しい内容（任意・1000文字まで）</span><textarea name="detail" rows="4" maxlength="1000"></textarea></label>
<p class="form__note">この画面からは送信されません。「内容をコピー」を押して、お問い合わせページに貼り付けて送ってください。個人情報は書かないでください。</p>
<div class="modal__btns"><button class="btn btn--primary" type="submit">${icon('copy', { size: 16 })}内容をコピー</button><a class="btn btn--ghost" href="/contact/">お問い合わせページへ</a></div>
<input type="hidden" name="page" value="${esc(p.title)}（${esc(href(p.path))}）">
</form>
</div></div>`;
}

function Lightbox() {
  return `<div class="lb" id="lightbox" hidden>
<div class="lb__panel" role="dialog" aria-modal="true" aria-label="画像の拡大表示" tabindex="-1">
<div class="lb__bar"><span class="lb__count" aria-live="polite"></span><button class="ibtn" type="button" data-lb-zoom aria-pressed="false" aria-label="拡大">${icon('zoom')}</button><button class="ibtn" type="button" data-lb-close aria-label="閉じる">${icon('x')}</button></div>
<ul class="lb__track" tabindex="0"></ul>
<button class="ibtn lb__prev" type="button" data-lb-prev aria-label="前の画像">${icon('left')}</button><button class="ibtn lb__next" type="button" data-lb-next aria-label="次の画像">${icon('right')}</button>
</div></div>`;
}

// ---------- 固定ページ ----------
const STATIC_SIDE = {
  about: { base: 'noir/seal-journal', alt: '手帳と万年筆のイメージ' },
  experience: { base: 'night-live/night-live-poster', alt: '水辺にネオンが映る夜の飲食店街（AI生成）' },
};
const STATIC_ART = { guide: 'heroes/page-guide', faq: 'heroes/page-faq', about: 'heroes/page-about', policy: 'night-insider/night-insider', experience: 'heroes/page-experience', contact: 'heroes/page-contact' };
export function staticPage(site, assets, pg, link) {
  const { $, $root } = cleanContent(pg.content, pg.path, link);
  // WordPress owns the form, its spam protection and delivery. No personal data goes through the static site.
  const forms = $root.find('form');
  if (forms.length && pg.slug === 'contact') {
    const destination = new URL('/contact/', ORIGIN);
    forms.first().before(`<div class="panel">
      <p>広告掲載のご相談や記事の訂正は、運営元のお問い合わせページをご利用ください。</p>
      <a class="btn btn--primary" data-origin-form href="${esc(destination.href)}" rel="noopener noreferrer" target="_blank">お問い合わせページを開く ↗</a>
      <p class="form__note">globalnightguide.com が別のタブで開きます。入力内容は自動転送されません。</p>
    </div>`);
    forms.remove();
  } else if (forms.length) {
    forms.first().before('<p class="notice">ご相談は<a href="/contact/">お問い合わせ</a>からお願いします。</p>');
    forms.remove();
  }
  const crumbs = [{ name: 'ホーム', path: '/' }, { name: pg.title }];
  const side = STATIC_SIDE[pg.slug];
  const headerArt = STATIC_ART[pg.slug];
  const art = headerArt && Poster(pg.slug === 'about' ? ('noir/seal-backstage') : `${headerArt}-poster`, { cls: 'bgi ph__bg ph__art' + (pg.slug === 'about' ? ' velvet-banner' : ''), sizes: '(min-width: 1024px) 70vw, 100vw', eager: 'auto', w: 1280, h: 716 });
  const body = `<div class="rd rd--page"><header class="rd__hd${art ? ` ph--bg ph--art ph--page-${esc(pg.slug)}` : ''}">${art || ''}${Breadcrumbs(crumbs)}<h1 class="rd__t">${esc(pg.title)}</h1>${art ? aiNote('ph__note') : ''}</header><div class="rd__body">${side ? SceneFig(side.base, { cls: 'mfig--side', sizes: '(min-width: 1024px) 240px, 80vw', w: 1280, h: 716, alt: side.alt }) : ''}<div class="entry" data-entry>${$root.html()}</div></div></div>`;
  return AppShell(site, assets, { path: pg.path, title: pg.title, description: text(pg.content).slice(0, 120), body, bodyClass: 'p-page', jsonld: [breadcrumbLd(crumbs), ...(pg.slug === 'about' ? [orgLd()] : [])] });
}

// ---------- 検索 ----------
export function searchPage(site, assets) {
  const crumbs = [{ name: 'ホーム', path: '/' }, { name: '記事を検索' }];
  const opts = [...site.groups.japan, ...(site.groups.worldAll ? [site.groups.worldAll] : []), ...site.groups.world, ...site.groups.themes];
  const body = `
${StageHead('search', crumbs, '記事を検索', '', `<div class="sx">
  ${GlobalSearch({ id: 'q', cls: 'gs--hero gs--page' })}
  <div class="sx__f">${Sel('q-cat', '', '国・カテゴリ', 'すべて', catOptions(site), ' data-search-cat')}${Sel('q-g', '', '話題', 'すべて', topicOptions(site), ' data-search-topic')}${Sel('q-y', '', '種類', 'すべて', kindOptions(site), ' data-search-kind')}</div>
</div>
<p class="ph__n" id="search-status" aria-live="polite">店名・エリア・キーワードを入力してください（${site.posts.length}件の記事から検索）</p>`)}
<div data-search-results></div>
<section class="sec" data-search-idle aria-labelledby="s-cat">${SectionHead({ ic: 'tag', title: 'カテゴリから探す', id: 's-cat' })}<div class="panel">${chips(opts)}</div>${BannerPair(site, ['heart', 'moon'])}</section>`;
  return AppShell(site, assets, { path: '/search/', title: '記事を検索', description: '国内・海外のナイトライフ記事をキーワードとカテゴリで検索できます。', body, bodyClass: 'p-search', jsonld: [breadcrumbLd(crumbs)] });
}

// ---------- マイダッシュボード ----------
export function dashboardPage(site, assets) {
  const crumbs = [{ name: 'ホーム', path: '/' }, { name: 'マイページ' }];
  const sw = (key, id, label, desc) => `<div class="setrow"><div><p class="setrow__t" id="${id}-l">${label}</p><p class="setrow__d" id="${id}-d">${desc}</p></div><button class="switch" type="button" role="switch" aria-checked="false" aria-labelledby="${id}-l" aria-describedby="${id}-d" data-setting="${key}"><span></span></button></div>`;
  const radios = (name, label, items) => `<fieldset class="setrow setrow--col"><legend class="setrow__t">${label}</legend><div class="seg seg--wide">${items.map(([v, l, ic]) => `<label class="seg__b"><input class="sr" type="radio" name="${name}" value="${v}" data-setting="${name}">${ic ? icon(ic, { size: 16 }) : ''}<span>${l}</span></label>`).join('')}</div></fieldset>`;
  const body = `
<header class="ph ph--bg velvet-profile">${movingPortrait('welcome', 'velvet-video') || Cinematic('heroes/mypage-gold', { cls: 'ph__cv', prio: 3, eager: 'auto' }) || BgImg('backgrounds/dashboard-matte-gold.webp', { cls: 'ph__bg' })}${Breadcrumbs(crumbs)}<h1 class="ph__t">マイページ</h1>
<p class="ph__d">${icon('shield', { size: 16 })}ログインは不要です。保存記事・閲覧履歴・設定はこの端末のブラウザ内だけに保存され、外部には送信されません。</p></header>
${site.mapShops?.length ? `<a class="sm-link" href="/rewards/#wallet">${icon('star')} GNGポイント <small>体験版を見る</small>${icon('right')}</a>` : ''}
<div class="dash" data-dashboard>
${Object.entries({ continue: '01', recent: '02', folders: '03' }).map(([k, art]) => `<template id="art-${k}"><img class="panel-art velvet-card" src="${M(`noir/seal-${({continue:'journal',recent:'search',folders:'travel'})[k]}-640.webp`)||M(`velvet/${art}-640.webp`)}" alt="" width="832" height="467"></template>`).join('')}
<dl class="kpis"><div><dt>保存記事</dt><dd data-kpi="saved">0</dd></div><div><dt>コレクション</dt><dd data-kpi="folders">1</dd></div><div><dt>閲覧履歴</dt><dd data-kpi="history">0</dd></div></dl>
<div class="dpanels" data-panels aria-label="ライブラリのパネル"></div>
${TabNavigation({ id: 'dash', label: 'マイページ', tabs: [
  { label: `${icon('bookmark', { size: 16 })}保存記事`, panel: `<div class="dash__bar"><div class="folders" data-folders role="group" aria-label="コレクション"></div><button class="btn btn--ghost btn--sm" type="button" data-folder-new>${icon('plus', { size: 16 })}コレクションを作成</button></div><form class="inline-form" data-folder-form hidden><label class="sr" for="folder-name">コレクション名</label><input class="input" id="folder-name" name="name" maxlength="20" placeholder="コレクション名（20文字まで）" required><button class="btn btn--primary btn--sm" type="submit">作成</button><button class="btn btn--ghost btn--sm" type="button" data-folder-cancel>やめる</button></form><div data-saved-list>${SkeletonLoader(3)}</div>` },
  { label: `${icon('history', { size: 16 })}閲覧履歴`, panel: `${sw('historyEnabled', 'he1', '閲覧履歴を保存する', '初期設定はオフです。オンにすると、読んだ記事と読書の進み具合をこの端末に記録します。')}<div class="dash__bar"><p class="dash__note" data-history-note></p><span data-confirm-wrap><button class="btn btn--ghost btn--sm" type="button" data-history-clear>${icon('trash', { size: 16 })}履歴をすべて削除</button></span></div><div data-history-list>${SkeletonLoader(3)}</div>` },
  { label: `${icon('settings', { size: 16 })}設定`, panel: `<div class="settings">
    ${radios('theme', '表示モード', [['system', '端末に合わせる', 'monitor'], ['dark', 'ダーク', 'moon'], ['light', 'ライト', 'sun']])}
    ${radios('fontSize', '記事の文字サイズ', [['s', '小'], ['m', '標準'], ['l', '大'], ['xl', '特大']])}
    <fieldset class="setrow setrow--col"><legend class="setrow__t">マイページに表示するパネル</legend><p class="setrow__d">チェックを外したパネルは上の一覧に表示しません。PC ではパネルの「上へ・下へ」で並び順も変えられます。</p><div class="opt__row" data-panel-opts></div></fieldset>
    ${sw('historyEnabled', 'he2', '閲覧履歴を保存する', '共有の端末ではオフのままをおすすめします。')}
    ${sw('video', 'vd1', '背景の映像を再生する', 'TOP やカテゴリの見出しの映像を再生します。オフにすると静止画だけを表示します。データ節約モードや「視差効果を減らす」設定のときは常に静止画です。')}
    <div class="setrow"><div><p class="setrow__t">年齢確認をやり直す</p><p class="setrow__d">次にページを開いたときに、もう一度確認画面を表示します。</p></div><button class="btn btn--ghost btn--sm" type="button" data-age-reset>やり直す</button></div>
    <div class="setrow setrow--danger"><div><p class="setrow__t">この端末のデータをすべて削除</p><p class="setrow__d">保存記事・フォルダ・閲覧履歴・設定をすべて消去します。元に戻せません。</p></div><span data-confirm-wrap><button class="btn btn--danger btn--sm" type="button" data-wipe>${icon('trash', { size: 16 })}すべて削除</button></span></div>
  </div>` },
] })}
<noscript><p class="notice">マイページを使うには JavaScript を有効にしてください。</p></noscript>
</div>`;
  return AppShell(site, assets, { path: '/my-dashboard/', title: 'マイページ', description: '保存記事・コレクション・閲覧履歴・表示設定を管理できます（データはこの端末内のみに保存）。', body, bodyClass: 'p-dash', jsonld: [breadcrumbLd(crumbs)] });
}

export function notFoundPage(site, assets) {
  const art = Poster('heroes/page-404-poster', { cls: 'bgi nf__bg', sizes: '(min-width: 1024px) 70vw, 100vw', eager: 'auto', w: 1280, h: 716 });
  const body = `<div class="nf${art ? ' nf--art' : ''}">${art}${art ? aiNote('nf__note') : ''}<h1 class="sr">ページが見つかりません（404）</h1>${EmptyState({ ic: 'alert', title: 'ページが見つかりません', text: 'お探しのページは移動または削除された可能性があります。', action: `<div class="nf__act"><a class="btn btn--primary" href="/">ホームへ戻る</a><a class="btn btn--ghost" href="/search/">記事を検索</a></div>` })}</div>`;
  return AppShell(site, assets, { path: '/404/', title: 'ページが見つかりません', body, bodyClass: 'p-404' });
}
