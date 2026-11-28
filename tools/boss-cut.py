"""Cuts the level 8 to 12 bosses (art-src/bosses/<boss>.webp, landscape sheets) into rig parts.

  python tools/boss-cut.py [boss...]     (needs Pillow, NumPy and SciPy, like tools/iggy-cut.py, whose paper removal it reuses)

Each boss is its main drawing split into a few parts, plus pieces from the sheet's separate drawings (a spinning wheel or rotor,
an open hatch, the eyes shut) that the rig swaps in or moves. Writes art-src/spine/<boss>/images/<part>.png and parts.json
(box and pivot in sheet pixels), and cutout-parts.png (each part tinted) to check the cut lines.

A part is (polygon or box, pivot). Parts taken from the main drawing are cut in order, each taking its pixels first; 'rest' is
whatever the main drawing has left. A part with 'place' is a separate drawing: it is drawn where 'place' says on the sheet
(its pivot lands on that point, scaled by 'scale'), so the rig can lay it over the main drawing.
"""
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('iggy_cut', ROOT / 'tools/iggy-cut.py')
iggy_cut = importlib.util.module_from_spec(spec)
spec.loader.exec_module(iggy_cut)


def box(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


BOSSES = {
    # the level 4 to 7 bosses (portrait sheets, each drawn facing right or front-on)
    'diver': {
        'main': box(38, 95, 738, 918),
        'parts': {
            'gunArm': ([(38, 330), (242, 330), (252, 420), (302, 470), (408, 598), (384, 628), (290, 604), (150, 562), (38, 504)], (215, 342)),
            'clawArm': ([(470, 400), (562, 400), (652, 458), (738, 458), (738, 578), (560, 524), (470, 474)], (492, 432)),
            # each leg in three, like Enforcer Nine's: thigh and knee, shin (with the hock spring), boot
            'footL': ([(110, 834), (330, 834), (330, 912), (110, 912)], (215, 836)),
            'footR': ([(384, 790), (520, 790), (525, 766), (608, 766), (608, 845), (384, 845)], (470, 792)),
            'shinL': ([(110, 648), (352, 648), (352, 834), (110, 834)], (240, 652)),
            'shinR': ([(380, 645), (600, 645), (600, 766), (525, 766), (520, 790), (384, 790)], (470, 648)),
            'thighL': ([(130, 604), (340, 604), (352, 648), (110, 648)], (250, 612)),
            'thighR': ([(392, 604), (590, 604), (600, 645), (380, 645)], (482, 612)),
            'rest': (None, (360, 880)),
        },
        'feet': (360, 880),
        'clean': 1500,  # (each part's own paper removal differs a little, which leaves slivers along the new cuts)
    },
    'nwarden': {
        'main': box(55, 40, 738, 822),
        'parts': {
            'gunArm': ([(55, 360), (252, 360), (262, 452), (342, 598), (342, 642), (252, 642), (55, 562)], (232, 382)),
            'clawArm': ([(470, 420), (738, 420), (738, 582), (560, 542), (470, 482)], (502, 442)),
            'rest': (None, (322, 812)),
        },
        'feet': (322, 812),
    },
    'spore': {
        'main': box(38, 52, 748, 962),
        'parts': {
            'cap': ([(138, 52), (545, 52), (545, 318), (138, 318)], (342, 318)),
            'gunArm': ([(38, 362), (262, 362), (282, 470), (38, 482)], (262, 392)),
            'clawArm': ([(450, 362), (562, 362), (722, 478), (722, 582), (560, 542), (450, 442)], (472, 392)),
            'legL': ([(128, 580), (300, 580), (276, 962), (38, 962), (58, 800)], (285, 600)),
            'legR': ([(478, 560), (662, 560), (748, 800), (748, 962), (498, 962)], (500, 590)),
            'rest': (None, (392, 940)),
        },
        'feet': (392, 940),
        'mask': dict(light_min=150, flat_max=55, pocket=3.2),
        'clear_bright': [(236, 600, 330, 945)],  # paper showing between its near leg and the rear one
    },
    'marshal': {
        'main': box(28, 118, 732, 722),
        'parts': {
            'cannon': ([(388, 338), (682, 338), (682, 422), (388, 422)], (432, 380)),
            'clawArm': ([(560, 418), (732, 418), (732, 542), (560, 522)], (580, 470)),
            'head': ([(272, 138), (425, 138), (425, 292), (272, 292)], (352, 290)),
            'rest': (None, (380, 700)),
        },
        'feet': (380, 700),
    },
    # level 3's Dust Scorpion (a portrait sheet, drawn facing right): the tail, both pincer arms and the rest
    'scorpion': {
        'main': box(55, 110, 742, 762),
        'parts': {
            'tail': ([(170, 110), (470, 110), (470, 292), (352, 292), (346, 258), (280, 258), (272, 342), (198, 342), (170, 300)], (238, 330)),
            'clawNear': ([(236, 532), (320, 532), (366, 572), (430, 640), (536, 640), (536, 762), (300, 762), (240, 622)], (292, 560)),
            'clawFar': ([(545, 418), (742, 418), (742, 652), (612, 652), (545, 502)], (575, 452)),
            'rest': (None, (430, 740)),
        },
        'feet': (430, 740),
        'mask': dict(light_min=168, flat_max=80, pocket=2.0),  # the tan dust clouds round its legs count as paper
        'dust_y': 470,  # below this, light tan is the dust it kicks up, not the machine
    },
    'icebreaker': {
        'main': box(215, 70, 802, 652),
        'parts': {
            'prow': (box(282, 488, 452, 640), (395, 520)),
            'turret': (box(300, 228, 405, 280), (372, 262)),
            'rest': (None, (510, 640)),
            'hatchOpen': (box(893, 378, 992, 502), (942, 440), {'place': (612, 405), 'scale': 1.15}),
        },
        'feet': (510, 640),
    },
    'dredger': {
        'main': box(100, 45, 870, 640),
        'parts': {
            # the arm's end plate and hub cap, in front of the wheel: it stays still while the wheel turns behind it
            'armFront': ([(238, 442), (262, 436), (300, 425), (348, 405), (348, 500), (300, 498), (262, 490), (238, 484)], (300, 465)),
            # the wheel as the body draws it: cut out of the body, and replaced in the rig by the spinning one below
            'wheel': ([(100, 330), (330, 330), (348, 420), (340, 600), (100, 600)], (222, 468)),
            'rest': (None, (560, 620)),
            'engineHot': (box(852, 328, 975, 480), (913, 404), {'place': (742, 377), 'scale': 0.82}),
            # the sheet's separate, front-on drawing of the wheel, laid over the hub to spin (the rig squashes it to the angle)
            'spinWheel': (box(62, 78, 262, 278), (162, 176), {'place': (232, 465), 'scale': 1.39}),
        },
        'feet': (560, 625),
    },
    'warden': {
        'main': box(262, 52, 802, 712),
        'parts': {
            # front-on: head on the neck, two-piece arms (upper arm under the pauldron, turbine forearm from the elbow hinge),
            # and legs in three (thigh with its knee pad, shin, boot) under a separate pelvis, so it can stomp and crouch
            'head': ([(490, 76), (556, 76), (560, 150), (486, 150)], (523, 146)),
            'foreL': (box(262, 352, 402, 522), (335, 352)),
            'foreR': ([(634, 344), (722, 344), (802, 378), (802, 512), (634, 512)], (672, 346)),
            'upperL': (box(262, 255, 402, 352), (360, 282)),
            'upperR': (box(634, 255, 802, 344), (664, 284)),
            'footL': (box(366, 660, 482, 712), (428, 664)),
            'footR': (box(546, 656, 684, 712), (612, 660)),
            'shinL': (box(366, 566, 496, 660), (432, 568)),
            'shinR': (box(546, 562, 674, 656), (612, 564)),
            'thighL': ([(392, 398), (455, 398), (464, 420), (488, 440), (492, 566), (392, 566)], (440, 408)),
            'thighR': ([(552, 440), (574, 416), (584, 398), (648, 398), (664, 562), (546, 562)], (602, 408)),
            'pelvis': (box(440, 372, 604, 478), (522, 392)),
            'rest': (None, (522, 388)),
            'rotor': (box(58, 338, 238, 505), (148, 420), {'place': (543, 260), 'scale': 0.98}),
            'motor': (box(800, 325, 965, 505), (875, 415), {'place': (543, 260), 'scale': 1.05}),
        },
        'feet': (532, 704),
        'clean': True,
    },
    'kraken': {
        'main': box(60, 70, 822, 738),
        'parts': {
            # an octopus: the mantle (head) apart from its skirt of tentacles, the two big tentacles each a chain of three
            # segments (base to tip) that a wave runs down, a small curl and the tentacle lying in the water at the front left
            'mantle': ([(380, 70), (730, 70), (730, 300), (662, 300), (662, 482), (638, 482), (638, 392), (380, 392)], (545, 392)),
            'curlR': ([(618, 448), (690, 448), (690, 516), (618, 516)], (662, 512)),
            'tR3': ([(668, 360), (785, 360), (762, 444), (668, 444)], (694, 442)),
            'tR2': ([(668, 444), (762, 444), (772, 502), (690, 502)], (712, 500)),
            'tR1': ([(690, 502), (772, 502), (790, 592), (690, 592)], (724, 588)),
            'tL3': ([(60, 378), (152, 378), (152, 505), (60, 505)], (150, 436)),
            'tL2': ([(152, 378), (242, 378), (242, 482), (152, 482)], (240, 424)),
            'tL1': ([(242, 372), (334, 372), (334, 492), (242, 492)], (326, 462)),
            'tentW': ([(198, 492), (334, 492), (334, 582), (198, 582)], (326, 512)),
            'rest': (None, (470, 700)),
            'tentacle': ([(758, 428), (985, 428), (985, 560), (955, 720), (820, 722), (790, 560), (758, 520)], (790, 450), {'place': (300, 470), 'scale': 1.0}),
            'eyesShut': (box(742, 72, 852, 182), (797, 127), {'place': (537, 307), 'scale': 0.62}),
            'eyesShut2': (box(742, 72, 852, 182), (797, 127), {'place': (418, 290), 'scale': 0.5}),
        },
        'feet': (470, 700),
        'clean': 1500,
    },
    # The Collector, the Portal Run's boss: his five suits off his overview sheet (art-src/bosses/collector/TheCollector.webp).
    # Each is cut into head, two arms (with whatever they carry), two legs and the body, front-on; the labels are erased.
    # Scrap Heap, from his own sheet (TheCollector-suit-1.webp: redrawn without the bat, on a painted background)
    'collector1': {
        'main': box(350, 135, 890, 772),
        # (the gap between his legs, traced along their inside edges; the floor by each foot; the smoke over his pipe)
        'painted': {'force_bg': [[(565, 560), (600, 552), (640, 556), (668, 600), (684, 620), (690, 650), (690, 680), (680, 700), (676, 752),
                                  (505, 752), (505, 700), (515, 680), (523, 655), (533, 630), (540, 600), (550, 575)],
                                 [(350, 712), (446, 712), (446, 772), (350, 772)], [(796, 700), (890, 700), (890, 772), (796, 772)],
                                 [(430, 135), (500, 135), (500, 152), (430, 152)]]},
        'parts': {
            'head': (box(583, 148, 702, 268), (640, 266)),
            'armL': ([(352, 360), (472, 360), (478, 470), (462, 560), (472, 652), (352, 652)], (430, 372)),
            'armR': ([(745, 360), (862, 360), (868, 642), (778, 642), (772, 540), (745, 520)], (775, 372)),  # (not his right knee pad)
            'legL': ([(444, 540), (602, 540), (602, 772), (418, 772)], (530, 548)),
            'legR': ([(630, 520), (782, 520), (792, 772), (640, 772)], (700, 528)),
            'rest': (None, (610, 764)),
        },
        'feet': (610, 764), 'clean': 1500,
    },
    'collector2': {
        'main': box(760, 52, 1136, 446),
        'erase': [(690, 118, 848, 210)],
        'parts': {
            'head': (box(928, 90, 998, 158), (962, 156)),
            'armL': ([(760, 192), (905, 192), (905, 240), (885, 300), (862, 384), (760, 384)], (885, 200)),
            'armR': ([(1048, 196), (1132, 196), (1132, 362), (1058, 362), (1046, 280)], (1075, 202)),
            'legL': ([(848, 315), (946, 315), (946, 444), (842, 444)], (900, 318)),
            'legR': ([(990, 312), (1092, 312), (1097, 444), (990, 444)], (1035, 316)),
            'rest': (None, (970, 440)),
        },
        'feet': (970, 433), 'clean': 1500,
    },
    'collector3': {
        'main': box(428, 206, 802, 598),
        'parts': {
            'head': (box(598, 252, 668, 322), (630, 320)),
            'armR': ([(670, 360), (742, 360), (802, 470), (802, 562), (700, 562), (666, 420)], (700, 366)),
            'armL': ([(428, 350), (524, 350), (524, 545), (428, 545)], (480, 356)),
            'legL': ([(500, 410), (594, 410), (594, 598), (494, 598)], (550, 415)),
            'legR': ([(612, 420), (742, 420), (748, 598), (612, 598)], (650, 425)),
            'rest': (None, (620, 596)),
        },
        'feet': (620, 596), 'clean': 1500,
    },
    'collector4': {
        'main': box(52, 436, 604, 864),
        'erase': [(392, 756, 576, 836)],
        'parts': {
            'head': (box(256, 478, 330, 558), (292, 556)),
            'armL': ([(52, 590), (198, 590), (203, 650), (178, 762), (112, 772), (52, 872)], (170, 600)),
            'armR': ([(352, 600), (420, 600), (604, 648), (604, 762), (372, 762), (352, 700)], (370, 610)),
            'legL': ([(168, 690), (264, 690), (270, 864), (158, 864)], (220, 700)),
            'legR': ([(288, 690), (390, 690), (393, 864), (288, 864)], (330, 700)),
            'rest': (None, (280, 856)),
        },
        'feet': (280, 856), 'clean': 1500,
    },
    'collector5': {
        'main': box(698, 436, 1152, 874),
        'erase': [(698, 784, 812, 868)],
        'parts': {
            'head': (box(895, 478, 958, 558), (926, 556)),
            'armL': ([(698, 600), (862, 600), (862, 700), (802, 802), (698, 802)], (845, 610)),
            'armR': ([(1030, 580), (1152, 580), (1152, 792), (1040, 792)], (1055, 595)),
            'legL': ([(830, 720), (932, 720), (937, 874), (820, 874)], (885, 725)),
            'legR': ([(958, 720), (1077, 720), (1082, 874), (958, 874)], (1005, 725)),
            'rest': (None, (950, 866)),
        },
        'feet': (950, 866), 'clean': 1500,
    },
    # the secret final boss (level 14): drawn front-on, the hammer in its right hand (on the left) and the crane on its left
    'forgemaster': {
        'main': [(140, 470), (300, 455), (330, 250), (400, 212), (418, 150), (440, 86), (652, 86), (668, 196), (690, 190),
                 (868, 62), (932, 62), (968, 250), (968, 410), (952, 440), (950, 505), (912, 505), (902, 455), (838, 455), (832, 515),
                 (800, 560), (785, 610), (760, 660), (745, 706),
                 (300, 706), (140, 680)],
        'parts': {
            'hammer': ([(138, 488), (262, 478), (318, 462), (350, 500), (322, 560), (262, 668), (138, 668)], (326, 478)),
            'crane': ([(698, 196), (868, 62), (932, 62), (968, 250), (968, 410), (952, 440), (950, 505), (912, 505), (902, 455), (838, 455), (812, 400), (770, 430), (712, 432), (698, 330)], (738, 404)),
            'head': (box(422, 196, 514, 282), (468, 278)),
            'stacks': ([(415, 150), (440, 86), (652, 86), (668, 196), (640, 238), (430, 238)], (535, 236)),
            'rest': (None, (520, 700)),
        },
        'feet': (520, 700),
        'smoke_y': 192,  # above this, smoke and the paper it closes in are cut away, leaving only the crown of stacks
        'clear_warm': [(898, 270, 972, 510)],  # paper lit orange by the molten metal, round the ladle
        'fill_box': [(840, 330, 962, 470)],  # holes inside the pour (bright spots the paper filters took) are filled back in
        'shadow_y': 640,  # below this, grey running out to the paper is its shadow on the ground
    },
    'albatross': {
        'main': box(258, 58, 832, 672),
        'parts': {
            'propFront': (box(640, 470, 830, 610), (705, 525)),
            'rest': (None, (545, 650)),
            'turret': (box(52, 578, 222, 682), (140, 640), {'place': (505, 560), 'scale': 0.6}),
        },
        'feet': (545, 650),
    },
}
SHEETS = {**{f'collector{n}': 'collector/TheCollector' for n in range(2, 6)}, 'collector1': 'collector/TheCollector-suit-1', 'diver': 'deep-diver', 'nwarden': 'neon-warden', 'spore': 'spore-mother', 'marshal': 'iron-marshal', 'scorpion': 'dust-scorpion', 'icebreaker': 'icebreaker', 'dredger': 'dune-dredger', 'warden': 'gale-warden', 'kraken': 'brass-kraken', 'albatross': 'iron-albatross', 'forgemaster': 'forgemaster'}
# these sheets are stained and shaded more than the portrait ones
MASK = dict(light_min=150, flat_max=55, pocket=2.0)


def painted_mask(rgb, bx, force_bg):
    """The figure on a painted background (no plain paper to remove): everything the background can reach from the edges of
    the box without crossing the figure's black outline is background. Small pockets of background caught between wires
    are dropped by colour (cool grey), and everything inside the `force_bg` polygons (the floor showing between
    the legs, smoke drifting over the outline) is cleared. Returns a mask the size of the box."""
    x0, y0, x1, y1 = bx
    sub = rgb[y0:y1, x0:x1].astype(int)
    lum, sat = sub.mean(2), sub.max(2) - sub.min(2)
    ink = lum < 72
    free = ~ndimage.binary_dilation(ink, iterations=1)
    lab, _ = ndimage.label(free)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = ndimage.binary_dilation(np.isin(lab, list(edge)), iterations=1) & ~ink
    fig = ~bg
    cool = (sub[..., 2] >= sub[..., 0] - 6) & (sat < 40)
    lab2, n2 = ndimage.label(free & fig)
    if n2:
        idx = range(1, n2 + 1)
        sizes, coolfrac = ndimage.sum(np.ones_like(lum), lab2, idx), ndimage.mean(cool.astype(float), lab2, idx)
        fig &= ~np.isin(lab2, [i + 1 for i in range(n2) if sizes[i] < 1500 and coolfrac[i] > 0.7])
    for poly in force_bg:  # (everything inside these is background)
        fig &= ~poly_mask(rgb.shape, poly)[y0:y1, x0:x1]
    fig = ndimage.binary_opening(fig, iterations=1)
    lab3, n3 = ndimage.label(fig)
    if n3 > 1:
        sz = ndimage.sum(fig, lab3, range(1, n3 + 1))
        fig = lab3 == (1 + int(np.argmax(sz)))
    return fig


def poly_mask(shape, poly):
    pm = Image.new('L', (shape[1], shape[0]), 0)
    ImageDraw.Draw(pm).polygon(poly, fill=255)
    return np.array(pm) > 0


def cut(name):
    cfg = BOSSES[name]
    rgb = np.array(Image.open(ROOT / f'art-src/bosses/{SHEETS[name]}.webp').convert('RGB'))
    out = ROOT / f'art-src/spine/{name}'
    (out / 'images').mkdir(parents=True, exist_ok=True)
    main_area = poly_mask(rgb.shape, cfg['main'])
    painted = None
    if 'painted' in cfg:  # (drawn on a painted scene, not paper: the figure is found by its outline instead)
        xs_, ys_ = [p[0] for p in cfg['main']], [p[1] for p in cfg['main']]
        pb = (min(xs_), min(ys_), max(xs_), max(ys_))
        painted = np.zeros(rgb.shape[:2], bool)
        painted[pb[1]:pb[3], pb[0]:pb[2]] = painted_mask(rgb, pb, cfg['painted'].get('force_bg', []))
    for ex0, ey0, ex1, ey1 in cfg.get('erase', []):  # (labels and arrows drawn inside the figure's box)
        main_area[ey0:ey1, ex0:ex1] = False
    meta, taken, seg = {}, np.zeros(rgb.shape[:2], bool), np.zeros((*rgb.shape[:2], 4), np.uint8)
    cols = [(230, 80, 80), (80, 200, 90), (80, 120, 230), (230, 200, 60), (200, 90, 220), (60, 210, 210)]
    # the figure mask over the whole sheet, so separate drawings and the main one share the same paper removal
    full = iggy_cut.figure_mask(rgb, (0, 0, rgb.shape[1], rgb.shape[0]), 10**6, **MASK) if False else None
    for i, (part, spec_) in enumerate(cfg['parts'].items()):
        poly, pivot = spec_[0], spec_[1]
        opts = spec_[2] if len(spec_) > 2 else {}
        if 'place' in opts:
            xs, ys = [p[0] for p in poly], [p[1] for p in poly]
            bx = (min(xs), min(ys), max(xs), max(ys))
            sub = rgb[bx[1]:bx[3], bx[0]:bx[2]]
            m = iggy_cut.figure_mask(sub, bx, 10**6, **cfg.get('mask', MASK))
            m = ndimage.binary_fill_holes(m) if part in ('motor', 'engineHot', 'hatchOpen', 'eyesShut', 'eyesShut2') else m
        else:
            area = main_area if poly is None else main_area & poly_mask(rgb.shape, poly)
            ys, xs = np.nonzero(area)
            bx = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
            sub = rgb[bx[1]:bx[3], bx[0]:bx[2]]
            fm = painted[bx[1]:bx[3], bx[0]:bx[2]] if painted is not None else iggy_cut.figure_mask(sub, bx, 10**6, **cfg.get('mask', MASK))
            m = fm & area[bx[1]:bx[3], bx[0]:bx[2]] & ~taken[bx[1]:bx[3], bx[0]:bx[2]]
            for cx0, cy0, cx1, cy1 in cfg.get('clear_bright', []):
                yy0, yy1 = max(cy0 - bx[1], 0), max(cy1 - bx[1], 0)
                xx0, xx1 = max(cx0 - bx[0], 0), max(cx1 - bx[0], 0)
                win = sub[yy0:yy1, xx0:xx1].astype(int)
                bright = (win.mean(2) > 196) & ((win.max(2) - win.min(2)) < 60)
                m[yy0:yy1, xx0:xx1] &= ~bright
            if 'dust_y' in cfg:
                r, g, b_ = (sub[..., i].astype(int) for i in range(3))
                tan = (r > 172) & (g > 148) & (b_ > 100) & (r - b_ > 18) & (r - g < 48)
                rows = (np.arange(bx[1], bx[3]) >= cfg['dust_y'])[:, None]
                # only tan that runs out to the paper is dust; tan metal on the claws is closed in by ink
                cand = tan & rows & m
                lab0, _ = ndimage.label(cand)
                outside = ndimage.binary_dilation(~m, iterations=2)
                touching = set(np.unique(lab0[outside & cand])) - {0}
                m &= ~np.isin(lab0, list(touching))
                m = ndimage.binary_opening(m, iterations=1)
                lab, n = ndimage.label(m)
                if n > 1:  # drop the specks left behind
                    sizes = ndimage.sum(m, lab, range(1, n + 1))
                    m = np.isin(lab, 1 + np.nonzero(sizes >= 250)[0])
            for cx0, cy0, cx1, cy1 in cfg.get('clear_warm', []):
                yy0, yy1 = max(cy0 - bx[1], 0), max(cy1 - bx[1], 0)
                xx0, xx1 = max(cx0 - bx[0], 0), max(cx1 - bx[0], 0)
                win = sub[yy0:yy1, xx0:xx1].astype(int)
                m[yy0:yy1, xx0:xx1] &= ~((win.mean(2) > 165) & (win.mean(2) < 222) & ((win.max(2) - win.min(2)) < 95))  # (not the white-hot metal)
            for fx0, fy0, fx1, fy1 in cfg.get('fill_box', []):
                yy0, yy1 = max(fy0 - bx[1], 0), max(fy1 - bx[1], 0)
                xx0, xx1 = max(fx0 - bx[0], 0), max(fx1 - bx[0], 0)
                if yy1 > yy0 and xx1 > xx0:
                    m[yy0:yy1, xx0:xx1] |= ndimage.binary_fill_holes(m[yy0:yy1, xx0:xx1])
            if 'smoke_y' in cfg and part in ('stacks', 'rest'):  # (not the crane: its chains are grey too)
                # smoke (grey or brown) and paper above the line go, whatever they touch; then only the crown, the biggest piece, stays
                rows = (np.arange(bx[1], bx[3]) < cfg['smoke_y'])[:, None]
                sat, mean = sub.max(2).astype(int) - sub.min(2), sub.mean(2)
                smoke = ((sat < 45) & (mean > 82)) | ((mean > 150) & (sat < 80))
                m &= ~(rows & smoke)
                lab, n = ndimage.label(m)
                if n > 1:
                    sizes = ndimage.sum(m, lab, range(1, n + 1))
                    m = lab == (1 + int(np.argmax(sizes)))
            for key, grey in (('shadow_y', lambda r, g, b_, sat, mean: (sat < 40) & (mean > 80)),
                              ):
                if key not in cfg:
                    continue
                r, g, b_ = (sub[..., i].astype(int) for i in range(3))
                sat, mean = sub.max(2).astype(int) - sub.min(2), sub.mean(2)
                rows = np.arange(bx[1], bx[3])[:, None]
                rows = rows < cfg[key] if key == 'smoke_y' else rows >= cfg[key]
                cand = grey(r, g, b_, sat, mean) & rows & m
                # only grey that runs out to the paper goes; grey metal inside the drawing is closed in by ink
                lab0, _ = ndimage.label(cand)
                outside = ndimage.binary_dilation(~m, iterations=2)
                m &= ~np.isin(lab0, list(set(np.unique(lab0[outside & cand])) - {0}))
                m = ndimage.binary_opening(m, iterations=1)
                lab, n = ndimage.label(m)
                if n > 1:
                    sizes = ndimage.sum(m, lab, range(1, n + 1))
                    m = np.isin(lab, 1 + np.nonzero(sizes >= 250)[0])
            if cfg.get('clean') and part == 'rest':  # slivers left along the joins between neighbouring parts
                lab, n = ndimage.label(m)
                if n > 1:
                    sizes = ndimage.sum(m, lab, range(1, n + 1))
                    m = np.isin(lab, 1 + np.nonzero(sizes >= (250 if cfg['clean'] is True else cfg['clean']))[0])
            fb = cfg.get('fill_behind', {}).get(part)
            if fb:
                # behind a part cut before it (in front of it in the drawing): fill from its own nearest pixels, blurred, a little darker
                hidden = poly_mask(rgb.shape, fb)[bx[1]:bx[3], bx[0]:bx[2]] & area[bx[1]:bx[3], bx[0]:bx[2]] & taken[bx[1]:bx[3], bx[0]:bx[2]]
                hidden &= ndimage.binary_dilation(m, iterations=40)
                # only inside the part's own outline: each row between its left and right edges, carried across the gap
                # from the nearest rows above and below that show it
                rows = [y for y in range(m.shape[0]) if m[y].any()]
                if rows:
                    lo = {y: np.nonzero(m[y])[0][[0, -1]] for y in rows}
                    keep = np.zeros_like(hidden)
                    for y in range(m.shape[0]):
                        if not hidden[y].any():
                            continue
                        above = [r for r in rows if r < y and not hidden[r].any()]
                        below = [r for r in rows if r > y and not hidden[r].any()]
                        if not above or not below:
                            continue
                        a_, b_ = above[-1], below[0]
                        t = (y - a_) / max(1, b_ - a_)
                        x0 = round(lo[a_][0] * (1 - t) + lo[b_][0] * t)
                        x1 = round(lo[a_][1] * (1 - t) + lo[b_][1] * t)
                        keep[y, x0:x1 + 1] = True
                    hidden &= keep
                if hidden.any() and m.any():
                    # blend in the part's own colours from round the gap, leaving out its dark ink lines (copying those smears
                    # streaks across the fill), with a little grain so it doesn't look airbrushed
                    sub = sub.copy()
                    lum = sub.astype(float).mean(2)
                    src = (m & (lum > 70)).astype(float)
                    blend = []
                    for c in range(3):
                        num = ndimage.gaussian_filter(sub[..., c].astype(float) * src, 9)
                        den = ndimage.gaussian_filter(src, 9)
                        blend.append(num / np.maximum(den, 1e-3))
                    fill = np.stack(blend, -1)
                    grain = np.random.default_rng(7).normal(0, 6, fill.shape[:2])[..., None]
                    sub[hidden] = np.clip(fill[hidden] * 0.9 + grain[hidden], 0, 255).astype(np.uint8)
                    m = m | hidden
            taken[bx[1]:bx[3], bx[0]:bx[2]] |= m
            seg[bx[1]:bx[3], bx[0]:bx[2]][m] = (*cols[i % len(cols)], 150)
        yy, xx = np.nonzero(m)
        x0, y0, x1, y1 = xx.min(), yy.min(), xx.max() + 1, yy.max() + 1
        img = Image.fromarray(sub[y0:y1, x0:x1]).convert('RGBA')
        img.putalpha(Image.fromarray((m[y0:y1, x0:x1] * 255).astype(np.uint8)))
        img.save(out / 'images' / f'{part}.png')
        entry = {'x': int(bx[0] + x0), 'y': int(bx[1] + y0), 'w': int(x1 - x0), 'h': int(y1 - y0), 'pivot': list(pivot)}
        if 'place' in opts:
            entry['place'] = list(opts['place'])
            entry['scale'] = opts['scale']
        meta[part] = entry
    prev = Image.fromarray(rgb).convert('RGBA')
    prev.alpha_composite(Image.fromarray(seg))
    prev.save(out / 'cutout-parts.png')
    (out / 'parts.json').write_text(json.dumps({'feet': list(cfg['feet']), 'parts': meta}, indent=1))
    print(f'{name}: {len(meta)} parts')


if __name__ == '__main__':
    for n in sys.argv[1:] or list(BOSSES):
        cut(n)
