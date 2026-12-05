// The motion of the human figures (docs/plan/2026-12-05-00_figure-motion.md
// 4.1): the scenes and values of rcssmonitor's test/test_figures_3d.cpp
// that Phase 1 ports (placed, pose, gaitClips, mixAt, mixed, feetStay,
// feetStayOnTheLog, twist, lean), on the bundled Mannequin with its forward
// clips (rcssmonitor's forwardOnly(): the classic way).
import { type Matrix4, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { MAX_PLAYER } from '../../src/core/constants';
import { disabledPlayer, type Frame } from '../../src/core/frame';
import type { GameStore } from '../../src/core/game-store';
import {
  analyzeGait,
  type FigureInstance,
  type FigureMotionModel,
  IDLE_OFFSET,
  localPose,
  mixAt,
  modelMatrix,
  MOVING_FULL,
  strideOf,
  TILT_MAX,
  timeAt,
  TWIST_MAX,
  twistOf,
} from '../../src/view/render3d/figures/figure-motion';
import { GaitTable, type FigureMotion } from '../../src/view/render3d/figures/gait-table';
import { HumanoidRig, quaterniusBoneNames } from '../../src/view/render3d/figures/humanoid';
import {
  type Channel,
  type Clip,
  clipIndex,
  globals,
  nodeIndex,
  restCopy,
  sampleClip,
  type SkeletonModel,
} from '../../src/view/render3d/figures/skeleton';
import { PERSON_HEIGHT } from '../../src/view/render3d/scene-math';
import { loadMotion, must } from './figure-assets';

const DEG = Math.PI / 180;

/** A figure 2.22 m high (1.2 times a person's height) unless told. */
function figureAt(
  index: number,
  x: number,
  y: number,
  body: number,
  height = 2.22,
  motion: Partial<FigureMotion> = {},
): FigureInstance {
  return { index, x, y, body, height, motion: { gait: 0, vx: 0, vy: 0, ax: 0, ay: 0, ...motion } };
}

/** Where a node of a figure is in the world. */
function nodeAt(m: FigureMotionModel, figure: FigureInstance, time: number, name: string): Vector3 {
  const local = localPose(m, figure, time);
  const g = globals(m.model, local, [])[nodeIndex(m.model, name)] as Matrix4;
  return new Vector3().setFromMatrixPosition(g).applyMatrix4(modelMatrix(m, figure));
}

/** Where the left foot is in the world: between the ankle and the toes, as analyzeGait() reads it. */
function leftFoot(m: FigureMotionModel, figure: FigureInstance, time = 0): Vector3 {
  return nodeAt(m, figure, time, 'foot_l')
    .add(nodeAt(m, figure, time, 'ball_l'))
    .multiplyScalar(0.5);
}

/** The field angle (degree) that a pair of left and right nodes faces. */
function facing(left: Vector3, right: Vector3): number {
  // facing a, the left is (sin a, -cos a) on the field, whose y is the world's z
  const l = left.clone().sub(right);
  return Math.atan2(l.x, -l.z) / DEG;
}

const angleBetween = (a: number, b: number) => {
  const d = (((a - b) % 360) + 540) % 360;
  return d - 180;
};

describe('the motion of the figures', () => {
  let m: FigureMotionModel;
  beforeAll(async () => {
    m = await loadMotion();
  });

  it('places a figure on the ground at its player, as tall as told, facing its body direction', () => {
    const f = figureAt(3, 10, -5, 30);
    // the lowest point of the model at rest on the ground at the player
    const foot = new Vector3(0, m.model.minY, 0).applyMatrix4(modelMatrix(m, f));
    expect(foot.distanceTo(new Vector3(10, 0, -5))).toBeLessThan(1e-4);
    // as high as the figure's height, each its own
    for (const height of [1.85, 2.22, 2.5]) {
      const g = figureAt(3, 10, -5, 30, height);
      const top = new Vector3(0, m.model.maxY, 0).applyMatrix4(modelMatrix(m, g));
      expect(Math.abs(top.y - height)).toBeLessThan(1e-3);
      const low = new Vector3(0, m.model.minY, 0).applyMatrix4(modelMatrix(m, g));
      expect(Math.abs(low.y)).toBeLessThan(1e-4);
    }
    // standing: the head high, the feet low
    const head = nodeAt(m, f, 0, 'Head');
    expect(head.y).toBeGreaterThan(1.7);
    expect(head.y).toBeLessThan(2.2);
    expect(nodeAt(m, f, 0, 'foot_l').y).toBeLessThan(0.3);
    // facing the body direction: the toes ahead of the ankles, the left foot to the left
    for (const body of [0, 30, 135, -100]) {
      const g = figureAt(3, 10, -5, body);
      const ahead = new Vector3(Math.cos(body * DEG), 0, Math.sin(body * DEG));
      const left = new Vector3(Math.sin(body * DEG), 0, -Math.cos(body * DEG));
      const toes = nodeAt(m, g, 0, 'ball_l').sub(nodeAt(m, g, 0, 'foot_l'));
      expect(toes.dot(ahead), `${body}`).toBeGreaterThan(0.05);
      const side = nodeAt(m, g, 0, 'thigh_l').sub(nodeAt(m, g, 0, 'thigh_r'));
      expect(side.dot(left), `${body}`).toBeGreaterThan(0.1);
    }
  });

  it('poses a figure the same for the same time, each player at its own point of the idle clip', () => {
    const a = figureAt(0, 0, 0, 0);
    const b = figureAt(1, 0, 0, 0);
    const first = localPose(m, a, 12.3);
    const again = localPose(m, a, 12.3);
    first.forEach((n, i) => {
      expect(again[i]?.r.equals(n.r)).toBe(true);
      expect(again[i]?.t.equals(n.t)).toBe(true);
    });
    const handA = nodeAt(m, a, 1, 'hand_l');
    expect(handA.distanceTo(nodeAt(m, a, 1.7, 'hand_l'))).toBeGreaterThan(1e-4);
    expect(handA.distanceTo(nodeAt(m, b, 1, 'hand_l'))).toBeGreaterThan(1e-4);
    expect(handA.distanceTo(nodeAt(m, b, 1 - IDLE_OFFSET, 'hand_l'))).toBeLessThan(1e-4);
    // standing still (no motion): the idle clip, as above
    const still = figureAt(0, 0, 0, 0, 2.22, { gait: 0.37 }); // walked, but not moving now
    expect(nodeAt(m, still, 1, 'hand_l').distanceTo(handA)).toBeLessThan(1e-5);
  });

  it('reads the clips of walking and running: when the left foot comes down, and how fast', () => {
    const gaits = m.gaits;
    const model = m.model;
    expect(gaits.map((g) => model.clips[g.clip]?.name)).toEqual([
      'Walk_Loop',
      'Jog_Fwd_Loop',
      'Sprint_Loop',
    ]);
    const [walkGait, jogGait, sprintGait] = gaits.map((g) => g.speed);
    // a person's walk, and a sprint
    expect(walkGait).toBeGreaterThan(0.7);
    expect(walkGait).toBeLessThan(1.3);
    expect(sprintGait).toBeGreaterThan(6);
    expect(sprintGait).toBeLessThan(10);
    expect(must(walkGait)).toBeLessThan(must(jogGait));
    expect(must(jogGait)).toBeLessThan(must(sprintGait));
    expect(m.strides).toHaveLength(gaits.length);
    gaits.forEach((g, k) => {
      expect(g.duration).toBe(model.clips[g.clip]?.duration);
      expect(g.contact).toBeGreaterThanOrEqual(0);
      expect(g.contact).toBeLessThan(g.duration);
      expect(g.down).toBeGreaterThan(0);
      expect(g.down).toBeLessThan(g.duration);
      expect(m.strides[k]).toEqual({ speed: g.speed, stride: strideOf(g) });
      // in the middle of its time down, the left foot is lower than the
      // right one; half a cycle later, the other way
      for (const half of [0, 0.5]) {
        const local = restCopy(model.rest);
        sampleClip(must(model.clips[g.clip]), g.contact + 0.5 * g.down + half * g.duration, local);
        const global = globals(model, local, []);
        const y = (name: string) =>
          new Vector3().setFromMatrixPosition(must(global[nodeIndex(model, name)])).y;
        const lower = half === 0 ? y('foot_l') < y('foot_r') : y('foot_r') < y('foot_l');
        expect(lower, `${model.clips[g.clip]?.name} ${half}`).toBe(true);
      }
    });
    // the time of a phase: from the left foot coming down
    const clip = { clip: 0, contact: 0.3, down: 0.5, duration: 1.2, speed: 1 };
    expect(timeAt(clip, 0)).toBe(0.3);
    expect(timeAt(clip, 0.5)).toBeCloseTo(0.9, 6);

    // a walk starting elsewhere in its cycle (its keys turned round by
    // 0.4 s): the foot comes down 0.4 s earlier, as fast
    const first = must(gaits[0]);
    const walk = must(model.clips[first.clip]);
    const shift = 0.4;
    const turnRound = (ch: Channel | undefined, width: number): Channel | undefined => {
      if (!ch) return undefined;
      const keys = Array.from(ch.times, (t, k) => ({
        t: (((t - shift + walk.duration) % walk.duration) + walk.duration) % walk.duration,
        v: Array.from({ length: width }, (_, i) => ch.values[k * width + i] ?? 0),
      }));
      keys.sort((a, b) => a.t - b.t);
      return { times: keys.map((k) => k.t), values: keys.flatMap((k) => k.v), step: ch.step };
    };
    const turnedWalk: Clip = {
      ...walk,
      nodes: walk.nodes.map(
        (n) => n && { t: turnRound(n.t, 3), r: turnRound(n.r, 4), s: turnRound(n.s, 3) },
      ),
    };
    const turned: SkeletonModel = {
      ...model,
      clips: model.clips.map((c) => (c === walk ? turnedWalk : c)),
    };
    const later = must(
      analyzeGait(turned, new HumanoidRig(turned, quaterniusBoneNames()), first.clip),
    );
    const d = first.contact - later.contact - shift;
    const moved = d - walk.duration * Math.round(d / walk.duration);
    expect(Math.abs(moved)).toBeLessThan(0.05);
    expect(Math.abs(later.speed - first.speed)).toBeLessThan(0.05 * first.speed);
    // standing does not walk
    expect(analyzeGait(model, m.rig, clipIndex(model, 'Idle_Loop'))).toBeNull();
    expect(analyzeGait(model, m.rig, -1)).toBeNull();
  });

  it('mixes the clips by the speed', () => {
    const g = m.gaits;
    const [walk, jog, sprint] = g.map((c) => c.speed) as [number, number, number];
    let mix = mixAt(g, 0);
    expect(mix.moving).toBe(0);
    mix = mixAt(g, 0.4 * walk); // half of MOVING_FULL
    expect(mix.moving).toBeCloseTo(0.5, 5);
    expect([mix.from, mix.to]).toEqual([0, 0]);
    mix = mixAt(g, walk);
    expect(mix.moving).toBe(1);
    expect(mix.from).toBe(0);
    expect(mix.t).toBe(0);
    mix = mixAt(g, 0.25 * jog + 0.75 * sprint);
    expect([mix.from, mix.to]).toEqual([1, 2]);
    expect(mix.t).toBeCloseTo(0.75, 4);
    mix = mixAt(g, sprint + 3);
    expect([mix.from, mix.to]).toEqual([2, 2]);
  });

  it('poses between standing and walking, and between two clips speeds', () => {
    const [walk, jog, sprint] = m.gaits.map((c) => c.speed) as [number, number, number];
    const hand = (speed: number) =>
      nodeAt(m, figureAt(0, 0, 0, 0, 2.22, { gait: 0.2, vx: speed }), 1, 'hand_l');
    for (const between of [0.5 * MOVING_FULL * walk, 0.5 * (jog + sprint)]) {
      const slower = between < walk ? 0 : jog;
      const faster = between < walk ? walk : sprint;
      const h = hand(between);
      expect(h.distanceTo(hand(slower)), `${between}`).toBeGreaterThan(0.02);
      expect(h.distanceTo(hand(faster)), `${between}`).toBeGreaterThan(0.02);
      // nearer to the two than they are to each other
      expect(h.distanceTo(hand(slower))).toBeLessThan(hand(faster).distanceTo(hand(slower)));
    }
  });

  it('keeps a foot on the ground where it came down, forward and backward, for a person and a taller figure', () => {
    for (const g of m.gaits) {
      const name = m.model.clips[g.clip]?.name;
      for (const height of [PERSON_HEIGHT, 2.22]) {
        for (const way of [1, -1]) {
          // a stride for the figure's height, the phase from the gait
          const scale = height / PERSON_HEIGHT;
          let low = Infinity;
          let high = -Infinity;
          for (let k = 0; k <= 10; ++k) {
            const phase = ((0.25 + 0.05 * k) * g.down) / g.duration; // within the time down
            const gait = (way > 0 ? phase : phase - 1) * scale; // backward: from the end
            const along = gait * strideOf(g);
            const f = figureAt(0, 3 + along * 0.6, -2 + along * 0.8, 53.13, height, {
              gait,
              vx: way * g.speed * 0.6,
              vy: way * g.speed * 0.8,
            });
            const foot = leftFoot(m, f);
            const d = foot.x * 0.6 + foot.z * 0.8; // along the way
            low = Math.min(low, d);
            high = Math.max(high, d);
          }
          expect(high - low, `${name} height ${height} way ${way}`).toBeLessThan(0.06 * scale);
        }
      }
    }
  });

  it('keeps a foot on the ground through the gait table, drawn between the frames', () => {
    for (const which of [1, 0]) {
      const g = must(m.gaits[which]);
      const way = which === 0 ? -1 : 1;
      const frames = Array.from({ length: 60 }, (_, i) => {
        const players = Array.from({ length: 2 * MAX_PLAYER }, (_, k) => disabledPlayer(k));
        players[0] = { ...disabledPlayer(0), state: 1, x: way * g.speed * 0.1 * i, body: 0 };
        return {
          time: i,
          stime: 0,
          mode: 2,
          ball: { x: 0, y: 0, vx: 0, vy: 0 },
          players,
        } as unknown as Frame;
      });
      const table = new GaitTable(m.strides, 0.1);
      table.update({
        frame: (i: number) => frames[i],
        frameCount: frames.length,
      } as unknown as GameStore);
      // drawn 20 times a cycle; the first time the left foot is in the middle of its time down
      let low = Infinity;
      let high = -Infinity;
      let down = 0;
      for (let k = 200; k < 800; ++k) {
        const index = Math.floor(k / 20);
        const alpha = (k % 20) / 20;
        const motion = table.motion(0, index, true, alpha);
        const f = figureAt(0, way * g.speed * 0.1 * (index + alpha), 0, 0, PERSON_HEIGHT, motion);
        const phase = (motion.gait - Math.floor(motion.gait)) * g.duration;
        const inside = phase > 0.3 * g.down && phase < 0.7 * g.down;
        if (!inside) {
          if (down > 0) break;
          continue;
        }
        ++down;
        const x = leftFoot(m, f).x;
        low = Math.min(low, x);
        high = Math.max(high, x);
      }
      expect(down).toBeGreaterThan(3);
      expect(high - low).toBeLessThan(0.06);
    }
  });

  it('turns the hips toward the way going diagonally, the chest keeping the body direction', () => {
    const speed = must(m.gaits[1]).speed;
    const facings = (way: number) => {
      const rad = (20 + way) * DEG;
      const f = figureAt(0, 0, 0, 20, 2.22, {
        gait: 0.3,
        vx: speed * Math.cos(rad),
        vy: speed * Math.sin(rad),
      });
      return {
        hips: facing(nodeAt(m, f, 0, 'thigh_l'), nodeAt(m, f, 0, 'thigh_r')),
        chest: facing(nodeAt(m, f, 0, 'upperarm_l'), nodeAt(m, f, 0, 'upperarm_r')),
        twist: twistOf(m, f),
      };
    };
    const straight = facings(0);
    expect(straight.twist).toBe(0);
    for (const way of [45, -45, 135, 90]) {
      const { hips, chest, twist } = facings(way);
      const expected = TWIST_MAX * Math.sin(2 * way * DEG);
      expect(Math.abs(twist - expected), `${way}`).toBeLessThan(1e-3);
      expect(Math.abs(angleBetween(hips, straight.hips) - expected), `${way}: hips`).toBeLessThan(
        1,
      );
      expect(Math.abs(angleBetween(chest, straight.chest)), `${way}: chest`).toBeLessThan(1);
    }
    // slower than a walk, less
    expect(twistOf(m, figureAt(0, 0, 0, 0, 2.22, { vx: 0.1, vy: 0.1 }))).toBeLessThan(
      0.5 * TWIST_MAX,
    );
  });

  it('leans toward the acceleration about the feet, up to TILT_MAX', () => {
    const upright = figureAt(0, 5, 5, 90); // facing the field's +y, the world's +z
    const head0 = nodeAt(m, upright, 0, 'Head');
    const foot0 = new Vector3(0, m.model.minY, 0).applyMatrix4(modelMatrix(m, upright));
    const most = TILT_MAX * Math.tanh(1) * DEG;
    const cases: [number, number, Vector3][] = [
      [0, 15, new Vector3(0, 0, 1)], // speeding up
      [0, -15, new Vector3(0, 0, -1)], // slowing down
      [15, 0, new Vector3(1, 0, 0)], // turning to the right
    ];
    for (const [ax, ay, toward] of cases) {
      const f = { ...upright, motion: { ...upright.motion, ax, ay } };
      const moved = nodeAt(m, f, 0, 'Head').sub(head0);
      // as far as the head's height leaned by the angle, toward the acceleration
      expect(Math.abs(moved.dot(toward) - head0.y * Math.sin(most)), `${ax} ${ay}`).toBeLessThan(
        0.02,
      );
      // the feet stay on the ground where they were
      const foot = new Vector3(0, m.model.minY, 0).applyMatrix4(modelMatrix(m, f));
      expect(foot.distanceTo(foot0)).toBeLessThan(1e-4);
    }
    // more acceleration, more lean, up to TILT_MAX
    const f = { ...upright, motion: { ...upright.motion, ay: 1000 } };
    const y = nodeAt(m, f, 0, 'Head').sub(foot0).y;
    expect(Math.abs(y - head0.y * Math.cos(TILT_MAX * DEG))).toBeLessThan(0.01);
  });
});
