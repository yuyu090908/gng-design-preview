# 7.1 の画像の書き出し。使い方（リポジトリ直下で）：python3 tools/gen70/export71.py 生成したPNGのフォルダ/
import os, sys
from PIL import Image
from concurrent.futures import ProcessPoolExecutor

SRC = os.path.join(sys.argv[1], '')
OUT = 'src/media/g7/'

def save(im, name, w, q):
    im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(f'{OUT}{name}-{w}.webp', quality=q, method=5)

def go(f):
    n = f[:-4]
    im = Image.open(SRC + f)
    if n.startswith('deco-'):  # 透明な余白を切り落とす
        im = im.convert('RGBA')
        im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
        return [save(im, n, w, 82) for w in (360, 900)]
    im = im.convert('RGB')
    if n.startswith('stagem-'):  # スマホ用
        im.resize((780, round(780 * im.height / im.width)), Image.LANCZOS).save(f'{OUT}stage-{n[7:]}-m.webp', quality=78, method=5)
        return
    widths = (960, 1600, 2200) if n.startswith('stage-') else (480, 960) if n.startswith('cover-') else (420, 760) if n.startswith('land-') else (560, 1040)
    for w in widths:
        save(im, n, w, 78)

with ProcessPoolExecutor() as e:
    list(e.map(go, sorted(os.listdir(SRC))))
