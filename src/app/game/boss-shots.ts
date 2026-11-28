import Phaser from 'phaser';
import { gfx } from './art';

/** The bosses' projectiles: the glowing orb and the ground shockwave. (The bosses themselves are drawn in boss-rigs.ts.) */
const OUT = 0x07070b;

export function makeBossShots(scene: Phaser.Scene) {
  if (scene.textures.exists('boss-orb')) return;
  const o = gfx(scene);
  o.fillStyle(0xff7a1a, 0.35).fillCircle(12, 12, 12);
  o.fillStyle(0xffd23a, 1).fillCircle(12, 12, 7);
  o.fillStyle(0xffffff, 0.8).fillCircle(10, 10, 2.4);
  o.lineStyle(3, OUT, 1).strokeCircle(12, 12, 7);
  o.generateTexture('boss-orb', 24, 24);
  o.destroy();
  const w = gfx(scene);
  w.fillStyle(0xff5a1a, 1).fillTriangle(0, 28, 36, 28, 18, 0);
  w.lineStyle(3, OUT, 1).strokeTriangle(0, 28, 36, 28, 18, 0);
  w.fillStyle(0xffe27a, 1).fillTriangle(10, 26, 26, 26, 18, 10);
  w.generateTexture('boss-wave', 36, 30);
  w.destroy();
  // the Brass Kraken's tsunami: a wall of water rolling right, its crest curling over in foam
  const t = gfx(scene);
  const back = [[0, 64], [10, 52], [26, 34], [44, 16], [60, 6], [74, 6], [86, 14], [88, 24], [80, 30], [72, 26], [70, 34], [76, 46], [90, 64]];
  const pts = back.map(([x, y]) => new Phaser.Math.Vector2(x, y));
  t.fillStyle(0x0f5a4c, 1).fillPoints(pts, true);
  t.fillStyle(0x1f8a72, 1).fillPoints([[8, 64], [20, 48], [36, 30], [52, 16], [64, 12], [70, 20], [66, 34], [72, 50], [82, 64]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
  t.fillStyle(0x6fd8c0, 1).fillPoints([[30, 64], [40, 46], [52, 32], [60, 24], [62, 36], [66, 52], [72, 64]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
  // the foam along the crest and the curling lip
  t.fillStyle(0xeafff8, 1).fillPoints([[44, 16], [60, 6], [74, 6], [86, 14], [88, 24], [80, 30], [76, 22], [68, 14], [56, 14]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
  t.fillStyle(0xeafff8, 0.9).fillCircle(82, 30, 4).fillCircle(74, 30, 3).fillCircle(50, 18, 3).fillCircle(38, 26, 2.5);
  t.lineStyle(3, OUT, 1).strokePoints(pts, true);
  t.generateTexture('boss-tsunami', 92, 66);
  t.destroy();
}
