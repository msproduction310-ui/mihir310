"""
MS Production — halftone thumbnail maker.

Turns any photo or video still into the two files a work card uses:
  <name>.webp       light dots on matte black (shown by default)
  <name>-tone.webp  clean greyscale version (shown on hover / in the case view)

Usage (from the website folder):
  python tools/halftone.py my-photo.jpg --format reel --name cafe-reel
  python tools/halftone.py still.png   --format film --name resort-film
  python tools/halftone.py shot.jpg    --format post --name skincare-stills

Formats: reel = 9:16, film = 16:9, post = 1:1. The image is centre-cropped.
Needs Pillow:  pip install pillow
"""
import argparse
import math
import os

from PIL import Image, ImageDraw, ImageFilter, ImageOps

SIZES = {"reel": (540, 960), "film": (1080, 608), "post": (800, 800)}
MATTE = (26, 26, 25)
CHALK = (237, 237, 233)


def fit(img, size):
    return ImageOps.fit(img, size, Image.LANCZOS, centering=(0.5, 0.5))


def halftone(grey, cell=9, angle=45, scale=3):
    """Brightness -> dot size, on a rotated grid. grey: 'L' image."""
    w, h = grey.size
    big = grey.resize((w * scale, h * scale), Image.BICUBIC)
    W, H = big.size
    px = big.load()
    out = Image.new("RGB", (W, H), MATTE)
    d = ImageDraw.Draw(out)
    step = cell * scale
    a = math.radians(angle)
    ca, sa = math.cos(a), math.sin(a)
    diag = int(math.hypot(W, H) / step) + 2
    cx, cy = W / 2, H / 2
    rmax = step * 0.72
    for i in range(-diag, diag):
        for j in range(-diag, diag):
            u, v = i * step, j * step
            x = cx + u * ca - v * sa
            y = cy + u * sa + v * ca
            if x < -step or y < -step or x > W + step or y > H + step:
                continue
            sx = min(W - 1, max(0, int(x)))
            sy = min(H - 1, max(0, int(y)))
            b = px[sx, sy] / 255.0
            r = rmax * math.sqrt(b)
            if r < 0.6 * scale:
                continue
            d.ellipse((x - r, y - r, x + r, y + r), fill=CHALK)
    return out.resize((w, h), Image.LANCZOS)


def make_pair(img, fmt, name, outdir, cell=None):
    size = SIZES[fmt]
    grey = ImageOps.grayscale(fit(img.convert("RGB"), size))
    grey = ImageOps.autocontrast(grey, cutoff=1)
    tone = grey.convert("RGB")
    soft = grey.filter(ImageFilter.GaussianBlur(1.2))
    dots = halftone(soft, cell=cell or (8 if fmt == "reel" else 9))
    os.makedirs(outdir, exist_ok=True)
    dots.save(os.path.join(outdir, name + ".webp"), quality=62, method=6)
    tone.save(os.path.join(outdir, name + "-tone.webp"), quality=80, method=6)
    return size


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("image")
    ap.add_argument("--format", choices=SIZES, required=True)
    ap.add_argument("--name", required=True, help="file name without extension")
    ap.add_argument("--out", default=os.path.join("assets", "img", "work"))
    args = ap.parse_args()
    w, h = make_pair(Image.open(args.image), args.format, args.name, args.out)
    print(f"Saved {args.out}/{args.name}.webp and {args.name}-tone.webp ({w}x{h})")
