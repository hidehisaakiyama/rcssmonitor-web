import type { LineSegments } from 'three';
import { describe, expect, it } from 'vitest';
import { PlayerStateBit, Side } from '../../src/core/constants';
import { disabledPlayer, type Frame, type PlayerState } from '../../src/core/frame';
import { DEFAULT_PLAYER_TYPE, DEFAULT_SERVER_PARAM } from '../../src/core/params';
import { polar, rotate, type Vec2 } from '../../src/core/geometry';
import type { ServerParam } from '../../src/core/params';
import {
  arcThrough,
  ballPath,
  catchArea,
  catchOutline,
  focusPointOf,
  kickAccel,
  tackleChances,
  tackleText,
  type CatchOutline,
} from '../../src/view/overlay-math';
import { Overlays } from '../../src/view/render3d/overlays';
import { capacityRate, staminaHue, staminaRate } from '../../src/view/render3d/scene-math';
import { ViewState } from '../../src/view/view-state';

const sp = DEFAULT_SERVER_PARAM;
const type = DEFAULT_PLAYER_TYPE;
const alive = (i: number, extra: Partial<PlayerState> = {}): PlayerState => ({
  ...disabledPlayer(i),
  state: PlayerStateBit.Stand,
  stamina: 8000,
  effort: 1,
  recovery: 1,
  viewWidth: 90,
  ...extra,
});
const ball = (x: number, y: number, vx = 0, vy = 0) => ({ x, y, vx, vy });

describe('the overlays of the players and the ball', () => {
  it('find the focus point from the face direction', () => {
    const p = alive(0, { x: 1, y: 2, body: 30, neck: 60, focusPoint: { dist: 10, dir: 0 } });
    const fp = focusPointOf(p);
    expect(fp?.x).toBeCloseTo(1);
    expect(fp?.y).toBeCloseTo(12); // 90 degrees: +y
    expect(focusPointOf(alive(0, { focusPoint: { dist: 0, dir: 0 } }))).toBeNull();
    expect(focusPointOf(alive(0))).toBeNull();
  });

  it('give the catch area, and the stretched ones only with a stretch', () => {
    const a = catchArea(sp, type);
    expect(a.catchable).toBeCloseTo(Math.hypot(sp.catchable_area_w / 2, sp.catchable_area_l));
    expect(a.catchableLength).toBe(sp.catchable_area_l);
    expect(a.stretched).toBeNull();
    const stretched = catchArea(sp, { ...type, catchable_area_l_stretch: 1.2 }).stretched;
    expect(stretched?.max).toBeCloseTo(
      Math.hypot(sp.catchable_area_w / 2, sp.catchable_area_l * 1.2),
    );
    expect(stretched?.min).toBeCloseTo(
      Math.hypot(sp.catchable_area_w / 2, sp.catchable_area_l * 0.8),
    );
    expect(stretched?.maxLength).toBeCloseTo(sp.catchable_area_l * 1.2);
    expect(stretched?.minLength).toBeCloseTo(sp.catchable_area_l * 0.8);
  });

  it('give the tackle and foul chances in the tackle box, turned with the body', () => {
    // Facing +y, the ball 1 m ahead.
    const p = alive(0, { body: 90 });
    const chances = tackleChances(sp, p, ball(0, 1));
    expect(chances?.tackle).toBeCloseTo(1 - (1 / sp.tackle_dist) ** sp.tackle_exponent);
    expect(chances?.foul).toBeCloseTo(1 - (1 / sp.tackle_dist) ** sp.foul_exponent);
    expect(tackleText({ tackle: 0.5, foul: 0.25 })).toBe('T=0.5,F=0.25');
    expect(tackleText({ tackle: 0.5, foul: null })).toBe('Tackle=0.5');
    expect(tackleText({ tackle: null, foul: 0.123456 })).toBe('Foul=0.123');
    // Far away, or beside it beyond the width: none.
    expect(tackleChances(sp, p, ball(0, 5))).toBeNull();
    expect(tackleChances(sp, p, ball(sp.tackle_width + 0.5, 0.5))).toBeNull();
  });

  it('turn an arc clockwise through a direction', () => {
    expect(arcThrough(-30, 30, 0)).toEqual({ start: -30, span: 60 });
    expect(arcThrough(30, -30, 0)).toEqual({ start: -30, span: 60 });
    expect(arcThrough(-30, 30, 180)).toEqual({ start: 30, span: 300 });
  });

  it('give where the selected player can kick the ball to, when it is kickable', () => {
    const p = alive(0, { body: 0 });
    const kick = kickAccel(sp, type, p, ball(0.5, 0, 1, 0));
    const reach = type.player_size + type.kickable_margin + sp.ball_size;
    const expected =
      sp.maxpower *
      type.kick_power_rate *
      (1 - (0.25 * (0.5 - type.player_size - sp.ball_size)) / type.kickable_margin);
    expect(kick?.maxAccel).toBeCloseTo(Math.min(expected, sp.ball_accel_max));
    expect(kick?.next).toEqual({ x: 1.5, y: 0 });
    // The speed limit around the ball and the acceleration around its next place cross.
    expect(kick?.arcs).toHaveLength(2);
    expect(kick?.arcs[0]?.radius).toBe(sp.ball_speed_max);
    // Still: only the circle of the acceleration.
    const still = kickAccel(sp, type, p, ball(0.5, 0));
    expect(still?.arcs).toEqual([
      { center: { x: 0.5, y: 0 }, radius: still?.maxAccel, start: 0, span: 360 },
    ]);
    expect(kickAccel(sp, type, p, ball(reach + 0.1, 0))).toBeNull();
  });

  it("give the ball's path without noise, until it nearly stops", () => {
    const path = ballPath(sp, ball(0, 0, 1, 0), 3, 0.01);
    expect(path.map((q) => q.x)).toEqual([
      1,
      1 + sp.ball_decay,
      1 + sp.ball_decay + sp.ball_decay ** 2,
    ]);
    expect(ballPath(sp, ball(0, 0, 0.005, 0), 10, 0.01)).toEqual([]);
    expect(ballPath(sp, ball(0, 0, 3, 0), 500, 0.01).length).toBeLessThanOrEqual(100);
  });
});

// As rcssmonitor test/test_overlay_math.cpp (catchOutline*;
// docs/plan/2026-12-02-00_desktop-port.md §A, W13).
describe('the outline of a catch area', () => {
  const withAngles = (min: number, max: number): ServerParam => ({
    ...sp,
    min_catch_angle: min,
    max_catch_angle: max,
  });
  const goalie = (x: number, y: number, body: number) => ({ x, y, body });
  const plus = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
  const expectNear = (a: Vec2 | undefined, b: Vec2) => {
    expect(a).toBeDefined();
    expect(Math.hypot((a?.x ?? NaN) - b.x, (a?.y ?? NaN) - b.y)).toBeLessThan(1e-6);
  };
  const halfWidth = sp.catchable_area_w / 2;

  it('is a circle before rcssserver 17.0.0 (and by default, when a log has no catch angles)', () => {
    expect([sp.min_catch_angle, sp.max_catch_angle]).toEqual([-180, 180]);
    const o = catchOutline(sp, goalie(1, 2, 30), sp.catchable_area_l);
    expect(o.circle).toBe(true);
    expect(o.arcs).toHaveLength(1);
    expect([o.between, o.edges]).toEqual([[], []]);
    expect(o.arcs[0]?.center).toEqual({ x: 1, y: 2 });
    expect(o.arcs[0]?.radius).toBeCloseTo(Math.hypot(halfWidth, sp.catchable_area_l), 9);
    expect(o.arcs[0]?.span).toBe(360);
  });

  it('is the arc in front and a straight side behind from rcssserver 17.0.0 (-90 to +90)', () => {
    const l = 1.4;
    const o = catchOutline(withAngles(-90, 90), goalie(1, 2, 30), l);
    const diagonal = (Math.atan2(halfWidth, l) * 180) / Math.PI;
    expect(o.circle).toBe(false);
    expect(o.arcs).toHaveLength(1);
    expect(o.between).toEqual([]);
    const arc = o.arcs[0];
    expect(arc?.radius).toBeCloseTo(Math.hypot(halfWidth, l), 9);
    expect(arc?.start).toBeCloseTo(30 - 90 - diagonal, 9);
    expect(arc?.span).toBeCloseTo(180 + diagonal * 2, 9);
    // From the arc's end to its start: the far corners of the boxes at +90
    // and -90, both half the width behind.
    const c = { x: 1, y: 2 };
    expect(o.edges).toHaveLength(2);
    expectNear(o.edges[0], plus(plus(c, polar(l, 120)), polar(halfWidth, 210)));
    expectNear(o.edges[1], plus(plus(c, polar(l, -60)), polar(halfWidth, -150)));
    if (arc) {
      expectNear(o.edges[0], plus(c, polar(arc.radius, arc.start + arc.span)));
      expectNear(o.edges[1], plus(c, polar(arc.radius, arc.start)));
    }
  });

  it('meets at the goalie for directions less than 180 degrees apart, in two arcs when close', () => {
    const o = catchOutline(withAngles(-45, 45), goalie(0, 0, 0), 1.2);
    expect(o.edges).toHaveLength(5);
    expectNear(o.edges[1], polar(halfWidth, 135));
    expectNear(o.edges[2], { x: 0, y: 0 });
    expectNear(o.edges[3], polar(halfWidth, -135));

    // Closer than twice the angle of a far corner (22.6 degrees): two arcs of
    // the corners on each side, joined by the far sides of the boxes at the
    // ends, which cross on the body direction.
    const two = catchOutline(withAngles(-10, 10), goalie(0, 0, 0), 1.2);
    expect(two.arcs).toHaveLength(2);
    expect(two.arcs[0]?.span).toBeCloseTo(20, 9);
    expect(two.between).toHaveLength(3);
    expectNear(two.between[1], { x: 1.2 / Math.cos((10 * Math.PI) / 180), y: 0 });
  });

  it('crosses behind the goalie for directions more than 180 degrees apart', () => {
    const o = catchOutline(withAngles(-135, 135), goalie(0, 0, 0), 1.2);
    expect(o.edges).toHaveLength(3);
    const [first, x] = o.edges;
    expect(Math.abs(x?.y ?? NaN)).toBeLessThan(1e-6); // on the line of the body, behind
    expect(x?.x).toBeLessThan(0);
    // On the side of the box at +135.
    const u = polar(1, 135);
    const d = { x: (x?.x ?? NaN) - (first?.x ?? NaN), y: (x?.y ?? NaN) - (first?.y ?? NaN) };
    expect(Math.abs(d.x * u.y - d.y * u.x)).toBeLessThan(1e-6);
    // The arc closes: a circle.
    expect(catchOutline(withAngles(-170, 170), goalie(0, 0, 0), 1.2).circle).toBe(true);
  });

  /** The server's catch: a direction within [min, max] of the body puts the point in the box. */
  const serverCanCatch = (
    param: ServerParam,
    p: { x: number; y: number; body: number },
    length: number,
    q: Vec2,
  ) => {
    const rel = { x: q.x - p.x, y: q.y - p.y };
    // 0.1 degree: under 5 mm at 2.6 m, within the 2 cm left out along the outline.
    for (let dir = param.min_catch_angle; dir <= param.max_catch_angle + 1e-9; dir += 0.1) {
      const v = rotate(rel, -(p.body + dir));
      if (v.x >= 0 && v.x <= length && Math.abs(v.y) <= param.catchable_area_w * 0.5) {
        return true;
      }
    }
    return false;
  };
  /** The outline as a closed polygon: the arcs in fine steps, then the lines. */
  const polygon = (o: CatchOutline): Vec2[] => {
    const poly: Vec2[] = [];
    o.arcs.forEach((arc, a) => {
      for (let i = 0; i <= 720; ++i) {
        poly.push(plus(arc.center, polar(arc.radius, arc.start + (arc.span * i) / 720)));
      }
      if (a === 0) {
        poly.push(...o.between);
      }
    });
    poly.push(...o.edges);
    return poly;
  };
  const inPolygon = (poly: readonly Vec2[], q: Vec2) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i];
      const b = poly[j];
      if (
        a &&
        b &&
        a.y > q.y !== b.y > q.y &&
        q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x
      ) {
        inside = !inside;
      }
    }
    return inside;
  };
  const distToPolygon = (poly: readonly Vec2[], q: Vec2) => {
    let d = Infinity;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[j];
      const b = poly[i];
      if (!a || !b) {
        continue;
      }
      const ab = { x: b.x - a.x, y: b.y - a.y };
      const len2 = ab.x * ab.x + ab.y * ab.y;
      const t =
        len2 > 0 ? Math.min(1, Math.max(0, ((q.x - a.x) * ab.x + (q.y - a.y) * ab.y) / len2)) : 0;
      d = Math.min(d, Math.hypot(q.x - (a.x + ab.x * t), q.y - (a.y + ab.y * t)));
    }
    return d;
  };

  it('holds exactly where the server can catch', () => {
    const cases = [
      { min: -90, max: 90, body: 30, length: 1.2 },
      { min: -45, max: 45, body: -100, length: 1.2 },
      { min: -135, max: 135, body: 170, length: 1.5 },
      { min: -30, max: 100, body: 60, length: 1.0 },
      { min: -120, max: 100, body: -20, length: 1.2 },
      { min: -150, max: 150, body: 0, length: 2.0 },
      { min: 0, max: 0, body: 45, length: 1.2 },
      { min: -5, max: 25, body: -60, length: 1.2 },
    ];
    for (const k of cases) {
      const param = withAngles(k.min, k.max);
      const p = goalie(3, -2, k.body);
      const o = catchOutline(param, p, k.length);
      expect(o.circle).toBe(false);
      const poly = polygon(o);
      let checked = 0;
      const wrong: string[] = [];
      for (let i = -26; i <= 26; ++i) {
        for (let j = -26; j <= 26; ++j) {
          const q = { x: 3 + i / 10, y: -2 + j / 10 };
          if (distToPolygon(poly, q) < 0.02) {
            continue;
          }
          ++checked;
          if (inPolygon(poly, q) !== serverCanCatch(param, p, k.length, q)) {
            wrong.push(`(${i / 10}, ${j / 10})`);
          }
        }
      }
      expect(wrong, `min ${k.min} max ${k.max} body ${k.body}`).toEqual([]);
      expect(checked).toBeGreaterThan(2000);
    }
  });
});

describe('the 3D overlays', () => {
  const frame = (players: PlayerState[], b = ball(0.5, 0, 1, 0)): Frame =>
    ({
      time: 1,
      stime: 0,
      ball: b,
      players: Array.from(
        { length: 22 },
        (_, i) =>
          players.find(
            (p) => p.side === (i < 11 ? Side.Left : Side.Right) && p.unum === (i % 11) + 1,
          ) ?? disabledPlayer(i),
      ),
      mode: 2,
      teams: [
        { name: 'L', score: 0, penScore: 0, penMiss: 0 },
        { name: 'R', score: 0, penScore: 0, penMiss: 0 },
      ],
    }) as unknown as Frame;

  const view = () => {
    const v = new ViewState();
    Object.assign(v.options, {
      showFocusPoint: true,
      showCatchArea: true,
      showTackleArea: true,
      showKickAccelArea: true,
      showPointto: true,
      showOffsideLine: true,
      ballVelCycle: 5,
    });
    v.selectPlayer(1);
    return v;
  };

  it('draw what the Show options turn on, for the players it may', () => {
    const goalie = alive(0, {
      body: 0,
      state: PlayerStateBit.Stand | PlayerStateBit.Goalie,
      focusPoint: { dist: 5, dir: 0 },
      point: { x: 10, y: 10 },
    });
    const other = alive(13, { x: -1, y: 0, body: 0, point: { x: -10, y: 0 } });
    const o = new Overlays();
    const v = view();
    o.update(
      frame([goalie, other]),
      v,
      sp,
      () => type,
      () => true,
      true,
    );
    expect(o.inspect()).toEqual({
      bodyLines: 2,
      neckLines: 2,
      // The selected goalie's: the lines of the same noise (one for each step) and the spot.
      focusPoints: 1,
      focusNoiseLines: 3,
      focusSpots: 3,
      catchAreas: 1,
      tackleAreas: 2,
      kickAccelAreas: 1,
      pointtos: 2,
      offsideLines: 2,
      ballPath: 5,
      // The line to its focus point from over the player, at the cylinder's head.
      focusEye: { x: goalie.x, y: 1.65, z: goalie.y },
      labels: [
        expect.stringMatching(/^T=/),
        expect.stringMatching(/^MaxAccel=/),
        expect.stringMatching(/^T=/),
      ],
    });
    // Or from where the figure's head is drawn.
    const head = { x: goalie.x + 0.1, y: 2, z: goalie.y - 0.05 };
    o.update(
      frame([goalie, other]),
      v,
      sp,
      () => type,
      () => true,
      true,
      () => 1,
      (p) => (p === goalie ? head : { x: p.x, y: 1.65, z: p.y }),
    );
    expect(o.inspect().focusEye).toEqual(head);
    // Those whose directions the player camera's player does not see have none,
    // nor the ball's path when it does not see the ball; the offside lines stay.
    o.update(
      frame([goalie, other]),
      v,
      sp,
      () => type,
      (p) => p === goalie,
      false,
    );
    expect(o.inspect()).toMatchObject({
      bodyLines: 1,
      neckLines: 1,
      tackleAreas: 1,
      pointtos: 1,
      offsideLines: 2,
      ballPath: 0,
    });
    // All off.
    Object.assign(v.options, {
      showFocusPoint: false,
      showCatchArea: false,
      showTackleArea: false,
      showKickAccelArea: false,
      showPointto: false,
      showOffsideLine: false,
      ballVelCycle: 0,
    });
    o.update(
      frame([goalie, other]),
      v,
      sp,
      () => type,
      () => true,
      true,
    );
    expect(o.inspect()).toEqual({
      bodyLines: 2,
      neckLines: 2,
      focusPoints: 0,
      focusNoiseLines: 0,
      focusSpots: 0,
      catchAreas: 0,
      tackleAreas: 0,
      kickAccelAreas: 0,
      pointtos: 0,
      offsideLines: 0,
      ballPath: 0,
      focusEye: null,
      labels: [],
    });
    o.dispose();
  });

  it("draw a goalie's catch areas as clear as it is known to be one (the number)", () => {
    const goalie = alive(0, { body: 0, state: PlayerStateBit.Stand | PlayerStateBit.Goalie });
    const o = new Overlays();
    const v = new ViewState();
    v.options.showCatchArea = true;
    const opacities = (known: number) => {
      o.update(
        frame([goalie]),
        v,
        sp,
        () => type,
        () => true,
        true,
        () => known,
      );
      const color = (o.group.children[0] as LineSegments).geometry.getAttribute('color');
      const count = (o.group.children[0] as LineSegments).geometry.drawRange.count;
      return new Set(Array.from({ length: count }, (_, i) => color.getW(i)));
    };
    // The direction lines are opaque, the catch area as clear as the number.
    expect(opacities(1)).toEqual(new Set([1]));
    expect(opacities(0.5)).toEqual(new Set([1, 0.5]));
    expect(o.inspect().catchAreas).toBe(1);
    opacities(0);
    expect(o.inspect().catchAreas).toBe(0);
    o.dispose();
  });

  it("draw the body's and the face's directions within the kickable area, as 2D", () => {
    // Facing +x, the face 90 degrees to the right (+y, down on the 2D screen).
    const p = alive(0, { x: 10, y: -5, body: 0, neck: 90 });
    const o = new Overlays();
    const v = new ViewState();
    o.update(
      frame([p]),
      v,
      sp,
      () => type,
      () => true,
      true,
    );
    expect(o.inspect()).toMatchObject({ bodyLines: 1, neckLines: 1 });
    const lines = o.group.children[0] as LineSegments;
    const at = lines.geometry.getAttribute('position');
    const color = lines.geometry.getAttribute('color');
    const reach = type.player_size + type.kickable_margin + sp.ball_size;
    const vertex = (i: number) => [at.getX(i), at.getY(i), at.getZ(i)];
    const rgb = (i: number) => [color.getX(i), color.getY(i), color.getZ(i)];
    // World: X = field x, Z = field y, a little above the ground.
    expect(vertex(0)).toEqual([10, expect.closeTo(0.045), -5]);
    expect(vertex(1).map((q) => Math.round(q * 1e6) / 1e6)).toEqual([10 + reach, 0.045, -5]);
    expect(rgb(0)).toEqual([0, 0, 0]); // the player pen
    expect(vertex(3).map((q) => Math.round(q * 1e6) / 1e6)).toEqual([10, 0.045, -5 + reach]);
    expect(rgb(3)).toEqual([1, 0, 0]); // the neck color
    // The view area shows the face's direction instead.
    v.options.showViewArea = true;
    o.update(
      frame([p]),
      v,
      sp,
      () => type,
      () => true,
      true,
    );
    expect(o.inspect()).toMatchObject({ bodyLines: 1, neckLines: 0 });
    o.dispose();
  });
});

describe('the stamina bars', () => {
  it('are as long as the stamina and the capacity left, red where recovery falls', () => {
    const p = alive(0, { stamina: 6000, capacity: 65300 });
    expect(staminaRate(p, sp)).toBeCloseTo(6000 / sp.stamina_max);
    expect(staminaRate(alive(0, { stamina: 9000 }), sp)).toBe(1);
    expect(capacityRate(p, sp)).toBeCloseTo(65300 / sp.stamina_capacity);
    expect(capacityRate(alive(0), sp)).toBeNull(); // text v4 logs
    expect(capacityRate(p, { ...sp, stamina_capacity: -1 })).toBeNull();
    // Red at or below recover_dec_thr / effort_dec_thr (0.3), green when full.
    expect(staminaHue(0.2, sp)).toBe(0);
    expect(staminaHue(0.3, sp)).toBe(0);
    expect(staminaHue(0.65, sp)).toBeCloseTo(60);
    expect(staminaHue(1, sp)).toBe(120);
  });
});
