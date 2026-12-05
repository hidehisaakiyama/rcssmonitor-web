// How far each player has walked by each frame, in cycles of the gait, and
// how it moves (docs/plan/2026-12-05-00_figure-motion.md 4.1): rcssmonitor's
// GaitTable (src/view3d/gait_table), read from the frames of the log once
// and kept, so that a figure's legs are where the log says whenever the
// frame is drawn (paused, stepped back, jumped to), and the clips of
// walking and running go on together, at one phase.
//
// A cycle of the gait is as long as the stride at the player's speed
// (strideAt(): the strides of the clips, between their speeds), so that
// the feet on the ground do not slide. Going backward (away from the body
// direction) takes the cycles back, so that the clips play backward. A move
// farther than TELEPORT in a cycle (a free kick's placing, a substitution)
// is not walked. The strides are of a figure of a person's height; a taller
// figure takes longer strides, and so fewer cycles (figure-motion.ts).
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

const PLAYERS = 2 * MAX_PLAYER;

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

/** How a figure moves at the time drawn, from the log: so that it is posed from the frame and the fraction to the next one only. */
export interface FigureMotion {
  /** The gait's cycles walked by the time drawn, for a figure of a person's height (fewer when going backward). */
  readonly gait: number;
  /** The velocity on the field (m/s), through the moves around. */
  readonly vx: number;
  readonly vy: number;
  /** The acceleration on the field (m/s^2), over the cycles around. */
  readonly ax: number;
  readonly ay: number;
}

export const STILL: FigureMotion = { gait: 0, vx: 0, vy: 0, ax: 0, ay: 0 };

/** A player at a frame. */
interface Entry {
  /** Cycles walked by the frame. */
  gait: number;
  /** The velocity of the move from the frame before (m/s). */
  vx: number;
  vy: number;
}

export class GaitTable {
  private readonly entries: Entry[] = [];
  private frames = 0;

  constructor(
    readonly strides: readonly GaitStride[],
    /** The simulation step (s). */
    readonly step: number,
  ) {}

  /** The number of the frames walked. */
  get frameCount(): number {
    return this.frames;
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
      const now = store.frame(i);
      const before = i > 0 ? store.frame(i - 1) : undefined;
      for (let k = 0; k < PLAYERS; ++k) {
        if (i === 0) {
          // the players out of step with each other from the start
          this.entries[k] = { gait: k * 0.29, vx: 0, vy: 0 };
          continue;
        }
        const e: Entry = { gait: this.entry(i - 1, k).gait, vx: 0, vy: 0 };
        this.entries[i * PLAYERS + k] = e;
        const a = before?.players[k];
        const b = now?.players[k];
        if (!a || !b || !isAlive(a) || !isAlive(b)) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < 1e-4 || d >= TELEPORT) continue;
        // backward: away from the body direction, the cycles taken back
        const toward = Math.atan2(dy, dx) - a.body * DEG2RAD;
        const sign = Math.cos(toward) < 0 ? -1 : 1;
        e.gait += (sign * d) / strideAt(this.strides, d / step);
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
    const from = this.entry(index, player).gait;
    const to = a > 0 ? this.entry(index + 1, player).gait : from;
    const time = index + a;
    const v = this.velocityAt(player, time);
    // the change of the velocity over the cycles around, for the figure's lean
    const back = this.velocityAt(player, time - ACCELERATION_SPAN);
    const ahead = this.velocityAt(player, time + ACCELERATION_SPAN);
    const span = 2 * ACCELERATION_SPAN * Math.max(1e-3, this.step);
    return {
      gait: from + (to - from) * a,
      vx: v.vx,
      vy: v.vy,
      ax: (ahead.vx - back.vx) / span,
      ay: (ahead.vy - back.vy) / span,
    };
  }
}

const tables = new WeakMap<GameStore, GaitTable>();

/**
 * The gait table of `store` for these strides and step, extended to its
 * last frame (a live game grows); made again for other strides or another
 * step (the speeds, and so the strides, are by the step).
 */
export function gaitTableOf(
  store: GameStore,
  strides: readonly GaitStride[],
  step: number,
): GaitTable {
  let t = tables.get(store);
  if (!t || t.strides !== strides || t.step !== step) {
    t = new GaitTable(strides, step);
    tables.set(store, t);
  }
  t.update(store);
  return t;
}
