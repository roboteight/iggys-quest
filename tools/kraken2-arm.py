"""Builds the clawed tentacle the Brass Kraken thrusts up at Iggy from below (public/foes/kraken-arm.png; the game turns it over): its riveted segment
(art-src/spine/kraken2/images/seg.png, made by tools/kraken2-cut.py) stood on end and stacked, widening a little towards the
top, with the claw from the drawing's lower right arm on the end, opening downwards.

  python tools/kraken2-arm.py

Also cuts the torpedo floating beside him in the drawing and turns it to point right, propeller at the back, for the shots he
fires: public/foes/kraken-torpedo.png.
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / 'art-src/spine/kraken2/images'
SHEET = ROOT / 'art-src/bosses/brass-kraken-2.webp'
N, WIDE, NARROW, STEP = 6, 66, 50, 46  # segments, their width at the top and at the claw (px), and how far apart


def main():
    seg = Image.open(IMG / 'seg.png').rotate(90, expand=True)  # base ring at the bottom, pointing up
    # the claw as drawn (base and both jaws together), from its own pieces
    parts = [Image.open(IMG / f'clawBR{s}.png') for s in ('A', 'B', '')]
    import json
    meta = json.loads((ROOT / 'art-src/spine/kraken2/parts.json').read_text())
    boxes = [meta[f'clawBR{s}'] for s in ('A', 'B', '')]
    x0, y0 = min(b['x'] for b in boxes), min(b['y'] for b in boxes)
    x1, y1 = max(b['x'] + b['w'] for b in boxes), max(b['y'] + b['h'] for b in boxes)
    claw = Image.new('RGBA', (x1 - x0, y1 - y0))
    for p, b in zip(parts, boxes):
        claw.alpha_composite(p, (b['x'] - x0, b['y'] - y0))
    claw = claw.rotate(-35, expand=True, resample=Image.BICUBIC)  # (drawn opening down and to the left: stood straight)
    claw = claw.crop(claw.getbbox())
    H = STEP * N + claw.height
    W_ = max(WIDE + 30, claw.width)
    out = Image.new('RGBA', (W_, H))
    for i in range(N):  # top first, so each lower segment's ring sits over the one above
        w = round(WIDE + (NARROW - WIDE) * i / (N - 1))
        s = seg.resize((round(seg.width * w / 46), round(STEP * 1.35)), Image.LANCZOS)
        out.alpha_composite(s, ((W_ - s.width) // 2, i * STEP))
    out.alpha_composite(claw, ((W_ - claw.width) // 2, STEP * N - 10))
    out = out.crop(out.getbbox())
    out.save(ROOT / 'public/foes/kraken-arm.png')
    print('wrote public/foes/kraken-arm.png', out.size, np.array(out)[..., 3].mean() > 0)


def torpedo():
    import importlib.util
    spec = importlib.util.spec_from_file_location('kraken2_cut', ROOT / 'tools/kraken2-cut.py')
    cut = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cut)
    rgb = np.array(Image.open(SHEET).convert('RGB'))
    x0, y0, x1, y1 = 884, 280, 976, 414
    box = np.zeros(rgb.shape[:2], bool)
    box[y0:y1, x0:x1] = True
    m = cut.biggest(cut.figure_mask(rgb) & box, keep=0.5)
    ys, xs = np.nonzero(m)
    bx0, by0, bx1, by1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    img = Image.fromarray(rgb[by0:by1, bx0:bx1]).convert('RGBA')
    img.putalpha(Image.fromarray((m[by0:by1, bx0:bx1] * 255).astype(np.uint8)))
    tail, nose = (902, 402), (952, 297)  # the caged propeller and the horned nose, in sheet px
    a = np.degrees(np.arctan2(tail[1] - nose[1], nose[0] - tail[0]))  # how far above level it points
    out = img.rotate(-a, expand=True, resample=Image.BICUBIC)
    out = out.crop(out.getbbox())
    out.save(ROOT / 'public/foes/kraken-torpedo.png')
    print('wrote public/foes/kraken-torpedo.png', out.size)


if __name__ == '__main__':
    main()
    torpedo()
