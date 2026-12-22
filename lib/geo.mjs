// 国・エリアの位置情報。衛星マップのピンと「宇宙から見た夜」で使う。
// 座標は各国で最も明るい都市圏の中心。view は切り出した衛星画像の中心で、範囲は経度 8 度 × 緯度 4.5 度。
export const GEO = {
  japan: { city: '東京', lon: 139.75, lat: 35.68, tz: 'Asia/Tokyo', view: [137.6, 35.2], note: '東京、名古屋、大阪の光が、海岸に沿って帯のようにつながります。間に残る暗い部分は、中部の山地です。' },
  thailand: { city: 'バンコク', lon: 100.5, lat: 13.75, tz: 'Asia/Bangkok', view: [100.6, 13.6], note: 'タイ湾の奥にあるバンコクから、光が放射状に伸びています。湾の東側に続く光は、パタヤ方面の海沿いです。' },
  korea: { city: 'ソウル', lon: 126.98, lat: 37.57, tz: 'Asia/Seoul', view: [127.3, 36.6], note: '左上の大きな光がソウル首都圏です。南東の海沿いには、釜山の光が見えます。' },
  taiwan: { city: '台北', lon: 121.55, lat: 25.04, tz: 'Asia/Taipei', view: [120.6, 23.9], note: '光は台北から高雄まで、西側の平野に集まっています。島の中央から東側が暗いのは、山地が続くためです。' },
  vietnam: { city: 'ホーチミン', lon: 106.7, lat: 10.78, tz: 'Asia/Ho_Chi_Minh', view: [106.6, 11.2], note: 'ホーチミンのまわりに光が集まり、南西のメコンデルタへ細かく広がっていきます。' },
  philippines: { city: 'マニラ', lon: 121, lat: 14.6, tz: 'Asia/Manila', view: [121.2, 14.8], note: 'マニラ湾の東側にあるマニラ首都圏が、ひときわ明るく見えます。' },
  cambodia: { city: 'プノンペン', lon: 104.92, lat: 11.56, tz: 'Asia/Phnom_Penh', view: [104.6, 12.2], note: '暗い平野のなかに、プノンペンの光がまとまって見えます。右下の強い光は、ベトナムのホーチミンです。' },
  indonesia: { city: 'ジャカルタ', lon: 106.83, lat: -6.2, tz: 'Asia/Jakarta', view: [107.9, -6.8], note: 'ジャワ島の北岸にあるジャカルタの光です。内陸の南東には、バンドンの光があります。' },
  singapore: { city: 'シンガポール', lon: 103.83, lat: 1.32, tz: 'Asia/Singapore', view: [103.7, 2.3], note: '島全体がひとつの光に見えます。海峡をはさんだ北側は、マレーシアのジョホールバルです。' },
  malaysia: { city: 'クアラルンプール', lon: 101.69, lat: 3.14, tz: 'Asia/Kuala_Lumpur', view: [101.8, 3.6], note: 'クアラルンプールから西の海岸へ、光が続いています。東側の暗い部分には、山地と森が広がります。' },
  germany: { city: 'ベルリン', lon: 13.4, lat: 52.52, tz: 'Europe/Berlin', view: [12.2, 51.6], note: '右上の光がベルリンです。ひとつの大都市に集まらず、中くらいの街の光が点々と続きます。' },
  myanmar: { city: 'ヤンゴン', lon: 96.16, lat: 16.84, tz: 'Asia/Yangon', view: [96.2, 17.6], note: '低地の暗がりのなかに、ヤンゴンの光が見えます。右側の強い光は、タイ北部のチェンマイ方面です。' },
  mongolia: { city: 'ウランバートル', lon: 106.91, lat: 47.92, tz: 'Asia/Ulaanbaatar', view: [106.5, 47.6], note: '広い暗がりのなかに、ウランバートルの光だけが浮かんで見えます。' },
  laos: { city: 'ビエンチャン', lon: 102.63, lat: 17.97, tz: 'Asia/Vientiane', view: [102.6, 18.3], note: 'メコン川沿いのビエンチャンの光です。川の南側はタイで、街の光が細かく散らばっています。' },
  uzbekistan: { city: 'タシケント', lon: 69.24, lat: 41.3, tz: 'Asia/Tashkent', view: [67.6, 40.4], note: '右上の明るい光がタシケントです。南西には、サマルカンドなどのオアシス都市が並びます。' },
};
// アジア全図：経度 0〜150 度、緯度 58〜-12 度（1 度 = 16px）
const WORLD = { lon0: 0, lon1: 150, lat0: 58, lat1: -12 };
const pct = (n) => Number(n.toFixed(2));
export const worldXY = (g) => [pct(((g.lon - WORLD.lon0) / (WORLD.lon1 - WORLD.lon0)) * 100), pct(((WORLD.lat0 - g.lat) / (WORLD.lat0 - WORLD.lat1)) * 100)];
export const viewXY = (g) => [pct(((g.lon - g.view[0] + 4) / 8) * 100), pct(((g.view[1] + 2.25 - g.lat) / 4.5) * 100)];

// 日本との時差（分）。夏時間のある国は時期で変わるので、画面側でも計算し直す
export function offsetFromJapan(tz, at = new Date()) {
  const wall = (z) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(at).map((x) => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
  return Math.round((wall(tz) - wall('Asia/Tokyo')) / 60000);
}
export function offsetLabel(min) {
  if (!min) return '日本と同じ時刻';
  const h = Math.floor(Math.abs(min) / 60), m = Math.abs(min) % 60;
  return `日本より${h ? `${h}時間` : ''}${m ? `${m}分` : ''}${min < 0 ? '遅い' : '早い'}`;
}
// style 属性を使わずに位置を決めるため、国ごとの規則を CSS に書き出す
export const geoCss = () => Object.entries(GEO).map(([k, g]) => { const [x, y] = worldXY(g), [a, b] = viewXY(g); return `.omap__p--${k}{left:${x}%;top:${y}%}.sat__pin--${k}{left:${a}%;top:${b}%}`; }).join('\n');
