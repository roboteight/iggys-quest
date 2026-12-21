import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, Injectable, inject, signal, viewChild } from '@angular/core';
import { UpdateService } from './update.service';

/** One day's changes, in plain words for players. They live in public/whats-new.json, newest first. */
interface Release {
  /** yyyy-mm-dd */
  date: string;
  title: string;
  notes: string[];
}

const NOTES = '/whats-new.json';

/** Fetches the notes, and lets any page open the list (the dialog itself is in the root component). */
@Injectable({ providedIn: 'root' })
export class WhatsNewService {
  readonly releases = signal<Release[]>([]);
  readonly state = signal<'loading' | 'ready' | 'failed'>('loading');
  /** set by the dialog */
  show: () => void = () => undefined;

  /** Only ever called by a press: the list never opens by itself. */
  open() {
    this.show();
    void this.load();
  }

  /** The newest notes from the site (past the service worker, whose copy is as old as the version running), or that copy when offline. */
  private async load() {
    if (!this.releases().length) this.state.set('loading');
    for (const url of [`${NOTES}?ngsw-bypass`, NOTES]) {
      try {
        const res = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(6000) });
        if (!res.ok) continue;
        this.releases.set((await res.json()) as Release[]);
        this.state.set('ready');
        return;
      } catch { /* try the saved copy */ }
    }
    if (!this.releases().length) this.state.set('failed');
  }
}

/** The "What's new" list. A native modal dialog: Escape closes it, and focus goes back to the button that opened it. */
@Component({
  selector: 'app-whats-new',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    dialog { width: min(100% - 2rem, 38rem); max-height: min(85dvh, 46rem); padding: 0; color: var(--fg); background: var(--panel);
             border: 2px solid var(--border); border-radius: 14px; box-shadow: 0 30px 80px rgb(0 0 0 / .7); overflow: hidden; }
    dialog[open] { display: flex; flex-direction: column; }
    dialog::backdrop { background: rgb(3 5 12 / .8); }
    .bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem 1.25rem; border-bottom: 1px solid var(--border); }
    h2 { margin: 0; font-size: 1.4rem; }
    .btn { width: auto; }
    .list { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; overflow-anchor: none; padding: 1.25rem; }
    .list:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; }
    section + section { margin-top: 1.5rem; padding-top: 1.5rem; border-top: 1px solid var(--border); }
    h3 { margin: 0; font-size: 1.15rem; }
    .date { margin: 0 0 .2rem; font-size: .9rem; color: var(--accent); }
    ul { margin: .6rem 0 0; padding-left: 1.2rem; }
    li + li { margin-top: .35rem; }
    .status { margin: 0; }
    .reload { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem 1rem; padding: .75rem 1.25rem; border-top: 1px solid var(--border); }
    .reload p { margin: 0; }
    @media (forced-colors: active) { .date { color: CanvasText; } }
  `,
  template: `
    <dialog #box aria-labelledby="whats-new-title" (click)="backdrop($event)">
      <div class="bar">
        <h2 id="whats-new-title">What’s new</h2>
        <button class="btn" type="button" (click)="box.close()">Close</button>
      </div>
      <!-- focusable, so the keyboard can scroll it -->
      <div class="list" role="region" aria-label="List of changes" tabindex="0">
        <p class="status" role="status">{{ news.state() === 'loading' ? 'Loading the list…' : news.state() === 'failed' ? 'The list couldn’t load. Check your connection and open it again.' : '' }}</p>
        @for (r of news.releases(); track r.date) {
          <section>
            <p class="date"><time [attr.datetime]="r.date">{{ r.date | date: 'longDate' }}</time></p>
            <h3>{{ r.title }}</h3>
            <ul>@for (n of r.notes; track n) { <li>{{ n }}</li> }</ul>
          </section>
        }
      </div>
      @if (updates.ready()) {
        <div class="reload"><p>Reload to get the newest version.</p><button class="btn primary" type="button" (click)="updates.reload()">Reload</button></div>
      }
    </dialog>
  `,
})
export class WhatsNew {
  protected readonly news = inject(WhatsNewService);
  protected readonly updates = inject(UpdateService);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  constructor() {
    this.news.show = () => { const d = this.box().nativeElement; if (!d.open) d.showModal(); d.querySelector('.list')!.scrollTop = 0; };
  }

  /** A click outside the panel closes it. */
  protected backdrop(e: MouseEvent) {
    const d = this.box().nativeElement;
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  }
}
