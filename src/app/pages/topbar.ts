import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SettingsService } from '../settings.service';
import { ProgressService } from '../progress.service';
import { InstallService } from '../install.service';
import { LEVELS } from '../game/levels';
import { MenuMusic } from './menu-music';

export interface Chapter { id: string; label: string }

/** The bar across the top of the marketing pages: the name, the chapters, Pause motion, Music, Install, How to play, and Play, always in reach.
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
    .motion-btn, .music-btn { min-width: 44px; }
    .motion-btn[aria-pressed='true'], .music-btn[aria-pressed='true'] { color: var(--on-fire); background: var(--ember); border-color: var(--ember); }
    @media (forced-colors: active) { .motion-btn[aria-pressed='true'], .music-btn[aria-pressed='true'] { background: Highlight; color: HighlightText; } }
    .motion-btn .lbl, .music-btn .lbl { display: inline; }
    .end .b { white-space: nowrap; }
    .help, .ost { gap: .4rem; }
    .help[aria-current='page'], .ost[aria-current='page'] { border-color: var(--fire); color: var(--text); }
    @media (forced-colors: active) { .help[aria-current='page'], .ost[aria-current='page'] { border-color: Highlight; } }
    @media (max-width: 82rem) { nav { display: none; } }
    @media (max-width: 40rem) { .motion-btn .lbl, .music-btn .lbl, .install .lbl, .help .lbl, .ost .lbl, .brand .name { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; } .bar { gap: .5rem; } .end .b { padding-inline: .9rem; } }
    @media (forced-colors: active) { .solid .bar { background: Canvas; border-color: CanvasText; } }
  `,
  host: { '[class.solid]': 'solid()' },
  template: `
    <header class="bar">
      <a class="brand" routerLink="/" [fragment]="home() ? 'top' : undefined"><img src="icon-192.png" alt="" width="30" height="30"/><span class="name">Iggy’s Quest</span><span class="visually-hidden"> home</span></a>
      @if (chapters().length) {
        <nav aria-label="Chapters"><ul>
          @for (c of chapters(); track c.id) { <li><a [href]="'#' + c.id" (click)="jump($event, c.id)">{{ c.label }}</a></li> }
        </ul></nav>
      } @else { <span class="spacer"></span> }
      <div class="end">
        <button type="button" class="b small motion-btn" [attr.aria-pressed]="calm()" (click)="toggleMotion()">
          <span aria-hidden="true">❚❚</span><span class="lbl">Pause motion</span>
        </button>
        @if (music()) {
          <button type="button" class="b small music-btn" [attr.aria-pressed]="musicOn()" (click)="toggleMusic()">
            <span aria-hidden="true">♪</span><span class="lbl">Music</span>
          </button>
        }
        @if (install.available() && !install.installed()) {
          <button type="button" class="b small install" (click)="install.install()"><span aria-hidden="true">⤓</span><span class="lbl">Install</span><span class="visually-hidden"> the game as an app</span></button>
        }
        <a class="b small help" routerLink="/how-to-play" routerLinkActive ariaCurrentWhenActive="page"><span aria-hidden="true">?</span><span class="lbl">How to play</span></a>
        <a class="b small ost" routerLink="/soundtrack" routerLinkActive ariaCurrentWhenActive="page"><span aria-hidden="true">♫</span><span class="lbl">Soundtrack</span></a>
        <a class="b small fire" [routerLink]="['/play', next().id]">Play<span class="visually-hidden">{{ started() ? ': continue ' + next().name : ' now' }}</span> <span class="arrow" aria-hidden="true">→</span></a>
      </div>
    </header>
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
  protected readonly musicOn = computed(() => this.settings.settings().musicOn);
  protected readonly solid = signal(false);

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
    this.settings.update({ musicOn: !this.musicOn() });
  }

  protected toggleMotion() {
    this.settings.update({ reducedMotion: !this.calm() });
  }
  /** jump to a chapter and move focus to its heading, so keyboard and screen reader users land there too */
  protected jump(e: Event, id: string) {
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
