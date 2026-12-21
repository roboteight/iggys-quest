# Iggy’s Quest

Angular 22 (menus, settings, routing) + Phaser 4 (gameplay canvas).

- `npm start` – dev server · `npm run build` – production build
- `src/app/pages/` – menu, settings, play (Angular, real HTML for accessibility)
- `src/app/settings.service.ts` – signal-based settings, saved to localStorage
- `src/app/game/` – Phaser scene and `createGame()`; lazy-loaded when you open Play
- Phaser → Angular: `game.events.emit('complete')`. Angular → Phaser: `game.registry.get('settings')`, `scene.pause/resume`.

- Levels live in `src/app/game/levels.ts` (id, name, art style); the menu links to `/play/:level`. Level art is drawn with code in `src/app/game/art.ts`.
- Music: every song is listed in `src/app/game/tracks.ts` and kept in `public/music/` (MP3s, about 4 MB each): each world's level and boss songs, The Rift's two songs (they take turns), the Collector's songs by fight, the Portal Run's ending, the title song for the menu pages (`src/app/pages/menu-music.ts`, started by the top bar, which has a Music button) and the end-of-run jingles (game only, not on the `/soundtrack` page). A song can start part-way in (`STARTS`), to skip a long build-up. `music.ts` streams and crossfades them; one player lasts the whole visit, so portal hops don't restart the song. The songs bypass the offline service worker (`?ngsw-bypass`) and aren't part of the offline install. On Cloudflare, `/music/*` goes through `worker/music.js`, which sends a song in the pieces Safari asks for and answers a missing song with a 404.
