import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import { Sheet } from './landing-data';
import { Reveal } from './reveal';

export interface ViewRequest { src: string; alt: string; name: string }

/**
 * A gallery of concept art: one figure at a time, cut out and lit on a spotlight, with its notes beside it, a row of
 * thumbnails to pick another, previous and next buttons, and the full concept sheet a click away. The thumbnails are
 * plain toggle buttons (aria-pressed), so Tab, Enter and Space are all it needs.
 */
@Component({
  selector: 'app-gallery',
  imports: [Reveal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; --c: var(--ember); }
    .head { display: grid; gap: .5rem; margin-bottom: 1.6rem; max-width: 44rem; }
    .count { font: 700 .82rem/1 var(--body); letter-spacing: .24em; text-transform: uppercase; color: var(--c); }
    h3 { font-size: clamp(2.2rem, 5vw, 3.8rem); }
    .tag { margin: 0; color: var(--muted); font-size: 1.1rem; max-width: 46ch; }
    .stage { position: relative; display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); align-items: center; gap: 1rem 3rem;
             min-height: clamp(22rem, 58vh, 40rem); padding: 1.5rem; border-radius: 28px; overflow: hidden; isolation: isolate;
             background: radial-gradient(ellipse 55% 60% at 30% 58%, color-mix(in srgb, var(--c) 30%, transparent), transparent 70%), linear-gradient(160deg, var(--ink-2), var(--ink)); border: 1px solid var(--line); }
    .stage::after { content: ''; position: absolute; left: 6%; right: 48%; bottom: 9%; height: 7%; border-radius: 50%; background: rgb(0 0 0 / .55); filter: blur(14px); z-index: -1; }
    :host(.flip) .stage { grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); }
    :host(.flip) .figure { order: 2; }
    :host(.flip) .stage::after { left: 48%; right: 6%; }
    :host(.flip) .stage { background: radial-gradient(ellipse 55% 60% at 70% 58%, color-mix(in srgb, var(--c) 30%, transparent), transparent 70%), linear-gradient(200deg, var(--ink-2), var(--ink)); }
    .figure { position: relative; height: clamp(18rem, 52vh, 34rem); display: grid; place-items: end center; }
    .figure img { position: absolute; bottom: 0; max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain;
                  filter: drop-shadow(0 0 22px color-mix(in srgb, var(--c) 45%, transparent)) drop-shadow(0 20px 20px rgb(0 0 0 / .5)); }
    :host-context(.motion) .figure img { animation: g-in .6s cubic-bezier(.2, .7, .2, 1); }
    @keyframes g-in { from { opacity: 0; translate: 0 24px; scale: .96; } }
    .info { display: grid; gap: .7rem; align-content: center; }
    .where { margin: 0; font: 700 .85rem/1.2 var(--body); letter-spacing: .18em; text-transform: uppercase; color: var(--c); }
    .name { margin: 0; font: 800 clamp(2rem, 4vw, 3.2rem)/.95 var(--display); text-transform: uppercase; }
    .text { margin: 0; font-size: 1.12rem; color: var(--text); max-width: 38ch; }
    .tools { display: flex; flex-wrap: wrap; gap: .6rem; margin-top: .6rem; }
    .thumbs { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(7.5rem, 1fr)); gap: .7rem; margin: 1.1rem 0 0; padding: 0; }
    .thumb { display: grid; justify-items: center; gap: .35rem; width: 100%; min-height: 44px; padding: .6rem .5rem .55rem; cursor: pointer; color: var(--muted);
             font: 600 .88rem/1.15 var(--body); text-align: center; background: rgb(255 255 255 / .03); border: 1px solid var(--line); border-radius: 16px; }
    .thumb img { width: 100%; height: 4.6rem; object-fit: contain; filter: grayscale(.6) brightness(.8); transition: filter .2s, scale .2s; }
    .thumb:hover { color: var(--text); border-color: var(--line-2); }
    .thumb:hover img { filter: none; }
    .thumb[aria-pressed='true'] { color: var(--text); border-color: var(--c); background: color-mix(in srgb, var(--c) 14%, transparent); }
    .thumb[aria-pressed='true'] img { filter: none; scale: 1.06; }
    @media (max-width: 52rem) {
      .stage, :host(.flip) .stage { grid-template-columns: 1fr; padding: 1.2rem; }
      :host(.flip) .figure { order: 0; }
      .figure { height: clamp(15rem, 44vh, 24rem); }
      .stage::after { left: 15%; right: 15%; top: calc(clamp(15rem, 44vh, 24rem) + .4rem); bottom: auto; }
    }
    @media (forced-colors: active) { .stage, .thumb { border-color: CanvasText; } .thumb[aria-pressed='true'] { outline: 3px solid Highlight; } }
  `,
  template: `
    <div class="head" data-reveal>
      @if (kicker()) { <p class="count">{{ kicker() }}</p> }
      <h3 [id]="id() + '-title'">{{ title() }}</h3>
      <p class="tag">{{ tagline() }}</p>
    </div>
    <div class="stage" data-reveal="zoom">
      @let c = current();
      <div class="figure">
        @for (it of [c]; track it.file) {
          <img [src]="'art/cut/' + it.file + '.webp'" alt="" decoding="async"/>
        }
      </div>
      <div class="info" [attr.aria-live]="touched() ? 'polite' : null">
        <p class="where">{{ c.where ?? (index() + 1) + ' of ' + items().length }}</p>
        <h4 class="name">{{ c.name }}</h4>
        <p class="text">{{ c.text }}</p>
        <div class="tools">
          <button type="button" class="b small" (click)="step(-1)"><span aria-hidden="true">←</span> Prev<span class="visually-hidden">: {{ items()[(index() - 1 + items().length) % items().length].name }}</span></button>
          <button type="button" class="b small" (click)="step(1)">Next<span class="visually-hidden">: {{ items()[(index() + 1) % items().length].name }}</span> <span aria-hidden="true">→</span></button>
          <a class="b small" [href]="'art/' + c.file + '.webp'" aria-haspopup="dialog" (click)="open($event, c)">Concept sheet<span class="visually-hidden">: {{ c.name }}, full size</span></a>
        </div>
      </div>
    </div>
    <ul class="thumbs" [attr.aria-label]="'Pick from ' + title()">
      @for (it of items(); track it.file; let i = $index) {
        <li data-reveal [style.--i]="i % 7"><button type="button" class="thumb" [attr.aria-pressed]="i === index()" (click)="pick(i)">
          <img [src]="'art/cut/' + it.file + '.webp'" alt="" loading="lazy" decoding="async"/>{{ it.name }}</button></li>
      }
    </ul>
  `,
})
export class Gallery {
  readonly id = input.required<string>();
  readonly title = input.required<string>();
  readonly tagline = input('');
  readonly kicker = input('');
  readonly items = input.required<Sheet[]>();
  readonly view = output<ViewRequest>();

  protected readonly index = signal(0);
  /** only announce changes the player asked for, not the first render */
  protected readonly touched = signal(false);
  protected readonly current = computed(() => this.items()[Math.min(this.index(), this.items().length - 1)]);

  protected pick(i: number) {
    this.touched.set(true);
    this.index.set(i);
  }
  protected step(d: number) {
    const n = this.items().length;
    this.pick((this.index() + d + n) % n);
  }
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  /** Show a figure picked from outside (the boss line-up): select it, bring the gallery into view and put focus on its thumbnail. */
  select(file: string, smooth = true) {
    const i = this.items().findIndex((it) => it.file === file);
    if (i < 0) return;
    this.pick(i);
    afterNextRender(() => {
      this.host.querySelector('.stage')?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
      this.host.querySelectorAll<HTMLButtonElement>('.thumb')[i]?.focus({ preventScroll: true });
    }, { injector: this.injector });
  }
  protected open(e: Event, s: Sheet) {
    e.preventDefault();
    this.view.emit({ src: `art/${s.file}.webp`, alt: s.alt, name: s.name });
  }
}
