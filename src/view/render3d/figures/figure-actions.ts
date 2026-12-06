// What a player does besides walking at a time between two frames
// (docs/plan/2026-12-05-00_figure-motion.md 4.2): rcssmonitor's
// FigureActionLog (src/view3d/figure_actions), read from the state bits of
// the frames around it: the kick, the tackle, being down after a foul, the
// goalie's catch, and from the player drawn the neck and the pointing arm.
// Only from the frames, so that a frame looks the same however it is
// reached.
//
// An action's moment is when it meets the ball: rcssserver runs the
// commands of a cycle before it moves the ball, so the frame with the bit
// already has the ball moved, and the foot met it at the frame before. The
// figure starts its action that much (the lead) before the moment, so it
// looks two frames ahead; live, the 3D view is drawn two cycles behind the
// newest frame (live-delay.ts LIVE_DELAY), so the frames ahead are there.
// A run of frames with a bit is one action: a tackle and a foul last as
// long as the server holds the player, and the kicks of the cycles in a
// row (holding the ball, kicking it faster in steps) are one kick, at the
// one that sent the ball fastest. Of the actions around, the latest one
// begun is taken, while it has not ended.
import { PITCH, PlayerStateBit, Side } from '../../../core/constants';
import type { Frame, PlayerState } from '../../../core/frame';
import type { GameStore } from '../../../core/game-store';
import { DEG2RAD, RAD2DEG } from '../../../core/geometry';
import type { BallFlight } from '../ball-flight';

/** How hard and where a kick goes, which decides how a figure swings. */
export enum KickKind {
  /** A touch: holding or dribbling the ball. */
  Tap,
  /** A pass, with the side of the foot. */
  Pass,
  /** Hard toward the opponents' goal. */
  Shot,
}

/** A kick of a figure around the time drawn. */
export interface FigureKick {
  /** Cycles from the foot meeting the ball (negative before it). */
  readonly phase: number;
  readonly kind: KickKind;
  /** With the right foot: the ball on the right of the body. */
  readonly right: boolean;
  /** Where the ball goes, from the body direction (degree, to the right positive). */
  readonly way: number;
  /** Where the ball was at the moment, on the field (m). */
  readonly ballX: number;
  readonly ballY: number;
  /** The way the ball goes, on the field (unit). */
  readonly dirX: number;
  readonly dirY: number;
  /** The ball as drawn (m): the foot meets its back. */
  readonly ballRadius: number;
}

/** An action that lasts as long as a state bit of the player does (a tackle, being down after a foul). */
export interface FigureRun {
  /** Cycles from the action's moment (the cycle before the bit's first frame). */
  readonly phase: number;
  /** How many cycles the bit lasted after its first frame. */
  readonly last: number;
}

/** A goalie's catch around the time drawn. */
export interface FigureCatch {
  /** Cycles from the ball coming into the hands. */
  readonly phase: number;
  /** How many cycles the hands keep the ball up (catch_ban_cycle). */
  readonly hold: number;
  /** Where the ball was, from the body direction (degree). */
  readonly way: number;
  /** How far to the right of the body the ball was (m; left: negative). */
  readonly side: number;
  /** How high the ball was (m; 0 in the logs of today's server, which has no height). */
  readonly height: number;
}

/** What a figure does at the time drawn besides walking. */
export interface FigureActions {
  /** The head's angle from the body (degree). */
  readonly neck: number;
  /** Pointing with an arm (pointto): where, from the body direction (degree), and how far (m). */
  readonly point: { readonly way: number; readonly distance: number } | null;
  readonly kick: FigureKick | null;
  readonly tackle: FigureRun | null;
  /** Down after a foul by an opponent. */
  readonly fouled: FigureRun | null;
  readonly caught: FigureCatch | null;
}

export const NO_ACTIONS: FigureActions = {
  neck: 0,
  point: null,
  kick: null,
  tackle: null,
  fouled: null,
  caught: null,
};

/** Cycles before a kick's moment that the figure starts to swing, and after it that it ends, by KickKind. */
export const KICK_LEAD = [0.6, 0.9, 1.0] as const;
export const KICK_TAIL = [0.8, 1.3, 1.5] as const;
/** The ball's speed after a kick (m per cycle) from which it is a pass, and a shot (toward the goal). */
export const PASS_SPEED = 1.0;
export const SHOT_SPEED = 2.0;
/** A shot goes toward the goal from at most this far (m), and passes the post by at most SHOT_MARGIN (m). */
export const SHOT_RANGE = 45.0;
export const SHOT_MARGIN = 2.0;
/** Cycles before a tackle's moment that the figure starts to slide, and after the bit's last cycle that it is up again. */
export const TACKLE_LEAD = 0.6;
export const TACKLE_TAIL = 2.5;
/** Cycles after a foul's moment that the fouled figure starts to fall (once the tackler has slid in), how long it falls, and after the bit's last cycle that it is up again. */
export const FOULED_START = 1.0;
export const FOULED_FALL = 0.8;
export const FOULED_TAIL = 2.8;
/** Cycles before a catch that the hands go up, and after they keep the ball that they are down again. */
export const CATCH_LEAD = 1.0;
export const CATCH_TAIL = 2.0;
/** Frames looked at around the frame drawn. */
export const LOOK_AHEAD = 2;
export const LOOK_BACK = 16;
/** Frames of a run of a bit looked through at most, longer than the server holds any. */
export const MAX_RUN = 50;

/** Frames with a bit, from first to last. */
interface Run {
  readonly first: number;
  readonly last: number;
}

/** Degrees in [-180, 180] (as std::remainder). */
function normalize(degree: number): number {
  return degree - 360 * Math.round(degree / 360);
}

/** The frames around the time drawn, and a player's bits in them. */
class Frames {
  constructor(
    private readonly store: GameStore,
    private readonly index: number,
  ) {}

  frame(i: number): Frame | undefined {
    return this.store.frame(i);
  }

  player(i: number): PlayerState | undefined {
    return this.store.frame(i)?.players[this.index];
  }

  /** (A player not connected has no bits.) */
  has(i: number, bit: number): boolean {
    return i >= 0 && i < this.store.frameCount && ((this.player(i)?.state ?? 0) & bit) !== 0;
  }

  /** The runs of a bit near frame f, the latest first: those with a frame from f - LOOK_BACK to f + LOOK_AHEAD. */
  runs(f: number, bit: number): Run[] {
    const found: Run[] = [];
    const count = this.store.frameCount;
    if (count === 0) return found;
    const top = Math.min(f + LOOK_AHEAD, count - 1);
    const bottom = Math.max(0, f - LOOK_BACK);
    for (let j = top + 1; j > bottom;) {
      --j;
      if (!this.has(j, bit)) continue;
      let first = j;
      let last = j;
      while (first > 0 && j - first < MAX_RUN && this.has(first - 1, bit)) --first;
      while (last - first < MAX_RUN && this.has(last + 1, bit)) ++last;
      found.push({ first, last });
      j = first;
    }
    return found;
  }

  /**
   * The ball's move into frame i: its velocity after the move (decayed
   * once), the way and a speed near the kick's. The logs that the web
   * version reads (text v4 to v6, JSON) all have it, where rcssmonitor
   * falls back on the positions.
   */
  ballMove(i: number): { dx: number; dy: number } {
    const b = this.frame(i)?.ball;
    return { dx: b?.vx ?? 0, dy: b?.vy ?? 0 };
  }

  /** Where the ball is at frame i, from the player at frame i, turned to its body direction: x ahead, y to its right. */
  ballFromPlayer(i: number): { ahead: number; right: number } {
    const f = this.frame(i);
    const p = this.player(i);
    if (!f || !p) return { ahead: 0, right: 0 };
    const dx = f.ball.x - p.x;
    const dy = f.ball.y - p.y;
    const rad = p.body * DEG2RAD;
    return {
      ahead: dx * Math.cos(rad) + dy * Math.sin(rad),
      right: -dx * Math.sin(rad) + dy * Math.cos(rad),
    };
  }
}

/** A kick from a run of frames with the kick bit: at the frame that sent the ball fastest; its phase the moment's frame. */
function kickOf(frames: Frames, run: Run, goalWidth: number, ballRadius: number): FigureKick {
  let strongest = run.first;
  let speed = -1;
  let dx = 0;
  let dy = 0;
  for (let k = run.first; k <= run.last; ++k) {
    const m = frames.ballMove(k);
    const s = Math.hypot(m.dx, m.dy);
    if (s >= speed) {
      // the later one if as fast
      strongest = k;
      speed = s;
      dx = m.dx;
      dy = m.dy;
    }
  }
  // before the kick, where the ball was: the foot on its side
  const before = strongest > 0 ? strongest - 1 : 0;
  const p = frames.player(before);
  const body = p?.body ?? 0;
  const { right } = frames.ballFromPlayer(before);
  const ball = frames.frame(before)?.ball;
  // where the foot meets the ball, and the way it sends it (not moved: ahead of the body)
  const moved = speed > 1e-4;
  let kind = speed < PASS_SPEED ? KickKind.Tap : KickKind.Pass;
  if (speed >= SHOT_SPEED && p) {
    // toward the opponents' goal: the left team attacks +x
    const b = frames.frame(strongest)?.ball;
    const half = PITCH.length / 2;
    const goalX = p.side === Side.Left ? half : -half;
    const toGoal = goalX - (b?.x ?? 0);
    if (dx * toGoal > 0 && Math.abs(toGoal) <= SHOT_RANGE) {
      const y = (b?.y ?? 0) + (dy / dx) * toGoal;
      if (Math.abs(y) <= goalWidth * 0.5 + SHOT_MARGIN) {
        kind = KickKind.Shot;
      }
    }
  }
  return {
    phase: strongest - 1,
    kind,
    right: right >= 0,
    way: moved ? normalize(Math.atan2(dy, dx) * RAD2DEG - body) : 0,
    ballX: ball?.x ?? 0,
    ballY: ball?.y ?? 0,
    dirX: moved ? dx / speed : Math.cos(body * DEG2RAD),
    dirY: moved ? dy / speed : Math.sin(body * DEG2RAD),
    ballRadius,
  };
}

/** What the reading needs of the game besides the frames. */
export interface ActionContext {
  /** catch_ban_cycle: how long the hands keep the ball (5 if not told). */
  readonly catchBanCycle: number;
  readonly goalWidth: number;
  /** The radius of the ball as drawn (m), where a kicking foot meets it. */
  readonly ballRadius: number;
  /** The ball flying in the air, virtually (ball-flight.ts), if it does: the height of a catch. */
  readonly flight?: BallFlight | null;
}

/**
 * What a player does at a time between two frames (rcssmonitor's
 * FigureActionLog::read()).
 * @param player its index in the frame's players (0-21)
 * @param index the frame drawn
 * @param next whether it moves toward the next frame (false: at the frame)
 * @param alpha the fraction of the way to the next frame
 * @param drawn the player as drawn (interpolated): the neck and the arm
 */
export function readActions(
  store: GameStore | null,
  player: number,
  index: number,
  next: boolean,
  alpha: number,
  drawn: PlayerState,
  context: ActionContext,
): FigureActions {
  const point = drawn.point
    ? {
        distance: Math.hypot(drawn.point.x - drawn.x, drawn.point.y - drawn.y),
        way: normalize(
          Math.atan2(drawn.point.y - drawn.y, drawn.point.x - drawn.x) * RAD2DEG - drawn.body,
        ),
      }
    : null;
  const actions = { ...NO_ACTIONS, neck: drawn.neck, point };
  if (!store || index < 0 || index >= store.frameCount || player < 0 || player >= 22) {
    return actions;
  }
  const log = new Frames(store, player);
  const t = index + (next ? alpha : 0);
  const B = PlayerStateBit;

  // the kick: the latest begun
  let kick: FigureKick | null = null;
  for (const run of log.runs(index, B.Kick | B.KickFault)) {
    const k = kickOf(log, run, context.goalWidth, context.ballRadius);
    const phase = t - k.phase;
    if (phase < -KICK_LEAD[k.kind]) continue; // not yet: an earlier one
    if (phase <= KICK_TAIL[k.kind]) {
      kick = { ...k, phase };
    }
    break;
  }

  // a run of a bit from its moment, the frame before its first one, begun
  // at the phase begin (negative: before the moment)
  const runOf = (bit: number, begin: number, tail: number): FigureRun | null => {
    for (const run of log.runs(index, bit)) {
      const phase = t - (run.first - 1);
      const last = run.last - run.first;
      if (phase < begin) continue;
      return phase <= last + tail ? { phase, last } : null;
    }
    return null;
  };
  const tackle = runOf(B.Tackle | B.TackleFault, -TACKLE_LEAD, TACKLE_TAIL);
  // the fouled one falls after the tackler slid in: the bit comes with the tackle's
  const fouled = runOf(B.FoulCharged, FOULED_START, FOULED_TAIL);

  // the catch: the hands keep the ball up for catch_ban_cycle
  const hold = context.catchBanCycle > 0 ? context.catchBanCycle : 5;
  let caught: FigureCatch | null = null;
  for (const run of log.runs(index, B.Catch | B.CatchFault)) {
    const phase = t - (run.first - 1);
    if (phase < -CATCH_LEAD) continue;
    if (phase <= hold + CATCH_TAIL) {
      // where the ball came from: the frame before
      const before = run.first > 0 ? run.first - 1 : 0;
      const { ahead, right } = log.ballFromPlayer(before);
      // (in the air, virtually, with the option ball_flight_3d)
      const flight = context.flight;
      const height = flight?.active
        ? flight.heightAtFrame(before)
        : (log.frame(before)?.ball.z ?? 0);
      caught = {
        phase,
        hold,
        side: right,
        height,
        way: Math.hypot(ahead, right) > 1e-4 ? Math.atan2(right, ahead) * RAD2DEG : 0,
      };
    }
    break;
  }
  return { ...actions, kick, tackle, fouled, caught };
}
