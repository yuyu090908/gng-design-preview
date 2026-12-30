function updateShopCover(holder,option){
  const {cover,coverLabel}=option?.dataset||{};
  holder.hidden=!cover;
  if(!cover){holder.replaceChildren();return;}
  if(holder.dataset.last===cover && holder.firstChild) return;
  holder.dataset.last=cover;
  const photo=document.createElement('span'),img=new Image(),caption=document.createElement('em');
  photo.className='shop-art';
  img.src=cover;
  img.alt='';
  caption.textContent=coverLabel;
  photo.append(img,caption);
  holder.replaceChildren(photo);
}
{
  const filter=document.querySelector('[data-pick]');
  if(filter){
    const cards=[...document.querySelectorAll('.pick-grid article')];
    function showPicks(){
      cards.forEach(c=>c.hidden=!!filter.value && c.dataset.country!==filter.value);
      filter.closest('.pick-filter').querySelector('span').textContent=cards.filter(c=>!c.hidden).length+'店舗';
    }
    filter.addEventListener('change',showPicks);
    showPicks();
  }
  const directory=document.querySelector('[data-directory]');
  if(directory){
    const search=document.querySelector('[data-profile]');
    const links=document.querySelector('[data-directory-links]');
    const profiles=[...document.querySelectorAll('[data-cast-list] > li')];
    const official=[...document.querySelectorAll('[data-official]')];
    const spot=document.querySelector('.cast-spot');
    const sources=[...document.querySelectorAll('[data-source-key]')];
    const facts=document.querySelector('[data-single-store]');
    const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'');
    const shopSearch=document.querySelector('[data-shop-search]');
    const shops=[...directory.options].slice(1);
    function findShop(){
      const query=normalize(shopSearch.value);
      const matches=shops.filter(o=>normalize(o.text).includes(query));
      directory.replaceChildren(directory.options[0],...matches);
      directory.options[0].text=query?'該当 '+matches.length+'件 ｜ 店舗を選択':'すべての店舗（掲載枠 '+matches.length+'件）';
      directory.value=query&&matches.length?matches[0].value:'';
      search.value='';
      updateDirectory();
    }
    shopSearch.addEventListener('input',findShop);
    function updateDirectory(){
      const key=directory.value, query=normalize(search.value);
      const url=new URL(location.href);
      if(key) url.searchParams.set('shop',key);
      else url.searchParams.delete('shop');
      history.replaceState(history.state,'',url);
      let total=0,visible=0;
      for(const p of profiles){
        const match=key?p.dataset.store===key:!normalize(shopSearch.value);
        if(match) total++;
        p.hidden=!match||!normalize(p.textContent).includes(query);
        if(!p.hidden) visible++;
      }
      updateShopCover(document.querySelector('.directory-art'),directory.selectedOptions[0]);
      const post=directory.selectedOptions[0].dataset.post;
      links.hidden=!post;
      links.children[1].hidden=!directory.selectedOptions[0].dataset.mapKey;
      if(post){
        links.children[0].href=post;
        links.children[1].href='/map/?shop='+encodeURIComponent(key);
      }
      let featured=0,found=0;
      for(const card of official){
        const match=key?card.dataset.official.split('|').includes(key):!normalize(shopSearch.value);
        if(match) featured++;
        card.hidden=!match||!normalize(card.textContent).includes(query);
        if(!card.hidden) found++;
      }
      if(spot) spot.hidden=!found;
      for(const source of sources) source.hidden=source.dataset.sourceKey!==key;
      if(facts) facts.hidden=!key||!total||!visible;
      const heading=document.querySelector('[data-cast-count]');
      heading.closest('section').hidden=!!found&&!visible;
      heading.textContent=visible?'紹介記事 '+visible+'名':
        total+featured?'名前・特徴に一致する人がいません':
        !key?'店舗を選択するか検索条件を変更してください':'この店舗の個別プロフィールは未確認です';
      document.querySelector('[data-cast-sort]').hidden=visible<2;
    }
    directory.value=new URLSearchParams(location.search).get('shop')||'';
    if(directory.selectedIndex<0) directory.selectedIndex=0;
    directory.addEventListener('change',()=>{ search.value=''; updateDirectory(); });
    search.addEventListener('input',updateDirectory);
    document.querySelector('[data-show-all]').addEventListener('click',()=>{shopSearch.value='';findShop();});
    updateDirectory();
  }
}
