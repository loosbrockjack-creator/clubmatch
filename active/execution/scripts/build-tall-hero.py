"""Extends the homepage watercolor so it fills the stacked hero below 1280px.

The source painting stops at the treetops, partway up the Campanile, and its left
side fades to blank paper. This finishes the scene from our own covers in the same
style: the tower top from geology-club.jpg, spring trees from bates-house-willow.jpg.
Blank cream stays only up top, where the headline and buttons sit.
Needs Pillow and numpy. Usage: python3 active/execution/scripts/build-tall-hero.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

PUB = Path(__file__).resolve().parents[3] / "public"
ART = PUB / "artwork/homepage/hero"
src = Image.open(ART / "homepage-hero-campus-community.png").convert("RGB")
rng = np.random.default_rng(7)
CREAM, SKY = np.array([252, 246, 230.0]), np.array([176, 204, 238.0])
TOWER = (1590, 1767)  # left and right wall, in source pixels


def arr(im):
    return np.asarray(im).astype(np.float32)


def img(a):
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def noise(w, h, cell):
    small = rng.random((max(3, h // cell), max(3, w // cell))).astype(np.float32)
    return np.asarray(Image.fromarray(small).resize((w, h), Image.BICUBIC))


def grain(w, h):
    """High-frequency paper texture from a blank patch of the painting, mirror-tiled."""
    patch = src.crop((230, 270, 610, 420))
    p = arr(patch) - arr(patch.filter(ImageFilter.GaussianBlur(9)))
    p = np.concatenate([p, p[:, ::-1]], 1)
    p = np.concatenate([p, p[::-1]], 0)
    return np.tile(p, (h // p.shape[0] + 1, w // p.shape[1] + 1, 1))[:h, :w]


def fill_left():
    """Lay the spring trees into the blank paper, behind the woman on the left."""
    base = arr(src)
    H, W = base.shape[:2]
    scene = Image.open(PUB / "photos/clubs/bates-house-willow.jpg").convert("RGB")
    dx = 455
    layer = np.full_like(base, 255)
    part = arr(scene)[:H, : 480]
    # Its sky is a deeper blue than ours, so thin that wash to match.
    deep = smooth((part[..., 2] - part[..., 0] - 8) / 40) * smooth((part.mean(-1) - 105) / 50)
    part = part + (np.array([205, 222, 246.0]) - part) * (deep * 0.6)[..., None]
    layer[: part.shape[0], dx : dx + part.shape[1]] = part
    xs, ys = np.arange(W)[None, :], np.arange(H)[:, None]
    a = smooth((900 - xs) / 170) * smooth((575 - ys) / 110)
    a = a * (xs >= dx)
    # Keep the paint off her. Hair is dark, so a loose edge there disappears.
    body = Image.new("L", (W, H), 255)
    ImageDraw.Draw(body).polygon(
        [(748, 352), (742, 372), (746, 398), (766, 414), (760, 428), (728, 470),
         (712, 540), (712, 566), (680, 574), (660, 690), (1000, 700), (1000, 480),
         (880, 440), (878, 400), (870, 360), (850, 318), (800, 306), (762, 322)], fill=0)
    a = a * arr(body.filter(ImageFilter.GaussianBlur(2.5))) / 255
    # Where the paper is blank the scene replaces it; where there is already
    # foliage it glazes over, the way a second wash would.
    glaze = base * layer / 255 * 1.06
    blank = smooth((arr(src.convert("L").filter(ImageFilter.GaussianBlur(14))) - 190) / 40)
    mix = glaze * (1 - blank[..., None] * 0.75) + layer * blank[..., None] * 0.75
    a = (a * 0.94)[..., None]
    out = base * (1 - a) + mix * a
    # Carry the blue across the pale gap between the new trees and the pine.
    gap = smooth((xs - 720) / 160) * smooth((1240 - xs) / 200) * smooth((330 - ys) / 220) * blank
    return out * (1 - gap[..., None] * (1 - np.array([0.84, 0.92, 1.0])))


def tower_top():
    """The Campanile's upper half, cut from its sky. Returns color, alpha, wall offset."""
    box = (910, 10, 1060, 400)
    im = Image.open(PUB / "photos/clubs/geology-club.jpg").convert("RGB").crop(box)
    u = 390 / 990  # outline below was traced at 990px tall
    outline = [(83, 700), (79, 500), (76, 302), (70, 292), (74, 245), (90, 172), (106, 245),
               (112, 258), (184, 90), (186, 10), (200, 10), (202, 90), (290, 245), (303, 168),
               (321, 245), (324, 292), (322, 302), (321, 500), (322, 700)]
    k = 4
    big = im.resize((im.width * k, im.height * k), Image.LANCZOS)
    m = Image.new("L", big.size, 0)
    ImageDraw.Draw(m).polygon([(x * u * k, y * u * k) for x, y in outline], fill=255)
    m = m.filter(ImageFilter.MaxFilter(9))
    c = arr(big.filter(ImageFilter.GaussianBlur(2)))
    sky = ((c[..., 2] - c[..., 0]) > 38) & (c.mean(-1) > 118)
    m = ImageChops.multiply(m, img(255.0 * ~sky)).filter(ImageFilter.GaussianBlur(3))
    x0, x1 = 81 * u, 321 * u
    sx = (TOWER[1] - TOWER[0]) / (x1 - x0)
    size = (round(im.width * sx), round(im.height * sx * 0.94))
    c = big.resize(size, Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 90, 2))
    end = round(690 * u * sx * 0.94)
    return arr(c)[:end], arr(m.resize(size, Image.LANCZOS))[:end] / 255, round(x0 * sx)


SCENE = fill_left()
TOP, TOP_A, TOP_X = tower_top()


def build(x0, x1, height, name, open_sky=0):
    w, ph = x1 - x0, SCENE.shape[0]
    top = height - ph
    xs, ys = np.linspace(0, 1, w)[None, :], np.arange(height)[:, None]
    clouds = 0.6 * noise(w, height, 330) + 0.4 * noise(w, height, 120)
    # Sky on the right the whole way up; on the left it gives way to cream for the copy.
    blue = smooth((xs - 0.62 + 0.55 * (clouds - 0.5)) / 0.4 + 0.25) * smooth(1.5 - 1.2 * clouds)
    if open_sky:  # source pixels of sky between the buttons and the treetops
        low = smooth((ys - (top - open_sky)) / 170) * smooth(1.5 - 1.2 * clouds)
        blue = np.maximum(blue, 0.85 * low)
    wash = CREAM + (SKY - CREAM) * blue[..., None] + grain(w, height)
    out = wash.copy()
    edge = (130 + 190 * smooth((0.42 - xs) / 0.3)) * (0.3 + noise(w, ph, 80))
    m = smooth((ys[:ph] - 4) / edge)[..., None]
    out[top:] = wash[top:] * (1 - m) + SCENE[:, x0:x1] * m

    # Original brick, restored to full strength and mirrored a little way up.
    t0, t1 = TOWER
    c0, rows = t0 - x0, 170
    brick = SCENE[:rows, t0:t1]
    column = np.concatenate([brick[::-1], brick], 0)
    cw = t1 - t0
    side = np.clip(np.minimum(np.arange(cw) + 1, cw - np.arange(cw)) / 4, 0, 1)[None, :, None]
    y0 = top - rows
    out[y0 : top + rows, c0 : c0 + cw] = out[y0 : top + rows, c0 : c0 + cw] * (1 - side) + column * side

    # The painted top, warmed to match that brick, melting into it at the base.
    th, tw = TOP.shape[:2]
    shaft = TOP[-60:, TOP_X + 10 : TOP_X + cw - 10].reshape(-1, 3).mean(0)
    lit = np.percentile(brick[:, 20:-20].reshape(-1, 3), 62, axis=0)
    warm = 1 + (lit / shaft - 1) * 0.9
    # Only the stone: warming the slate roof turns it navy.
    stone = smooth((TOP[..., 0] - TOP[..., 2] + 15) / 40)[..., None]
    color = TOP * (1 + (warm - 1) * stone)
    base = top - 20
    yy, xx = base - th, c0 - TOP_X
    a = TOP_A * smooth((th - np.arange(th)) / 110)[:, None]
    a = a[:, : w - xx][..., None]
    reg = out[yy:base, xx : xx + tw]
    # Above the melt, clear the mirrored brick that would show around the top.
    clear = smooth((th - 110 - np.arange(th)) / 1)[:, None, None]
    bg = reg * (1 - clear) + wash[yy:base, xx : xx + tw] * clear
    out[yy:base, xx : xx + tw] = bg * (1 - a) + color[:, : w - xx] * a
    img(out).save(ART / name, quality=92)


build(500, 1942, 2300, "homepage-hero-campanile.jpg")
build(640, 1800, 2900, "homepage-hero-campanile-phone.jpg", open_sky=560)
