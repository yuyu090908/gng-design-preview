import {shopArt} from './shop-art.mjs';
import {AppShell, Breadcrumbs, breadcrumbLd, esc, media} from './components.mjs';
export function rewardPage(site,assets) {
  const shared=process.env.VERCEL_ENV!=='production'&&process.env.GNG_REDIS_REST_URL&&process.env.GNG_REDIS_REST_TOKEN;
  const crumbs=[{name:'ホーム',path:'/'},{name:'口コミ・ポイント'}];
  const body=`${Breadcrumbs(crumbs)}
<section class="rw" data-rewards="${shared?'shared':'local'}">
  <header class="rw-hero"><img src="${media('noir/seal-journal-640.webp')||media('velvet/12-640.webp')}" alt=""><div>
    <small>GLOBAL NIGHT GUIDE　 /　REWARDS</small>
    <h1>口コミ・ポイント</h1>
    <p>ポイント体験版です。実店舗での割引や支払いには使えません。</p></div>
    <div class="rw-wallet"><span>保有ポイント</span><div><strong data-balance>—</strong> GNG pt</div>
    <progress value="0" max="100" aria-label="割引までの進捗"></progress><small data-next></small></div>
  </header>
  <div class="rw-note">${shared?'共有テスト版。口コミは他のテスト利用者にも表示されます。端末のCookieを削除すると残高にアクセスできません。':'端末内の体験版。投稿と残高はこのブラウザだけに保存されます。'} 実店舗では利用できません。
  ${shared?'':'<label>テスト利用者 <select data-user><option value="a">ユーザー A</option><option value="b">ユーザー B</option><option value="c">ユーザー C</option></select></label>'}</div>
  <div class="rw-bar"><div class="rw-photo"></div><label>対象店舗<select data-shop>${site.mapShops.map(s=>`<option data-cover="${shopArt(s).url||''}" data-cover-label="${shopArt(s).label}" value="${s.key}">${esc(s.city)} ｜ ${esc(s.name)}</option>`).join('')}</select></label>
  <a class="btn btn--line" data-shop-link href="/map/">地図を見る</a></div>
  <div class="rw-tabs"><button data-tab="feed">口コミ</button><button data-tab="write">投稿する</button><button data-tab="wallet">割引・履歴</button></div>
  <p role="status" class="rw-status"></p>
  <section data-pane="feed"><h2>みんなの口コミ</h2><div data-feed></div></section>
  <section data-pane="write" hidden><h2>来店レビュー</h2>
    <p>投稿で20pt。役立つ補足は各10pt、いいねは1人につき5pt（10人まで）。星の数で獲得ポイントは変わりません。</p>
    <form data-write><fieldset><legend>満足度</legend>
    ${[1,2,3,4,5].map(n=>`<label><input type="radio" name="rating" required value="${n}"><span>${n} ★</span></label>`).join('')}</fieldset>
    <label>来店の感想（必須・30〜600文字）<textarea name="body" required minlength="30" maxlength="600" rows="4" placeholder="実際の雰囲気や印象に残った点、気になった点など"></textarea></label>
    <p>詳しい補足（任意・各12〜140文字）</p>
    ${['料金・追加費用','接客・お店の雰囲気','アクセス・待ち時間'].map((name,i)=>`<label>${name}<input name="note${i}" minlength="12" maxlength="140" placeholder="具体的に書くと ＋10pt"></label>`).join('')}
    <p>個人名・連絡先・個人が特定できる内容は記入しないでください。投稿は同じ店で30日に1回、24時間に3店舗までです。</p>
    <label class="rw-check"><input type="checkbox" name="visit" required>実際に来店し、自分の体験を書きました</label>
    <button class="btn btn--primary" type="submit">口コミを投稿する（体験版）</button></form></section>
  <section data-pane="wallet" hidden><h2>テスト券に交換</h2><p>上で選択した店舗専用のテスト券です。未使用の間は取り消してポイントを戻せます。</p>
  <div data-offers></div><h2>マイ割引券</h2><div data-coupons></div><h2>ポイント履歴</h2><div data-ledger></div></section>
  <dialog><h2>確認</h2><p></p><div><button class="btn btn--line" data-back>戻る</button><button class="btn btn--primary" data-ok>確定する</button></div></dialog>
</section>`;
  return AppShell(site,assets,{path:'/rewards/',title:'口コミ・ポイント',description:'店舗の来店レビューとGNGポイントの体験版',body,jsonld:[breadcrumbLd(crumbs)]});
}
