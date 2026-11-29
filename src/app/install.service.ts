import { Injectable, signal } from '@angular/core';

/** The browser's "install this app" offer, held from page load so a button can show it later. */
interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

@Injectable({ providedIn: 'root' })
export class InstallService {
  private event: InstallPrompt | null = null;
  /** the browser offers to install the game (Chrome, Edge, Android); Safari never does, so the button stays hidden there */
  readonly available = signal(false);
  readonly installed = signal(typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches);

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.event = e as InstallPrompt;
      this.available.set(true);
    });
    window.addEventListener('appinstalled', () => { this.installed.set(true); this.available.set(false); this.event = null; });
  }

  async install() {
    const e = this.event;
    if (!e) return;
    await e.prompt();
    const { outcome } = await e.userChoice;
    if (outcome === 'accepted') this.available.set(false);
    this.event = null;
  }
}
