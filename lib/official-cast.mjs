// 公開プロフィールの掲載時点の情報。写真は各店の公式ページで表示する。
// 同名店を混ぜないため記事と店舗キーを固定。在籍・人気順の推定は行わない。
export const checked='2026-12-30';
export const sources=[
  {keys:['post-9492-オーロラ','post-3692-aurorabangkok'],city:'バンコク',name:'Aurora BANGKOK',url:'https://aurora-bkk.com/bangkok/cast-list/',profiles:[
    ['サイ','SAI',25,'日本語・英語','店長が看板キャストとして紹介。細かいところまで気を配る接客を重視する方に。','https://aurora-bkk.com/bangkok/sai/'],
    ['ニコ','Nico',24,'英語','店長が特に評価するのは仕上げのマッサージ。最後までゆったり過ごしたい方に。','https://aurora-bkk.com/bangkok/nico/'],
    ['ナンシー','Nancy',22,'日本語・英語','店舗が紹介するのは、長身で華やかな雰囲気と二か国語での対応。会話を楽しみたい方に。','https://aurora-bkk.com/bangkok/nancy/']
  ]},
  {keys:['post-11567-utamaro22'],city:'バンコク',name:'UTAMARO22',url:'https://utamaro22.com/jj-2/',profiles:[
    ['JJ','',22,'165 cm','店舗は、初対面でも緊張をほぐしてくれる親しみやすさを、繰り返し指名される理由に挙げています。','https://utamaro22.com/jj-2/']
  ]},
  {keys:['post-4484-club虎の穴青山店'],city:'東京',name:'CLUB 虎の穴 青山店',url:'https://tora-ana.jp/detail.php?id=1542',profiles:[
    ['みづき乃愛','',23,'青山店の紹介より','公式紹介では、笑顔と表情の豊かさが印象的。明るく親しみやすい雰囲気が好みの方に。','https://tora-ana.jp/detail.php?id=1542']
  ]},
  ...[
    ['post-9492-666クラス','https://666class.net/?lang=ja','公式プロフィール一覧'],
    ['c26eb4c8e240e2','https://www.foryou-hochiminh.com/cast/','公式キャストページ'],
    ['post-819-clubloop','https://www.club-loop.net/top/girls/','公式キャストページ'],
    ['post-1598-ラポルトドュそれいゆ','https://www.soleil-tottori.com/f4/stuff/','公式スタッフ紹介'],
    ['6e914c6578588a52','https://kinomiclub.azurewebsites.net/Jp/','店舗公式サイト','https://www.instagram.com/kinomi_pianobar/'],
    ['ae03eaf228e21d0f','https://www.playbarwaikiki.com/','店舗公式サイト','https://www.instagram.com/playbar_waikiki/'],
    ['c6516251070d418d','https://room526.com/'],
    ['post-2931-cluborangeorange','https://orange-hawaii.com/concept/'],
    ['post-2893-cluborangeorange(クラブオレンジオレンジ','https://orange-hawaii.com/concept/'],
    ['post-3692-clubbell','https://club-bell-bkk.com/'],
    ['6356692816640e94','https://kawaii-group.com/'],
    ['post-3648-さくらあかすり&マッサージ','https://sakuraakasuri.wixsite.com/sakura'],
    ['post-1706-ipanema','https://www.ipanemaworldmusicbar.com/','店舗公式サイト','https://www.instagram.com/ipanemaworldmusic/']
  ].map(([key,url,label='店舗公式サイト',social])=>({keys:[key],url,label,social}))
];
