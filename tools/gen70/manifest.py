import json,hashlib,os,re,collections
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))
m=json.load(open('src/media/manifest.json'))
m['assets']=[a for a in m['assets'] if not a['id'].startswith('GNG70-')]
g=collections.OrderedDict()
for f in sorted(os.listdir('src/media/g7')):
    k=re.sub(r'-(\d+|m)\.webp$','',f) if not f.startswith('cover') else re.sub(r'-\d{3}\.webp$','',f)
    g.setdefault(k,[]).append(f)
typ={'bg':'背景','frame':'額縁','stage':'バナー','panel':'話題のパネル','land':'国のパネル','deco':'装飾','head':'見出し','genre':'ジャンルのパネル','cut':'人物の切り抜き','cover':'記事カードの表紙'}
for n,(k,fs) in enumerate(g.items(),1):
    m['assets'].append(dict(id=f'GNG70-{n:03d}',key=f'g7/{k}',type='image',page=typ[k.split('-')[0]],source='自作の描画（tools/gen80/backdrops.py）' if k.startswith('bg-') else 'Higgsfield（seedream_5_5 / nano_banana_3、2026-12-%s 生成）'%('24' if re.match(r'frame|deco-(medal|filigree)',k) else '23'),rights='オリジナル生成。人物は架空のモデル',files=[dict(path=f'g7/{f}',bytes=os.path.getsize(f'src/media/g7/{f}'),sha256=hashlib.sha256(open(f'src/media/g7/{f}','rb').read()).hexdigest()) for f in fs]))
m['version']='8.0'
json.dump(m,open('src/media/manifest.json','w'),ensure_ascii=False,indent=1)
print(len(g))
