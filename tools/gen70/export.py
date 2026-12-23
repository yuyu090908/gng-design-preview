import os,sys
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
# 使い方：python3 tools/gen70/export.py 生成したPNGのフォルダ/
R=os.path.join(sys.argv[1],'');O='src/media/g7/';os.makedirs(O,exist_ok=True)
def sv(im,n,w,q):
    im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS); im.save(O+f'{n}-{w}.webp',quality=q,method=5)
def go(f):
    n=f[:-4];im=Image.open(R+f)
    if n.startswith('cut-'):
        im=im.convert('RGBA');a=im.getchannel('A').point(lambda v:255 if v>40 else 0);b=a.getbbox();im=im.crop((b[0],b[1],b[2],im.height if b[3]>im.height-40 else b[3]))
        if n=='cut-japan': im=im.crop((0,0,im.width,min(im.height,int(im.width*1.62))))
        for w in(420,760): sv(im,n,w,80)
        return n,im.size
    im=im.convert('RGB')
    if n.startswith(('banner','head')):
        for w in(960,1600,2200): sv(im,n,w,78)
        W,H=im.size; m=im.crop((int(W*.44),0,W,H)); m.resize((780,round(780*m.height/m.width)),Image.LANCZOS).save(O+n+'-m.webp',quality=76,method=5)
    elif n.startswith('genre'):
        for w in(640,1120): sv(im,n,w,76)
    else:
        for w in(480,960): sv(im,n,w,74)
    return n,im.size
with ProcessPoolExecutor() as e:
    for r in e.map(go,sorted(os.listdir(R))): 
        if r[0][:3]!='cov': print(*r)
