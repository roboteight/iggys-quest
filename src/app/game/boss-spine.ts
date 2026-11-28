import Phaser from 'phaser';
import type { SpineGameObject } from '@esotericsoftware/spine-phaser-v4';
import type { LevelStyle } from './levels';

/**
 * Bosses drawn as Spine rigs cut from their concept sheets (art-src/spine/<boss>, exported to public/spine/<boss>/).
 *
 * The shared boss logic in play.scene.ts still drives an ordinary (now hidden) image: its position, facing, shudder, squash,
 * fade and texture key say what the boss is doing. Each frame this mirrors that onto the skeleton and picks the matching
 * animation (walk frames -> walk, the charge pose -> charge, anything else -> idle), so the fight plays exactly as before and
 * only the look changes. If a boss's Spine files don't load, its image stays visible.
 */
interface RigDef {
  /** file name under public/spine/<file>/<file>.json|.atlas */
  file: string;
  /** sheet pixels to game pixels */
  scale: number;
  /** the image's origin sits this far (game px) above the skeleton's root, which is at its feet */
  footDrop: number;
  /** the sheet draws it facing right (the image faces left unless flipped) */
  facesRight: boolean;
  /** the image's walk ran this many frames a second over 8 frames; the Spine walk is paced to match */
  speed: number;
  /** shifts the skeleton right of the image (game px): a boss bigger than the screen stands partly off it */
  dx?: number;
  /** the part of it that can be hit, from its middle (game px): half-width, and the top and bottom above the floor.
   *  Without this the hit box comes from the stand-in image the shared boss code uses. */
  hit?: { hw: number; top: number; bottom: number; dx?: number };
  /** draw it behind the floor (so the floor hides its lower part) instead of in front */
  behind?: boolean;
  /** tip it this many degrees, nose up (a three-quarter view whose tracks climb away from the viewer: this sets them down) */
  tilt?: number;
}
/** Each rig by the level style it belongs to, or (the Portal Run's Collector) collector1 to collector5, one per suit. */
type RigKey = LevelStyle | `collector${1 | 2 | 3 | 4 | 5}`;
const RIGS: Partial<Record<RigKey, RigDef>> = {
  // the Collector's suits (tools/boss-cut.py, boss-spine.mjs): each sheet faces right; sized to stand 190 to 246 px tall
  collector1: { file: 'collector1', scale: 0.3, footDrop: 0, facesRight: true, speed: 1 }, // (from his own, larger sheet)
  collector2: { file: 'collector2', scale: 0.55, footDrop: 0, facesRight: false, speed: 1 }, // (Forge Bound reaches left with his claw: drawn facing left)
  collector3: { file: 'collector3', scale: 0.565, footDrop: 0, facesRight: true, speed: 1 },
  collector4: { file: 'collector4', scale: 0.545, footDrop: 0, facesRight: true, speed: 1 },
  collector5: { file: 'collector5', scale: 0.56, footDrop: 0, facesRight: false, speed: 1 }, // (The Final Collector reaches left with his claw: drawn facing left)
  // the image sits on origin 0.95 of its 828-sheet-pixel crop; the skeleton's root is at the feet
  city: { file: 'enforcer', scale: 0.27, footDrop: 0.05 * 828 * 0.27, facesRight: true, speed: 9 / 8 },
  // levels 8 to 12 (tools/boss-cut.py + boss-spine.mjs). They face left like Iggy's enemies; footDrop sinks or lifts them.
  // the Icebreaker: twice the size of the others, with its own hit box over the hull
  ice: { file: 'icebreaker', scale: 0.58, footDrop: 8, facesRight: false, speed: 1, dx: 20, hit: { hw: 140, top: 230, bottom: 0, dx: 10 } },
  // the Dune Dredger: a little over twice the size of the others, drawn in front of the floor with the near corner of its
  // tracks (the sheet's lowest point, a three-quarter view) standing on the sand
  // (tipped nose-up and lowered a little, so the back of its tracks reaches the floor as well as the front corner)
  // (shrunk by about a sixth from 0.62, with its hit box and muzzle to match, so it doesn't fill the arena)
  dunes: { file: 'dredger', scale: 0.52, footDrop: 13, tilt: 9, facesRight: false, speed: 1, dx: 20, hit: { hw: 138, top: 214, bottom: 0, dx: 0 } },
  wind: { file: 'warden', scale: 0.27, footDrop: 2, facesRight: true, speed: 1 },
  // the Brass Kraken (tools/kraken2-*): twice the size of the others, rising out of the lock with its tentacles across the walkway;
  // its hit box is the mantle
  locks: { file: 'kraken2', scale: 0.4, footDrop: 40, facesRight: false, speed: 1, dx: -68, hit: { hw: 82, top: 236, bottom: 60, dx: -48 }, behind: true },
  // the Iron Albatross: twice the size too, hovering at the deck; its bridge (the weak point) hangs at Iggy's height
  sky: { file: 'albatross', scale: 0.6, footDrop: -10, facesRight: false, speed: 1, dx: -40, hit: { hw: 90, top: 150, bottom: 10, dx: -150 } },
  // levels 4 to 7: all drawn facing right (or front-on)
  drowned: { file: 'diver', scale: 0.21, footDrop: 0, facesRight: true, speed: 1 },
  void: { file: 'nwarden', scale: 0.21, footDrop: 0, facesRight: true, speed: 1 },
  spores: { file: 'spore', scale: 0.2, footDrop: 0, facesRight: true, speed: 1 },
  // the Iron Marshal: about 1.4 times the others (half the Icebreaker's bulk), with a hit box over the hull and turret
  war: { file: 'marshal', scale: 0.36, footDrop: 0, facesRight: true, speed: 1, hit: { hw: 100, top: 185, bottom: 0, dx: 0 } },
  // the Dust Scorpion (level 3): the sheet draws it facing right
  wastes: { file: 'scorpion', scale: 0.23, footDrop: 14, facesRight: true, speed: 1 }, // (its leg tips sit higher on the sheet than the claw it was measured from)
  // the Forgemaster (secret level 14): drawn front-on with the hammer on the left, so it already faces Iggy; its hit box is the
  // body (the hammer and the crane reach well outside it)
  foundry: { file: 'forgemaster', scale: 0.6, footDrop: 4, facesRight: false, speed: 1, dx: 40, hit: { hw: 140, top: 300, bottom: 0, dx: 50 } },
  hollow: { file: 'gloom', scale: 0.266, footDrop: 0, facesRight: true, speed: 9 / 8 / 1.1 },
};
const MIX = 0.15; // seconds to blend from one animation into the next
const key = (d: RigDef) => [`${d.file}-spine-data`, `${d.file}-spine-atlas`] as const;

export function preloadBossSpine(scene: Phaser.Scene, style: RigKey) {
  const d = RIGS[style];
  if (!d) return;
  const [data, atlas] = key(d);
  scene.load.spineJson(data, `spine/${d.file}/${d.file}.json`);
  scene.load.spineAtlas(atlas, `spine/${d.file}/${d.file}.atlas`);
}

export class BossSpine {
  private constructor(private readonly img: Phaser.GameObjects.Image, private readonly spine: SpineGameObject, private readonly def: RigDef) {}

  /** A level's rig settings (scale, offsets), for code that places things on the boss's body. */
  static def(style: RigKey): Readonly<RigDef> | undefined {
    return RIGS[style];
  }

  /** Puts the boss's skeleton over its image and hides the image. Returns undefined (and leaves the image alone) if there is no rig. */
  static attach(scene: Phaser.Scene, img: Phaser.GameObjects.Image, style: RigKey): BossSpine | undefined {
    const def = RIGS[style];
    if (!def) return undefined;
    const [data, atlas] = key(def);
    if (!scene.cache.json.exists(data) || !scene.cache.text.exists(atlas) || !('spine' in scene.add)) return undefined;
    try {
      const spine = scene.add.spine(img.x, img.y, data, atlas).setDepth(def.behind ? -1 : img.depth);
      spine.animationStateData.defaultMix = MIX;
      spine.animationState.setAnimation(0, 'idle', true);
      img.setVisible(false);
      const e = new BossSpine(img, spine, def);
      e.sync(1);
      return e;
    } catch (err) {
      console.warn(`Boss ${def.file}: Spine skeleton failed, using the drawn rig.`, err);
      return undefined;
    }
  }

  /** An animation to play instead of the one the image's texture picks (null: back to normal), if the rig has it. It plays
   *  once and holds its last pose, for a wind-up held until the attack is over (Grandfather Gloom levelling his harpoon). */
  force(anim: string | null) {
    this.forced = anim && this.spine.skeleton.data.findAnimation(anim) ? anim : null;
  }
  private forced: string | null = null;
  /** the animation forced on it just now (null when the image's texture picks it) */
  get forcedAnim() {
    return this.forced;
  }

  /** Where a point on one of the skeleton's bones (in the bone's own units) is in the game, or undefined without that bone. */
  point(bone: string, x: number, y: number): { x: number; y: number } | undefined {
    const b = this.spine.active ? this.spine.skeleton.findBone(bone) : null;
    if (!b) return undefined;
    const v = { x, y };
    b.appliedPose.localToWorld(v as never);
    this.spine.skeletonToGame(v);
    return v;
  }

  /** How far round it has turned on its own axis, as the cosine of the turn: 1 faces front, 0 is edge-on, -1 shows the other
   *  side (drawn mirrored). Set each frame by a boss that spins like a top (the Neon Warden). */
  turn = 1;
  /** How far it has sunk (+) or risen (-) from its usual height, in game px: the Brass Kraken bobbing in the water. */
  rise = 0;
  /** How much of it shows (0 to 1): the Brass Kraken fading from sight as it dives. */
  fade = 1;

  /** Copy the image's state onto the skeleton. `speed` scales the animation (the slower-enemies assist). */
  sync(speed: number) {
    const { img, spine, def } = this;
    if (!spine.active) return;
    const k = img.texture.key;
    const anim = this.forced ?? (/-w\d$/.test(k) ? 'walk' : k.endsWith('-b') ? 'charge' : 'idle');
    const cur = spine.animationState.getTrack(0);
    if (cur?.animation?.name !== anim) spine.animationState.setAnimation(0, anim, anim !== this.forced);
    spine.animationState.timeScale = def.speed * speed;
    // the image faces left unless flipped
    const left = !img.flipX;
    spine.setPosition(img.x + (def.dx ?? 0), img.y + def.footDrop * img.scaleY + this.rise);
    spine.setScale((left === def.facesRight ? -1 : 1) * def.scale * img.scaleX * this.turn, def.scale * img.scaleY);
    spine.setAngle(img.angle + (def.tilt ?? 0) * (left ? 1 : -1));
    spine.setAlpha(img.alpha * this.fade);
  }

  /** A short hot flash when it is hit (Spine tints can only darken, so it's a warm orange rather than white). */
  flash(scene: Phaser.Scene) {
    this.spine.setTint(0xffa070);
    scene.time.delayedCall(70, () => this.spine.active && this.spine.setTint(0xffffff));
  }

  /** The rig's own hit box, if it has one: { x0, x1, y0, y1 } in game px. */
  hitBox(): { x0: number; x1: number; y0: number; y1: number } | undefined {
    const h = this.def.hit;
    if (!h) return undefined;
    if (this.fade < 0.3) return { x0: 0, x1: 0, y0: -1e6, y1: -1e6 }; // gone under the water: nothing to hit
    const x = this.img.x + (h.dx ?? (this.def.dx ?? 0) * 0.4); // (the Kraken's head sits left of its middle)
    return { x0: x - h.hw, x1: x + h.hw, y0: this.img.y - h.top * this.img.scaleY + this.rise, y1: this.img.y - h.bottom + this.rise }; // (lower when it kneels)
  }

  destroy() {
    this.spine.destroy();
  }
}
