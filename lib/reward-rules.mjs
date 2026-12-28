// 同じ判定をブラウザ内の体験版と共有テスト用 API で使用する。
export function rewardRules() {
  const offers = [{cost:100,percent:5},{cost:200,percent:10}];
  const check = (ok,msg) => { if (!ok) throw new Error(msg); };
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
  function detail(value,min,max) {
    const s = typeof value === 'string' ? value.trim() : '';
    check(s.length <= max && normalize(s).length >= min && new Set(normalize(s)).size >= 6,
      '同じ文字の繰り返しを避け、具体的な内容を入力してください。');
    check(!/https?:|www\.|@|(?:\d[ -]?){9}/i.test(s.normalize('NFKC')), '連絡先やURLは記入できません。');
    return s;
  }
  const points = r => 20 + r.notes.filter(Boolean).length * 10 + Math.min(10,r.likes.length)*5;
  function read(db,user,shop) {
    const reviews = [], ledger = [], coupons = [];
    for (const r of db.reviews) {
      const mine = r.author === user;
      if(mine) {
        ledger.push({shop:r.shop,at:r.at,amount:points(r)-Math.min(10,r.likes.length)*5,title:'来店レビュー'});
        for (const l of r.likes.slice(0,10)) ledger.push({shop:r.shop,at:l.at,amount:5,title:'いいね'});
      }
      if(r.shop===shop) reviews.push({id:r.id,body:r.body,notes:r.notes,rating:r.rating,at:r.at,mine,
        liked:r.likes.some(l=>l.user===user),likes:r.likes.length,points:points(r)});
    }
    for(const c of db.coupons) if(c.owner===user) {
      coupons.push({code:c.code,shop:c.shop,percent:c.percent,status:c.status,at:c.at});
      ledger.push({shop:c.shop,at:c.at,amount:-c.cost,title:c.percent+'% 割引に交換'});
      if(c.status==='cancelled') ledger.push({shop:c.shop,at:c.closed,amount:c.cost,title:'交換を取り消し'});
    }
    return {balance:ledger.reduce((n,x)=>n+x.amount,0),ledger:ledger.sort((a,b)=>b.at-a.at),coupons,reviews};
  }
  function apply(db,user,action,shops,now,uuid) {
    const {type,shop}=action;
    check(shops.includes(shop),'店舗を選択してください。');
    if(type==='post') {
      check(action.visited===true,'来店済みの確認が必要です。');
      check([1,2,3,4,5].includes(action.rating),'星の数を選択してください。');
      const body=detail(action.body,30,600);
      check(Array.isArray(action.notes)&&action.notes.length===3,'入力内容を確認してください。');
      const notes=action.notes.map(s=>s ? detail(s,12,140) : '');
      const sections=[body,...notes.filter(Boolean)].map(normalize);
      check(!sections.some((s,i)=>sections.some((t,j)=>i!==j && t.includes(s))), '補足には本文と異なる情報を記入してください。');
      const own=db.reviews.filter(r=>r.author===user);
      check(!own.some(r=>r.shop===shop&&now-r.at<30*86400000),'同じ店舗への投稿は30日に1回までです。');
      check(own.filter(r=>now-r.at<86400000).length<3,'投稿は24時間に3店舗までです。');
      check(!db.reviews.some(r=>normalize(r.body)===normalize(body)),'同じ内容の口コミは投稿できません。');
      db.reviews.unshift({id:uuid(),author:user,shop,body,notes,rating:action.rating,likes:[],at:now});
    } else if(type==='like') {
      const r=db.reviews.find(r=>r.shop===shop&&r.id===action.id);
      check(r&&r.author!==user,'自分の口コミにはいいねできません。');
      check(!r.likes.some(l=>l.user===user),'すでにいいね済みです。');
      r.likes.push({user,at:now});
    } else if(type==='exchange') {
      const offer=offers.find(o=>o.cost===action.cost);
      check(offer && read(db,user,shop).balance>=offer.cost,'ポイントが不足しています。');
      check(!db.coupons.some(c=>c.owner===user && c.shop===shop && c.status==='open'),'この店舗の未使用券があります。');
      db.coupons.unshift({...offer,owner:user,shop,code:uuid(),at:now,status:'open'});
    } else if(type==='cancel'||type==='use') {
      const c=db.coupons.find(c=>c.shop===shop&&c.code===action.code&&c.owner===user);
      check(c&&c.status==='open','この割引券は利用できません。');
      c.status=type==='use'?'used':'cancelled';
      c.closed=now;
    } else check(type==='read','未対応の操作です。');
    return read(db,user,shop);
  }
  return {offers,read,apply};
}
