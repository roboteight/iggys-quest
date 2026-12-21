import { DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { music } from '../game/music';
import { TITLE } from '../game/tracks';
import { SettingsService } from '../settings.service';

/**
 * The title song on the menu pages (the ones with the top bar, except the soundtrack page, which has players of its own).
 * It never starts by itself: only once the visitor has clicked, tapped or pressed a key on the site, as browsers require
 * (and Safari, and every browser on an iPhone or iPad, only for a press of the Music button itself).
 * The Music button shows whether it is really playing, so one press of it always starts it, and another stops it (that
 * also switches the Music setting). The first time it starts in a visit, a small "Enjoy the music!" toast says so.
 * Going from one menu page to the next it carries on; going into a game, the game's own music takes over.
 */
@Injectable({ providedIn: 'root' })
export class MenuMusic {
  private readonly settings = inject(SettingsService);
  /** menu pages showing now (one leaves just as the next arrives, so this goes 1 → 2 → 1 rather than through 0) */
  private pages = 0;
  private waiting = false;
  /** whether the title song is really playing and can be heard (what the Music button shows) */
  readonly playing = signal(false);
  /** the "Enjoy the music!" toast, showing */
  readonly toast = signal(false);
  private watch: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      const s = this.settings.settings();
      if (this.pages > 0) music.setVolume(s.musicOn ? s.musicVolume : 0);
    });
    inject(DestroyRef).onDestroy(() => this.watch && clearInterval(this.watch));
  }

  /** A menu page arrived. */
  enter() {
    this.pages++;
    this.watch ??= setInterval(() => this.check(), 250);
    if (hasPressed()) this.start();
    else if (!this.waiting) {
      this.waiting = true;
      const go = () => {
        this.waiting = false;
        for (const e of PRESSES) removeEventListener(e, go, true);
        if (this.pages > 0) this.start();
      };
      for (const e of PRESSES) addEventListener(e, go, { capture: true, passive: true });
    }
  }

  /** A menu page left: stop the title song, unless another menu page has already arrived. */
  leave() {
    this.pages = Math.max(0, this.pages - 1);
    setTimeout(() => {
      if (this.pages > 0) return;
      music.stop(0.6, (t) => !!t.menu);
      if (this.watch) clearInterval(this.watch);
      this.watch = null;
      this.playing.set(false);
      this.toast.set(false);
    });
  }

  /** The Music button (called during the press itself, the moment every browser lets sound start). */
  toggle() {
    if (this.playing()) {
      this.settings.update({ musicOn: false });
      music.setVolume(0);
      this.playing.set(false);
      return;
    }
    if (!this.settings.settings().musicOn) this.settings.update({ musicOn: true });
    if (this.pages > 0) this.start();
  }

  private start() {
    const s = this.settings.settings();
    music.setRate(1); // (a time attack may have left it fast)
    music.hold(false); // (or a paused game held it)
    music.setVolume(s.musicOn ? s.musicVolume : 0);
    music.play(TITLE);
  }

  /** Keep the Music button true to what is heard, and show the toast the first time the song starts in a visit. */
  private check() {
    const now = music.playing((t) => !!t.menu);
    if (now === this.playing()) return;
    this.playing.set(now);
    if (!now || toasted()) return;
    try { sessionStorage.setItem(TOAST_KEY, '1'); } catch { /* shown again next page, then */ }
    this.toast.set(true);
    setTimeout(() => this.toast.set(false), 4500);
  }
}

const PRESSES = ['pointerdown', 'keydown'];
const TOAST_KEY = 'iggys-quest.music-toast';
const toasted = () => { try { return sessionStorage.getItem(TOAST_KEY) === '1'; } catch { return false; } };
/** whether the visitor has pressed anything on the site yet (browsers allow sound from then on) */
const hasPressed = () => (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? false;
