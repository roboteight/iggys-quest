"""Clear paper left inside cut-outs: flat, warm, near-white patches (metal highlights are greener and grainier).

  .venv/bin/python tools/cutout-depaper.py public/art/cut <out_dir> 25 enforcer-nine deep-diver ...
(min_area 25 px; writes <out_dir>/<name>.webp)"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage
src, out, minA, names = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4:]
for n in names:
    im = Image.open(f'{src}/{n}.webp').convert('RGBA'); a = np.asarray(im).astype(np.float32)
    rgb = a[..., :3]; mx, mn = rgb.max(2), rgb.min(2)
    pale = (mx > 205) & (mx - mn < 45) & (a[..., 3] > 0)
    lab, k = ndimage.label(pale)
    idx = np.arange(1, k + 1)
    sz = ndimage.sum(pale, lab, idx)
    mean = np.stack([ndimage.mean(rgb[..., c], lab, idx) for c in range(3)], 1)
    std = np.stack([ndimage.standard_deviation(rgb[..., c], lab, idx) for c in range(3)], 1)
    paper = (sz >= minA) & (mean[:, 0] >= 228) & (mean[:, 0] < 251) & (mean[:, 0] - mean[:, 1] > 4) & (mean[:, 0] - mean[:, 2] > 8) & (std.max(1) < 11.5)
    big = np.isin(lab, idx[paper])
    fringe = (mx > 170) & (mx - mn < 60)
    grown = big | (ndimage.binary_dilation(big, iterations=3) & fringe)
    al = np.minimum(a[..., 3] / 255, 1 - ndimage.gaussian_filter(grown.astype(np.float32), 0.7))
    a[..., 3] = al * 255
    Image.fromarray(a.astype(np.uint8)).save(f'{out}/{n}.webp', quality=90, method=6)
    print(n, int(paper.sum()), 'patches,', int(big.sum()), 'px')
