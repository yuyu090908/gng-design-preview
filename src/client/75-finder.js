// ---------- 条件で探す（TOP）：選んだ条件に合う記事の件数を、送信する前に表示する ----------
const finder = $('[data-finder]');
if (finder) {
  const out = $('[data-finder-count]');
  const val = (n) => (finder.elements[n]?.value || '').trim();
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKC');
  let timer = 0;
  const count = async () => {
    try {
      const idx = await loadIndex();
      const [cat, g, y] = [val('cat'), val('g'), val('y')];
      const words = norm(val('q')).split(/\s+/).filter(Boolean);
      const n = idx.filter((p) => (!cat || (p.k || []).map(String).includes(cat)) && (!g || p.g === g) && (!y || p.y === y) && words.every((w) => norm(`${p.t} ${p.e} ${p.c}`).includes(w))).length;
      out.innerHTML = n ? `<b>${n}</b>件見つかりました` : '該当する記事がありません。条件を減らしてください';
      out.classList.toggle('is-empty', !n);
    } catch { /* 件数が数えられなくても、検索はそのまま使える */ }
  };
  finder.addEventListener('change', count);
  finder.addEventListener('input', (e) => {
    if (e.target.name !== 'q') return;
    clearTimeout(timer);
    timer = setTimeout(count, 250);
  });
  // 選んでいない項目は URL に付けない
  finder.addEventListener('submit', () => {
    [...finder.elements].forEach((el) => { if (el.name && !el.value.trim()) el.disabled = true; });
  });
  addEventListener('pageshow', () => {
    [...finder.elements].forEach((el) => { el.disabled = false; });
    if (['cat', 'g', 'y', 'q'].some(val)) count();
  });
}

// ---------- セラピスト名鑑：並び替え ----------
const castSort = $('[data-cast-sort]');
if (castSort) {
  const list = $('[data-cast-list]');
  castSort.addEventListener('click', (e) => {
    const b = e.target.closest('[data-by]');
    if (!b) return;
    $$('[data-by]', castSort).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const k = b.dataset.by;
    [...list.children].sort((a, z) => a.dataset[k] - z.dataset[k] || a.dataset.new - z.dataset.new).forEach((li) => list.append(li));
  });
}
