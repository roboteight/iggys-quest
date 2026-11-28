import Phaser from 'phaser';
import { gfx } from './art';

/**
 * Stand-in pictures for the Collector (the Portal Run's boss) until his five suits are drawn, and the portals themselves.
 * The Collector is his own shape, not borrowed from another boss: a hunched junk-hauler on two thick legs, a hopper of
 * gathered materials on his back, long arms and one big glowing eye. Textures follow the other bosses' names:
 * boss-collector-a (standing), -b (winding up), -w0..7 (walking), -i0..3 (breathing); plus collector-hook (his grabbing
 * claw), collector-gear (the gears he rolls) and portal. Once his suit pictures load (public/foes/collector-<n>.png) the
 * game uses those for him instead of the stand-in.
 */
const OUT = 0x07070b;
const W = 170, H = 190;

function drawCollector(g: Phaser.GameObjects.Graphics, o: { bob: number; stepL: number; stepR: number; crouch: number; arm: number }) {
  const y0 = o.bob + o.crouch;
  const iron = 0x4a4f58, dark = 0x2c3038, rust = 0x8a4a2a, glow = 0xffb23a;
  g.lineStyle(4, OUT, 1);
  // legs: thick pistons with wide feet
  for (const [x, lift] of [[62, o.stepL], [104, o.stepR]] as const) {
    g.fillStyle(dark, 1).fillRoundedRect(x - 11, 128 + y0 - lift, 22, 46 - o.crouch + lift, 6).strokeRoundedRect(x - 11, 128 + y0 - lift, 22, 46 - o.crouch + lift, 6);
    g.fillStyle(iron, 1).fillRoundedRect(x - 18, 170 - lift * 0.4, 36, 14, 5).strokeRoundedRect(x - 18, 170 - lift * 0.4, 36, 14, 5);
  }
  // the hopper on his back, heaped with what he's gathered
  g.fillStyle(rust, 1).fillRoundedRect(96, 24 + y0, 58, 74, 8).strokeRoundedRect(96, 24 + y0, 58, 74, 8);
  g.fillStyle(0x6a6f78, 1).fillTriangle(100, 30 + y0, 124, 6 + y0, 150, 30 + y0);
  g.fillStyle(0xc87a3a, 1).fillCircle(112, 20 + y0, 7).fillStyle(0x8ff0ff, 1).fillCircle(130, 14 + y0, 5).fillStyle(0xb07aff, 1).fillCircle(140, 24 + y0, 6);
  g.lineStyle(2, OUT, 1).strokeCircle(112, 20 + y0, 7).strokeCircle(130, 14 + y0, 5).strokeCircle(140, 24 + y0, 6).lineStyle(4, OUT, 1);
  // the hunched body
  g.fillStyle(iron, 1).fillRoundedRect(36, 52 + y0, 88, 86, 22).strokeRoundedRect(36, 52 + y0, 88, 86, 22);
  g.fillStyle(dark, 1).fillRect(46, 104 + y0, 68, 8);
  for (let i = 0; i < 4; i++) g.fillStyle(0x9aa0a8, 1).fillCircle(52 + i * 18, 70 + y0, 2.5);
  // the head: a hooded dome pushed forward, one big eye
  g.fillStyle(dark, 1).fillRoundedRect(14, 34 + y0, 54, 46, 18).strokeRoundedRect(14, 34 + y0, 54, 46, 18);
  g.fillStyle(glow, 0.35).fillCircle(34, 56 + y0, 15);
  g.fillStyle(glow, 1).fillCircle(34, 56 + y0, 9).fillStyle(0xfff2c0, 1).fillCircle(31, 53 + y0, 3);
  g.lineStyle(3, OUT, 1).strokeCircle(34, 56 + y0, 9).lineStyle(4, OUT, 1);
  // a long arm reaching forward, ending in a grabbing claw
  const ay = 92 + y0 - o.arm;
  g.fillStyle(iron, 1).fillRoundedRect(4, ay, 52, 14, 6).strokeRoundedRect(4, ay, 52, 14, 6);
  g.fillStyle(dark, 1).fillTriangle(2, ay - 6, 14, ay + 7, 2, ay + 20).strokeTriangle(2, ay - 6, 14, ay + 7, 2, ay + 20);
}

export function makeCollectorTextures(scene: Phaser.Scene) {
  if (scene.textures.exists('boss-collector-a')) return;
  const make = (key: string, o: Parameters<typeof drawCollector>[1]) => {
    const g = gfx(scene);
    drawCollector(g, o);
    g.generateTexture(key, W, H);
    g.destroy();
  };
  const rest = { bob: 0, stepL: 0, stepR: 0, crouch: 0, arm: 0 };
  make('boss-collector-a', rest);
  make('boss-collector-b', { ...rest, crouch: 10, arm: 18 });
  for (let i = 0; i < 8; i++) {
    const s = Math.sin((i / 8) * Math.PI * 2);
    make(`boss-collector-w${i}`, { bob: -Math.abs(s) * 4, stepL: Math.max(0, s) * 10, stepR: Math.max(0, -s) * 10, crouch: 0, arm: s * 4 });
  }
  for (let i = 0; i < 4; i++) make(`boss-collector-i${i}`, { ...rest, bob: Math.sin((i / 4) * Math.PI * 2) * 2 });
  // his grabbing claw (thrown on a cable like a grapple), pointing right: a wrist and three hooked fingers
  const k = gfx(scene);
  k.fillStyle(0x6a5a4a, 1).fillRoundedRect(0, 9, 20, 14, 4).lineStyle(2, OUT, 1).strokeRoundedRect(0, 9, 20, 14, 4);
  k.fillStyle(0x8a8f98, 1);
  for (const [y, dy] of [[4, -6], [16, 0], [28, 6]] as const) {
    k.fillTriangle(18, y - 3, 18, y + 3, 44, y + dy).lineStyle(2, OUT, 1).strokeTriangle(18, y - 3, 18, y + 3, 44, y + dy);
  }
  k.generateTexture('collector-hook', 48, 34);
  k.destroy();
  // the gears the Gear Grinder sends rolling: a rusty cog with a hub
  const c = gfx(scene), R = 40, cx = 42, cy = 42;
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, r = i % 2 ? R : R - 8;
    pts.push(new Phaser.Math.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  c.fillStyle(0x7a5a3a, 1).fillPoints(pts, true).lineStyle(3, OUT, 1).strokePoints(pts, true);
  c.fillStyle(0x9a7a4a, 1).fillCircle(cx, cy, R - 14).lineStyle(2, OUT, 1).strokeCircle(cx, cy, R - 14);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; c.fillStyle(0x3a2a1a, 1).fillCircle(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16, 4.5); }
  c.fillStyle(0x4a4f58, 1).fillCircle(cx, cy, 8).lineStyle(2, OUT, 1).strokeCircle(cx, cy, 8);
  c.generateTexture('collector-gear', 84, 84);
  c.destroy();
}

/** The portal: a ring of light round a swirl (the swirl turns in the game), drawn in the colours given. */
export function makePortalTexture(scene: Phaser.Scene) {
  if (scene.textures.exists('portal')) return;
  const g = gfx(scene), cx = 40, cy = 60;
  for (let r = 0; r < 6; r++) g.fillStyle([0x1a0a3a, 0x3a1a7a, 0x5a3aca, 0x7a6aff, 0x9ad8ff, 0xffffff][r], 0.9).fillEllipse(cx, cy, 70 - r * 10, 110 - r * 17);
  g.lineStyle(4, 0xffffff, 0.9).strokeEllipse(cx, cy, 74, 116);
  g.lineStyle(3, 0x07070b, 1).strokeEllipse(cx, cy, 80, 122);
  g.generateTexture('portal', 84, 124);
  g.destroy();
  const s = gfx(scene);
  s.lineStyle(3, 0xffffff, 0.75);
  for (let i = 0; i < 3; i++) { s.beginPath(); s.arc(30, 30, 8 + i * 7, i * 2.1, i * 2.1 + 3.6, false); s.strokePath(); }
  s.generateTexture('portal-swirl', 60, 60);
  s.destroy();
}
