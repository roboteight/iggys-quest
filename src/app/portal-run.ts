import { LEVELS, PORTAL_SKIP, RIFT } from './game/levels';
import type { PortalRun } from './game/play.scene';

/** The worlds a Portal Run can lead to: every level unlocked so far, except the ones whose fights run on their own logic. */
export function portalPool(unlocked: (id: string) => boolean): string[] {
  const pool = LEVELS.filter((l) => unlocked(l.id) && !PORTAL_SKIP.includes(l.id)).map((l) => l.id);
  return pool.length ? pool : [LEVELS[0].id];
}

/** A fresh random seed for a run (never 0, which means "not seeded"). */
export function portalSeed(): number {
  return 1 + Math.floor(Math.random() * 2147483646);
}

/** The world every run starts in: The Rift, open space between the worlds (its portals lead on to the worlds in the pool). */
export function portalStart(): string {
  return RIFT.id;
}

export function newPortalRun(seed: number, pool: string[]): PortalRun {
  return { seed, hop: 0, collectors: 0, pool, carry: null, greens: 0, visited: [] };
}
