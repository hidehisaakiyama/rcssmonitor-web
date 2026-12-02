// The controls of the 3D view and the focus point
// (docs/plan/2026-12-02-00_desktop-port.md §D): the camera's zoom (W14) and
// the focus point's look (W15), after rcssmonitor's test_cameras_3d and
// test_overlay_math.
import { Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import { PlayerStateBit } from '../../src/core/constants';
import { disabledPlayer, type PlayerState } from '../../src/core/frame';
import type { Vec2 } from '../../src/core/geometry';
import { DEFAULT_PLAYER_TYPE } from '../../src/core/params';
import {
  FOCUS_NOISE_STEPS,
  focusNoiseLines,
  focusPointOf,
  focusTicks,
} from '../../src/view/overlay-math';
import {
  CLOSEUP_RANGE,
  dollyPose,
  topHalfSize,
  topView,
  ZOOM,
  zoomCamera,
} from '../../src/view/render3d/cameras';
import { boneBox } from '../../src/view/render3d/figures/head-center';
import { TEXTURE_AREA } from '../../src/view/render3d/scene-math';

const near = (a: Vec2, b: Vec2, eps = 1e-9) => Math.hypot(a.x - b.x, a.y - b.y) < eps;
const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

describe("the 3D camera's zoom", () => {
  it('moves the camera along the way to what it looks at, within 3 to 400 m', () => {
    const pose = { position: { x: 0, y: 60, z: 80 }, target: { x: 0, y: 0, z: 0 }, fov: 35 }; // 100 m
    const half = dollyPose(pose, 0.5);
    expect(half.position).toEqual({ x: 0, y: 30, z: 40 });
    expect(half.target).toEqual(pose.target);
    expect(half.fov).toBe(35);
    const nearest = dollyPose(pose, 0.001).position;
    expect(Math.hypot(nearest.x, nearest.y, nearest.z)).toBeCloseTo(ZOOM.minDistance, 9);
    const farthest = dollyPose(pose, 1000).position;
    expect(Math.hypot(farthest.x, farthest.y, farthest.z)).toBeCloseTo(ZOOM.maxDistance, 9);
  });

  it("zooms the following cameras within 0.04 to 4, the close-ups' distance within its range", () => {
    const z = { zoom: 1, closeupDistance: 12 };
    expect(zoomCamera('broadcast', z, 1 / 1.5)).toEqual({ zoom: 1 / 1.5, closeupDistance: 12 });
    expect(zoomCamera('goal-left', z, 0.0001).zoom).toBe(ZOOM.min);
    expect(zoomCamera('top', z, 100000).zoom).toBe(ZOOM.max);
    expect(zoomCamera('player', z, 1.5).zoom).toBe(1.5);
    // The close-ups: their distance (the setting), not the zoom.
    expect(zoomCamera('closeup-ball', z, 1 / 1.5)).toEqual({ zoom: 1, closeupDistance: 8 });
    expect(zoomCamera('closeup-player', z, 100).closeupDistance).toBe(CLOSEUP_RANGE.distance.max);
    expect(zoomCamera('closeup-player', z, 0.01).closeupDistance).toBe(CLOSEUP_RANGE.distance.min);
    // The free one is moved by dollyPose.
    expect(zoomCamera('free', z, 0.5)).toEqual(z);
  });

  it('shows the top view half as high around the ball, within the drawn ground', () => {
    const aspect = 16 / 9;
    const whole = topView(aspect, 1, { x: 20, y: 10 });
    expect(whole).toEqual({ x: 0, z: 0, ...topHalfSize(aspect) });
    const half = topView(aspect, 0.5, { x: 10, y: 5 });
    expect(half.halfHeight).toBeCloseTo(whole.halfHeight / 2, 9);
    expect([half.x, half.z]).toEqual([10, 5]);
    // Near a corner: within the ground image.
    const corner = topView(aspect, 0.5, { x: 52, y: 33 });
    expect(corner.x + corner.halfWidth).toBeCloseTo(TEXTURE_AREA.length / 2, 9);
    expect(corner.z + corner.halfHeight).toBeCloseTo(TEXTURE_AREA.width / 2, 9);
  });
});

/** A connected player at (x, y) facing `body`, with a view and a focus point. */
const player = (
  x: number,
  y: number,
  body: number,
  extra: Partial<PlayerState> = {},
): PlayerState => ({
  ...disabledPlayer(0),
  state: PlayerStateBit.Stand,
  x,
  y,
  body,
  viewWidth: 90,
  ...extra,
});

/** The player at the origin facing +x with a view, its focus point 10 m ahead. */
const focusPlayer = (viewWidth: number) =>
  player(0, 0, 0, { neck: 0, viewWidth, focusPoint: { dist: 10, dir: 0 } });

const angleOf = (q: Vec2) => (Math.atan2(q.y, q.x) * 180) / Math.PI;

describe('the focus point', () => {
  it('is along body + neck + focus direction, at the focus distance', () => {
    const p = player(1, 2, 30, { neck: 30, focusPoint: { dist: 0, dir: 30 } });
    expect(focusPointOf(p)).toBeNull(); // no focus distance
    const fp = focusPointOf({ ...p, focusPoint: { dist: 4, dir: 30 } });
    expect(fp && near(fp, { x: 1, y: 6 }, 1e-9)).toBe(true);
  });

  it('has a reticle of four ticks, one along the direction, through the circle', () => {
    const ends = focusTicks({ x: 10, y: 5 }, 2, 90);
    expect(ends).toHaveLength(8);
    // Along the direction (+y), from half to 1.5 times the radius.
    expect(near(ends[0] as Vec2, { x: 10, y: 6 })).toBe(true);
    expect(near(ends[1] as Vec2, { x: 10, y: 8 })).toBe(true);
    // Then turned by 90 degrees each.
    expect(near(ends[3] as Vec2, { x: 7, y: 5 })).toBe(true);
    expect(near(ends[5] as Vec2, { x: 10, y: 2 })).toBe(true);
    expect(near(ends[7] as Vec2, { x: 13, y: 5 })).toBe(true);
  });

  it('has no lines of the same noise without a focus point or a view, or with both rates 0', () => {
    const type = DEFAULT_PLAYER_TYPE;
    expect(focusNoiseLines(type, focusPlayer(90))).toHaveLength(FOCUS_NOISE_STEPS.length);
    expect(focusNoiseLines(type, { ...focusPlayer(90), focusPoint: { dist: 0, dir: 0 } })).toEqual(
      [],
    );
    expect(focusNoiseLines(type, focusPlayer(0))).toEqual([]); // no view
    expect(
      focusNoiseLines({ dist_noise_rate: 0, focus_dist_noise_rate: 0 }, focusPlayer(90)),
    ).toEqual([]);
  });

  it('has ellipses of the same noise with the same rates, cut to the view', () => {
    const p = focusPlayer(180);
    const origin = { x: 0, y: 0 };
    const focus = { x: 10, y: 0 };
    const lines = focusNoiseLines(DEFAULT_PLAYER_TYPE, p);
    expect(lines).toHaveLength(3);
    lines.forEach((step, i) => {
      const sum = 10 + (FOCUS_NOISE_STEPS[i] ?? 0);
      // Each ellipse goes behind the player, and the cut leaves one line.
      expect(step).toHaveLength(1);
      const line = step[0] as Vec2[];
      expect(line.length).toBeGreaterThan(40);
      for (const q of line) {
        expect(Math.abs(dist(q, origin) + dist(q, focus) - sum)).toBeLessThan(0.05);
        expect(q.x).toBeGreaterThan(-1e-6); // in front
      }
      // The ends on the side of the view, where y + hypot(10, y) = sum.
      const y = (sum * sum - 100) / (2 * sum);
      const first = line[0] as Vec2;
      const last = line[line.length - 1] as Vec2;
      expect(Math.abs(first.x)).toBeLessThan(1e-6);
      expect(Math.abs(last.x)).toBeLessThan(1e-6);
      expect(Math.abs(Math.abs(first.y) - y)).toBeLessThan(0.05);
      expect(Math.abs(first.y + last.y)).toBeLessThan(0.1);
      // The far end ahead of the focus point, by half the step.
      expect(Math.abs(Math.max(...line.map((q) => q.x)) - (5 + sum / 2))).toBeLessThan(0.05);
    });
  });

  it('cuts the lines to a narrow view; a line that the view does not cut stays closed', () => {
    const lines = focusNoiseLines(DEFAULT_PLAYER_TYPE, focusPlayer(60));
    expect(lines).toHaveLength(3);
    for (const step of lines) {
      expect(step).toHaveLength(1);
      const line = step[0] as Vec2[];
      for (const q of line) {
        expect(Math.abs(angleOf(q))).toBeLessThan(30 + 1e-6);
      }
      // From one side of the view to the other.
      expect(Math.abs(Math.abs(angleOf(line[0] as Vec2)) - 30)).toBeLessThan(1e-6);
      expect(Math.abs(Math.abs(angleOf(line[line.length - 1] as Vec2)) - 30)).toBeLessThan(1e-6);
    }
    // The rate of the focus distance much larger: nearly circles around the
    // focus point 20 m ahead, and the player outside. A view of 90 degrees
    // has the first one whole (closed); a view of 20 cuts it into the near
    // and the far sides.
    const focused = { dist_noise_rate: 0.001, focus_dist_noise_rate: 0.05 };
    const far = { ...focusPlayer(90), focusPoint: { dist: 20, dir: 0 } };
    let first = focusNoiseLines(focused, far)[0] ?? [];
    expect(first).toHaveLength(1);
    const ring = first[0] as Vec2[];
    expect(near(ring[0] as Vec2, ring[ring.length - 1] as Vec2)).toBe(true);
    first = focusNoiseLines(focused, { ...far, viewWidth: 20 })[0] ?? [];
    expect(first).toHaveLength(2);
    for (const line of first) {
      expect(line.length).toBeGreaterThanOrEqual(2);
      for (const q of line) {
        expect(Math.abs(angleOf(q))).toBeLessThan(10 + 1e-6);
      }
    }
    // One nearer than the focus point, the other farther.
    const [a, b] = first as [Vec2[], Vec2[]];
    expect(((a[0] as Vec2).x - 20) * ((b[0] as Vec2).x - 20)).toBeLessThan(0);
  });

  it('has the lines of the weighted sum with different rates', () => {
    const type = { dist_noise_rate: 0.02, focus_dist_noise_rate: 0.01 };
    const origin = { x: 0, y: 0 };
    const focus = { x: 10, y: 0 };
    const lines = focusNoiseLines(type, focusPlayer(180));
    expect(lines).toHaveLength(3);
    lines.forEach((step, i) => {
      // The smallest is 0.01 * 10 at the player; the step weighted by the mean rate.
      const level = 0.1 + 0.015 * (FOCUS_NOISE_STEPS[i] ?? 0);
      expect(step.length).toBeGreaterThan(0);
      for (const line of step) {
        for (const q of line) {
          expect(Math.abs(0.02 * dist(q, origin) + 0.01 * dist(q, focus) - level)).toBeLessThan(
            0.001,
          );
        }
      }
    });
  });
});

describe("the center of a figure's head", () => {
  // Four vertices: two moved by bone 1 alone, one by bone 1 in two slots
  // (0.3 + 0.3), one mostly by bone 0 (0.6 of bone 0, 0.4 of bone 1).
  const positions = [0, 1, 0, 0, 3, 0, 2, 2, 0, 9, 9, 9];
  const skinIndex = [1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 2, 0, 0, 1, 0, 0];
  const skinWeight = [1, 0, 0, 0, 1, 0, 0, 0, 0.3, 0.3, 0.4, 0, 0.6, 0.4, 0, 0];

  it("boxes the vertices that the bone moves most, in the bone's space", () => {
    const box = boneBox(positions, skinIndex, skinWeight, 1, new Matrix4());
    expect(box.min.toArray()).toEqual([0, 1, 0]);
    expect(box.max.toArray()).toEqual([2, 3, 0]);
    // Into the bone's space: here the bone is 1 m up.
    const up = boneBox(
      positions,
      skinIndex,
      skinWeight,
      1,
      new Matrix4().makeTranslation(0, -1, 0),
    );
    expect(up.getCenter(up.min.clone()).toArray()).toEqual([1, 1, 0]);
  });

  it('grows a box over several meshes, and stays empty for a bone that moves none', () => {
    const box = boneBox(positions, skinIndex, skinWeight, 1, new Matrix4());
    boneBox([5, 5, 5], [1, 0, 0, 0], [1, 0, 0, 0], 1, new Matrix4(), box);
    expect(box.max.toArray()).toEqual([5, 5, 5]);
    expect(boneBox(positions, skinIndex, skinWeight, 3, new Matrix4()).isEmpty()).toBe(true);
  });
});
