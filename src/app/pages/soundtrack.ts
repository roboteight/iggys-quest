import { Component, DestroyRef, ElementRef, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BOSSES, LEVELS, RIFT } from '../game/levels';
import { COLLECTOR_SONGS, FINALE, RIFT_SECOND, SOUNDTRACK_ARTIST, SOUNDTRACK_STORES, TITLE, TRACKS, trackUrl, type Track } from '../game/tracks';
import { ProgressService, SECRET_LEVEL } from '../progress.service';
import { ACCENT } from './landing-data';
import { FocusOnLoad } from './focus-heading';
import { Topbar } from './topbar';

/** a card of songs: a world's pair, or a part of the Portal Run, or the title song */
interface Group {
  id: string;
  heading: string;
  accent: string;
  /** each song, with what it plays for */
  songs: { track: Track; tag: string }[];
}

/**
 * The soundtrack: every song in the game (the title song, then world by world, then the Portal Run), each with a player, and where to buy it for anyone who'd like
 * to support the game. The songs stream from /music (one plays at a time); the secret world keeps its name and boss to
 * itself until it opens, as on the landing page.
 */
@Component({
  selector: 'app-soundtrack',
  imports: [RouterLink, FocusOnLoad, Topbar],
  host: { class: 'mk' },
  styles: `
    main { width: min(100% - 2.5rem, 72rem); margin-inline: auto; padding: calc(var(--bar) + 3rem) 0 5rem; }
    h1 { font-size: clamp(3.4rem, 9vw, 7rem); }
    h1:focus { outline: none; }
    .lede { margin: 1rem 0 0; max-width: 52ch; }
    .by { margin: .6rem 0 0; font: 700 .95rem/1.3 var(--body); letter-spacing: .18em; text-transform: uppercase; color: var(--ember); }
    /* the intro on the left, and the support box across from it on the right (under it on narrow screens) */
    .head { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 2rem 3rem; align-items: center; }
    @media (max-width: 56rem) { .head { grid-template-columns: 1fr; } }
    .support { margin-top: 0; padding: 1.6rem 1.8rem; border: 2px solid var(--fire); border-radius: 22px; background: linear-gradient(135deg, rgb(255 122 26 / .14), rgb(12 18 36 / .6)); }
    .support h2 { font-size: clamp(2rem, 4vw, 2.8rem); }
    .support p { margin: .7rem 0 1.1rem; max-width: 60ch; }
    .support ul { list-style: none; display: flex; flex-wrap: wrap; gap: .7rem; margin: 0; padding: 0; }
    .worlds { list-style: none; margin: 3.5rem 0 0; padding: 0; display: grid; gap: 1.4rem; }
    .world { padding: 1.4rem 1.6rem 1.6rem; border: 1px solid var(--line-2); border-left: 6px solid var(--accent); border-radius: 18px; background: var(--ink); }
    .world h2 { font-size: clamp(1.8rem, 3.4vw, 2.4rem); }
    .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr)); gap: 1rem 1.6rem; margin-top: 1rem; }
    .tag { margin: 0; font: 700 .8rem/1.3 var(--body); letter-spacing: .18em; text-transform: uppercase; color: var(--muted); }
    .song h3 { font-size: 1.6rem; margin: .3rem 0 .6rem; }
    audio { display: block; width: 100%; height: 44px; color-scheme: dark; }
    .note { margin-top: 2.5rem; }
    .back { margin-top: 2rem; }
    @media (forced-colors: active) { .world { border-left-color: CanvasText; } .support { border-color: CanvasText; } }
  `,
  template: `
    <app-topbar [music]="false" />
    <main>
      <div class="head">
      <div class="intro">
      <p class="kicker">Listen</p>
      <h1 tabindex="-1" appFocusOnLoad class="chrome">Soundtrack</h1>
      <p class="lede">{{ songCount }} songs carry Iggy home: a title song, a level song and a boss song for each of his worlds, and six more for the Portal Run. Funky, odd-metered jam-rock with shredding guitar, sudden turns and gritty industrial synths.</p>
      <p class="by">Music by {{ artist }}</p>
      </div>

      @if (stores.length) {
        <section class="support" aria-labelledby="support-h">
          <h2 id="support-h">Support the game</h2>
          <p>The game is free, and so is listening here. If you’d like to support it, the soundtrack is for sale and streaming on these services, by {{ artist }}.</p>
          <ul>
            @for (s of stores; track s.name) {
              <li><a class="b fire" [href]="s.url" target="_blank" rel="noopener">{{ s.name }}<span class="visually-hidden"> (opens in a new tab)</span> <span class="arrow" aria-hidden="true">↗</span></a></li>
            }
          </ul>
        </section>
      }
      </div>

      <ol class="worlds">
        @for (g of groups(); track g.id) {
          <li class="world" [style.--accent]="g.accent" [attr.aria-labelledby]="'w-' + g.id">
            <h2 [id]="'w-' + g.id">{{ g.heading }}</h2>
            <div class="pair">
              @for (x of g.songs; track x.track.file + x.tag) {
                <div class="song">
                  <p class="tag">{{ x.tag }} · <span class="visually-hidden">length </span>{{ x.track.length }}</p>
                  <h3 [id]="'s-' + x.track.file">{{ x.track.title }}</h3>
                  <audio controls preload="none" [src]="url(x.track)" [attr.aria-labelledby]="'s-' + x.track.file"></audio>
                </div>
              }
            </div>
          </li>
        }
      </ol>

      <p class="note muted">Starting one song stops the one before. The songs stream, so they need an internet connection, even when the game itself is installed for offline play.</p>
      <a class="b back" routerLink="/">Back to the start</a>
    </main>
  `,
})
export class SoundtrackPage {
  private readonly progress = inject(ProgressService);
  protected readonly artist = SOUNDTRACK_ARTIST;
  protected readonly stores = SOUNDTRACK_STORES.filter((s) => s.url);
  protected readonly url = trackUrl;
  protected readonly groups = computed<Group[]>(() => {
    const open = this.progress.unlocked(SECRET_LEVEL);
    const rift = TRACKS[RIFT.id];
    return [
      { id: 'title', heading: 'Title screen', accent: '#ffb347', songs: [{ track: TITLE, tag: 'Menus' }] },
      ...LEVELS.map((l) => {
        const hidden = l.id === SECRET_LEVEL && !open;
        return {
          id: l.id,
          heading: hidden ? `World ${l.number}: a secret world` : `World ${l.number}: ${l.name}`,
          accent: ACCENT[l.style] ?? '#ffb347',
          songs: [
            { track: TRACKS[l.id].level, tag: 'Level' },
            { track: TRACKS[l.id].boss, tag: `Boss: ${hidden ? 'a secret' : BOSSES[l.style].name}` },
          ],
        };
      }),
      { id: RIFT.id, heading: `Portal Run: ${RIFT.name}`, accent: ACCENT['void'], songs: [{ track: rift.level, tag: 'Level, first' }, { track: RIFT_SECOND, tag: 'Level, second' }] },
      { id: 'collector', heading: 'Portal Run: the Collector', accent: ACCENT['void'], songs: [
        { track: COLLECTOR_SONGS[0], tag: 'Fights 1 to 3' },
        { track: COLLECTOR_SONGS[3], tag: 'Fight 4' },
        { track: COLLECTOR_SONGS[4], tag: 'The final fight' },
      ] },
      { id: 'finale', heading: 'Portal Run: the end', accent: ACCENT['void'], songs: [{ track: FINALE, tag: 'The Collector is scrap' }] },
    ];
  });
  /** every song listed once */
  protected readonly songCount = new Set(this.groups().flatMap((g) => g.songs.map((x) => x.track.file))).size;

  constructor() {
    // one song at a time: starting one pauses whichever was playing ('play' doesn't bubble, so listen on the way down)
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const onPlay = (e: Event) => {
      for (const a of host.querySelectorAll('audio')) if (a !== e.target && !a.paused) a.pause();
    };
    host.addEventListener('play', onPlay, true);
    inject(DestroyRef).onDestroy(() => host.removeEventListener('play', onPlay, true));
  }
}
