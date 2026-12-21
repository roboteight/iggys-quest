import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProgressService } from '../progress.service';
import { SettingsService } from '../settings.service';
import { InstallService } from '../install.service';
import { BOSSES, LEVELS } from '../game/levels';
import { FocusOnLoad } from './focus-heading';
import { dailyLevel } from '../daily';
import { Reveal } from './reveal';
import { SceneArt, HERO_SCENE, HOME_SCENE, WORLD_SCENES } from './scene';
import { Gallery, ViewRequest } from './gallery';
import { Chapter, Topbar } from './topbar';
import { StoreLinks } from './store-links';
import { WhatsNewService } from '../whats-new';
import { SOUNDTRACK_ARTIST, SOUNDTRACK_STORES } from '../game/tracks';
import { ACCENT, ARSENAL_ALT, BOSS_SHEETS, ENEMY_GALLERIES, FOR_EVERYONE, GUNS, IGGY_ALT, MODES, SUITS } from './landing-data';

/**
 * The landing page: a long, scrolling poster for the game. A full-screen hero with Play in easy reach, the story, a pinned
 * journey through every world (the scenes cross-fade as you scroll), the suits, the arsenal, galleries of the enemies and
 * bosses, the ways to play, and a send-off. With motion paused (the button in the bar, or the Reduce motion setting) the
 * pinned parts become a plain list and nothing fades, slides or drifts.
 */
/** the least distance between two dots on the chapter timeline (px): more than their 24px targets */
const DOT_GAP = 26;

@Component({
  selector: 'app-landing',
  imports: [RouterLink, FocusOnLoad, Reveal, SceneArt, Gallery, Topbar, StoreLinks],
  host: { class: 'mk', '[class.motion]': 'motion()' },
  styles: `
    .wrap { width: min(100% - 2.5rem, 78rem); margin-inline: auto; }
    section { position: relative; }
    .chapter { padding-block: clamp(5rem, 14vh, 9rem); }
    h2 { font-size: clamp(3rem, 8.5vw, 7rem); }
    .sub { margin: 1.2rem 0 0; }

    /* hero */
    .hero { position: relative; height: 100svh; min-height: 36rem; display: grid; align-items: end; overflow: hidden; }
    .hero app-scene { --ground: 6%; }
    .hero::after { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none;
                   background: linear-gradient(90deg, rgb(6 9 20 / .88) 0%, rgb(6 9 20 / .55) 38%, transparent 62%), linear-gradient(to top, var(--night) 0%, transparent 30%); }
    .hero-copy { position: relative; z-index: 2; padding: calc(var(--bar) + 1rem) 0 clamp(4rem, 10vh, 7rem); }
    h1 { font-size: clamp(4.2rem, min(22vw, 24svh), 12.5rem); line-height: .8; margin: 0 0 1.4rem; }
    h1 span { display: block; }
    h1:focus { outline: none; }
    .cta { display: flex; flex-wrap: wrap; gap: .8rem; margin: 2rem 0 1.2rem; }
    .also { display: flex; flex-wrap: wrap; gap: .4rem 1.4rem; margin: 0; padding: 0; list-style: none; }
    .also a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; font-size: .92rem; text-underline-offset: .3em; text-decoration-color: var(--ember); }
    .also a:hover { color: var(--ember); }
    /* the ticker: a band of what's inside, sliding past (still, and wrapping, with motion paused) */
    .ticker { position: relative; z-index: 3; overflow: hidden; padding: 1.1rem 0; background: linear-gradient(90deg, #ff7a1a, #ffb347); color: #1a0a00; rotate: -1.5deg; margin: -1.5rem -1rem 0; box-shadow: 0 20px 40px rgb(0 0 0 / .45); }
    .tape { display: flex; width: max-content; gap: 1.6rem; align-items: center; font: 800 clamp(1.6rem, 3vw, 2.4rem)/1 var(--display); text-transform: uppercase; white-space: nowrap; }
    .tape i { font-style: normal; font-size: .6em; }
    :host(.motion) .tape { animation: tape 38s linear infinite; }
    @keyframes tape { to { translate: -50% 0; } }
    :host(:not(.motion)) .tape { width: auto; flex-wrap: wrap; justify-content: center; padding-inline: 1rem; gap: .6rem 1.2rem; }
    :host(:not(.motion)) .tape > :nth-child(n + 15) { display: none; }
    @media (forced-colors: active) { .ticker { background: Canvas; color: CanvasText; border-block: 2px solid CanvasText; } }
    @supports (animation-timeline: scroll()) {
      :host(.motion) .hero-copy { animation: hero-out linear both; animation-timeline: scroll(root); animation-range: 0 90svh; }
      :host(.motion) .hero app-scene { animation: hero-zoom linear both; animation-timeline: scroll(root); animation-range: 0 100svh; }
      @keyframes hero-out { to { translate: 0 -18vh; opacity: 0; } }
      @keyframes hero-zoom { to { scale: 1.14; translate: 0 8vh; } }
    }
    @media (max-width: 48rem) { .hero::after { background: linear-gradient(to top, var(--night) 8%, rgb(6 9 20 / .7) 50%, rgb(6 9 20 / .2)); } .hero-copy { padding-bottom: 3rem; } }

    /* the timeline down the right edge: a line that fills as you scroll, a dot for each chapter where it starts on the
       page (a link: click it to go there, and hover or focus it for its name), and the name of the chapter you're in */
    .gauge { position: fixed; z-index: 30; right: 1.4rem; top: 50%; height: 50vh; translate: 0 -50%; width: 2px; background: var(--line-2); display: none; pointer-events: none; }
    @media (min-width: 64rem) { .gauge { display: block; } }
    .gauge i { position: absolute; inset: 0; background: linear-gradient(var(--ember), var(--fire)); transform-origin: top; scale: 1 var(--p, 0); }
    .gauge ol { list-style: none; margin: 0; padding: 0; }
    .gauge a { position: absolute; left: 50%; width: 24px; height: 24px; translate: -50% -50%; display: grid; place-items: center; border-radius: 50%; pointer-events: auto; text-decoration: none; }
    .gauge b { width: 8px; height: 8px; border-radius: 50%; background: var(--night); border: 2px solid var(--line-2); box-sizing: border-box; transition: scale .15s; }
    .gauge a.past b { background: var(--ember); border-color: var(--ember); }
    .gauge a:hover b, .gauge a:focus-visible b { scale: 1.6; border-color: var(--fire); }
    .gauge a:focus-visible { outline: 2px solid var(--fire); outline-offset: 1px; }
    .gauge .name, .gauge .now { position: absolute; right: calc(100% + .4rem); top: 50%; translate: 0 -50%; white-space: nowrap; font: 700 .72rem/1 var(--body); letter-spacing: .2em; text-transform: uppercase; color: var(--text);
                  padding: .35rem .6rem; border-radius: 999px; background: rgb(6 9 20 / .85); pointer-events: none; }
    .gauge .now { right: 1rem; transition: top .3s; }
    /* a dot's own name shows while it's hovered or focused, in place of the current chapter's */
    .gauge .name { opacity: 0; }
    .gauge a:hover .name, .gauge a:focus-visible .name { opacity: 1; }
    .gauge:has(a:hover, a:focus-visible) .now { opacity: 0; }
    :host(.motion) .gauge .now { transition: top .4s cubic-bezier(.2, .7, .2, 1); }
    :host(:not(.motion)) .gauge .now { transition: none; }
    @media (forced-colors: active) { .gauge i, .gauge a.past b { background: CanvasText; } .gauge a:focus-visible { outline-color: Highlight; } .gauge .name, .gauge .now { border: 1px solid CanvasText; } }

    /* story */
    .story .wrap { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); gap: 2rem 5rem; align-items: center; }
    .portrait { position: relative; display: grid; place-items: end center; min-height: 34rem; }
    .portrait::before { content: ''; position: absolute; inset: 8% 6% 14%; border-radius: 50%; background: radial-gradient(circle, rgb(255 140 50 / .32), rgb(255 90 30 / .08) 55%, transparent 70%); }
    .portrait::after { content: ''; position: absolute; bottom: 0; width: 55%; height: 5%; border-radius: 50%; background: rgb(0 0 0 / .6); filter: blur(12px); }
    .portrait .fig { position: relative; z-index: 1; height: 32rem; width: auto; max-width: 100%; filter: drop-shadow(0 0 30px rgb(255 160 80 / .35)) drop-shadow(0 30px 30px rgb(0 0 0 / .7)); }
    .lines { font: 800 clamp(2.6rem, 6vw, 5.2rem)/.95 var(--display); text-transform: uppercase; margin: 0 0 2rem; display: grid; gap: .2em; }
    .lines span:nth-child(2) { color: var(--ember); }
    .story p.body { font-size: 1.2rem; max-width: 42ch; }
    .story .b { margin-top: 1rem; }
    @media (max-width: 56rem) { .story .wrap { grid-template-columns: 1fr; } .portrait { min-height: 24rem; } .portrait .fig { height: 24rem; } }

    /* the journey through the worlds: a pinned stage, steps scrolling over it */
    .journey-head { padding-bottom: 3rem; }
    .track { position: relative; }
    .stage { position: sticky; top: 0; height: 100svh; overflow: hidden; }
    .stage app-scene { opacity: 0; scale: 1.08; filter: blur(10px); transition: opacity 1.1s ease, scale 1.6s cubic-bezier(.2, .7, .2, 1), filter 1.1s ease; }
    .stage app-scene.on { opacity: 1; scale: 1; filter: none; }
    .stage::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, rgb(6 9 20 / .7), transparent 50%), linear-gradient(to bottom, var(--night), transparent 12%, transparent 88%, var(--night)); }
    .stage .no { position: absolute; z-index: 3; right: clamp(2.5rem, 5vw, 4rem); top: calc(var(--bar) + 1rem); margin: 0; font: 800 clamp(3rem, 8vw, 6rem)/1 var(--display); color: rgb(255 255 255 / .9); text-shadow: 0 4px 24px rgb(0 0 0 / .6); }
    .stage .no small { font-size: .4em; color: var(--muted); }
    .steps { list-style: none; margin: -100svh 0 0; padding: 0; position: relative; z-index: 2; }
    .step { min-height: 100svh; display: grid; align-items: center; }
    .step:first-child { min-height: 80svh; }
    .card { width: min(100% - 2.5rem, 30rem); margin-left: clamp(1.25rem, 6vw, 6rem); padding: 1.6rem 1.8rem; border-radius: 22px; background: rgb(6 9 20 / .78); backdrop-filter: blur(10px); border: 1px solid var(--line); border-left: 4px solid var(--c); }
    .card .n { margin: 0 0 .5rem; font: 700 .82rem/1 var(--body); letter-spacing: .24em; text-transform: uppercase; color: var(--c); }
    .card h3 { font-size: clamp(2.4rem, 5vw, 3.8rem); margin-bottom: .6rem; }
    .card p { margin: 0 0 .8rem; }
    .card .boss { font-weight: 700; color: var(--text); }
    .card .boss b { color: var(--c); }
    .inline-scene { display: none; position: relative; aspect-ratio: 16 / 9; border-radius: 22px; overflow: hidden; width: min(100% - 2.5rem, 56rem); margin: 0 auto 1rem; border: 1px solid var(--line); }
    :host(:not(.motion)) .stage { display: none; }
    :host(:not(.motion)) .steps { margin-top: 0; }
    :host(:not(.motion)) .step { min-height: 0; padding-block: 2rem; display: block; }
    :host(:not(.motion)) .inline-scene { display: block; }
    :host(:not(.motion)) .card { width: min(100% - 2.5rem, 56rem); margin-inline: auto; }

    /* suits: the figure stays pinned while the five suits scroll past */
    .suits .wrap { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 2rem 4rem; }
    .suit-stage { position: sticky; top: calc(var(--bar) + 2vh); height: calc(100svh - var(--bar) - 4vh); display: grid; place-items: end center; }
    .suit-stage .big::before { content: attr(data-n); position: absolute; top: 4%; left: 0; font: 800 clamp(10rem, 22vw, 20rem)/.8 var(--display); color: rgb(255 179 71 / .1); } /* (a picture of a number: drawn by CSS, so it isn't text) */
    .suit-stage img { position: absolute; bottom: 4%; height: 82%; width: auto; max-width: 100%; object-fit: contain; opacity: 0; translate: 0 30px; transition: opacity .7s, translate .7s;
                      filter: drop-shadow(0 0 30px rgb(255 160 80 / .35)) drop-shadow(0 30px 24px rgb(0 0 0 / .6)); }
    .suit-stage img.on { opacity: 1; translate: 0 0; }
    .suit-stage::after { content: ''; position: absolute; bottom: 2%; width: 60%; height: 5%; border-radius: 50%; background: rgb(0 0 0 / .5); filter: blur(12px); z-index: -1; }
    .suit-list { list-style: none; margin: 0; padding: 0; }
    .suit { min-height: 78svh; display: grid; align-content: center; gap: .7rem; }
    .suit .rings { margin: 0; font: 700 .85rem/1 var(--body); letter-spacing: .24em; text-transform: uppercase; color: var(--ember); }
    .suit h3 { font-size: clamp(2.8rem, 6vw, 5rem); }
    .suit p { margin: 0; font-size: 1.15rem; max-width: 36ch; }
    .suit .mini { display: none; height: 18rem; width: auto; max-width: 100%; object-fit: contain; filter: drop-shadow(0 0 20px rgb(255 160 80 / .3)); }
    .suit a { justify-self: start; }
    :host(:not(.motion)) .suits .wrap, .suits .wrap.narrow { grid-template-columns: 1fr; }
    :host(:not(.motion)) .suit-stage { display: none; }
    :host(:not(.motion)) .suit { min-height: 0; padding-block: 2rem; }
    :host(:not(.motion)) .suit .mini { display: block; }
    @media (max-width: 56rem) { .suits .wrap { grid-template-columns: 1fr; } .suit-stage { display: none; } .suit { min-height: 0; padding-block: 2rem; } .suit .mini { display: block; } }

    /* arsenal */
    .arsenal .wrap { display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1.2fr); gap: 3rem 4rem; align-items: center; }
    .arsenal .sheet-btn { display: block; padding: 0; border: 0; background: none; cursor: zoom-in; rotate: -3deg; border-radius: 8px; box-shadow: 0 30px 60px rgb(0 0 0 / .6); line-height: 0; transition: rotate .4s; }
    .arsenal .sheet-btn:hover { rotate: 0deg; }
    .arsenal .sheet-btn img { width: 100%; height: auto; border-radius: 8px; }
    .guns { list-style: none; margin: 2rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
    .guns li { padding: 1.3rem 1.4rem; border-radius: 20px; background: linear-gradient(160deg, var(--ink-2), var(--ink)); border: 1px solid var(--line); }
    .guns .k { font: 800 3rem/1 var(--display); color: var(--ember); }
    .guns h3 { font-size: 1.9rem; margin: .3rem 0 .4rem; }
    .guns p { margin: 0; color: var(--muted); }
    .tip { margin: 1.4rem 0 0; font-weight: 700; color: var(--ember); }
    @media (max-width: 56rem) { .arsenal .wrap { grid-template-columns: 1fr; } .arsenal .sheet-btn { max-width: 26rem; } }
    @media (max-width: 34rem) { .guns { grid-template-columns: 1fr; } }

    /* enemies and bosses */
    .galleries { display: grid; gap: clamp(4rem, 10vh, 7rem); margin-top: 3.5rem; }
    .lineup { display: flex; align-items: flex-end; justify-content: center; margin: 3rem 0 0; padding: 0 1rem; list-style: none; height: clamp(10rem, 24vw, 20rem); }
    .lineup li { flex: 1 1 0; min-width: 0; height: 100%; display: flex; align-items: flex-end; justify-content: center; z-index: var(--z); }
    .lineup button { display: flex; align-items: flex-end; justify-content: center; height: var(--h); max-width: 190%; padding: 0; border: 0; background: none; cursor: pointer; border-radius: 12px; }
    .lineup img { height: 100%; width: auto; max-width: 100%; object-fit: contain; object-position: bottom; filter: brightness(.55) drop-shadow(0 0 18px rgb(255 110 40 / .35)); transition: filter .3s; }
    .lineup li:has(button:hover, button:focus-visible) { z-index: 30; }
    .lineup button:hover img, .lineup button:focus-visible img { filter: brightness(1) drop-shadow(0 0 18px rgb(255 160 80 / .5)); }
    .lineup button:focus-visible { outline: 3px solid var(--fire, #ffb347); outline-offset: 4px; }
    @media (forced-colors: active) { .lineup button:focus-visible { outline-color: Highlight; } }
    .bosses .glow { position: absolute; inset: 20% 0 auto; height: 50%; background: radial-gradient(ellipse 50% 50% at 50% 60%, rgb(255 90 30 / .22), transparent 70%); pointer-events: none; }

    /* ways to play */
    .modes { list-style: none; margin: 3rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 1rem; }
    .modes li { grid-column: span 2; display: grid; align-content: space-between; gap: 1.2rem; padding: 1.6rem; border-radius: 24px; background: linear-gradient(160deg, var(--ink-2), var(--ink)); border: 1px solid var(--line); min-height: 15rem; }
    .modes li.wide { grid-column: span 3; }
    .modes li.feature { background: radial-gradient(ellipse 80% 90% at 85% 100%, rgb(255 110 40 / .3), transparent 70%), linear-gradient(160deg, #22122a, var(--ink)); }
    .modes h3 { font-size: clamp(2.2rem, 3.5vw, 3rem); margin-bottom: .6rem; }
    .modes p { margin: 0; color: var(--muted); }
    .modes .b { justify-self: start; }
    @media (max-width: 60rem) { .modes { grid-template-columns: 1fr 1fr; } .modes li, .modes li.wide { grid-column: span 1; } .modes li.feature { grid-column: span 2; } }
    @media (max-width: 36rem) { .modes { grid-template-columns: 1fr; } .modes li.feature { grid-column: span 1; } }

    .everyone ul { list-style: none; margin: 3rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); gap: 2.2rem 2rem; }
    .everyone li { border-top: 2px solid var(--ember); padding-top: 1rem; }
    .everyone h3 { font-size: 1.9rem; margin-bottom: .4rem; }
    .everyone p { margin: 0; color: var(--muted); }

    /* the soundtrack: the album cover beside the pitch */
    .ost .wrap { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: clamp(2rem, 5vw, 5rem); align-items: center; }
    .ost img { display: block; width: 100%; height: auto; aspect-ratio: 1; border-radius: 6px; box-shadow: 0 1.5rem 4rem rgb(0 0 0 / .55); }
    .ost h2 { font-size: clamp(2.6rem, 6.5vw, 5.5rem); }
    .ost .lede { color: var(--muted); max-width: 34rem; }
    .ost .cta { display: flex; flex-wrap: wrap; gap: .8rem; margin-top: 1.6rem; }
    .ost .stores { flex-basis: 100%; }
    @media (max-width: 48rem) { .ost .wrap { grid-template-columns: 1fr; } .ost img { max-width: 26rem; } }

    /* send-off */
    .home { position: relative; height: 100svh; min-height: 38rem; overflow: hidden; display: grid; place-items: center; text-align: center; }
    .home::after { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; background: linear-gradient(to bottom, var(--night) 0%, transparent 25%, transparent 50%, rgb(6 9 20 / .85) 100%); }
    .home-copy::before { content: ''; position: absolute; inset: -12% -18%; z-index: -1; border-radius: 50%; background: radial-gradient(closest-side, rgb(6 9 20 / .62), rgb(6 9 20 / .35) 60%, transparent); }
    .home-copy { position: relative; z-index: 2; display: grid; justify-items: center; gap: 1rem; padding: 0 1.25rem; translate: 0 -20svh; }
    .home h2 { font-size: clamp(3.6rem, 11vw, 9rem); text-shadow: 0 6px 40px rgb(0 0 0 / .4); }
    .home .cta { justify-content: center; margin: .6rem 0 0; }
    .home .lede { margin: 0; text-shadow: 0 2px 12px rgb(0 0 0 / .8); }
    footer { padding: 3rem 0 4rem; border-top: 1px solid var(--line); }
    footer .wrap { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem 2rem; }
    footer ul { list-style: none; display: flex; flex-wrap: wrap; gap: .4rem 1.6rem; margin: 0; padding: 0; }
    footer a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 600; }
    footer button { min-height: 44px; padding: 0; border: 0; background: none; color: inherit; font: inherit; font-weight: 600; text-decoration: underline; cursor: pointer; }
    footer p { margin: 0; color: var(--muted); }

    /* the full-size viewer */
    .viewer { width: min(96vw, 64rem); max-width: none; max-height: 96dvh; padding: .8rem; border: 1px solid var(--line-2); border-radius: 18px; background: #0b1020; color: var(--text); box-shadow: 0 30px 80px rgb(0 0 0 / .8); overflow: auto; }
    .viewer::backdrop { background: rgb(3 5 12 / .88); backdrop-filter: blur(4px); }
    .viewer-bar { display: flex; align-items: center; gap: 1rem; margin-bottom: .7rem; }
    .viewer-bar h2 { font-size: 1.8rem; }
    .viewer img { display: block; margin: 0 auto; max-width: 100%; max-height: calc(96dvh - 6.5rem); width: auto; height: auto; border-radius: 8px; }
    @media (forced-colors: active) { .card, .guns li, .modes li, .viewer { border-color: CanvasText; } }
  `,
  template: `
    <a class="mk-skip" href="#story" (click)="skip($event)">Skip to the story</a>
    <app-topbar [chapters]="barChapters" [home]="true" />

    <main>
      <section id="top" class="hero" aria-labelledby="title">
        <app-scene [def]="hero" [eager]="true" />
        <div class="hero-copy wrap">
          <p class="kicker">A retro sci-fi platformer</p>
          <h1 id="title" tabindex="-1" appFocusOnLoad class="chrome"><span>Iggy’s</span><span>Quest</span></h1>
          <p class="lede">One old, very clumsy robot. Thirteen strange worlds. A boss mech at the end of every one, and a very long way home.</p>
          <div class="cta">
            <a class="b fire big pulse" [routerLink]="['/play', next().id]">{{ started() ? 'Continue: ' + next().name : 'Play now' }} <span class="arrow" aria-hidden="true">→</span></a>
            <a class="b big" routerLink="/levels">Choose a world</a>
          </div>
          <ul class="also">
            <li><a routerLink="/daily">Daily challenge<span class="visually-hidden">: today, {{ dailyName }}</span></a></li>
            <li><a routerLink="/portal">Portal Run</a></li>
            <li><a routerLink="/scores">High scores</a></li>
            <li><a routerLink="/soundtrack">Soundtrack</a></li>
          </ul>
        </div>
      </section>

      <div class="ticker">
        <ul class="visually-hidden" aria-label="In the game"><li>13 worlds</li><li>13 boss mechs</li><li>16 kinds of enemy</li><li>5 suits</li><li>4 guns</li><li>Keyboard, gamepad and touch</li><li>Works offline</li></ul>
        <div class="tape" aria-hidden="true">
          @for (r of [0, 1]; track r) {
            <span>13 worlds</span><i>✦</i><span>13 boss mechs</span><i>✦</i><span>16 enemies</span><i>✦</i><span>5 suits</span><i>✦</i><span>4 guns</span><i>✦</i><span>Keyboard, gamepad and touch</span><i>✦</i><span>Works offline</span><i>✦</i>
          }
        </div>
      </div>

      <section id="story" class="chapter story" aria-labelledby="story-h">
        <div class="wrap">
          <div class="portrait" data-reveal="left">
            <img class="fig" src="art/cut/iggy-rusty.webp" alt="" loading="lazy"/>
          </div>
          <div>
            <p class="kicker" data-reveal>Chapter 01 · The story</p>
            <h2 id="story-h" class="visually-hidden">The story</h2>
            <p class="lines" aria-hidden="true"><span data-reveal>They scrapped him.</span><span data-reveal style="--i:1">He got back up.</span><span data-reveal style="--i:2">Now he’s going home.</span></p>
            <p class="visually-hidden">They scrapped him. He got back up. Now he’s going home.</p>
            <p class="body" data-reveal>Iggy powers on in a rain-soaked alley with one working leg, a raygun and a vague memory of being important. The machine that took him apart is still out there, and the only road home runs through thirteen worlds that would rather he stayed scrap.</p>
            <a class="b" href="art/iggy.webp" aria-haspopup="dialog" (click)="openView($event, { src: 'art/iggy.webp', alt: iggyAlt, name: 'Iggy' })" data-reveal>Iggy’s concept sheet</a>
          </div>
        </div>
      </section>

      <section id="worlds" aria-labelledby="worlds-h">
        <div class="wrap chapter journey-head">
          <p class="kicker" data-reveal>Chapter 02 · The road</p>
          <h2 id="worlds-h" data-reveal>{{ worlds().length }} worlds</h2>
          <p class="lede sub muted" data-reveal>Rooftops and trenches, ice and glass dunes, flooded locks and docks in the sky. Scroll on and see them all.</p>
        </div>
        <div class="track">
          <div class="stage" aria-hidden="true">
            @for (w of worlds(); track w.id; let i = $index) {
              @if (i >= world() - 1 && i <= world() + 1) { <app-scene [def]="scene(w.id)" [class.on]="i === world()" /> }
            }
            <p class="no">{{ pad(world() + 1) }}<small> / {{ pad(worlds().length) }}</small></p>
          </div>
          <ol class="steps">
            @for (w of worlds(); track w.id; let i = $index) {
              <li class="step" [attr.data-world]="i" [style.--c]="accent(w.style)">
                @if (!motion()) { <div class="inline-scene"><app-scene [def]="scene(w.id)" /></div> }
                <div class="card" data-reveal="fade">
                  <p class="n">World {{ pad(w.number) }}</p>
                  <h3>{{ w.name }}</h3>
                  <p>{{ w.blurb }}</p>
                  <p class="boss">Boss: <b>{{ bossName(w.style) }}</b></p>
                  <p class="visually-hidden">In the picture: {{ scene(w.id).label }}</p>
                  @if (progress.unlocked(w.id)) { <a class="b small" [routerLink]="['/play', w.id]">Play {{ w.name }} <span class="arrow" aria-hidden="true">→</span></a> }
                  @else { <p class="muted">Opens when you beat world {{ w.number - 1 }}.</p> }
                </div>
              </li>
            }
          </ol>
        </div>
      </section>

      <section id="suits" class="chapter suits" aria-labelledby="suits-h">
        <div class="wrap">
          <div>
            <p class="kicker" data-reveal>Chapter 03 · The suits</p>
            <h2 id="suits-h" data-reveal>Bolt on<br>something better</h2>
            <p class="lede sub muted" data-reveal>Find secret breadboards to earn a new suit: every ten in hidden places bolts on the next one. Each one takes a hit for him, and keeps every trick of the suits before it.</p>
            <ol class="suit-list">
              @for (s of suits; track s.name; let i = $index) {
                <li class="suit" [attr.data-suit]="i">
                  <img class="mini" [src]="'art/cut/' + suitCut[i] + '.webp'" alt="" loading="lazy"/>
                  <p class="rings" data-reveal>{{ pad(i + 1) }} · {{ s.rings }}</p>
                  <h3 data-reveal>{{ s.name }}</h3>
                  <p data-reveal>{{ s.text }}</p>
                  <a class="b small" [href]="'art/' + s.file + '.webp'" aria-haspopup="dialog" (click)="openView($event, { src: 'art/' + s.file + '.webp', alt: s.alt, name: s.name })" data-reveal>Concept sheet<span class="visually-hidden">: {{ s.name }}</span></a>
                </li>
              }
            </ol>
          </div>
          <div class="suit-stage" aria-hidden="true">
            <span class="big" [attr.data-n]="pad(suit() + 1)"></span>
            @for (c of suitCut; track c; let i = $index) { <img [src]="'art/cut/' + c + '.webp'" alt="" loading="lazy" [class.on]="i === suit()"/> }
          </div>
        </div>
      </section>

      <section id="arsenal" class="chapter arsenal" aria-labelledby="arsenal-h">
        <div class="wrap">
          <button type="button" class="sheet-btn" data-reveal="left" aria-haspopup="dialog" (click)="openView($event, { src: 'art/iggy-arsenal.webp', alt: arsenalAlt, name: 'Iggy’s arsenal' })">
            <img src="art/iggy-arsenal.webp" width="765" height="1024" loading="lazy" [alt]="arsenalAlt"/><span class="visually-hidden">View Iggy’s arsenal full size</span>
          </button>
          <div>
            <p class="kicker" data-reveal>Chapter 04 · The arsenal</p>
            <h2 id="arsenal-h" data-reveal>Four guns,<br>no waiting</h2>
            <p class="lede sub muted" data-reveal>Grab a blaster crate to arm him. Every crate after that upgrades the gun one step.</p>
            <ol class="guns">
              @for (g of guns; track g.name; let i = $index) {
                <li data-reveal [style.--i]="i"><span class="k" aria-hidden="true">{{ pad(i + 1) }}</span><h3>{{ g.name }}</h3><p>{{ g.text }}</p></li>
              }
            </ol>
            <p class="tip" data-reveal>Hold Shoot to charge a bigger shot, then let go.</p>
          </div>
        </div>
      </section>

      <section id="enemies" class="chapter" aria-labelledby="enemies-h">
        <div class="wrap">
          <p class="kicker" data-reveal>Chapter 05 · The trouble</p>
          <h2 id="enemies-h" data-reveal>Sixteen ways<br>to fall apart</h2>
          <p class="lede sub muted" data-reveal>Everything between here and home has a trick. Learn it, and stomp it.</p>
          <div class="galleries">
            @for (g of enemyGalleries; track g.id; let i = $index) {
              <app-gallery [id]="g.id" [title]="g.title" [tagline]="g.tagline" [items]="g.items" [kicker]="'Gallery ' + (i + 1) + ' of ' + enemyGalleries.length"
                           [class.flip]="i % 2 === 1" [style.--c]="galleryTint[i]" (view)="show($event)" />
            }
          </div>
        </div>
      </section>

      <section id="bosses" class="chapter bosses" aria-labelledby="bosses-h">
        <div class="glow" aria-hidden="true"></div>
        <div class="wrap">
          <p class="kicker" data-reveal>Chapter 06 · The bosses</p>
          <h2 id="bosses-h" data-reveal>Every world ends<br>in a boss mech</h2>
          <p class="lede sub muted" data-reveal>Each one with its own attacks, its own music and its own very bad attitude.</p>
        </div>
        <ul class="lineup" aria-label="The bosses: pick one to see it in the gallery">
          @for (b of lineup(); track b.file; let i = $index) { <li data-reveal [style.--i]="i" [style.--h]="lineupHeight(i)" [style.--z]="lineupZ(i)"><button type="button" (click)="bossGallery.select(b.file, motion())"><img [src]="'art/cut/' + b.file + '.webp'" alt="" loading="lazy"/><span class="visually-hidden">{{ b.name }}</span></button></li> }
        </ul>
        <div class="wrap galleries">
          <app-gallery #bossGallery id="boss-gallery" title="The boss gallery" tagline="Pick a boss to see what you’re up against." [items]="bosses()" [style.--c]="'#ff7a3a'" (view)="show($event)" />
        </div>
      </section>

      <section id="modes" class="chapter" aria-labelledby="modes-h">
        <div class="wrap">
          <p class="kicker" data-reveal>Chapter 07 · Ways to play</p>
          <h2 id="modes-h" data-reveal>Play it your way</h2>
          <ul class="modes">
            @for (m of modes; track m.name; let i = $index) {
              <li data-reveal [style.--i]="i" [class.wide]="i < 2" [class.feature]="m.name === 'Portal Run'">
                <div><h3>{{ m.name }}</h3><p>{{ m.text }}</p></div>
                <a class="b small" [class.fire]="i === 0" [routerLink]="m.link === 'levels' ? '/levels' : m.link">{{ m.cta }}<span class="visually-hidden">: {{ m.name }}</span> <span class="arrow" aria-hidden="true">→</span></a>
              </li>
            }
          </ul>
        </div>
      </section>

      <section id="everyone" class="chapter everyone" aria-labelledby="everyone-h">
        <div class="wrap">
          <p class="kicker" data-reveal>Chapter 08 · For everyone</p>
          <h2 id="everyone-h" data-reveal>Made for<br>every player</h2>
          <ul>
            @for (f of forEveryone; track f.title; let i = $index) { <li data-reveal [style.--i]="i"><h3>{{ f.title }}</h3><p>{{ f.text }}</p></li> }
          </ul>
          <p class="sub"><a class="b small" routerLink="/settings">Settings and controls</a></p>
        </div>
      </section>

      <section id="soundtrack" class="chapter ost" aria-labelledby="ost-h">
        <div class="wrap">
          <img src="art/soundtrack-cover.jpg" width="640" height="640" loading="lazy" decoding="async" alt="The soundtrack’s cover: Iggy in his brass suit, blaster raised, facing the boss mechs under a full moon" data-reveal />
          <div>
            <p class="kicker" data-reveal>Chapter 09 · Soundtrack</p>
            <h2 id="ost-h" data-reveal>Turn it up</h2>
            <p class="lede" data-reveal>35 original songs by {{ artist }}: a level song and a boss song for every world, the title song and the Portal Run. Listen to all of them free here. Buying or streaming the album is the best way to support the game.</p>
            <div class="cta" data-reveal>
              <a class="b fire" routerLink="/soundtrack">Listen to the soundtrack <span class="arrow" aria-hidden="true">→</span></a>
              @if (stores.length) {
                <app-store-links class="stores" />
              }
            </div>
          </div>
        </div>
      </section>

      <section class="home" aria-labelledby="home-h">
        <app-scene [def]="homeScene" />
        <div class="home-copy">
          <p class="kicker" data-reveal>The end of the road</p>
          <h2 id="home-h" class="chrome" data-reveal="zoom">Get him home.</h2>
          <p class="lede" data-reveal>Free to play in your browser, and it keeps working offline once it’s installed.</p>
          <div class="cta" data-reveal>
            <a class="b fire big" [routerLink]="['/play', next().id]">{{ started() ? 'Continue' : 'Play now' }} <span class="arrow" aria-hidden="true">→</span></a>
            @if (install.available() && !install.installed()) { <button type="button" class="b big" (click)="install.install()">Install the app</button> }
            @else { <a class="b big" routerLink="/levels">Choose a world</a> }
          </div>
        </div>
      </section>
    </main>
    <nav class="gauge" aria-label="Chapter timeline" [style.--p]="scrolled()">
      <i aria-hidden="true"></i>
      <ol>
        @for (t of ticks(); track t.id; let i = $index) {
          <li><a [href]="'#' + t.id" [style.top.%]="t.y * 100" [class.past]="i <= chapterIndex()" [attr.aria-current]="i === chapterIndex() ? 'location' : null" (click)="jump($event, t.id)"><b aria-hidden="true"></b><span class="name">{{ pad(i + 1) }} · {{ t.label }}</span></a></li>
        }
      </ol>
      @if (chapterIndex() >= 0 && ticks()[chapterIndex()]; as t) { <span class="now" aria-hidden="true" [style.top.%]="t.y * 100">{{ pad(chapterIndex() + 1) }} · {{ t.label }}</span> }
    </nav>

    <footer>
      <div class="wrap">
        <ul>
          <li><a routerLink="/how-to-play">How to play</a></li>
          <li><a routerLink="/levels">All worlds</a></li>
          <li><a routerLink="/daily">Daily challenge</a></li>
          <li><a routerLink="/portal">Portal Run</a></li>
          <li><a routerLink="/scores">High scores and achievements</a></li>
          <li><a routerLink="/soundtrack">Soundtrack</a></li>
          <li><a routerLink="/settings">Settings</a></li>
          <li><button type="button" aria-haspopup="dialog" (click)="news.open()">What’s new</button></li>
        </ul>
        <p>Iggy’s Quest · works offline · keyboard, gamepad and touch</p>
      </div>
    </footer>

    <dialog #viewer class="viewer" aria-labelledby="viewer-title" (click)="backdropClick($event)" (close)="closed()">
      <div class="viewer-bar"><button type="button" class="b small" (click)="close()">Close</button><h2 id="viewer-title">{{ current()?.name }}</h2></div>
      @if (current(); as c) { <img [src]="c.src" [alt]="c.alt"/> }
    </dialog>
  `,
})
export class LandingPage {
  protected readonly progress = inject(ProgressService);
  private readonly settings = inject(SettingsService);
  protected readonly install = inject(InstallService);
  protected readonly news = inject(WhatsNewService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly viewer = viewChild.required<ElementRef<HTMLDialogElement>>('viewer');

  protected readonly motion = computed(() => !this.settings.settings().reducedMotion);
  protected readonly chapters: Chapter[] = [
    { id: 'story', label: 'Story' }, { id: 'worlds', label: 'Worlds' }, { id: 'suits', label: 'Suits' }, { id: 'arsenal', label: 'Arsenal' },
    { id: 'enemies', label: 'Enemies' }, { id: 'bosses', label: 'Bosses' }, { id: 'modes', label: 'Modes' }, { id: 'soundtrack', label: 'Soundtrack' },
  ];
  /** the top bar's chapter links leave out the soundtrack: the bar has its own Soundtrack button, on every page */
  protected readonly barChapters = this.chapters.filter((c) => c.id !== 'soundtrack');
  protected readonly artist = SOUNDTRACK_ARTIST;
  /** where to buy or stream the album (shown once the links are filled in, in tracks.ts) */
  protected readonly stores = SOUNDTRACK_STORES.filter((s) => s.url);
  protected readonly hero = HERO_SCENE;
  protected readonly homeScene = HOME_SCENE;
  protected readonly suits = SUITS;
  protected readonly suitCut = ['iggy-rusty', 'iggy-patchwork', 'iggy-steel', 'iggy-night', 'iggy-gold'];
  protected readonly guns = GUNS;
  protected readonly modes = MODES;
  protected readonly forEveryone = FOR_EVERYONE;
  protected readonly enemyGalleries = ENEMY_GALLERIES;
  protected readonly galleryTint = ['#ffb347', '#ff7a5a', '#7fc8ff', '#9dff7a'];
  protected readonly iggyAlt = IGGY_ALT;
  protected readonly arsenalAlt = ARSENAL_ALT;
  protected readonly dailyName = dailyLevel().name;

  /** the secret level (and its boss) stay hidden until it opens */
  protected readonly worlds = computed(() => LEVELS.filter((l) => l.id !== 'foundry' || this.progress.unlocked('foundry')));
  protected readonly bosses = computed(() => BOSS_SHEETS.filter((b) => b.level !== 'foundry' || this.progress.unlocked('foundry')));
  /** the line-up: wide tanks and ships at the ends, the tallest in the middle */
  protected readonly lineup = computed(() => {
    const order = ['icebreaker', 'iron-marshal', 'dust-scorpion', 'enforcer-nine', 'deep-diver', 'grandfather-gloom', 'the-reclaimer', 'spore-mother', 'gale-warden', 'neon-warden', 'brass-kraken', 'dune-dredger', 'iron-albatross'];
    const all = this.bosses().filter((b) => b.level !== 'foundry');
    return order.map((f) => all.find((b) => b.file === f)).filter((b) => !!b);
  });
  protected readonly world = signal(0);
  protected readonly scrolled = signal('0');
  /** the timeline's chapters: where each starts down the page (0 to 1), and where its dot sits on the line (0 to 1: the same,
   *  nudged apart where chapters start close together so each dot's 24px target stays clear of the next) */
  protected readonly ticks = signal<{ id: string; label: string; at: number; y: number }[]>([]);
  protected readonly chapterIndex = signal(-1);
  protected readonly suit = signal(0);

  protected scene(id: string) { return WORLD_SCENES[id]; }
  protected accent(style: string) { return ACCENT[style] ?? '#ffb347'; }
  protected bossName(style: string) { return BOSSES[style as keyof typeof BOSSES]?.name ?? ''; }
  protected pad(n: number) { return String(n).padStart(2, '0'); }
  /** the line-up rises towards the middle */
  protected lineupHeight(i: number) {
    const n = this.lineup().length, t = 1 - Math.abs(i - (n - 1) / 2) / ((n - 1) / 2);
    return `${55 + t * 45}%`;
  }
  protected lineupZ(i: number) {
    return String(20 - Math.round(Math.abs(i - (this.lineup().length - 1) / 2)));
  }
  protected next() {
    return LEVELS.find((l) => this.progress.unlocked(l.id) && !this.progress.cleared(l.id)) ?? LEVELS[0];
  }
  protected started() {
    return LEVELS.some((l) => this.progress.cleared(l.id) || this.progress.best(l.id) > 0);
  }

  constructor() {
    // which world and which suit is in the middle of the screen
    afterNextRender(() => {
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const t = e.target as HTMLElement;
          if (t.dataset['world'] !== undefined) this.world.set(+t.dataset['world']);
          if (t.dataset['suit'] !== undefined) this.suit.set(+t.dataset['suit']);
        }
      }, { rootMargin: '-45% 0px -45% 0px' });
      this.host.querySelectorAll('[data-world], [data-suit]').forEach((el) => io.observe(el));
      this.destroy.onDestroy(() => io.disconnect());

      // the progress line: how far down the page, and where each chapter starts on it
      let frame = 0;
      const measure = () => {
        const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
        const ticks = this.chapters.map((c) => {
          const el = document.getElementById(c.id);
          const at = el ? Math.min(1, Math.max(0, (el.getBoundingClientRect().top + scrollY) / max)) : 0;
          return { id: c.id, label: c.label, at, y: at };
        });
        // (the line is half the window tall: push the dots at least DOT_GAP apart, down and then back up from the end)
        const gap = DOT_GAP / Math.max(1, innerHeight * 0.5);
        for (let i = 1; i < ticks.length; i++) ticks[i].y = Math.max(ticks[i].y, ticks[i - 1].y + gap);
        for (let i = ticks.length - 1; i >= 0; i--) ticks[i].y = Math.min(ticks[i].y, i === ticks.length - 1 ? 1 : ticks[i + 1].y - gap);
        this.ticks.set(ticks);
        update();
      };
      const update = () => {
        frame = 0;
        const max = Math.max(1, document.documentElement.scrollHeight - innerHeight), p = Math.min(1, scrollY / max);
        this.scrolled.set(p.toFixed(4));
        this.chapterIndex.set(this.ticks().reduce((n, t, i) => (p + 0.002 >= t.at ? i : n), -1));
      };
      const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
      const ro = new ResizeObserver(() => measure());
      ro.observe(document.body);
      addEventListener('scroll', onScroll, { passive: true });
      measure();
      this.destroy.onDestroy(() => { ro.disconnect(); removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); });
    });
  }
  private readonly destroy = inject(DestroyRef);

  protected skip(e: Event) {
    const h = document.getElementById('story');
    if (!h) return;
    e.preventDefault();
    h.scrollIntoView();
    const p = h.querySelector<HTMLElement>('h2');
    if (p) { p.tabIndex = -1; p.focus({ preventScroll: true }); }
  }

  /** a timeline dot: go to its chapter, and move focus to its heading so keyboard and screen reader users land there too */
  protected jump(e: Event, id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    // focus first (moving focus would cut a smooth scroll short), then scroll
    const h = el.querySelector<HTMLElement>('h2');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    el.scrollIntoView({ behavior: this.motion() ? 'smooth' : 'auto', block: 'start' });
    history.replaceState(null, '', '#' + id);
  }

  protected readonly current = signal<ViewRequest | null>(null);
  protected openView(e: Event, v: ViewRequest) {
    e.preventDefault();
    this.show(v);
  }
  /** open a concept sheet full size (without dialog support, the link opens the picture itself) */
  protected show(v: ViewRequest) {
    this.current.set(v);
    const d = this.viewer().nativeElement;
    if (typeof d.showModal !== 'function') { window.open(v.src, '_blank', 'noopener'); return; }
    document.documentElement.style.overflow = 'hidden';
    d.showModal();
  }
  protected close() { this.viewer().nativeElement.close(); }
  protected backdropClick(e: MouseEvent) { if (e.target === this.viewer().nativeElement) this.close(); }
  protected closed() {
    document.documentElement.style.overflow = '';
    this.current.set(null);
  }
}
