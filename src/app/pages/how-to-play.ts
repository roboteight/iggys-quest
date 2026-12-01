import { Component, DestroyRef, ElementRef, NgZone, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import type { PracticeInput, PracticeMove } from '../game/practice.scene';
import { RouterLink } from '@angular/router';
import { Action, SettingsService, keyLabel } from '../settings.service';
import { LEVELS } from '../game/levels';
import { FocusOnLoad } from './focus-heading';
import { Reveal } from './reveal';
import { Topbar } from './topbar';

type Move = keyof PracticeInput;
/** the shortest press an arrow button gives (ms) */
const MIN_HOLD = 320;
type Goal = PracticeMove;
const GOALS: { id: Goal; text: string }[] = [
  { id: 'right', text: 'Walk right' },
  { id: 'left', text: 'Walk left' },
  { id: 'jump', text: 'Jump' },
  { id: 'high', text: 'Hold Up for a high jump' },
  { id: 'double', text: 'Press Up again in the air for a double jump' },
  { id: 'duck', text: 'Duck' },
  { id: 'crawl', text: 'Crawl: hold Down and walk' },
  { id: 'hang', text: 'Jump at the tall crate and grab its edge' },
  { id: 'climb', text: 'Climb up: press Up, or hold towards the crate' },
  { id: 'wall', text: 'Kick off the crate: hanging, hold away from it and press Up' },
];


/**
 * How to play: what each arrow key does, everywhere Iggy can be (on a roof, in the air, hanging from a ledge, in water,
 * at a portal), with a practice yard to try them in. The yard takes keys only while it has focus, and has on-screen
 * arrow buttons too, so it works with a keyboard, a mouse or a finger. The lessons read fine without the yard.
 */
@Component({
  selector: 'app-how-to-play',
  imports: [RouterLink, FocusOnLoad, Reveal, Topbar],
  host: { class: 'mk', '[class.motion]': 'motion()' },
  styles: `
    main { width: min(100% - 2.5rem, 72rem); margin-inline: auto; padding: calc(var(--bar) + 3rem) 0 5rem; }
    h1 { font-size: clamp(3.4rem, 9vw, 7rem); }
    h1:focus { outline: none; }
    h2 { font-size: clamp(2.2rem, 5vw, 3.6rem); margin-bottom: 1rem; }
    h3 { font-size: 1.9rem; }
    section { margin-top: 4.5rem; }
    .lede { margin: 1rem 0 0; }
    kbd { display: inline-grid; place-items: center; min-width: 2em; padding: .05em .45em; border: 1px solid var(--line-2); border-bottom-width: 3px; border-radius: 7px; background: var(--ink-2); font: 700 .95em/1.4 var(--body); color: var(--text); }

    /* the practice yard */
    .yard { display: grid; grid-template-columns: minmax(0, 1fr) 17rem; gap: 1.4rem; align-items: start; }
    .stage { position: relative; aspect-ratio: 2 / 1; border-radius: 22px; overflow: hidden; border: 2px solid var(--line-2); cursor: pointer;
             background: radial-gradient(ellipse 60% 70% at 50% 100%, rgb(255 122 26 / .22), transparent 70%), linear-gradient(#0d1530, #060914); }
    .stage:focus-visible { outline: 3px solid var(--ember); outline-offset: 4px; }
    .host { position: absolute; inset: 0; }
    .host :is(canvas) { display: block; }
    .still { position: absolute; bottom: 15%; left: 50%; height: 30%; translate: -50% 0; }
    .hint { position: absolute; z-index: 2; inset: 1rem 1rem auto; margin: 0; text-align: center; font-weight: 700; color: var(--text); text-shadow: 0 2px 6px #000; }
    .now { margin: .8rem 0 0; min-height: 1.6em; font-weight: 700; }
    .pad { display: grid; grid-template-areas: ". up ." "left down right"; grid-template-columns: repeat(3, 4.2rem); gap: .5rem; justify-content: center; margin-top: 1rem; }
    .pad button { min-height: 4.2rem; border-radius: 14px; border: 2px solid var(--line-2); border-bottom-width: 5px; background: var(--ink-2); color: var(--text); font: 700 1.6rem/1 var(--body); cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; }
    .pad button.on { background: var(--ember); color: var(--on-fire); border-color: var(--ember); }
    .pad .up { grid-area: up; } .pad .left { grid-area: left; } .pad .down { grid-area: down; } .pad .right { grid-area: right; }
    .goals h3 { font-size: 1.5rem; margin-bottom: .6rem; }
    .goals ol { list-style: none; margin: 0; padding: 0; display: grid; gap: .45rem; }
    .goals li { display: flex; gap: .6rem; align-items: baseline; color: var(--muted); }
    .goals li::before { content: '○'; color: var(--line-2); font-weight: 700; }
    .goals li.done { color: var(--text); }
    .goals li.done::before { content: '✓'; color: var(--ember); }
    .goals .all { margin: 1rem 0 0; font-weight: 700; color: var(--ember); }

    /* the lessons */
    .keys { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr)); gap: 1.2rem; }
    .key { padding: 1.5rem 1.6rem; border-radius: 22px; background: linear-gradient(160deg, var(--ink-2), var(--ink)); border: 1px solid var(--line); }
    .key header { display: flex; align-items: center; gap: .9rem; margin-bottom: .8rem; }
    .key .cap { display: grid; place-items: center; width: 3.4rem; height: 3.4rem; flex: none; border-radius: 12px; border: 2px solid var(--ember); border-bottom-width: 5px; font: 700 1.7rem/1 var(--body); color: var(--ember); }
    .key .also { margin: 0; color: var(--muted); font-size: .95rem; }
    .key ul, .combos { margin: 0; padding-left: 1.2rem; display: grid; gap: .5rem; }
    .combos { max-width: 60rem; }
    .others { margin: 0; display: grid; grid-template-columns: max-content 1fr; gap: .6rem 1.4rem; max-width: 52rem; }
    .others dt { font-weight: 700; }
    .others dd { margin: 0; color: var(--muted); }
    .cta { display: flex; flex-wrap: wrap; gap: .8rem; margin-top: 1.5rem; }
    @media (max-width: 52rem) { .yard { grid-template-columns: 1fr; } .stage { aspect-ratio: 2 / 1; } .others { grid-template-columns: 1fr; } .others dd { margin-bottom: .6rem; } }
    @media (forced-colors: active) {
      .stage, .key, .pad button, kbd { border-color: CanvasText; }
      .pad button.on { forced-color-adjust: none; background: Highlight; color: HighlightText; }
      .goals li.done::before, .key .cap { color: CanvasText; border-color: CanvasText; }
    }
  `,
  template: `
    <app-topbar />
    <main>
      <p class="kicker">The basics</p>
      <h1 id="how-h" tabindex="-1" appFocusOnLoad class="chrome">How to play</h1>
      <p class="lede">Four arrow keys are all Iggy needs to get home. Left and right walk, Up jumps, Down ducks. Here is everything they do, and a yard to practise in.</p>

      <section aria-labelledby="try-h">
        <h2 id="try-h" data-reveal>Try it</h2>
        <div class="yard">
          <div>
            <div #stage class="stage" tabindex="0" role="group" aria-roledescription="practice yard" aria-labelledby="try-h" aria-describedby="yard-help"
                 (keydown)="key($event, true)" (keyup)="key($event, false)" (blur)="release()" (pointerdown)="stageEl().focus()">
              <div #host class="host" aria-hidden="true"></div>
              @if (failed()) { <img class="still" src="art/cut/iggy-rusty.webp" alt=""/> }
              @if (!focused()) { <p class="hint" aria-hidden="true">Click here or Tab to it, then press the arrow keys, or hold the buttons below</p> }
            </div>
            <p id="yard-help" class="visually-hidden">When the practice yard has focus, the arrow keys move Iggy, and so do your own keys if you changed them in Settings. Press Tab to leave it. The buttons below do the same.</p>
            <p class="now" aria-hidden="true">{{ doing() }}</p>
            <div class="pad" role="group" aria-label="Arrow buttons">
              @for (b of pad; track b.move) {
                <button type="button" [class]="b.cls" [class.on]="held()[b.move]" [attr.aria-label]="b.label"
                        (pointerdown)="press(b.move, true, $event)" (pointerup)="lift(b.move)" (pointercancel)="press(b.move, false)"
                        (keydown.enter)="tap(b.move, $event)" (keydown.space)="tap(b.move, $event)" (contextmenu)="$event.preventDefault()">{{ b.glyph }}</button>
              }
            </div>
          </div>
          <div class="goals">
            <h3 id="goals-h">Moves to try</h3>
            <ol aria-labelledby="goals-h">
              @for (g of goals; track g.id) { <li [class.done]="done().has(g.id)">{{ g.text }}<span class="visually-hidden">{{ done().has(g.id) ? ', done' : ', not done yet' }}</span></li> }
            </ol>
            @if (done().size === goals.length) { <p class="all">All done. Iggy’s ready for the rooftops.</p> }
          </div>
        </div>
        <p class="visually-hidden" aria-live="polite">{{ said() }}</p>
      </section>

      <section aria-labelledby="keys-h">
        <h2 id="keys-h" data-reveal>What each arrow does</h2>
        <ul class="keys">
          <li class="key" data-reveal>
            <header><span class="cap" aria-hidden="true">←→</span><div><h3>Left and right</h3><p class="also">Also {{ others('left') }} and {{ others('right') }}</p></div></header>
            <ul>
              <li>Walk. Hold a key to keep going.</li>
              <li>After picking up an oil can, keep holding a direction to sprint, for as long as the oil lasts.</li>
              <li>In the air, steer the jump.</li>
              <li>Holding Down too, shuffle along at a crawl.</li>
              <li>Hanging from a ledge, push towards the wall to climb up, or away from it to let go.</li>
              <li>At the bottom of a gap, jump while pushing against the side of a building for a wall kick.</li>
            </ul>
          </li>
          <li class="key" data-reveal style="--i:1">
            <header><span class="cap" aria-hidden="true">↑</span><div><h3>Up: jump</h3><p class="also">Also {{ others('jump') }}</p></div></header>
            <ul>
              <li>Tap for a short hop. Hold it for a higher jump.</li>
              <li>Press it again in the air for a double jump. Golden breadboards hang over gaps where you need one.</li>
              <li>Hanging from a ledge, press it to climb up.</li>
              <li>In the Sunken Locks, jump to get Iggy out of the flooded water.</li>
              <li>In a Portal Run, stand in front of a portal and press Up to go through it. Each world you haven’t been to yet hides a bright green breadboard high up: five of them open the way to the Collector. A green puzzle piece on a portal’s sign means the world it leads to still has one.</li>
              <li>In a secret tunnel, jump up through the hatch at the far end to climb out.</li>
              <li>In the Gold Circuit suit, keep holding it after a double jump to fly on jets for about three seconds, then glide.</li>
            </ul>
          </li>
          <li class="key" data-reveal style="--i:2">
            <header><span class="cap" aria-hidden="true">↓</span><div><h3>Down: duck</h3><p class="also">Also {{ others('duck') }}</p></div></header>
            <ul>
              <li>Hold it to crouch. Shots fired while ducking fly low, so they hit crawlers and other small things on the ground.</li>
              <li>Ducking braces Iggy against the wind in Turbine Gorge.</li>
              <li>Crouch on a cracked hatch to break through into a secret tunnel.</li>
              <li>Hanging from a ledge, press it to let go. Hold it as you pass an edge if you don’t want to grab it.</li>
              <li>In the Night Guardian suit, press it in mid-air to ground-pound.</li>
            </ul>
          </li>
        </ul>
      </section>

      <section aria-labelledby="combo-h">
        <h2 id="combo-h" data-reveal>Putting them together</h2>
        <ul class="combos" data-reveal>
          <li><strong>Over a gap:</strong> run at it with Right, hold Up at the edge, and press Up again at the top of the jump if it’s wide.</li>
          <li><strong>Up a tall cliff:</strong> jump at it and Iggy grabs the edge with his hands. Then press Up, or keep holding towards the wall, to climb.</li>
          <li><strong>Off a ledge the other way:</strong> while hanging, hold away from the wall and press Up to kick off it.</li>
          <li><strong>Fell into a gap?</strong> Push against the side of the building and press Up for a wall kick.</li>
          <li><strong>Stomping:</strong> land on top of pylons, walls and most enemies to smash them and bounce.</li>
        </ul>
      </section>

      <section aria-labelledby="other-h">
        <h2 id="other-h" data-reveal>The other keys</h2>
        <dl class="others" data-reveal>
          <dt>Shoot: @for (c of codes('fire'); track c) { <kbd>{{ label(c) }}</kbd> }</dt><dd>Once Iggy has a gun. Hold it to keep firing, or to charge a bigger shot. With no gun, the Steel Sentinel suit dashes instead.</dd>
          <dt>Pause: <kbd>Esc</kbd></dt><dd>Opens the pause menu, with Options and controls.</dd>
          <dt>Change keys</dt><dd>Any of these can be changed on the <a routerLink="/settings">Settings page</a>, where you can also make the game easier.</dd>
          <dt>Gamepad</dt><dd>Left stick or d-pad moves and ducks, A jumps, X, B or a trigger shoots, Start pauses.</dd>
          <dt>Touch screen</dt><dd>The on-screen d-pad works like the arrows (up jumps, down ducks), with Fire and Jump buttons on the right.</dd>
        </dl>
        <div class="cta">
          <a class="b fire big" [routerLink]="['/play', first]">Play the first world <span class="arrow" aria-hidden="true">→</span></a>
          <a class="b big" routerLink="/levels">Choose a world</a>
        </div>
      </section>
    </main>
  `,
})
export class HowToPlayPage {
  private readonly settings = inject(SettingsService);
  protected readonly motion = computed(() => !this.settings.settings().reducedMotion);
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  protected readonly stageEl = computed(() => this.stage().nativeElement);
  protected readonly first = LEVELS[0].id;
  protected readonly goals = GOALS;
  protected readonly label = keyLabel;
  protected readonly pad: { move: Move; cls: string; glyph: string; label: string }[] = [
    { move: 'jump', cls: 'up', glyph: '↑', label: 'Up: jump' },
    { move: 'left', cls: 'left', glyph: '←', label: 'Left: walk left' },
    { move: 'duck', cls: 'down', glyph: '↓', label: 'Down: duck' },
    { move: 'right', cls: 'right', glyph: '→', label: 'Right: walk right' },
  ];

  /** what's held, from the keys (while the yard has focus) and the buttons; the practice scene reads it every frame */
  private readonly input: PracticeInput = { left: false, right: false, jump: false, duck: false };
  protected readonly held = signal<Record<Move, boolean>>({ ...this.input });
  protected readonly focused = signal(false);
  protected readonly failed = signal(false);
  protected readonly done = signal(new Set<Goal>());
  protected readonly said = signal('');
  protected readonly doing = computed(() => {
    const h = this.held();
    if (h.jump) return 'Up: jump (hold it to go higher, press again in the air to double jump)';
    if (h.duck) return h.left || h.right ? 'Down and a direction: crawl' : 'Down: duck';
    if (h.left || h.right) return h.left ? 'Left: walk left' : 'Right: walk right';
    return 'Press an arrow';
  });
  private gone = false;
  private game?: { destroy(removeCanvas: boolean): void; events: { on(e: string, f: (m: Goal) => void): void } };

  constructor() {
    const destroyed = inject(DestroyRef);
    const zone = inject(NgZone);
    const onFocus = (e: FocusEvent) => this.focused.set(e.target === this.stageEl());
    addEventListener('focusin', onFocus);
    destroyed.onDestroy(() => { this.gone = true; removeEventListener('focusin', onFocus); this.game?.destroy(true); this.game = undefined; });
    afterNextRender(() => {
      import('../game/practice.scene').then((m) => {
        if (this.gone) return;
        // (Phaser's loop runs outside Angular; only the checklist ticks come back in)
        const g = zone.runOutsideAngular(() => m.createPractice(this.host().nativeElement, this.input, !this.motion()));
        g.events.on('move', (mv: Goal) => zone.run(() => this.tick(mv)));
        this.game = g;
      }).catch(() => this.failed.set(true));
    });
  }

  /** the player's own bindings for an action, other than the arrow (shown under each lesson) */
  protected others(a: Action) {
    const list = this.codes(a).filter((c) => !c.startsWith('Arrow')).map(keyLabel);
    return list.length ? list.join(' or ') : 'nothing else';
  }
  protected codes(a: Action) { return this.settings.settings().keys[a]; }

  protected key(e: KeyboardEvent, down: boolean) {
    const keys = this.settings.settings().keys;
    const move = (['left', 'right', 'jump', 'duck'] as Move[]).find((m) => keys[m].includes(e.code));
    if (!move) return;
    e.preventDefault();
    if (down && e.repeat) return;
    this.press(move, down);
  }

  /** a key or button going down or up */
  protected press(move: Move, down: boolean, e?: PointerEvent) {
    if (e) {
      e.preventDefault();
      try { (e.target as HTMLElement).setPointerCapture(e.pointerId); } catch { /* (a pointer the browser no longer tracks) */ }
    }
    if (down) this.since[move] = performance.now();
    if (this.input[move] === down) return;
    this.input[move] = down;
    this.held.set({ ...this.input });
  }

  /** A button let go: a quick click on Left, Right or Down still holds it for MIN_HOLD, so each click is a visible step or
   *  crouch (a quick click on Up is a short hop, as a tap is in the game). */
  protected lift(move: Move) {
    const left = MIN_HOLD - (performance.now() - (this.since[move] ?? 0));
    if (move === 'jump' || left <= 0) return this.press(move, false);
    const at = this.since[move];
    setTimeout(() => { if (this.since[move] === at) this.press(move, false); }, left);
  }
  private readonly since: Partial<Record<Move, number>> = {};

  /** Enter or Space on an arrow button: a press long enough to see (a full jump, a few steps) */
  protected tap(move: Move, e: Event) {
    e.preventDefault();
    if ((e as KeyboardEvent).repeat) return;
    this.press(move, true);
    setTimeout(() => this.press(move, false), move === 'jump' ? 350 : 600);
  }

  protected release() {
    for (const m of Object.keys(this.input) as Move[]) this.input[m] = false;
    this.held.set({ ...this.input });
  }

  private tick(g: Goal) {
    if (this.done().has(g)) return;
    const next = new Set(this.done()).add(g);
    this.done.set(next);
    const text = GOALS.find((x) => x.id === g)!.text;
    this.said.set(`Done: ${text}. ${next.size} of ${GOALS.length}.${next.size === GOALS.length ? ' All done.' : ''}`);
  }
}
