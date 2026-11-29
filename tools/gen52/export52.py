# 5.2 の素材を Web 用に書き出し、manifest.json を更新する（Higgsfield のサンドボックスで実行）
# usage: python3 -I export52.py <work dir: raw/NN.png vraw/<key>.mp4 picks52.json prompts52.json vbatch52.json vjobs52.txt> <current manifest.json> <out dir>
import json, os, sys, subprocess, hashlib
W, MAN, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
P = json.load(open(f'{W}/prompts52.json'))
PICK = json.load(open(f'{W}/picks52.json'))  # key -> {i, key, job, url}
VB = json.load(open(f'{W}/vbatch52.json'))['requests']
VKEYS = ['new-arrivals', 'overseas-night']
VP = {VKEYS[r['index']]: r['params']['prompt'] for r in VB}
VJ = {VKEYS[int(l.split()[0])]: l.split()[1] for l in open(f'{W}/vjobs52.txt')}
os.makedirs(OUT, exist_ok=True)
def run(*a): subprocess.run(a, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def src(k): return f"{W}/raw/{PICK[k]['i']:02d}.png"
def img(s, dst, w):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if os.path.exists(dst) and os.path.getsize(dst) > 0: return
    from PIL import Image
    im = Image.open(s).convert('RGB')
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    if dst.endswith('.avif'): im.save(dst, quality=58)
    else: im.save(dst, quality=78, method=6)
def poster(k, base):
    for w in (640, 960, 1280):
        for e in ('avif', 'webp'): img(src(k), f'{OUT}/{base}-poster-{w}.{e}', w)
def video(k, base):
    s = f'{W}/vraw/{k}.mp4'
    common = ['-an', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', '24', '-movflags', '+faststart', '-preset', 'slow']
    if os.path.exists(f'{OUT}/{base}-mobile.mp4'): return
    run('ffmpeg', '-y', '-i', s, '-vf', 'scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720', '-crf', '25', *common, f'{OUT}/{base}-desktop.mp4')
    run('ffmpeg', '-y', '-i', s, '-vf', 'scale=768:432:force_original_aspect_ratio=increase,crop=768:432', '-crf', '27', *common, f'{OUT}/{base}-mobile.mp4')
def card(k, base):
    for w in (480, 960):
        for e in ('avif', 'webp'): img(src(k), f'{OUT}/{base}-{w}.{e}', w)

JA = {'thailand': 'タイ', 'korea': '韓国', 'taiwan': '台湾', 'vietnam': 'ベトナム', 'philippines': 'フィリピン', 'cambodia': 'カンボジア', 'indonesia': 'インドネシア', 'singapore': 'シンガポール', 'malaysia': 'マレーシア', 'germany': 'ドイツ', 'myanmar': 'ミャンマー', 'mongolia': 'モンゴル', 'laos': 'ラオス', 'uzbekistan': 'ウズベキスタン', 'japan': '日本'}
GEN = {'domestic': '国内風俗', 'genre-soap': 'ソープランド', 'genre-luxury': '高級デリヘル', 'genre-casual': '激安デリヘル', 'genre-lounge': 'キャバクラ', 'theme-encounter': 'セフレ', 'theme-wellness': '精力剤', 'theme-guide': 'はじめての方へ'}
T = [
 ('new-arrivals', 'heroes/new-arrivals', 'video', '新着（/new/、/page/N/）', 'ヒーローの背景映像', '雨のネオン街で車のドアに腰かけるスパンコールドレスの女性'),
 ('overseas-night', 'heroes/overseas-night', 'video', '海外風俗（国コードのない海外カテゴリ）', 'ヒーローの背景映像', '空港ホテルのラウンジでシャンパンを持つトレンチコートの女性'),
 ('cat-misc', 'heroes/cat-misc', 'still', '未分類などのカテゴリ', '見出しの背景', 'ピアノバーでグラスを前に頬杖をつくベルベットドレスの女性'),
 ('page-guide', 'heroes/page-guide', 'still', 'はじめての方へ（/guide/）', '見出しの背景', '書斎のソファで地図とノートを広げる女性'),
 ('page-policy', 'heroes/page-policy', 'still', 'ポリシー（/policy/）', '見出しの背景', '書斎の机でペンを持つ眼鏡の女性'),
]
for g, ja in GEN.items(): T.append((f'card-{g}', f'cards/{g}', 'card', f'ジャンルのカード（{ja}）', 'カードの画像 4:3', f'{ja}のカード用のイメージモデル'))
for c, ja in JA.items(): T.append((f'card-region-{c}', f'cards/region-{c}', 'card', f'エリアのカード（{ja}）', 'カードの画像 4:3', f'{ja}の夜の名所とドレスの女性'))

def expected(base, kind):
    pst = [f'{base}-poster-{w}.{e}' for w in (640, 960, 1280) for e in ('avif', 'webp')]
    if kind == 'video': return pst + [f'{base}-desktop.mp4', f'{base}-mobile.mp4']
    if kind == 'still': return pst
    return [f'{base}-{w}.{e}' for w in (480, 960) for e in ('avif', 'webp')]
def work(t):
    k, base, kind = t[:3]
    if kind == 'video': poster(k, base); video(k, base)
    elif kind == 'still': poster(k, base)
    else: card(k, base)
    return k
if os.environ.get('SKIP_WORK') != '1':
    from multiprocessing import Pool
    with Pool(int(os.environ.get('JOBS', '8'))) as pool:
        for k in pool.imap_unordered(work, T): print('ok', k, flush=True)
M = json.load(open(MAN))
made = []
for n, (k, base, kind, page, comp, desc) in enumerate(T, 1):
    files = []
    for f in expected(base, kind):
        b = open(f'{OUT}/{f}', 'rb').read(); files.append({'path': f, 'bytes': len(b), 'sha256': hashlib.sha256(b).hexdigest()})
    made.append({
        'id': f'GNG52-{n:03d}', 'key': base, 'type': 'video' if kind == 'video' else 'image', 'page': page, 'component': comp, 'description': desc,
        'aspectRatio': '4:3' if kind == 'card' else '16:9',
        'alt': f'{desc}のイメージ（AI生成）',
        'model': {'still': 'gpt_image_2_6 (Higgsfield)', **({'video': 'minimax_h3_max 768p 6秒 (Higgsfield)'} if kind == 'video' else {})},
        'source': {'stillJob': PICK[k]['job'], **({'videoJob': VJ[k], 'loop': 'start_image = end_image（同じ静止画）'} if kind == 'video' else {})},
        'prompt': {'still': P[k][1] + (' [再生成：ローブを閉じたスパのラウンジに変更]' if k == 'card-genre-soap' else ''), **({'video': VP[k]} if kind == 'video' else {})},
        'aiGenerated': True, 'people': True,
        'rights': 'AI生成（Higgsfield、本アカウントで生成）。実在の写真・人物・店舗ではない。人物は 25 歳以上に見える架空の成人モデルで、参考写真の人物の顔は使っていない。',
        'files': files,
    })
new = {f['path'] for a in made for f in a['files']}
for a in M['assets']:
    a['files'] = [f for f in a.get('files', []) if f['path'] not in new]
M['assets'] = [a for a in M['assets'] if a.get('files')] + made
M['version'] = '5.2'
M['note52'] = '5.2：ページごとに画像・映像が重ならないよう、新着・海外風俗・未分類・ガイド・ポリシーの見出しと、ジャンル・国のカード 23 枚を専用の素材にした。'
json.dump(M, open(f'{OUT}/manifest.json', 'w'), ensure_ascii=False, indent=1)
print('assets', len(made), 'files', len(new))
