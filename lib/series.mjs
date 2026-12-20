import { reviewedCovers } from './reviewed-covers.mjs';

const uploads = 'https://globalnightguide.com/wp-content/uploads/';
const covers = new Map(reviewedCovers.map(([path, ...entry]) => [path, entry]));

function original(url) {
  if (!url?.startsWith(uploads)) return '';
  try {
    return decodeURI(url.slice(uploads.length)).replace(/-\d+x\d+(?=\.[^.]+$)/, '');
  } catch { return ''; }
}

// WordPress の派生サイズを許容し、異なるアイキャッチや本文には触れない。
export function prepareSeries(posts, media) {
  for (const post of posts) {
    const entry = covers.get(post.path);
    if (!entry) continue;
    const [title, file, label, key] = entry;
    const source = original(uploads + file);
    if (source && post.title === title && original(post.thumb) === source &&
        (!post.hero || original(post.hero) === source) && media[key]) {
      post.series = { label, src: media[key] };
    }
  }
}
