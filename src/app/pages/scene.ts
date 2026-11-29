import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { seededRandom } from '../daily';

/**
 * Composed scenes for the landing page: a sky, a moon or sun, three layers of land drawn in code (towers, crooked
 * houses, dunes, ice, mushrooms...), weather, and cut-outs of the concept art (Iggy and a boss, sometimes an enemy)
 * standing in it. Nothing here is a painting, so it stays sharp at any size and every layer can drift on its own.
 */

export type Land = 'towers' | 'crooked' | 'ruins' | 'sunken' | 'islands' | 'caps' | 'trenches' | 'ice' | 'dunes' | 'cliffs' | 'gates' | 'clouds' | 'stacks';
export type Weather = 'rain' | 'flakes' | 'sand' | 'bubbles' | 'stars' | 'spores' | 'embers' | 'snow' | 'wind' | 'none';

export interface Cast {
  /** a file in /public/art/cut */
  src: string;
  /** height, as a share of the stage's height */
  h: number;
  /** left edge (or right edge with `right`), as a share of the stage's width */
  x: number;
  right?: boolean;
  /** how far above the ground line it floats, as a share of the stage's height */
  lift?: number;
  flip?: boolean;
  /** drawn behind the near ground (so the ground covers its feet) */
  back?: boolean;
}

export interface SceneDef {
  id: string;
  seed: number;
  sky: [string, string, string];
  orb: { kind: 'moon' | 'sun' | 'swirl' | 'ring' | 'none'; color: string; x: number; y: number; r: number };
  land: Land;
  /** far, middle and near land colours */
  ink: [string, string, string];
  glow: string;
  weather: Weather;
  lightning?: boolean;
  /** windows, lamps or embers on the middle layer */
  lights?: string;
  cast: Cast[];
  /** a short description of the scene, read out in place of the picture */
  label: string;
}

const W = 1600, H = 900;
const isBoss = (c: Cast) => !!c.right && !!c.back && !c.src.startsWith('iggy-');
let uidCount = 0;

/** A path closed along the bottom, through the given points. */
const closed = (pts: [number, number][]) => `M0 ${H} ` + pts.map(([x, y]) => `L${x.toFixed(0)} ${y.toFixed(0)}`).join(' ') + ` L${W} ${H} Z`;

/** A smooth band: a sum of a few sine waves around `base`. */
function rolling(rnd: () => number, base: number, amp: number, step = 20) {
  const waves = [0, 1, 2].map(() => ({ f: 0.002 + rnd() * 0.006, p: rnd() * 6.3, a: amp * (0.4 + rnd() * 0.6) }));
  const pts: [number, number][] = [];
  for (let x = 0; x <= W; x += step) pts.push([x, base - waves.reduce((s, w) => s + Math.sin(x * w.f + w.p) * w.a, 0)]);
  return closed(pts);
}

/** One layer of land of the given kind, its top around `base` (bigger `scale` = taller, nearer shapes). */
function landPath(kind: Land, rnd: () => number, base: number, scale: number): string {
  const pts: [number, number][] = [];
  let x = -20;
  const r = (a: number, b: number) => a + rnd() * (b - a);
  switch (kind) {
    case 'towers': case 'stacks': case 'ruins': case 'sunken': {
      pts.push([x, base]);
      while (x < W + 20) {
        const w = r(50, 130) * scale, h = r(60, 260) * scale, top = base - h;
        pts.push([x, top]);
        if (kind === 'stacks' && rnd() < 0.5) { // chimneys
          const cx = x + w * r(0.2, 0.6), ch = r(80, 200) * scale;
          pts.push([cx, top], [cx, top - ch], [cx + 16 * scale, top - ch], [cx + 16 * scale, top]);
        } else if (kind === 'towers' && rnd() < 0.4) { // spires and masts
          const cx = x + w / 2;
          pts.push([cx - 10 * scale, top], [cx, top - r(40, 120) * scale], [cx + 10 * scale, top]);
        } else if (kind === 'ruins' && rnd() < 0.7) { // broken tops
          for (let i = 1; i < 4; i++) pts.push([x + (w * i) / 4, top + r(-30, 40) * scale]);
        }
        pts.push([x + w, top]);
        x += w;
        if (rnd() < 0.35) { pts.push([x, base - r(0, 30) * scale]); x += r(10, 60) * scale; pts.push([x, base - r(0, 30) * scale]); }
      }
      pts.push([W + 20, base]);
      return closed(pts);
    }
    case 'crooked': {
      pts.push([x, base]);
      while (x < W + 20) {
        const w = r(60, 120) * scale, h = r(90, 220) * scale, lean = r(-30, 30) * scale, top = base - h;
        pts.push([x, base - h * 0.3], [x + lean, top], [x + w / 2 + lean * 1.5, top - r(60, 140) * scale], [x + w + lean, top], [x + w, base - h * 0.3]);
        x += w + r(0, 40) * scale;
        pts.push([x, base]);
      }
      return closed(pts);
    }
    case 'trenches': {
      pts.push([x, base]);
      while (x < W + 20) {
        const w = r(90, 200) * scale;
        pts.push([x + w * 0.3, base - r(10, 40) * scale], [x + w * 0.5, base + 20 * scale], [x + w * 0.7, base - r(10, 50) * scale]);
        if (rnd() < 0.5) { const px = x + w * 0.8; pts.push([px, base - 20 * scale], [px + 4, base - r(60, 120) * scale], [px + 10, base - 20 * scale]); }
        x += w;
        pts.push([x, base - r(0, 20) * scale]);
      }
      return closed(pts);
    }
    case 'ice': {
      pts.push([x, base]);
      while (x < W + 20) {
        const w = r(80, 240) * scale;
        pts.push([x + w * r(0.2, 0.5), base - r(60, 260) * scale], [x + w * r(0.55, 0.8), base - r(30, 140) * scale]);
        x += w;
        pts.push([x, base - r(0, 20) * scale]);
      }
      return closed(pts);
    }
    case 'islands': // a low rim of rocks; the floating islands are drawn separately
    case 'dunes': case 'clouds': case 'gates':
      return rolling(rnd, base, (kind === 'dunes' ? 70 : kind === 'clouds' ? 40 : 18) * scale, kind === 'clouds' ? 12 : 20);
    case 'caps': case 'cliffs':
      return rolling(rnd, base, 30 * scale);
  }
}

/** Shapes standing on top of a layer: mushrooms, floating islands, turbines, cloud puffs, lock gates. */
function props(kind: Land, rnd: () => number, base: number, scale: number): string {
  const r = (a: number, b: number) => a + rnd() * (b - a);
  let d = '';
  const n = kind === 'clouds' ? 14 : 6;
  for (let i = 0; i < n; i++) {
    const cx = r(0, W), s = r(0.6, 1.3) * scale;
    if (kind === 'caps') {
      const h = r(120, 320) * s, cw = r(90, 180) * s;
      d += `M${cx - 10 * s} ${base} L${cx - 8 * s} ${base - h} L${cx + 8 * s} ${base - h} L${cx + 10 * s} ${base} Z `;
      d += `M${cx - cw} ${base - h + 10 * s} Q${cx} ${base - h - cw * 0.9} ${cx + cw} ${base - h + 10 * s} Z `;
    } else if (kind === 'islands') {
      const y = r(base - 420, base - 120), w = r(80, 220) * s;
      d += `M${cx - w} ${y} L${cx + w} ${y} L${cx + w * 0.4} ${y + w * 0.5} L${cx} ${y + w * 0.9} L${cx - w * 0.5} ${y + w * 0.4} Z `;
    } else if (kind === 'cliffs') {
      const tx = i % 2 ? r(0, W * 0.25) : r(W * 0.75, W), y = base - r(80, 260) * s, R = 50 * s;
      d += `M${tx - 4} ${base} L${tx - 4} ${y} L${tx + 4} ${y} L${tx + 4} ${base} Z `;
      for (let b = 0; b < 3; b++) { const a = (b * 2.1) + r(0, 1); d += `M${tx} ${y} L${tx + Math.cos(a) * R} ${y + Math.sin(a) * R} L${tx + Math.cos(a + 0.25) * R} ${y + Math.sin(a + 0.25) * R} Z `; }
    } else if (kind === 'clouds') {
      const y = base - r(-20, 60), R = r(50, 120) * s;
      d += `M${cx - R} ${y} a${R} ${R} 0 0 1 ${R * 2} 0 Z `;
    } else if (kind === 'gates' && i < 3) {
      const gx = (W / 3) * i + r(60, 300), gh = r(200, 340) * scale;
      d += `M${gx} ${base} L${gx} ${base - gh} L${gx + 40 * scale} ${base - gh} L${gx + 40 * scale} ${base} Z M${gx} ${base - gh} L${gx + 220 * scale} ${base - gh} L${gx + 220 * scale} ${base - gh + 26 * scale} L${gx} ${base - gh + 26 * scale} Z `;
    } else if (kind === 'sunken' && i < 4) { // waterline
      d += '';
    }
  }
  return d;
}

@Component({
  selector: 'app-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'img', '[attr.aria-label]': 'def().label', '[class.duel]': 'def().cast.some(isBoss)', '[style.--glow]': 'def().glow', '[style.--s0]': 'def().sky[0]', '[style.--s1]': 'def().sky[1]', '[style.--s2]': 'def().sky[2]' },
  styles: `
    :host { --ground: 9%; container-type: size; position: absolute; inset: 0; overflow: hidden; display: block; contain: paint; background: linear-gradient(to bottom, var(--s0), var(--s1) 55%, var(--s2)); }
    .layer { position: absolute; inset: -4% -4% 0; width: 108%; height: 104%; }
    svg.layer { display: block; }
    .orb { position: absolute; border-radius: 50%; translate: -50% -50%; }
    .moon { background: radial-gradient(circle at 30% 34%, rgb(60 70 100 / .16) 0 7%, transparent 8%), radial-gradient(circle at 63% 42%, rgb(60 70 100 / .2) 0 11%, transparent 12%), radial-gradient(circle at 46% 72%, rgb(60 70 100 / .14) 0 8%, transparent 9%), radial-gradient(circle at 74% 70%, rgb(60 70 100 / .12) 0 5%, transparent 6%), radial-gradient(circle at 22% 58%, rgb(60 70 100 / .1) 0 4%, transparent 5%), radial-gradient(circle at 36% 32%, #fff 0, var(--oc) 42%, color-mix(in srgb, var(--oc) 62%, #2a3350) 100%); box-shadow: 0 0 60px 10px color-mix(in srgb, var(--oc) 30%, transparent), 0 0 240px 60px color-mix(in srgb, var(--oc) 12%, transparent); }
    .sun { background: radial-gradient(circle, #fff 0, var(--oc) 40%, color-mix(in srgb, var(--oc) 70%, transparent) 70%, transparent 72%); box-shadow: 0 0 140px 60px color-mix(in srgb, var(--oc) 40%, transparent); }
    .swirl { background: repeating-conic-gradient(from 0deg, var(--oc) 0 12deg, color-mix(in srgb, var(--oc) 70%, #000) 12deg 24deg); mask: radial-gradient(circle, #000 64%, transparent 66%); box-shadow: 0 0 120px 30px color-mix(in srgb, var(--oc) 35%, transparent); filter: blur(.4px); }
    .ring { border: .9vmin solid var(--oc); box-shadow: 0 0 40px 8px var(--oc), inset 0 0 40px 8px var(--oc); }
    .haze { position: absolute; inset: 0; background: linear-gradient(to bottom, transparent 40%, color-mix(in srgb, var(--glow) 18%, transparent) 72%, transparent 90%); mix-blend-mode: screen; pointer-events: none; }
    .shade { position: absolute; inset: 0; background: radial-gradient(ellipse 90% 80% at 50% 45%, transparent 50%, rgb(0 0 0 / .55) 100%), linear-gradient(to bottom, rgb(0 0 0 / .25), transparent 25%); pointer-events: none; }
    .cast { position: absolute; bottom: calc(var(--ground) + var(--lift, 0%)); height: var(--h); width: auto; max-width: none;
            filter: drop-shadow(0 0 1.6vmin color-mix(in srgb, var(--glow) 55%, transparent)) drop-shadow(0 2vmin 2vmin rgb(0 0 0 / .6)) saturate(1.05); }
    .cast.flip { scale: -1 1; }
    /* tall, narrow stages (phones): a smaller cast, Iggy and the boss at opposite edges, no extras */
    @container (max-aspect-ratio: 1 / 1) {
      .cast { height: calc(var(--h) * .62); }
      :host(.duel) .cast.iggy { left: -2% !important; }
      :host(.duel) .cast.boss { right: -6% !important; }
      :host(.duel) .cast.extra { display: none; }
    }
    /* the near ground, in front of the cast's feet */
    .near { z-index: 2; }
    .cast.front { z-index: 3; }
    .weather { position: absolute; inset: -10%; pointer-events: none; z-index: 4; opacity: .8; }
    :host-context(.motion) .cast { animation: breathe 6s ease-in-out infinite alternate; }
    :host-context(.motion) .cast.lifted { animation: hover 4.5s ease-in-out infinite alternate; }
    :host-context(.motion) .far { animation: drift 26s ease-in-out infinite alternate; }
    :host-context(.motion) .mid { animation: drift 18s ease-in-out infinite alternate-reverse; }
    @keyframes breathe { to { translate: 0 -0.6%; } }
    @keyframes hover { to { translate: 0 -3%; } }
    @keyframes drift { to { translate: 1.6% 0; } }

    /* weather: tiled dots and streaks that slide */
    .weather.w-rain { background: repeating-linear-gradient(105deg, transparent 0 18px, rgb(190 210 255 / .22) 18px 19px, transparent 19px 46px); background-size: 140px 140px; }
    .weather.w-snow, .weather.w-flakes { background-image: radial-gradient(circle, rgb(255 255 255 / .85) 0 1.8px, transparent 2.6px), radial-gradient(circle, rgb(255 255 255 / .55) 0 1.1px, transparent 1.9px), radial-gradient(circle, rgb(255 255 255 / .4) 0 .8px, transparent 1.5px); background-size: 173px 151px, 97px 113px, 61px 67px; background-position: 0 0, 31px 47px, 13px 29px; }
    .weather.w-flakes { opacity: .45; }
    .weather.w-spores { background-image: radial-gradient(circle, rgb(140 255 200 / .85) 0 2px, transparent 4px), radial-gradient(circle, rgb(140 255 200 / .45) 0 1.2px, transparent 3px), radial-gradient(circle, rgb(200 255 230 / .35) 0 .9px, transparent 2px); background-size: 211px 187px, 113px 131px, 71px 83px; background-position: 0 0, 53px 21px, 17px 61px; }
    .weather.w-embers { background-image: radial-gradient(circle, rgb(255 190 90 / .95) 0 1.6px, transparent 3px), radial-gradient(circle, rgb(255 120 40 / .65) 0 1.1px, transparent 2.5px), radial-gradient(circle, rgb(255 80 20 / .5) 0 .8px, transparent 2px); background-size: 197px 173px, 109px 127px, 67px 79px; background-position: 0 0, 41px 63px, 23px 11px; }
    .weather.w-sand, .weather.w-wind { background: repeating-linear-gradient(178deg, transparent 0 40px, rgb(255 220 170 / .14) 40px 41px, transparent 41px 90px); background-size: 400px 90px; }
    .weather.w-wind { background: repeating-linear-gradient(176deg, transparent 0 60px, rgb(220 255 245 / .18) 60px 61px, transparent 61px 130px); background-size: 600px 130px; }
    .weather.w-bubbles { background-image: radial-gradient(circle, transparent 0 3px, rgb(200 255 240 / .45) 3.5px 4.5px, transparent 5px), radial-gradient(circle, transparent 0 1.5px, rgb(200 255 240 / .35) 2px 2.6px, transparent 3px), radial-gradient(circle, rgb(200 255 240 / .3) 0 1px, transparent 1.8px); background-size: 263px 229px, 139px 157px, 83px 97px; background-position: 0 0, 61px 37px, 19px 71px; opacity: .6; }
    .weather.w-stars { background-image: radial-gradient(circle, #fff 0 1px, transparent 1.6px), radial-gradient(circle, rgb(255 180 255 / .8) 0 1px, transparent 1.8px), radial-gradient(circle, rgb(180 220 255 / .7) 0 .7px, transparent 1.3px); background-size: 131px 113px, 191px 167px, 59px 71px; background-position: 0 0, 53px 83px, 21px 37px; opacity: .9; }
    :host-context(.motion) .weather.w-rain { animation: rain .5s linear infinite; }
    :host-context(.motion) .weather.w-snow, :host-context(.motion) .weather.w-flakes { animation: fall 14s linear infinite; }
    :host-context(.motion) .weather.w-spores, :host-context(.motion) .weather.w-embers, :host-context(.motion) .weather.w-bubbles { animation: rise 16s linear infinite; }
    :host-context(.motion) .weather.w-sand, :host-context(.motion) .weather.w-wind { animation: blow 3s linear infinite; }
    :host-context(.motion) .weather.w-stars { animation: twinkle 5s ease-in-out infinite alternate; }
    @keyframes rain { to { background-position: -36px 140px; } }
    @keyframes fall { to { background-position: 40px 151px, -20px 113px, 10px 67px; } }
    @keyframes rise { to { background-position: 30px -187px, -20px -262px, 8px -166px; } }
    @keyframes blow { to { background-position: -400px 0; } }
    @keyframes twinkle { to { opacity: .45; } }
    .flash { position: absolute; inset: 0; background: rgb(220 230 255); opacity: 0; pointer-events: none; z-index: 1; mix-blend-mode: screen; }
    /* lightning: two quick flickers every 9 seconds, never more than three flashes a second (WCAG 2.3.1) */
    :host-context(.motion) .flash.on { animation: flash 9s linear infinite; }
    @keyframes flash { 0%, 90%, 92.5%, 94%, 100% { opacity: 0; } 91% { opacity: .22; } 93.3% { opacity: .14; } }
    @media (forced-colors: active) { :host { forced-color-adjust: none; } }
  `,
  template: `
    @let d = def();
    <div class="orb {{ d.orb.kind }}" [style.left.%]="d.orb.x" [style.top.%]="d.orb.y" [style.width.vmin]="d.orb.r" [style.height.vmin]="d.orb.r" [style.--oc]="d.orb.color"></div>
    <div class="flash" [class.on]="!!d.lightning"></div>
    <svg class="layer far" [attr.viewBox]="'0 0 ' + W + ' ' + H" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path [attr.d]="paths().far" [attr.fill]="d.ink[0]"/><path [attr.d]="paths().farProps" [attr.fill]="d.ink[0]"/></svg>
    <svg class="layer mid" [attr.viewBox]="'0 0 ' + W + ' ' + H" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path [attr.d]="paths().mid" [attr.fill]="d.ink[1]"/><path [attr.d]="paths().midProps" [attr.fill]="d.ink[1]"/>
      @if (d.lights) {
        <clipPath [attr.id]="uid + '-c'"><path [attr.d]="paths().mid"/></clipPath>
        <g [attr.clip-path]="'url(#' + uid + '-c)'">@for (l of paths().lights; track $index) { <rect [attr.x]="l[0]" [attr.y]="l[1]" width="7" height="10" [attr.fill]="d.lights" [attr.opacity]="l[2]"/> }</g>
      }
    </svg>
    <div class="haze"></div>
    @for (c of back(); track c.src) { <img class="cast" [class]="role(c)" [class.flip]="c.flip" [class.lifted]="!!c.lift" [src]="'art/cut/' + c.src + '.webp'" alt="" [attr.loading]="eager() ? 'eager' : 'lazy'" [attr.fetchpriority]="eager() ? 'high' : null" decoding="async" [style]="pos(c)"/> }
    <svg class="layer near" [attr.viewBox]="'0 0 ' + W + ' ' + H" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path [attr.d]="paths().near" [attr.fill]="d.ink[2]" [attr.stroke]="d.glow" stroke-opacity=".35" stroke-width="3"/></svg>
    @for (c of front(); track c.src) { <img class="cast front" [class]="role(c)" [class.flip]="c.flip" [class.lifted]="!!c.lift" [src]="'art/cut/' + c.src + '.webp'" alt="" [attr.loading]="eager() ? 'eager' : 'lazy'" [attr.fetchpriority]="eager() ? 'high' : null" decoding="async" [style]="pos(c)"/> }
    <div class="weather w-{{ d.weather }}"></div>
    <div class="shade"></div>
  `,
})
export class SceneArt {
  readonly def = input.required<SceneDef>();
  /** the first thing on the page: load its pictures straight away */
  readonly eager = input(false);
  /** unique per scene, for the clip path's id */
  protected readonly uid = 'sc' + (++uidCount);
  protected readonly W = W;
  protected readonly H = H;
  protected readonly back = computed(() => this.def().cast.filter((c) => c.back));
  protected readonly front = computed(() => this.def().cast.filter((c) => !c.back));

  protected readonly paths = computed(() => {
    const d = this.def(), rnd = seededRandom(d.seed);
    const kind = d.land;
    const far = landPath(kind, rnd, 640, 0.8), mid = landPath(kind, rnd, 730, 1);
    const near = kind === 'islands' || kind === 'clouds' ? landPath(kind, rnd, 840, 0.6) : rolling(rnd, 830, kind === 'dunes' || kind === 'ice' ? 26 : 8, 40);
    const lights: [number, number, number][] = [];
    if (d.lights) for (let i = 0; i < 160; i++) lights.push([Math.round(rnd() * W), Math.round(480 + rnd() * 300), +(0.35 + rnd() * 0.6).toFixed(2)]);
    return {
      far, mid, near, lights,
      farProps: props(kind, rnd, 640, 0.7),
      midProps: props(kind, rnd, 730, 1),
    };
  });

  protected readonly isBoss = isBoss;
  protected role(c: Cast) { return c.src.startsWith('iggy-') ? 'iggy' : isBoss(c) ? 'boss' : 'extra'; }

  protected pos(c: Cast) {
    return {
      '--h': `${c.h * 100}%`,
      '--lift': `${(c.lift ?? 0) * 100}%`,
      [c.right ? 'right' : 'left']: `${c.x * 100}%`,
      '--s': '1',
    } as Record<string, string>;
  }
}

/** suit by level number: he wins better ones as he goes */
const suitFor = (n: number) => (n <= 2 ? 'iggy-rusty' : n <= 4 ? 'iggy-patchwork' : n <= 7 ? 'iggy-steel' : n <= 10 ? 'iggy-night' : 'iggy-gold');
const iggy = (n: number, h = 0.44): Cast => ({ src: suitFor(n), h, x: 0.37 });
const boss = (src: string, h: number, extra: Partial<Cast> = {}): Cast => ({ src, h, x: 0.05, right: true, back: true, ...extra });

/** One scene per world, by level id. */
export const WORLD_SCENES: Record<string, SceneDef> = {
  rooftops: { id: 'rooftops', seed: 11, sky: ['#04060c', '#141d36', '#34456a'], orb: { kind: 'moon', color: '#dfe7fb', x: 72, y: 20, r: 18 }, land: 'towers', ink: ['#1b2540', '#0e1528', '#05080f'], glow: '#9fb6ff', weather: 'rain', lightning: true, lights: '#ffcf7a',
    cast: [iggy(1), boss('enforcer-nine', 0.6, { flip: true }), { src: 'death-ray', h: 0.15, x: 0.52, lift: 0.52, back: true }], label: 'Iggy on the rain-soaked rooftops at night, with Enforcer Nine waiting under the moon.' },
  hollow: { id: 'hollow', seed: 22, sky: ['#08071a', '#2a1f4a', '#6b4f8f'], orb: { kind: 'swirl', color: '#f3e9c6', x: 30, y: 22, r: 20 }, land: 'crooked', ink: ['#2a1f45', '#170f2a', '#08040f'], glow: '#c9b3ff', weather: 'flakes', lights: '#ffd98a',
    cast: [iggy(2), boss('grandfather-gloom', 0.7, { flip: true })], label: 'Crooked striped houses under a swirly moon in Spindle Hollow, and Grandfather Gloom ticking towards Iggy.' },
  wastes: { id: 'wastes', seed: 33, sky: ['#2a0f0c', '#7a2f18', '#e8904a'], orb: { kind: 'sun', color: '#ffcf7a', x: 60, y: 58, r: 30 }, land: 'ruins', ink: ['#6a2a16', '#3a160d', '#1c0a06'], glow: '#ffb070', weather: 'sand',
    cast: [iggy(3), boss('dust-scorpion', 0.5, { flip: true }), { src: 'rust-hound', h: 0.17, x: 0.5, back: true }], label: 'A dust-choked desert at sunset in the Rust Wastes, with a Rust Hound and the Dust Scorpion closing in.' },
  drowned: { id: 'drowned', seed: 44, sky: ['#0a4a42', '#063a36', '#021412'], orb: { kind: 'sun', color: '#bff5e0', x: 50, y: -6, r: 46 }, land: 'sunken', ink: ['#0b3c35', '#062823', '#021210'], glow: '#5fe0b4', weather: 'bubbles', lights: '#9fffe0',
    cast: [iggy(4), boss('deep-diver', 0.62, { flip: true })], label: 'Light falling through deep green water onto the towers of the Drowned Metropolis, where the Deep Diver stalks.' },
  void: { id: 'void', seed: 55, sky: ['#07000f', '#22083d', '#5a1270'], orb: { kind: 'ring', color: '#ff4fd8', x: 66, y: 34, r: 34 }, land: 'islands', ink: ['#2a0f45', '#1a0830', '#0b0316'], glow: '#ff7ae6', weather: 'stars',
    cast: [iggy(5), boss('neon-warden', 0.52, { lift: 0.16, x: 0.12, flip: true })], label: 'Floating islands in the Neon Void, and the Neon Warden hovering inside its ring of light.' },
  spores: { id: 'spores', seed: 66, sky: ['#020c09', '#0b3326', '#25785a'], orb: { kind: 'moon', color: '#9effd0', x: 22, y: 18, r: 12 }, land: 'caps', ink: ['#0d3a2a', '#072419', '#02100b'], glow: '#7dffc0', weather: 'spores',
    cast: [iggy(6), boss('spore-mother', 0.74, { flip: true }), { src: 'gearbat', h: 0.15, x: 0.5, lift: 0.55, back: true }], label: 'Giant glowing mushrooms in the Spore Garden, with gearbats overhead and the Spore Mother rising behind them.' },
  trenches: { id: 'trenches', seed: 77, sky: ['#170705', '#5a1a0c', '#e0813a'], orb: { kind: 'none', color: '#000', x: 0, y: 0, r: 0 }, land: 'trenches', ink: ['#4a1a0e', '#2a0d07', '#120503'], glow: '#ff9a4a', weather: 'embers',
    cast: [iggy(7), boss('iron-marshal', 0.5, { flip: true }), { src: 'skeleton-soldier', h: 0.26, x: 0.52, back: true, flip: true }], label: 'Burning trenches under a red sky, a skeleton soldier, and the Iron Marshal rolling in with its long gun.' },
  glacier: { id: 'glacier', seed: 88, sky: ['#08121f', '#26466a', '#9fd0f0'], orb: { kind: 'moon', color: '#eaf6ff', x: 28, y: 22, r: 14 }, land: 'ice', ink: ['#3a5f80', '#22405c', '#0e1e2e'], glow: '#bfe6ff', weather: 'snow',
    cast: [iggy(8), boss('icebreaker', 0.48)], label: 'Icebergs and snow in the Glacier Yards, and the Icebreaker grinding forward on spiked tracks.' },
  dunes: { id: 'dunes', seed: 99, sky: ['#1e1236', '#b0567a', '#ffcf94'], orb: { kind: 'sun', color: '#fff0c0', x: 34, y: 62, r: 26 }, land: 'dunes', ink: ['#a45a5a', '#6a3248', '#2a1220'], glow: '#ffd9a0', weather: 'sand',
    cast: [iggy(9), boss('dune-dredger', 0.5)], label: 'Glass dunes at dusk, and the Dune Dredger chewing through the sand with its bucket wheel.' },
  gorge: { id: 'gorge', seed: 110, sky: ['#0a1817', '#2c5853', '#94d4c2'], orb: { kind: 'moon', color: '#e6fff8', x: 50, y: 16, r: 10 }, land: 'cliffs', ink: ['#2a4f4a', '#173330', '#081514'], glow: '#a8f0dc', weather: 'wind',
    cast: [iggy(10), boss('gale-warden', 0.7, { flip: true })], label: 'Wind tearing through Turbine Gorge, and the Gale Warden with a giant fan for a chest.' },
  locks: { id: 'locks', seed: 121, sky: ['#03141a', '#0d3b3f', '#3f9c88'], orb: { kind: 'moon', color: '#d6fff2', x: 74, y: 18, r: 12 }, land: 'gates', ink: ['#124a46', '#0a302e', '#031615'], glow: '#6fd6b8', weather: 'rain',
    cast: [iggy(11), boss('brass-kraken', 0.56)], label: 'Flooded lock gates in the rain at the Sunken Locks, and the Brass Kraken surfacing.' },
  skydocks: { id: 'skydocks', seed: 132, sky: ['#0b1a44', '#3d6cb2', '#d6e8ff'], orb: { kind: 'sun', color: '#fff6dc', x: 22, y: 64, r: 22 }, land: 'clouds', ink: ['#a9c4e8', '#8aa8d6', '#e6efff'], glow: '#ffffff', weather: 'wind',
    cast: [iggy(12), boss('iron-albatross', 0.46, { lift: 0.2, x: 0.12 })], label: 'Above a sea of clouds at the Sky Docks, with the Iron Albatross airship looming.' },
  plant: { id: 'plant', seed: 143, sky: ['#0f0404', '#3a0d08', '#ff6a2a'], orb: { kind: 'none', color: '#000', x: 0, y: 0, r: 0 }, land: 'stacks', ink: ['#3a120a', '#220905', '#0c0302'], glow: '#ff8a4a', weather: 'embers', lights: '#ffb060',
    cast: [iggy(13), boss('the-reclaimer', 0.76)], label: 'Smokestacks and furnace light at the Reclamation Plant, and the Reclaimer, the machine that took Iggy apart.' },
  foundry: { id: 'foundry', seed: 154, sky: ['#0d0905', '#3a2008', '#ffb347'], orb: { kind: 'none', color: '#000', x: 0, y: 0, r: 0 }, land: 'stacks', ink: ['#3a2410', '#221408', '#0d0703'], glow: '#ffc070', weather: 'embers', lights: '#ffd08a',
    cast: [iggy(14), boss('forgemaster', 0.76)], label: 'Molten metal deep in the Foundry Below, and the Forgemaster with its hammer raised.' },
};

/** The opening scene: Iggy alone in the rain on the first rooftop, the whole road ahead of him. */
export const HERO_SCENE: SceneDef = {
  ...WORLD_SCENES['rooftops'], id: 'hero', seed: 7, orb: { kind: 'moon', color: '#e6edfd', x: 70, y: 26, r: 30 },
  cast: [{ src: 'iggy-rusty', h: 0.62, x: 0.6 }, { src: 'death-ray', h: 0.12, x: 0.12, lift: 0.56, back: true }],
  label: 'Iggy, an old robot in a dented glass dome, stands in the rain on a rooftop under a huge moon.',
};

/** The last scene: dawn over the plant, and Iggy in every suit he wore on the way. */
export const HOME_SCENE: SceneDef = {
  id: 'home', seed: 5, sky: ['#1a1440', '#c0567a', '#ffd38a'], orb: { kind: 'sun', color: '#fff2c4', x: 50, y: 50, r: 38 }, land: 'towers', ink: ['#8a3a5a', '#4a1a38', '#160818'], glow: '#ffd9a0', weather: 'none', lights: '#ffe0a0',
  cast: [
    { src: 'iggy-rusty', h: 0.26, x: 0.08, back: true }, { src: 'iggy-patchwork', h: 0.29, x: 0.22, back: true },
    { src: 'iggy-gold', h: 0.36, x: 0.44 },
    { src: 'iggy-steel', h: 0.29, x: 0.22, right: true, back: true }, { src: 'iggy-night', h: 0.26, x: 0.08, right: true, back: true },
  ],
  label: 'Dawn over the city. Iggy stands in all five of his suits in a row, Gold Circuit in the middle.',
};
