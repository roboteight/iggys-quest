import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { SOUNDTRACK_STORES } from '../game/tracks';

/** The stores' logos (24 × 24), drawn in the button's own colour. */
const LOGOS: Record<string, string> = {
  'YouTube Music': 'M12 0C5.376 0 0 5.376 0 12s5.376 12 12 12 12-5.376 12-12S18.624 0 12 0zm0 19.104c-3.924 0-7.104-3.18-7.104-7.104S8.076 4.896 12 4.896s7.104 3.18 7.104 7.104-3.18 7.104-7.104 7.104zm0-13.332c-3.432 0-6.228 2.796-6.228 6.228S8.568 18.228 12 18.228s6.228-2.796 6.228-6.228S15.432 5.772 12 5.772zM9.684 15.54V8.46L15.816 12l-6.132 3.54z',
  'Apple Music': 'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701',
  Spotify: 'M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z',
};

/** The soundtrack's stores as a row of logo buttons. A store with no link yet is left out, and one with no logo here shows its
 *  name. Each name is there for screen readers, and as a tooltip on hover and keyboard focus (Escape hides it). */
@Component({
  selector: 'app-store-links',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.tips-off]': 'tipsOff()', '(keydown.escape)': 'tipsOff.set(true)', '(focusin)': 'tipsOff.set(false)', '(pointerover)': 'tipsOff.set(false)' },
  styles: `
    :host { display: block; }
    ul { list-style: none; display: flex; flex-wrap: wrap; gap: .7rem; margin: 0; padding: 0; }
    .b { position: relative; min-width: 54px; min-height: 54px; }
    .b.logo { padding: 0; border-radius: 50%; }
    svg { display: block; }
    .tip { position: absolute; top: calc(100% + 8px); left: 50%; translate: -50% 0; z-index: 2; padding: .4rem .65rem; border-radius: 6px;
           background: #eef1f8; color: #060914; font: 700 .72rem/1.2 var(--body); letter-spacing: .08em; text-transform: uppercase; white-space: nowrap;
           box-shadow: 0 .4rem 1.2rem rgb(0 0 0 / .45); opacity: 0; visibility: hidden; pointer-events: none; }
    .tip::before { content: ''; position: absolute; inset: -9px 0 100%; }
    li:first-child .tip { left: 0; translate: none; }
    .b:hover > .tip, .b:focus-visible > .tip { opacity: 1; visibility: visible; pointer-events: auto; }
    :host(.tips-off) .b > .tip { visibility: hidden !important; } /* (outranks the hover and focus rule) */
    @media (hover: none) { .b:hover:not(:focus-visible) > .tip { opacity: 0; visibility: hidden; } }
    @media (forced-colors: active) { .tip { background: Canvas; color: CanvasText; border: 1px solid CanvasText; } }
  `,
  template: `
    <ul>
      @for (s of stores; track s.name) {
        <li><a class="b" [class.fire]="fire()" [class.logo]="!!logos[s.name]" [href]="s.url" target="_blank" rel="noopener">
          @if (logos[s.name]; as path) {
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false"><path [attr.d]="path" fill="currentColor"/></svg><span class="visually-hidden">{{ s.name }}</span><span class="tip" aria-hidden="true">{{ s.name }}</span>
          } @else { {{ s.name }} }<span class="visually-hidden"> (opens in a new tab)</span></a></li>
      }
    </ul>
  `,
})
export class StoreLinks {
  /** filled, in the page's main button colour */
  readonly fire = input(false);
  protected readonly stores = SOUNDTRACK_STORES.filter((s) => s.url);
  protected readonly logos = LOGOS;
  protected readonly tipsOff = signal(false);
}
