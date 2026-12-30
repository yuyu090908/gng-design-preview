{
 const page=document.querySelector('[data-rewards]');
 if(page){
  const find=q=>page.querySelector(q);
  const shop=find('[data-shop]'), user=find('[data-user]'), form=find('form'), dialog=find('dialog');
  const rules=rewardRules(), keys=[...shop.options].map(x=>x.value);
  const key='gng:reviews:v1', params=new URLSearchParams(location.search);
  if(keys.includes(params.get('shop')))shop.value=params.get('shop');
  const label=id=>shop.options[keys.indexOf(id)]?.text || '掲載終了';
  const text=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date=at=>new Date(at).toLocaleDateString('ja-JP');
  const tabs=['feed','write','wallet'];
  let current, pending, busy=false;
  function tab(name){
   current=tabs.includes(name)?name:'feed';
   for(const el of page.querySelectorAll('[data-tab]'))el.setAttribute('aria-pressed',String(el.dataset.tab===current));
   for(const el of page.querySelectorAll('[data-pane]'))el.hidden=el.dataset.pane!==current;
   const url=new URL(location.href);
   url.searchParams.set('shop',shop.value);
   url.hash=current;
   history.replaceState(history.state,'',url);
   find('[role=status]').textContent='';
  }
  function render(v){
   updateShopCover(find('.rw-photo'),shop.selectedOptions[0]);
   find('[data-shop-link]').href='/map/?shop='+shop.value;
   find('[data-balance]').textContent=v.balance;
   find('progress').value=Math.min(v.balance,100);
   find('[data-next]').textContent=v.balance>=100?'テスト券に交換できます':'5% テスト券まであと '+(100-v.balance)+' pt';
   find('[data-feed]').innerHTML=v.reviews.map(r=>`<article>
   <small>${r.mine?'あなたの投稿':'匿名の来店者'} ・ ${date(r.at)} ・ ポイント対象</small>
   <div class="rw-score" aria-label="5点中${r.rating}点">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</div>
   <p>${text(r.body)}</p>${r.notes.map((n,i)=>n?`<p><b>${['料金','接客・雰囲気','アクセス'][i]}</b>　${text(n)}</p>`:'').join('')}
   <button class="btn btn--line" data-like="${text(r.id)}" ${r.mine||r.liked?'disabled':''}>${r.liked?'♥ いいね済み':'♡ いいね'}　${r.likes}</button>
   ${r.mine?`<b>　＋${r.points} pt</b>`:''}</article>`).join('')||'<p class="rw-empty">この店舗への投稿はまだありません。</p>';
   find('[data-offers]').innerHTML=rules.offers.map(o=>`<button data-exchange="${o.cost}" ${v.balance<o.cost||v.coupons.some(c=>c.shop===shop.value&&c.status==='open')?'disabled':''}><strong>${o.percent}% OFF</strong><br>${o.cost} pt で交換</button>`).join('');
   find('[data-coupons]').innerHTML=v.coupons.map(c=>`<article><small>テスト券 ・ ${date(c.at)}</small>
    <h3>${text(label(c.shop))}</h3><strong>${c.percent}% OFF</strong>
    ${c.status==='open'?`<div><button class="btn btn--primary" data-use="${text(c.code)}" data-store="${text(c.shop)}">利用を試す</button> <button class="btn btn--line" data-cancel="${text(c.code)}" data-store="${text(c.shop)}">交換を取り消す</button></div>`:c.status==='used'?'　利用済み':'　取消済み'}</article>`).join('')||'<p class="rw-empty">まだ割引券はありません。</p>';
   find('[data-ledger]').innerHTML=v.ledger.map(l=>`<div><span>${text(l.title)}<small>${date(l.at)} ・ ${text(label(l.shop))}</small></span><b>${l.amount>0?'+':''}${l.amount} pt</b></div>`).join('')||'<p class="rw-empty">ポイントの履歴はありません。</p>';
  }
  async function update(data={type:'read'}){
   if(busy)return;
   busy=true;
   const action={shop:shop.value,...data}, status=find('[role=status]');
   status.textContent='';
   page.inert=true;
   try{
    let result;
    if(user){
     const save=()=>{
      const db=JSON.parse(localStorage.getItem(key)||'{"reviews":[],"coupons":[]}');
      result=rules.apply(db,user.value,action,keys,Date.now(),()=>crypto.randomUUID());
      if(action.type!=='read')localStorage.setItem(key,JSON.stringify(db));
     };
     if(navigator.locks)await navigator.locks.request(key,save);else save();
    }else{
     const res=await fetch('/api/rewards',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action)});
     result=await res.json();
     if(!res.ok)throw Error(result.error);
    }
    if(action.type==='post'){form.reset();tab('feed');status.textContent='投稿しました。＋'+result.reviews[0].points+' pt';}
    if(action.type==='like')status.textContent='いいねしました。';
    if(action.type==='exchange')status.textContent='テスト割引券を発行しました。';
    if(action.type==='cancel')status.textContent='ポイントを戻しました。';
    if(action.type==='use')status.textContent='利用済みにしました。実際の割引は発生しません。';
    render(result);
   }catch(e){status.textContent=e.message||'処理できませんでした。';}
   finally{busy=false;page.inert=false;}
  }
  function confirmAction(msg,action){
   pending=action;
   dialog.querySelector('p').textContent=msg;
   dialog.showModal();
  }
  find('[data-back]').onclick=()=>dialog.close();
  find('[data-ok]').onclick=()=>{dialog.close();update(pending)};
  page.addEventListener('click',e=>{
   const d=e.target.closest('button')?.dataset;
   if(!d||busy)return;
   if(d.tab)tab(d.tab);
   if(d.like)update({type:'like',id:d.like});
   if(d.exchange)confirmAction(label(shop.value)+' のテスト割引券に '+d.exchange+' pt を使いますか？',{type:'exchange',cost:Number(d.exchange)});
   if(d.use||d.cancel)confirmAction(label(d.store)+(d.use?' の割引券を利用済みにします。取り消せません。':' の割引券を取り消してポイントを戻しますか？'),{type:d.use?'use':'cancel',shop:d.store,code:d.use||d.cancel});
  });
  form.onsubmit=e=>{
   e.preventDefault();
   const f=new FormData(form);
   update({type:'post',body:f.get('body'),rating:Number(f.get('rating')),visited:f.has('visit'),notes:[0,1,2].map(i=>f.get('note'+i).trim())});
  };
  shop.onchange=()=>{form.reset();tab(current);update()};
  if(user)user.onchange=()=>{form.reset();tab('feed');update()};
  window.addEventListener('storage',e=>{if(user&&e.key===key)update()});
  tab(location.hash.slice(1));
  if(document.documentElement.classList.contains('age-pending'))document.querySelector('[data-age-ok]').addEventListener('click',()=>update(),{once:true});
  else update();
 }
}
