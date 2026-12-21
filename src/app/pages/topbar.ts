import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SettingsService } from '../settings.service';
import { ProgressService } from '../progress.service';
import { InstallService } from '../install.service';
import { LEVELS } from '../game/levels';
import { MenuMusic } from './menu-music';

export interface Chapter { id: string; label: string }

/** The bar across the top of the marketing pages: the name, the chapters, Install, How to play, Soundtrack and Play, always in reach,
 *  and the Music and Pause motion switches, kept together in the bottom-right corner.
 *  It also starts the title song on these pages (see MenuMusic), and its Music button switches the music off and on. */
@Component({
  selector: 'app-topbar',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { position: fixed; z-index: 40; inset: 0 0 auto; display: block; }
    .bar { display: flex; align-items: center; gap: 1rem; height: var(--bar); padding: 0 clamp(.8rem, 3vw, 2rem); box-sizing: border-box; transition: background .3s, border-color .3s; border-bottom: 1px solid transparent; }
    .solid .bar { background: rgb(6 9 20 / .82); backdrop-filter: blur(14px) saturate(1.4); border-color: var(--line); }
    .brand { display: inline-flex; align-items: center; gap: .55rem; min-height: 44px; text-decoration: none; font: 800 1.5rem/1 var(--display); text-transform: uppercase; letter-spacing: .02em; white-space: nowrap; }
    .brand img { width: 30px; height: 30px; border-radius: 8px; }
    nav { flex: 1; display: flex; justify-content: center; }
    nav ul { list-style: none; display: flex; gap: .2rem; margin: 0; padding: 0; }
    nav a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 .75rem; border-radius: 999px; text-decoration: none; font: 600 .86rem/1 var(--body); letter-spacing: .14em; text-transform: uppercase; color: var(--muted); }
    nav a:hover { color: var(--text); background: rgb(255 255 255 / .06); }
    .spacer { flex: 1; }
    .end { display: flex; align-items: center; gap: .5rem; }
    /* the comfort switches, Music and Pause motion: kept together in the bottom-right corner, always labelled
       (styles.css keeps the page's end and focused controls clear of them, and lifts them above the bottom banners) */
    .corner { position: fixed; right: clamp(.8rem, 3vw, 2rem); bottom: max(1rem, env(safe-area-inset-bottom)); display: flex; gap: .5rem; }
    .corner .b { gap: .45rem; background: rgb(6 9 20 / .88); backdrop-filter: blur(10px); box-shadow: 0 .5rem 1.5rem rgb(0 0 0 / .4); }
    @media (forced-colors: active) { .corner .b { background: ButtonFace; } }
    /* "Enjoy the music!", above the Music button for a few seconds the first time the title song starts in a visit */
    .toast { position: absolute; left: 0; bottom: calc(100% + .7rem); margin: 0; pointer-events: none; }
    .bubble { display: block; padding: .55rem .9rem; border-radius: 12px; background: #eef1f8; color: #060914; font: 700 .85rem/1.2 var(--body);
              letter-spacing: .04em; white-space: nowrap; box-shadow: 0 .6rem 1.6rem rgb(0 0 0 / .45); animation: toast-in .35s ease-out; }
    .bubble::after { content: ''; position: absolute; left: 1.6rem; top: 100%; border: 7px solid transparent; border-top-color: #eef1f8; }
    @keyframes toast-in { from { opacity: 0; translate: 0 .5rem; } }
    @media (prefers-reduced-motion: reduce) { .bubble { animation: none; } }
    .corner.still .bubble { animation: none; }
    /* Music pulses while it is switched on but the title song isn't playing yet: press here for sound. It keeps on until then
       (the Motion button beside it stops it, as WCAG 2.2.2 asks), with a rest between pulses. */
    .music-btn.pulse { animation: music-pulse 2.4s ease-out infinite; }
    @keyframes music-pulse { 0% { box-shadow: 0 0 0 0 rgb(255 179 71 / .75), 0 .5rem 1.5rem rgb(0 0 0 / .4); } 65%, 100% { box-shadow: 0 0 0 16px rgb(255 179 71 / 0), 0 .5rem 1.5rem rgb(0 0 0 / .4); } }
    @media (prefers-reduced-motion: reduce) { .music-btn.pulse { animation: none; } }
    .corner.still .music-btn.pulse { animation: none; }
    @media (forced-colors: active) { .bubble { background: Canvas; color: CanvasText; border: 1px solid CanvasText; box-shadow: none; } .bubble::after { display: none; } }
    .vol { flex: none; }
    .corner .b[aria-pressed='true'] { color: var(--on-fire); background: var(--ember); border-color: var(--ember); }
    @media (forced-colors: active) { .corner .b[aria-pressed='true'] { background: Highlight; color: HighlightText; } }
    .end .b { white-space: nowrap; }
    .help, .ost { gap: .4rem; }
    .help[aria-current='page'], .ost[aria-current='page'] { border-color: var(--fire); color: var(--text); }
    @media (forced-colors: active) { .help[aria-current='page'], .ost[aria-current='page'] { border-color: Highlight; } }
    /* narrower than the chapter links need: they fold into a Chapters menu, opened by the ☰ button */
    .menu-btn { display: none; gap: .4rem; min-width: 44px; }
    .tip { display: none; } /* (only while the buttons are down to their icons, below) */
    @media (max-width: 82rem) {
      nav { position: relative; justify-content: flex-start; }
      .menu-btn { display: inline-flex; }
      nav ul { display: none; position: absolute; top: calc(100% + .6rem); left: 0; z-index: 1; flex-direction: column; gap: .15rem; min-width: 14rem; padding: .5rem;
               background: rgb(6 9 20 / .96); border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 1rem 2.5rem rgb(0 0 0 / .5); }
      nav.open ul { display: flex; }
      nav ul a { display: flex; width: 100%; box-sizing: border-box; padding: 0 1rem; }
      .menu-btn[aria-expanded='true'] { border-color: var(--ember); color: var(--text); }
      /* and every button but Play goes down to its icon (its name stays for screen readers, and shows as a tooltip) */
      .bar .lbl { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
      .menu-btn, .end .b:not(.fire) { padding-inline: .9rem; }
      /* each icon's name, as a tooltip under it: on hover and on keyboard focus, hoverable itself, and Escape hides it */
      .menu-btn, .end .b:not(.fire) { position: relative; }
      .tip { display: block; position: absolute; top: calc(100% + 8px); left: 50%; translate: -50% 0; z-index: 2; padding: .4rem .65rem; border-radius: 6px;
             background: #eef1f8; color: #060914; font: 700 .72rem/1.2 var(--body); letter-spacing: .08em; text-transform: uppercase; white-space: nowrap;
             box-shadow: 0 .4rem 1.2rem rgb(0 0 0 / .45); opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .12s, visibility .12s; }
      .tip::before { content: ''; position: absolute; inset: -9px 0 100%; } /* (a bridge over the gap, so the pointer can move onto the tip) */
      .b:hover > .tip, .b:focus-visible > .tip { opacity: 1; visibility: visible; pointer-events: auto; }
      :host(.tips-off) .tip, .menu-btn[aria-expanded='true'] > .tip { opacity: 0; visibility: hidden; pointer-events: none; }
      .end > .b:nth-last-child(2) > .tip { left: auto; right: 0; translate: none; } /* (the one beside Play stays on screen) */
    }
    @media (hover: none) { .b:hover:not(:focus-visible) > .tip { opacity: 0; visibility: hidden; } }
    @media (prefers-reduced-motion: reduce) { .tip { transition: none; } }
    @media (forced-colors: active) { .tip { background: Canvas; color: CanvasText; border: 1px solid CanvasText; box-shadow: none; }
    }
    @media (forced-colors: active) { nav ul { border-color: CanvasText; background: Canvas; } .menu-btn[aria-expanded='true'] { border-color: Highlight; } }
    @media (max-width: 40rem) { .brand .name { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; } .bar { gap: .5rem; } .end .b { padding-inline: .9rem; } }
    @media (forced-colors: active) { .solid .bar { background: Canvas; border-color: CanvasText; } }
  `,
  host: { '[class.solid]': 'solid()', '[class.tips-off]': 'tipsOff()', '(document:click)': 'clickAway($event)', '(keydown.escape)': 'tipsOff.set(true)', '(focusin)': 'tipsOff.set(false)', '(pointerover)': 'tipsOff.set(false)' },
  template: `
    <header class="bar">
      <a class="brand" routerLink="/" [fragment]="home() ? 'top' : undefined"><img src="icon-192.png" alt="" width="30" height="30"/><span class="name">Iggy’s Quest</span><span class="visually-hidden"> home</span></a>
      @if (chapters().length) {
        <nav aria-label="Chapters" [class.open]="menuOpen()" (keydown.escape)="closeMenu(true)" (focusout)="leftMenu($event)">
          <button #menuBtn type="button" class="b small menu-btn" aria-controls="chapter-list" [attr.aria-expanded]="menuOpen()" (click)="menuOpen.set(!menuOpen())">
            <span aria-hidden="true">☰</span><span class="lbl">Chapters</span><span class="tip" aria-hidden="true">Chapters</span>
          </button>
          <ul id="chapter-list">
            @for (c of chapters(); track c.id) { <li><a [href]="'#' + c.id" (click)="jump($event, c.id)">{{ c.label }}</a></li> }
          </ul>
        </nav>
      } @else { <span class="spacer"></span> }
      <div class="end">
        @if (install.available() && !install.installed()) {
          <button type="button" class="b small install" (click)="install.install()"><span aria-hidden="true">⤓</span><span class="lbl">Install</span><span class="visually-hidden"> the game as an app</span><span class="tip" aria-hidden="true">Install the app</span></button>
        }
        <a class="b small help" routerLink="/how-to-play" routerLinkActive ariaCurrentWhenActive="page"><span aria-hidden="true">?</span><span class="lbl">How to play</span><span class="tip" aria-hidden="true">How to play</span></a>
        <a class="b small ost" routerLink="/soundtrack" routerLinkActive ariaCurrentWhenActive="page"><span aria-hidden="true">♫</span><span class="lbl">Soundtrack</span><span class="tip" aria-hidden="true">Soundtrack</span></a>
        <a class="b small fire" [routerLink]="['/play', next().id]">Play<span class="visually-hidden">{{ started() ? ': continue ' + next().name : ' now' }}</span> <span class="arrow" aria-hidden="true">→</span></a>
      </div>
    </header>
    <div class="corner" [class.still]="calm()">
      @if (music()) {
        <p class="toast" role="status">@if (toast()) {<span class="bubble"><span aria-hidden="true">♪ </span>Enjoy the music!</span>}</p>
      }
      @if (music()) {
        <button type="button" class="b small music-btn" [class.pulse]="musicWaiting()" [attr.aria-pressed]="musicOn()" (click)="toggleMusic()">
          <svg class="vol" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
            <path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/>
            @if (musicOn()) { <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/> }
            @else { <path d="M16 9l6 6M22 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/> }
          </svg> Music
        </button>
      }
      <button type="button" class="b small motion-btn" [attr.aria-pressed]="calm()" (click)="toggleMotion()">
        <span aria-hidden="true">❚❚</span> <span class="visually-hidden">Pause </span>Motion
      </button>
    </div>
  `,
})
export class Topbar implements OnInit {
  readonly chapters = input<Chapter[]>([]);
  /** on the landing page itself (the name scrolls back to the top instead of navigating) */
  readonly home = input(false);
  /** play the title song here, and show the Music button (not on the soundtrack page, which has its own players) */
  readonly music = input(true);
  private readonly menuMusic = inject(MenuMusic);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly settings = inject(SettingsService);
  protected readonly progress = inject(ProgressService);
  protected readonly install = inject(InstallService);
  protected readonly calm = computed(() => this.settings.settings().reducedMotion);
  protected readonly musicOn = computed(() => this.menuMusic.playing());
  protected readonly toast = computed(() => this.menuMusic.toast());
  /** the Music setting is on, but the title song isn't playing yet (the browser is waiting for a press) */
  protected readonly musicWaiting = computed(() => this.settings.settings().musicOn && !this.menuMusic.playing());
  protected readonly solid = signal(false);
  /** the Chapters menu, on a bar too narrow for the chapter links */
  protected readonly menuOpen = signal(false);
  /** Escape hides the tooltips until the pointer or focus moves on */
  protected readonly tipsOff = signal(false);
  private readonly menuBtn = viewChild<ElementRef<HTMLButtonElement>>('menuBtn');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    const onScroll = () => this.solid.set(scrollY > 40);
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    inject(DestroyRef).onDestroy(() => removeEventListener('scroll', onScroll));
  }

  ngOnInit() {
    if (!this.music()) return;
    this.menuMusic.enter();
    this.destroyRef.onDestroy(() => this.menuMusic.leave());
  }

  protected toggleMusic() {
    this.menuMusic.toggle();
  }

  protected toggleMotion() {
    this.settings.update({ reducedMotion: !this.calm() });
  }
  /** close the Chapters menu (Escape puts focus back on its button) */
  protected closeMenu(refocus = false) {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    if (refocus) this.menuBtn()?.nativeElement.focus();
  }
  /** a click anywhere outside the menu closes it */
  protected clickAway(e: Event) {
    if (this.menuOpen() && !this.host.nativeElement.querySelector('nav')?.contains(e.target as Node)) this.closeMenu();
  }
  /** Tab out of the menu closes it */
  protected leftMenu(e: FocusEvent) {
    const nav = e.currentTarget as HTMLElement;
    if (e.relatedTarget && !nav.contains(e.relatedTarget as Node)) this.closeMenu();
  }
  /** jump to a chapter and move focus to its heading, so keyboard and screen reader users land there too */
  protected jump(e: Event, id: string) {
    this.closeMenu();
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    // focus first (moving focus would cut a smooth scroll short), then scroll
    const h = el.querySelector<HTMLElement>('h2');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    el.scrollIntoView({ behavior: this.calm() ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', '#' + id);
  }
  protected next() {
    return LEVELS.find((l) => this.progress.unlocked(l.id) && !this.progress.cleared(l.id)) ?? LEVELS[0];
  }
  protected started() {
    return LEVELS.some((l) => this.progress.cleared(l.id) || this.progress.best(l.id) > 0);
  }
}
