#!/usr/bin/env python3
"""Turn the master logo image into every size the site needs.

Usage:
    python scripts/make-logo.py [path-to-master-image]

Default input: docs/brand/logo-source.png
Outputs (all in assets/icons/):
    logo.png             header, footer and About logo (white background, tightly cropped)
    icon-192.png         PWA / browser icon
    icon-512.png         PWA / store icon
    icon-maskable-512.png
    apple-touch-icon.png
    favicon-32.png
    favicon.ico
    ../og-image.png      social preview (1200x630)
"""
import os
import sys
from collections import deque
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = os.path.join(ROOT, "assets", "icons")
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "docs", "brand", "logo-source.png")


def load_white(path):
    im = Image.open(path)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
        bg.alpha_composite(im)
        im = bg
    return im.convert("RGB")


def content_box(im, threshold=14):
    """Bounding box of everything that is not near-white."""
    white = Image.new("RGB", im.size, (255, 255, 255))
    diff = ImageChops.difference(im, white).convert("L")
    mask = diff.point(lambda p: 255 if p > threshold else 0)
    box = mask.getbbox()
    if not box:
        raise SystemExit("The image looks blank; nothing to crop.")
    return box


def add_padding(im, pad_ratio=0.02):
    w, h = im.size
    pad = max(8, int(max(w, h) * pad_ratio))
    out = Image.new("RGB", (w + pad * 2, h + pad * 2), (255, 255, 255))
    out.paste(im, (pad, pad))
    return out


def square(im, size, pad_ratio=0.12):
    canvas = Image.new("RGB", (size, size), (255, 255, 255))
    inner = max(1, int(size * (1 - pad_ratio * 2)))
    w, h = im.size
    scale = min(inner / w, inner / h)
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    resized = im.resize((nw, nh), Image.LANCZOS)
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2))
    return canvas


def font(size, bold=True):
    names = ["segoeuib.ttf", "arialbd.ttf", "calibrib.ttf"] if bold else ["segoeui.ttf", "arial.ttf", "calibri.ttf"]
    for name in names:
        path = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts", name)
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def transparent(im, tol=18):
    """Remove the outer white background only, leaving enclosed whites intact."""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    seen = bytearray(w * h)
    q = deque()
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if not seen[y * w + x]:
            seen[y * w + x] = 1
            q.append((x, y))
    while q:
        x, y = q.popleft()
        r, g, b, a = px[x, y]
        if a and r >= 255 - tol and g >= 255 - tol and b >= 255 - tol:
            px[x, y] = (r, g, b, 0)
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                    seen[ny * w + nx] = 1
                    q.append((nx, ny))
    alpha = rgba.getchannel("A").filter(ImageFilter.GaussianBlur(0.5))
    rgba.putalpha(alpha)
    return rgba


def og_image(logo):
    W, H = 1200, 630
    canvas = Image.new("RGB", (W, H), (246, 243, 234))
    draw = ImageDraw.Draw(canvas)
    # A soft top band, drawn as horizontal lines (no numpy needed).
    for y in range(0, 220):
        t = y / 220
        col = (int(246 - 10 * t), int(243 - 8 * t), int(234 - 6 * t))
        draw.line([(0, y), (W, y)], fill=col)
    logo = transparent(logo)
    lw, lh = logo.size
    scale = min(520 / lw, 300 / lh)
    nw, nh = round(lw * scale), round(lh * scale)
    resized = logo.resize((nw, nh), Image.LANCZOS)
    canvas.paste(resized, ((W - nw) // 2, 90 + (300 - nh) // 2), resized)
    title = "QR Cracker 4.0"
    tw = draw.textlength(title, font=font(64))
    draw.text(((W - tw) / 2, 418), title, font=font(64), fill=(24, 22, 34))
    sub = "Powered by IN NET CREATIONS  ·  Created by Manohar_S"
    sw = draw.textlength(sub, font=font(26, bold=False))
    draw.text(((W - sw) / 2, 510), sub, font=font(26, bold=False), fill=(92, 88, 104))
    return canvas


def main():
    if not os.path.exists(SRC):
        raise SystemExit(
            f"Master image not found: {SRC}\n"
            "Save the logo there (PNG or JPG) and run this script again."
        )
    os.makedirs(ICONS, exist_ok=True)
    im = load_white(SRC)
    cropped = add_padding(im.crop(content_box(im)))
    print(f"source {im.size} -> cropped {cropped.size}")

    logo = cropped
    if logo.width > 720:
        logo = logo.resize((720, round(logo.height * 720 / logo.width)), Image.LANCZOS)
    logo.save(os.path.join(ICONS, "logo.png"), optimize=True)

    square(cropped, 192, 0.10).save(os.path.join(ICONS, "icon-192.png"), optimize=True)
    square(cropped, 512, 0.10).save(os.path.join(ICONS, "icon-512.png"), optimize=True)
    square(cropped, 512, 0.20).save(os.path.join(ICONS, "icon-maskable-512.png"), optimize=True)
    square(cropped, 180, 0.10).save(os.path.join(ICONS, "apple-touch-icon.png"), optimize=True)
    square(cropped, 32, 0.06).save(os.path.join(ICONS, "favicon-32.png"), optimize=True)
    square(cropped, 64, 0.06).save(
        os.path.join(ICONS, "favicon.ico"),
        sizes=[(16, 16), (32, 32), (48, 48)],
    )
    og_image(cropped).save(os.path.join(ROOT, "assets", "og-image.png"), optimize=True)
    print("wrote logo.png, icon-192, icon-512, icon-maskable-512, apple-touch-icon, favicon-32, favicon.ico, assets/og-image.png")


if __name__ == "__main__":
    main()
