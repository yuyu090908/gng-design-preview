# 8.0 の背景を描いて src/media/g7/ に書き出す。リポジトリ直下で：python3 tools/gen80/backdrops.py
# 乱数の種を固定しているので、何度実行しても同じ絵になる
import math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance

OUT = 'src/media/g7/'
W, H = 1920, 1080


def field(stops, cx=.5, cy=.4, rx=.9, ry=1.0):
    """中心から外へ色が移る下地。小さく描いて引き伸ばす"""
    w, h = 192, 108
    im = Image.new('RGB', (w, h))
    px = im.load()
    for y in range(h):
        for x in range(w):
            d = min(1, math.hypot((x / w - cx) / rx, (y / h - cy) / ry))
            for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
                if d <= p1:
                    t = (d - p0) / (p1 - p0)
                    px[x, y] = tuple(round(a + (b - a) * t) for a, b in zip(c0, c1))
                    break
    return im.resize((W, H), Image.BICUBIC)


def screen(im, layer):
    return ImageChops.screen(im, layer)


def blurred(draw_fn, r, k=2):
    """1/k の大きさで描いてぼかす"""
    l = Image.new('RGB', (W // k, H // k))
    draw_fn(ImageDraw.Draw(l), 1 / k)
    return l.filter(ImageFilter.GaussianBlur(r / k)).resize((W, H), Image.BICUBIC)


def bokeh(im, rnd, cols, n, r=(14, 70), area=(0, 0, 1, 1), blur=3, power=.5):
    for part in range(4):  # 重なりが明るくなるように層を分ける
        l = Image.new('RGB', (W, H))
        d = ImageDraw.Draw(l)
        for _ in range(n // 4):
            x = W * rnd.uniform(area[0], area[2]); y = H * rnd.uniform(area[1], area[3])
            q = rnd.uniform(*r); c = rnd.choice(cols); a = rnd.uniform(.15, 1) * power
            d.ellipse((x - q, y - q, x + q, y + q), fill=tuple(int(v * a * .6) for v in c), outline=tuple(int(v * a) for v in c), width=3)
        im = screen(im, l.filter(ImageFilter.GaussianBlur(blur)))
    return im


def flare(d, x, y, r, c, s=1):
    """四方に伸びる星の光"""
    x, y, r = x * s, y * s, r * s
    t = max(.8, r * .035)
    for dx, dy in ((1, 0), (0, 1)):
        for sg in (1, -1):
            d.polygon([(x + dy * t, y + dx * t), (x - dy * t, y - dx * t), (x + sg * dx * r, y + sg * dy * r)], fill=c)
    q = r * .55; t *= .7
    for ax, ay in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        d.polygon([(x - ay * t, y + ax * t), (x + ay * t, y - ax * t), (x + ax * q * .7, y + ay * q * .7)], fill=c)
    d.ellipse((x - t * 3, y - t * 3, x + t * 3, y + t * 3), fill=c)


def flares(im, rnd, n, c, r=(20, 90), area=(0, 0, 1, 1)):
    pts = [(W * rnd.uniform(area[0], area[2]), H * rnd.uniform(area[1], area[3]), rnd.uniform(*r) * rnd.uniform(.4, 1)) for _ in range(n)]
    glow = blurred(lambda d, s: [d.ellipse(((x - q * .5) * s, (y - q * .5) * s, (x + q * .5) * s, (y + q * .5) * s), fill=tuple(int(v * .55) for v in c)) for x, y, q in pts], 22, 4)
    sharp = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(sharp)
    for x, y, q in pts:
        flare(d, x, y, q, c)
    return screen(screen(im, glow), sharp.filter(ImageFilter.GaussianBlur(.8)))


def dust(im, rnd, n, cols, area=(0, 0, 1, 1), big=2.4):
    l = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(l)
    for _ in range(n):
        x = W * rnd.uniform(area[0], area[2]); y = H * rnd.uniform(area[1], area[3])
        q = rnd.uniform(.5, big) * rnd.uniform(.4, 1); a = rnd.uniform(.25, 1)
        d.ellipse((x - q, y - q, x + q, y + q), fill=tuple(int(v * a) for v in rnd.choice(cols)))
    return screen(screen(im, l), l.filter(ImageFilter.GaussianBlur(4)))


def wave(im, rnd, cols, y0, amp, n=26, spread=150, power=.5, tilt=0):
    """光の帯。細い曲線を束ねる"""
    l = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(l)
    p, f = rnd.uniform(0, 6), rnd.uniform(.8, 1.3)
    for i in range(n):
        t = i / (n - 1)
        c = rnd.choice(cols); a = power * (.25 + .75 * rnd.random())
        pts = [(x, y0 + tilt * (x / W - .5) + (t - .5) * spread * (.35 + math.sin(x / W * 3.1 + p) ** 2) + amp * math.sin(x / W * 6.28 * f + p + t * .8)) for x in range(-20, W + 40, 20)]
        d.line(pts, fill=tuple(int(v * a) for v in c), width=rnd.choice((1, 1, 2, 3)), joint='curve')
    return screen(screen(im, l.filter(ImageFilter.GaussianBlur(1))), l.filter(ImageFilter.GaussianBlur(16)))


def ruby():
    r = random.Random(81)
    im = field([(0, (178, 22, 58)), (.45, (112, 8, 40)), (1, (38, 4, 20))], .5, .3)
    im = bokeh(im, r, [(255, 196, 96), (255, 226, 160), (255, 120, 90)], 90, power=.42)
    im = bokeh(im, r, [(255, 214, 130)], 60, r=(5, 18), blur=1.5, power=.7)
    im = wave(im, r, [(255, 210, 120), (255, 170, 80)], 900, 70, power=.5, tilt=-160)
    im = wave(im, r, [(255, 220, 150), (255, 150, 120)], 150, 50, n=18, power=.3, tilt=140)
    im = dust(im, r, 900, [(255, 222, 140), (255, 246, 214)])
    return flares(im, r, 26, (255, 240, 200))


def azure():
    r = random.Random(82)
    im = field([(0, (36, 120, 255)), (.4, (18, 52, 206)), (1, (8, 10, 78))], .5, .45)
    def rays(d, s):
        for _ in range(34):
            x = r.uniform(-.2, 1.2) * W; w = r.uniform(4, 46); a = r.uniform(.12, .55)
            c = r.choice([(120, 190, 255), (170, 130, 255), (110, 240, 255)])
            d.polygon([(v * s, y * s) for v, y in ((x, -20), (x + w, -20), (x + w - 520, H + 20), (x - 520, H + 20))], fill=tuple(int(q * a) for q in c))
    im = screen(im, blurred(rays, 9))
    im = bokeh(im, r, [(150, 210, 255), (200, 160, 255), (255, 170, 235)], 50, power=.35)
    im = wave(im, r, [(150, 230, 255), (255, 170, 240), (255, 255, 255)], 840, 90, power=.6, tilt=-260)
    im = dust(im, r, 900, [(255, 255, 255), (170, 220, 255)])
    return flares(im, r, 34, (235, 246, 255), r=(20, 120))


def burst(im, rnd, x, y, R, c1, c2, n=84):
    l = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(l)
    for k, ring in enumerate((1, .74, .48)):
        for i in range(int(n * (1 - k * .22))):
            a = i / (n * (1 - k * .22)) * 6.283 + rnd.uniform(-.03, .03)
            q = R * ring * rnd.uniform(.9, 1.06)
            pts = []
            for t in range(13):  # 少しずつ落ちる軌跡
                u = t / 12
                pts.append((x + math.cos(a) * q * u, y + math.sin(a) * q * u + 26 * u ** 3 * R / 260))
            for t in range(4, 12):
                f = (t - 3) / 9
                c = tuple(int((p * (1 - f) + s * f) * (.18 + .82 * f)) for p, s in zip(c1, c2))
                d.line(pts[t:t + 2], fill=c, width=2 if t < 9 else 3)
            ex, ey = pts[-1]
            d.ellipse((ex - 3, ey - 3, ex + 3, ey + 3), fill=(255, 250, 230))
    return screen(screen(im, l), l.filter(ImageFilter.GaussianBlur(9)))


def lantern(im, x, y, s, core=(255, 226, 140), rim=(226, 40, 34)):
    g = blurred(lambda d, k: d.ellipse(((x - 1.7 * s) * k, (y - 1.6 * s) * k, (x + 1.7 * s) * k, (y + 1.6 * s) * k), fill=(150, 48, 22)), s * .8, 4)
    im = screen(im, g)
    k = 3; w, h = int(s * 1.7), int(s * 1.5)
    b = Image.new('RGBA', (w * k + 60, h * k + 220 * 1), (0, 0, 0, 0))
    d = ImageDraw.Draw(b); ox, oy = 30, 60
    for i in range(24):
        t = i / 23; m = t * .92
        c = tuple(int(a * (1 - t ** .7) + q * t ** .7) for a, q in zip(rim, core))
        d.ellipse((ox + w * k * m / 2, oy + h * k * m / 2 * .9, ox + w * k * (1 - m / 2), oy + h * k * (1 - m / 2 * .9)), fill=c + (255,))
    for i in range(1, 6):  # 縦の骨
        q = w * k / 2 * abs(i / 3 - 1)
        cx = ox + w * k / 2
        d.arc((cx - q, oy, cx + q, oy + h * k), 90 if i < 3 else 270, 270 if i < 3 else 90, fill=(150, 18, 20, 130), width=3)
    cx = ox + w * k / 2; q = w * k * .24
    for yy in (oy - 16, oy + h * k - 14):
        d.rounded_rectangle((cx - q, yy, cx + q, yy + 30), 8, fill=(236, 186, 84, 255), outline=(146, 92, 22, 255), width=3)
    d.line((cx, 0, cx, oy), fill=(236, 186, 84, 255), width=5)
    for i in range(-4, 5):
        d.line((cx + i * 5, oy + h * k + 14, cx + i * 8, oy + h * k + 120), fill=(255, 196, 80, 255), width=4)
    b = b.resize((b.width // k, b.height // k), Image.LANCZOS)
    im.paste(b, (int(x - b.width / 2), int(y - b.height / 2)), b)
    return im


def petal_layer(im, rnd, n, cols, area=(0, 0, 1, 1), s=(10, 26), blur=.6):
    l = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for _ in range(n):
        q = rnd.uniform(*s); p = Image.new('RGBA', (96, 96), (0, 0, 0, 0)); d = ImageDraw.Draw(p); c = rnd.choice(cols)
        d.ellipse((26, 6, 70, 92), fill=c + (235,)); d.polygon([(40, 0), (56, 0), (48, 20)], fill=(0, 0, 0, 0))
        d.line((48, 26, 48, 88), fill=tuple(int(v * .86) for v in c) + (180,), width=3)
        p = p.resize((max(4, int(q * rnd.uniform(.5, 1))), int(q)), Image.LANCZOS).rotate(rnd.uniform(0, 360), expand=True, resample=Image.BICUBIC)
        l.alpha_composite(p, (int(rnd.uniform(area[0], area[2]) * (W - 40)), int(rnd.uniform(area[1], area[3]) * (H - 40))))
    im.paste(l.filter(ImageFilter.GaussianBlur(blur)), (0, 0), l.filter(ImageFilter.GaussianBlur(blur)))
    return im


def fest():
    r = random.Random(83)
    im = field([(0, (186, 34, 40)), (.35, (112, 14, 52)), (1, (20, 8, 48))], .5, 1.05, .9, 1.05)
    im = dust(im, r, 500, [(255, 236, 190)], (0, 0, 1, .7), 1.6)
    for a in ((300, 240, 230, (255, 120, 60), (255, 220, 130)), (930, 170, 200, (255, 70, 130), (255, 190, 220)), (1580, 250, 260, (255, 190, 70), (255, 244, 190)),
              (640, 420, 130, (120, 140, 255), (220, 230, 255)), (1260, 430, 140, (255, 90, 60), (255, 220, 150))):
        im = burst(im, r, *a)
    im = bokeh(im, r, [(255, 180, 80), (255, 110, 60), (255, 220, 150)], 80, r=(12, 60), area=(0, .7, 1, 1), power=.55)
    for x, y, s in ((110, 560, 86), (300, 690, 62), (1812, 560, 88), (1620, 700, 64), (470, 590, 42), (1450, 596, 42)):
        im = lantern(im, x, y, s)
    im = petal_layer(im, r, 90, [(255, 206, 222), (255, 178, 204), (255, 230, 238)])
    return flares(im, r, 14, (255, 240, 200))


def rosy():
    r = random.Random(84)
    im = field([(0, (255, 226, 238)), (.45, (250, 160, 200)), (1, (214, 60, 130))], .5, .35, 1, 1.05)
    im = bokeh(im, r, [(255, 255, 255), (255, 224, 180)], 70, power=.4)
    im = wave(im, r, [(255, 255, 255), (255, 226, 170)], 860, 80, n=34, spread=240, power=.55, tilt=-120)
    im = petal_layer(im, r, 70, [(255, 160, 196), (250, 120, 172), (255, 214, 228)], s=(14, 44), blur=1)
    for n, w, x, y, rot in (('peony', 620, -190, 640, 0), ('peony', 560, 1560, -170, 170), ('peony', 420, 1600, 760, 60), ('peony', 340, -110, -90, 210)):
        p = Image.open(f'{OUT}deco-{n}-900.webp').convert('RGBA')
        p = p.resize((w, round(p.height * w / p.width)), Image.LANCZOS).rotate(rot, expand=True, resample=Image.BICUBIC)
        im.paste(p, (x, y), p)
    im = dust(im, r, 400, [(255, 255, 255), (255, 236, 180)])
    return flares(im, r, 22, (255, 255, 250))


def moon():
    r = random.Random(85)
    im = field([(0, (62, 40, 96)), (.4, (24, 14, 48)), (1, (6, 4, 14))], .72, .3, .8, 1)
    im = dust(im, r, 2200, [(255, 255, 255), (255, 226, 160), (190, 200, 255)], big=1.7)
    R, cx, cy = 300, 1390, 330
    im = screen(im, blurred(lambda d, s: d.ellipse(((cx - R * 1.35) * s, (cy - R * 1.35) * s, (cx + R * 1.35) * s, (cy + R * 1.35) * s), fill=(132, 88, 44)), 120, 4))
    disc = Image.new('RGB', (R * 2, R * 2), (255, 222, 170))
    for scale, amt in ((5, .34), (12, .2), (30, .12), (80, .07)):  # 粗さの違う模様を重ねて月面にする
        n = Image.new('L', (scale, scale)); n.putdata([r.randint(0, 255) for _ in range(scale * scale)])
        n = n.resize(disc.size, Image.BICUBIC)
        disc = Image.blend(disc, ImageChops.multiply(disc, Image.merge('RGB', (n, n, n))), amt)
    disc = ImageEnhance.Brightness(disc).enhance(1.34)
    mask = Image.new('L', (R * 4, R * 4)); ImageDraw.Draw(mask).ellipse((0, 0, R * 4, R * 4), fill=255); mask = mask.resize(disc.size, Image.LANCZOS)
    shade = Image.new('L', disc.size, 60); ImageDraw.Draw(shade).ellipse((-40, -60, R * 2 - 60, R * 2 - 50), fill=255)
    disc = ImageChops.multiply(disc, Image.merge('RGB', [shade.filter(ImageFilter.GaussianBlur(70))] * 3))
    im.paste(disc, (cx - R, cy - R), mask)
    im = wave(im, r, [(255, 214, 130), (255, 240, 200)], 880, 60, power=.5, tilt=-200)
    im = bokeh(im, r, [(255, 206, 120), (230, 150, 255)], 36, r=(8, 46), area=(0, .6, 1, 1), power=.35)
    return flares(im, r, 24, (255, 244, 214), r=(18, 100))


def damask():
    """壁紙。唐草を互い違いに並べ、つなぎ目が出ない 1 枚にする"""
    T = 360
    a = Image.open(f'{OUT}deco-filigree-900.webp').getchannel('A')
    a = a.resize((230, round(a.height * 230 / a.width)), Image.LANCZOS)
    m = Image.new('L', (230, a.height * 2 - 6)); m.paste(a, (0, a.height - 6)); m.paste(ImageChops.lighter(m.crop((0, 0, 230, a.height)), a.transpose(Image.FLIP_TOP_BOTTOM)), (0, 0))
    t = Image.new('L', (T, T))
    for cx, cy in ((T / 2, T / 2), (0, 0), (T, 0), (0, T), (T, T)):
        t.paste(m, (round(cx - m.width / 2), round(cy - m.height / 2)), m)
    im = Image.new('RGBA', (T, T), (255, 214, 150, 0)); im.putalpha(t.point(lambda v: v * 22 // 255))
    return im


for fn in (ruby, azure, fest, rosy, moon):
    im = fn()
    im.save(f'{OUT}bg-{fn.__name__}-1920.webp', quality=74, method=5)
    im.crop((W // 2 - 405, 0, W // 2 + 405, H)).resize((780, 1040), Image.LANCZOS).save(f'{OUT}bg-{fn.__name__}-m.webp', quality=72, method=5)
damask().save(f'{OUT}bg-damask-360.webp', quality=80, method=5)
