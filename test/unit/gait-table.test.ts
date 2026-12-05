// The gait table (docs/plan/2026-12-05-00_figure-motion.md 4.1): the
// scenes and values of rcssmonitor's test/test_gait_table.cpp (strideAt,
// walked, backward, notWalked, velocity, live).
import { describe, expect, it } from 'vitest';
import { MAX_PLAYER } from '../../src/core/constants';
import { disabledPlayer, type Frame } from '../../src/core/frame';
import type { GameStore } from '../../src/core/game-store';
import {
  GaitTable,
  gaitTableOf,
  strideAt,
  type GaitStride,
} from '../../src/view/render3d/figures/gait-table';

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

function table(frames: Frame[], step = 0.1, strides = STRIDES): GaitTable {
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
