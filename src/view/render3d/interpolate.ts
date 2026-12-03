// Interpolation between two frames for the 3D view (§4.3). Positions are
// linear, the body direction turns the short way round. A play mode change
// is not interpolated (the server may have moved everyone), nor is an
// object that jumped further than it can move in one cycle (a move command,
// a free kick placement).
//
// Live, the time drawn goes on by a clock (LiveClock, after rcssmonitor's
// src/view3d/interpolate.cpp; docs/plan/2026-12-02-00_desktop-port.md §F,
// W24), not by when each frame came.
import { isAlive, type BallState, type Frame, type PlayerState } from '../../core/frame';
import { normalizeAngle } from '../../core/geometry';

/** Farther than a player can go in a cycle (player_speed_max is about 1.05-1.2 m). */
export const MAX_PLAYER_STEP = 3;
/** Farther than the ball can go in a cycle (ball_speed_max is 3 m). */
export const MAX_BALL_STEP = 4;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** From `a` toward `b` the short way round, in degrees within [-180, 180]. */
export function lerpAngle(a: number, b: number, t: number): number {
  return normalizeAngle(a + normalizeAngle(b - a) * t);
}

function moved(ax: number, ay: number, bx: number, by: number, max: number): boolean {
  return Math.hypot(bx - ax, by - ay) > max;
}

/**
 * Whether the ball went from frame `a` to frame `b` by itself, by the rules
 * of the interpolation: the same play mode, and not farther than it can go
 * in a cycle. Otherwise it was placed (a kick-off, a free kick, a move
 * command), which breaks its roll and its trail, as in rcssmonitor
 * (src/view3d/ball_3d.cpp Ball3D::rolls();
 * docs/plan/2026-12-02-00_desktop-port.md §A, W26).
 */
export function ballRolls(a: Frame, b: Frame): boolean {
  return a.mode === b.mode && !moved(a.ball.x, a.ball.y, b.ball.x, b.ball.y, MAX_BALL_STEP);
}

function lerpBall(a: BallState, b: BallState, t: number): BallState {
  if (moved(a.x, a.y, b.x, b.y, MAX_BALL_STEP)) {
    return a;
  }
  const out: { -readonly [K in keyof BallState]: BallState[K] } = {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    vx: lerp(a.vx, b.vx, t),
    vy: lerp(a.vy, b.vy, t),
  };
  if (a.z !== undefined || b.z !== undefined) {
    out.z = lerp(a.z ?? 0, b.z ?? 0, t);
  }
  if (a.vz !== undefined || b.vz !== undefined) {
    out.vz = lerp(a.vz ?? 0, b.vz ?? 0, t);
  }
  return out;
}

function lerpPlayer(a: PlayerState, b: PlayerState | undefined, t: number): PlayerState {
  if (
    !b ||
    !isAlive(a) ||
    !isAlive(b) ||
    a.unum !== b.unum ||
    a.side !== b.side ||
    moved(a.x, a.y, b.x, b.y, MAX_PLAYER_STEP)
  ) {
    return a;
  }
  return {
    ...a,
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    vx: lerp(a.vx, b.vx, t),
    vy: lerp(a.vy, b.vy, t),
    body: lerpAngle(a.body, b.body, t),
    // Relative to the body, within the neck's range: no wrap around.
    neck: lerp(a.neck, b.neck, t),
  };
}

/**
 * The state `alpha` (0-1) of the way from `a` to `b`. Everything else (the
 * play mode, the scores, the states) is `a`'s.
 */
export function interpolateFrame(a: Frame, b: Frame | undefined, alpha: number): Frame {
  if (!b || alpha <= 0 || a.mode !== b.mode) {
    return a;
  }
  const t = Math.min(1, alpha);
  return {
    ...a,
    ball: lerpBall(a.ball, b.ball, t),
    players: a.players.map((p, i) => lerpPlayer(p, b.players[i], t)),
  };
}

/**
 * Cycles a live game is drawn behind the newest frame: one, so that there
 * is a frame to move toward. rcssmonitor's is two, for its figures' actions
 * (W29 may choose that).
 */
export const LIVE_DELAY = 1;

/** The frame to draw and the fraction of the way to the next one. */
export interface FramePosition {
  readonly index: number;
  readonly alpha: number;
}

/**
 * Live, the time to draw (in frames, with the fraction) by when the newest
 * frame came: `delay` frames before the newest, going on by the simulation
 * steps since it came; when the next frame is late, on up to the newest.
 * With fewer frames, from the first.
 * @param sinceNewest the simulation steps since the newest frame came
 */
export function liveTime(frameCount: number, sinceNewest: number, delay = LIVE_DELAY): number {
  if (frameCount <= 0) {
    return 0;
  }
  const latest = frameCount - 1;
  const from = frameCount > delay ? latest - delay : 0;
  const on = Math.max(0, Math.min(delay, sinceNewest));
  return Math.min(latest, from + on);
}

/** The frames to draw at a time (in frames, with the fraction), within the frames. */
export function positionAt(frameCount: number, time: number): FramePosition {
  if (frameCount <= 0) {
    return { index: 0, alpha: 0 };
  }
  const t = Math.max(0, Math.min(frameCount - 1, time));
  const index = Math.min(Math.floor(t), frameCount - 1);
  return { index, alpha: index < frameCount - 1 ? t - index : 0 };
}

/**
 * The time a live game is drawn at, going on with the clock and drawn
 * gently toward liveTime(). The newest frame is seen when the view is next
 * drawn (up to a screen's frame later), and the network brings it early or
 * late: following liveTime() itself, the time would jump by that at every
 * frame, which shows on a fast ball. The clock goes on at the speed of the
 * simulation, faster or slower (by TIME_CONSTANT) to catch up with
 * liveTime(); it never goes back, and it jumps only when far from it
 * (another game, a long pause).
 */
export class LiveClock {
  /** Cycles over which the clock catches up with where the frames put it. */
  static readonly TIME_CONSTANT = 3;
  /** Farther than this (cycles) from it, the clock jumps there. */
  static readonly SNAP = 2;
  /** Cycles the clock goes on at most from one drawing to the next (after a pause). */
  static readonly MAX_ELAPSED = 1;

  private value = 0;
  private valid = false;

  /** The time drawn last (in frames, with the fraction). */
  get time(): number {
    return this.value;
  }

  /**
   * Goes on to the next drawing.
   * @param target where the frames put the time (liveTime())
   * @param elapsed the simulation steps since the last drawing
   * @param latest the newest frame: not beyond it
   * @returns the time to draw at (in frames, with the fraction)
   */
  advance(target: number, elapsed: number, latest: number): number {
    if (!this.valid || Math.abs(target - this.value) > LiveClock.SNAP) {
      this.value = target;
      this.valid = true;
    } else {
      // At the simulation's speed, faster when behind, slower (never
      // backward) when ahead.
      const step = Math.max(0, Math.min(LiveClock.MAX_ELAPSED, elapsed));
      const rate = Math.max(0, Math.min(2, 1 + (target - this.value) / LiveClock.TIME_CONSTANT));
      this.value += step * rate;
    }
    this.value = Math.max(0, Math.min(latest, this.value));
    return this.value;
  }

  /** Starts again (not live): the next advance() jumps to its target. */
  reset(): void {
    this.valid = false;
  }
}
