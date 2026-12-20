import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { reviewedCovers } from '../lib/reviewed-covers.mjs';
import { prepareSeries } from '../lib/series.mjs';

const uploads = 'https://globalnightguide.com/wp-content/uploads/';

test('確認した画像だけに表示用のラベルと素材を付ける', () => {
  const paths = new Set();
  for (const [path, title, file, label, key] of reviewedCovers) {
    assert.ok(!paths.has(path), path);
    paths.add(path);
    assert.ok(existsSync(new URL('../src/media/' + key, import.meta.url)), key);
    const thumb = encodeURI(uploads + file);
    const hero = thumb.replace(/-\d+x\d+\./, '-940x539.');
    const post = { path, title, thumb, hero, content: '<p>本文</p>' };
    const copy = { ...post };
    prepareSeries([copy], { [key]: '/cover.webp' });
    assert.deepEqual(copy, { ...post, series: { label, src: '/cover.webp' } });
    for (const change of [{path:'/0/'}, {title:title+'別記事'}, {thumb:uploads+'other.png'}, {hero:uploads+'new.jpg'}, {thumb:uploads+'%'}]) {
      const other = { ...post, ...change };
      prepareSeries([other], { [key]: '/cover.webp' });
      assert.deepEqual(other, { ...post, ...change });
    }
    prepareSeries([post], {});
    assert.equal(post.series, undefined);
  }
});

test('個別写真のある Candy36 は置き換えない', () => {
  assert.ok(!reviewedCovers.some(([path]) => path === '/399/'));
});
