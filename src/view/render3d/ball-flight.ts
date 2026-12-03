// The ball flying in the air, virtually, in the replay of a log of today's
// 2D server, which has no height (rcssmonitor's src/view3d/ball_flight_3d.cpp,
// BallFlight; docs/plan/2026-12-03-01_ball-flight-live-delay.md 4.1, W7).
// No three.js here: the unit tests check it with rcssmonitor's scenes.
//
// The ball's way on the ground is the log's; only its height is added. The
// log is cut into segments at the touches: a kick, a tackle or a catch (at
// the moment of the touch, the frame before its bit), the ball hitting a
// player (the player's BALL_COLLIDE bit, at its frame: the server resolves
// the collisions after the move), a change of the ball's velocity that its
// decay does not explain (a post, which has no bit), a play mode change and
// a jump (a placement), and where a kick's ball almost stops.
//
// A segment from a kick is lofted when the log gives a reason, as a real
// player would loft it: the ball fast and going far (a long ball), a set
// piece (a corner kick, a goal kick), a cross from a wing into the penalty
// area, a shot (a little), or opponents near the ball's way that did not
// touch it (it went over them). Some of the long ones land halfway and
// bounce on to the receiver, the others fly to it. A fast kick without a
// reason goes a little up (a lift). Which, and how high, varies from kick to
// kick by its time and its kicker (variety()), not at random: the same every
// time. The upward speed at the kick is the one, among those that meet the
// segment's constraints, whose highest point is nearest the one preferred:
// - at the next touch, no higher than the toucher reaches;
// - under the crossbar where it crosses the goal line between the posts;
// - over the head of each opponent it went past.
// Without one, it stays on the ground. A segment starts at the height the
// one before ended at (a volley), except after a placement.
//
// It is found from the frames alone, so that a paused, stepped or rewound
// view shows the ball at the same height. Not for a live game as it comes
// (the next touch is not known yet), but for the delayed live view (Live
// Delay; 4.3): drawn some seconds behind, most segments have ended before
// they are drawn; one that the view enters before its end is known stays on
// the ground for good (grounded), so that the ball does not rise when its
// end comes. Not when the log has heights of its own (a 2.5D server).
//
// The idea comes from Hatakeyama et al., a log visualization system for
// soccer analysis, JSAI SIG technical report SAI-047, 2024 (in Japanese),
// https://doi.org/10.11517/jsaisigtwo.2023.SAI-047_05. Which kicks fly and
// how high are rcssmonitor's own.
//
// rcssmonitor keeps the positions, the heights and the upward speeds in
// 32-bit floats; so does this (f32), so that the same log gives the same
// upward speeds, picked among 1,500 by comparing floats.
import { PlayerStateBit, PlayMode, Side } from '../../core/constants';
import type { BallState, Frame, PlayerState } from '../../core/frame';
import type { GameStore } from '../../core/game-store';
import type { ServerParam } from '../../core/params';

const f32 = Math.fround;

/** What starts or ends a segment. */
export type Touch =
  /** The start or the end of the log. */
  | 'none'
  | 'kick'
  | 'tackle'
  | 'catch'
  /** The ball hit a player's body (its bit) or a post (a change of velocity without a touch). */
  | 'collision'
  /** A play mode change or a jump: the ball placed. */
  | 'playMode'
  /** No touch: a kick's ball almost stopped (stopCycles()). */
  | 'stop';

/** Why a kick was lofted. */
export type Loft =
  | 'none'
  | 'longBall'
  | 'setPiece'
  | 'cross'
  | 'shot'
  /** Over opponents. */
  | 'lane'
  /** A little up, without a reason to loft. */
  | 'lift';

/** The ball from a touch to the next one. */
export interface FlightSegment {
  /** The frame of the touch (its moment: the ball leaves after it). */
  readonly first: number;
  /** The frame of the next touch (or the last frame). */
  readonly last: number;
  readonly start: Touch;
  readonly end: Touch;
  readonly loft: Loft;
  /** The height at first (m). */
  readonly h0: number;
  /** The upward speed at first (m/cycle). */
  readonly v: number;
  /** A long one landing halfway (MIN_LANDING to MAX_LANDING of the way in time), bouncing on. */
  readonly bounce: boolean;
  /** The highest the ball may be at last (m; the next toucher's reach); negative: anywhere. */
  readonly reach: number;
  /** Live, the view entered it before its end was known: not lofted (groundDrawn()). */
  readonly grounded: boolean;
}

type Segment = { -readonly [K in keyof FlightSegment]: FlightSegment[K] };

const newSegment = (): Segment => ({
  first: 0,
  last: 0,
  start: 'none',
  end: 'none',
  loft: 'none',
  h0: 0,
  v: 0,
  bounce: false,
  reach: 0,
  grounded: false,
});

/** A frame's game time, the key of a segment grounded live. */
const timeKey = (f: Frame) => `${f.time}/${f.stime}`;

/** The upward speeds tried for a lofted kick, from 0 to the one reaching CEILING (fine: a window of speeds meeting the constraints may be narrow). */
const SPEED_STEPS = 1500;
/** A change of the ball's move (m/cycle) beyond its decay larger than this, of its speed and more, is a collision (ball_rand makes some). */
const COLLISION_SHARE = f32(0.2);
const COLLISION_MIN = f32(0.08);
/** The opponents near the ball's way are looked for from this many cycles after the kick to this many before the next touch. */
const LANE_MARGIN = 3;
/** A cross: from a wing (|y| at least this) in the attacking third (x at least this, toward the goal attacked)... */
const CROSS_FROM_X = 25;
const CROSS_FROM_Y = 18;
/** ...into the penalty area. */
const CROSS_TO_X = 36;
const CROSS_TO_Y = 20;
/** The pitch and the goal (rcssmonitor's Options). */
const PITCH_HALF_LENGTH = 52.5;
const GOAL_WIDTH = 14.02;
const GOAL_HALF_WIDTH = GOAL_WIDTH * 0.5;
/** Farther than the ball can go in a cycle (interpolate.ts MAX_BALL_STEP): placed. */
const MAX_BALL_STEP = 4;
const PLAYERS = 22;
/**
 * scan(): with more frames, the frames looked at again before the first
 * added (one would do: the last one's touch needs the frame after it).
 */
const SCAN_AGAIN = 3;

const KICK_BITS = PlayerStateBit.Kick | PlayerStateBit.KickFault;
const CATCH_BITS = PlayerStateBit.Catch | PlayerStateBit.CatchFault;
const TACKLE_BITS = PlayerStateBit.Tackle | PlayerStateBit.TackleFault;

/** The distance on the ground between two balls, in floats as rcssmonitor's. */
function distance(a: BallState, b: BallState): number {
  return f32(Math.hypot(f32(f32(b.x) - f32(a.x)), f32(f32(b.y) - f32(a.y))));
}

/** A player in a frame, alive (in the show). */
function alive(f: Frame, p: number): PlayerState | undefined {
  const pl = f.players[p];
  return pl && pl.state !== 0 ? pl : undefined;
}

/**
 * The ball flying in the air, virtually, for the frames of a log: its
 * segments and their heights, found again only when the frames change
 * (other frames, more frames, other parameters).
 */
export class BallFlight {
  /** Gravity (m/s^2). */
  static readonly GRAVITY = 9.8;
  /** How fast the ball goes up after a bounce, of how fast it came down. */
  static readonly RESTITUTION = f32(0.6);
  /** A bounce lower than this (m) is rolling. */
  static readonly MIN_BOUNCE = f32(0.02);

  /** A kick at least this fast (m/cycle) may be lofted... */
  static readonly LOFT_SPEED = f32(1.5);
  /** ...going at least this far (m) to the next touch. */
  static readonly MIN_LOFT_DISTANCE = f32(10);
  /** A kick going this far (m) is a long ball, lofted (about a tenth of the fast kicks in a game). */
  static readonly LONG_BALL = f32(20);
  /** A shot: from this far (m), toward the goal (ending at its line, near the posts, or in a goalie's hands). */
  static readonly SHOT_FROM = f32(12);
  static readonly SHOT_NEAR_POST = f32(4);
  /** A shot's highest point preferred: this much of its distance, within MIN_SHOT_APEX and MAX_SHOT_APEX. */
  static readonly SHOT_APEX_PER_DISTANCE = f32(0.06);
  static readonly MIN_SHOT_APEX = f32(0.8);
  static readonly MAX_SHOT_APEX = f32(2);
  /** A goal kick going this far (m) is lofted. */
  static readonly GOAL_KICK_LOFT = f32(20);
  /** An opponent this near (m) the ball's way that did not touch it: the ball went over it. */
  static readonly LANE_REACH = f32(2.5);
  /** Over an opponent's head (m). */
  static readonly HEAD_CLEAR = f32(2);

  /** The highest the next toucher reaches (m): a foot, a sliding tackle, a goalkeeper's hands, a body. */
  static readonly FOOT_REACH = f32(0.5);
  static readonly TACKLE_REACH = f32(0.3);
  static readonly CATCH_REACH = f32(2.3);
  static readonly BODY_REACH = f32(1.8);
  /** A collision followed by a kick, a tackle or a catch within this many cycles: a trap, the ball stopped by a foot. */
  static readonly TRAP_CYCLES = 3;
  /** The crossbar's height (m), the goal's. */
  static readonly CROSSBAR = f32(2.44);

  /** The highest point preferred for a lofted kick: this much of its distance, within MIN_APEX and MAX_APEX. */
  static readonly APEX_PER_DISTANCE = f32(0.1);
  static readonly MIN_APEX = f32(1.5);
  static readonly MAX_APEX = f32(8);
  /** The highest point considered (m). */
  static readonly CEILING = f32(12);

  /** Of the long ones (a long ball, a set piece, a cross), so many land halfway and bounce on. */
  static readonly BOUNCE_SHARE = 0.6;
  /** Where they land first, of the time to the next touch. */
  static readonly MIN_LANDING = 0.5;
  static readonly MAX_LANDING = 0.75;
  /** A kick at least this fast (m/cycle), going at least this far (m), without a reason to loft: a lift. */
  static readonly LIFT_SPEED = f32(1.2);
  static readonly LIFT_DISTANCE = f32(6);
  /** A lift's highest point (m). */
  static readonly MIN_LIFT = f32(0.2);
  static readonly MAX_LIFT = f32(0.7);

  private segmentList: Segment[] = [];
  /** More frames of the same: the segments before, whose heights are kept where they are the same. */
  private previous: Segment[] = [];
  /** By frame: the segment it starts or is in. */
  private segmentOf: number[] = [];
  /** By frame: the ball placed there (a play mode change, a jump). */
  private placed: boolean[] = [];
  /** Live: the segments grounded, by the time and the stopped time of their first frames. */
  private readonly grounded = new Set<string>();
  /** scan(): by frame, the touches before the stop cuts, and the ball placed; of how many frames. */
  private scannedTouch: Touch[] = [];
  private scannedPlaced: boolean[] = [];
  private scannedCount = 0;
  /** scan(): a frame with a height of its own seen (a 2.5D server). */
  private scannedHeights = false;
  private frameCount = 0;
  /** The first and the last frame read, to see that they are the same. */
  private front: Frame | undefined;
  private back: Frame | undefined;
  /** m/cycle^2 */
  private g = 0;
  private decay = 0;
  private radius = 0;
  private goalWidth = 0;
  /** m */
  private kickable = 0;
  private activeValue = false;

  /**
   * The cycles from a kick until the ball almost stops: until it rolls no
   * farther than the kickable distance, its speed decaying by `decay` a
   * cycle (6.2 s from ball_speed_max 3.0 with the default parameters).
   * @param speed the ball's move in the cycle after the kick (m)
   * @param kickable player_size + kickable_margin + ball_size (m)
   * @returns 0 if it is already that slow
   */
  static stopCycles(speed: number, decay: number, kickable: number): number {
    if (decay <= 0 || decay >= 1 || kickable <= 0) {
      return 0;
    }
    const slow = kickable * (1 - decay); // rolling no farther than kickable
    if (!(speed > slow)) {
      return 0;
    }
    return Math.ceil(Math.log(slow / speed) / Math.log(decay) - 1e-9);
  }

  /** The kickable distance of the parameters (player_size + kickable_margin + ball_size; the defaults if not given). */
  static kickableDistance(sp: ServerParam): number {
    return (
      (sp.player_size > 0 ? sp.player_size : 0.3) +
      (sp.kickable_margin > 0 ? sp.kickable_margin : 0.7) +
      (sp.ball_size > 0 ? sp.ball_size : 0.085)
    );
  }

  /**
   * A number from 0 to 1 that varies from kick to kick, by its time and its
   * kicker: which way and how high a kick flies (not at random, so that a
   * frame looks the same every time). A hash of the kick, mixed as
   * MurmurHash3's finalizer, in 32-bit unsigned integers as rcssmonitor's.
   * @param time the game's time of the kick (cycle)
   * @param stime the stopped time
   * @param kicker the kicker's index in the show (0-21)
   * @param which another number for the same kick (0, 1, ...)
   */
  static variety(time: number, stime: number, kicker: number, which: number): number {
    let h =
      (Math.imul(time >>> 0, 0x9e3779b1) ^
        Math.imul(stime >>> 0, 0x85ebca77) ^
        Math.imul((kicker + 1) >>> 0, 0xc2b2ae3d) ^
        Math.imul((which + 1) >>> 0, 0x27d4eb2f)) >>>
      0;
    h = (h ^ (h >>> 16)) >>> 0;
    h = Math.imul(h, 0x85ebca6b) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    return (h & 0xffffff) / 0x1000000;
  }

  /**
   * The height of a segment's ball `t` cycles after its first frame: the
   * flight from h0 with the upward speed v, then the bounces (each
   * RESTITUTION times as fast up), then rolling. Never under the ground.
   * @param g gravity (m/cycle^2)
   */
  static height(s: Pick<FlightSegment, 'h0' | 'v'>, t: number, g: number): number {
    if (t <= 0) {
      return s.h0;
    }
    if (s.h0 <= 0 && s.v <= 0) {
      return 0;
    }
    // The first flight, from h0 up at v, down to the ground.
    const land = Math.sqrt(s.v * s.v + 2 * g * s.h0); // how fast it comes down
    let tau = (s.v + land) / g;
    if (t <= tau) {
      return f32(Math.max(0, s.h0 + s.v * t - 0.5 * g * t * t));
    }
    // The bounces, each RESTITUTION times as fast up, then rolling.
    let rest = t - tau;
    let w = BallFlight.RESTITUTION * land;
    while ((w * w) / (2 * g) >= BallFlight.MIN_BOUNCE) {
      tau = (2 * w) / g;
      if (rest <= tau) {
        return f32(Math.max(0, w * rest - 0.5 * g * rest * rest));
      }
      rest -= tau;
      w *= BallFlight.RESTITUTION;
    }
    return 0;
  }

  /** The heights are there: frames without heights of their own. */
  get active(): boolean {
    return this.activeValue;
  }

  get segments(): readonly FlightSegment[] {
    return this.segmentList;
  }

  /**
   * Finds the segments and their heights for the frames, again only when
   * they changed (other frames, more frames, other parameters).
   * @param sp the server parameters (simulator_step, ball_decay, goal_width, the kickable distance)
   * @param ballRadius the ball as drawn (m): under the crossbar
   * @param liveDrawn the delayed live view: the frame drawn. The kick's
   *   segment it is in stays on the ground for good if its end is not
   *   known yet (decided()). Null for log replay
   *   (docs/plan/2026-12-03-01_ball-flight-live-delay.md 4.3, S3).
   */
  update(
    frames: readonly Frame[],
    sp: ServerParam,
    ballRadius: number,
    liveDrawn: number | null = null,
  ): void {
    const step = Math.max(1, sp.simulator_step) * 1e-3; // s
    const g = BallFlight.GRAVITY * step * step; // m/cycle^2
    const decay = sp.ball_decay > 0 ? sp.ball_decay : 0.94;
    const kickable = BallFlight.kickableDistance(sp);
    const radius = f32(ballRadius);
    const n = frames.length;
    const sameParams =
      g === this.g &&
      decay === this.decay &&
      radius === this.radius &&
      sp.goal_width === this.goalWidth &&
      kickable === this.kickable;
    if (
      n === this.frameCount &&
      (n === 0 || (frames[0] === this.front && frames[n - 1] === this.back)) &&
      sameParams
    ) {
      this.groundDrawn(frames, liveDrawn);
      return;
    }
    // Other frames (another log or game): the segments grounded live are
    // theirs. More frames of the same (live): kept, and the heights of the
    // segments that stay the same (all but the last few).
    const more = n > 0 && frames[0] === this.front && n > this.frameCount && sameParams;
    if (n === 0 || frames[0] !== this.front) {
      this.grounded.clear();
    }
    if (!more) {
      this.forgetScan();
    }
    const previous = more ? this.segmentList : [];
    this.reset();
    this.previous = previous;
    this.g = g;
    this.decay = decay;
    this.radius = radius;
    this.goalWidth = sp.goal_width;
    this.kickable = kickable;
    this.frameCount = n;
    this.front = frames[0];
    this.back = frames[n - 1];
    this.build(frames);
    this.previous = [];
    this.groundDrawn(frames, liveDrawn);
  }

  /** Forgets the frames, and the segments grounded live. */
  clear(): void {
    this.reset();
    this.forgetScan();
    this.grounded.clear();
  }

  /** Forgets what scan() kept: other frames, other parameters. */
  private forgetScan(): void {
    this.scannedTouch = [];
    this.scannedPlaced = [];
    this.scannedCount = 0;
    this.scannedHeights = false;
  }

  /**
   * A segment's end is known, and will not change with more frames: not the
   * last one, and if it ends at a collision, the touch that may follow it
   * soon (a trap: its reach) is known too.
   */
  decided(i: number): boolean {
    const s = this.segmentList[i];
    const after = this.segmentList[i + 1];
    if (!s || !after) {
      return false; // the last: its end not known yet
    }
    if (s.end !== 'collision') {
      return true;
    }
    // A collision followed soon by a touch is a trap, with the touch's reach
    // (build()): known when the segment after it has ended, or is too long.
    return i + 2 < this.segmentList.length || after.last - after.first > BallFlight.TRAP_CYCLES;
  }

  /**
   * Live: grounds the kick's segment drawn if its end is not known yet, and
   * finds the heights again (those before it stay the same). It stays on
   * the ground when its end comes, so that the ball does not rise then, and
   * when it is looked at again.
   */
  private groundDrawn(frames: readonly Frame[], liveDrawn: number | null): void {
    if (liveDrawn === null || !this.activeValue || liveDrawn < 0) {
      return;
    }
    const i = this.segmentOf[liveDrawn];
    const s = i === undefined ? undefined : this.segmentList[i];
    const first = s && frames[s.first];
    if (!s || !first || s.start !== 'kick' || s.grounded || this.decided(i ?? -1)) {
      return;
    }
    this.grounded.add(timeKey(first));
    // The heights again from it on (copies: heights() changes the segments).
    this.previous = this.segmentList.map((q) => ({ ...q }));
    this.heights(frames);
    this.previous = [];
  }

  /**
   * The height of the ball (m, its bottom above the ground) at a time
   * between two frames.
   * @param alpha the fraction of the way to the next one (0 where the view does not move the ball to it)
   * @returns 0 when not active
   */
  heightAt(index: number, alpha: number): number {
    if (!this.activeValue || index < 0 || index >= this.segmentOf.length) {
      return 0;
    }
    const s = this.segmentList[this.segmentOf[index] ?? 0];
    if (!s) {
      return 0;
    }
    const t = index - s.first + Math.max(0, Math.min(1, alpha));
    return BallFlight.height(s, t, this.g);
  }

  /** The height at a frame (the goalkeeper's catch, for W29). */
  heightAtFrame(index: number): number {
    return this.heightAt(index, 0);
  }

  private reset(): void {
    this.segmentList = [];
    this.segmentOf = [];
    this.placed = [];
    this.frameCount = 0;
    this.front = undefined;
    this.back = undefined;
    this.activeValue = false;
  }

  private build(frames: readonly Frame[]): void {
    const n = frames.length;
    if (n === 0) {
      return;
    }
    this.scan(frames);
    // A log with heights of its own (a 2.5D server): those are used.
    if (this.scannedHeights) {
      return;
    }
    this.activeValue = true;
    // The stop cuts below on a copy: they depend on how many frames there are.
    const touch = this.scannedTouch.slice();
    const placed = this.scannedPlaced;

    // A kick without a touch until the ball almost stops: its segment ends
    // there, the ball on the ground (reach 0).
    for (let k = 0; k + 1 < n; ++k) {
      if (touch[k] !== 'kick') {
        continue;
      }
      const m = BallFlight.stopCycles(
        distance((frames[k] as Frame).ball, (frames[k + 1] as Frame).ball),
        this.decay,
        this.kickable,
      );
      if (m === 0 || k + m >= n) {
        continue; // slow, or not stopped within the frames yet
      }
      let touched = false;
      for (let j = k + 1; j <= k + m && !touched; ++j) {
        touched = touch[j] !== 'none';
      }
      if (!touched) {
        touch[k + m] = 'stop';
      }
    }

    // The segments between the touches.
    let first = 0;
    for (let k = 1; k < n; ++k) {
      if (touch[k] === 'none' && k + 1 < n) {
        continue;
      }
      this.segmentList.push({
        ...newSegment(),
        first,
        last: k,
        start: touch[first] ?? 'none',
        end: touch[k] ?? 'none',
      });
      first = k;
    }
    if (this.segmentList.length === 0) {
      this.segmentList.push(newSegment()); // a single frame
    }

    // The highest the ball may be at the end of each: the next toucher's
    // reach. A collision followed soon by a kick, a tackle or a catch is a
    // trap (the ball stopped by a foot, or into the hands), not the ball
    // stopped high by the body and kicked a moment later.
    const reachOf = (t: Touch): number => {
      switch (t) {
        case 'kick':
          return BallFlight.FOOT_REACH;
        case 'tackle':
          return BallFlight.TACKLE_REACH;
        case 'catch':
          return BallFlight.CATCH_REACH;
        case 'collision':
          return BallFlight.BODY_REACH;
        case 'stop':
          return 0;
        default:
          return -1;
      }
    };
    this.segmentList.forEach((s, i) => {
      s.reach = reachOf(s.end);
      const after = this.segmentList[i + 1];
      if (
        s.end === 'collision' &&
        after &&
        after.last - after.first <= BallFlight.TRAP_CYCLES &&
        (after.end === 'kick' || after.end === 'tackle' || after.end === 'catch')
      ) {
        s.reach = reachOf(after.end);
      }
    });

    this.placed = placed;
    this.heights(frames);

    // The segment of each frame.
    this.segmentOf = new Array<number>(n).fill(0);
    this.segmentList.forEach((s, i) => {
      for (let f = s.first; f < s.last; ++f) {
        this.segmentOf[f] = i;
      }
    });
    this.segmentOf[n - 1] = this.segmentList.length - 1;
  }

  /**
   * The touches, the placements and the collisions of the frames (before the
   * stop cuts), kept from the last frames read: with more frames of the
   * same (live), only those added and the few before them are looked at
   * again. What a frame k gets depends only on the frames near it (a touch:
   * frames k and k + 1; a collision without a bit: frames k - 1 to k + 1),
   * so the result is the same as looking at them all
   * (docs/plan/2026-12-03-01_ball-flight-live-delay.md D9).
   */
  private scan(frames: readonly Frame[]): void {
    const n = frames.length;
    const old = this.scannedCount;
    for (let k = old; k < n; ++k) {
      if (((frames[k] as Frame).ball.z ?? 0) !== 0) {
        this.scannedHeights = true;
      }
    }
    const start = Math.max(0, old - SCAN_AGAIN);
    const touch = this.scannedTouch;
    const placed = this.scannedPlaced;
    touch.length = n;
    placed.length = n;
    touch.fill('none', start);
    placed.fill(false, start);

    // The touches: at the frame before a bit (its moment). From the one
    // before `start` too, which may place the ball at `start`.
    for (let k = Math.max(0, start - 1); k + 1 < n; ++k) {
      const now = frames[k] as Frame;
      const next = frames[k + 1] as Frame;
      let found: Touch = 'none';
      for (let p = 0; p < PLAYERS; ++p) {
        const pl = alive(next, p);
        if (!pl) {
          continue;
        }
        const s = pl.state;
        if (s & CATCH_BITS) {
          found = 'catch';
          break; // the hands first
        }
        if (found === 'none' && s & KICK_BITS) {
          found = 'kick';
        }
        // A tackle at the start of its bit's run (it stays for tackle_cycles).
        if (found === 'none' && s & TACKLE_BITS && !((now.players[p]?.state ?? 0) & TACKLE_BITS)) {
          found = 'tackle';
        }
      }
      if (found !== 'none') {
        touch[k] = found;
      }
      // Placed between k and k + 1: the next segment from k + 1, from the
      // ground. Not a kick taking a set piece, which changes the play mode
      // itself (a corner kick to play on).
      const kicked = found === 'kick';
      if ((now.mode !== next.mode && !kicked) || distance(now.ball, next.ball) > MAX_BALL_STEP) {
        placed[k + 1] = true;
        if (touch[k + 1] === 'none') {
          touch[k + 1] = 'playMode';
        }
      }
    }
    // The ball hit a player: its bit at the frame after the collision (the
    // server moves the objects, then resolves the collisions, then writes
    // the frame), so the frame of the bit is the moment, the ball already
    // back from the body. A kick after it keeps the touch a kick.
    for (let k = Math.max(1, start); k < n; ++k) {
      if (touch[k] !== 'none') {
        continue;
      }
      const f = frames[k] as Frame;
      for (let p = 0; p < PLAYERS; ++p) {
        if ((alive(f, p)?.state ?? 0) & PlayerStateBit.BallCollide) {
          touch[k] = 'collision';
          break;
        }
      }
    }
    // The changes of the ball's move that its decay does not explain (a
    // post, which has no bit; an old log without the bits).
    const decay = f32(this.decay);
    for (let k = Math.max(1, start); k + 1 < n; ++k) {
      if (touch[k] !== 'none' || placed[k] || placed[k + 1]) {
        continue;
      }
      const a = (frames[k - 1] as Frame).ball;
      const b = (frames[k] as Frame).ball;
      const c = (frames[k + 1] as Frame).ball;
      const dx0 = f32(f32(b.x) - f32(a.x));
      const dy0 = f32(f32(b.y) - f32(a.y));
      const dx1 = f32(f32(c.x) - f32(b.x));
      const dy1 = f32(f32(c.y) - f32(b.y));
      const ex = f32(dx1 - f32(decay * dx0));
      const ey = f32(dy1 - f32(decay * dy0));
      const limit = f32(COLLISION_MIN + f32(COLLISION_SHARE * f32(Math.hypot(dx0, dy0))));
      if (f32(Math.hypot(ex, ey)) > limit) {
        touch[k] = 'collision';
      }
    }
    this.scannedCount = n;
  }

  /**
   * The heights of the segments, in order, each from where the one before
   * ended. With more frames of the same, a segment the same as before (its
   * frames, its ends, its reach, where it starts) keeps its height: loft()
   * tries many upward speeds.
   */
  private heights(frames: readonly Frame[]): void {
    let h = 0;
    let before = 0;
    for (const s of this.segmentList) {
      const first = frames[s.first];
      s.grounded = first !== undefined && this.grounded.has(timeKey(first));
      s.h0 = this.placed[s.first] || s.first === 0 ? 0 : h;
      s.v = 0;
      s.loft = 'none';
      s.bounce = false;
      while (before < this.previous.length && (this.previous[before]?.first ?? 0) < s.first) {
        ++before;
      }
      const same = this.previous[before];
      if (
        same &&
        same.first === s.first &&
        same.last === s.last &&
        same.start === s.start &&
        same.end === s.end &&
        same.reach === s.reach &&
        same.h0 === s.h0 &&
        same.grounded === s.grounded
      ) {
        s.v = same.v;
        s.loft = same.loft;
        s.bounce = same.bounce;
      } else if (s.start === 'kick' && !s.grounded) {
        this.loft(frames, s);
      }
      h = BallFlight.height(s, s.last - s.first, this.g);
    }
  }

  /** Lofts a kick's segment if the log gives a reason, as high as its constraints let it. */
  private loft(frames: readonly Frame[], s: Segment): void {
    const span = s.last - s.first;
    if (span < 2) {
      return;
    }
    const ball = (j: number): BallState => (frames[s.first + j] as Frame).ball;
    // Where the ball went: the last frame, or the one before when the ball
    // was placed at the last (a jump: after a goal, to the center).
    const end = distance(ball(span - 1), ball(span)) > MAX_BALL_STEP ? span - 1 : span;
    const speed = distance(ball(0), ball(1));
    const far = distance(ball(0), ball(end));
    if (speed < BallFlight.LIFT_SPEED || far < BallFlight.LIFT_DISTANCE) {
      return;
    }
    // Fast and far enough to be lofted for a reason; else a lift at most.
    const loftable = speed >= BallFlight.LOFT_SPEED && far >= BallFlight.MIN_LOFT_DISTANCE;

    // The kicker: who has the kick bit after the touch, nearest the ball.
    const kicked = frames[s.first + 1] as Frame;
    let kicker = -1;
    let nearest = Number.MAX_VALUE;
    const from = ball(0);
    for (let p = 0; p < PLAYERS; ++p) {
      const pl = alive(kicked, p);
      if (!pl || !(pl.state & KICK_BITS)) {
        continue;
      }
      const d = f32(Math.hypot(f32(f32(pl.x) - f32(from.x)), f32(f32(pl.y) - f32(from.y))));
      if (d < nearest) {
        nearest = d;
        kicker = p;
      }
    }
    const kickerState = kicked.players[kicker];
    if (kicker < 0 || !kickerState) {
      return;
    }
    const side = kickerState.side;
    const attack = side === Side.Left ? 1 : -1; // the left team attacks +x

    // The opponents near the ball's way that did not touch it, and when (a
    // lift passes them low, as on the ground).
    const over: number[] = [];
    for (let j = LANE_MARGIN; loftable && j + LANE_MARGIN <= span; ++j) {
      const show = frames[s.first + j] as Frame;
      for (let p = 0; p < PLAYERS; ++p) {
        const pl = alive(show, p);
        if (!pl || pl.side === side) {
          continue;
        }
        const d = f32(
          Math.hypot(f32(f32(pl.x) - f32(show.ball.x)), f32(f32(pl.y) - f32(show.ball.y))),
        );
        if (d < BallFlight.LANE_REACH) {
          over.push(j);
          break;
        }
      }
    }

    // Why it is lofted, if at all.
    const mode = (frames[s.first] as Frame).mode;
    const to = ball(end);
    const fromX = f32(from.x);
    const fromY = f32(from.y);
    const toX = f32(to.x);
    const toY = f32(to.y);
    let loft: Loft;
    if (!loftable) {
      loft = 'lift';
    } else if (
      mode === PlayMode.CornerKickLeft ||
      mode === PlayMode.CornerKickRight ||
      ((mode === PlayMode.GoalKickLeft || mode === PlayMode.GoalKickRight) &&
        far >= BallFlight.GOAL_KICK_LOFT)
    ) {
      loft = 'setPiece';
    } else if (
      attack * fromX >= CROSS_FROM_X &&
      Math.abs(fromY) >= CROSS_FROM_Y &&
      attack * toX >= CROSS_TO_X &&
      Math.abs(toY) <= CROSS_TO_Y
    ) {
      loft = 'cross';
    } else if (
      far >= BallFlight.SHOT_FROM &&
      attack * f32(toX - fromX) > 0 &&
      (s.end === 'playMode' || s.end === 'catch') &&
      attack * toX >= PITCH_HALF_LENGTH - 3 &&
      Math.abs(toY) <= GOAL_HALF_WIDTH + BallFlight.SHOT_NEAR_POST
    ) {
      loft = 'shot';
    } else if (over.length > 0) {
      loft = 'lane';
    } else if (far >= BallFlight.LONG_BALL) {
      loft = 'longBall';
    } else {
      loft = 'lift';
    }

    // The constraints: at the next touch, no higher than the toucher reaches
    // (found in build(): a trap's collision as the touch after it)...
    const reach = s.reach >= 0 ? s.reach : Number.MAX_VALUE;
    // ...under the crossbar where it crosses the goal line between the posts
    // (the ball's top under it)...
    let crossing = -1;
    const halfGoal = (this.goalWidth > 0 ? this.goalWidth : GOAL_WIDTH) * 0.5;
    for (let j = 0; j < end && crossing < 0; ++j) {
      const a = ball(j);
      const b = ball(j + 1);
      const ax = f32(a.x);
      const bx = f32(b.x);
      for (const line of [PITCH_HALF_LENGTH, -PITCH_HALF_LENGTH]) {
        if ((ax - line) * (bx - line) > 0 || ax === bx) {
          continue;
        }
        const u = (line - ax) / f32(bx - ax);
        const y = f32(a.y) + u * f32(f32(b.y) - f32(a.y));
        if (Math.abs(y) <= halfGoal) {
          crossing = j + u;
          break;
        }
      }
    }
    const underBar = f32(f32(BallFlight.CROSSBAR - f32(2 * this.radius)) - f32(0.02));

    // The upward speed whose highest point is nearest the one preferred,
    // among those that meet them; or, for a long one that bounces, whose
    // first landing is nearest the time preferred. Which, and how high or
    // when, varies from kick to kick (variety()).
    const touchFrame = frames[s.first] as Frame;
    const vary = BallFlight.variety(touchFrame.time, touchFrame.stime, kicker, 0);
    const varyMore = BallFlight.variety(touchFrame.time, touchFrame.stime, kicker, 1);
    const longOne = loft === 'longBall' || loft === 'setPiece' || loft === 'cross';
    const bounce = longOne && vary < BallFlight.BOUNCE_SHARE;
    const landing =
      span *
      (BallFlight.MIN_LANDING + (BallFlight.MAX_LANDING - BallFlight.MIN_LANDING) * varyMore);
    const clampF = (lo: number, hi: number, x: number) => Math.min(hi, Math.max(lo, x));
    const preferred =
      loft === 'lane'
        ? f32(BallFlight.HEAD_CLEAR + f32(0.3))
        : loft === 'shot'
          ? clampF(
              BallFlight.MIN_SHOT_APEX,
              BallFlight.MAX_SHOT_APEX,
              f32(BallFlight.SHOT_APEX_PER_DISTANCE * far),
            )
          : loft === 'lift'
            ? f32(BallFlight.MIN_LIFT + f32(BallFlight.MAX_LIFT - BallFlight.MIN_LIFT) * vary)
            : clampF(
                BallFlight.MIN_APEX,
                BallFlight.MAX_APEX,
                f32(BallFlight.APEX_PER_DISTANCE * far),
              );
    const g = this.g;
    const topSpeed = Math.sqrt(2 * g * BallFlight.CEILING);
    const trial = { h0: s.h0, v: 0 };
    let best = -1;
    let bestMiss = Number.MAX_VALUE;
    for (let i = 1; i <= SPEED_STEPS; ++i) {
      trial.v = f32((topSpeed * i) / SPEED_STEPS);
      if (BallFlight.height(trial, span, g) > reach) {
        continue;
      }
      if (crossing >= 0 && BallFlight.height(trial, crossing, g) > underBar) {
        continue;
      }
      if (over.some((j) => BallFlight.height(trial, j, g) < BallFlight.HEAD_CLEAR)) {
        continue;
      }
      const apex = f32(s.h0 + f32(f32(trial.v * trial.v) / (2 * g)));
      const firstLanding = (trial.v + Math.sqrt(trial.v * trial.v + 2 * g * s.h0)) / g;
      const miss = bounce ? f32(Math.abs(firstLanding - landing)) : f32(Math.abs(apex - preferred));
      if (miss < bestMiss) {
        bestMiss = miss;
        best = trial.v;
      }
    }
    if (best > 0) {
      s.v = best;
      s.loft = loft;
      s.bounce = bounce;
    }
  }
}

const flights = new WeakMap<GameStore, BallFlight>();

/**
 * The ball flying for the frames of a store, found once and again only for
 * more frames (live) or other parameters (the ball's radius).
 * @param liveDrawn the delayed live view: the frame drawn (update())
 */
export function ballFlightOf(
  store: GameStore,
  radius: number,
  liveDrawn: number | null = null,
): BallFlight {
  let flight = flights.get(store);
  if (!flight) {
    flight = new BallFlight();
    flights.set(store, flight);
  }
  flight.update(store.frames, store.serverParam, radius, liveDrawn);
  return flight;
}
