"""Cuts the second Brass Kraken drawing (art-src/bosses/brass-kraken-2.webp, from Desktop/Iggys Quest/Boses/Brass-Kraken-2.webp)
into the pieces of an octopus rig: the mantle, the skirt of tentacle roots under it, a generic tentacle segment (one riveted
section, ring to ring, laid flat) that tools/kraken2-spine.mjs repeats along every tentacle, the drawn tips (curls and claws)
and the two stretches of chain. The tentacles in the drawing cross over each other and the body, so rather than cut them out
(with holes where they're hidden) every tentacle is rebuilt from segments, so each one is whole and moves on its own.

  python tools/kraken2-cut.py      (needs Pillow, NumPy and SciPy, from the project .venv)

Writes art-src/spine/kraken2/images/<piece>.png and parts.json (each piece's box in sheet px, and for the segment its size),
and cutout-parts.png to check the cuts.
"""
import json
import shutil
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SHEET = ROOT / 'art-src/bosses/brass-kraken-2.webp'
OUT = ROOT / 'art-src/spine/kraken2'

# the face and dome (it breathes on its own), and the skirt of tentacle roots under the face
MANTLE = [(452, 468), (448, 330), (470, 240), (540, 150), (640, 95), (760, 84), (805, 100), (872, 168), (905, 232), (862, 252),
          (808, 300), (806, 476), (770, 476), (760, 455), (640, 470), (540, 462)]
SKIRT = [(430, 455), (540, 450), (640, 462), (770, 452), (790, 520), (750, 575), (690, 615), (600, 635), (515, 612), (455, 565), (425, 505)]
# drawn pieces kept as they are: box in sheet px
PIECES = {
    'curlUL': (195, 200, 305, 295), 'curlML': (76, 470, 172, 552), 'curlUR': (803, 418, 892, 492),
    'clawS': (98, 648, 156, 707), 'chainL': (150, 648, 338, 708), 'clawBL': (76, 693, 202, 850),
    'clawFR': (738, 743, 902, 862), 'clawTR': (984, 256, 1107, 377), 'chainR': (876, 486, 1004, 568), 'clawBR': (998, 710, 1122, 852),
}
# claws that open and close: the wrist and the spiked drill between the jaws stay as the claw's base, and the rest is split into
# its two jaws by the line from the hinge along the way the mouth opens. hinge and opening direction in sheet px.
CLAWS = {
    'clawBL': {'hinge': (172, 752), 'dir': (-1, 0.12), 'base': [[(150, 725), (206, 725), (206, 778), (150, 778)], [(92, 752), (150, 748), (152, 790), (98, 815)]]},
    'clawFR': {'hinge': (845, 800), 'dir': (-1, 0), 'base': [[(840, 752), (906, 752), (906, 815), (840, 815)], [(752, 778), (818, 778), (822, 806), (760, 816)]]},
    'clawTR': {'hinge': (1040, 350), 'dir': (0.2, -1), 'base': [[(1015, 335), (1075, 335), (1075, 378), (1015, 378)], [(1030, 290), (1080, 300), (1075, 335), (1035, 335)]]},
    'clawBR': {'hinge': (1075, 760), 'dir': (-0.6, 0.8), 'base': [[(1050, 706), (1126, 706), (1126, 760), (1075, 772), (1050, 745)], [(1030, 775), (1082, 772), (1080, 825), (1030, 825)]]},
}
# the generic segment: the section of the raised right arm between two rings, from (base) to (end), this half-width either side
SEG = {'base': (1013, 457), 'end': (1037, 382), 'half': 30}


def figure_mask(rgb):
    """What is drawing, not paper or pencil shadow: anything not near-white, minus pale grey (the hatched shadow), holes filled."""
    a = rgb.astype(int)
    mean, sat = a.mean(2), a.max(2) - a.min(2)
    ink = (a.min(2) < 228) | (sat > 30)
    shadow = (sat < 34) & (mean > 150)
    m = ndimage.binary_fill_holes(ndimage.binary_closing(ink & ~shadow, iterations=1))
    m &= ~(a.min(2) > 238)  # paper showing through a hole (inside the chain links), which filling the holes covered over
    return ndimage.binary_opening(m, iterations=1)


def poly(shape, pts):
    im = Image.new('L', (shape[1], shape[0]), 0)
    ImageDraw.Draw(im).polygon(pts, fill=255)
    return np.array(im) > 0


def biggest(m, keep=0.02):
    """The main piece and anything at least `keep` of its size (drops floating debris and specks)."""
    lab, n = ndimage.label(m)
    if n <= 1:
        return m
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    return np.isin(lab, 1 + np.nonzero(sizes >= sizes.max() * keep)[0])


def save(name, rgb, m, meta, extra=None, alpha=None):
    ys, xs = np.nonzero(m)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    img = Image.fromarray(rgb[y0:y1, x0:x1]).convert('RGBA')
    a = m * 255 if alpha is None else alpha * m
    img.putalpha(Image.fromarray(a[y0:y1, x0:x1].astype(np.uint8)))
    img.save(OUT / 'images' / f'{name}.png')
    meta[name] = {'x': int(x0), 'y': int(y0), 'w': int(x1 - x0), 'h': int(y1 - y0), **(extra or {})}


def main():
    rgb = np.array(Image.open(SHEET).convert('RGB'))
    fig = figure_mask(rgb)
    (OUT / 'images').mkdir(parents=True, exist_ok=True)
    meta, seg_preview = {}, np.zeros((*fig.shape, 4), np.uint8)
    cols = [(230, 80, 80), (80, 200, 90), (80, 120, 230), (230, 200, 60), (200, 90, 220), (60, 210, 210)]
    mantle = biggest(fig & poly(fig.shape, MANTLE))
    skirt = biggest(fig & poly(fig.shape, SKIRT) & ~mantle)
    save('mantle', rgb, mantle, meta, {'pivot': [612, 462]})
    # where the skirt is cut across the drawn tentacle roots, its edge fades out over a few px into the tentacles underneath
    inside = poly(fig.shape, SKIRT)
    fade = np.clip(ndimage.distance_transform_edt(inside) / 14, 0, 1)
    save('skirt', rgb, skirt, meta, {'pivot': [600, 630]}, alpha=(fade * 255))
    seg_preview[mantle] = (*cols[0], 150)
    seg_preview[skirt] = (*cols[1], 150)
    for i, (name, (x0, y0, x1, y1)) in enumerate(PIECES.items()):
        box = np.zeros_like(fig)
        box[y0:y1, x0:x1] = True
        m = biggest(fig & box & ~mantle & ~skirt, keep=0.05)
        if name in CLAWS:
            c = CLAWS[name]
            base = np.zeros_like(fig)
            for pts in c['base']:
                base |= poly(fig.shape, pts)
            base &= m
            yy, xx = np.mgrid[0:fig.shape[0], 0:fig.shape[1]]
            (hx, hy), (dx, dy) = c['hinge'], c['dir']
            side = dx * (yy - hy) - dy * (xx - hx) > 0  # which side of the opening line (sheet axes, y down)
            jaws = m & ~base
            save(name, rgb, base, meta, {'hinge': list(c['hinge']), 'dir': list(c['dir'])})
            save(name + 'A', rgb, biggest(jaws & side, keep=0.2), meta)
            save(name + 'B', rgb, biggest(jaws & ~side, keep=0.2), meta)
            seg_preview[base] = (*cols[(i + 2) % len(cols)], 150)
            seg_preview[jaws & side] = (255, 255, 255, 150)
            seg_preview[jaws & ~side] = (20, 20, 20, 150)
            continue
        save(name, rgb, m, meta)
        seg_preview[m] = (*cols[(i + 2) % len(cols)], 150)
    # the segment, laid flat: x runs from its base ring to its end ring, y across it
    (bx, by), (ex, ey), half = SEG['base'], SEG['end'], SEG['half']
    L = float(np.hypot(ex - bx, ey - by))
    ux, uy = (ex - bx) / L, (ey - by) / L  # along
    vx, vy = -uy, ux  # across
    W, H = int(round(L)), 2 * half
    # PIL's affine maps each output pixel (x, y) to the source point (a x + b y + c, d x + e y + f)
    coeffs = (ux, vx, bx - vx * half, uy, vy, by - vy * half)
    flat = Image.fromarray(rgb).transform((W, H), Image.AFFINE, coeffs, resample=Image.BICUBIC)
    fmask = Image.fromarray((fig * 255).astype(np.uint8)).transform((W, H), Image.AFFINE, coeffs, resample=Image.BILINEAR)
    fm = biggest(np.array(fmask) > 127)
    seg = flat.convert('RGBA')
    seg.putalpha(Image.fromarray((fm * 255).astype(np.uint8)))
    seg.save(OUT / 'images' / 'seg.png')
    meta['seg'] = {'w': W, 'h': H}
    # the eye shutters, from the first Kraken drawing (this one only draws them open)
    for k in ('eyesShut', 'eyesShut2'):
        shutil.copyfile(ROOT / f'art-src/spine/kraken/images/{k}.png', OUT / 'images' / f'{k}.png')
        meta[k] = {'w': Image.open(OUT / 'images' / f'{k}.png').width, 'h': Image.open(OUT / 'images' / f'{k}.png').height}
    prev = Image.fromarray(rgb).convert('RGBA')
    prev.alpha_composite(Image.fromarray(seg_preview))
    prev.save(OUT / 'cutout-parts.png')
    (OUT / 'parts.json').write_text(json.dumps(meta, indent=1))
    print(f'wrote {len(meta)} pieces to {OUT}')


if __name__ == '__main__':
    main()
