// The gait table (docs/plan/2026-12-05-00_figure-motion.md 4.1, 4.3): the
// scenes and values of rcssmonitor's test/test_gait_table.cpp (strideAt,
// walked, backward, notWalked, velocity, live; Phase 3: waysMixed, twist,
// waysWalked, legs).
import { describe, expect, it } from 'vitest';
import { MAX_PLAYER } from '../../src/core/constants';
import { disabledPlayer, type Frame } from '../../src/core/frame';
import type { GameStore } from '../../src/core/game-store';
import {
  BACK_BAND,
  type FigureMotion,
  GaitTable,
  gaitTableOf,
  GaitWays,
  strideAt,
  type GaitStride,
  TURN_STEP_ANGLE,
  TURN_STEPS_MAX,
  TWIST_FULL,
  Way,
} from '../../src/view/render3d/figures/gait-table';
import { must } from './figure-assets';

/** The strides of the test: 1 m a cycle at 1 m/s, 4 m at 5 m/s. */
const STRIDES: GaitStride[] = [
  { speed: 1, stride: 1 },
  { speed: 5, stride: 4 },
];

interface Player {
  index: number;
  x: number;
  y: number;
  body: number;
}

/** A frame with players where told (the others not connected). */
function frame(players: readonly Player[]): Frame {
  const all = Array.from({ length: 2 * MAX_PLAYER }, (_, i) => disabledPlayer(i));
  for (const p of players) {
    all[p.index] = { ...disabledPlayer(p.index), state: 1, x: p.x, y: p.y, body: p.body };
  }
  return {
    time: 0,
    stime: 0,
    mode: 2,
    ball: { x: 0, y: 0, vx: 0, vy: 0 },
    players: all,
  } as unknown as Frame;
}

/** Player 0 going along x at a speed (m/s, 0.1 s a cycle), facing a direction. */
function straight(count: number, speed: number, body = 0): Frame[] {
  return Array.from({ length: count }, (_, i) =>
    frame([{ index: 0, x: speed * 0.1 * i, y: 0, body }]),
  );
}

const store = (frames: Frame[]) =>
  ({
    frame: (i: number) => frames[i],
    get frameCount() {
      return frames.length;
    },
  }) as unknown as GameStore;

function table(
  frames: Frame[],
  step = 0.1,
  strides: GaitWays | readonly GaitStride[] = STRIDES,
): GaitTable {
  const t = new GaitTable(strides, step);
  t.update(store(frames));
  return t;
}

describe('the gait table', () => {
  it('takes the stride between the clips speeds, held beyond them', () => {
    expect(strideAt([], 3)).toBe(1); // none
    expect(strideAt(STRIDES, 0.2)).toBe(1);
    expect(strideAt(STRIDES, 1)).toBe(1);
    expect(strideAt(STRIDES, 2)).toBeCloseTo(1.75, 4);
    expect(strideAt(STRIDES, 5)).toBe(4);
    expect(strideAt(STRIDES, 9)).toBe(4);
  });

  it('walks as far as walked over the stride at the speed, from each player own start', () => {
    let t = table(straight(10, 1)); // 0.1 m a cycle: 0.1 cycles
    expect(t.frameCount).toBe(10);
    expect(t.motion(0, 0, true, 0).gait).toBeCloseTo(0, 4);
    expect(t.motion(0, 4, true, 0).gait).toBeCloseTo(0.4, 4);
    expect(t.motion(0, 4, true, 0.5).gait).toBeCloseTo(0.45, 4);
    // not moving toward a next frame: at the frame
    expect(t.motion(0, 4, false, 0.5).gait).toBeCloseTo(0.4, 4);
    // the last frame
    expect(t.motion(0, 9, false, 0.7).gait).toBeCloseTo(0.9, 4);
    // faster: a longer stride (5 m/s: 0.5 m a cycle over 4 m)
    t = table(straight(10, 5));
    expect(t.motion(0, 4, true, 0).gait).toBeCloseTo((4 * 0.5) / 4, 4);
    // the same moves with a longer step (0.2 s): 2.5 m/s, a stride of 2.125 m
    t = table(straight(10, 5), 0.2);
    expect(t.motion(0, 4, true, 0).gait).toBeCloseTo((4 * 0.5) / 2.125, 4);
    // each player from its own point, still while standing
    const two = Array.from({ length: 3 }, () =>
      frame([
        { index: 0, x: 0, y: 0, body: 0 },
        { index: 5, x: 0, y: 0, body: 0 },
      ]),
    );
    t = table(two);
    expect(t.motion(0, 2, false, 0).gait).not.toBe(t.motion(5, 2, false, 0).gait);
    expect(t.motion(5, 0, true, 0).gait).toBe(t.motion(5, 2, false, 0).gait);
    // nothing outside
    expect(t.motion(0, 3, false, 0).gait).toBe(0);
    expect(t.motion(22, 0, true, 0).gait).toBe(0);
  });

  it('takes the cycles back going backward; sideways is still forward', () => {
    expect(table(straight(5, 1, 180)).motion(0, 4, false, 0).gait).toBeCloseTo(-0.4, 4);
    // the body 100 degrees from the way
    expect(table(straight(5, 1, 100)).motion(0, 4, false, 0).gait).toBeCloseTo(-0.4, 4);
    expect(table(straight(5, 1, 80)).motion(0, 4, false, 0).gait).toBeCloseTo(0.4, 4);
  });

  it('does not walk a move farther than TELEPORT, nor a player not connected', () => {
    const frames = straight(3, 1);
    frames.push(frame([{ index: 0, x: 30, y: 0, body: 0 }])); // placed for a free kick
    frames.push(frame([{ index: 0, x: 30.1, y: 0, body: 0 }]));
    frames.push(frame([])); // gone
    frames.push(frame([{ index: 0, x: 0, y: 0, body: 0 }])); // back
    const t = table(frames);
    expect(t.motion(0, 2, false, 0).gait).toBeCloseTo(0.2, 4);
    expect(t.motion(0, 3, false, 0).gait).toBeCloseTo(0.2, 4);
    expect(t.motion(0, 4, false, 0).gait).toBeCloseTo(0.3, 4);
    expect(t.motion(0, 6, false, 0).gait).toBeCloseTo(0.3, 4);
    // the placing has no velocity: halfway between it (0) and the next move (1 m/s)
    expect(t.motion(0, 3, false, 0).vx).toBeCloseTo(0.5, 4);
  });

  it('smooths the velocity through the moves, and takes the acceleration over the cycles around', () => {
    let t = table(straight(20, 3));
    const m = t.motion(0, 10, true, 0.3);
    expect(m.vx).toBeCloseTo(3, 4);
    expect(m.vy).toBeCloseTo(0, 4);
    expect(m.ax).toBeCloseTo(0, 4);
    expect(m.ay).toBeCloseTo(0, 4);
    // standing for 10 frames, then going along +y at 4 m/s
    t = table(
      Array.from({ length: 20 }, (_, i) =>
        frame([{ index: 0, x: 0, y: i < 10 ? 0 : 0.4 * (i - 9), body: 90 }]),
      ),
    );
    // the move into frame 10 (4 m/s) is at 9.5, the one before (0) at 8.5
    expect(t.motion(0, 9, true, 0.25).vy).toBeCloseTo(3, 4);
    expect(t.motion(0, 8, true, 0).vy).toBeCloseTo(0, 4);
    // 4 m/s gained over the 0.4 s around
    const a = t.motion(0, 9, true, 0.5);
    expect(a.ay).toBeCloseTo(10, 4);
    expect(a.ax).toBeCloseTo(0, 4);
    expect(t.motion(0, 15, true, 0).ay).toBeCloseTo(0, 4);
    // before the first frame and after the last, held
    expect(t.motion(0, 19, false, 0).vy).toBeCloseTo(4, 4);
    expect(t.motion(0, 0, true, 0).ay).toBeCloseTo(0, 4);
    // going along -x at 4 m/s, stopping at frame 10: slowing down, +x
    t = table(
      Array.from({ length: 20 }, (_, i) =>
        frame([{ index: 0, x: -0.4 * Math.min(i, 10), y: 0, body: 180 }]),
      ),
    );
    const stop = t.motion(0, 10, true, 0);
    expect(stop.vx).toBeCloseTo(-2, 4);
    expect(stop.ax).toBeCloseTo(4 / 0.4, 4);
    expect(stop.ay).toBeCloseTo(0, 4);
    expect(t.motion(0, 4, true, 0).vx).toBeCloseTo(-4, 4);
  });

  it('walks the new frames of a live game on, and starts again for another step or other strides', () => {
    const frames = straight(30, 1);
    const growing = frames.slice(0, 12);
    const live = store(growing);
    const t = gaitTableOf(live, STRIDES, 0.1);
    expect(t.frameCount).toBe(12);
    growing.push(...frames.slice(12));
    expect(gaitTableOf(live, STRIDES, 0.1)).toBe(t); // the same table, walked on
    const whole = table(frames);
    expect(t.frameCount).toBe(whole.frameCount);
    for (let i = 0; i < frames.length; ++i) {
      expect(t.motion(0, i, true, 0.5).gait).toBe(whole.motion(0, i, true, 0.5).gait);
    }
    // another step, other strides: again (0.1 m over 1 m, at 0.5 m/s)
    const again = gaitTableOf(live, STRIDES, 0.2);
    expect(again).not.toBe(t);
    expect(again.motion(0, 4, false, 0).gait).toBeCloseTo(0.4, 4);
    const longer: GaitStride[] = [{ speed: 1, stride: 2 }];
    expect(gaitTableOf(live, longer, 0.2).motion(0, 4, false, 0).gait).toBeCloseTo(0.2, 4);
    expect(gaitTableOf(live, longer, 0.2)).toBe(gaitTableOf(live, longer, 0.2)); // the same: kept
  });
});

const rad = (degree: number) => (degree * Math.PI) / 180;
const deg = (radian: number) => (radian * 180) / Math.PI;
const near = (a: number, b: number, tolerance = 1e-4) => Math.abs(a - b) <= tolerance;
/** The remainder of x / y to the nearest (C's remainder()), as the field's angles wrap. */
const wrap = (x: number, y = 360) => x - y * Math.round(x / y);

/** The test's ways: forward STRIDES, backward, and both sides alike. */
function testWays(): GaitWays {
  return new GaitWays([
    STRIDES,
    [
      { speed: 0.5, stride: 0.4 },
      { speed: 1.5, stride: 1 },
    ],
    [
      { speed: 0.5, stride: 0.5 },
      { speed: 2, stride: 1.5 },
    ],
    [
      { speed: 0.5, stride: 0.4 },
      { speed: 1.5, stride: 1 },
    ],
  ]);
}

// Phase 3 (docs/plan/2026-12-05-00_figure-motion.md 4.3): rcssmonitor's
// waysMixed, twist, waysWalked and legs.
describe('the gait table by the ways', () => {
  it('mixes the ways: forward only the classic way; backward in a band about sideways; sideways by the feet on the ground', () => {
    const forward = GaitWays.forward(STRIDES);
    expect(forward.directional).toBe(false);
    expect(forward.sideways).toBe(false);
    for (const d of [0, 45, 90, 180, -120]) {
      const m = forward.mixAt(3, rad(d));
      expect(m.a).toBe(Way.Forward);
      expect(m.b).toBe(Way.Forward);
      expect(m.t).toBe(0);
      expect(near(m.stride, 2.5)).toBe(true);
    }

    // backward only: forward, the band (smoothly), backward
    const back = new GaitWays([STRIDES, [], must(testWays().strides[Way.Backward]), []]);
    expect(back.directional).toBe(true);
    expect(back.sideways).toBe(false);
    for (const side of [1, -1]) {
      expect(back.mixAt(1, rad(side * (90 - BACK_BAND - 1))).t).toBe(0);
      expect(back.mixAt(1, rad(side * (90 + BACK_BAND + 1))).t).toBe(1);
      const m = back.mixAt(1, rad(side * 90));
      expect(m.a).toBe(Way.Forward);
      expect(m.b).toBe(Way.Backward);
      expect(near(m.t, 0.5)).toBe(true);
      expect(near(m.stride, 0.5 * (1 + (0.5 + 1 / 3)))).toBe(true); // halfway between the strides
      expect(near(back.mixAt(1, rad(side * (90 - 0.5 * BACK_BAND))).t, 0.15625)).toBe(true); // smoothstep(1/4)
    }
    expect(near(back.mixAt(1, rad(180)).stride, 0.5 + 0.5 / 1.5)).toBe(true);

    // sideways too
    const ways = testWays();
    expect(ways.sideways).toBe(true);
    expect(ways.directional).toBe(true);
    const around = [
      { d: 0, a: Way.Forward, b: Way.Right },
      { d: 30, a: Way.Forward, b: Way.Right },
      { d: 89, a: Way.Forward, b: Way.Right },
      { d: 91, a: Way.Right, b: Way.Backward },
      { d: 170, a: Way.Right, b: Way.Backward },
      { d: -30, a: Way.Forward, b: Way.Left },
      { d: -120, a: Way.Left, b: Way.Backward },
      { d: 330, a: Way.Forward, b: Way.Left }, // -30
    ];
    // forward, to the right (+y on the field), backward, to the left
    const unit = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ];
    const strideOf = (way: Way, speed: number) => strideAt(must(ways.strides[way]), speed);
    for (const speed of [0.3, 1, 4]) {
      for (const w of around) {
        const m = ways.mixAt(speed, rad(w.d));
        expect(m.a, `${w.d}`).toBe(w.a);
        expect(m.b, `${w.d}`).toBe(w.b);
        // a foot on the ground goes against the way gone: the ways' feet by
        // their weights and strides, along it, as far as the stride of the mix
        const ua = must(unit[m.a]);
        const ub = must(unit[m.b]);
        const sa = (1 - m.t) * strideOf(m.a, speed);
        const sb = m.t * strideOf(m.b, speed);
        const foot = [(ua[0] ?? 0) * sa + (ub[0] ?? 0) * sb, (ua[1] ?? 0) * sa + (ub[1] ?? 0) * sb];
        // (the clips' way from the hips turned)
        const clip = GaitWays.clipWay(rad(w.d));
        const way = [Math.cos(clip), Math.sin(clip)];
        const [fx = 0, fy = 0] = foot;
        const [wx = 0, wy = 0] = way;
        expect(Math.abs(fx * wy - fy * wx), `${w.d} at ${speed}`).toBeLessThan(1e-4);
        expect(near(fx * wx + fy * wy, m.stride)).toBe(true);
        expect(m.t).toBeGreaterThanOrEqual(0);
        expect(m.t).toBeLessThanOrEqual(1);
      }
      // straight each way: that way alone, its stride; left and right alike
      expect(ways.mixAt(speed, 0).t).toBe(0);
      expect(near(ways.mixAt(speed, 0).stride, strideOf(Way.Forward, speed))).toBe(true);
      for (const side of [1, -1]) {
        const m = ways.mixAt(speed, rad(side * 90));
        const sideWay = side > 0 ? Way.Right : Way.Left;
        expect((m.b === sideWay && near(m.t, 1)) || (m.a === sideWay && near(m.t, 0))).toBe(true);
        expect(near(m.stride, strideOf(Way.Right, speed))).toBe(true);
        const l = ways.mixAt(speed, rad(side * 45));
        const r = ways.mixAt(speed, rad(-side * 45));
        expect(near(l.t, r.t) && near(l.stride, r.stride)).toBe(true);
      }
      expect(near(ways.mixAt(speed, rad(180)).t, 1)).toBe(true);
      expect(near(ways.mixAt(speed, rad(180)).stride, strideOf(Way.Backward, speed))).toBe(true);
    }
    // without backward ones, sideways mixed with the forward ones (played backward)
    const sideOnly = new GaitWays([
      STRIDES,
      must(ways.strides[Way.Right]),
      [],
      must(ways.strides[Way.Left]),
    ]);
    expect(sideOnly.directional).toBe(true);
    expect(near(sideOnly.mixAt(3, rad(180)).stride, 2.5)).toBe(true);
    // one side only: not sideways
    const oneSide = new GaitWays([STRIDES, [], [], must(ways.strides[Way.Left])]);
    expect(oneSide.sideways).toBe(false);
    expect(oneSide.directional).toBe(false);
  });

  it('turns the hips toward the way gone up to TWIST_FULL with sideways clips, the clips going the rest of the way', () => {
    const ways = new GaitWays([STRIDES, [], [], []]);
    expect(ways.twistAt(rad(20))).toBe(0);
    const back = new GaitWays([STRIDES, [], [{ speed: 0.5, stride: 0.5 }], []]);
    expect(back.twistAt(rad(20))).toBe(0);
    const side = [{ speed: 0.5, stride: 0.4 }];
    const all = new GaitWays([STRIDES, side, [{ speed: 0.5, stride: 0.5 }], side]);
    expect(TWIST_FULL).toBe(30);
    const cases = [
      [0, 0, 0],
      [20, 20, 0],
      [30, 30, 0],
      [60, 15, 45],
      [90, 0, 90],
      [120, -15, 135],
      [160, -20, 180],
      [180, 0, 180],
      [-20, -20, 0],
      [-60, -15, -45],
      [-120, 15, -135],
      [340, -20, 0],
    ];
    for (const [toward = 0, twist = 0, clip = 0] of cases) {
      const t = deg(all.twistAt(rad(toward)));
      const c = deg(GaitWays.clipWay(rad(toward)));
      expect(Math.abs(t - twist), `${toward}: ${t}`).toBeLessThan(1e-3);
      expect(Math.abs(wrap(c - clip)), `${toward}: ${c}`).toBeLessThan(1e-3);
      // the hips' turn and the clips' way: the way gone
      expect(Math.abs(wrap(t + c - toward))).toBeLessThan(1e-3);
    }
    // straight forward: the forward clips alone at once (a figure running a little off its body direction)
    expect(all.mixAt(4, rad(25)).t).toBe(0);
    expect(near(all.mixAt(4, rad(25)).stride, strideAt(STRIDES, 4))).toBe(true);
  });

  it('walks on whichever way the player goes, each move by the stride of the ways mixed for it', () => {
    const ways = testWays();
    // backward at 2 m/s: 0.2 m a cycle, over 1.5 m strides
    let t = table(straight(6, -2), 0.1, ways);
    expect(t.ways.equals(ways)).toBe(true);
    const gaitOf = (x: GaitTable, i: number) => x.motion(0, i, false, 0).gait;
    expect(near(gaitOf(t, 5) - gaitOf(t, 0), (5 * 0.2) / 1.5)).toBe(true);
    // sideways (facing +y, going +x: to the left) at 1 m/s
    t = table(straight(6, 1, 90), 0.1, ways);
    const left = ways.mixAt(1, -0.5 * Math.PI);
    expect(left.b).toBe(Way.Left);
    expect(near(gaitOf(t, 5) - gaitOf(t, 0), (5 * 0.1) / left.stride)).toBe(true);
    // diagonally back and to the right at 1.5 m/s
    const diagonal = Array.from({ length: 6 }, (_, i) =>
      frame([{ index: 0, x: -0.15 * i * Math.SQRT1_2, y: 0.15 * i * Math.SQRT1_2, body: 0 }]),
    );
    t = table(diagonal, 0.1, ways);
    const backRight = ways.mixAt(1.5, 0.75 * Math.PI);
    expect(backRight.a).toBe(Way.Right);
    expect(backRight.b).toBe(Way.Backward);
    expect(near(gaitOf(t, 5) - gaitOf(t, 0), (5 * 0.15) / backRight.stride)).toBe(true);
    // forward only: backward takes it back (the classic way)
    t = table(straight(6, -2), 0.1, STRIDES);
    expect(near(gaitOf(t, 5) - gaitOf(t, 0), (-5 * 0.2) / 1.75)).toBe(true);
    expect(t.ways.directional).toBe(false);
    // the same ways: kept; others: again
    const live = store(straight(6, -2));
    const kept = gaitTableOf(live, ways, 0.1);
    expect(gaitTableOf(live, testWays(), 0.1)).toBe(kept);
    const otherLeft = [{ speed: 0.5, stride: 0.3 }, ...must(ways.strides[Way.Left]).slice(1)];
    const other = new GaitWays([
      STRIDES,
      must(ways.strides[Way.Right]),
      must(ways.strides[Way.Backward]),
      otherLeft,
    ]);
    expect(other.equals(ways)).toBe(false);
    expect(gaitTableOf(live, other, 0.1)).not.toBe(kept);
  });

  it('turns the legs after the body: how far they lag, how fast they turn, the steps they take', () => {
    // standing, the body turned 90 degrees to the right between frames 9 and 10
    const turning = (to: number, jumpX = 0) =>
      Array.from({ length: 20 }, (_, i) =>
        frame([{ index: 0, x: i >= 10 ? jumpX : 0, y: 0, body: i >= 10 ? to : 0 }]),
      );
    let t = table(turning(90));
    const lag = (m: FigureMotion) => m.lag ?? NaN;
    const steps = (m: FigureMotion) => m.steps ?? NaN;
    const rate = (m: FigureMotion) => m.turnRate ?? NaN;
    // halfway through the turn: the body at 45, the legs at 3.75 (11.25 / 3)
    let m = t.motion(0, 9, true, 0.5);
    expect(near(lag(m), 45 - 3.75), `${lag(m)}`).toBe(true);
    // a cycle after: the legs halfway (0, 45 and 90 averaged)
    m = t.motion(0, 11, true, 0);
    expect(near(lag(m), 45)).toBe(true);
    expect(near(rate(m), 300, 1), `${rate(m)}`).toBe(true);
    // the steps: the legs at 15 (a sixth of a step), then 45 (a third more)
    expect(near(steps(m), (0.5 * 90) / TURN_STEP_ANGLE), `${steps(m)}`).toBe(true);
    // between the frames: in a line (a third more at 12)
    expect(near(steps(t.motion(0, 11, true, 0.5)), (45 + 15) / TURN_STEP_ANGLE)).toBe(true);
    // TURN_LAG after the turn: caught up, still; a step each TURN_STEP_ANGLE
    m = t.motion(0, 13, true, 0);
    expect(near(lag(m), 0)).toBe(true);
    expect(near(steps(m), 90 / TURN_STEP_ANGLE)).toBe(true);
    m = t.motion(0, 15, true, 0.5);
    expect(near(rate(m), 0)).toBe(true);
    expect(near(steps(m), 90 / TURN_STEP_ANGLE)).toBe(true);
    // before the turn: nothing
    m = t.motion(0, 5, true, 0.5);
    expect(near(lag(m), 0) && near(rate(m), 0) && near(steps(m), 0)).toBe(true);
    // however fast: at most TURN_STEPS_MAX a cycle (spinning, 170 a cycle twice:
    // the legs at 28.3, 113.3, 226.7, 311.7, 340, the three in the middle held)
    const spinning = Array.from({ length: 20 }, (_, i) =>
      frame([{ index: 0, x: 0, y: 0, body: i >= 11 ? -20 : i >= 10 ? 170 : 0 }]),
    );
    t = table(spinning);
    for (let i = 0; i + 1 < t.frameCount; ++i) {
      const d = steps(t.motion(0, i + 1, true, 0)) - steps(t.motion(0, i, true, 0));
      expect(d, `${i}`).toBeGreaterThanOrEqual(0);
      expect(d, `${i}`).toBeLessThanOrEqual(TURN_STEPS_MAX + 1e-9);
    }
    const ends = (2 * (85 / 3)) / TURN_STEP_ANGLE;
    expect(near(steps(t.motion(0, 15, true, 0)), ends + 3 * TURN_STEPS_MAX)).toBe(true);
    // a turn of 170 is not held: about 1.9 steps
    t = table(turning(170));
    expect(near(steps(t.motion(0, 15, true, 0)), 170 / TURN_STEP_ANGLE)).toBe(true);

    // to the left: the lag and the rate the other way, the turn counted the same
    t = table(turning(-90));
    m = t.motion(0, 11, true, 0);
    expect(near(lag(m), -45)).toBe(true);
    expect(near(rate(m), -300, 1)).toBe(true);
    expect(near(steps(m), 45 / TURN_STEP_ANGLE)).toBe(true);

    // across 180: from 170 to -170 is 20 degrees to the right
    const across = Array.from({ length: 20 }, (_, i) =>
      frame([{ index: 0, x: 0, y: 0, body: i >= 10 ? -170 : 170 }]),
    );
    t = table(across);
    m = t.motion(0, 11, true, 0);
    expect(near(lag(m), 10), `${lag(m)}`).toBe(true);
    expect(rate(m)).toBeGreaterThan(0);
    expect(near(steps(t.motion(0, 15, true, 0)), 20 / TURN_STEP_ANGLE)).toBe(true);

    // a move (a free kick's placing): the legs start again in the body direction
    t = table(turning(90, 5));
    m = t.motion(0, 11, true, 0);
    expect(near(lag(m), 0) && near(steps(m), 0) && near(rate(m), 0)).toBe(true);
    // out of the game for a frame: the same
    const gone = turning(90);
    gone[10] = frame([]);
    t = table(gone);
    m = t.motion(0, 12, true, 0);
    expect(near(lag(m), 0) && near(steps(m), 0)).toBe(true);

    // live: frames added one by one give the same (the store keeps every
    // frame: rcssmonitor's dropped frames are not ported, plan S3)
    const all = turning(90);
    const once = table(all);
    const some: Frame[] = [];
    const live = store(some);
    for (const f of all) {
      some.push(f);
      gaitTableOf(live, STRIDES, 0.1);
    }
    const walked = gaitTableOf(live, STRIDES, 0.1);
    for (let i = 0; i + 1 < all.length; ++i) {
      const a = once.motion(0, i, true, 0.25);
      const b = walked.motion(0, i, true, 0.25);
      expect(
        near(lag(a), lag(b)) && near(steps(a), steps(b)) && near(rate(a), rate(b)),
        `${i}`,
      ).toBe(true);
    }
  });
});
