import {shopArt,thumbnail} from './shop-art.mjs';
import { sources, checked } from './official-cast.mjs';
import { load } from 'cheerio';
import { AppShell, Breadcrumbs, breadcrumbLd, esc, media } from './components.mjs';
import { href } from './content.mjs';

// 掲載記事の取材時点の内容。口コミ・ポイント・閲覧数とは独立した編集順。
const picks = [
 ['6356692816640e94','thailand','初めてのバンコクで','プロンポン駅4番出口から徒歩約5分。看板の目印に加え、フットケアからシェービングまでの流れがわかり、初めてでも予定を立てやすい。'],
 ['bfaf5f2d6a63fbca','japan','落ち着いて話したい夜に','五稜郭公園前駅から徒歩約3分。暖色の照明と革のソファが特徴で、料金の目安と営業時間も記事で確認できます。'],
 ['e5b69a233f9409b1','taiwan','グループで予算を決めるなら','2時間の飲み放題を基準に費用を考えやすく、大部屋もあるため、仲間と長めに歌いたい夜に向いています。'],
 ['c26eb4c8e240e2','vietnam','日本語で相談したい幹事に','日本語での対応と最大17名の席が紹介されています。部屋代込みのプランなら人数に応じた予算も立てやすいお店です。'],
 ['b0c447ece1263f62','indonesia','静かな雰囲気を重視する方に','落ち着いた内装が魅力。部屋代とボトル代が分けて紹介され、注文による費用の違いを事前に確認できます。'],
 ['ae03eaf228e21d0f','','踊りたい人も、休みたい人も','ダンスフロアに加えてバーとソファがあり、踊る時間とひと息つく時間を同じ店で楽しめます。'],
];
function choices(site) {
  return picks.flatMap(([key,image,tag,why])=>{
    const shop = site.mapShops?.find(s=>s.key===key);
    return shop ? [{...shop,image,tag,why}] : [];
  });
}
export function topPicks(site) {
  const list=choices(site).slice(0,3);
  return list.length ? `<section class="pick-top"><h2>ピックアップ店舗</h2><div>${list.map((s,i)=>`<a href="/pickup/#p-${s.key}">${thumbnail(s)}<b>0${i+1}</b> ${esc(s.city)}<strong>${esc(s.name)}</strong></a>`).join('')}</div><a class="btn btn--line" href="/pickup/">店舗ランキングと選定理由を見る ›</a></section>` : '';
}
export function pickupPage(site,assets) {
  const list=choices(site);
  const crumbs=[{name:'ホーム',path:'/'},{name:'ランキング',path:'/ranking/'},{name:'ピックアップ店舗'}];
  const description='掲載記事から、行きやすさ・料金のわかりやすさ・店ならではの体験を基準に選んだ編集部のおすすめ順です。';
  const body=`${Breadcrumbs(crumbs)}<section class="discover">
  <header><small>GLOBAL NIGHT GUIDE　 /　 EDITOR’S PICKS</small><h1>ピックアップ店舗ランキング</h1><p>${description}口コミの得点や人気投票は使っていません。</p>
  <p>内容は取材時点の情報です。営業状況や料金は来店前にご確認ください。「イメージ」は業種を表すイラストです。</p></header>
  <div class="pick-filter"><label>国・地域 <select data-pick><option value="">すべて</option>${[...new Set(list.map(s=>s.country))].map(c=>`<option>${esc(c)}</option>`).join('')}</select></label><span role="status"></span><a href="/map/">店舗マップへ ›</a></div>
  <div class="pick-grid">${list.map((s,i)=>{
    const {url:photo,label}=shopArt(s);
    return `<article id="p-${s.key}" data-country="${esc(s.country)}">
    <div class="pick-photo">${photo?`<img src="${photo}" loading="lazy" alt="">`:''}<em>${label}</em><b>総合 ${i+1} 位</b><span>${esc(s.country)}　/　${esc(s.city)}</span></div>
    <div class="pick-info"><small>${esc(s.kind)}</small><h2>${esc(s.name)}</h2><strong>${esc(s.tag)}</strong><p>${esc(s.why)}</p>
    <div><a class="btn btn--primary" href="${esc(href(s.path))}">掲載記事</a><a class="btn btn--line" href="/map/?shop=${s.key}">地図</a><a class="btn btn--line" href="/cast/?shop=${s.key}">名鑑</a></div></div></article>`;
  }).join('')}</div></section>`;
  return AppShell(site,assets,{path:'/pickup/',title:'ピックアップ店舗ランキング',description,body,jsonld:[breadcrumbLd(crumbs)]});
}

// 紹介記事にある特徴を記事IDで管理。同名の別人には流用しない。
export const highlights={
  11981:'自然なリアクションが魅力',11943:'日本語で話せる親しみやすさ',11963:'エステ経験を生かした丁寧な施術',
  11932:'上品な雰囲気と店内研修で磨いた技術',11927:'経験を生かした表情豊かな接客',11906:'華やかな印象と表情の変化',
  11896:'時間をかけてじっくりほぐす施術',11868:'オイルマッサージが得意',11825:'指使いと力加減の細やかさ',
  11817:'優しく丁寧な対応',11810:'物静かで清楚な第一印象',11798:'初々しさのあるオイル施術',
  11659:'愛嬌のある笑顔と安定した技術',11689:'施術経験があり、技術を重視する方に',11693:'茶髪のポニーテールと初々しさ',
  11699:'長身と黒髪が印象的',11677:'施術経験に裏付けられた安定感',
};
// 店舗マップに未登録でも、記事の店舗情報欄に店名がある場合は名鑑に含める。
// 表記揺れは同じ記事の中だけで照合。氏名・在籍情報は推測しない。
export function articleStores(site) {
  const extra=[], seen=new Set();
  const aliases={
    11348:['皇帝','ソウルバーバー'],3512:['HISHO','Paradise Club','TRENDY ONE'],
    3496:['Black Pagoda'],3527:['SHERBET'],819:['Club Aemona','club Liebe'],
    1760:['金銭豹'],1732:['パイレーツ','キャプテン','Bar 男座'],1387:['FOR YOU LOUNGE'],
    2780:['KTV Club 順子','EDEN','KTV Room526'],1777:['Chameleon'],
    2893:['Club Mermaid','Play Bar Night Club Waikiki'],2918:['Club Rook-Za'],
  };
  const slug=s=>s.normalize('NFKC').toLowerCase().replace(/\(.*?\)/g,'').replace(/[\s「」【】・]+/g,'');
  for(const post of site.posts){
    if(post.cast||!/(?:店舗名|店名|memo_ttl)/.test(post.content)) continue;
    const $=load(post.content);
    const related=site.mapShops.filter(s=>s.path===post.path);
    const names=new Set();
    function add(text){
      const name=text.trim().replace(/^(?:店舗名|店名)\s*[:：]\s*/,'').trim();
      if(!name||name.length>52||/[。！？]|https?:|[:：]|^\d+$/.test(name)) return;
      const id=slug(name);
      if(/^(料金|店名|店舗名|営業時間|住所|電話番号|アクセス|基本情報|公式サイト|URL)$/.test(name)) return;
      if(related.length && aliases[post.id]?.some(a=>slug(a)===id)) return;
      if(!/[\p{L}\p{N}]/u.test(id)||/^(?:不明|非公開|詳細は|店舗名なし|女の子の数|ソイ6$|クラス$|韓国風俗タイマッサージ$)/.test(id)) return;
      if(id==='a5massage'||id==='ktvroom526'||site.mapShops.some(s=>slug(s.name)===id)) return;
      const signature=(post.cat?.name||'')+'|'+id;
      if(seen.has(signature)) return;
      if(!id||names.has(id)||related.some(s=>slug(s.name)===id||slug(s.name).split('-')[0]===id)) return;
      seen.add(signature);
      names.add(id);
      extra.push({name,key:'post-'+post.id+'-'+id,path:post.path,city:related[0]?.city||'',context:post.title,count:0,articleOnly:true});
    }
    $('tr').each((_,r)=>{
      const cells=$(r).children('th,td');
      if(/^(?:店舗名|店名)[:：]?$/.test(cells.first().text().trim())) add(cells.eq(1).text());
    });
    $('br').replaceWith('\n');
    $('p,li').each((_,el)=>{
      const lines=$(el).text().trim().split(/\n+/).map(x=>x.trim());
      const explicit=lines.find(x=>/^(店舗名|店名)\s*[:：]/.test(x));
      if(explicit) add(explicit);
      else if($(el).siblings('.memo_ttl').length && lines.some(x=>/^住所[:：]/.test(x)) && lines.some(x=>/^料金[:：]/.test(x))) add(lines[0]);
    });
  }
  return extra;
}
export function directory(site) {
  const stores=(site.mapShops||[]).map(s=>({...s,count:0}));
  const byPost=new Map();
  for(const p of site.cast){
    const name=p.cast.shop||'店舗未確認';
    let shop=stores.find(s=>s.name===name && (!s.city || p.cast.area.includes(s.city)));
    if(!shop) {
      shop={name,key:name==='A5 Massage'?'a5':name,count:0,location:name==='A5 Massage'?'バンコク':p.cast.area};
      stores.push(shop);
    }
    shop.count++;
    byPost.set(p,shop.key);
  }
  stores.push(...articleStores(site));
  const entries=[];
  const outbound=(url,label)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  for(const src of sources){
    const related=stores.filter(s=>src.keys.includes(s.key));
    if(!related.length) continue;
    for(const s of related){
      s.source=src;
      s.count+=src.profiles?.length||0;
    }
    if(!src.profiles) continue;
    for(const [name,reading,age,detail,reason,url] of src.profiles){
      if(age<20 || !url.startsWith('https://')) continue;
      entries.push(`<article data-official="${esc(src.keys.join('|'))}">
        <small>${esc(src.city)}　/　${esc(src.name)}</small>
        <h3>${esc(name)} <span>${esc(reading)}</span></h3>
        <p>${age}歳　·　${esc(detail)}</p>
        <p>${esc(reason)}</p>
        ${outbound(url,'公式写真・プロフィール')}
      </article>`);
    }
  }
  const links=stores.filter(s=>s.source).map(s=>`<div data-source-key="${esc(s.key)}" hidden>${outbound(s.source.url,s.source.label||'店舗の公式紹介')}${s.source.social?outbound(s.source.social,'公式 Instagram'):''}</div>`).join('');
  const spotlight=entries.length?`<section class="cast-spot"><small>OFFICIAL PROFILES　 /　${checked.replaceAll('-','.')} 確認</small><h2>お店の推しポイント</h2>
  <p>店舗公式の紹介文をもとに編集しました。年齢は掲載時点の表記です。写真は各店の公式ページでご覧ください。</p>
  <div class="cast-official">${entries.join('')}</div></section>`:'';
  const option=s=>`<option value="${esc(s.key)}" data-cover="${s.kind?shopArt(s).url||'':''}" data-cover-label="${s.kind?shopArt(s).label:''}" data-map-key="${s.articleOnly?'':esc(s.key)}" data-post="${s.path?esc(href(s.path)):''}">${esc(s.location?s.location+' ｜ '+s.name:s.city?s.city+' ｜ '+s.name:s.name+(s.context?' ｜ '+s.context.slice(0,22):''))}（${s.count?s.count+'名':s.source?'公式リンクあり':'プロフィール未確認'}）</option>`;
  const html=`<div class="cast-search">
  <label>店名・地域で絞る<input type="search" data-shop-search placeholder="例　函館、A5"></label>
  <label>店舗で探す<select data-directory><option value="">すべての店舗（掲載枠 ${stores.length}件）</option>${stores.sort((a,b)=>b.count-a.count).map(option).join('')}</select></label>
  <label>名前・特徴で探す<input type="search" placeholder="例　ミント、日本語" data-profile></label>
  <button type="button" class="btn btn--line" data-show-all>全員を見る</button>
  <small>店舗マップと記事の店舗情報欄から掲載。同じお店が複数の記事に登場する場合があります。</small>
  <div class="directory-art" hidden></div><div data-directory-links hidden><a>掲載記事を読む ›</a>　<a>店舗マップで見る ›</a></div></div>`;
  return {html:html+`<div class="cast-src">${links}</div>`+spotlight,byPost,additional:entries.length};
}
