import math
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf"
BG_TOP = (7, 26, 18)
BG_BOTTOM = (2, 8, 6)
GREEN = (61, 255, 158)
GREEN_DIM = (125, 255, 178)
TEXT = (232, 246, 240)
MUTED = (147, 169, 163)


def font(size):
    return ImageFont.truetype(FONT, size)


def vgradient(size, top, bottom):
    w, h = size
    img = Image.new("RGB", size, top)
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        px_row = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = px_row
    return img


def glow(img, center, radius, color, strength=90):
    w, h = img.size
    layer = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(layer)
    x, y = center
    steps = 26
    for i in range(steps, 0, -1):
        r = radius * i / steps
        a = int(strength * (1 - i / steps) ** 1.6)
        d.ellipse([x - r, y - r, x + r, y + r], fill=a)
    layer = layer.filter(ImageFilter.GaussianBlur(radius * 0.06))
    tint = Image.new("RGB", (w, h), color)
    return Image.composite(tint, img, layer)


def draw_arrow(size, scale, offset, color):
    """ic_launcher 와 같은 위쪽 화살표(진행 방향) 도형."""
    pts = [(54, 22), (70, 60), (61, 60), (61, 84), (47, 84), (47, 60), (38, 60)]
    return [(offset[0] + x * scale, offset[1] + y * scale) for x, y in pts]


def make_icon(path):
    S = 1024
    img = vgradient((S, S), BG_TOP, BG_BOTTOM)
    img = glow(img, (S * 0.5, S * 0.52), S * 0.46, (20, 90, 60), strength=130)

    # 은은한 원형 링
    ring = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    rd.ellipse([S * 0.13, S * 0.13, S * 0.87, S * 0.87], outline=(61, 255, 158, 38), width=3)
    img = Image.alpha_composite(img.convert("RGBA"), ring).convert("RGB")

    scale = S / 108 * 0.86
    off = ((S - 108 * scale) / 2, (S - 108 * scale) / 2)
    pts = draw_arrow(S, scale, off, GREEN)

    shadow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).polygon(pts, fill=(0, 255, 140, 150))
    shadow = shadow.filter(ImageFilter.GaussianBlur(38))
    img = Image.alpha_composite(img.convert("RGBA"), shadow).convert("RGB")

    d = ImageDraw.Draw(img)
    d.polygon(pts, fill=GREEN)
    # 하이라이트
    d.line([pts[0], pts[1]], fill=(200, 255, 226), width=max(2, int(S * 0.006)))

    img = img.resize((512, 512), Image.LANCZOS)
    img.save(path, "PNG", optimize=True)
    return path


def make_feature(path):
    W, H = 1024, 500
    img = vgradient((W, H), (6, 22, 15), (2, 7, 5))
    img = glow(img, (W * 0.78, H * 0.5), 330, (17, 78, 52), strength=120)
    img = glow(img, (W * 0.10, H * 0.15), 200, (12, 50, 36), strength=60)

    d = ImageDraw.Draw(img, "RGBA")
    # 배경 그리드
    for x in range(0, W, 48):
        d.line([(x, 0), (x, H)], fill=(61, 255, 158, 9), width=1)
    for y in range(0, H, 48):
        d.line([(0, y), (W, y)], fill=(61, 255, 158, 9), width=1)

    # ── 왼쪽 텍스트 ──
    x = 64
    d.text((x, 86), "AI 글래스 · 턴바이턴 내비", font=font(20), fill=GREEN_DIM)

    f_head = font(50)
    d.text((x, 120), "내비 안내를", font=f_head, fill=TEXT, stroke_width=1, stroke_fill=TEXT)
    d.text((x, 182), "안경 HUD에", font=f_head, fill=GREEN, stroke_width=1, stroke_fill=GREEN)

    d.text((x, 268), "카카오내비 · 네이버 지도 · 구글 맵 · 티맵", font=font(21), fill=MUTED)
    d.text((x, 300), "말로 목적지를 말하면 바로 길안내,", font=font(21), fill=MUTED)
    d.text((x, 330), "안내 알림은 안경 화면으로.", font=font(21), fill=MUTED)

    d.text((x, 398), "hud.wishwifi.com", font=font(22), fill=GREEN)

    # ── 오른쪽 HUD 카드 ──
    cx, cy, cw, ch = 612, 132, 348, 236
    card = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle([cx, cy, cx + cw, cy + ch], radius=26,
                         fill=(6, 20, 14, 235), outline=(61, 255, 158, 130), width=2)
    img = Image.alpha_composite(img.convert("RGBA"), card).convert("RGB")
    d = ImageDraw.Draw(img, "RGBA")

    # 카드 안 화살표 아이콘
    ax, ay, asc = cx + 34, cy + 42, 1.25
    opts = [(54, 22), (70, 60), (61, 60), (61, 84), (47, 84), (47, 60), (38, 60)]
    apts = [(ax + (px - 54) * asc + 24, ay + (py - 22) * asc + 4) for px, py in opts]
    d.ellipse([ax - 4, ay - 6, ax + 74, ay + 72], fill=(61, 255, 158, 26))
    d.polygon(apts, fill=GREEN)

    d.text((cx + 118, cy + 44), "300m 후", font=font(22), fill=MUTED)
    d.text((cx + 118, cy + 72), "우회전", font=font(40), fill=TEXT, stroke_width=1, stroke_fill=TEXT)

    d.line([(cx + 30, cy + 136), (cx + cw - 30, cy + 136)], fill=(61, 255, 158, 60), width=1)
    d.text((cx + 30, cy + 152), "테헤란로", font=font(26), fill=GREEN_DIM)
    d.text((cx + 30, cy + 190), "오후 3:24 도착 · 42km/h", font=font(19), fill=MUTED)
    d.text((cx + cw - 92, cy + 152), "HUD", font=font(18), fill=(61, 255, 158, 160))

    img.save(path, "PNG", optimize=True)
    return path


if __name__ == "__main__":
    import os
    out = "/workspace/work/hud-wishwifi/play-store"
    os.makedirs(out, exist_ok=True)
    print(make_icon(os.path.join(out, "icon-512.png")))
    print(make_feature(os.path.join(out, "feature-graphic-1024x500.png")))
