{
  const panel = document.querySelector('.sm');
  if (panel) {
    const input = panel.querySelector('input');
    const [city, kind] = panel.querySelectorAll('select');
    const list = panel.querySelector('.sm-list');
    const buttons = [...list.querySelectorAll('[data-place]')];
    const view = panel.querySelector('.sm-view');
    const frame = view.querySelector('.sm-frame');
    const [maps, article] = view.querySelectorAll('a');
    const norm = text => text.normalize('NFKC').toLowerCase().replace(/\s/g, '');
    let selected;
    function selectShop(next) {
      if (selected === next) return;
      selected?.removeAttribute('aria-pressed');
      selected = next;
      view.hidden = !next;
      frame.replaceChildren();
      const url = new URL(location.href);
      if (next) url.searchParams.set('shop', next.dataset.place);
      else url.searchParams.delete('shop');
      history.replaceState(history.state, '', url);
      if (!next) return;
      next.setAttribute('aria-pressed', 'true');
      const name = next.querySelector('strong').textContent;
      view.querySelector('h2').textContent = name;
      view.querySelector('small').textContent = next.querySelector('small').textContent;
      maps.href = 'https://www.google.com/maps?cid=' + BigInt('0x' + next.dataset.place).toString();
      view.querySelector('[data-review-link]').href = '/rewards/?shop=' + next.dataset.place;
      article.href = next.dataset.sourcePost;
      const embed = document.createElement('iframe');
      embed.title = name + 'の地図';
      embed.referrerPolicy = 'strict-origin-when-cross-origin';
      embed.src = next.dataset.map;
      frame.append(embed);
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
