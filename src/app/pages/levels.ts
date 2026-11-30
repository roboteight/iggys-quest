import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProgressService } from '../progress.service';
import { SettingsService } from '../settings.service';
import { BOSSES, LEVELS } from '../game/levels';
import { dailyBoard, dailyLevel, todayKey } from '../daily';
import { FocusOnLoad } from './focus-heading';
import { Reveal } from './reveal';
import { SceneArt, WORLD_SCENES } from './scene';
import { Topbar } from './topbar';
import { ACCENT } from './landing-data';

/** Choose a world: today's daily challenge, the Portal Run, and every level with its scene, progress and other modes. */
@Component({
  selector: 'app-levels',
  imports: [RouterLink, FocusOnLoad, Reveal, SceneArt, Topbar],
  host: { class: 'mk', '[class.motion]': 'motion()' },
  styles: `
    main { width: min(100% - 2.5rem, 84rem); margin-inline: auto; padding: calc(var(--bar) + 3rem) 0 5rem; }
    h1 { font-size: clamp(3.4rem, 9vw, 7rem); }
    h1:focus { outline: none; }
    .intro { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 1.5rem 3rem; margin-bottom: 2.5rem; }
    .intro .lede { margin: 1rem 0 0; color: var(--muted); }
    .quick { display: flex; flex-wrap: wrap; gap: .7rem; }
    .grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr)); gap: 1.4rem; }
    .world { position: relative; display: grid; grid-template-rows: auto 1fr; border-radius: 24px; overflow: hidden; background: var(--ink); border: 1px solid var(--line); }
    .world:has(.go:hover) { border-color: var(--c); }
    .art { position: relative; aspect-ratio: 16 / 9; }
    .art app-scene { --ground: 4%; }
    .badge { position: absolute; z-index: 5; top: .8rem; left: .8rem; padding: .3rem .7rem; border-radius: 999px; background: rgb(6 9 20 / .8); font: 700 .78rem/1 var(--body); letter-spacing: .18em; text-transform: uppercase; color: var(--c); }
    .body { display: grid; gap: .55rem; align-content: start; padding: 1.2rem 1.4rem 1.4rem; border-top: 3px solid var(--c); }
    h2 { font-size: 2.3rem; }
    .body p { margin: 0; color: var(--muted); }
    .status { font-weight: 700; color: var(--text) !important; }
    .modes { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .5rem; }
    .go::after { content: ''; position: absolute; inset: 0; z-index: 4; } /* the whole card plays the level */
    .modes .b:not(.go) { position: relative; z-index: 6; }
    .locked .art { filter: grayscale(.85) brightness(.55); }
    .locked h2 { color: var(--muted); }
    @media (forced-colors: active) { .world { border-color: CanvasText; } }
  `,
  template: `
    <app-topbar />
    <main>
      <div class="intro">
        <div>
          <p class="kicker">The road home</p>
          <h1 id="levels-h" tabindex="-1" appFocusOnLoad class="chrome">Choose a world</h1>
          <p class="lede">Beat a world’s boss to open the next. Every open world can also be played endless, or against the clock.</p>
        </div>
        <div class="quick">
          <a class="b fire" routerLink="/daily">Daily: {{ daily.name }}<span class="visually-hidden">, today’s challenge</span></a>
          <a class="b" routerLink="/portal">Portal Run</a>
          <a class="b" routerLink="/how-to-play">How to play</a>
        </div>
      </div>
      @if (progress.best(board)) { <p class="muted">Your best today: {{ progress.best(board) }}</p> }
      <ul class="grid">
        @for (l of worlds(); track l.id; let i = $index) {
          @let open = progress.unlocked(l.id);
          <li class="world" [class.locked]="!open" [style.--c]="accent(l.style)" data-reveal [style.--i]="i % 3">
            <div class="art" aria-hidden="true"><app-scene [def]="scene(l.id)" /><span class="badge">World {{ l.number }}</span></div>
            <div class="body">
              <h2 [id]="'w-' + l.id">{{ l.name }}</h2>
              <p>{{ l.blurb }}</p>
              <p>Boss: {{ bossName(l.style) }}</p>
              @if (open) {
                @if (progress.cleared(l.id)) { <p class="status">Cleared ✓@if (progress.perfected(l.id)) { · all breadboards ★}@if (progress.flawless(l.id)) { · perfect run ✦} · best {{ progress.best(l.id) }}</p> }
                @else if (progress.best(l.id)) { <p class="status">Best {{ progress.best(l.id) }}</p> }
                <div class="modes">
                  <a class="b small fire go" [routerLink]="['/play', l.id]">Play<span class="visually-hidden"> {{ l.name }}</span></a>
                  <a class="b small" [routerLink]="['/play', l.id]" [queryParams]="{ mode: 'endless' }">Endless<span class="visually-hidden">: {{ l.name }}</span></a>
                  <a class="b small" [routerLink]="['/play', l.id]" [queryParams]="{ mode: 'time' }">Time attack<span class="visually-hidden">: {{ l.name }}</span></a>
                </div>
              } @else {
                <p class="status">Locked: beat the boss of world {{ l.number - 1 }} first</p>
              }
            </div>
          </li>
        }
        @if (!progress.unlocked('foundry')) {
          <li class="world locked" style="--c: #ffb347" data-reveal>
            <div class="body">
              <h2>A secret world</h2>
              <p>Something is buried under the plant. Find the golden breadboard on every world to open it.</p>
              <p class="status">{{ progress.goldenFound() }} of {{ progress.goldenNeeded() }} golden breadboards found</p>
            </div>
          </li>
        }
      </ul>
    </main>
  `,
})
export class LevelsPage {
  protected readonly progress = inject(ProgressService);
  private readonly settings = inject(SettingsService);
  protected readonly motion = computed(() => !this.settings.settings().reducedMotion);
  protected readonly daily = dailyLevel();
  protected readonly today = todayKey();
  protected readonly board = dailyBoard();
  protected readonly worlds = computed(() => LEVELS.filter((l) => l.id !== 'foundry' || this.progress.unlocked('foundry')));
  protected scene(id: string) { return WORLD_SCENES[id]; }
  protected accent(style: string) { return ACCENT[style] ?? '#ffb347'; }
  protected bossName(style: string) { return BOSSES[style as keyof typeof BOSSES]?.name ?? ''; }
}
