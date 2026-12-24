# 金の額縁を 9 分割で伸び縮みできる形に組み直す。使い方：python3 tools/gen80/frame.py 額縁のPNG
# 左上の角を 4 つに写し、辺は飾りの無い所だけを使う（中央の飾りが引き伸ばされないように）
import sys
from PIL import Image, ImageOps
C, E, OUT = 190, 60, 'src/media/g7/'
im = Image.open(sys.argv[1]).convert('RGBA')
im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
q = 540  # 角の飾りが収まる大きさ
corner = im.crop((0, 0, q, q)).resize((C, C), Image.LANCZOS)
k = C / q
top = im.crop((q, 0, q + 60, q)).resize((E, C), Image.LANCZOS)
f = Image.new('RGBA', (2 * C + E, 2 * C + E), (0, 0, 0, 0))
half = Image.new('RGBA', (2 * C + E, C), (0, 0, 0, 0))
half.paste(corner, (0, 0)); half.paste(ImageOps.mirror(corner), (C + E, 0)); half.paste(top, (C, 0))
f.paste(half, (0, 0)); f.paste(ImageOps.flip(half), (0, C + E))
side = im.crop((0, q, q, q + 60)).resize((C, E), Image.LANCZOS)
f.paste(side, (0, C)); f.paste(ImageOps.mirror(side), (C + E, C))
f.save(f'{OUT}frame-gold-440.webp', quality=88, method=5)
