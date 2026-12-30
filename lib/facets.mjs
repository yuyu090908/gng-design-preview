// 7.0：記事の「話題」「種類」「セラピストの基本情報」を、記事のタイトルと本文から読み取る。
// 記事に書かれていない値は作らない。読み取れないときは空のままにする。
import * as cheerio from 'cheerio';

// 話題：上から順に最初に当てはまったものを使う。表紙の画像は src/media/g7/cover-<key>-<n>
const TOPICS = [
  ['barber', '理髪店', /理髪|床屋|barber/i],
  ['cafe', 'カフェ', /カフェ/],
  ['sauna', 'サウナ・按摩', /按摩|サウナ|アカスリ|温暖|マッサージパーラー/],
  ['massage', 'マッサージ', /マッサージ|スパ|セラピスト|性感/],
  ['ktv', 'カラオケ・KTV', /KTV|カラオケ|ルームサロン|フルサロン|スナック/i],
  ['escort', 'エスコート', /エスコート/],
  ['soap', 'ソープランド', /ソープ|金津園|雄琴/],
  ['delivery', 'デリヘル', /デリヘル/],
  ['cabaret', 'キャバクラ', /キャバ|ラウンジ|クラブ「|制服店/],
  ['bar', 'バー・クラブ', /バー|クラブ|コヨーテ|ゴーゴー/],
  ['wellness', '精力剤', /精力剤|媚薬/],
  ['encounter', '出会い', /PCMAX|セフレ|出会い|モコム|ライブチャット/],
  ['street', '街歩き', /置屋|街|マンション|センター|FKK|立ちんぼ|ポン引き|スラム/],
  ['travel', '旅の準備', /入国|渡航|サイト|昼から/],
];
export function topicOf(p) {
  const hit = TOPICS.find(([, , re]) => re.test(p.title));
  if (hit) return { key: hit[0], label: hit[1] };
  return { key: 'city', label: '街の総合ガイド' };
}
export const TOPIC_LABEL = Object.fromEntries([...TOPICS.map(([k, l]) => [k, l]), ['city', '街の総合ガイド']]);

// 種類：体験レポート / おすすめ / セラピスト / ガイド
export const KINDS = [['report', '体験レポート'], ['pick', 'おすすめ・比較'], ['cast', 'セラピスト紹介'], ['guide', '遊び方ガイド']];
export const KIND_LABEL = Object.fromEntries(KINDS);
export function kindOf(p) {
  if (p.cast) return 'cast';
  if (/体験談|潜入|体験レポ|体験記|体験！|全店制覇|全体験|再訪|インタビュー/.test(p.title)) return 'report';
  if (/おすすめ|オススメ|ランキング|TOP\d|BEST\d|\d+選|比較/.test(p.title)) return 'pick';
  return 'guide';
}

// セラピスト紹介の記事（プロフィールの表と店舗情報がある記事）から、名前・年齢・店・駅・料金を読み取る
const clean = (s) => String(s || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
export function castOf(p) {
  if (!/源氏名/.test(p.content) || !/(ちゃん|キャスト紹介|セラピスト紹介|スタッフ紹介)/.test(p.title)) return null;
  const $ = cheerio.load(`<div id="r">${p.content}</div>`);
  $('script,style').remove();
  const row = {};
  $('tr').each((_, tr) => {
    const c = $(tr).find('th,td').map((__, x) => clean($(x).text())).get();
    if (c.length >= 2 && !(c[0] in row)) row[c[0]] = c[1];
  });
  const all = clean($('#r').text());
  const pick = (k) => clean((all.match(new RegExp(`${k}:(.*?)(?=\\s*(?:店舗名|住所|料金|営業時間|対応言語|特徴):|$)`)) || [])[1]);
  const name = clean(row['源氏名'] || p.title.split(/ちゃん/)[0]);
  const age = Number((row['年齢'] || '').match(/\d+/)?.[0]) || 0;
  // 20 歳以上と記事に明記されているものだけを名鑑に載せる
  if (!name || age < 20 || age > 99) return null;
  if (!/ちゃん/.test(p.title) && (!row['源氏名'] || !pick('店舗名') || !p.title.includes(name.split('(')[0]))) return null;
  const photo = $('#main-image').attr('src') || $('img').first().attr('src') || p.hero || '';
  const price = pick('料金');
  // 「ノリ(Nori)」「Mint（ミント）」のどちらの書き方でも、日本語の読みを主、英字を従にそろえる
  const [a, b = ''] = name.split(/[()]/).map(clean);
  const [kana, latin] = /[A-Za-z]/.test(a) && b ? [b, a] : [a, b];
  const near = pick('特徴');
  return {
    name, age, kana, latin,
    height: (row['身長'] || '').match(/\d+\s*cm/i)?.[0] || '',
    photo: /^https:\/\/globalnightguide\.com\//.test(photo) ? photo.replace(/-\d+x\d+(\.\w+)$/, '$1') : '', // WordPress の縮小版ではなく元の写真を使う
    shop: clean(pick('店舗名').replace(/\(.*$/, '')),
    area: clean(pick('住所').split('(')[0]),
    price: clean(price.split(/[(【]/)[0]),
    hours: clean(pick('営業時間').split('(')[0]),
    lang: pick('対応言語').slice(0, 40),
    near: clean((near.match(/[^、。\s]+駅から徒歩\d+分/) || [])[0]),
  };
}

// 特定の街が写っている表紙は、その国の記事だけに使う（ベトナムの記事にバンコクの寺院、という取り違えを防ぐ）
const ONLY = { 'city-2': ['タイ'], 'city-7': ['ドイツ'], 'street-3': ['ドイツ'], 'street-4': ['ドイツ'], 'delivery-4': ['日本'], 'escort-4': ['韓国'], 'escort-2': ['韓国', 'ドイツ'] };

// 記事ごとに話題・種類・セラピスト情報・表紙を決める。表紙は話題ごとに順番に使い、隣どうしが同じ絵にならないようにする
// GNG-15 の対応表。既存カバーのローテーションを維持し、指定記事だけ差し替える。
const editorialCards = new Map([
  ['【2024年8月】吉原おすすめソープランド80選！失敗しない遊び方を伝授', '01'],
  ['【体験談】都内高級デリヘル「AOYAMA」が過去最高にエロかった', '02'],
  ['【2024年】青山の高級デリヘルおすすめ11選を紹介！', '03'],
  ['【2024年】港区の高級デリヘルおすすめ11選を紹介！', '04'],
  ['【2024年】乃木坂の高級デリヘルおすすめ11選を紹介！', '05'],
  ['【2024年】新宿の高級デリヘルおすすめ11選を紹介！', '06'],
  ['【2024年】麻布の高級デリヘルおすすめ12選を紹介！', '07'],
  ['【2024年】恵比寿の高級デリヘルおすすめ11選紹介！', '08'],
  ['【2024年】赤坂の高級デリヘルおすすめ12選を紹介！', '09'],
  ['【2024年】池袋の高級デリヘルおすすめ11選を紹介！', '10'],
  ['【2024年】銀座の高級デリヘルおすすめ11選を紹介！', '11'],
  ['【2024年】六本木の高級デリヘルおすすめ12選を紹介！', '12'],
]);

export function decorate(site, media, countryKey = {}) {
  const pools = {}, used = {};
  const pool = (k) => { const out = []; for (let n = 1; media(`g7/cover-${k}-${n}-480.webp`); n++) out.push(`${k}-${n}`); return out; };
  const countryOf = (p) => {
    const names = [p.cat, ...(p.cats || [])].filter(Boolean).map((c) => c.name.replace(/風俗$/, ''));
    return names.find((n) => countryKey[n]) || (p.top && /国内|ソープ|デリヘル|キャバ/.test(p.top.name) ? '日本' : '');
  };
  const pick = (k, country) => {
    const list = (pools[k] ??= pool(k)).filter((x) => !ONLY[x] || ONLY[x].includes(country));
    if (!list.length) return '';
    const id = `${k}/${list.length}`;
    used[id] ??= 0;
    return `g7/cover-${list[used[id]++ % list.length]}`;
  };
  // Editorial illustrations only. Keep cast photos and article source material unchanged.
  const motifs = {
    massage:['massage','sauna','diadem-massage','soap'], sauna:['sauna','massage','soap','diadem-sauna'],
    ktv:['ktv','backstage','diadem-ktv','cabaret'], bar:['bar','diadem-bar','cabaret'],
    delivery:['delivery','escort','diadem-delivery','cabaret'], escort:['escort','delivery','cabaret'],
    soap:['soap','sauna','massage'], cabaret:['cabaret','diadem-cabaret','bar'],
    encounter:['encounter','cafe','bar'], travel:['travel','city','journal'],
    city:['city','search','travel'], street:['search','city','travel'], wellness:['wellness'], barber:['barber'], cafe:['cafe']
  };
  const recent = [], byKind = new Map();
  const artFor = (p, country) => {
    const key = p.topic.key;
    const options = [...(motifs[key] || ['journal'])];
    if (key === 'street' && country === '日本') options.unshift('street');
    if (key === 'city' && country === '日本') options.push('street');
    if (p.kind === 'report' || key === 'street') options.push('journal');
    if (p.kind === 'pick') options.push('search');
    const seen = byKind.get(p.kind) || [];
    const age = (list,k) => list.includes(k) ? list.length - list.lastIndexOf(k) : 9;
    // Keep nearby thumbnails distinct both before and after filtering by article type.
    const score = k => Math.min(age(recent,k),age(seen,k)) + (age(seen,k) === 9 ? 3 : 0);
    const name = options.reduce((a,b) => score(b) > score(a) ? b : a);
    recent.push(name);
    if (recent.length > 8) recent.shift();
    byKind.set(p.kind,[...seen.slice(-7), name]);
    return media(name.startsWith('diadem-') ? 'noir/'+name+'.webp' : 'noir/seal-'+name+'-640.webp');
  };
  for (const p of site.posts) {
    p.cast = castOf(p);
    p.topic = topicOf(p);
    p.kind = kindOf(p);
    if (p.cast) {
      if (p.cast.photo) p.thumb = p.large = p.cast.photo;
      continue;
    }
    const country = countryOf(p);
    const art = artFor(p,country);
    if (art) {
      p.thumb = p.large = art;
      if (p.topic.key === 'wellness') p.velvetCover = media('noir/seal-wellness-640.webp');
      continue;
    }
    const region = countryKey[country];
    const base = pick(p.topic.key, country) || pick('city', country);
    const wellness = !p.cast && p.topic.key === 'wellness' && ({10176:'13',10117:'06',9941:'05',9684:'08',9600:'14'})[p.id];
    if (wellness) {
      const image = media(`velvet/${wellness}-640.webp`);
      if (image) { p.thumb = p.large = p.velvetCover = image; continue; }
    }
    const panel = !p.cast && editorialCards.get(p.title);
    const cover = panel && media(`editorial15/${panel}.webp`);
    if (cover) { p.thumb = p.large = cover; continue; }
    const portrait = p.topic.key === 'city' && region && media(`noir/${region}-640.webp`);
    if (portrait) { p.thumb = p.large = portrait; continue; }
    if (!base) continue;
    p.thumb = media(`${base}-480.webp`);
    p.large = media(`${base}-960.webp`) || p.thumb;
  }
  site.cast = site.posts.filter((p) => p.cast);
}
