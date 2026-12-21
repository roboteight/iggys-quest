/*
 * The background music: the recorded songs in tracks.ts, streamed from /music.
 *
 * There is one player for the whole visit (`music`, below), not one per level: a Portal Run restarts the scene at every
 * portal, and "Next level" restarts it too, so a player per scene would cut the song off each time. The scene only says
 * what should be playing; the player gets there.
 *
 * Two decks (an <audio> element each, through WebAudio for the volume) take turns: the next song starts on the idle
 * deck and fades in as the other fades out, so one never stops before the next is playing. A level song picks up where
 * it was left (back in The Rift, after a boss); a boss song always starts from the top. The boss song is fetched ahead,
 * as its arena comes near, so it comes in on time.
 *
 * With music off (or at volume 0) nothing is fetched. If a song can't be fetched (offline, say), there is no music
 * until it can.
 */
import { trackUrl, type Track } from './tracks';

const FADE = 1.2; // seconds a crossfade takes
/** the songs are mastered loud: the Music volume slider (0-100) scales this */
const LEVEL = 0.55;
/** the fastest a song may be played (the time attack speeds it up as Iggy nears the boss) */
const MAX_RATE = 1.2;

type DeckState = 'idle' | 'starting' | 'live' | 'leaving';
interface Deck {
  el: HTMLAudioElement;
  g: GainNode;
  track: Track | null;
  /** the run it was started for (a new run starts its songs from the top) */
  run: number;
  state: DeckState;
  /** a pause still to come once its fade-out ends */
  stopT?: ReturnType<typeof setTimeout>;
}

class Music {
  private ctx?: AudioContext;
  private out?: GainNode;
  private decks: Deck[] = [];
  /** the deck that is playing, or was last */
  private cur = 0;
  private want: Track | null = null;
  /** fetch this one ahead on the idle deck (the boss song, as its arena comes near) */
  private next: Track | null = null;
  private volume = 0;
  /** playback speed, 1 = as recorded (pitch kept) */
  private rate = 1;
  /** the game is paused */
  private held = false;
  private run = 0;
  /** where each level song was left */
  private places = new Map<string, number>();
  /** songs that take turns (Track.then): which one of each round is playing now, by the round's first song */
  private turn = new Map<string, Track>();
  /** songs that failed to load: silence until the network comes back or the scene starts again */
  private failed = new Set<string>();
  private retryAt = 0;
  private timer?: ReturnType<typeof setInterval>;

  /** The music volume, 0-100 (0 when the Music button is off). */
  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(100, v));
    this.update();
  }

  /** A new run (not a portal hop): every song starts from the top again. */
  newRun() {
    this.setRate(1);
    this.run++;
    this.places.clear();
    this.turn.clear();
    this.failed.clear();
  }

  /** Play faster (1 = as recorded, up to MAX_RATE), keeping the pitch; it carries over to the next song. */
  setRate(r: number) {
    r = Math.max(1, Math.min(MAX_RATE, r));
    if (Math.abs(r - this.rate) < 0.005) return;
    this.rate = r;
    for (const d of this.decks) this.applyRate(d);
  }

  private applyRate(d: Deck) {
    d.el.defaultPlaybackRate = this.rate; // (load() resets the speed to this)
    d.el.playbackRate = this.rate;
  }

  /** What should be playing now (null: nothing). Changing it crossfades. */
  play(t: Track | null) {
    if (t?.then) t = this.turn.get(roundOf(t).file) ?? t; // (back to The Rift: whichever of its songs was on)
    this.want = t;
    if (t && this.next?.file === t.file) this.next = null;
    this.update();
  }

  /** Fetch a song ahead, so a later play() of it starts at once. */
  prepare(t: Track) {
    this.next = t;
    this.update();
  }

  /** The game paused (true) or carried on (false). */
  hold(on: boolean) {
    this.held = on;
    this.update();
  }

  /** The run is over, or the game was closed: fade out over `fade` seconds. With `only`, just if what's playing is one
   *  of those (a closing game mustn't silence the title song the menu has already started). */
  stop(fade = 0.4, only?: (t: Track) => boolean) {
    if (only && this.want && !only(this.want)) return;
    this.want = null;
    this.next = null;
    this.update(fade);
  }

  /** Whether a song like that (by default any) is really playing and can be heard right now: not just wanted, as
   *  browsers hold the sound back until the visitor presses something. */
  playing(only: (t: Track) => boolean = () => true) {
    return this.audible() && this.decks.some((d) => d.state === 'live' && !d.el.paused && !!d.track && only(d.track));
  }

  private audible() {
    return !!this.want && this.volume > 0 && (!this.held || !!this.want.endScreen) && !document.hidden && this.ctx?.state === 'running';
  }

  /** Make the two decks agree with what is wanted. Called on every change, and twice a second while music is wanted. */
  private update(fade = 0.08) {
    const want = this.want && this.volume > 0 ? this.want : null;
    if (!want) {
      this.quiet(fade);
      return;
    }
    if (!this.ensure()) return;
    const ctx = this.ctx!, out = this.out!;
    if (ctx.state !== 'running') void ctx.resume().catch(() => undefined); // (allowed once the player has pressed something)
    if (this.failed.has(want.file)) {
      this.quiet(fade);
      return;
    }
    const audible = this.audible();
    if (!audible) this.quiet(fade);
    else out.gain.setTargetAtTime((this.volume / 100) * LEVEL, ctx.currentTime, 0.05);
    const a = this.decks[this.cur], b = this.decks[1 - this.cur];
    if (a.track?.file === want.file && a.run === this.run && a.state !== 'leaving') {
      // already on: carry on (after a pause), and let go of anything the other deck was starting
      if (b.state === 'starting') this.idle(b);
      if (audible && (a.state === 'idle' || (a.state === 'live' && a.el.paused)) && performance.now() > this.retryAt) this.start(a, false);
      this.ahead(b);
      return;
    }
    // the other deck takes over: cut short a fade-out still going on it, and load the song there if it isn't already
    if (b.state === 'leaving') this.idle(b);
    if (b.track?.file !== want.file || b.run !== this.run || b.el.error) this.load(b, want);
    if (audible && b.state === 'idle' && performance.now() > this.retryAt) this.start(b, true);
    else if (inPress()) this.prime(); // (the sound isn't awake yet, but this press is the moment Safari allows it)
  }

  /** During a press: wake the sound and let each deck play later without a press of its own (Safari only lets a player
   *  start during one). A deck with no song yet is load()ed; one with a song is played and paused again straight away,
   *  unless it has started for real by then (its gain is 0 meanwhile, so nothing is heard). Each deck needs it once. */
  private readonly primed = new Set<HTMLAudioElement>();
  private prime() {
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
    for (const d of this.decks) {
      if (this.primed.has(d.el) || (d.el.src && !d.el.paused)) continue;
      this.primed.add(d.el);
      if (!d.el.src) d.el.load();
      else d.el.play().then(() => { if (d.state !== 'starting' && d.state !== 'live') d.el.pause(); }, () => undefined);
    }
  }

  /** Play a deck: the crossfade from the other one (swap), or carrying on after a pause. */
  private start(d: Deck, swap: boolean) {
    const ctx = this.ctx!;
    if (swap && d.track?.boss && d.el.readyState >= 1) d.el.currentTime = d.track.start ?? 0;
    d.state = 'starting';
    d.el.play().then(
      () => {
        if (d.state !== 'starting' || !this.audible() || d.track?.file !== this.want?.file) {
          // (wanted something else by the time it got going)
          if (d.state === 'starting') this.idle(d);
          this.update();
          return;
        }
        const t = ctx.currentTime;
        d.state = 'live';
        d.g.gain.cancelScheduledValues(t);
        d.g.gain.setValueAtTime(d.g.gain.value, t);
        d.g.gain.setTargetAtTime(1, t, swap ? FADE / 4 : 0.05);
        if (swap) {
          const old = this.decks[this.cur];
          this.cur = this.decks.indexOf(d) as 0 | 1;
          if (old !== d && old.state !== 'idle') {
            old.state = 'leaving';
            old.g.gain.setTargetAtTime(0, t, FADE / 4);
            old.stopT = setTimeout(() => old.state === 'leaving' && this.idle(old), FADE * 1000 + 300);
          }
        }
        this.ensureTimer();
      },
      () => {
        // not allowed yet (no key pressed or screen tapped since the page opened), or interrupted: try again shortly
        if (d.state !== 'starting') return; // (it was told to stop, or given another song, before it got going)
        d.state = 'idle';
        this.retryAt = performance.now() + 800;
        this.ensureTimer();
      },
    );
  }

  /** Put a song on a deck (not playing yet), at the place it was left if it's a level song. */
  private load(d: Deck, t: Track) {
    this.idle(d);
    d.track = t;
    d.run = this.run;
    d.el.loop = !t.start && !t.then && !t.once; // (the others are handled when they end: see 'ended')
    d.el.src = trackUrl(t);
    d.el.load();
    this.applyRate(d);
  }

  /** Fetch the boss song ahead on the idle deck. */
  private ahead(d: Deck) {
    const n = this.next;
    if (!n || d.state !== 'idle' || this.failed.has(n.file) || (d.track?.file === n.file && d.run === this.run && !d.el.error)) return;
    this.load(d, n);
  }

  /** Stop a deck where it is, keeping its song loaded (and remembering the place, for a level song). */
  private idle(d: Deck) {
    clearTimeout(d.stopT);
    if (this.ctx) {
      d.g.gain.cancelScheduledValues(this.ctx.currentTime);
      d.g.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (!d.el.paused) d.el.pause();
    if (d.track && keepsPlace(d.track) && d.el.currentTime > 0) this.places.set(d.track.file, d.el.currentTime);
    d.state = 'idle';
  }

  /** Nothing should sound: fade out, then pause both decks where they are. Hidden tabs pause at once. */
  private quiet(fade: number) {
    if (!this.ctx || !this.out) return;
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.setTargetAtTime(0, t, fade / 3);
    const halt = () => {
      if (this.audible()) return;
      for (const d of this.decks) if (d.state !== 'idle' || !d.el.paused) this.idle(d);
      if (!this.want && this.timer) {
        clearInterval(this.timer);
        this.timer = undefined;
      }
    };
    if (document.hidden) halt();
    else setTimeout(halt, fade * 1000 + 120);
  }

  private ensureTimer() {
    this.timer ??= setInterval(() => this.update(), 500);
  }

  /** The audio graph and both decks, made the first time music is wanted. */
  private ensure() {
    if (this.ctx) return true;
    if (typeof AudioContext === 'undefined' || typeof Audio === 'undefined') return false;
    try {
      this.ctx = new AudioContext();
    } catch {
      return false;
    }
    const ctx = this.ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(ctx.destination);
    for (let i = 0; i < 2; i++) {
      const el = new Audio();
      el.preload = 'auto';
      el.loop = true; // (a song that ends before the level does starts again)
      el.preservesPitch = true;
      const g = ctx.createGain();
      g.gain.value = 0;
      ctx.createMediaElementSource(el).connect(g).connect(this.out);
      const d: Deck = { el, g, track: null, run: 0, state: 'idle' };
      // a level song goes back to where it was left; a song with a start time begins there
      el.addEventListener('loadedmetadata', () => {
        const at = (d.track && keepsPlace(d.track) ? this.places.get(d.track.file) : 0) || d.track?.start;
        if (at && at < el.duration - 2) el.currentTime = at;
      });
      // At its end: a jingle is done (silence), one of songs that take turns hands over to the next, and one with a start
      // time goes back there.
      el.addEventListener('ended', () => {
        const t = d.track;
        if (!t || d.state === 'idle' || this.want?.file !== t.file) return;
        if (t.once) {
          this.want = null;
          this.update();
        } else if (t.then) {
          this.places.delete(t.file);
          this.places.delete(t.then.file);
          this.turn.set(roundOf(t).file, t.then);
          this.want = t.then;
          this.update();
        } else if (t.start) {
          el.currentTime = t.start;
          void el.play().catch(() => undefined);
        }
      });
      // (fetch the song that takes over a little before this one ends, so there's no gap)
      el.addEventListener('timeupdate', () => {
        const t = d.track;
        if (t?.then && d.state === 'live' && el.duration - el.currentTime < 25 && this.next?.file !== t.then.file) this.prepare(t.then);
      });
      el.addEventListener('error', () => {
        if (!d.track || !el.error) return;
        this.failed.add(d.track.file);
        this.idle(d);
        this.update();
      });
      this.decks.push(d);
    }
    // Browsers keep sound off until the player presses something. On that press, start the music, and let each deck play
    // later without a press of its own. Safari only lets a player start during a press, so a deck is touched during one:
    // load() if it has no song yet, or, if it has one (the first press can be the one that chose the title song), a
    // play() that is paused again straight away unless the deck has started for real by then (its gain is 0 meanwhile).
    // Once all that is done the listener goes, so ordinary key presses in play cost nothing.
    const presses = ['keydown', 'pointerup', 'touchend'];
    const unlock = () => {
      this.prime();
      this.update();
      if (ctx.state === 'running') for (const e of presses) window.removeEventListener(e, unlock, true);
    };
    for (const e of presses) window.addEventListener(e, unlock, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => this.update());
    window.addEventListener('online', () => {
      this.failed.clear();
      this.update();
    });
    ctx.addEventListener('statechange', () => this.update());
    this.ensureTimer();
    if (isDev()) (window as unknown as { __music?: () => object }).__music = () => this.snapshot();
    return true;
  }

  /** for checking by hand in the browser console (development builds only) */
  private snapshot() {
    return {
      ctx: this.ctx?.state,
      want: this.want?.file ?? null,
      next: this.next?.file ?? null,
      volume: this.volume,
      rate: this.rate,
      held: this.held,
      out: +(this.out?.gain.value ?? 0).toFixed(2),
      cur: this.cur,
      failed: [...this.failed],
      decks: this.decks.map((d) => ({ file: d.track?.file ?? null, state: d.state, paused: d.el.paused, t: Math.round(d.el.currentTime), g: +d.g.gain.value.toFixed(2) })),
    };
  }
}

const isDev = () => typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

/** the one music player */
export const music = new Music();

/** whether a press is going on right now (the moment browsers let sound start) */
function inPress() {
  return (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation?.isActive ?? false;
}

/** a song that carries on from where it was left when it comes back (a level or title song; not a boss song or jingle) */
const keepsPlace = (t: Track) => !t.boss && !t.once;

/** the first song (by file name) of a round of songs that take turns, to know the round by */
function roundOf(t: Track) {
  let first = t;
  for (let n: Track | undefined = t.then; n && n !== t; n = n.then) if (n.file < first.file) first = n;
  return first;
}
