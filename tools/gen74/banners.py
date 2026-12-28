# 依頼者提供のバナーのシート（2×2 が 4 枚）を 1 枚ずつ切り出す。使い方：python3 tools/gen74/banners.py シートのフォルダ/
# フォルダには 1.png〜4.png を置く。境目の線（4px）は両側とも落とす
import os, sys
from PIL import Image
NAMES = {1: ['bangkok', 'pink', 'flower', 'moment'], 2: ['star', 'charm', 'love', 'paradise'], 3: ['jewel', 'shine', 'moon', 'city'], 4: ['heart', 'supreme', 'beauty', 'dream']}
for n, keys in NAMES.items():
    im = Image.open(os.path.join(sys.argv[1], f'{n}.png')).convert('RGB')
    assert im.size == (1672, 941), im.size
    for i, k in enumerate(keys):
        x, y = (i % 2) * 838, (i // 2) * 472
        b = im.crop((x, y, x + 834, y + 468))
        b.save(f'src/media/g7/bnr-{k}-834.webp', quality=86, method=6)
        b.resize((480, 269), Image.LANCZOS).save(f'src/media/g7/bnr-{k}-480.webp', quality=82, method=6)
