// Builds the Brass Kraken's octopus skeleton (art-src/spine/kraken2/kraken2.json) from the pieces tools/kraken2-cut.py cuts.
//
//   python tools/kraken2-cut.py && node tools/kraken2-spine.mjs
//   Spine -i <abs>/art-src/spine/kraken2/kraken2.json -o <abs>/art-src/spine/kraken2/kraken2.spine -r
//
// Every tentacle is a chain of bones along a path traced over the drawing (sheet px), each carrying the same riveted segment,
// tapering to the tip, with the drawing's own curl or claw on the end (claws have two jaws that open and close) and, where the
// drawing has them, a stretch of chain. A wave rolls down each chain from the body to the tip. The mantle breathes over the
// skirt of tentacle roots. Spine's y points up and its rotations are degrees counter-clockwise.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'art-src/spine/kraken2');
const parts = JSON.parse(readFileSync(join(dir, 'parts.json'), 'utf8'));
const r2 = (n) => Math.round(n * 100) / 100;
const D = 180 / Math.PI;
const S = (u, k = 1, ph = 0) => Math.sin((u * k + ph) * Math.PI * 2);

const FEET = [600, 780]; // the skeleton's origin on the sheet: under the middle of the body, at the waterline
const W = ([x, y]) => [x - FEET[0], FEET[1] - y];
const SEG_LEN = 52; // sheet px per segment (spans are split into segments about this long)

// tentacles: path nodes from the root (under the skirt) to where the tip piece joins; `cut` marks a span drawn by a piece of
// the drawing (the chains) instead of segments; thickness at the root and at the tip; `side` is which way it reaches (-1 left,
// 1 right) so poses can lift it; `front` draws it over the body.
const TENTACLES = [
  { name: 'upL', nodes: [[505, 505], [430, 492], [372, 482], [346, 410], [336, 330], [300, 252]], thick: [72, 44], tip: 'curlUL', side: -1, ph: 0 },
  { name: 'midL', nodes: [[500, 530], [430, 522], [360, 516], [262, 496], [168, 512]], thick: [75, 46], tip: 'curlML', side: -1, ph: 0.3 },
  { name: 'upR', nodes: [[700, 545], [748, 552], [792, 545], [808, 488]], thick: [67, 44], tip: 'curlUR', side: 1, ph: 0.55 },
  { name: 'clawR', nodes: [[705, 505], [780, 494], [880, 482], [962, 470], [1012, 446], [1036, 376]], thick: [70, 49], tip: 'clawTR', side: 1, ph: 0.15 },
  { name: 'chainL', nodes: [[505, 565], [460, 610], [402, 650], [338, 677], [152, 680]], cut: { 3: 'chainL' }, thick: [75, 55], tip: 'clawS', side: -1, ph: 0.7, front: true },
  { name: 'lowL', nodes: [[530, 590], [480, 636], [422, 690], [360, 750], [282, 765], [196, 760]], thick: [78, 55], tip: 'clawBL', side: -1, ph: 0.45, front: true },
  { name: 'frontC', nodes: [[570, 600], [574, 690], [620, 722], [700, 746]], thick: [72, 29], side: 1, ph: 0.85, front: true },
  { name: 'frontR', nodes: [[640, 595], [722, 650], [790, 690], [820, 752]], thick: [75, 55], tip: 'clawFR', side: 1, ph: 0.6, front: true },
  { name: 'lowR', nodes: [[715, 570], [790, 566], [862, 545], [880, 520], [1000, 540], [1060, 600], [1088, 672], [1078, 716]], cut: { 3: 'chainR' }, thick: [72, 52], tip: 'clawBR', side: 1, ph: 0.25, front: true },
];
// the eye shutters (shown when its shield is up), over the two glowing eyes
const EYES = [{ name: 'eye1', att: 'eyesShut', at: [629, 357], d: 66 }, { name: 'eye2', att: 'eyesShut2', at: [489, 343], d: 42 }];

// ---- setup pose: bones with world transforms worked out here, so pieces drawn in sheet position can be attached to them
const bones = [{ name: 'root' }], slotsBack = [], slotsFront = [], attachments = {}, world = { root: { x: 0, y: 0, r: 0 } };
const addBone = (name, parent, x, y, r, length) => {
  const p = world[parent], a = -p.r / D, dx = x - p.x, dy = y - p.y;
  bones.push({ name, parent, x: r2(dx * Math.cos(a) - dy * Math.sin(a)), y: r2(dx * Math.sin(a) + dy * Math.cos(a)), ...(r - p.r ? { rotation: r2(r - p.r) } : {}), ...(length ? { length: r2(length) } : {}) });
  world[name] = { x, y, r };
};
/** a piece of the drawing on `bone`, where the drawing has it (its centre in sheet px, kept upright as drawn) */
const placed = (bone, piece) => {
  const m = parts[piece], [cx, cy] = W([m.x + m.w / 2, m.y + m.h / 2]), b = world[bone], a = -b.r / D;
  const dx = cx - b.x, dy = cy - b.y;
  return { x: r2(dx * Math.cos(a) - dy * Math.sin(a)), y: r2(dx * Math.sin(a) + dy * Math.cos(a)), rotation: r2(-b.r), width: m.w, height: m.h };
};
const slot = (list, name, bone, att, show = true) => { list.push({ name, bone, ...(show ? { attachment: att } : {}) }); };

addBone('body', 'root', 0, 0, 0);
{
  const [mx, my] = W(parts.mantle.pivot);
  addBone('mantle', 'body', mx, my, 0);
  for (const e of EYES) addBone(e.name, 'mantle', ...W(e.at), 0);
}
const chains = {}; // tentacle -> its bones, root to tip (the tip piece's bone last), and the claw's jaws
for (const t of TENTACLES) {
  const pts = t.nodes.map(W), list = t.front ? slotsFront : slotsBack, chain = [];
  // the spans, split into segments (a cut span stays whole)
  const spans = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = t.cut?.[i] ? 1 : Math.max(1, Math.round(len / SEG_LEN));
    for (let k = 0; k < n; k++) spans.push({ a: [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], len: len / n, r: Math.atan2(b[1] - a[1], b[0] - a[0]) * D, cut: t.cut?.[i] });
  }
  let parent = 'body';
  spans.forEach((s, i) => {
    const name = `${t.name}${i}`, f = i / Math.max(1, spans.length - 1), thick = t.thick[0] + (t.thick[1] - t.thick[0]) * f;
    addBone(name, parent, s.a[0], s.a[1], s.r, s.len);
    chain.push(name);
    if (s.cut) attachments[name] = { [s.cut]: placed(name, s.cut) };
    else attachments[name] = { seg: { x: r2(s.len * 0.44), y: 0, scaleX: r2((s.len * 1.32) / parts.seg.w), scaleY: r2(thick / 46), width: parts.seg.w, height: parts.seg.h } };
    slot(list, name, name, s.cut ?? 'seg');
    parent = name;
  });
  if (t.tip) {
    const end = pts[pts.length - 1], last = spans[spans.length - 1], tipBone = `${t.name}Tip`;
    addBone(tipBone, parent, end[0], end[1], last.r);
    chain.push(tipBone);
    const claw = parts[t.tip].hinge;
    if (claw) {
      // two jaws on a hinge at the wrist; the jaws go under the wrist, so the hinge never shows
      const [hx, hy] = W(claw);
      const jaws = [];
      for (const j of ['A', 'B']) {
        const jb = `${t.name}Jaw${j}`;
        addBone(jb, tipBone, hx, hy, last.r);
        attachments[jb] = { [t.tip + j]: placed(jb, t.tip + j) };
        slot(list, jb, jb, t.tip + j);
        // which way this jaw turns to open: away from the line the mouth opens along
        const m = parts[t.tip + j], [cx, cy] = W([m.x + m.w / 2, m.y + m.h / 2]), [dx, dy] = [parts[t.tip].dir[0], -parts[t.tip].dir[1]];
        jaws.push({ bone: jb, open: Math.sign(dx * (cy - hy) - dy * (cx - hx)) || 1 });
      }
      chains[t.name + 'Jaws'] = jaws;
    }
    attachments[tipBone] = { [t.tip]: placed(tipBone, t.tip) };
    slot(list, tipBone, tipBone, t.tip);
  }
  chains[t.name] = chain;
}
// body pieces: the skirt and the mantle (with its shutters) go between the tentacles behind and the ones in front
attachments.skirt = { skirt: placed('body', 'skirt') };
attachments.mantle = { mantle: placed('mantle', 'mantle') };
for (const e of EYES) {
  const m = parts[e.att], [x, y] = W(e.at), b = world[e.name], k = e.d / m.w;
  attachments[e.name] = { [e.att]: { x: r2(x - b.x), y: r2(y - b.y), scaleX: r2(k), scaleY: r2(k), width: m.w, height: m.h } };
}
// every tentacle comes out from under the skirt (its root hidden there), the front ones over the back ones
const slots = [...slotsBack, ...slotsFront, { name: 'skirt', bone: 'body', attachment: 'skirt' }, { name: 'mantle', bone: 'mantle', attachment: 'mantle' },
  ...EYES.map((e) => ({ name: e.name, bone: e.name }))];

// ---- the motion
/** Every tentacle's wave at phase u (0 to 1, whole cycles so it loops), `k` scaling how much they move; `lift` raises each
 *  tentacle towards its tip (negative droops it); `jaw` sets how far the claws open (0 to 1), or null for their own snapping. */
const octo = (u, k, lift = 0, jaw = null) => {
  const pose = {};
  for (const t of TENTACLES) {
    const chain = chains[t.name], n = chain.length;
    chain.forEach((b, i) => {
      const f = (i + 1) / n;
      pose[b] = { r: k * 14 * (0.3 + 0.7 * f) * S(u, 2, t.ph - 0.09 * i) + t.side * lift * f };
    });
    for (const j of chains[t.name + 'Jaws'] ?? []) {
      const o = jaw ?? Math.max(0, S(u, 4, t.ph * 2)) ** 0.6; // snapping open and shut a few times a loop, each claw on its own beat
      pose[j.bone] = { r: j.open * 26 * o };
    }
  }
  pose.body = { r: 0.5 * k * S(u), y: 4 * k * S(u, 2, 0.3) };
  pose.mantle = { r: 2 * k * S(u, 1, 0.1), y: 5 * k * S(u, 2), sx: 1 - 0.035 * k * S(u, 2), sy: 1 + 0.05 * k * S(u, 2) };
  return pose;
};
const ANIMS = {
  idle: [3.6, 36, (u) => octo(u, 1)],
  walk: [2.4, 24, (u) => octo(u, 1.4)],
  // the wind-up: every tentacle rears up, the claws gape, the mantle draws back
  charge: [0.6, 12, (u) => ({ ...octo(u * 0.25, 0.5, 22, 1), mantle: { r: -4, y: 8, sx: 0.96, sy: 1.07 } })],
  // shield up: eyes shuttered, tentacles slack and drooping, claws shut, mantle sagging
  stunned: [2.4, 24, (u) => ({ ...octo(u, 0.35, -16, 0), mantle: { r: 3, y: -8, sx: 1.04, sy: 0.95 }, show: true })],
};
const animations = {};
for (const [anim, [dur, n, pose]] of Object.entries(ANIMS)) {
  const bonesAnim = {};
  for (let i = 0; i <= n; i++) {
    const time = r2((dur * i) / n), p = pose(i / n);
    for (const [b, v] of Object.entries(p)) {
      if (b === 'show') continue;
      const t = (bonesAnim[b] ??= {});
      (t.rotate ??= []).push({ time, value: r2(v.r ?? 0) });
      if ('x' in v || 'y' in v) (t.translate ??= []).push({ time, x: r2(v.x ?? 0), y: r2(v.y ?? 0) });
      if ('sx' in v || 'sy' in v) (t.scale ??= []).push({ time, x: Math.round((v.sx ?? 1) * 1000) / 1000, y: Math.round((v.sy ?? 1) * 1000) / 1000 });
    }
  }
  for (const t of Object.values(bonesAnim)) for (const tl of Object.values(t)) for (const k of tl) if (k.time === 0) delete k.time;
  const shut = pose(0).show;
  animations[anim] = { bones: bonesAnim, slots: Object.fromEntries(EYES.map((e) => [e.name, { attachment: [{ name: shut ? e.att : null }] }])) };
}

const xs = [], ys = [];
for (const m of Object.values(parts)) if ('x' in m) { xs.push(m.x, m.x + m.w); ys.push(m.y, m.y + m.h); }
const skeleton = {
  skeleton: { spine: '4.3.26', images: './images/', x: r2(Math.min(...xs) - FEET[0]), y: r2(FEET[1] - Math.max(...ys)), width: r2(Math.max(...xs) - Math.min(...xs)), height: r2(Math.max(...ys) - Math.min(...ys)) },
  bones, slots, skins: [{ name: 'default', attachments }], animations,
};
writeFileSync(join(dir, 'kraken2.json'), JSON.stringify(skeleton, null, 1));
console.log(`wrote ${join(dir, 'kraken2.json')} (${bones.length} bones, ${slots.length} slots)`);
