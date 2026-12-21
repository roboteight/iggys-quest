import { Component, computed, effect, input, isDevMode, ElementRef, HostListener, NgZone, OnDestroy, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type Phaser from 'phaser';
import { Action, SettingsService, keyLabel } from '../settings.service';
import { dailyBoard, dailySeed, hash } from '../daily';
import { fmtTime } from '../format';
import { Achievement } from '../achievements';
import { OptionsPanel } from './options';
import { AnalyticsService } from '../analytics.service';
import { ProgressService, SECRET_LEVEL } from '../progress.service';
import { UpdateService } from '../update.service';
import type { GameOverState, HudState, TouchInput } from '../game/play.scene';
import { LEVELS, levelById } from '../game/levels';
import { newPortalRun, portalPool, portalSeed, portalStart } from '../portal-run';

type Overlay = 'none' | 'intro' | 'paused' | 'gameover' | 'complete';

@Component({
  selector: 'app-play',
  imports: [RouterLink, OptionsPanel],
  styles: `
    :host { display: block; padding: 1rem; }
    main { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 1rem; width: 100%; margin: 0 auto;
           --stage-w: min(100%, max(480px, calc((100dvh - 8.5rem) * 16 / 9))); }
    .screen { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; justify-items: center; width: 100%; }
    .screen > * { width: var(--stage-w); box-sizing: border-box; }
    .screen:fullscreen { background: var(--bg); padding: .75rem; align-content: center; justify-items: center; overflow: auto;
                         --stage-w: min(100%, calc((100dvh - 5rem) * 16 / 9)); }
    /* The HUD: the game's status laid over the top of the stage, on small dark glass plates, scaled to the stage's width */
    .stage { container-type: inline-size; }
    .hud { position: absolute; z-index: 2; inset: 0 0 auto; margin: 0; padding: .7em .8em 0; list-style: none; display: flex; align-items: stretch; gap: .45em;
           pointer-events: none; color: #fff; font: 600 clamp(9px, 1.35cqi, 16px)/1.15 'Barlow', system-ui, sans-serif; }
    .hud > li { position: relative; display: flex; flex-direction: column; justify-content: center; min-width: 0; padding: .35em .75em .42em; border-radius: .6em;
                background: linear-gradient(rgb(16 20 40 / .86), rgb(6 8 18 / .84)); border: 1px solid rgb(255 255 255 / .16);
                box-shadow: 0 .25em .8em rgb(0 0 0 / .35), inset 0 1px rgb(255 255 255 / .08); backdrop-filter: blur(4px); }
    .hud .label { font-size: .68em; letter-spacing: .16em; text-transform: uppercase; color: #cfd2e6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .hud b { font: 800 1.6em/1 'Big Shoulders Display Variable', 'Arial Narrow', Impact, sans-serif; letter-spacing: .02em; font-variant-numeric: tabular-nums;
             text-shadow: 0 1px 0 #000; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .hud b small { font-size: .62em; color: #cfd2e6; }
    /* the small print is for screen readers: on screen the plates stay small */
    .hud .sub { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .hud .lvl { flex: 0 1 auto; max-width: 22em; }
    .hud .lvl b, .hud .suit b { font-size: 1.15em; text-transform: uppercase; letter-spacing: .04em; }
    .hud .boss { flex: 1 1 14em; max-width: 26em; margin-inline: auto; }
    .hud .boss .bar { display: block; height: .75em; margin-top: .3em; border-radius: 99px; background: rgb(255 255 255 / .14); border: 1px solid #000; overflow: hidden; }
    .hud .boss .bar i { display: block; height: 100%; background: linear-gradient(90deg, #ff3d3d, #ffb347); transition: width .2s; }
    .hud .boss .note { margin-top: .3em; font-size: .8em; line-height: 1.25; color: var(--accent); }
    .hud .bb { margin-left: auto; }
    .hud .icon { flex-direction: row; align-items: center; gap: .4em; }
    .hud .icon svg { width: 1.45em; height: 1.45em; flex: none; filter: drop-shadow(0 1px 0 #000); }
    .hud .pups { flex-direction: row; flex-wrap: wrap; align-items: center; align-content: center; gap: .3em; padding: .35em .45em; max-width: 19em; }
    .hud .pill { padding: .15em .55em; border-radius: 99px; border: 1px solid var(--accent); background: rgb(255 210 63 / .14); font-size: .82em; white-space: nowrap; }
    .hud .pill em { font-style: normal; font-weight: 800; color: var(--accent); }
    /* a small stage: the level and suit names tuck away (still read out) */
    @container (max-width: 600px) {
      .hud { font-size: 10px; padding: .5em .5em 0; gap: .3em; }
      .hud .lvl, .hud .suit { position: absolute; width: 1px; height: 1px; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%); }
    }
    @media (prefers-reduced-motion: reduce) { .hud .boss .bar i { transition: none; } }
    :root[data-contrast='high'] .hud > li { background: #000; border-color: #fff; backdrop-filter: none; }
    :root[data-contrast='high'] .hud .label, :root[data-contrast='high'] .hud b small { color: #fff; }
    @media (forced-colors: active) {
      .hud > li { background: Canvas; border-color: CanvasText; backdrop-filter: none; }
      .hud .label, .hud b small { color: CanvasText; }
      .hud .boss .bar { border-color: CanvasText; } .hud .boss .bar i { forced-color-adjust: none; background: Highlight; }
      .hud .pill { border-color: CanvasText; } .hud .pill em, .hud .boss .note { color: CanvasText; }
    }
    /* Fill the window: as wide as fits while keeping 16:9 and leaving room for the HUD and buttons */
    .stage { position: relative; aspect-ratio: 16 / 9; background: #000; border-radius: 14px; border: 2px solid var(--border);
             box-shadow: 0 12px 40px rgb(0 0 0 / .55), 0 0 0 1px rgb(255 255 255 / .04); overflow: clip; }
    #game, #game canvas { width: 100%; height: 100%; display: block; }
    #game:focus-visible { outline: none; }
    .stage:has(#game:focus-visible) { border-color: var(--accent); }
    .overlay { position: absolute; inset: 0; display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; align-content: center; background: rgb(0 0 0 / .78); }
    .overlay .panel { background: var(--panel); border: 2px solid var(--border); border-radius: 12px; padding: 1.5rem; width: min(26rem, 92%); max-width: 100%; max-height: 100%; overflow-y: auto; box-sizing: border-box; }
    .overlay .panel.wide { width: min(40rem, 96%); }
    .overlay .panel .stack { max-width: none; }
    .overlay .panel:not(.wide) .stack { max-width: 24rem; margin-inline: auto; }
    .overlay h2 { margin: 0 0 .5rem; }
    .overlay .plug { margin: .9rem 0 0; padding-top: .8rem; border-top: 1px solid var(--border); font-size: .92rem; color: var(--fg); }
    .stats { margin: 0 0 1rem; display: grid; grid-template-columns: auto 1fr; gap: .15rem 1rem; }
    .update-note { margin: 0 0 1rem; padding: .6rem .8rem; border: 2px solid var(--accent); border-radius: 8px; }
    .update-note:empty { display: none; }
    .stats dt { opacity: .85; } .stats dd { margin: 0; font-weight: 700; }
    /* On-screen touch controls: a d-pad bottom-left, Fire and Jump bottom-right. Overlaid on the stage in landscape,
       below it in portrait. */
    .overlay { z-index: 5; }
    .toast { position: fixed; left: 50%; bottom: 1rem; transform: translateX(-50%); margin: 0; max-width: min(36rem, 92vw); padding: .6rem 1rem; z-index: 20; font-weight: 700; text-align: center;
             color: var(--fg); background: var(--panel); border: 2px solid var(--accent); border-radius: 12px; box-shadow: 0 6px 24px rgb(0 0 0 / .5); }
    @media (forced-colors: active) { .toast { border-color: CanvasText; } }
    .controls { position: absolute; z-index: 1; left: 0; right: 0; display: flex; justify-content: space-between; align-items: flex-end;
                gap: 1rem; padding: 0 .75rem; pointer-events: none; -webkit-touch-callout: none; user-select: none; touch-action: none; }
    .controls button { pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
                       margin: 0; padding: 0; font: inherit; font-weight: 700; color: var(--fg, #fff); cursor: pointer;
                       background: rgb(12 14 26 / .72); border: 3px solid var(--accent, #ffd24a); }
    .controls button.on { background: var(--accent, #ffd24a); color: #111; }
    .controls button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
    .pad { pointer-events: auto; touch-action: none; display: grid; grid-template: repeat(3, var(--cell)) / repeat(3, var(--cell)); --cell: 60px; }
    .pad button { border-radius: 12px; font-size: 1.6rem; line-height: 1; }
    .pad .up { grid-area: 1 / 2; } .pad .left { grid-area: 2 / 1; } .pad .right { grid-area: 2 / 3; } .pad .down { grid-area: 3 / 2; }
    .actions { display: flex; align-items: flex-end; gap: .9rem; }
    .actions button { width: 76px; height: 76px; border-radius: 50%; font-size: 1.05rem; }
    .actions .jump { margin-bottom: 1.4rem; }
    @media (orientation: landscape) { .controls { bottom: .6rem; } }
    @media (orientation: portrait) {
      .stage.touch-ui { margin-bottom: 14rem; overflow: visible; }
      .controls { top: 100%; margin-top: .75rem; }
      .pad { --cell: min(68px, 16vw); }
      .actions { gap: min(.9rem, 2vw); }
      .actions button { width: min(84px, 20vw); height: min(84px, 20vw); }
    }
    @media (pointer: coarse) and (orientation: landscape) {
      main { --stage-w: min(100%, calc((100dvh - 7.5rem) * 16 / 9)); }
    }

    /* Touch devices: the game (with its HUD over it) fills the whole screen. Portrait stacks the game, controls (taking the
       free height) and buttons; landscape gives the game everything under a row of buttons and floats the controls over its
       lower corners. */
    :host:has(.screen.touch) { padding: 0; }
    .screen.touch { height: 100dvh; width: 100%; box-sizing: border-box; gap: .4rem; overflow: hidden; align-content: stretch;
                    padding: max(.4rem, env(safe-area-inset-top)) max(.5rem, env(safe-area-inset-right)) max(.4rem, env(safe-area-inset-bottom)) max(.5rem, env(safe-area-inset-left)); }
    .screen.touch > * { width: 100%; min-width: 0; }
    .screen.touch .stage { grid-area: stage; }
    .screen.touch .controls { grid-area: controls; position: relative; inset: auto; margin: 0; padding: 0 .25rem .25rem; }
    .screen.touch .bar { grid-area: bar; flex-wrap: nowrap; gap: .4rem; }
    .screen.touch .bar .btn { min-width: 0; min-height: 2.5rem; padding: .25rem .5rem; font-size: .9rem; flex: 0 1 auto; white-space: nowrap; }
    .screen.touch .bar .spacer { flex: 1; }
    @media (orientation: portrait) {
      .screen.touch { grid-template: "stage" auto "controls" minmax(0, 1fr) "bar" auto / minmax(0, 1fr); }
      .screen.touch .stage { margin: 0; overflow: clip; }
      .screen.touch .controls { align-self: end; }
      .screen.touch .pad { --cell: min(60px, 15vw); }
      .screen.touch .actions { gap: min(.9rem, 2vw); }
      .screen.touch .actions button { width: min(72px, 18vw); height: min(72px, 18vw); }
      .screen.touch .controls { gap: .5rem; }
    }
    @media (orientation: landscape) {
      .screen.touch { grid-template: "bar" auto "stage" minmax(0, 1fr) / minmax(0, 1fr); }
      .screen.touch .bar { justify-content: flex-end; }
      .screen.touch .stage { aspect-ratio: auto; height: 100%; min-height: 0; }
      .screen.touch .controls { grid-area: stage; align-self: end; z-index: 2; padding: 0 .75rem .5rem; }
      .screen.touch .pad { --cell: 52px; }
      .screen.touch .actions button { width: 64px; height: 64px; }
      .screen.touch .actions .jump { margin-bottom: 1rem; }
    }
    @media (orientation: landscape) and (max-height: 420px) {
      .screen.touch .pad { --cell: 46px; }
      .screen.touch .actions button { width: 58px; height: 58px; font-size: .95rem; }
      .screen.touch .actions .jump { margin-bottom: .8rem; }
    }
    @media (prefers-reduced-motion: no-preference) { .controls button { transition: background-color .08s; } }
    @media (forced-colors: active) { .controls button { border-color: ButtonText; } .controls button.on { forced-color-adjust: none; background: Highlight; color: HighlightText; } }
    .bar { display: flex; gap: .75rem; flex-wrap: wrap; align-items: center; }
    .bar .btn { width: auto; min-width: 7.5rem; }
    .bar .spacer { flex: 1; }
    .help { width: var(--stage-w); background: var(--panel); border: 2px solid var(--border); border-radius: 12px; padding: 1.25rem 1.5rem 1.5rem; }
    .help h2 { margin: 0 0 .25rem; font-size: 1.25rem; }
    .help .intro { margin: 0 0 1rem; max-width: 70ch; opacity: .92; }
    .help .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr)); gap: 1.25rem 2rem; }
    .help h3 { margin: 0 0 .4rem; font-size: .8rem; letter-spacing: .08em; text-transform: uppercase; color: var(--accent); }
    .help ul { margin: 0; padding: 0; list-style: none; display: grid; gap: .4rem; }
    .help li { padding-left: 0; font-size: .95rem; }
    .help li strong { font-weight: 700; }
    .help p { margin: 0; font-size: .95rem; }
  `,
  template: `
    <main>
      <h1 class="visually-hidden">Iggy’s Quest – game</h1>

      <div #screen class="screen" [class.touch]="touchUi()">

      <div class="stage" [class.touch-ui]="touchUi()">
        <!-- the status, laid over the top of the game like a game's own HUD (HTML, so screen readers can read it) -->
        <ul class="hud" aria-label="Game status">
          <li class="lvl"><span class="visually-hidden">Level</span><b>{{ hud().level }}</b></li>
          <li class="score"><span class="label">Score</span><b>{{ hud().score }}@if (hud().mode === 'story') {<small aria-hidden="true"> / {{ hud().goal }}</small>}</b><span class="sub">@switch (hud().mode) { @case ('endless') { Endless: no boss, the pace creeps up } @case ('time') { Time attack: race to the boss } @case ('portal') { Portal Run: find 5 green breadboards, then beat the Collector } @default { of {{ hud().goal }} to reach the boss } }</span></li>
          @if (hud().mode === 'time') { <li class="time"><span class="label">Time</span><b>{{ fmt(hud().time * 1000) }}</b><span class="sub">{{ hasGhost() ? 'Ghost of your best run' : 'No ghost yet' }}</span></li> }
          @if (hud().boss; as boss) {
            <li class="boss"><span class="label">{{ boss.name }}</span>
              <span class="bar" aria-hidden="true"><i [style.width.%]="100 * boss.hp / boss.max"></i></span>
              <meter class="visually-hidden" [min]="0" [max]="boss.max" [value]="boss.hp" [attr.aria-label]="boss.name + ' health'"></meter>
              <span class="sub">{{ boss.hp }} of {{ boss.max }} health</span>
              @if (boss.note) { <strong class="note">{{ boss.note }}</strong> }
            </li>
          }
          <li class="bb icon"><svg viewBox="0 0 20 14" aria-hidden="true"><rect x=".75" y=".75" width="18.5" height="12.5" rx="1.5" fill="#f3efe3" stroke="#000" stroke-width="1.5"/><rect x="3" y="3" width="14" height="1.2" fill="#e34b4b"/><rect x="3" y="5" width="14" height="1.2" fill="#3b6fe0"/><circle cx="14" cy="9.5" r="1.4" fill="#ff5d5d"/><path d="M5 10V7.5h5" stroke="#2fbf71" stroke-width="1.2" fill="none"/></svg>
            <span class="visually-hidden">Breadboards</span><b>{{ hud().breadboards }}</b><span class="sub">{{ hud().nextLifeIn }} to a free life · {{ hud().perfect ? 'All breadboards collected' : 'A breadboard was missed' }} · {{ hud().flawless ? 'Perfect run on' : 'Perfect run off' }}</span></li>
          <li class="secrets icon"><svg viewBox="0 0 20 14" aria-hidden="true"><rect x=".75" y=".75" width="18.5" height="12.5" rx="1.5" fill="#b88cff" stroke="#000" stroke-width="1.5"/><rect x="3" y="3" width="14" height="1.2" fill="#eadcff"/><path d="M15 5.5 15.9 8 18 9l-2.1 1-.9 2.5-.9-2.5L12 9l2.1-1Z" fill="#fff"/></svg>
            <span class="visually-hidden">Secret breadboards</span><b>{{ hud().secrets }}<small aria-hidden="true">/{{ hud().secretsFor }}</small></b><span class="sub">{{ hud().secrets }} of {{ hud().secretsFor }} towards a suit upgrade. They're the violet ones, in secret places.</span></li>
          @if (hud().greens !== null) {
            <li class="greens icon"><svg viewBox="0 0 20 14" aria-hidden="true"><rect x=".75" y=".75" width="18.5" height="12.5" rx="1.5" fill="#3cff5a" stroke="#000" stroke-width="1.5"/><rect x="3" y="3" width="14" height="1.2" fill="#d8ffd8"/><rect x="3" y="5.5" width="14" height="1.2" fill="#12a032"/><circle cx="15" cy="10" r="1.3" fill="#fff"/></svg>
              <span class="visually-hidden">Green breadboards</span><b>{{ hud().greens }}<small aria-hidden="true">/5</small></b><span class="sub">{{ hud().greens }} of 5: five open the way to the Collector</span></li>
          }
          <li class="lives icon"><svg viewBox="0 0 20 18" aria-hidden="true"><path d="M10 17 2.4 9.6A4.6 4.6 0 0 1 10 3.3a4.6 4.6 0 0 1 7.6 6.3Z" fill="#ff4d6a" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/><path d="M5 6.5a2 2 0 0 1 2-1.6" stroke="#ffd0d8" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>
            <span class="visually-hidden">Lives</span><b>{{ hud().lives }}</b></li>
          <li class="suit"><span class="label">Suit</span><b>{{ hud().suit }}</b>
            @if (hud().nextSuit) { <span class="sub">{{ hud().nextSuitNeed }} more secret {{ hud().nextSuitNeed === 1 ? 'breadboard' : 'breadboards' }} to {{ hud().nextSuit }}</span> } @else if (hud().goldPlate !== null) { <span class="sub">{{ hud().goldPlate ? 'Gold plating whole: it takes one hit' : 'Gold plating dented: the next hit drops the suit' }}</span> }
          </li>
          @if (hud().powerUps.length) {
            <li class="pups"><span class="visually-hidden">Power-ups</span>
              @for (p of hud().powerUps; track p.id) { <span class="pill">{{ p.label }} <em>{{ p.detail }}</em></span> }
            </li>
          }
        </ul>
        <div #game id="game" tabindex="0" role="application" aria-label="Iggy’s Quest game canvas. Visual game; see the How to play section below the game." aria-describedby="help-intro"></div>
        @if (overlay() !== 'none') {
          <div class="overlay">
            <div class="panel" [class.wide]="pauseView() === 'options'" role="dialog" aria-modal="true" aria-labelledby="ov-title" (keydown.tab)="trap($event, false)" (keydown.shift.tab)="trap($event, true)">
              <h2 id="ov-title" tabindex="-1">{{ title() }}</h2>
              @if (overlay() === 'intro') { <p>{{ story().intro }}</p> }
              @if (overlay() === 'complete' && gameMode() === 'story' && !isDaily()) {
                <p>{{ story().outro }}</p>
                @if (!nextLevel()) { <p><strong>The end.</strong> Every boss mech is scrap, Iggy is in his best suit and the road home is open. Thank you for playing. You can still chase collecting all breadboards, secrets, the daily challenge and the time attack boards.</p>
                  @if (!progress.unlocked('foundry')) { <p>Something is still buried under the plant. Find the golden breadboard on every level to open it: {{ progress.goldenFound() }} of {{ progress.goldenNeeded() }} found so far.</p> }
                }
              }
              @if (overlay() === 'complete' && gameMode() === 'portal') {
                <p>The Final Collector is scrap, and everything he gathered is scattered back across the worlds. Iggy beat him in all five of his suits. Thank you for playing the Portal Run. A new run opens different worlds.</p>
              }
              @if ((overlay() === 'gameover' || overlay() === 'complete') && over(); as o) {
                <dl class="stats">
                  @if (o.mode === 'time' && overlay() === 'complete') { <dt>Time</dt><dd>{{ fmt(o.time) }}</dd> }
                  <dt>Score</dt><dd>{{ o.score }}</dd>
                  <dt>Breadboards</dt><dd>{{ o.breadboards }}@if (o.perfect) { – All breadboards collected! ★ }</dd>
                  @if (o.flawless) { <dt>Perfect run</dt><dd>Everything collected, never hit ✦</dd> }
                  <dt>Distance</dt><dd>{{ o.distance }} m</dd>
                  @if (o.mode === 'portal') { <dt>Portals</dt><dd>{{ o.portals ?? 0 }}</dd><dt>Collector fights won</dt><dd>{{ o.collectors ?? 0 }}</dd> }
                  <dt>Final suit</dt><dd>{{ o.suit }}</dd>
                  <dt>{{ gameMode() === 'time' ? 'Best time' : isDaily() ? 'Best today' : 'Best' }}</dt><dd>{{ gameMode() === 'time' ? fmt(progress.best(board(o.level))) : progress.best(board(o.level)) }}@if (rank() === 1) { – new best! }</dd>
                  @if (rank(); as r) { <dt>High scores</dt><dd>Place {{ r }} of 5</dd> }
                </dl>
              }
              @if (overlay() === 'gameover' || overlay() === 'complete') {
                <p class="plug"><span aria-hidden="true">♫ </span>Like the music? <a routerLink="/soundtrack">Hear the whole soundtrack</a>. Buying or streaming it supports the game.</p>
              }
              <p class="update-note" role="status">@if (updates.ready()) {A new version of Iggy’s Quest is ready.@if (overlay() === 'paused') { Reloading restarts this level.}}</p>
              <div class="stack">
                @if (overlay() === 'intro') {
                  <button class="btn primary" type="button" (click)="beginLevel()">Start level</button>
                } @else if (overlay() === 'paused' && pauseView() === 'options') {
                  <app-options [showDisplay]="false" />
                  <button class="btn primary" type="button" (click)="pauseView.set('main'); refocus()">Back to the pause menu</button>
                } @else if (overlay() === 'paused') {
                  <button class="btn primary" type="button" (click)="resume()">Resume</button>
                  <button class="btn" type="button" (click)="pauseView.set('options'); refocus()">Options and controls</button>
                } @else {
                  @if (overlay() === 'complete' && nextLevel(); as next) {
                    <a class="btn primary" [routerLink]="['/play', next.id]" [queryParams]="gameMode() === 'time' ? { mode: 'time' } : null">Next level: {{ next.name }}</a>
                  }
                  <button class="btn" [class.primary]="overlay() === 'gameover' || !nextLevel()" type="button" (click)="restart()">{{ overlay() === 'complete' ? (gameMode() === 'portal' ? 'New Portal Run' : 'Replay this level') : 'Play again' }}</button>
                }
                @if (updates.ready()) { <button class="btn" type="button" (click)="updates.reload()">Reload to update</button> }
                <a class="btn" routerLink="/">Quit to menu</a>
              </div>
            </div>
          </div>
        }
      </div>
      @if (touchUi()) {
        <div class="controls" [attr.inert]="overlay() !== 'none' ? '' : null" (contextmenu)="$event.preventDefault()" (pointerdown)="enterFullscreenOnce()">
          <div class="pad" role="group" aria-label="Directional pad"
               (pointerdown)="padMove($event, true)" (pointermove)="padMove($event, false)" (pointerup)="padEnd($event)" (pointercancel)="padEnd($event)">
            <button class="up" type="button" [class.on]="pad().up" aria-label="Jump up" (click)="tap($event, 'up')">▲</button>
            <button class="left" type="button" [class.on]="pad().left" aria-label="Move left" (click)="tap($event, 'left')">◀</button>
            <button class="right" type="button" [class.on]="pad().right" aria-label="Move right" (click)="tap($event, 'right')">▶</button>
            <button class="down" type="button" [class.on]="pad().down" aria-label="Duck" (click)="tap($event, 'down')">▼</button>
          </div>
          <div class="actions">
            <button class="fire" type="button" [class.on]="btn().fire" (pointerdown)="holdBtn('fire', true)" (pointerup)="holdBtn('fire', false)" (pointercancel)="holdBtn('fire', false)" (pointerleave)="holdBtn('fire', false)" (click)="tapBtn($event, 'fire')">Fire</button>
            <button class="jump" type="button" [class.on]="btn().jump" (pointerdown)="holdBtn('jump', true)" (pointerup)="holdBtn('jump', false)" (pointercancel)="holdBtn('jump', false)" (pointerleave)="holdBtn('jump', false)" (click)="tapBtn($event, 'jump')">Jump</button>
          </div>
        </div>
      }

      <div class="bar">
        <button class="btn" type="button" (click)="pause()" [disabled]="overlay() !== 'none'">Pause (Esc)</button>
        <button class="btn" type="button" [attr.aria-pressed]="musicOn()" (click)="toggleMusic()">Music</button>
        @if (canFullscreen) {
          <button class="btn" type="button" [attr.aria-pressed]="fullscreen()" (click)="toggleFullscreen()">Fullscreen</button>
        }
        <span class="spacer"></span>
        <a class="btn" routerLink="/">Quit to menu</a>
      </div>
      </div>

      <section id="help" class="help" aria-labelledby="help-title">
        <h2 id="help-title">How to play</h2>
        <p id="help-intro" class="intro">Iggy is an old, clumsy robot running across the rooftops. Reach a score of 5000 to finish the level. Don’t fall between buildings. There’s a <a routerLink="/how-to-play">full guide with a practice yard</a> too.</p>
        <div class="cols">
          <div>
            <h3>Controls</h3>
            <ul>
              <li><strong>Move left:</strong> @for (c of keys('left'); track c) { <kbd>{{ label(c) }}</kbd> } <strong>right:</strong> @for (c of keys('right'); track c) { <kbd>{{ label(c) }}</kbd> }</li>
              <li><strong>Jump:</strong> @for (c of keys('jump'); track c) { <kbd>{{ label(c) }}</kbd> }. Hold for a higher jump; press again in mid-air for a double jump.</li>
              <li><strong>Wall kick:</strong> if you fall into a gap, press jump while touching the side of a building.</li>
              <li><strong>Hang and climb:</strong> jump at a tall cliff and Iggy catches the edge with his hands. Press jump, or keep holding toward the wall, to climb up. Press duck or hold away from the wall to let go, or jump while holding away from the wall to kick off it. Hold duck as you pass an edge if you don’t want to grab it.</li>
              <li><strong>Duck:</strong> hold @for (c of keys('duck'); track c) { <kbd>{{ label(c) }}</kbd> }. Iggy crouches and can shuffle along slowly (left and right still work, at a crawl), and his shots fly low, so he can hit small targets on the ground, like crawlers, that standing shots pass over.</li>
              <li><strong>Shoot:</strong> @for (c of keys('fire'); track c) { <kbd>{{ label(c) }}</kbd> } (hold to keep firing), once you have a gun.</li>
              <li><strong>Pause:</strong> <kbd>Esc</kbd> or the Pause button. You can change the keys, and make the game easier, under Options in the pause menu or on the Settings page. The Fullscreen button fills your screen; press <kbd>Esc</kbd> to leave it.</li>
              <li><strong>Gamepad:</strong> left stick or d-pad moves and ducks, <kbd>A</kbd> jumps, <kbd>X</kbd> or <kbd>B</kbd> or a trigger shoots, <kbd>Start</kbd> pauses.</li>
              <li><strong>Touch screen:</strong> use the on-screen d-pad (up jumps, down ducks) and the Fire and Jump buttons.</li>
            </ul>
          </div>
          <div>
            <h3>Collect</h3>
            <ul>
              <li><strong>Breadboards</strong>: every 100 earns a free life. Every 10 <strong>secret breadboards</strong> (the violet ones) upgrade Iggy's suit, and the higher suits learn tricks: <strong>Steel Sentinel</strong> dashes (Shoot when you have no gun), <strong>Night Guardian</strong> ground-pounds (Duck in mid-air) and <strong>Gold Circuit</strong> flies (after your double jump, keep holding Jump to rise on jets for about three seconds, then glide; landing refuels). A hit or a fall drops Iggy back one suit instead of costing a life, and secret breadboards win it back. The Gold Circuit's plating takes one hit before it drops. In story mode Iggy keeps the suit he finishes a level in when he starts the next one.</li>
              <li><strong>Golden breadboard:</strong> each level hides one high above a gap until you find it. It is worth 500 points and needs a double jump.</li>
              <li><strong>Golden rings:</strong> jump through them for points and oil: each ring adds a second of oil, and from the third ring of a quick chain, two. Rings passed in quick succession build a chain worth more each time, up to 100 points a ring.</li>
              <li><strong>Secret breadboards:</strong> the violet ones, found on hidden staircases, in tunnels and on high roads. Every {{ hud().secretsFor }} you collect upgrades Iggy's suit a level (in the best suit, they mend its plating instead).</li>
              <li><strong>Glowing power-ups:</strong> spring legs, magnet, shield, overclock, the golden star, guns and the oil can. Oil keeps Iggy's joints smooth for 15 seconds a can, and cans add up with no limit: a little faster, no stumbling and no rattling, and he can sprint by keeping a direction held.</li>
              <li><strong>Golden star:</strong> Iggy is invincible for 8 seconds. Pylons, walls and enemies are smashed when you touch them, but falling into a gap still costs a life.</li>
              <li><strong>Guns</strong> have a limited number of shots, with no time limit, so you can save them. Grab another gun while you still have shots to upgrade it: blaster, twin blaster, spread gun, then rocket launcher.</li>
            </ul>
          </div>
          <div>
            <h3>Watch out for</h3>
            <ul>
              <li><strong>Sparking pylons</strong> zap you from the side. Land on top of one to smash it and bounce, or shoot it.</li>
              <li><strong>Brick walls</strong> don’t hurt, but crashing through slows you down for a couple of seconds. Land on top to shatter one with no penalty, or shoot it to keep your speed.</li>
              <li><strong>Roof hazards</strong> run on timers and beep before they strike: falling debris (city, hollow and wasteland levels), scalding steam vents (drowned city) and laser beams you must jump over (neon void and spore garden). Move out of the way or time your jump.</li>
              <li><strong>Skeletons and crawlers</strong> patrol the rooftops. Touching one from the side knocks Iggy’s suit down a level (or costs a life if he is already in the Rusty Original). Land on top of them to stomp them, or shoot them.</li>
              <li><strong>Flying enemies</strong> (death-rays in the drowned city and gearbats in the neon void and spore garden) hover above the roofs. When one flashes red it is about to dive at you. Land on top of it to stomp it and bounce, or shoot it.</li>
              <li><strong>Gaps</strong> between buildings knock Iggy's suit down a level and send him back to the last checkpoint. In the Rusty Original, a fall or a hit costs a life. Losing a life sends him back to the last checkpoint in the Rusty Original suit.</li>
            </ul>
          </div>
        </div>
      </section>
      <p aria-live="polite" class="visually-hidden">{{ announcement() }}</p>
      @if (toast()) { <p class="toast" aria-hidden="true">★ Achievement: {{ toast() }}</p> }
    </main>
  `,
})
export class PlayPage implements OnDestroy {
  private readonly settings = inject(SettingsService);
  private readonly zone = inject(NgZone);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('game');
  private readonly screen = viewChild.required<ElementRef<HTMLElement>>('screen');
  protected readonly canFullscreen = typeof document !== 'undefined' && document.fullscreenEnabled;
  protected readonly fullscreen = signal(false);
  protected readonly musicOn = computed(() => this.settings.settings().musicOn);

  /** From the route: /play/:level */
  readonly level = input<string>();
  /** present (?daily=1) for the daily challenge: a level layout shared by everyone for the day, with its own scoreboard */
  readonly daily = input<string>();
  /** ?mode=endless (no boss, the pace creeps up) or ?mode=time (fixed level, race to the boss, ghost of your best run) */
  readonly mode = input<string>();
  /** ?mode=portal&run=<seed>: the Portal Run, whose worlds, layouts and portals all come from this seed */
  readonly run = input<string>();
  protected readonly gameMode = computed<'story' | 'endless' | 'time' | 'portal'>(() => (this.mode() === 'endless' ? 'endless' : this.mode() === 'time' ? 'time' : this.mode() === 'portal' ? 'portal' : 'story'));
  private readonly router = inject(Router);
  private runSeed() {
    return Math.max(1, Math.floor(Number(this.run()) || 1));
  }
  protected readonly fmt = fmtTime;
  /** a short pop-up for a new achievement (it is also read out through the live region) */
  protected readonly toast = signal('');
  private toastTimer = 0;
  /** GA4 user properties for this player's progress, so reports can count everyone who has beaten every level or opened the secret one */
  private trackPlayer() {
    this.analytics.setUser({
      levels_beaten: LEVELS.filter((l) => this.progress.cleared(l.id)).length,
      all_levels_complete: this.progress.mainLevelsDone() ? 'yes' : 'no',
      secret_level_unlocked: this.progress.unlocked(SECRET_LEVEL) ? 'yes' : 'no',
    });
  }
  /** GA4's level_end event, with how the run went */
  private trackEnd(s: GameOverState, success: boolean) {
    this.analytics.event('level_end', {
      level_name: s.level, mode: s.mode, daily: this.isDaily(), success, score: s.score, time_sec: Math.round(s.time / 1000), distance: s.distance,
      breadboards: s.breadboards, suit: s.suit, perfect: s.perfect, flawless: s.flawless,
      ...(s.portals !== undefined ? { portals: s.portals, collectors: s.collectors ?? 0 } : {}),
    });
  }
  private award(list: Achievement[]) {
    if (list.length === 0) return;
    for (const a of list) this.analytics.event('unlock_achievement', { achievement_id: a.id });
    const text = 'Achievement unlocked: ' + list.map((a) => `${a.name}, ${a.how}`).join(' ');
    this.announcement.set(text);
    this.toast.set(list.map((a) => a.name).join(', '));
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.set(''), 5000);
  }
  protected story() {
    return levelById(this.level());
  }
  protected title(): string {
    const o = this.overlay();
    if (o === 'intro') return `Level ${this.story().number}: ${this.story().name}`;
    if (o === 'paused') return this.pauseView() === 'options' ? 'Options' : 'Paused';
    if (o === 'complete' && this.gameMode() === 'portal') return 'Portal Run complete!';
    if (o === 'complete') return !this.nextLevel() && this.gameMode() === 'story' && !this.isDaily() ? 'You beat the game!' : 'Level complete!';
    return 'Iggy has fallen apart';
  }
  /** story card before a normal level (not before endless, time attack or the daily challenge) */
  private maybeIntro() {
    if (this.settings.settings().storyCards && this.gameMode() === 'story' && !this.isDaily()) this.show('intro');
  }
  protected beginLevel() {
    this.overlay.set('none');
    this.game?.scene.resume('play');
    this.announcement.set('');
    this.host().nativeElement.focus();
  }
  protected hasGhost() {
    return !!this.loadGhost();
  }
  protected readonly isDaily = computed(() => this.daily() !== undefined);
  private seed(): number | null {
    const id = levelById(this.level()).id;
    return this.gameMode() === 'time' ? hash('time:' + id) : this.gameMode() === 'portal' ? this.runSeed() : this.isDaily() ? dailySeed(id) : null;
  }
  protected board(level: string) {
    return this.gameMode() === 'time' ? `time:${level}` : this.gameMode() === 'endless' ? `endless:${level}` : this.gameMode() === 'portal' ? 'portal' : this.isDaily() ? dailyBoard() : level;
  }
  private ghostKey(level: string) {
    return `iggys-quest.ghost.${level}`;
  }
  private loadGhost(): number[] | null {
    if (this.gameMode() !== 'time') return null;
    try {
      const g = JSON.parse(localStorage.getItem(this.ghostKey(levelById(this.level()).id)) ?? 'null');
      return Array.isArray(g) ? g : null;
    } catch {
      return null;
    }
  }
  /** hand the game the mode, level layout seed and ghost for the next run */
  private applyRun(game: Phaser.Game) {
    game.registry.set('level', levelById(this.level()).id);
    game.registry.set('seed', this.seed());
    game.registry.set('mode', this.gameMode());
    game.registry.set('ghost', this.loadGhost());
    game.registry.set('startSuit', this.startSuit());
    game.registry.set('portalRun', this.portalRun());
  }
  /** a new Portal Run for this seed (null in the other modes) */
  private portalRun() {
    return this.gameMode() === 'portal' ? newPortalRun(this.runSeed(), portalPool((id) => this.progress.unlocked(id))) : null;
  }
  /** Story mode carries Iggy's suit from level to level; the daily challenge, endless and time attack start everyone fresh. */
  private startSuit() {
    return this.gameMode() === 'story' && !this.isDaily() ? this.progress.startSuit(levelById(this.level()).id) : 0;
  }
  protected readonly overlay = signal<Overlay>('none');
  /** the pause menu shows either its buttons or the options */
  protected readonly pauseView = signal<'main' | 'options'>('main');
  protected readonly label = keyLabel;
  protected keys(a: Action) {
    return this.settings.settings().keys[a];
  }
  protected readonly announcement = signal('');
  protected readonly over = signal<GameOverState | null>(null);
  /** place on the level's high-score table for the run that just ended (null = not in the top five) */
  protected readonly rank = signal<number | null>(null);
  protected readonly progress = inject(ProgressService);
  private readonly analytics = inject(AnalyticsService);
  protected readonly updates = inject(UpdateService);
  protected readonly nextLevel = computed(() => {
    const o = this.over();
    const i = LEVELS.findIndex((l) => l.id === o?.level);
    const next = i >= 0 ? LEVELS[i + 1] : undefined;
    return next && this.progress.unlocked(next.id) ? next : undefined; // (the secret level only once it's open)
  });
  protected readonly hud = signal<HudState>({ level: '', goal: 5000, score: 0, breadboards: 0, lives: 3, nextLifeIn: 100, perfect: true, flawless: true, mode: 'story', time: 0, suit: 'Rusty Original', nextSuit: 'Patchwork', nextSuitNeed: 2, goldPlate: null, powerUps: [], boss: null, secrets: 0, secretsFor: 10, greens: null });
  private readonly touch: TouchInput = { left: false, right: false, jump: false, fire: false, duck: false };
  /** show the on-screen controls on touch devices, or anywhere with ?controls=1 in the address */
  protected readonly touchUi = signal(false);
  protected readonly pad = signal({ left: false, right: false, up: false, down: false });
  protected readonly btn = signal({ jump: false, fire: false });
  private padPointer: number | null = null;
  private game?: Phaser.Game;

  constructor() {
    this.updates.inGame.set(true); // keeps the site-wide update banner from covering the game
    // keep the running game in step with the settings (volume, controls, assists) while paused or playing
    effect(() => {
      const st = this.settings.settings();
      const g = this.game;
      if (!g) return;
      g.registry.set('settings', st);
      g.registry.set('music', { on: st.musicOn, volume: st.musicVolume });
    });
    const mq = window.matchMedia('(pointer: coarse)');
    const forced = new URLSearchParams(window.location.search).has('controls');
    this.touchUi.set(mq.matches || forced);
    mq.addEventListener?.('change', (e) => this.touchUi.set(e.matches || forced));
    // The route changed to another level (e.g. "Next level"): reuse the game and restart it on that level.
    effect(() => {
      const id = levelById(this.level()).id;
      const game = this.game;
      const seed = this.seed(), mode = this.gameMode();
      if (!game || (game.registry.get('level') === id && (game.registry.get('seed') ?? null) === seed && game.registry.get('mode') === mode)) return;
      this.applyRun(game);
      this.game?.events.once('hud', () => this.zone.run(() => this.maybeIntro()));
      game.scene.getScene('play').scene.restart();
      this.overlay.set('none');
      this.over.set(null);
      this.rank.set(null);
      this.announcement.set('');
      setTimeout(() => this.host().nativeElement.focus());
    });
    afterNextRender(async () => {
      // Load Phaser lazily so the menu pages stay small.
      const { createGame } = await import('../game/game-host');
      this.game = createGame(this.host().nativeElement, this.settings.settings(), this.touch, levelById(this.level()).id, this.seed(), this.gameMode(), this.loadGhost(), this.startSuit(), this.portalRun());
      if (isDevMode()) (window as unknown as { __game?: Phaser.Game }).__game = this.game; // dev-only handle for debugging
      this.game.events.on('hud', (s: HudState) => this.zone.run(() => this.hud.set(s)));
      this.game.events.once('hud', () => this.zone.run(() => this.maybeIntro()));
      this.game.events.on('announce', (t: string) => this.zone.run(() => this.announcement.set(t)));
      // the golden breadboards found so far, so the game can say "4 of 13" when Iggy picks one up
      const shareSecrets = () => this.game?.registry.set('secrets', LEVELS.filter((l) => this.progress.secretFound(l.id)).map((l) => l.id));
      shareSecrets();
      this.trackPlayer(); // (players who got this far before the events existed are counted too)
      this.game.events.on('secret', (id: string) => this.zone.run(() => {
        const wasOpen = this.progress.unlocked(SECRET_LEVEL);
        this.progress.findSecret(id);
        shareSecrets();
        if (!wasOpen && this.progress.unlocked(SECRET_LEVEL)) this.analytics.event('secret_level_unlocked', { golden_breadboards: this.progress.goldenNeeded() });
        this.trackPlayer();
        this.award(this.progress.milestones());
      }));
      // game events for Google Analytics (sent only if the player allowed it), tagged with whether this is the daily challenge
      this.game.events.on('track', (name: string, params: Record<string, string | number | boolean>) => this.analytics.event(name, { ...params, daily: this.isDaily() }));
      this.game.events.on('achieve', (id: string) => this.zone.run(() => this.award(this.progress.award(id))));
      this.game.events.on('complete', (s: GameOverState) =>
        this.zone.run(() => {
          this.over.set(s);
          this.trackEnd(s, true);
          const wasDone = this.progress.mainLevelsDone();
          if (s.mode === 'story' && !this.isDaily()) this.progress.keepSuit(s.level, s.suitIdx);
          if (s.mode === 'time') {
            const r = this.progress.record(s.level, this.settings.settings().playerName, s.time, true, false, this.board(s.level));
            this.rank.set(r);
            if (r === 1 && s.trace) {
              try { localStorage.setItem(this.ghostKey(s.level), JSON.stringify(s.trace)); } catch { /* the ghost is a nicety */ }
            }
          } else this.rank.set(this.progress.record(s.level, this.settings.settings().playerName, s.score, true, s.perfect, this.board(s.level), s.flawless));
          if (!wasDone && this.progress.mainLevelsDone()) this.analytics.event('all_levels_complete', { last_level: s.level });
          this.trackPlayer();
          const earned = [...this.progress.milestones()];
          if (s.untouched) earned.push(...this.progress.award('untouched'));
          if (s.mode === 'time') earned.push(...this.progress.award('time'));
          if (s.mode === 'story' && this.isDaily()) earned.push(...this.progress.award('daily'));
          this.award(earned);
          this.show('complete');
        }),
      );
      this.game.events.on('gameover', (s: GameOverState) =>
        this.zone.run(() => {
          this.over.set(s);
          this.trackEnd(s, false);
          if (s.mode === 'endless' && s.distance >= 2000) this.award(this.progress.award('marathon'));
          this.rank.set(s.mode === 'time' ? null : this.progress.record(s.level, this.settings.settings().playerName, s.score, false, false, this.board(s.level)));
          this.show('gameover');
        }),
      );
      this.host().nativeElement.focus();
      if (Array.from(navigator.getGamepads?.() ?? []).some((g) => g?.connected)) this.startPadWatch();
    });
  }

  /** Plug in a controller: say so, since the game gives no other sign. */
  @HostListener('window:gamepadconnected')
  protected onPadConnected() {
    this.announcement.set('Gamepad connected. Left stick or d-pad moves, A jumps, X or B shoots, Start pauses.');
    this.startPadWatch();
  }

  private padWatch = 0;
  private startStart = false;
  /** The Start button pauses and resumes (the game itself is frozen while paused, so the page watches for it). */
  private startPadWatch() {
    if (this.padWatch) return;
    const tick = () => {
      let down = false;
      try { down = Array.from(navigator.getGamepads?.() ?? []).some((g) => g?.connected && g.buttons[9]?.pressed); } catch { /* no gamepad API */ }
      if (down && !this.startStart) this.onEscape();
      this.startStart = down;
      this.padWatch = requestAnimationFrame(tick);
    };
    this.padWatch = requestAnimationFrame(tick);
  }

  @HostListener('document:keydown.escape')
  protected onEscape() {
    if (this.settings.capturing()) return; // Esc is cancelling a key capture in the options
    if (this.overlay() === 'intro') {
      this.beginLevel();
      return;
    }
    if (this.overlay() === 'paused' && this.pauseView() === 'options') {
      this.pauseView.set('main');
      this.refocus();
    } else if (this.overlay() === 'paused') this.resume();
    else if (this.overlay() === 'none') this.pause();
  }

  @HostListener('document:fullscreenchange')
  protected onFullscreenChange() {
    this.fullscreen.set(!!document.fullscreenElement);
    // let the layout settle, then tell Phaser to refit the canvas
    setTimeout(() => this.game?.scale.refresh(), 100);
  }

  @HostListener('window:resize')
  protected onResize() {
    setTimeout(() => this.game?.scale.refresh(), 50);
  }

  private triedFullscreen = false;

  /** First press on the touch controls: go fullscreen where the browser allows it (it needs a tap to start). */
  protected enterFullscreenOnce() {
    if (this.triedFullscreen) return;
    this.triedFullscreen = true;
    if (this.canFullscreen && !document.fullscreenElement) void this.screen().nativeElement.requestFullscreen().catch(() => undefined);
  }

  protected async toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await this.screen().nativeElement.requestFullscreen();
    } catch {
      /* the browser refused (e.g. not allowed here); stay windowed */
    }
    // keep keyboard focus on the game so Space jumps instead of re-pressing this button
    this.host().nativeElement.focus();
  }

  protected toggleMusic() {
    this.settings.update({ musicOn: !this.settings.settings().musicOn });
    const s = this.settings.settings();
    this.game?.registry.set('music', { on: s.musicOn, volume: s.musicVolume });
    this.host().nativeElement.focus(); // keep Space as "jump"
  }

  /** copy the d-pad and button state into the flags the game reads */
  private sync() {
    const p = this.pad(), b = this.btn();
    this.touch.left = p.left;
    this.touch.right = p.right;
    this.touch.duck = p.down;
    this.touch.jump = p.up || b.jump;
    this.touch.fire = b.fire;
  }

  /** One thumb can slide around the d-pad: the direction comes from where the finger is on the pad. */
  protected padMove(e: PointerEvent, start: boolean) {
    const el = e.currentTarget as HTMLElement;
    if (start) {
      this.padPointer = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* capture is only a nicety; the pad still works without it */
      }
      e.preventDefault();
    } else if (e.pointerId !== this.padPointer) return;
    const r = el.getBoundingClientRect();
    const dx = ((e.clientX - r.left) / r.width) * 2 - 1, dy = ((e.clientY - r.top) / r.height) * 2 - 1;
    this.pad.set({ left: dx < -0.28, right: dx > 0.28, up: dy < -0.45, down: dy > 0.45 });
    this.sync();
  }

  protected padEnd(e: PointerEvent) {
    if (e.pointerId !== this.padPointer) return;
    this.padPointer = null;
    this.pad.set({ left: false, right: false, up: false, down: false });
    this.sync();
  }

  protected holdBtn(key: 'jump' | 'fire', down: boolean) {
    this.btn.update((b) => ({ ...b, [key]: down }));
    this.sync();
  }

  /** Keyboard / screen-reader activation (a click with no pointer): press and release after a moment. */
  protected tap(e: MouseEvent, dir: 'left' | 'right' | 'up' | 'down') {
    if (e.detail !== 0) return;
    this.pad.update((p) => ({ ...p, [dir]: true }));
    this.sync();
    setTimeout(() => {
      this.pad.update((p) => ({ ...p, [dir]: false }));
      this.sync();
    }, dir === 'up' ? 150 : 350);
  }

  protected tapBtn(e: MouseEvent, key: 'jump' | 'fire') {
    if (e.detail !== 0) return;
    this.holdBtn(key, true);
    setTimeout(() => this.holdBtn(key, false), key === 'jump' ? 150 : 250);
  }

  protected pause() {
    this.pauseView.set('main');
    this.show('paused');
  }

  protected resume() {
    this.overlay.set('none');
    this.game?.scene.resume('play');
    this.announcement.set('Resumed');
    this.host().nativeElement.focus();
  }

  protected restart() {
    if (this.gameMode() === 'portal') {
      // another Portal Run, with a new seed (and so new worlds)
      const seed = portalSeed();
      this.router.navigate(['/play', portalStart()], { queryParams: { mode: 'portal', run: seed } });
      return;
    }
    this.overlay.set('none');
    this.over.set(null);
      this.rank.set(null);
    this.announcement.set('New game');
    if (this.game) this.applyRun(this.game); // a new best ghost may have been saved
    this.game?.scene.getScene('play').scene.restart();
    this.host().nativeElement.focus();
  }

  private show(kind: Exclude<Overlay, 'none'>) {
    if (kind === 'paused') this.game?.scene.pause('play');
    // the story card appears while the scene is still being created, which Phaser won't pause: do it a moment later
    if (kind === 'intro') setTimeout(() => { if (this.overlay() === 'intro') this.game?.scene.pause('play'); }, 60);
    this.overlay.set(kind);
    // Move focus into the dialog once it has rendered.
    setTimeout(() => document.getElementById('ov-title')?.focus());
  }

  /** Move focus back to the dialog heading after its content changed. */
  protected refocus() {
    setTimeout(() => document.getElementById('ov-title')?.focus());
  }

  /** Keep Tab and Shift+Tab inside the open dialog. */
  protected trap(e: Event, back: boolean) {
    const panel = (e.currentTarget as HTMLElement);
    const items = Array.from(panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="-1"]#ov-title')).filter((el) => el.offsetParent !== null);
    if (items.length === 0) return;
    const first = items[0], last = items[items.length - 1];
    const active = document.activeElement;
    if (back && (active === first || !panel.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!back && (active === last || !panel.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  }

  ngOnDestroy() {
    this.updates.inGame.set(false);
    if (this.padWatch) cancelAnimationFrame(this.padWatch);
    this.game?.destroy(true);
  }
}
