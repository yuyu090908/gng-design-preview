{
  const make = (tag, cls, label='') => {
    const el=document.createElement(tag);
    el.className=cls;
    el.textContent=label;
    if(tag==='button') el.type='button';
    return el;
  };
  const shops = v => Array.isArray(v.quickShops) ? v.quickShops.filter(s=>/^[0-9a-f]{1,16}$/.test(s?.id)) : [];
  const pages = v => Array.isArray(v.quickPages) ? v.quickPages : [];
  const syncs=[];
  function attach(anchor, current) {
    if (!anchor) return;
    const box=make('div','orbit-actions');
    anchor.after(box);
    for(const [key,label] of [['fav','★ お気に入り'],['rec','♥ おすすめ']]) {
      const b=make('button','',label);
      b.title='この端末だけに保存・長押しで確認';
      box.append(b);
      b.onclick=()=>{
        const {id,name}=current();
        if(!id || !name) return;
        store.update(v=>{
          const rest=shops(v), item=rest.find(s=>s.id===id)||{id,name};
          item[key]=!item[key];
          v.quickShops=rest.filter(s=>s.id!==id);
          if(item.fav||item.rec) v.quickShops.unshift(item);
        });
        toast(b.getAttribute('aria-pressed')==='true'?'この端末に保存しました。画面を2秒長押しで開けます':'登録を解除しました');
      };
      syncs.push(v=>b.setAttribute('aria-pressed',String(!!shops(v).find(s=>s.id===current().id)?.[key])));
    }
  }
  for(const a of document.querySelectorAll('.pick-info a[href^="/map/?shop="]')){
    const id=new URL(a.href).searchParams.get('shop'),name=a.closest('.pick-info').querySelector('h2').textContent;
    attach(a.parentElement,()=>({id,name}));
  }
  const heading=document.querySelector('.sm-view h2'),select=document.querySelector('.rw-bar [data-shop]');
  const sync=()=>{const v=store.read();syncs.forEach(fn=>fn(v))};
  if(heading){
    attach(document.querySelector('.sm-actions'),()=>({id:document.querySelector('[data-place][aria-pressed=true]')?.dataset.place,name:heading.textContent}));
    new MutationObserver(sync).observe(heading,{childList:true});
  }
  if(select){
    attach(select.closest('.rw-bar'),()=>({id:select.value,name:select.selectedOptions[0]?.text.split('｜').pop().trim()}));
    select.addEventListener('change',sync);
  }
  if(syncs.length){sync();document.addEventListener('gng:store',sync)}
  const dialog=make('dialog','orbit-menu'),launcher=make('button','orbit-open'),hub=make('button','orbit-hub','×');
  dialog.setAttribute('aria-label','マイショートカット');
  launcher.title='マイショートカット（画面を2秒長押し）';
  launcher.setAttribute('aria-label',launcher.title);
  hub.setAttribute('aria-label','閉じる');
  const ring=make('div','orbit-ring'),bar=make('div','orbit-bar'),save=make('button',''),next=make('button','');
  const hint=make('div','orbit-hint','マイショートカット　·　画面を2秒長押し');
  bar.append(save,next);
  dialog.append(hint,ring,hub,bar);
  document.body.append(dialog);
  (document.querySelector(".gh__act")||document.body).prepend(launcher);
  let x,y,index=0;
  const here=()=>location.pathname+location.search;
  function render(){
    const v=store.read(), all=[], seen=new Set();
    const links=shops(v).map(s=>[s.fav&&s.rec?'★ お気に入り・おすすめ':s.fav?'★ お気に入り':'♥ おすすめ',s.name,'/map/?shop='+s.id]);
    const groups=[links.filter(l=>l[0].startsWith('★')),links.filter(l=>l[0].startsWith('♥')),pages(v).map(p=>['◆ ページ',p?.t,p?.u]),v.saved.map(p=>['▣ 保存記事',p?.t,p?.u])];
    for(let i=0;i<Math.max(...groups.map(a=>a.length));i++) for(const a of groups){
      const u=a[i]?.[2];
      if((u==='/'||safePath(u))&&!u.includes('\\')&&!seen.has(u)){seen.add(u);all.push(a[i])}
    }
    const w=innerWidth,h=innerHeight,compact=w<650 || h<580, n=compact?4:6;
    for(const link of [['ショップ','店舗マップ','/map/'],['特集','注目店舗','/pickup/'],['ライブラリ','保存した記事','/my-dashboard/#saved'],['マイページ','口コミ','/rewards/']]){
      if(all.length>=4) break;
      if(!seen.has(link[2]))all.push(link);
    }
    const count=Math.ceil(all.length/n);
    index%=count;
    next.hidden=count<2;
    next.textContent='次へ  '+(index+1)+' / '+count+' ›';
    save.textContent=pages(v).some(p=>p?.u===here())?'− ページを解除':'＋ このページを保存';
    const rx=compact?Math.min(w*.31,134):192,ry=compact?120:158;
    const mx=rx+(compact?Math.min(70,w*.175):90)+6,my=ry+Math.max(116,h*.07+68);
    const clamp=(p,m,d)=>d<2*m?d/2:Math.max(m,Math.min(d-m,p));
    dialog.style.setProperty('--ox',clamp(x,mx,w)+'px');
    dialog.style.setProperty('--oy',clamp(y,my,h)+'px');
    ring.replaceChildren();
    const slice=all.slice(index*n,index*n+n);
    slice.forEach(([kind,title,u],i)=>{
      const a=make('a','orbit-card'), angle=2*Math.PI*i/slice.length;
      a.href=u;
      a.append(make('small','',kind),make('span','',title));
      a.style.setProperty('--dx',Math.round(Math.sin(angle)*rx)+'px');
      a.style.setProperty('--dy',Math.round(-Math.cos(angle)*ry)+'px');
      a.style.animationDelay=i*65+'ms';
      a.onclick=()=>dialog.close();
      ring.append(a);
    });
  }
  function open(x0,y0){
    if(dialog.open||document.documentElement.classList.contains('age-pending')||document.querySelector('dialog[open]'))return;
    x=x0;y=y0;index=0;render();dialog.showModal();hub.focus({preventScroll:true});
  }
  launcher.onclick=()=>open(innerWidth/2,innerHeight/2);
  hub.onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  next.onclick=()=>{index++;render()};
  save.onclick=()=>{
    const u=here(),t=u==="/"?"ホーム":document.title.split(/[｜|]/)[0].trim()||'ホーム';
    store.update(v=>{
      const list=pages(v);
      v.quickPages=list.some(p=>p?.u===u)?list.filter(p=>p?.u!==u):[{u,t},...list];
    });
    index=0;render();
  };
  window.addEventListener('resize',()=>{cancel();if(dialog.open)render()});
  const gauge=make('div','orbit-gauge','2s');
  let press,block=0;
  function cancel(){
    if(!press)return;
    clearTimeout(press.timer);
    gauge.remove();press=null;
  }
  document.addEventListener('pointerdown',e=>{
    cancel();block=0;
    if(!e.isPrimary||e.button!==0||document.documentElement.classList.contains('age-pending')||
      e.target.closest('a,button,select,input,label,textarea,summary,[contenteditable],video:not(.toast-film),[role=button],[role=dialog],dialog,.sm-frame,.leaflet-container')||!getSelection()?.isCollapsed)return;
    const px=e.clientX,py=e.clientY;
    gauge.style.left=Math.min(innerWidth-30,Math.max(30,px))+'px';
    gauge.style.top=(py<88?py+65:py-65)+'px';
    document.body.append(gauge);
    press={px,py,timer:setTimeout(()=>{
      cancel();block=performance.now()+900;open(px,py);
    },2000)};
  },true);
  document.addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press.px,e.clientY-press.py)>11)cancel()},true);
  for(const evt of ['pointerup','pointercancel','scroll','visibilitychange','dragstart'])document.addEventListener(evt,cancel,true);
  window.addEventListener('blur',cancel);
  document.addEventListener('contextmenu',e=>{if(press||block>performance.now())e.preventDefault()},true);
  document.addEventListener('click',e=>{if(e.detail&&block>performance.now()){e.stopImmediatePropagation();e.preventDefault()}},true);
}
