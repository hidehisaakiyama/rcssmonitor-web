// What the overlays of the players and the ball show, shared by the 2D view
// (render2d/player-painter.ts, ball-painter.ts: rcssmonitor
// src/player_painter.cpp, src/ball_painter.cpp) and the 3D view
// (render3d/overlays.ts), in field coordinates and degrees.
import { MAX_PLAYER, PITCH, Side } from '../core/constants';
import type { BallState, Frame, PlayerState } from '../core/frame';
import { formatG } from '../core/number-format';
import {
  circleIntersections,
  DEG2RAD,
  isLeftOf,
  normalizeAngle,
  polar,
  RAD2DEG,
  rotate,
  vectorAngle,
  type Vec2,
} from '../core/geometry';
import type { PlayerType, ServerParam } from '../core/params';

/** Where the player looks with its focus (attentionto by the eyes), if it does. */
export function focusPointOf(player: PlayerState): Vec2 | null {
  const fp = player.focusPoint;
  if (!fp || fp.dist <= 1.0e-5) {
    return null;
  }
  const angle = ((player.body + player.neck + fp.dir) * Math.PI) / 180;
  return { x: player.x + fp.dist * Math.cos(angle), y: player.y + fp.dist * Math.sin(angle) };
}

/**
 * How the focus point is drawn, the same in 2D and 3D (rcssmonitor
 * OverlayMath::FocusLook; docs/plan/2026-12-02-00_desktop-port.md §D, W15):
 * a reticle (a circle of the focus point size with four ticks, one toward
 * the player) over a soft spot (discs of the focus color, darker to the
 * center), the line from the player, and the lines of the same noise
 * (focusNoiseLines(), fainter outward). The other players' focus points
 * (show_all_focus_points) are smaller reticles in their team colors.
 */
export const FOCUS_LOOK = Object.freeze({
  /** The ticks of the reticle, from and to, times its radius. */
  tickIn: 0.5,
  tickOut: 1.5,
  /** The discs of the spot, times the radius, and the opacity of each. */
  spotRadii: [1, 0.66, 0.33] as const,
  spotOpacity: 0.12,
  /** Of the lines of the same noise, inward first. */
  noiseOpacity: [0.8, 0.55, 0.3] as const,
  /** The other players' reticles, times the radius. */
  otherScale: 0.6,
});

/**
 * The four ticks of the focus point's reticle, one pointing along
 * `direction` (from the player to the focus point, degrees): their ends,
 * two for each.
 */
export function focusTicks(center: Vec2, radius: number, direction: number): Vec2[] {
  const ends: Vec2[] = [];
  for (let i = 0; i < 4; ++i) {
    const dir = direction + 90 * i;
    for (const k of [FOCUS_LOOK.tickIn, FOCUS_LOOK.tickOut]) {
      const p = polar(radius * k, dir);
      ends.push({ x: center.x + p.x, y: center.y + p.y });
    }
  }
  return ends;
}

/** How much farther than the shortest the lines of the same noise around the focus point go (m). */
export const FOCUS_NOISE_STEPS = [10, 20, 40] as const;

/**
 * The lines of the same observation noise around the focus point, within
 * the view of the player (rcssmonitor OverlayMath::focusNoiseLines()).
 *
 * The noise of a distance that the player sees grows with the distance from
 * the player and that from the focus point (rcssserver 18 and later; in 19's
 * gaussian model, its deviation is dist_noise_rate times the first plus
 * focus_dist_noise_rate times the second, of the player type). The points of
 * the same noise, where a |q - player| + b |q - focus| is the same, make an
 * ellipse with the player and the focus point as its foci when the rates are
 * the same (the default). A line goes where that sum is larger than its
 * smallest by (a + b) / 2 times a step of FOCUS_NOISE_STEPS: with the same
 * rates, where the way from the player through the point to the focus point
 * is that much longer than the straight way. Only the parts within the view
 * angle are kept, as nothing outside is seen.
 *
 * Each line is found along rays from where the noise is smallest (the focus
 * point when its rate is not smaller, else the player): the sum is convex, so
 * it grows along each ray and crosses the level once. The closed polygon of
 * the rays is then cut to the view: a half plane on each side of the face
 * direction, as the view is never wider than 180 degrees.
 *
 * @returns for each step, the polylines of its line (none without a focus
 *   point or a view, or with both rates 0)
 */
export function focusNoiseLines(
  type: Pick<PlayerType, 'dist_noise_rate' | 'focus_dist_noise_rate'>,
  player: PlayerState,
): Vec2[][][] {
  const focus = focusPointOf(player);
  const a = Math.max(0, type.dist_noise_rate);
  const b = Math.max(0, type.focus_dist_noise_rate);
  if (!focus || player.viewWidth <= 0 || a + b <= 0) {
    return [];
  }
  const pos = { x: player.x, y: player.y };
  const dist = (p: Vec2, q: Vec2) => Math.hypot(p.x - q.x, p.y - q.y);
  const d = dist(pos, focus);
  const noise = (q: Vec2) => a * dist(q, pos) + b * dist(q, focus);
  const center = a <= b ? focus : pos;
  const smallest = Math.min(a, b) * d; // noise(center)

  // The sides of the view: inside when left of the right side and right of the left side.
  const face = player.body + player.neck;
  const halfWidth = Math.min(90, player.viewWidth * 0.5);
  const rightSide = polar(1, face - halfWidth);
  const leftSide = polar(1, face + halfWidth);
  /** > 0 inside a side (linear in q). */
  const sideValue = (side: Vec2, sign: number, q: Vec2) =>
    sign * (side.x * (q.y - pos.y) - side.y * (q.x - pos.x));
  const sides: readonly (readonly [Vec2, number])[] = [
    [rightSide, 1],
    [leftSide, -1],
  ];

  const RAYS = 96;
  return FOCUS_NOISE_STEPS.map((step) => {
    const level = smallest + (a + b) * 0.5 * step;
    // The closed polygon of the line.
    const ring: Vec2[] = [];
    for (let i = 0; i < RAYS; ++i) {
      const u = polar(1, (360 * i) / RAYS);
      // noise(center + r u) >= (a + b) r - smallest, so it is over the level here.
      let lo = 0;
      let hi = (level + smallest) / (a + b);
      for (let k = 0; k < 30; ++k) {
        const mid = (lo + hi) * 0.5;
        if (noise({ x: center.x + u.x * mid, y: center.y + u.y * mid }) < level) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      ring.push({ x: center.x + u.x * hi, y: center.y + u.y * hi });
    }
    ring.push(ring[0] as Vec2);

    // Cut it to the view, keeping the runs inside.
    const lines: Vec2[][] = [];
    let run: Vec2[] = [];
    const along = (p0: Vec2, p1: Vec2, t: number) => ({
      x: p0.x + (p1.x - p0.x) * t,
      y: p0.y + (p1.y - p0.y) * t,
    });
    for (let i = 1; i < ring.length; ++i) {
      const p0 = ring[i - 1] as Vec2;
      const p1 = ring[i] as Vec2;
      let t0 = 0;
      let t1 = 1;
      for (const [side, sign] of sides) {
        const v0 = sideValue(side, sign, p0);
        const v1 = sideValue(side, sign, p1);
        if (v0 < 0 && v1 < 0) {
          t0 = 1;
          t1 = 0;
          break;
        }
        if (v0 < 0) {
          t0 = Math.max(t0, v0 / (v0 - v1));
        } else if (v1 < 0) {
          t1 = Math.min(t1, v0 / (v0 - v1));
        }
      }
      if (t0 >= t1) {
        if (run.length >= 2) {
          lines.push(run);
        }
        run = [];
        continue;
      }
      if (run.length === 0 || t0 > 0) {
        if (run.length >= 2) {
          lines.push(run);
        }
        run = [along(p0, p1, t0)];
      }
      run.push(along(p0, p1, t1));
      if (t1 < 1) {
        lines.push(run);
        run = [];
      }
    }
    if (run.length >= 2) {
      // Join the last run to the first when the ring went on through its start.
      const first = lines[0];
      const last = run[run.length - 1] as Vec2;
      if (first && dist(first[0] as Vec2, last) < 1.0e-9) {
        lines[0] = [...run, ...first.slice(1)];
      } else {
        lines.push(run);
      }
    }
    return lines;
  });
}

/**
 * The goalie's catchable area (rcssmonitor src/overlay_math.cpp catchArea):
 * the radius reaching the far corners of the catch box and the box's length,
 * and with a catchable_area_l_stretch over 1, the largest and the smallest by
 * the stretch.
 */
export interface CatchArea {
  readonly catchable: number;
  readonly catchableLength: number;
  /** Only when the stretch makes the area larger. */
  readonly stretched: {
    readonly max: number;
    readonly maxLength: number;
    readonly min: number;
    readonly minLength: number;
  } | null;
}

export function catchArea(sp: ServerParam, type: PlayerType): CatchArea {
  const halfWidth = sp.catchable_area_w * 0.5;
  const catchableLength = sp.catchable_area_l;
  const catchable = Math.hypot(halfWidth, catchableLength);
  const stretch = type.catchable_area_l_stretch;
  const maxLength = catchableLength * stretch;
  const minLength = catchableLength * (1.0 - (stretch - 1.0));
  const max = Math.hypot(halfWidth, maxLength);
  return {
    catchable,
    catchableLength,
    stretched:
      max > catchable ? { max, maxLength, min: Math.hypot(halfWidth, minLength), minLength } : null,
  };
}

/**
 * The outline of where a goalie can catch the ball with a catch box of a
 * length (rcssmonitor src/overlay_math.cpp catchOutline;
 * docs/plan/2026-12-02-00_desktop-port.md §A, W13).
 *
 * The goalie turns the catch box (the length ahead, catchable_area_w wide)
 * to its body direction plus the catch direction, which the server keeps
 * within min_catch_angle and max_catch_angle (from rcssserver 17.0.0, -90
 * and +90 by default: not behind the goalie). The far corners of the boxes
 * draw the arc; the sides of the boxes at the two ends of the directions
 * close the outline behind the goalie.
 *
 * The outline goes round: arcs[0], `between` (only with two arcs), arcs[1],
 * then `edges` back to the start of arcs[0].
 */
export interface CatchOutline {
  /** The goalie can catch all around: `arcs` is one full circle, and the others are empty. */
  readonly circle: boolean;
  /**
   * The far edge, from the far corner at the smallest direction. When the
   * directions are so close that the far corners leave a gap in the middle
   * (less than twice the angle of a far corner apart), two arcs, which the
   * far sides of the two boxes at the ends join.
   */
  readonly arcs: readonly Arc[];
  /** From the end of arcs[0] to the start of arcs[1], if two. */
  readonly between: readonly Vec2[];
  /**
   * The rest, from the end of the last arc (the far corner at the largest
   * direction) round behind the goalie to the start of arcs[0].
   */
  readonly edges: readonly Vec2[];
}

export function catchOutline(
  sp: ServerParam,
  player: { readonly x: number; readonly y: number; readonly body: number },
  length: number,
): CatchOutline {
  const center = { x: player.x, y: player.y };
  const at = (r: number, deg: number): Vec2 => {
    const v = polar(r, deg);
    return { x: center.x + v.x, y: center.y + v.y };
  };
  const halfWidth = sp.catchable_area_w * 0.5;
  const radius = Math.hypot(halfWidth, length);
  // The far corners are this much off the direction of the box.
  const diagonal = Math.atan2(halfWidth, length) * RAD2DEG;

  // The server keeps the catch direction within [min, max] (bound()).
  const minDir = sp.min_catch_angle;
  const span = Math.max(0, sp.max_catch_angle - minDir);
  const body = player.body;
  if (span + diagonal * 2 >= 360) {
    return {
      circle: true,
      arcs: [{ center, radius, start: 0, span: 360 }],
      between: [],
      edges: [],
    };
  }

  const maxAngle = body + minDir + span;
  const minAngle = body + minDir;
  const farMax = at(radius, maxAngle + diagonal);
  const farMin = at(radius, minAngle - diagonal);

  const arcs: Arc[] = [];
  const between: Vec2[] = [];
  if (span >= diagonal * 2) {
    arcs.push({ center, radius, start: minAngle - diagonal, span: span + diagonal * 2 });
  } else {
    // The corners on one side of the boxes, and those on the other; the far
    // sides of the boxes at the two ends cross between them, on the middle
    // direction.
    arcs.push({ center, radius, start: minAngle - diagonal, span });
    arcs.push({ center, radius, start: minAngle + diagonal, span });
    between.push(
      at(radius, maxAngle - diagonal),
      at(length / Math.cos(span * 0.5 * DEG2RAD), minAngle + span * 0.5),
      at(radius, minAngle + diagonal),
    );
  }

  const edges: Vec2[] = [farMax];
  if (span < 180 - 1.0e-6) {
    // The boxes leave a gap behind the goalie: the sides of the two boxes at
    // the ends go back to their near corners, which meet at the goalie.
    edges.push(at(halfWidth, maxAngle + 90), center, at(halfWidth, minAngle - 90));
  } else {
    // The sides of the two boxes at the ends cross behind the goalie (on one
    // line when the directions are 180 degrees apart).
    const uMax = polar(1, maxAngle);
    const uMin = polar(1, minAngle);
    const cross = uMax.x * uMin.y - uMax.y * uMin.x;
    if (Math.abs(cross) > 1.0e-6) {
      // farMax + t uMax == farMin + s uMin
      const t = ((farMin.x - farMax.x) * uMin.y - (farMin.y - farMax.y) * uMin.x) / cross;
      edges.push({ x: farMax.x + uMax.x * t, y: farMax.y + uMax.y * t });
    }
  }
  edges.push(farMin);
  return { circle: false, arcs, between, edges };
}

/**
 * How likely a tackle and a foul succeed now (0-1), each null when it
 * cannot; null when neither can, or the server has no tackle distance.
 */
export function tackleChances(
  sp: ServerParam,
  player: PlayerState,
  ball: BallState,
): { readonly tackle: number | null; readonly foul: number | null } | null {
  const rel = rotate({ x: ball.x - player.x, y: ball.y - player.y }, -player.body);
  const tackleDist = rel.x > 0 ? sp.tackle_dist : sp.tackle_back_dist;
  if (tackleDist < 1.0e-5) {
    return null;
  }
  const tackleFail =
    (Math.abs(rel.x) / tackleDist) ** sp.tackle_exponent +
    (Math.abs(rel.y) / sp.tackle_width) ** sp.tackle_exponent;
  const foulFail =
    (Math.abs(rel.x) / tackleDist) ** sp.foul_exponent +
    (Math.abs(rel.y) / sp.tackle_width) ** sp.foul_exponent;
  if (tackleFail >= 1.0 && foulFail >= 1.0) {
    return null;
  }
  return {
    tackle: tackleFail < 1.0 ? 1.0 - tackleFail : null,
    foul: foulFail < 1.0 ? 1.0 - foulFail : null,
  };
}

/** The text of the tackle area, as rcssmonitor writes it. */
export function tackleText(chances: {
  readonly tackle: number | null;
  readonly foul: number | null;
}): string {
  const { tackle, foul } = chances;
  if (tackle !== null && foul !== null) {
    return `T=${qtNumber(tackle)},F=${qtNumber(foul)}`;
  }
  return tackle !== null ? `Tackle=${qtNumber(tackle)}` : `Foul=${qtNumber(foul ?? 0)}`;
}

/** An arc: around `center`, from `start` degrees clockwise on the 2D screen by `span` (0-360). */
export interface Arc {
  readonly center: Vec2;
  readonly radius: number;
  readonly start: number;
  readonly span: number;
}

/**
 * The arc from one of two directions to the other that passes `toward`:
 * it starts at the one counter-clockwise of `toward` and goes clockwise.
 */
export function arcThrough(
  a1: number,
  a2: number,
  toward: number,
): { start: number; span: number } {
  const [start, end] = isLeftOf(a1, toward) ? [a1, a2] : [a2, a1];
  let span = normalizeAngle(end - start);
  if (span < 0) {
    span += 360;
  }
  return { start, span };
}

/**
 * Where the selected player can kick the ball to, if it is kickable: the
 * ball's next place without noise, the largest acceleration, and the arcs
 * that bound where the ball can be next (within ball_speed_max of the ball
 * and the largest acceleration of its next place), or the circle of that
 * acceleration when they do not cross.
 */
export function kickAccel(
  sp: ServerParam,
  type: PlayerType,
  player: PlayerState,
  ball: BallState,
): { readonly next: Vec2; readonly maxAccel: number; readonly arcs: readonly Arc[] } | null {
  const rel = rotate({ x: ball.x - player.x, y: ball.y - player.y }, -player.body);
  const ballDist = Math.hypot(rel.x, rel.y);
  if (ballDist > type.player_size + type.kickable_margin + sp.ball_size) {
    return null;
  }
  const dirDiff = Math.abs(vectorAngle(rel.x, rel.y));
  const maxAccel = Math.min(
    sp.maxpower *
      type.kick_power_rate *
      (1.0 -
        (0.25 * dirDiff) / 180.0 -
        (0.25 * (ballDist - type.player_size - sp.ball_size)) / type.kickable_margin),
    sp.ball_accel_max,
  );
  const bpos = { x: ball.x, y: ball.y };
  const next = { x: bpos.x + ball.vx, y: bpos.y + ball.vy };
  const points = circleIntersections(bpos, sp.ball_speed_max, next, maxAccel);
  const [i1, i2] = points;
  if (points.length !== 2 || !i1 || !i2) {
    return { next, maxAccel, arcs: [{ center: next, radius: maxAccel, start: 0, span: 360 }] };
  }
  const toNext = vectorAngle(next.x - bpos.x, next.y - bpos.y);
  const speed = arcThrough(
    vectorAngle(i1.x - bpos.x, i1.y - bpos.y),
    vectorAngle(i2.x - bpos.x, i2.y - bpos.y),
    toNext,
  );
  const accel = arcThrough(
    vectorAngle(i1.x - next.x, i1.y - next.y),
    vectorAngle(i2.x - next.x, i2.y - next.y),
    normalizeAngle(toNext + 180.0),
  );
  return {
    next,
    maxAccel,
    arcs: [
      { center: bpos, radius: sp.ball_speed_max, ...speed },
      { center: next, radius: maxAccel, ...accel },
    ],
  };
}

/**
 * The ball's path without noise for up to `cycles` cycles (at most 100),
 * until it moves less than `minStep` meters in a cycle: the places after
 * each cycle.
 */
export function ballPath(
  sp: ServerParam,
  ball: BallState,
  cycles: number,
  minStep: number,
): Vec2[] {
  const path: Vec2[] = [];
  let { x, y, vx, vy } = ball;
  for (let i = 0; i < Math.min(100, cycles); ++i) {
    if (Math.hypot(vx, vy) < minStep) {
      break;
    }
    x += vx;
    y += vy;
    vx *= sp.ball_decay;
    vy *= sp.ball_decay;
    path.push({ x, y });
  }
  return path;
}

/** QString::arg(value, 0, 'g', 3): up to 3 significant digits, no trailing zeros. */
export function qtNumber(v: number): string {
  return v === 0 ? '0' : formatG(v, 3);
}

/**
 * The offside lines: the second last defender of each team, or the ball if
 * it is further back, and not beyond the goal line.
 */
export function offsideLines(frame: Frame): [number, number] {
  let offsideL = 0;
  let minX = 0;
  let offsideR = 0;
  let maxX = 0;
  for (let i = 0; i < 2 * MAX_PLAYER; ++i) {
    const p = frame.players[i];
    if (!p || p.state === 0) {
      continue;
    }
    if (p.side === Side.Left && p.x < offsideL) {
      if (p.x < minX) {
        offsideL = minX;
        minX = p.x;
      } else {
        offsideL = p.x;
      }
    } else if (p.side === Side.Right && offsideR < p.x) {
      if (maxX < p.x) {
        offsideR = maxX;
        maxX = p.x;
      } else {
        offsideR = p.x;
      }
    }
  }
  const half = PITCH.length * 0.5;
  return [
    Math.max(Math.min(offsideL, frame.ball.x), -half),
    Math.min(Math.max(offsideR, frame.ball.x), half),
  ];
}
