// How far each player has walked by each frame, in cycles of the gait, and
// how it moves (docs/plan/2026-12-05-00_figure-motion.md 4.1, 4.3):
// rcssmonitor's GaitTable and GaitWays (src/view3d/gait_table), read from
// the frames of the log once and kept, so that a figure's legs are where
// the log says whenever the frame is drawn (paused, stepped back, jumped
// to), and the clips of walking and running go on together, at one phase.
//
// A cycle of the gait is as long as the stride at the player's speed
// (strideAt(): the strides of the clips, between their speeds), so that
// the feet on the ground do not slide. With the forward clips only (the
// classic way), going backward (away from the body direction) takes the
// cycles back, so that the clips play backward; with clips of other ways
// (GaitWays.directional()), the cycles go on whichever way, each as long
// as the stride of the clips mixed for the way gone (GaitWays.mixAt()). A
// move farther than TELEPORT in a cycle (a free kick's placing, a
// substitution) is not walked. The strides are of a figure of a person's
// height; a taller figure takes longer strides, and so fewer cycles
// (figure-motion.ts).
//
// The legs turning: a player turns its body at once, and a figure's legs
// follow it: their direction is the body direction averaged over the last
// TURN_LAG cycles (from the frames before only, so that it is known
// whenever drawn, live too), how far they lag behind the body and how fast
// they turn; and the steps taken on the spot as they turn: a step each
// TURN_STEP_ANGLE they turn, either way, but at most TURN_STEPS_MAX in a
// cycle. A move of TELEPORT and a player not in the game start the legs
// again in the body direction.
//
// The web version's frames are only appended (GameStore): the table is
// kept by store and extended as a live game grows (S3).
import { MAX_PLAYER } from '../../../core/constants';
import { isAlive } from '../../../core/frame';
import type { GameStore } from '../../../core/game-store';
import { DEG2RAD } from '../../../core/geometry';

/** How far a figure goes in one cycle of its gait (two steps) at a speed: a clip of walking or running, at its own speed. */
export interface GaitStride {
  /** m/s */
  readonly speed: number;
  /** m per cycle of the gait */
  readonly stride: number;
}

/** Farther than this in a cycle (m) is a move, not walking. */
export const TELEPORT = 2;
/** The cycles before and after, over which the acceleration is taken. */
export const ACCELERATION_SPAN = 2;
/** The legs' direction is the body direction averaged over this many cycles before. */
export const TURN_LAG = 3;
/** The cycles before and after, over which the legs' turning speed is taken. */
export const TURN_SPAN = 0.25;
/** Turning on the spot, the legs step once for this many degrees they turn ... */
export const TURN_STEP_ANGLE = 90;
/** ... and at most this many times in a cycle (7.5 a second: faster than a person, to be seen in a quick turn). */
export const TURN_STEPS_MAX = 0.75;

const PLAYERS = 2 * MAX_PLAYER;

/** std::remainder: x - n y, n the nearest integer to x / y (ties to even). */
function remainder(x: number, y: number): number {
  const q = x / y;
  let n = Math.round(q);
  if (Math.abs(q - Math.trunc(q)) === 0.5 && n % 2 !== 0) n -= 1; // ties to even
  return x - n * y;
}

/**
 * A stride of clips at a speed: between their strides by the speed, the
 * slowest one's below it, the fastest one's above it; 1 without strides.
 */
export function strideAt(strides: readonly GaitStride[], speed: number): number {
  const first = strides[0];
  const last = strides[strides.length - 1];
  if (!first || !last) return 1;
  if (speed <= first.speed) return first.stride;
  for (let k = 1; k < strides.length; ++k) {
    const a = strides[k - 1] as GaitStride;
    const b = strides[k] as GaitStride;
    if (speed <= b.speed) {
      const t = (speed - a.speed) / Math.max(1e-6, b.speed - a.speed);
      return a.stride + (b.stride - a.stride) * t;
    }
  }
  return last.stride;
}

/** The ways a figure goes from its body direction, as the indices of GaitWays.strides. */
export enum Way {
  Forward = 0,
  Right = 1,
  Backward = 2,
  Left = 3,
}

/** Without sideways clips, forward and backward are mixed in this band about sideways (degree, each side). */
export const BACK_BAND = 20;
/** With sideways clips, the hips turn toward the way gone to this far from forward or backward (degree). */
export const TWIST_FULL = 30;

/** How the ways are mixed going one way: b by t over a, and the stride of the mix along the way gone. */
export interface WaysMix {
  readonly a: Way;
  readonly b: Way;
  /** How far toward b (0 to 1). */
  readonly t: number;
  /** m per cycle along the way gone. */
  readonly stride: number;
}

/** The twist and the clips' way of a way gone (radian, to the right positive). */
function twistAndWay(toward: number): { twist: number; way: number } {
  const full = (TWIST_FULL * Math.PI) / 180;
  const quarter = 0.5 * Math.PI;
  const r = remainder(toward, 2 * Math.PI);
  const side = r < 0 ? -1 : 1;
  const d = Math.abs(r);
  // from forward (e: from backward), the hips' turn up to full, then less
  // to none sideways; the clips' way from the hips what is left
  const e = d <= quarter ? d : Math.PI - d;
  const turn = e <= full ? e : (full * (quarter - e)) / (quarter - full);
  const left = e <= full ? 0 : (quarter * (e - full)) / (quarter - full);
  return d <= quarter
    ? { twist: side * turn, way: side * left }
    : { twist: -side * turn, way: side * (Math.PI - left) }; // the hips' back toward the way gone
}

/**
 * The strides of the clips of walking and running by the way a figure goes
 * from its body direction: forward, to its right, backward, to its left,
 * each slowest first (rcssmonitor's GaitWays). With the forward ones only
 * (the classic way), a figure going backward plays them backward, and going
 * sideways it turns its hips. With the backward ones, or the sideways ones
 * too, the gait goes on whichever way the figure goes, and the clips of the
 * two ways nearest to the way it goes are mixed (mixAt()).
 */
export class GaitWays {
  constructor(readonly strides: readonly (readonly GaitStride[])[] = [[], [], [], []]) {}

  /** The forward strides only (the classic way). */
  static forward(strides: readonly GaitStride[]): GaitWays {
    return new GaitWays([strides, [], [], []]);
  }

  private way(w: Way): readonly GaitStride[] {
    return this.strides[w] ?? [];
  }

  /** With sideways clips (both sides). */
  get sideways(): boolean {
    return this.way(Way.Right).length > 0 && this.way(Way.Left).length > 0;
  }

  /** With clips of the ways besides forward: the gait goes on whichever way the figure goes. */
  get directional(): boolean {
    return this.way(Way.Backward).length > 0 || this.sideways;
  }

  /**
   * With sideways clips, how far the hips turn toward the way gone (radian,
   * to the right positive): as far as the way from forward (or backward)
   * to TWIST_FULL, then less to none sideways; without them, 0.
   * @param toward the way gone from the body direction (radian, to the right positive)
   */
  twistAt(toward: number): number {
    return this.sideways ? twistAndWay(toward).twist : 0;
  }

  /** The way that the clips go from the hips turned by twistAt() (radian, to the right positive). */
  static clipWay(toward: number): number {
    return twistAndWay(toward).way;
  }

  /**
   * How the ways are mixed at a speed going a way: forward only (the classic
   * way: the stride forward's, whichever way); else between forward and
   * backward, in a band about sideways (BACK_BAND); else (sideways clips)
   * between the two ways around the way of the clips from the hips turned
   * (clipWay(), 90 degrees apart), b by w_b = s_a sin θ / (s_a sin θ + s_b
   * cos θ), θ from a, so that a foot on the ground goes along the way gone,
   * a stride of s_a s_b / (s_a sin θ + s_b cos θ).
   * @param speed m/s
   * @param toward the way gone from the body direction (radian, to the right positive)
   */
  mixAt(speed: number, toward: number): WaysMix {
    const back =
      this.way(Way.Backward).length === 0 ? this.way(Way.Forward) : this.way(Way.Backward);
    const forwardStride = strideAt(this.way(Way.Forward), speed);
    if (!this.directional) {
      return { a: Way.Forward, b: Way.Forward, t: 0, stride: forwardStride };
    }
    if (!this.sideways) {
      // the way gone from the body direction, from 0 to 180 degrees;
      // forward, or backward, mixed in a band about sideways
      const d = Math.abs(remainder(toward, 2 * Math.PI));
      const band = (BACK_BAND * Math.PI) / 180;
      const u = Math.min(1, Math.max(0, (d - (0.5 * Math.PI - band)) / (2 * band)));
      const t = u * u * (3 - 2 * u);
      return {
        a: Way.Forward,
        b: Way.Backward,
        t,
        stride: forwardStride + (strideAt(back, speed) - forwardStride) * t,
      };
    }
    // between the two ways around the clips' way from the hips turned:
    // forward and a side, or a side and backward
    const w = Math.abs(GaitWays.clipWay(toward));
    const side = remainder(toward, 2 * Math.PI) >= 0 ? Way.Right : Way.Left;
    const forwardSide = w <= 0.5 * Math.PI;
    const a = forwardSide ? Way.Forward : side;
    const b = forwardSide ? side : Way.Backward;
    const theta = forwardSide ? w : w - 0.5 * Math.PI;
    const sa = a === Way.Forward ? forwardStride : strideAt(this.way(a), speed);
    const sb = b === Way.Backward ? strideAt(back, speed) : strideAt(this.way(b), speed);
    const sin = Math.sin(theta);
    const cos = Math.cos(theta);
    const den = Math.max(1e-6, sa * sin + sb * cos);
    return { a, b, t: Math.min(1, Math.max(0, (sa * sin) / den)), stride: (sa * sb) / den };
  }

  equals(other: GaitWays): boolean {
    return this.strides.every((s, w) => {
      const o = other.strides[w] ?? [];
      return (
        s.length === o.length &&
        s.every((x, k) => x.speed === o[k]?.speed && x.stride === o[k]?.stride)
      );
    });
  }
}

/** How a figure moves at the time drawn, from the log: so that it is posed from the frame and the fraction to the next one only. */
export interface FigureMotion {
  /** The gait's cycles walked by the time drawn, for a figure of a person's height (fewer when going backward, the classic way). */
  readonly gait: number;
  /** The velocity on the field (m/s), through the moves around. */
  readonly vx: number;
  readonly vy: number;
  /** The acceleration on the field (m/s^2), over the cycles around. */
  readonly ax: number;
  readonly ay: number;
  /** The steps taken on the spot by the time drawn, as the legs turn. */
  readonly steps?: number;
  /** How far the legs lag behind the body direction (degree, as the field's angles: turning right, positive). */
  readonly lag?: number;
  /** How fast the legs turn (degree/s; to the right, positive). */
  readonly turnRate?: number;
}

export const STILL: FigureMotion = {
  gait: 0,
  vx: 0,
  vy: 0,
  ax: 0,
  ay: 0,
  steps: 0,
  lag: 0,
  turnRate: 0,
};

/** A player at a frame. */
interface Entry {
  /** Cycles walked by the frame. */
  gait: number;
  /** The velocity of the move from the frame before (m/s). */
  vx: number;
  vy: number;
  /** The body direction, unwrapped across the frames (degree). */
  heading: number;
  /** The heading summed over the cycles to the frame (degree * cycle), for its averages. */
  area: number;
  /** The legs' direction at the frame (degree, as heading). */
  legs: number;
  /** The steps taken on the spot by the frame, as the legs turn either way. */
  steps: number;
  /** The frame from which the legs follow the body. */
  start: number;
}

export class GaitTable {
  private readonly entries: Entry[] = [];
  private frames = 0;
  readonly ways: GaitWays;

  constructor(
    /** The strides of the clips by the way, or the forward ones only. */
    ways: GaitWays | readonly GaitStride[],
    /** The simulation step (s). */
    readonly step: number,
  ) {
    this.ways = ways instanceof GaitWays ? ways : GaitWays.forward(ways);
  }

  /** The number of the frames walked. */
  get frameCount(): number {
    return this.frames;
  }

  /** The stride forward at a speed. */
  strideAt(speed: number): number {
    return strideAt(this.ways.strides[Way.Forward] ?? [], speed);
  }

  private entry(frame: number, player: number): Entry {
    return this.entries[frame * PLAYERS + player] as Entry;
  }

  /** Walk the frames of `store` not walked yet. */
  update(store: GameStore): void {
    const count = store.frameCount;
    if (count <= this.frames) return;
    const step = Math.max(1e-3, this.step);
    for (let i = this.frames; i < count; ++i) {
      // (the frames to this one, for the legs' direction below)
      this.frames = i + 1;
      const now = store.frame(i);
      const before = i > 0 ? store.frame(i - 1) : undefined;
      for (let k = 0; k < PLAYERS; ++k) {
        const b = now?.players[k];
        const body = b?.body ?? 0;
        if (i === 0) {
          // the players out of step with each other from the start
          this.entries[k] = {
            gait: k * 0.29,
            vx: 0,
            vy: 0,
            heading: body,
            area: 0,
            legs: body,
            steps: 0,
            start: 0,
          };
          continue;
        }
        const prev = this.entry(i - 1, k);
        const a = before?.players[k];
        // the body direction unwrapped, and the legs following it (from the
        // frames before only); starting again after a move or out of the game
        const heading = prev.heading + remainder(body - prev.heading, 360);
        const e: Entry = {
          gait: prev.gait,
          vx: 0,
          vy: 0,
          heading,
          area: prev.area + 0.5 * (prev.heading + heading),
          legs: 0,
          steps: 0,
          start: prev.start,
        };
        this.entries[i * PLAYERS + k] = e;
        const dx = a && b ? b.x - a.x : 0;
        const dy = a && b ? b.y - a.y : 0;
        const d = Math.hypot(dx, dy);
        const alive = !!a && !!b && isAlive(a) && isAlive(b);
        const again = !alive || d >= TELEPORT;
        if (again) e.start = i;
        e.legs = this.legsAt(k, i);
        // a step each TURN_STEP_ANGLE turned, at most TURN_STEPS_MAX in a cycle
        e.steps =
          prev.steps +
          (again ? 0 : Math.min(Math.abs(e.legs - prev.legs) / TURN_STEP_ANGLE, TURN_STEPS_MAX));
        if (!alive || !a) continue;
        if (d < 1e-4 || d >= TELEPORT) continue;
        const toward = Math.atan2(dy, dx) - a.body * DEG2RAD;
        if (this.ways.directional) {
          // on whichever way, by the stride of the clips mixed for it
          e.gait += d / this.ways.mixAt(d / step, toward).stride;
        } else {
          // backward: away from the body direction, the cycles taken back
          const sign = Math.cos(toward) < 0 ? -1 : 1;
          e.gait += (sign * d) / this.strideAt(d / step);
        }
        e.vx = dx / step;
        e.vy = dy / step;
      }
    }
    this.frames = count;
  }

  /** The velocity at a time (frames, with the fraction): through the moves' velocities, each at the middle of its move. */
  private velocityAt(player: number, time: number): { vx: number; vy: number } {
    // the move into frame k is at k - 0.5; held before the first and after the last
    const u = Math.max(0, time + 0.5);
    const last = this.frames - 1;
    const k = Math.min(Math.floor(u), last);
    const j = Math.min(k + 1, last);
    const f = k === last ? 0 : u - Math.floor(u);
    const a = this.entry(k, player);
    const b = this.entry(j, player);
    return { vx: a.vx + (b.vx - a.vx) * f, vy: a.vy + (b.vy - a.vy) * f };
  }

  /** The body direction at a time (degree, unwrapped): in a line between the frames. */
  private headingAt(player: number, time: number): number {
    const last = this.frames - 1;
    const t = Math.min(last, Math.max(0, time));
    const j = Math.min(Math.floor(t), last);
    const a = this.entry(j, player);
    if (j === last) return a.heading;
    return a.heading + (this.entry(j + 1, player).heading - a.heading) * (t - j);
  }

  /** The body direction summed from the first frame to a time (degree * cycle). */
  private areaAt(player: number, time: number): number {
    const last = this.frames - 1;
    const t = Math.min(last, Math.max(0, time));
    const j = Math.min(Math.floor(t), last);
    const a = this.entry(j, player);
    if (j === last) return a.area;
    // the heading in a line between the frames, summed to the time
    const f = t - j;
    return a.area + f * a.heading + 0.5 * f * f * (this.entry(j + 1, player).heading - a.heading);
  }

  /** The legs' direction at a time: the body direction averaged over TURN_LAG cycles before, from when they last started (degree). */
  private legsAt(player: number, time: number): number {
    const last = this.frames - 1;
    const t = Math.min(last, Math.max(0, time));
    // from when the legs last started following the body (the frame at or after the time)
    const at = Math.min(Math.ceil(t), last);
    const from = Math.max(t - TURN_LAG, this.entry(at, player).start, 0);
    if (t - from < 1e-6) return this.headingAt(player, t);
    return (this.areaAt(player, t) - this.areaAt(player, from)) / (t - from);
  }

  /**
   * How a player moves at a time between two frames.
   * @param player its index in the frame's players (0-21)
   * @param index the frame drawn
   * @param next whether it moves toward the next frame (false: at the frame)
   * @param alpha the fraction of the way to the next frame
   */
  motion(player: number, index: number, next: boolean, alpha: number): FigureMotion {
    if (index < 0 || index >= this.frames || player < 0 || player >= PLAYERS) {
      return STILL;
    }
    // not moving toward a next frame: at the frame
    const a = next && index + 1 < this.frames ? Math.min(1, Math.max(0, alpha)) : 0;
    const now = this.entry(index, player);
    const after = a > 0 ? this.entry(index + 1, player) : now;
    const time = index + a;
    const v = this.velocityAt(player, time);
    // the change of the velocity over the cycles around, for the figure's lean
    const back = this.velocityAt(player, time - ACCELERATION_SPAN);
    const ahead = this.velocityAt(player, time + ACCELERATION_SPAN);
    const span = 2 * ACCELERATION_SPAN * Math.max(1e-3, this.step);
    // the legs following the body direction: the steps taken as they turn,
    // how far behind the body they are, and how fast they turn
    const late = Math.min(time + TURN_SPAN, this.frames - 1);
    const early = Math.max(time - TURN_SPAN, 0);
    const turnRate =
      late > early
        ? (this.legsAt(player, late) - this.legsAt(player, early)) /
          ((late - early) * Math.max(1e-3, this.step))
        : 0;
    return {
      gait: now.gait + (after.gait - now.gait) * a,
      vx: v.vx,
      vy: v.vy,
      ax: (ahead.vx - back.vx) / span,
      ay: (ahead.vy - back.vy) / span,
      steps: now.steps + (after.steps - now.steps) * a,
      lag: this.headingAt(player, time) - this.legsAt(player, time),
      turnRate,
    };
  }
}

const tables = new WeakMap<GameStore, GaitTable>();

/**
 * The gait table of `store` for these ways and step, extended to its last
 * frame (a live game grows); made again for other ways or another step
 * (the speeds, and so the strides, are by the step).
 */
export function gaitTableOf(
  store: GameStore,
  ways: GaitWays | readonly GaitStride[],
  step: number,
): GaitTable {
  const w = ways instanceof GaitWays ? ways : GaitWays.forward(ways);
  let t = tables.get(store);
  if (!t || !t.ways.equals(w) || t.step !== step) {
    t = new GaitTable(w, step);
    tables.set(store, t);
  }
  t.update(store);
  return t;
}
