import Phaser from 'phaser';
import { SpinePlugin } from '@esotericsoftware/spine-phaser-v4';
import { IggySpine, preloadIggySpine } from './iggy-spine';
import { BODY_H, BODY_W, CLIMB_TIME, COYOTE, CRAWL, DOUBLE_JUMP, DUCK_H, GRAVITY, HANG_AUTO, HANG_DROP, HANG_KICK_GRACE, HANG_OFF, HANG_SCRAMBLE, JUMP, JUMP_BUFFER, RUN, SHORT_HOP, SHORT_HOP_SPEED, SPRINT_AFTER, SPRINT_BOOST, SPRINT_RAMP, WALL_COYOTE, WALL_SLIDE } from './moves';

/** What the practice yard is told to do: which moves are held (the page fills it from its keys and buttons). */
export interface PracticeInput { left: boolean; right: boolean; jump: boolean; duck: boolean }
/** The moves the page's checklist counts, reported as Iggy does them. */
export type PracticeMove = 'left' | 'right' | 'jump' | 'high' | 'double' | 'duck' | 'crawl' | 'hang' | 'climb' | 'wall';

const W = 720, H = 360, FLOOR = 315;
/** two crates to jump on: a low one a plain jump clears, and a tall one to grab the edge of and climb (or double jump onto) */
const CRATES = [{ x: 130, w: 90, h: 60 }, { x: 610, w: 100, h: 140 }];
/** a crate's left edge, width and top, for the ledge hang */
interface Ledge { x: number; w: number; top: number }
const LEDGES: Ledge[] = CRATES.map((c) => ({ x: c.x - c.w / 2, w: c.w, top: FLOOR - c.h }));

/**
 * The practice yard on the How to play page: a strip of rooftop with two crates, and Iggy, moving exactly as he does in the
 * game (the same run, sprint, crawl, jump, short hop, double jump and flip, from moves.ts) and drawn by the same Spine rig.
 * Nothing can hurt him here.
 */
class PracticeScene extends Phaser.Scene {
  private input2!: PracticeInput;
  private body!: Phaser.Physics.Arcade.Body;
  private iggy?: IggySpine;
  private fallback?: Phaser.GameObjects.Image;
  private reduced = false;
  private facing = 1;
  private jumpHeld = false;
  private jumpBuffer = 0;
  private coyote = 0;
  private airJumps = 1;
  private spinT = 0;
  private tuckT = 0;
  /** as in the game, he sprints only with oil in his joints, and the yard has no oil can */
  private readonly oiled = false;
  private sprintT = 0;
  private sprintDir = 0;
  private lean = 0;
  private duckAmt = 0;
  private ducked = false;
  private landSquash = 0;
  private wasGround = true;
  private prevVy = 0;
  /** a ground jump still rising with Jump held all the way: a high jump */
  private fullJump = false;
  private walked = 0;
  private hang: { b: Ledge; side: number; climb: number; hold: number; t: number } | null = null;
  private hangLock = 0;
  private wallCoyote = 0;
  private wallDir = 0;
  private wallLock = 0;

  constructor() { super('practice'); }

  preload() {
    preloadIggySpine(this);
    this.load.image('iggy-cut', 'art/cut/iggy-rusty.webp');
  }

  create() {
    this.input2 = this.registry.get('input');
    this.reduced = !!this.registry.get('reduced');
    this.physics.world.gravity.y = GRAVITY;
    this.physics.world.setBounds(0, -400, W, FLOOR + 400);

    const g = this.add.graphics();
    g.fillGradientStyle(0x0d1530, 0x0d1530, 0x1a1030, 0x1a1030, 1).fillRect(0, 0, W, H);
    g.fillStyle(0xff7a1a, 0.08).fillEllipse(W / 2, FLOOR + 10, W * 0.9, 160);
    // the roof: tar-paper strips with a lit edge
    g.fillStyle(0x2a2f45, 1).fillRect(0, FLOOR, W, H - FLOOR);
    g.fillStyle(0x232839, 1);
    for (let x = 0; x < W; x += 76) g.fillRect(x + 38, FLOOR, 38, H - FLOOR);
    g.fillStyle(0x4a5270, 1).fillRect(0, FLOOR, W, 3);

    const solids = this.physics.add.staticGroup();
    solids.add(this.add.zone(W / 2, FLOOR + 30, W, 60));
    for (const c of CRATES) {
      const top = FLOOR - c.h;
      g.fillStyle(0x6b4a2b, 1).fillRect(c.x - c.w / 2, top, c.w, c.h);
      g.lineStyle(4, 0x3d2914, 1).strokeRect(c.x - c.w / 2 + 2, top + 2, c.w - 4, c.h - 4);
      g.lineBetween(c.x - c.w / 2 + 4, top + 4, c.x + c.w / 2 - 4, FLOOR - 4);
      g.fillStyle(0xffb347, 0.5).fillRect(c.x - c.w / 2, top, c.w, 3);
      solids.add(this.add.zone(c.x, top + c.h / 2, c.w, c.h));
    }

    const player = this.add.zone(W / 2, FLOOR - BODY_H / 2, BODY_W, BODY_H);
    this.physics.add.existing(player);
    this.body = player.body as Phaser.Physics.Arcade.Body;
    this.body.setSize(BODY_W, BODY_H).setCollideWorldBounds(true);
    this.physics.add.collider(player, solids);

    this.iggy = IggySpine.create(this, 10);
    if (!this.iggy?.has(0)) this.fallback = this.add.image(0, 0, 'iggy-cut').setOrigin(0.5, 1).setDepth(10);
  }

  override update(_t: number, ms: number) {
    const dt = Math.min(0.05, ms / 1000), body = this.body, inp = this.input2;
    const ground = body.blocked.down || body.touching.down;
    const { left, right, jump: jumpDown, duck } = inp;

    // jump input, as in the game: a short buffer before landing, a short hop on early release
    if (jumpDown && !this.jumpHeld) this.jumpBuffer = JUMP_BUFFER;
    if (!jumpDown && this.jumpHeld && body.velocity.y < -SHORT_HOP_SPEED) { body.setVelocityY(body.velocity.y * SHORT_HOP); this.fullJump = false; }
    this.jumpHeld = jumpDown;
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.coyote = ground ? COYOTE : Math.max(0, this.coyote - dt);
    if (ground) this.airJumps = 1;

    // ducking: a shorter hitbox, a crouched shuffle
    const wantDuck = ground && duck;
    if (wantDuck !== this.ducked) {
      this.ducked = wantDuck;
      const bottom = body.bottom;
      body.setSize(BODY_W, wantDuck ? DUCK_H : BODY_H, false);
      body.y = bottom - body.height;
      if (wantDuck) this.say('duck');
    }

    let target = left === right ? 0 : left ? -RUN : RUN;
    const dirHeld = Math.sign(target);
    const blockedAhead = dirHeld < 0 ? body.blocked.left : body.blocked.right;
    if (this.oiled && dirHeld !== 0 && dirHeld === this.sprintDir && !this.ducked && !blockedAhead) this.sprintT += dt;
    else this.sprintT = 0;
    this.sprintDir = dirHeld;
    const sprint = Phaser.Math.Clamp((this.sprintT - SPRINT_AFTER) / SPRINT_RAMP, 0, 1);
    target *= 1 + SPRINT_BOOST * sprint;
    this.lean += ((this.reduced ? 0 : 0.13 * sprint) - this.lean) * Math.min(1, dt * 8);
    if (this.ducked) target = Math.sign(target) * RUN * CRAWL;
    if (target !== 0 && !this.hang) this.facing = Math.sign(target);
    if (this.wallLock <= 0) body.setVelocityX(body.velocity.x + (target - body.velocity.x) * Math.min(1, dt * (ground ? 14 : 7)));
    // wall contact: remember which side, with a little grace time after leaving it, and slide down slowly
    const wallL = !ground && (body.blocked.left || body.touching.left), wallR = !ground && (body.blocked.right || body.touching.right);
    if (wallL || wallR) {
      this.wallCoyote = WALL_COYOTE;
      this.wallDir = wallL ? 1 : -1;
      if (body.velocity.y > WALL_SLIDE) body.setVelocityY(WALL_SLIDE);
    } else this.wallCoyote = Math.max(0, this.wallCoyote - dt);
    this.wallLock = Math.max(0, this.wallLock - dt);

    this.ledge(dt, ground, left, right, duck);
    if (this.jumpBuffer > 0 && this.coyote <= 0 && this.wallCoyote > 0) {
      // a wall kick
      body.setVelocity(this.wallDir * RUN * 1.05, -JUMP * 0.95);
      this.facing = this.wallDir;
      this.wallLock = 0.2;
      this.airJumps = 1;
      this.wallCoyote = this.jumpBuffer = 0;
      this.fullJump = false;
      this.say('wall');
    }

    if (dirHeld && Math.abs(body.velocity.x) > 40) {
      this.walked += Math.abs(body.velocity.x) * dt;
      if (this.walked > 60) { this.say(dirHeld < 0 ? 'left' : 'right'); if (this.ducked) this.say('crawl'); }
    } else this.walked = 0;

    // jump and double jump
    if (this.hang) { /* hanging or climbing: ledge() has it */ }
    else if (this.jumpBuffer > 0 && this.coyote > 0) {
      body.setVelocityY(-JUMP);
      this.jumpBuffer = this.coyote = 0;
      this.fullJump = true;
      this.say('jump');
    } else if (this.jumpBuffer > 0 && !ground && this.coyote <= 0 && this.airJumps > 0) {
      body.setVelocityY(-JUMP * DOUBLE_JUMP);
      this.airJumps--;
      this.jumpBuffer = 0;
      this.fullJump = false;
      this.spinT = this.reduced ? 0 : 0.5;
      this.tuckT = 0.42;
      this.say('double');
    }
    if (this.fullJump && !ground && body.velocity.y >= 0) { this.fullJump = false; this.say('high'); }
    if (ground && !this.wasGround && this.prevVy > 220) this.landSquash = Math.min(1, this.prevVy / 700);
    this.wasGround = ground;
    this.prevVy = body.velocity.y;

    // draw him as the game does
    this.landSquash = Math.max(0, this.landSquash - dt * 4);
    const stretch = this.reduced || ground ? 0 : Phaser.Math.Clamp(Math.abs(body.velocity.y) / 1800, 0, 0.18);
    const squash = this.reduced ? 0 : this.landSquash * 0.28;
    this.duckAmt += ((this.ducked ? 1 : 0) - this.duckAmt) * Math.min(1, dt * (this.reduced ? 60 : 20));
    const sx = this.facing * 1.15 * (1 - stretch * 0.6 + squash), sy = 1.15 * (1 + stretch - squash) * (1 - 0.1 * this.duckAmt);
    this.spinT = Math.max(0, this.spinT - dt);
    this.tuckT = Math.max(0, this.tuckT - dt);
    const sp = this.spinT > 0 ? 1 - this.spinT / 0.5 : 1;
    const spin = (this.spinT > 0 ? Math.PI * 2 * (1 - Math.pow(1 - sp, 2)) : 0) + this.lean;
    const x = body.center.x, y = body.bottom + 1;
    if (this.iggy?.has(0)) {
      this.iggy.show({
        suit: 0, gun: 0, fire: 0, x, y, scaleX: sx, scaleY: sy, spin, alpha: 1, onGround: ground, vx: body.velocity.x, vy: body.velocity.y,
        footSpeed: Math.abs(body.velocity.x), scramble: false, duck: this.duckAmt, hanging: !!this.hang, climb: this.hang?.climb ?? -1, kick: this.hangKick(), tuck: this.tuckT > 0 && !ground,
        dash: false, pound: false, fidget: !this.reduced, sway: !this.reduced,
      });
    } else if (this.fallback) {
      this.fallback.setPosition(x, y).setScale(Math.sign(sx) * 0.08, 0.08 * (1 - 0.3 * this.duckAmt)).setRotation(spin * Math.sign(sx));
    }
  }

  /** The game's ledge hang (PlayScene.ledge): falling beside an edge with his hands level with it, he grabs on. Jump, or
   *  holding toward the wall a moment, climbs; Duck or pressing away lets go; Jump while pressing away kicks off the wall. */
  private ledge(dt: number, ground: boolean, left: boolean, right: boolean, duck: boolean) {
    const body = this.body;
    this.hangLock = Math.max(0, this.hangLock - dt);
    if (!this.hang) {
      if (ground || duck || this.hangLock > 0 || body.velocity.y < -120) return;
      const hands = body.bottom - HANG_DROP;
      for (const b of LEDGES) {
        if (hands > b.top + 10 || hands < b.top - 24) continue;
        const side = body.right >= b.x - 6 && body.right <= b.x + 4 ? 1 : body.left >= b.x + b.w - 4 && body.left <= b.x + b.w + 6 ? -1 : 0;
        if (!side) continue;
        const toward = side > 0 ? right || body.velocity.x > 30 || body.blocked.right || body.touching.right : left || body.velocity.x < -30 || body.blocked.left || body.touching.left;
        if (!toward) continue;
        this.hang = { b, side, climb: -1, hold: 0, t: 0 };
        body.setAllowGravity(false);
        this.facing = side;
        this.spinT = this.tuckT = this.coyote = this.wallCoyote = 0;
        this.airJumps = 1;
        this.fullJump = false;
        this.placeHang();
        this.say('hang');
        break;
      }
      return;
    }
    const h = this.hang;
    if (h.climb < 0) {
      const toward = h.side > 0 ? right && !left : left && !right, away = h.side > 0 ? left && !right : right && !left;
      h.hold = toward ? h.hold + dt : 0;
      h.t += dt;
      if (this.jumpBuffer > 0 && away) {
        this.releaseHang();
        body.setVelocity(-h.side * RUN * 1.05, -JUMP * 0.95);
        this.facing = -h.side;
        this.wallLock = 0.2;
        this.say('wall');
      } else if (this.jumpBuffer > 0 || h.hold >= HANG_AUTO) {
        h.climb = 0;
        body.checkCollision.none = true;
      } else if (duck || away) {
        this.releaseHang();
        this.hangLock = 0.35;
        if (away) { this.wallCoyote = HANG_KICK_GRACE; this.wallDir = -h.side; }
      }
      this.jumpBuffer = 0;
      if (this.hang) this.placeHang();
      return;
    }
    h.climb += dt / CLIMB_TIME;
    this.jumpBuffer = 0;
    this.placeHang();
    if (h.climb >= 1) { this.releaseHang(); this.say('climb'); }
  }

  private placeHang() {
    const h = this.hang;
    if (!h) return;
    const body = this.body, b = h.b, wx = h.side > 0 ? b.x : b.x + b.w;
    const ease = (u: number) => u * u * (3 - 2 * u);
    let cx = wx - h.side * HANG_OFF, bottom = b.top + HANG_DROP;
    if (h.climb >= 0) {
      const u = Math.min(1, h.climb / 0.55), v = Math.max(0, (h.climb - 0.55) / 0.45);
      bottom = b.top + HANG_DROP * (1 - ease(u)) - Math.sin(Math.PI * v) * 4;
      cx = wx - h.side * HANG_OFF * (1 - 0.4 * ease(u)) + h.side * (HANG_OFF * 0.6 + 20) * ease(v);
    }
    body.reset(cx, bottom - body.height / 2);
  }

  private releaseHang() {
    if (!this.hang) return;
    this.hang = null;
    this.body.setAllowGravity(true);
    this.body.checkCollision.none = false;
  }

  /** 1 the moment he catches a ledge, fading to 0: his feet scrabble at the wall (none with reduced motion) */
  private hangKick() {
    const h = this.hang;
    if (!h || h.climb >= 0 || this.reduced) return 0;
    const k = 1 - h.t / HANG_SCRAMBLE;
    return k > 0 ? k * k * (3 - 2 * k) : 0;
  }

  private said = new Set<PracticeMove>();
  private say(m: PracticeMove) {
    if (this.said.has(m)) return;
    this.said.add(m);
    this.game.events.emit('move', m);
  }
}

export function createPractice(parent: HTMLElement, input: PracticeInput, reduced: boolean): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: W,
    height: H,
    backgroundColor: '#0d1530',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: GRAVITY }, debug: false } },
    scene: [PracticeScene],
    plugins: { scene: [{ key: 'spine.SpinePlugin', plugin: SpinePlugin, mapping: 'spine' }] },
    // keys come from the page (only while the yard has focus), so Phaser keeps its hands off the keyboard
    input: { keyboard: false },
    audio: { noAudio: true },
    callbacks: { preBoot: (g) => { g.registry.set('input', input); g.registry.set('reduced', reduced); } },
  });
}
