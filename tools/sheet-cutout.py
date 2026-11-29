"""Cut the main figure out of a concept sheet, full size, for the landing page's composed scenes.

  .venv/bin/python tools/sheet-cutout.py <sheet.webp> <out.webp> [--keep N] [--height H]

The paper is the light, unsaturated colour flood-filled in from the edges (the ink outline stops it). Of what is left, the
largest shape is the main drawing; with --keep N the N largest are kept (a figure drawn in pieces). Small holes are filled,
the pale rim is trimmed so no paper fringes the edge, and the result is cropped and saved as a transparent WebP, shrunk to
--height pixels tall if given.
"""
import argparse

import numpy as np
from PIL import Image
from scipy import ndimage

ap = argparse.ArgumentParser()
ap.add_argument('src')
ap.add_argument('out')
ap.add_argument('--keep', type=int, default=1)
ap.add_argument('--height', type=int, default=0)
ap.add_argument('--sat', type=float, default=0.2, help='how colourful paper may be (aged, yellowed paper needs more)')
ap.add_argument('--paper', type=float, default=0.80, help='how light (0-1) a pixel must be to count as paper')
a = ap.parse_args()

img = Image.open(a.src).convert('RGB')
rgb = np.asarray(img).astype(np.float32) / 255
mx, mn = rgb.max(2), rgb.min(2)
grey = (mx - mn) < a.sat
# paper = the paper-coloured pixels joined to the sheet's edges (aged, darker paper at the edges counts too: the ink
# outline is far darker, so it still stops the fill), plus any big patch of clean paper the figure encloses (between
# the legs, round a label)
lab, _ = ndimage.label(grey & (mx > a.paper - 0.25))
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
paper = np.isin(lab, list(edge))
# (a torn sheet on a dark backing never touches the edge with paper: its paper is the biggest pale patch)
if lab.max():
    ls = ndimage.sum(lab > 0, lab, range(1, lab.max() + 1))
    paper |= lab == int(np.argmax(ls)) + 1
clean = grey & (mx > a.paper)
cl, cn = ndimage.label(clean)
if cn:
    cs = ndimage.sum(clean, cl, range(1, cn + 1))
    paper |= np.isin(cl, np.where(cs > clean.size * 0.0025)[0] + 1)
fig = ~paper
fig = ndimage.binary_opening(fig, iterations=1)
lab, n = ndimage.label(fig)
if n == 0:
    raise SystemExit('nothing found')
sizes = ndimage.sum(fig, lab, range(1, n + 1))
keep = np.argsort(sizes)[::-1][: a.keep] + 1
fig = np.isin(lab, keep)
# fill small holes (rivets, highlights) but leave big gaps (between legs) open
holes = ndimage.binary_fill_holes(fig) & ~fig
hl, hn = ndimage.label(holes)
if hn:
    hs = ndimage.sum(holes, hl, range(1, hn + 1))
    small = np.isin(hl, np.where(hs < fig.sum() * 0.004)[0] + 1)
    fig |= small
fig = ndimage.binary_erosion(fig, iterations=1)
alpha = ndimage.gaussian_filter(fig.astype(np.float32), 0.6)
ys, xs = np.where(fig)
y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
rgba = np.dstack([np.asarray(img), (alpha * 255).clip(0, 255).astype(np.uint8)])[y0:y1, x0:x1]
out = Image.fromarray(rgba, 'RGBA')
if a.height and out.height > a.height:
    out = out.resize((round(out.width * a.height / out.height), a.height), Image.LANCZOS)
out.save(a.out, 'WEBP', quality=88, method=6)
print(a.out, out.size)
