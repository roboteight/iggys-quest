/* The soundtrack: Chris's recorded songs, streamed from /music (public/music) rather than built into the page, and kept
   out of the offline install (they come to about 150 MB). Each world has a level song and a boss song. The Rift, the
   Portal Run's world between the worlds, has two songs that take turns, the Collector has a song for his early fights
   and his own for the last two, and the Portal Run ends with a song of its own. The menu pages have a title song.
   music.ts plays them. The short jingles at the end of a level are in the game but not on the soundtrack. */

export interface Track {
  /** the file in /music, without .mp3 */
  file: string;
  title: string;
  /** how long it runs, as m:ss (for the soundtrack page) */
  length: string;
  /** a boss song starts from the top (or from `start`) every time; a level song carries on from where it was left */
  boss?: boolean;
  /** in the game, start this many seconds in, and loop back to here too: skips a long build-up, so a boss song is
   *  already going when the boss arrives (the file itself, and the soundtrack page, keep the whole song) */
  start?: number;
  /** when it ends, this one plays (and so on round: The Rift's songs take turns) instead of it starting again */
  then?: Track;
  /** a jingle: plays once, then silence */
  once?: boolean;
  /** the title song, for the menu pages */
  menu?: boolean;
  /** plays over the end-of-run screens, so it carries on while the game is paused behind them (jingles, the finale) */
  endScreen?: boolean;
}
export interface WorldTracks {
  level: Track;
  boss: Track;
}

const LENGTHS: Record<string, string> = {
  '01-midnight-rain-overpass': '3:01',
  '01-steel-rain-showdown-boss': '3:01',
  '02-twelve-strikes-remaining-boss': '3:02',
  '02-winding-the-world-tight': '2:59',
  '03-bone-tower-highway': '3:00',
  '03-the-scuttling-colossus-boss': '3:01',
  '04-gears-under-tide': '3:01',
  '04-teeth-of-the-trench-boss': '2:59',
  '05-final-phase-breach-boss': '3:00',
  '05-gravity-bound-pursuit': '3:00',
  '06-fury-of-the-spore-mother-boss': '2:59',
  '06-mycelium-ascent': '2:59',
  '07-the-hydraulic-vise': '3:00',
  '07-titan-of-iron-gear-boss': '3:00',
  '08-brake-failure-in-sector-four': '3:00',
  '08-terminal-piston-breach-boss': '3:02',
  '09-sun-bleached-iron-boss': '3:01',
  '09-the-glistening-descent': '2:57',
  '10-against-the-turbine-boss': '2:56',
  '10-iron-gorge-velocity': '3:01',
  '11-lock-nine-descent': '2:55',
  '11-sluice-gate-siege-boss': '2:53',
  '12-iron-turbine-siege-boss': '2:55',
  '12-skyport-apex': '2:58',
  '13-the-gantrys-teeth': '2:59',
  '13-titanium-mandibles-boss': '3:02',
  '14-iron-maw-descent-boss': '3:02',
  '14-molten-gear-drive': '3:02',
  'rift-gravity-well-maneuver': '2:59',
  'rift-zero-g-pressure-drop-boss': '3:02',
  'rift-the-final-boss-falls': '2:57',
  'rift-final-boss-velocity-boss': '2:54',
  'rift-velocity-at-the-final-gate-boss': '2:57',
  'rift-broken-gear-ballet': '3:02',
  'title-the-slow-turn-of-metal-gears': '2:55',
};

/** where the game starts a song (see Track.start) */
const STARTS: Record<string, number> = {
  // Boss songs: skip a slow build-up, so the fight starts with the song at full tilt, about half a second before the
  // whole band comes in (measured: the time in brackets). Titan of Iron Gear, Titanium Mandibles, Iron Maw Descent,
  // Zero-G Pressure Drop and Final Boss Velocity start at full level already.
  '01-steel-rain-showdown-boss': 15.5, // (16.05, after a 15-second build-up and a break)
  '02-twelve-strikes-remaining-boss': 7.6, // (8.05, after 7 seconds of near silence)
  '03-the-scuttling-colossus-boss': 15.6, // (16.05)
  '04-teeth-of-the-trench-boss': 7.6, // (8.05)
  '05-final-phase-breach-boss': 14.55, // (15.05)
  '06-fury-of-the-spore-mother-boss': 14.55, // (15.05)
  '08-terminal-piston-breach-boss': 10, // (a gradual build with no one hit: Chris's pick, by ear)
  '09-sun-bleached-iron-boss': 13.55, // (14.05, after a fade-in)
  '10-against-the-turbine-boss': 15.45, // (15.95)
  '11-sluice-gate-siege-boss': 15.5, // (16.0, after a near-silent break)
  '12-iron-turbine-siege-boss': 15.55, // (16.05)
  'rift-velocity-at-the-final-gate-boss': 4.9, // (5.4)
  'jingle-wrench-toss-finale-game-over': 2, // (two seconds of silence first)
};

const song = (file: string, title: string, more: Partial<Track> = {}): Track => ({ file, title, length: LENGTHS[file], start: STARTS[file], ...more });
const pair = (file: string, title: string, bossFile: string, bossTitle: string): WorldTracks => ({
  level: song(file, title),
  boss: song(bossFile, bossTitle, { boss: true }),
});

/** by level id (levels.ts) */
export const TRACKS: Record<string, WorldTracks> = {
  rooftops: pair('01-midnight-rain-overpass', 'Midnight Rain Overpass', '01-steel-rain-showdown-boss', 'Steel Rain Showdown'),
  hollow: pair('02-winding-the-world-tight', 'Winding the World Tight', '02-twelve-strikes-remaining-boss', 'Twelve Strikes Remaining'),
  wastes: pair('03-bone-tower-highway', 'Bone Tower Highway', '03-the-scuttling-colossus-boss', 'The Scuttling Colossus'),
  drowned: pair('04-gears-under-tide', 'Gears Under Tide', '04-teeth-of-the-trench-boss', 'Teeth of the Trench'),
  void: pair('05-gravity-bound-pursuit', 'Gravity Bound Pursuit', '05-final-phase-breach-boss', 'Final Phase Breach'),
  spores: pair('06-mycelium-ascent', 'Mycelium Ascent', '06-fury-of-the-spore-mother-boss', 'Fury of the Spore Mother'),
  trenches: pair('07-the-hydraulic-vise', 'The Hydraulic Vise', '07-titan-of-iron-gear-boss', 'Titan of Iron Gear'),
  glacier: pair('08-brake-failure-in-sector-four', 'Brake Failure in Sector Four', '08-terminal-piston-breach-boss', 'Terminal Piston Breach'),
  dunes: pair('09-the-glistening-descent', 'The Glistening Descent', '09-sun-bleached-iron-boss', 'Sun-Bleached Iron'),
  gorge: pair('10-iron-gorge-velocity', 'Iron Gorge Velocity', '10-against-the-turbine-boss', 'Against the Turbine'),
  locks: pair('11-lock-nine-descent', 'Lock Nine Descent', '11-sluice-gate-siege-boss', 'Sluice Gate Siege'),
  skydocks: pair('12-skyport-apex', 'Skyport Apex', '12-iron-turbine-siege-boss', 'Iron Turbine Siege'),
  plant: pair('13-the-gantrys-teeth', "The Gantry's Teeth", '13-titanium-mandibles-boss', 'Titanium Mandibles'),
  foundry: pair('14-molten-gear-drive', 'Molten Gear Drive', '14-iron-maw-descent-boss', 'Iron Maw Descent'),
  rift: pair('rift-gravity-well-maneuver', 'Gravity Well Maneuver', 'rift-zero-g-pressure-drop-boss', 'Zero-G Pressure Drop'),
};

/** The Rift's second song: the two take turns, each playing through once */
export const RIFT_SECOND = song('rift-broken-gear-ballet', 'Broken Gear Ballet', { then: TRACKS['rift'].level });
TRACKS['rift'].level.then = RIFT_SECOND;

/** the Collector's song for each fight, by stage (1 to 5): his own song for the first three, then harder ones */
export const COLLECTOR_SONGS: Track[] = [
  TRACKS['rift'].boss,
  TRACKS['rift'].boss,
  TRACKS['rift'].boss,
  song('rift-velocity-at-the-final-gate-boss', 'Velocity at the Final Gate', { boss: true }),
  song('rift-final-boss-velocity-boss', 'Final Boss Velocity', { boss: true }),
];
export const collectorSong = (stage: number) => COLLECTOR_SONGS[Math.max(1, Math.min(stage, COLLECTOR_SONGS.length)) - 1];

/** when the Final Collector is scrap: the end of a Portal Run, through the fireworks and the "complete" screen */
export const FINALE = song('rift-the-final-boss-falls', 'The Final Boss Falls', { boss: true, endScreen: true });

/** the title song, on the menu pages */
export const TITLE = song('title-the-slow-turn-of-metal-gears', 'The Slow Turn of Metal Gears', { menu: true });

/** The jingles at the end of a run, played once over the end screen (in the game only, not on the soundtrack). A
 *  jingle left empty ('') means the music just fades out there. */
const JINGLE_FILES = {
  complete: 'jingle-the-final-bolt-level-complete',
  perfect: 'jingle-the-final-scoreboard-perfect',
  gameover: 'jingle-wrench-toss-finale-game-over',
};
export const JINGLES = Object.fromEntries(
  Object.entries(JINGLE_FILES).map(([k, file]) => [k, file ? { file, title: k, length: '', once: true, endScreen: true, start: STARTS[file] } : null]),
) as Record<keyof typeof JINGLE_FILES, Track | null>;

/** The songs for a world: its own level song, and its boss song, except in a Portal Run, where every boss is the
 *  Collector and has his. */
export function tracksFor(levelId: string, portalRun: boolean): WorldTracks {
  const own = TRACKS[levelId] ?? TRACKS['rooftops'];
  return portalRun ? { level: own.level, boss: TRACKS['rift'].boss } : own;
}

/** where a song is served from (?ngsw-bypass: the offline service worker leaves it alone, so the browser streams it) */
export const trackUrl = (t: Track) => `/music/${t.file}.mp3?ngsw-bypass`;

/** who made the soundtrack, as the stores list it */
export const SOUNDTRACK_ARTIST = 'ChrisSimari';

/** Where the soundtrack is for sale, for players who'd like to support the game. A link with no address yet is left off
 *  the soundtrack page, and the page leaves out its support section until at least one has one. */
export const SOUNDTRACK_STORES: { name: string; url: string }[] = [
  { name: 'YouTube Music', url: 'https://music.youtube.com/playlist?list=OLAK5uy_n1neqwwb1-1v9EywAs78I8Tnua7qlDfpE' },
  { name: 'Apple Music', url: 'https://music.apple.com/us/album/iggys-quest-original-video-game-soundtrack/6850007290' },
  { name: 'Spotify', url: 'https://open.spotify.com/album/41a797OYSlKZJSRkfLCpT2' },
];
