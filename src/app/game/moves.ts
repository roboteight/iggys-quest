/** How Iggy moves, shared by the game (play.scene.ts) and the practice yard on the How to play page (practice.scene.ts). */
export const RUN = 250;
/** holding a direction this long (s) starts a sprint, which builds up over SPRINT_RAMP more to SPRINT_BOOST extra speed */
export const SPRINT_AFTER = 0.5, SPRINT_RAMP = 0.6, SPRINT_BOOST = 0.35;
/** crouched, he can still shuffle along at this fraction of his running speed */
export const CRAWL = 0.4;
export const GRAVITY = 1500;
export const JUMP = 620;
/** a double jump is this much of a full one */
export const DOUBLE_JUMP = 0.92;
/** pressing Jump counts for this long (s) before he lands, and he can still jump this long after running off an edge */
export const JUMP_BUFFER = 0.12, COYOTE = 0.1;
/** letting go of Jump early while rising faster than this cuts the jump short to this fraction of its speed */
export const SHORT_HOP_SPEED = 200, SHORT_HOP = 0.55;
/** his hitbox, standing and ducking */
export const BODY_W = 22, BODY_H = 46, DUCK_H = 26;
/** Ledge hang: with his hands on the roof, his feet hang this far below it, and his middle is this far out from the wall. */
export const HANG_DROP = 61, HANG_OFF = 14;
/** seconds to haul himself up; holding toward the wall this long while hanging also climbs */
export const CLIMB_TIME = 0.42, HANG_AUTO = 0.3;
/** after letting go of a ledge by pressing away from the wall, Jump still kicks off the wall for this long (s) */
export const HANG_KICK_GRACE = 0.15;
/** for this long (s) after he catches a ledge, his feet kick and scrabble at the wall for a grip */
export const HANG_SCRAMBLE = 0.7;
/** sliding down a wall he's pressed against, he falls no faster than this (px/s), and can kick off it for WALL_COYOTE after */
export const WALL_SLIDE = 160, WALL_COYOTE = 0.09;
