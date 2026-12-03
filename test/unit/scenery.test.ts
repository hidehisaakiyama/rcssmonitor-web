import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PITCH } from '../../src/core/constants';
import type { Frame } from '../../src/core/frame';
import type { GameStore } from '../../src/core/game-store';
import {
  applySettings,
  defaultTargets,
  resetPlayersAndBall3d,
  resetView3d,
  settingsFromUrl,
  snapshot,
} from '../../src/options/settings';
import { ballSpinAt, MAX_ROLL, pentagonCenters } from '../../src/view/render3d/ball';
import { TEXTURE_AREA } from '../../src/view/render3d/scene-math';
import { GRASS, grassBands } from '../../src/view/render3d/scenery';

describe('the grass', () => {
  it('is mowed in stripes across the pitch, an edge on the halfway line', () => {
    const bands = grassBands();
    expect(bands[0]?.from).toBe(-TEXTURE_AREA.length / 2);
    expect(bands.at(-1)?.to).toBe(TEXTURE_AREA.length / 2);
    for (let i = 1; i < bands.length; ++i) {
      expect(bands[i]?.from).toBe(bands[i - 1]?.to);
      expect(bands[i]?.dark).not.toBe(bands[i - 1]?.dark);
    }
    expect(bands.some((b) => b.from === 0)).toBe(true);
    // 20 across the pitch.
    expect(
      bands.filter((b) => b.from >= -PITCH.length / 2 && b.to <= PITCH.length / 2),
    ).toHaveLength(20);
    expect(GRASS.width).toBeCloseTo(5.25);
  });
});

describe('the ball', () => {
  /** The ball at `xs[i]` in frame i, in the play mode `modes[i]` (all the same by default). */
  const frames = (xs: number[], modes: number[] = []): GameStore =>
    ({
      frameCount: xs.length,
      frame: (i: number) =>
        ({ mode: modes[i] ?? 0, ball: { x: xs[i] ?? 0, y: 0, vx: 0, vy: 0 } }) as unknown as Frame,
    }) as unknown as GameStore;
  const angle = (q: Quaternion) => 2 * Math.acos(Math.min(1, Math.abs(q.w)));

  it('has the twelve pentagons of a football', () => {
    const { centers, toward } = pentagonCenters();
    expect(centers).toHaveLength(12);
    for (let i = 0; i < 12; ++i) {
      // Each toward a neighbor, 63.4 degrees off.
      expect((centers[i]?.angleTo(toward[i] ?? new Vector3()) ?? 0) * (180 / Math.PI)).toBeCloseTo(
        63.43,
        1,
      );
    }
  });

  it('rolls as far as it goes, the same however the frame is reached', () => {
    const r = 0.1;
    // 0.05 m a cycle along +x, then still, then a placement.
    const store = frames([0, 0.05, 0.1, 0.15, 0.15, 30]);
    expect(angle(ballSpinAt(store, 0, 0, r))).toBeCloseTo(0);
    expect(angle(ballSpinAt(store, 2, 0, r))).toBeCloseTo(1); // 0.1 m over 0.1 m
    expect(angle(ballSpinAt(store, 1, 0.5, r))).toBeCloseTo(0.75);
    // Along +x, it turns about -Z: its top goes forward.
    const q = ballSpinAt(store, 3, 0, r);
    const top = new Vector3(0, 1, 0).applyQuaternion(q);
    expect(top.x).toBeGreaterThan(0);
    expect(ballSpinAt(store, 4, 0, r).equals(q)).toBe(true); // still
    expect(ballSpinAt(store, 5, 0, r).equals(q)).toBe(true); // placed, not rolled
    expect(ballSpinAt(store, 3, 0, r).equals(ballSpinAt(store, 3, 0, r))).toBe(true);
    // A fast ball: at most MAX_ROLL a cycle.
    expect(angle(ballSpinAt(frames([0, 2]), 1, 0, r))).toBeCloseTo(MAX_ROLL);
  });

  it('does not roll where it was placed, by the rules of the interpolation', () => {
    const r = 0.1;
    // More than 4 m in a cycle (faster than the ball can go).
    expect(angle(ballSpinAt(frames([0, 4.5]), 1, 0, r))).toBeCloseTo(0);
    expect(angle(ballSpinAt(frames([0, 4.5]), 0, 0.5, r))).toBeCloseTo(0);
    // A change of the play mode, however near (a free kick placed).
    expect(angle(ballSpinAt(frames([0, 0.05], [2, 3]), 1, 0, r))).toBeCloseTo(0);
    expect(angle(ballSpinAt(frames([0, 0.05], [2, 3]), 0, 0.5, r))).toBeCloseTo(0);
    expect(angle(ballSpinAt(frames([0, 0.05], [2, 2]), 1, 0, r))).toBeCloseTo(0.5);
  });
});

describe('the scenery settings', () => {
  it('are on by default, in the 3D tab (the ball pattern in the Players & Ball tab)', () => {
    const t = defaultTargets();
    const a = t.app;
    expect([a.grass3d, a.sky3d, a.stands3d, a.ballPattern3d]).toEqual([
      'stripes',
      true,
      true,
      true,
    ]);
    expect(
      applySettings(t, {
        grass_3d: 'realistic',
        sky_3d: false,
        stands_3d: false,
        ball_pattern_3d: false,
      }),
    ).toHaveLength(4);
    expect([a.grass3d, a.sky3d, a.stands3d, a.ballPattern3d]).toEqual([
      'realistic',
      false,
      false,
      false,
    ]);
    resetView3d(a);
    expect([a.grass3d, a.sky3d, a.stands3d, a.ballPattern3d]).toEqual([
      'stripes',
      true,
      true,
      false,
    ]);
    resetPlayersAndBall3d(a);
    expect(a.ballPattern3d).toBe(true);
  });

  it('read the on and off of earlier versions as the new choices (U25)', () => {
    const t = defaultTargets();
    const a = t.app;
    expect(a.shadows3d).toBe('simple');
    // Saved: the shadows' on was the shadow map; now the default, simple.
    expect(applySettings(t, { shadows_3d: false, grass_stripes_3d: false })).toEqual([
      'shadows_3d',
      'grass_stripes_3d',
    ]);
    expect([a.shadows3d, a.grass3d]).toEqual(['off', 'plain']);
    applySettings(t, { shadows_3d: true, grass_stripes_3d: true });
    expect([a.shadows3d, a.grass3d]).toEqual(['simple', 'stripes']);
    // Not saved under the old name again.
    expect(snapshot(t)).not.toHaveProperty('grass_stripes_3d');
    expect(snapshot(t)).toMatchObject({ shadows_3d: 'simple', grass_3d: 'stripes' });
    // In the URL, as rcssmonitor's on and off, or the new names.
    expect(settingsFromUrl(new URLSearchParams('shadows_3d=on&grass-stripes-3d=off'))).toEqual({
      shadows_3d: 'simple',
      grass_3d: 'plain',
    });
    expect(settingsFromUrl(new URLSearchParams('shadows_3d=off&grass_3d=realistic'))).toEqual({
      shadows_3d: 'off',
      grass_3d: 'realistic',
    });
    expect(settingsFromUrl(new URLSearchParams('shadows_3d=detailed'))).toEqual({
      shadows_3d: 'detailed',
    });
    // An unknown name is left out (as rcssmonitor); 1 is on.
    expect(settingsFromUrl(new URLSearchParams('shadows_3d=soft&grass_3d=1'))).toEqual({
      grass_3d: 'stripes',
    });
  });
});
