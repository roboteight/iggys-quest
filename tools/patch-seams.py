"""Patches the seams between a boss's rig parts, so no gap opens at a joint when the parts turn.

  python tools/patch-seams.py <boss> [...]       (after the cut: boss-cut.py, gloom-cut.py or enforcer-legs.py)

Spine Essential has no meshes, so a joint can't bend: two pictures meet at a straight cut, and turning either one opens a
wedge-shaped gap. For each joint listed in SEAMS, the part drawn BEHIND is painted on under the part in FRONT, inside a disc
round the joint: its own nearest colours, blurred and darkened a little, so a turned joint shows metal in shadow, not a hole.
The patch sits under the front part, so nothing changes until the joint moves. Updates art-src/spine/<boss>/images/<part>.png
and the part's box in parts.json (the pivots stay put). Running it again changes nothing.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent

# boss -> [(part behind, part in front, part whose pivot is the joint, disc radius in sheet px)]
SEAMS = {
    'warden': [
        ('footL', 'shinL', 'footL', 34), ('footR', 'shinR', 'footR', 34), ('shinL', 'thighL', 'shinL', 44), ('shinR', 'thighR', 'shinR', 44),
        ('thighL', 'pelvis', 'thighL', 44), ('thighR', 'pelvis', 'thighR', 44), ('pelvis', 'rest', 'rest', 70), ('head', 'rest', 'head', 34),
        ('upperL', 'rest', 'upperL', 44), ('upperR', 'rest', 'upperR', 44), ('upperL', 'foreL', 'foreL', 40), ('upperR', 'foreR', 'foreR', 40),
    ],
    'diver': [
        ('footL', 'shinL', 'footL', 40), ('footR', 'shinR', 'footR', 40), ('thighL', 'shinL', 'shinL', 40), ('thighR', 'shinR', 'shinR', 40),
        ('thighR', 'rest', 'thighR', 44), ('rest', 'thighL', 'thighL', 44), ('clawArm', 'rest', 'clawArm', 40), ('rest', 'gunArm', 'gunArm', 44),
    ],
    'gloom': [
        ('footL', 'shinL', 'footL', 36), ('footR', 'shinR', 'footR', 36), ('thighL', 'shinL', 'shinL', 36), ('thighR', 'shinR', 'shinR', 36),
        ('thighR', 'body', 'thighR', 40), ('body', 'thighL', 'thighL', 40), ('body', 'cannonUpper', 'cannonUpper', 44),
        ('cannonUpper', 'cannonFore', 'cannonFore', 40), ('keyUpper', 'body', 'keyUpper', 36), ('keyUpper', 'keyFore', 'keyFore', 36),
    ],
    'kraken': [
        ('rest', 'mantle', 'mantle', 90), ('tL1', 'rest', 'tL1', 40), ('tL2', 'tL1', 'tL2', 36), ('tL3', 'tL2', 'tL3', 32),
        ('tR1', 'rest', 'tR1', 40), ('tR2', 'tR1', 'tR2', 36), ('tR3', 'tR2', 'tR3', 32), ('curlR', 'rest', 'curlR', 30),
        ('rest', 'tentW', 'tentW', 40),
    ],
    'kraken2': [('skirt', 'mantle', 'mantle', 120)],
    **{f'collector{n}': [('armL', 'rest', 'armL', 44), ('armR', 'rest', 'armR', 44), ('legL', 'rest', 'legL', 46), ('legR', 'rest', 'legR', 46), ('rest', 'head', 'head', 34)] for n in range(1, 6)},
    'enforcer': [
        ('footL', 'shinL', 'footL', 40), ('footR', 'shinR', 'footR', 40), ('shinL', 'upperL', 'shinL', 46), ('shinR', 'upperR', 'shinR', 46),
        ('upperL', 'body', 'upperL', 44), ('upperR', 'body', 'upperR', 44), ('body', 'shoulderL', 'shoulderL', 40),
        ('body', 'shoulderR', 'shoulderR', 40), ('shoulderL', 'armL', 'armL', 40), ('shoulderR', 'armR', 'armR', 40),
    ],
}


def load(boss):
    path = ROOT / f'art-src/spine/{boss}/parts.json'
    data = json.loads(path.read_text())
    return path, data, (data['parts'] if 'parts' in data else data)


def patch(boss):
    path, data, parts = load(boss)
    imgs = {k: np.array(Image.open(ROOT / f'art-src/spine/{boss}/images/{k}.png').convert('RGBA')) for k in parts if 'place' not in parts[k] and 'x' in parts[k]}
    done = 0
    for back, front, joint, r in SEAMS[boss]:
        B, F, mb, mf = imgs[back], imgs[front], parts[back], parts[front]
        jx, jy = parts[joint]['pivot']
        # the patch's area, in sheet px: the front part (and a hair round it) inside the disc, where the back part has nothing
        x0, y0 = min(mb['x'], int(jx - r)), min(mb['y'], int(jy - r))
        x1, y1 = max(mb['x'] + mb['w'], int(jx + r) + 1), max(mb['y'] + mb['h'], int(jy + r) + 1)
        W, H = x1 - x0, y1 - y0
        canvas = np.zeros((H, W, 4), np.uint8)
        canvas[mb['y'] - y0:mb['y'] - y0 + mb['h'], mb['x'] - x0:mb['x'] - x0 + mb['w']] = B
        front_a = np.zeros((H, W), bool)
        fx0, fy0 = mf['x'] - x0, mf['y'] - y0
        sx0, sy0, sx1, sy1 = max(fx0, 0), max(fy0, 0), min(fx0 + mf['w'], W), min(fy0 + mf['h'], H)
        if sx1 > sx0 and sy1 > sy0:
            front_a[sy0:sy1, sx0:sx1] = F[sy0 - fy0:sy1 - fy0, sx0 - fx0:sx1 - fx0, 3] > 0
        yy, xx = np.mgrid[0:H, 0:W]
        disc = (xx + x0 - jx) ** 2 + (yy + y0 - jy) ** 2 <= r * r
        have = canvas[..., 3] > 0
        area = disc & ndimage.binary_dilation(front_a, iterations=2) & ~have
        if not area.any() or not have.any():
            continue
        _, (iy, ix) = ndimage.distance_transform_edt(~have, return_indices=True)
        fill = canvas[iy, ix, :3].astype(float)
        soft = np.stack([ndimage.gaussian_filter(fill[..., c], 4) for c in range(3)], -1) * 0.82
        canvas[area, :3] = soft[area].astype(np.uint8)
        canvas[area, 3] = 255
        ys, xs = np.nonzero(canvas[..., 3])
        cx0, cy0, cx1, cy1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        imgs[back] = canvas[cy0:cy1, cx0:cx1]
        mb.update({'x': int(x0 + cx0), 'y': int(y0 + cy0), 'w': int(cx1 - cx0), 'h': int(cy1 - cy0)})
        done += 1
    for k, a in imgs.items():
        Image.fromarray(a).save(ROOT / f'art-src/spine/{boss}/images/{k}.png')
    path.write_text(json.dumps(data, indent=1))
    print(f'{boss}: patched {done} of {len(SEAMS[boss])} joints')


if __name__ == '__main__':
    for b in sys.argv[1:] or list(SEAMS):
        patch(b)
