import {media} from './components.mjs';

// 元記事の本文・キャプションで確認できた写真だけを施設IDに結び付ける。
const photos={
  '6356692816640e94':['000','外観',11348],
  'c9702062bd311f35':['003','外観',11348],
  '7e1b80dc23b58580':['066','入口掲示',2780],
  'c6516251070d418d':['068','店内',2780]
};
// 同じ通りでも隣り合う行の目印が重ならないよう、店舗ごとにモチーフを固定。
const artwork={
  '7179f80f20c2d06':8,'c9944e8231ad2b7b':1,'925c764c1df644d4':5,
  '9bb4c46c4cf02e76':7,'8492bc2ea69d7b4b':1,'82450050741bd26b':3,
  'b7d5569731933c85':7,'d9e1993fa5d91b70':5,'37101b393187ae1c':1,
  '6627f9b9a29dc4e6':5,'b473c4e4a0ec7f70':4,'f42dbb4d9c25ffea':2,
  'c357b5d34b08f5f7':4,'a813a483810e6669':3,'fe6e3aa5405cccb8':2,
  'bfaf5f2d6a63fbca':3,'4f2d5611e6cc21c2':2,'94a06ff6e59e1a85':5,
  '9f28369db82f1d1b':3,'e5b69a233f9409b1':7,'6e914c6578588a52':5,
  '4678b9256b8e3392':1,'37651b8aa0acf0a4':6,'6ce01f79990e4ed9':2,
  'd34ef4743d80c272':4,'c26eb4c8e240e2':1,'f1fa674a2617a49b':5,
  'babb85e3005b821e':1,'b0c447ece1263f62':5,'f4b153a7b9a72b33':6,
  'ae03eaf228e21d0f':4,'af6aaf7d295bc4bc':2,'c7722c3df575b05a':6
};
const motifs={
  '理髪・スパ':[8,0], 'ラウンジ':[3], 'カラオケ・KTV':[1,5,7], 'バー・クラブ':[2,4,6]
};
export function shopArt(shop){
  const p=photos[shop.key];
  const photo=p && media('noir/shop-'+p[0]+'.webp');
  if(photo) return {url:photo,label:p[1],real:true};
  const group=motifs[shop.kind]||[3];
  const index=artwork[shop.key]??group[0];
  return {url:media('noir/door-'+index+'.webp'),label:'イメージ',real:false};
}
export function thumbnail(shop){
  const {url,label,real}=shopArt(shop);
  return url?`<span class="shop-art${real?' is-photo':''}"><img src="${url}" width="96" height="72" alt="" loading="lazy" decoding="async"><em>${label}</em></span>`:'';
}
