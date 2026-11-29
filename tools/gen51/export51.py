# 5.1 の素材を Web 用に書き出し、manifest.json を更新して 1 つの tar.gz にまとめる（Higgsfield のサンドボックスで実行）
# usage: python3 -I export51.py <work dir with raw/ vraw/ prompts51.json videos51.json stillids51.json vjobs51.txt> <current manifest.json> <out dir>
import json, os, sys, subprocess, hashlib, shutil
W, MAN, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
P = json.load(open(f'{W}/prompts51.json'))
VID = json.load(open(f'{W}/videos51.json'))
VP = {k: r['params']['prompt'] for k, r in zip(VID['keys'], VID['v0']['requests'] + VID['v1']['requests'])}
VJ = {VID['keys'][int(l.split()[0])]: l.split()[1] for l in open(f'{W}/vjobs51.txt')}
SJ = json.load(open(f'{W}/stillids51.json'))
os.makedirs(OUT, exist_ok=True)
def run(*a): subprocess.run(a, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def img(src, dst, w, crop=None):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if os.path.exists(dst) and os.path.getsize(dst) > 0: return
    from PIL import Image
    im = Image.open(src).convert('RGB')
    if crop: im = im.crop(crop)
    h = round(im.height * w / im.width)
    im = im.resize((w, h), Image.LANCZOS)
    if dst.endswith('.avif'): im.save(dst, quality=58)
    else: im.save(dst, quality=78, method=6)
def poster(k, base):  # 640/960/1280 の AVIF と WebP
    for w in (640, 960, 1280):
        for e in ('avif', 'webp'): img(f'{W}/raw/{k}.png', f'{OUT}/{base}-poster-{w}.{e}', w)
def video(k, base):
    src = f'{W}/vraw/{k}.mp4'
    common = ['-an', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', '24', '-movflags', '+faststart', '-preset', 'slow']
    if os.path.exists(f'{OUT}/{base}-mobile.mp4'): return
    run('ffmpeg', '-y', '-i', src, '-vf', 'scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720', '-crf', '25', *common, f'{OUT}/{base}-desktop.mp4')
    run('ffmpeg', '-y', '-i', src, '-vf', 'scale=768:432:force_original_aspect_ratio=increase,crop=768:432', '-crf', '27', *common, f'{OUT}/{base}-mobile.mp4')
def portrait(k, base):
    for w in (480, 960):
        for e in ('avif', 'webp'): img(f'{W}/raw/{k}.png', f'{OUT}/{base}-{w}.{e}', w)
def region(k, base):  # カード 4:3。人物のいる右側を切り出す
    from PIL import Image
    im = Image.open(f'{W}/raw/{k}.png'); cw = round(im.height * 4 / 3)
    box = (im.width - cw - round(im.width * 0.02), 0, im.width - round(im.width * 0.02), im.height)
    for w in (480, 960): img(f'{W}/raw/{k}.png', f'{OUT}/{base}-{w}.webp', w, box)

COUNTRIES = ['thailand', 'korea', 'taiwan', 'vietnam', 'philippines', 'cambodia', 'indonesia', 'singapore', 'malaysia', 'germany', 'myanmar', 'mongolia', 'laos', 'uzbekistan']
JA = {'thailand': 'タイ', 'korea': '韓国', 'taiwan': '台湾', 'vietnam': 'ベトナム', 'philippines': 'フィリピン', 'cambodia': 'カンボジア', 'indonesia': 'インドネシア', 'singapore': 'シンガポール', 'malaysia': 'マレーシア', 'germany': 'ドイツ', 'myanmar': 'ミャンマー', 'mongolia': 'モンゴル', 'laos': 'ラオス', 'uzbekistan': 'ウズベキスタン'}
# (生成のキー, 出力のベース, 種類, ページ, 場所, 内容)
T = [
 ('home-sensual', 'heroes/home-global', 'video', 'TOP（/）', 'ヒーローの背景映像（10秒）', '夜景のルーフトップバーで振り返る背中の開いたドレスの女性と、グラスを持つ女性'),
 ('lineup-trio-a', 'heroes/premium-trio', 'video', 'TOP「PREMIUM NIGHT」帯', '帯の背景映像', '黒と金の背景に並ぶドレスの女性 3 人'),
 ('lineup-trio-b', 'heroes/genre-lounge-cast', 'video', 'キャバクラのヒーロー', 'ヒーローの背景映像', '黒と金の背景に並ぶドレスの女性 3 人'),
 ('lineup-trio-b', 'heroes/genre-lounge', 'video', 'ジャンルのカード（キャバクラ）', 'カードの画像', '黒と金の背景に並ぶドレスの女性 3 人'),
 ('genre-soap-s', 'heroes/genre-soap', 'video', 'ソープランドのヒーロー・カード', '背景映像', '湯気の立つ大理石の浴室でサテンのローブの女性が振り返る'),
 ('genre-luxury-s', 'heroes/genre-luxury', 'video', '高級デリヘルのヒーロー・カード', '背景映像', '夜景のスイートでスリップドレスの女性が脚を組む'),
 ('genre-casual-s', 'heroes/genre-casual', 'video', '激安デリヘルのヒーロー・カード', '背景映像', '赤いネオンの部屋でドアにもたれるミニドレスの女性'),
 ('domestic-s', 'heroes/domestic', 'video', '国内風俗のヒーロー・カード', '背景映像', '東京の夜景の窓辺でサテンのガウンの女性が振り返る'),
 ('theme-encounter-s', 'heroes/theme-encounter', 'video', 'セフレのヒーロー・カード', '背景映像', 'バーのカウンターで寄り添う大人の男女'),
 ('theme-wellness-s', 'heroes/theme-wellness', 'video', '精力剤のヒーロー・カード', '背景映像', '赤いサテンのソファでグラスを持つ女性'),
 ('community-s', 'community/community', 'video', 'COMMUNITY（community-phase1 で配線予定）', 'ヒーローの背景映像', 'ルーフトップで乾杯する大人のグループ'),
 ('page-guide-s', 'heroes/theme-guide', 'still', 'はじめての方へ・HOWTO・TOP のガイド帯', '背景', '書斎のソファでシャンパンを持つ女性'),
 ('lineup-trio-c', 'heroes/page-ranking', 'still', 'ランキング（/ranking/）', '見出しの背景', '黒と金の背景に並ぶドレスの女性 3 人'),
 ('page-area-s', 'heroes/page-area', 'still', 'エリア情報（/area/）', '見出しの背景', '地図の机に腰かけるヒールの女性'),
 ('page-faq-s', 'heroes/page-faq', 'still', 'よくある質問（/faq/）', '見出しの背景', '本棚にもたれる女性'),
 ('page-search-s', 'heroes/page-search', 'still', '検索（/search/）', '見出しの背景', '夜景の窓辺でオペラグラスを持つ女性'),
 ('page-about-s', 'heroes/page-about', 'still', '運営者情報・ポリシー', '見出しの背景', '封蝋の手紙を口元に寄せる女性'),
 ('page-experience-s', 'heroes/page-experience', 'still', '体験（/experience/）', '見出しの背景', 'トランクに腰かけるドレスの女性'),
 ('page-contact-s', 'heroes/page-contact', 'still', 'お問い合わせ（/contact/）', '見出しの背景', '電話を耳にあてて微笑む女性'),
 ('page-404-s', 'heroes/page-404', 'still', '404', '背景', '霧の路地で振り返る女性'),
 ('lounge-welcome-s', 'heroes/lounge-welcome', 'still', 'キャバクラ「キャバクラの楽しみ方」', '紹介の画像 4:3', 'ラウンジの入口で手招きする女性'),
 ('lounge-portrait-s', 'heroes/lounge-portrait', 'portrait', 'キャバクラ「キャバクラの楽しみ方」', 'ポートレート 3:4', '赤いドレスでソファに座る女性'),
 ('domestic-s', 'regions/japan', 'region', 'エリアのカード（日本）', 'カードの画像 4:3', '東京の夜景の窓辺の女性'),
]
for i in range(1, 13):
    k = f'lineup-{i:02d}'
    page = 'キャバクラ「ラウンジの華やかな夜」' if i >= 7 else ('運営者情報の本文の横' if i == 2 else '体験の本文の横' if i == 10 else '素材（ラインナップの元の 1 人）')
    T.append((k, f'heroes/{k}', 'portrait', page, 'ポートレート 3:4', 'ラインナップのイメージモデル'))
for c in COUNTRIES:
    T.append((f'country-{c}-s', f'heroes/country-{c}', 'video', f'{JA[c]}のカテゴリのヒーロー', '背景映像', f'{JA[c]}の夜の名所とドレスの女性'))
    T.append((f'country-{c}-s', f'regions/{c}', 'region', f'エリアのカード（{JA[c]}）', 'カードの画像 4:3', f'{JA[c]}の夜の名所とドレスの女性'))

def expected(base, kind):
    pst = [f'{base}-poster-{w}.{e}' for w in (640, 960, 1280) for e in ('avif', 'webp')]
    if kind == 'video': return pst + [f'{base}-desktop.mp4', f'{base}-mobile.mp4']
    if kind == 'still': return pst
    if kind == 'portrait': return [f'{base}-{w}.{e}' for w in (480, 960) for e in ('avif', 'webp')]
    return [f'{base}-{w}.webp' for w in (480, 960)]
def work(t):
    k, base, kind = t[:3]
    os.makedirs(os.path.dirname(f'{OUT}/{base}'), exist_ok=True)
    if kind == 'video': poster(k, base); video(k, base)
    elif kind == 'still': poster(k, base)
    elif kind == 'portrait': portrait(k, base)
    else: region(k, base)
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
        'id': f'GNG51-{n:03d}', 'key': base, 'type': 'video' if kind == 'video' else 'image', 'page': page, 'component': comp, 'description': desc,
        'aspectRatio': '3:4' if kind == 'portrait' else '4:3' if kind == 'region' or k == 'lounge-welcome-s' else '16:9',
        'alt': f'{desc}のイメージ（AI生成）',
        'model': {'still': 'gpt_image_2_6 (Higgsfield)', **({'video': 'minimax_h3_max 768p 6〜10秒 (Higgsfield)'} if kind == 'video' else {})},
        'source': {'stillJob': SJ[k], **({'videoJob': VJ[k], 'loop': 'start_image = end_image（同じ静止画）'} if kind == 'video' else {})},
        'prompt': {'still': P[k][1], **({'video': VP[k]} if kind == 'video' else {})},
        'aiGenerated': True, 'people': True,
        'rights': 'AI生成（Higgsfield、本アカウントで生成）。実在の写真・人物・店舗ではない。人物は 25 歳以上に見える架空の成人モデルで、参考写真の人物の顔は使っていない。サイトでは「AI生成のイメージモデル（在籍キャストではありません）」または「AI生成」と表示する。',
        'files': files,
    })
new = {f['path'] for a in made for f in a['files']}
for a in M['assets']:
    a['files'] = [f for f in a.get('files', []) if f['path'] not in new]
M['assets'] = [a for a in M['assets'] if a.get('files')] + made
M['version'] = '5.1'
M['note51'] = '5.1：サイト全体を官能的な雰囲気にし、髪色・顔立ち・服装のちがう架空の成人女性のイメージモデルを入れた。裸・性行為の表現は使っていない。'
json.dump(M, open(f'{OUT}/manifest.json', 'w'), ensure_ascii=False, indent=1)
print('assets', len(made), 'files', len(new))
