"""Extends the homepage watercolor upward so it fills the stacked hero below 1280px.

The source painting ends at the top of the tower and trees. This continues its own
sky colors and paper grain above that edge, and lifts its leafy branch out as a
separate layer. Needs Pillow and numpy.
Usage: python3 active/execution/scripts/build-tall-hero.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ART = Path(__file__).resolve().parents[3] / "public/artwork/homepage/hero"
src = Image.open(ART / "homepage-hero-campus-community.png").convert("RGB")
A = np.asarray(src).astype(np.float32)
TOWER = (1590, 1767)  # left and right wall, in source pixels
rng = np.random.default_rng(7)

CREAM, SKY = np.array([252, 246, 230.0]), np.array([205, 222, 238.0])


def noise(w, h, cell):
    small = rng.random((max(2, h // cell), max(2, w // cell))).astype(np.float32)
    return np.asarray(Image.fromarray(small).resize((w, h), Image.BICUBIC))


def grain(w, h):
    """High-frequency paper texture from a blank patch of the painting, mirror-tiled."""
    patch = src.crop((230, 270, 610, 420))
    p = np.asarray(patch).astype(np.float32) - np.asarray(patch.filter(ImageFilter.GaussianBlur(9))).astype(np.float32)
    p = np.concatenate([p, p[:, ::-1]], 1)
    p = np.concatenate([p, p[::-1]], 0)
    return np.tile(p, (h // p.shape[0] + 1, w // p.shape[1] + 1, 1))[:h, :w]


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def build(x0, x1, height, name):
    w, ph = x1 - x0, A.shape[0]
    top = height - ph
    xs = np.linspace(0, 1, w)[None, :]
    ys = np.arange(height)[:, None]
    clouds = 0.6 * noise(w, height, 330) + 0.4 * noise(w, height, 120)
    # Cream on the left behind the text, watery blue to the right.
    blue = smooth((xs - 0.3) / 0.6) * smooth(1.35 - 1.3 * clouds) * 0.95
    wash = CREAM + (SKY - CREAM) * blue[..., None]
    wash = wash + grain(w, height)
    out = wash.copy()
    # Blotchy edge, so the painting soaks upward rather than stopping on a line.
    edge = 150 * (0.35 + noise(w, ph, 90))
    m = smooth((ys[:ph] - 4) / edge)[..., None]
    out[top:] = wash[top:] * (1 - m) + A[:, x0:x1] * m

    if x1 < TOWER[1]:  # cropped through the tower: a sliver of it only distracts
        Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(ART / name, quality=92)
        return

    # The tower has straight walls, so its brick mirrors upward cleanly. It keeps
    # going past the old edge, then dissolves into the sky.
    tx0, tx1 = TOWER[0], TOWER[1]
    rows, rise = 190, 560
    brick = A[:rows, tx0:tx1]
    tiles = [brick if k % 2 == 0 else brick[::-1] for k in range(rise // rows + 2)]
    column = np.concatenate(tiles[::-1], 0)[-(rise + rows) :]
    ch, cw = column.shape[:2]
    across = np.minimum(np.arange(cw) + 1, cw - np.arange(cw)) / 5
    up = np.arange(ch)[:, None] / rise
    a = smooth(up * 1.08 - 0.08 * noise(cw, ch, 60)) ** 1.5 * np.clip(across, 0, 1)[None, :]
    y0, c0 = top - rise, tx0 - x0
    region = out[y0 : y0 + ch, c0 : c0 + cw]
    out[y0 : y0 + ch, c0 : c0 + cw] = region * (1 - a[..., None]) + column * a[..., None]
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(ART / name, quality=92)


build(500, 1942, 2300, "homepage-hero-tall.jpg")
build(640, 1700, 2700, "homepage-hero-tall-phone.jpg")

# The branch: divide out the paper so only the paint is left, then flip it to grow
# from the right corner. Drawn with mix-blend-multiply.
b = A[:185, :720]
paint = np.clip(b / np.array([252, 243, 222.0]) * 255, 0, 255)
h, w = paint.shape[:2]
fade = smooth((h - np.arange(h)) / 70)[:, None] * smooth((w - np.arange(w)) / 120)[None, :]
paint = 255 - (255 - paint) * fade[..., None]
Image.fromarray(paint.astype(np.uint8)[:, ::-1]).save(ART / "homepage-hero-branch.jpg", quality=92)
