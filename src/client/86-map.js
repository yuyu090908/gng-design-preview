{
  const panel = document.querySelector('.sm');
  if (panel) {
    const input = panel.querySelector('input');
    const [city, kind] = panel.querySelectorAll('select');
    const list = panel.querySelector('.sm-list');
    const buttons = [...list.querySelectorAll('[data-place]')];
    const view = panel.querySelector('.sm-view');
    const frame = view.querySelector('.sm-frame');
    const [maps, article] = view.querySelectorAll('.sm-actions a');
    const norm = text => text.normalize('NFKC').toLowerCase().replace(/\s/g, '');
    let selected;
    const L=window.L;
    const notice=view.querySelector('[data-map-error]');
    const coords=b=>b.dataset.coords.split(',').map(Number);
    let map,layer,points;
    function draw(all=false){
      const current=selected;
      if(!current) return;
      if(!L){ notice.hidden=false; return; }
      if(!map){
        map=L.map(frame,{scrollWheelZoom:false,zoomAnimation:false,markerZoomAnimation:false});
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
          maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }).on('tileerror',()=>notice.hidden=false).on('tileload',()=>notice.hidden=true).addTo(map);
        layer=L.layerGroup().addTo(map);
        if(window.ResizeObserver) new ResizeObserver(()=>map.invalidateSize()).observe(frame);
      }
      map.invalidateSize();
      layer.clearLayers();
      points=[];
      let active;
      for(const b of buttons){
        if(b.hidden||b.dataset.city!==current.dataset.city) continue;
        const point=coords(b);
        if(point.length!==2||!point.every(Number.isFinite)) continue;
        points.push(point);
        const label=document.createElement('span');
        label.textContent=b.querySelector('strong').textContent;
        const chosen=b===current;
        const marker=b.dataset.verified==='1'
          ? L.marker(point,{title:label.textContent,zIndexOffset:chosen?1000:0,
             icon:L.divIcon({className:'shop-pin'+(chosen?' chosen':''),iconSize:[32,32],iconAnchor:[16,32],html:b.dataset.num})})
          : L.circle(point,{radius:350,color:'#903463',dashArray:'6 5',fillOpacity:.08});
        marker.addTo(layer).bindTooltip(label,{direction:'top',offset:[0,b.dataset.verified==='1'?-33:0],permanent:chosen&&!all});
        marker.on('click',()=>{selectShop(b);list.scrollTop=b.offsetTop;});
        if(chosen) active=marker;
      }
      if(!points.length) return;
      if(all||!active) map.fitBounds(points,{padding:[45,48],maxZoom:16,animate:false});
      else map.setView(coords(current),current.dataset.verified==='1'?17:15,{animate:false});
    }
    view.querySelector('[data-focus]').onclick=()=>draw();
    view.querySelector('[data-around]').onclick=()=>draw(true);

    function selectShop(next) {

      selected?.removeAttribute('aria-pressed');
      selected = next;
      view.hidden = !next;

      const url = new URL(location.href);
      if (next) url.searchParams.set('shop', next.dataset.place);
      else url.searchParams.delete('shop');
      history.replaceState(history.state, '', url);
      if (!next) return;
      next.setAttribute('aria-pressed', 'true');
      const name = next.querySelector('strong').textContent;
      const art=next.querySelector('.shop-art')?.cloneNode(true);
      if(art) art.querySelector('img').loading='eager';
      view.querySelector('[data-selected-photo]').replaceChildren(...(art?[art]:[]));
      view.querySelector('h2').textContent = name;
      view.querySelector('small').textContent = next.querySelector('small').textContent;
      const verified=next.dataset.verified==='1';
      view.querySelector('small').textContent+=verified?' ｜ '+coords(next).map(n=>n.toFixed(5)).join(', '):' ｜ 記事地図の周辺・位置未確認';
      maps.href = verified ? 'https://www.google.com/maps?cid=' + BigInt('0x' + next.dataset.place).toString() :
        'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(name+' '+next.dataset.city);
      const cast=view.querySelector('[data-cast-link]');
      if(cast) cast.href='/cast/?shop='+next.dataset.place;
      view.querySelector('[data-review-link]').href = '/rewards/?shop=' + next.dataset.place;
      article.href = next.dataset.sourcePost;
      draw();
    }
    function update(preferred) {
      const query = norm(input.value);
      const matches = buttons.filter(b => {
        b.hidden = !!((city.value && b.dataset.city !== city.value) ||
          (kind.value && b.dataset.kind !== kind.value) || !norm(b.textContent).includes(query));
        return !b.hidden;
      });
      panel.querySelector('[role=status]').textContent = matches.length ? matches.length + ' 店舗' : '該当なし。検索条件を変更してください。';
      selectShop(matches.includes(preferred) ? preferred : matches[0]);
      list.scrollTop = selected ? selected.offsetTop : 0;
    }
    buttons.forEach(b => b.addEventListener('click', () => { selectShop(b); if (matchMedia('(max-width: 767px)').matches) view.scrollIntoView({block:'center'}); }));
    input.addEventListener('input', () => update(selected));
    for (const el of [city, kind]) el.addEventListener('change', () => update(selected));
    panel.querySelector('[data-clear]').addEventListener('click', () => {
      input.value = city.value = kind.value = '';
      update();
    });
    const start = () => update(buttons.find(b => b.dataset.place === new URLSearchParams(location.search).get('shop')));
    if (document.documentElement.classList.contains('age-pending')) {
      document.querySelector('[data-age-ok]').addEventListener('click', start, {once:true});
    } else start();
  }
}
