// How tall the players are drawn in 3D (docs/plan/2026-12-05-00_figure-motion.md
// 4.1, D6): rcssmonitor's SceneBuilder (test/test_scene_builder.cpp
// heights, figures): the cylinders by the height ratio, the human figures a
// person's height times it and figure_scale_3d, the player camera's doubt.
import { describe, expect, it } from 'vitest';
import { DEFAULT_PLAYER_TYPE, DEFAULT_SERVER_PARAM } from '../../src/core/params';
import {
  BODY_HEIGHT,
  FIGURE_PICK_SCALE,
  FIGURE_SCALE_3D,
  HEAD_GAP,
  HEAD_RADIUS,
  heightRatio,
  PERSON_HEIGHT,
  playerHeights,
  shownHeightRatio,
} from '../../src/view/render3d/scene-math';

describe('the heights of the players in 3D', () => {
  const sp = DEFAULT_SERVER_PARAM;
  const type = DEFAULT_PLAYER_TYPE;
  const longer = { ...type, kickable_margin: sp.kickable_margin + 0.1 };
  const ratio = (sp.player_size + sp.kickable_margin + 0.1) / (sp.player_size + sp.kickable_margin);

  it('draws a cylinder as tall as the type, its head on it', () => {
    expect(heightRatio(longer, sp)).toBeCloseTo(ratio, 6);
    expect(ratio).toBeGreaterThan(1.05);
    const h = playerHeights(heightRatio(longer, sp), type.player_size, null);
    const body = BODY_HEIGHT * ratio;
    expect(h.body).toBeCloseTo(body, 6);
    expect(h.head).toBeCloseTo(body + HEAD_GAP + HEAD_RADIUS, 6);
    expect(h.top).toBeCloseTo(h.head + HEAD_RADIUS, 6);
    expect(h.figure).toBe(0);
    expect(h.pickRadius).toBe(type.player_size);
    expect(h.shadowWidth).toBe(2 * type.player_size);
    // of the default height: as before
    const d = playerHeights(1, type.player_size, null);
    expect([d.body, d.head]).toEqual([BODY_HEIGHT, BODY_HEIGHT + HEAD_GAP + HEAD_RADIUS]);
  });

  it('draws a figure a person height times the ratio and the scale, picked as wide', () => {
    expect(FIGURE_SCALE_3D).toMatchObject({ min: 0.8, max: 1.5, default: 1 });
    const h = playerHeights(ratio, type.player_size, 1.2);
    const height = PERSON_HEIGHT * ratio * 1.2;
    expect(h.figure).toBeCloseTo(height, 6);
    expect(h.top).toBeCloseTo(height, 6);
    expect(h.head).toBeCloseTo(height - HEAD_RADIUS, 6);
    expect(h.body).toBeCloseTo(height - 2 * HEAD_RADIUS - HEAD_GAP, 6);
    // as wide as the web version's figures at 1.2 times a person, wider when taller
    expect(h.pickRadius).toBeCloseTo(
      (type.player_size * FIGURE_PICK_SCALE * height) / PERSON_HEIGHT,
      6,
    );
    expect(playerHeights(1, type.player_size, 1).pickRadius).toBeCloseTo(
      type.player_size * FIGURE_PICK_SCALE,
      6,
    );
    // its simple shadow as wide as the body, scaled with the figure
    expect(h.shadowWidth).toBeCloseTo((2 * type.player_size * height) / PERSON_HEIGHT, 6);
  });

  it('draws a player of the default height as far as the player camera is not sure who it is', () => {
    expect(shownHeightRatio(ratio, 1)).toBeCloseTo(ratio, 6);
    expect(shownHeightRatio(ratio, 0)).toBe(1);
    expect(shownHeightRatio(ratio, 0.5)).toBeCloseTo(1 + (ratio - 1) / 2, 6);
    expect(shownHeightRatio(ratio, 2)).toBeCloseTo(ratio, 6); // within 0-1
  });
});
