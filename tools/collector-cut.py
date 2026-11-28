"""Cuts the Collector's five suits off his overview sheet (art-src/bosses/collector/TheCollector.webp, from
Desktop/Iggys Quest/Boses/) into one picture each, for the Portal Run's boss: public/foes/collector-<1..5>.png, each scaled
to the height it stands in the game (he grows with every suit), mirrored so he faces Iggy the way the game turns its bosses.

  python tools/collector-cut.py      (needs Pillow, NumPy and SciPy, from the project .venv)

The single-suit sheets (TheCollector-suit-<n>.webp) have painted backgrounds, so the overview sheet, on plain paper, is cut,
except for Scrap Heap, redrawn on his own sheet, which is cut from that the way tools/boss-cut.py cuts it for his rig.
"""
import importlib.util
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('iggy_cut', ROOT / 'tools/iggy-cut.py')
iggy_cut = importlib.util.module_from_spec(spec)
spec.loader.exec_module(iggy_cut)

SHEET = ROOT / 'art-src/bosses/collector/TheCollector.webp'
# suit -> (box round the figure, boxes to clear inside it (the labels and their arrows), height in the game in px, mirror?)
SUITS = {
    1: ((92, 52, 408, 438), [], 190, True),
    2: ((760, 52, 1136, 446), [(690, 118, 848, 210)], 214, True),
    3: ((428, 206, 802, 598), [], 222, True),
    4: ((52, 436, 604, 864), [(392, 756, 576, 836)], 232, True),
    5: ((698, 436, 1152, 874), [(744, 790, 906, 866)], 246, True),
}


def main():
    rgb = np.array(Image.open(SHEET).convert('RGB'))
    for n, ((x0, y0, x1, y1), clear, height, mirror) in SUITS.items():
        sub = rgb[y0:y1, x0:x1]
        m = iggy_cut.figure_mask(sub, (x0, y0, x1, y1), 10**6, light_min=150, flat_max=55, pocket=2.0)
        if n == 1:
            # Scrap Heap was redrawn on his own sheet (painted background): cut as boss-cut.py cuts it for his rig
            spec2 = importlib.util.spec_from_file_location('boss_cut', ROOT / 'tools/boss-cut.py')
            bc = importlib.util.module_from_spec(spec2)
            spec2.loader.exec_module(bc)
            cfg = bc.BOSSES['collector1']
            xs, ys = [p[0] for p in cfg['main']], [p[1] for p in cfg['main']]
            x0, y0, x1, y1 = min(xs), min(ys), max(xs), max(ys)
            own = np.array(Image.open(ROOT / 'art-src/bosses/collector/TheCollector-suit-1.webp').convert('RGB'))
            sub = own[y0:y1, x0:x1]
            m = bc.painted_mask(own, (x0, y0, x1, y1), cfg['painted']['force_bg'])
        for cx0, cy0, cx1, cy1 in clear:
            m[max(cy0 - y0, 0):max(cy1 - y0, 0), max(cx0 - x0, 0):max(cx1 - x0, 0)] = False
        # the figure and anything big attached to it (drops the smoke wisps, sparks and specks floating free)
        lab, k = ndimage.label(m)
        if k > 1:
            sizes = ndimage.sum(m, lab, range(1, k + 1))
            m = np.isin(lab, 1 + np.nonzero(sizes >= sizes.max() * 0.04)[0])
        ys, xs = np.nonzero(m)
        bx0, by0, bx1, by1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        img = Image.fromarray(sub[by0:by1, bx0:bx1]).convert('RGBA')
        img.putalpha(Image.fromarray((m[by0:by1, bx0:bx1] * 255).astype(np.uint8)))
        if mirror:
            img = img.transpose(Image.FLIP_LEFT_RIGHT)
        w = round(img.width * height / img.height)
        img = img.resize((w, height), Image.LANCZOS)
        img.save(ROOT / f'public/foes/collector-{n}.png')
        print(f'suit {n}: {img.size}')


if __name__ == '__main__':
    main()
