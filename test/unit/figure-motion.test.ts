// The motion of the human figures (docs/plan/2026-12-05-00_figure-motion.md
// 4.1, 4.2, 4.3): the scenes and values of rcssmonitor's
// test/test_figures_3d.cpp that Phase 1 and 2 port (placed, pose,
// gaitClips, mixAt, mixed, feetStay, feetStayOnTheLog, twist, lean; curve,
// weights, neck, kick, downs, arms, footToBall), on the bundled Mannequin
// with its forward clips and no clips of the actions (rcssmonitor's
// forwardOnly(): the classic way, the actions' poses made by the code);
// and those of Phase 3 (ways, reversed, feetStayWays, feetStayWaysOnTheLog,
// waysMixed, turning) and Phase 4 (actionMixed; upSchedule, bundledActions),
// with the clips of walking and jogging backward and sideways and of the
// actions as the 3D view loads them; and of Phase 5 (humanBody), the motion
// on the Human pack's bodies.
import { type Matrix4, Quaternion, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { MAX_PLAYER } from '../../src/core/constants';
import { disabledPlayer, type Frame } from '../../src/core/frame';
import type { GameStore } from '../../src/core/game-store';
import {
  CATCH_TAIL,
  type FigureActions,
  type FigureKick,
  FOULED_FALL,
  FOULED_START,
  FOULED_TAIL,
  KICK_LEAD,
  KICK_TAIL,
  KickKind,
  NO_ACTIONS,
  TACKLE_TAIL,
} from '../../src/view/render3d/figures/figure-actions';
import {
  actionAt,
  type ActionClip,
  ACTION_TRAVEL,
  analyzeGait,
  bodyNodes,
  CATCH_ROLL,
  curve,
  CYCLE_TIME,
  DOWN_HIPS,
  type FigureBody,
  type FigureInstance,
  type FigureMotionModel,
  type GaitClip,
  gaitOf,
  IDLE_OFFSET,
  KICK_TAP_WEIGHT,
  kickTarget,
  loadBody,
  localPose,
  MANNEQUIN_CLIPS,
  mixAt,
  modelMatrix,
  motionOf,
  MOVING_FULL,
  NO_ACTION_CLIPS,
  POINT_TURN_FROM,
  POINT_TURN_MAX,
  REACH_AFTER,
  REACH_BEFORE,
  reachOf,
  rollOf,
  strideOf,
  TILT_MAX,
  timeAt,
  TURN_RATE_FULL,
  TURN_TWIST_MAX,
  turnStepOf,
  TWIST_MAX,
  twistOf,
  UP_BLEND,
  UP_SPEED_MAX,
  type UpSchedule,
  upSchedule,
  wayClips,
  weightsOf,
} from '../../src/view/render3d/figures/figure-motion';
import { GaitTable, type FigureMotion, Way } from '../../src/view/render3d/figures/gait-table';
import {
  clipTravel,
  HUMAN_BONE_COUNT,
  type HumanoidPose,
  HumanoidRig,
  quaterniusBoneNames,
} from '../../src/view/render3d/figures/humanoid';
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
import {
  type LoadedHuman,
  loadActions,
  loadBundledMotion,
  loadHumanBodies,
  loadMannequin,
  loadMotion,
  must,
} from './figure-assets';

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
    const forward = m.strides.strides[Way.Forward] ?? [];
    expect(forward).toHaveLength(gaits.length);
    gaits.forEach((g, k) => {
      expect(g.duration).toBe(model.clips[g.clip]?.duration);
      expect(g.contact).toBeGreaterThanOrEqual(0);
      expect(g.contact).toBeLessThan(g.duration);
      expect(g.down).toBeGreaterThan(0);
      expect(g.down).toBeLessThan(g.duration);
      expect(forward[k]).toEqual({ speed: g.speed, stride: strideOf(g) });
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

/** A kick as rcssmonitor's test makes it (FigureKick{ true, phase, kind, right, way }). */
function kickOf(
  phase: number,
  kind: KickKind,
  right: boolean,
  way = 0,
  extra: Partial<FigureKick> = {},
): FigureKick {
  return { phase, kind, right, way, ballX: 0, ballY: 0, dirX: 1, dirY: 0, ballRadius: 0, ...extra };
}

/** A figure of a person's height doing something. */
function acting(actions: Partial<FigureActions>, at: Partial<FigureInstance> = {}): FigureInstance {
  return { ...figureAt(0, 0, 0, 0, PERSON_HEIGHT), ...at, actions: { ...NO_ACTIONS, ...actions } };
}

describe('the actions of the figures', () => {
  let m: FigureMotionModel;
  beforeAll(async () => {
    m = await loadMotion();
  });

  it('ease through points, flat beyond them', () => {
    const line: [number, number][] = [
      [0, 1],
      [2, 3],
    ];
    expect(curve(line, -1)).toBe(1);
    expect(curve(line, 5)).toBe(3);
    expect(curve(line, 1)).toBe(2); // halfway
    const early = curve(
      [
        [0, 0],
        [1, 1],
      ],
      0.1,
    );
    expect(early).toBeGreaterThan(0);
    expect(early).toBeLessThan(0.05); // eased: slow from the point
    expect(
      curve(
        [
          [0, 0],
          [1, 1],
          [2, -1],
        ],
        1.5,
      ),
    ).toBe(0);
  });

  it('weigh each action: none before its lead, full at its moment, none after its tail', () => {
    expect(weightsOf(NO_ACTIONS).kick).toBe(0);
    for (const kind of [KickKind.Tap, KickKind.Pass, KickKind.Shot]) {
      const w = (phase: number) =>
        weightsOf({ ...NO_ACTIONS, kick: kickOf(phase, kind, true) }).kick;
      expect(w(-KICK_LEAD[kind])).toBe(0);
      expect(w(0)).toBe(kind === KickKind.Tap ? KICK_TAP_WEIGHT : 1);
      expect(w(KICK_TAIL[kind])).toBe(0);
    }
    const tackle = (phase: number) =>
      weightsOf({ ...NO_ACTIONS, tackle: { phase, last: 9 } }).tackle;
    expect(tackle(0)).toBe(1);
    expect(tackle(10)).toBe(1); // still held by the server
    expect(tackle(9 + TACKLE_TAIL)).toBe(0);
    const fouled = (phase: number) =>
      weightsOf({ ...NO_ACTIONS, fouled: { phase, last: 4 } }).fouled;
    expect(fouled(FOULED_START)).toBe(0);
    expect(fouled(5)).toBe(1);
    const caught = (phase: number) =>
      weightsOf({ ...NO_ACTIONS, caught: { phase, hold: 5, way: 0, side: 0, height: 0 } }).caught;
    expect(caught(5.5)).toBe(1);
    expect(caught(5 + CATCH_TAIL)).toBe(0);
  });

  it('turn the head by the neck as far, the chest a fifth of it, the hips not', () => {
    const turned = (neck: number, name: string) => {
      const local = localPose(m, acting({ neck }), 0);
      const g = globals(m.model, local, [])[nodeIndex(m.model, name)] as Matrix4;
      // where the node's +z goes, turned about the vertical (the model's angle)
      const z = new Vector3(0, 0, 1).transformDirection(g);
      return Math.atan2(z.x, z.z) / DEG;
    };
    // a field angle is the model's the other way
    expect(Math.abs(angleBetween(turned(0, 'Head'), turned(40, 'Head')) - 40)).toBeLessThan(2);
    expect(Math.abs(angleBetween(turned(0, 'spine_03'), turned(40, 'spine_03')) - 8)).toBeLessThan(
      2,
    );
    expect(Math.abs(angleBetween(turned(0, 'pelvis'), turned(40, 'pelvis')))).toBeLessThan(0.1);
  });

  it('kick: the foot behind and up, at the ball at the moment, high ahead after; the other foot down', () => {
    // facing the field's +x, the world's +x; its right is the world's +z
    // (the ball 0.5 m ahead, 0.15 m to the side of the foot)
    const kick = (phase: number, kind: KickKind, right: boolean, way = 0) =>
      kickOf(phase, kind, right, way, {
        ballX: 0.5,
        ballY: right ? 0.15 : -0.15,
        ballRadius: 0.11,
      });
    const footAt = (kind: KickKind, right: boolean, phase: number, way = 0, name?: string) =>
      nodeAt(
        m,
        acting({ kick: kick(phase, kind, right, way) }),
        0,
        name ?? (right ? 'foot_r' : 'foot_l'),
      );
    for (const right of [true, false]) {
      const back = footAt(KickKind.Shot, right, -0.45);
      expect(back.x, `back ${right}`).toBeLessThan(-0.3);
      expect(back.y, `back ${right}`).toBeGreaterThan(0.4);
      const moment = footAt(KickKind.Shot, right, 0);
      expect(moment.x, `moment ${right}`).toBeGreaterThan(0.1);
      expect(moment.y, `moment ${right}`).toBeLessThan(0.4);
      const after = footAt(KickKind.Shot, right, 0.6);
      expect(after.x, `after ${right}`).toBeGreaterThan(0.5);
      expect(after.y, `after ${right}`).toBeGreaterThan(0.5);
      // the other foot on the ground
      const other = nodeAt(
        m,
        acting({ kick: kick(0, KickKind.Shot, right) }),
        0,
        right ? 'foot_l' : 'foot_r',
      );
      expect(other.y).toBeLessThan(0.2);
    }
    // sprinting into the kick: the other foot under the body, wherever the gait had it
    const sprint = must(m.gaits[m.gaits.length - 1]).speed;
    for (const gait of [0, 0.25, 0.5, 0.75]) {
      const f = acting(
        { kick: kick(0, KickKind.Shot, true) },
        { motion: { gait, vx: sprint, vy: 0, ax: 0, ay: 0 } },
      );
      const x = nodeAt(m, f, 0, 'foot_l').x - nodeAt(m, f, 0, 'pelvis').x;
      expect(Math.abs(x), `${gait}`).toBeLessThan(0.25);
    }
    // a shot swings farther than a pass, a pass than a touch
    expect(footAt(KickKind.Shot, true, 0.6).y).toBeGreaterThan(footAt(KickKind.Pass, true, 0.5).y);
    expect(footAt(KickKind.Pass, true, 0.5).y).toBeGreaterThan(footAt(KickKind.Tap, true, 0.3).y);
    // a pass with the inside of the right foot: its toes turned to the right (+z)
    const toes = footAt(KickKind.Pass, true, 0, 0, 'ball_r').sub(footAt(KickKind.Pass, true, 0));
    const shotToes = footAt(KickKind.Shot, true, 0, 0, 'ball_r').sub(
      footAt(KickKind.Shot, true, 0),
    );
    const turn = (Math.atan2(toes.z, toes.x) - Math.atan2(shotToes.z, shotToes.x)) / DEG;
    expect(Math.abs(turn - 30)).toBeLessThan(10);
    // kicked to the left: the follow-through to the left (-z)
    expect(footAt(KickKind.Shot, true, 0.6, -30).z).toBeLessThan(
      footAt(KickKind.Shot, true, 0.6).z - 0.2,
    );
  });

  it('tackle with the hips low, the right leg ahead; sit down after a foul, back on the hands', () => {
    const hips = nodeAt(m, acting({}), 0, 'pelvis').y;
    const tackle = { phase: 1, last: 5 };
    let f = acting({ tackle });
    expect(nodeAt(m, f, 0, 'pelvis').y).toBeLessThan(0.6 * hips);
    expect(nodeAt(m, f, 0, 'foot_r').x).toBeGreaterThan(0.5);
    expect(nodeAt(m, f, 0, 'Head').x).toBeLessThan(nodeAt(m, f, 0, 'pelvis').x); // leaning back
    f = acting({ tackle, fouled: { phase: 3, last: 5 } }); // over the tackle, down
    const pelvis = nodeAt(m, f, 0, 'pelvis');
    expect(pelvis.y).toBeLessThan(0.25);
    expect(nodeAt(m, f, 0, 'Head').x).toBeLessThan(pelvis.x - 0.2);
    for (const name of ['foot_l', 'foot_r']) {
      const foot = nodeAt(m, f, 0, name);
      expect(foot.x, name).toBeGreaterThan(pelvis.x + 0.4);
      expect(Math.abs(foot.y), name).toBeLessThan(0.1);
    }
    for (const name of ['hand_l', 'hand_r']) {
      const hand = nodeAt(m, f, 0, name);
      expect(hand.x, name).toBeLessThan(pelvis.x);
      expect(Math.abs(hand.y), name).toBeLessThan(0.1);
    }
  });

  it('mix halfway in: the pose between the clips and the action', () => {
    const pelvis = (f: FigureInstance) => nodeAt(m, f, 0, 'pelvis').y;
    const standing = pelvis(acting({}));
    const down = pelvis(acting({ fouled: { phase: 3, last: 5 } }));
    // halfway down
    const half = pelvis(acting({ fouled: { phase: FOULED_START + 0.5 * FOULED_FALL, last: 5 } }));
    expect(Math.abs(half - 0.5 * (standing + down))).toBeLessThan(0.02);
    // still standing at the foul's moment, while the tackler slides in
    expect(Math.abs(pelvis(acting({ fouled: { phase: 0.5, last: 5 } })) - standing)).toBeLessThan(
      1e-4,
    );
  });

  it('catch low bending down, high with the hands up, toward the ball; point with the arm on its side', () => {
    const head = nodeAt(m, acting({}), 0, 'Head').y;
    const caught = { phase: 1, hold: 5, way: 0, side: 0, height: 0 };
    let f = acting({ caught });
    for (const name of ['hand_l', 'hand_r']) {
      // ahead, near the ground, where a rolling ball is
      const hand = nodeAt(m, f, 0, name);
      expect(hand.x, name).toBeGreaterThan(0.3);
      expect(hand.y, name).toBeLessThan(0.3);
    }
    // bending the knees, the feet on the ground under the hips
    for (const name of ['foot_l', 'foot_r']) {
      const foot = nodeAt(m, f, 0, name);
      expect(foot.y, name).toBeGreaterThan(0);
      expect(foot.y, name).toBeLessThan(0.15);
      expect(Math.abs(foot.x), name).toBeLessThan(0.3);
    }
    expect(nodeAt(m, f, 0, 'pelvis').y).toBeLessThan(0.9 * nodeAt(m, acting({}), 0, 'pelvis').y);
    f = acting({ caught: { ...caught, height: 2 } });
    for (const name of ['hand_l', 'hand_r']) {
      expect(nodeAt(m, f, 0, name).y, name).toBeGreaterThan(head);
    }
    // toward the ball on the right (+z)
    f = acting({ caught: { ...caught, way: 40 } });
    expect(nodeAt(m, f, 0, 'hand_l').z).toBeGreaterThan(0.2);
    // a ball 2 m to the right: leaning to it, most
    expect(rollOf(f)).toBe(0);
    const upright = nodeAt(m, f, 0, 'Head').z;
    f = acting({ caught: { ...caught, way: 40, side: 2 } });
    expect(rollOf(f)).toBe(CATCH_ROLL);
    expect(nodeAt(m, f, 0, 'Head').z).toBeGreaterThan(upright + 0.3);
    f = acting({ caught: { ...caught, way: 40, side: -1.25 } });
    expect(rollOf(f)).toBe(-0.5 * CATCH_ROLL);
    f = acting({ caught: { ...caught, way: 40, side: -1.25 }, fouled: { phase: 1, last: 5 } }); // down: not catching
    expect(rollOf(f)).toBe(0);

    // pointing far to the right: the right hand near the shoulder's height, to the right
    const point = (way: number, distance = 20, more: Partial<FigureActions> = {}) =>
      acting({ point: { way, distance }, ...more });
    let p = point(90);
    const shoulder = nodeAt(m, p, 0, 'upperarm_r');
    const hand = nodeAt(m, p, 0, 'hand_r');
    expect(hand.z - shoulder.z).toBeGreaterThan(0.45);
    expect(Math.abs(hand.y - shoulder.y)).toBeLessThan(0.15);
    // where it points whatever the neck turns the chest by (the head's way)
    for (const neck of [0, 80, -80]) {
      const q = point(30, 20, { neck });
      const arm = nodeAt(m, q, 0, 'hand_r').sub(nodeAt(m, q, 0, 'upperarm_r'));
      const way = Math.atan2(arm.z, arm.x) / DEG; // facing +x, the right is +z
      expect(Math.abs(way - 30), `${neck}`).toBeLessThan(6);
    }
    // near the feet: the arm lower
    expect(nodeAt(m, point(90, 1), 0, 'hand_r').y).toBeLessThan(shoulder.y - 0.3);
    // to the left: the left arm, the right one down
    p = point(-90);
    expect(nodeAt(m, p, 0, 'hand_l').z - nodeAt(m, p, 0, 'upperarm_l').z).toBeLessThan(-0.45);
    expect(nodeAt(m, p, 0, 'hand_r').y).toBeLessThan(shoulder.y - 0.3);
    // behind on the right: the chest turned toward it, the head not, the hand behind
    const facingOf = (g: FigureInstance, name: string) => {
      const gl = globals(m.model, localPose(m, g, 0), [])[nodeIndex(m.model, name)] as Matrix4;
      const z = new Vector3(0, 0, 1).transformDirection(gl);
      return Math.atan2(z.x, z.z) / DEG;
    };
    const still = acting({});
    p = point(170);
    const turn = Math.min(POINT_TURN_MAX, (170 - POINT_TURN_FROM) * 0.5);
    expect(
      Math.abs(angleBetween(facingOf(still, 'spine_03'), facingOf(p, 'spine_03')) - turn),
    ).toBeLessThan(2);
    expect(Math.abs(angleBetween(facingOf(still, 'Head'), facingOf(p, 'Head')))).toBeLessThan(1);
    expect(nodeAt(m, p, 0, 'hand_r').x).toBeLessThan(nodeAt(m, p, 0, 'pelvis').x - 0.3);
    // not while kicking
    p = point(90, 20, { kick: kickOf(0, KickKind.Shot, true) });
    expect(nodeAt(m, p, 0, 'hand_r').z - shoulder.z).toBeLessThan(0.3);
  });

  it('take the kicking toes to the back of the ball at the moment, for either foot and any kick', () => {
    const shot = { ...NO_ACTIONS, kick: kickOf(0, KickKind.Shot, true) };
    expect(reachOf(shot)).toBe(1);
    expect(reachOf({ ...shot, kick: kickOf(-REACH_BEFORE, KickKind.Shot, true) })).toBe(0);
    expect(reachOf({ ...shot, kick: kickOf(REACH_AFTER, KickKind.Shot, true) })).toBe(0);
    expect(reachOf({ ...shot, tackle: { phase: 0, last: 3 } })).toBe(0); // tackling, not kicking
    for (const kind of [KickKind.Tap, KickKind.Pass, KickKind.Shot]) {
      for (const right of [true, false]) {
        // the figure at (2, 1) facing the field's +y; the ball 0.5 m ahead, 0.15 m to the side
        const kick = kickOf(0, kind, right, 0, {
          ballX: 2 + (right ? -0.15 : 0.15), // the right of facing +y is -x
          ballY: 1.5,
          dirX: 0,
          dirY: 1,
          ballRadius: 0.11,
        });
        const f = acting({ kick }, { x: 2, y: 1, body: 90 });
        const target = kickTarget(kick);
        expect(target.distanceTo(new Vector3(kick.ballX, 0.11, 1.39))).toBeLessThan(1e-5);
        const toes = nodeAt(m, f, 0, right ? 'ball_r' : 'ball_l');
        expect(toes.distanceTo(target), `${kind} ${right}`).toBeLessThan(0.03);
        // the knee bends forward, not back (not behind the line from the hip to the ankle)
        const hip = nodeAt(m, f, 0, right ? 'thigh_r' : 'thigh_l');
        const knee = nodeAt(m, f, 0, right ? 'calf_r' : 'calf_l');
        const ankle = nodeAt(m, f, 0, right ? 'foot_r' : 'foot_l');
        const leg = ankle.clone().sub(hip);
        const t = knee.clone().sub(hip).dot(leg.clone().normalize()) / leg.length();
        const line = hip.clone().addScaledVector(leg, t);
        expect(knee.z - line.z).toBeGreaterThan(-0.02);
      }
    }
    // a ball too far: the leg stretched toward it, nearer than without
    const far = kickOf(0, KickKind.Pass, true, 0, { ballX: 1.6, ballY: 0.2, ballRadius: 0.11 });
    const target = kickTarget(far);
    const reached = nodeAt(m, acting({ kick: far }), 0, 'ball_r').distanceTo(target);
    const hardly = nodeAt(m, acting({ kick: { ...far, phase: -0.39 } }), 0, 'ball_r').distanceTo(
      target,
    );
    expect(reached).toBeLessThan(0.9 * hardly);
  });
});

/** Player 0 going steadily at (vx, vy) m/s, facing +x, 0.1 s a cycle. */
function goingFrames(count: number, vx: number, vy: number): GameStore {
  const frames = Array.from({ length: count }, (_, i) => {
    const players = Array.from({ length: 2 * MAX_PLAYER }, (_, k) => disabledPlayer(k));
    players[0] = { ...disabledPlayer(0), state: 1, x: vx * 0.1 * i, y: vy * 0.1 * i, body: 0 };
    return {
      time: i,
      stime: 0,
      mode: 2,
      ball: { x: 0, y: 0, vx: 0, vy: 0 },
      players,
    } as unknown as Frame;
  });
  return { frame: (i: number) => frames[i], frameCount: frames.length } as unknown as GameStore;
}

// Phase 3 (docs/plan/2026-12-05-00_figure-motion.md 4.3): rcssmonitor's
// ways, reversed, feetStayWays, feetStayWaysOnTheLog, waysMixed, turning;
// on the Mannequin as the 3D view loads it (with the clips of walking and
// jogging backward and sideways), and with its forward clips only.
describe('the motion of the figures by the ways', () => {
  let w: FigureMotionModel;
  let forward: FigureMotionModel;
  beforeAll(async () => {
    w = await loadBundledMotion();
    forward = await loadMotion();
  });

  it('reads the clips of each way, slowest first; backward, the forward ones played backward after its own', () => {
    const names = (way: Way) =>
      wayClips(w, way).map((g) => `${w.model.clips[g.clip]?.name ?? ''}${g.reverse ? ' <' : ''}`);
    expect(names(Way.Forward)).toEqual(['Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop']);
    expect(names(Way.Backward)).toEqual([
      'WalkBack.bvh',
      'JogBack.bvh',
      'Jog_Fwd_Loop <',
      'Sprint_Loop <',
    ]);
    expect(names(Way.Right)).toEqual(['WalkRight.bvh', 'JogLeft.bvh (mirrored)']);
    expect(names(Way.Left)).toEqual(['WalkRight.bvh (mirrored)', 'JogLeft.bvh']);
    expect(wayClips(w, 4 as Way)).toHaveLength(0);
    for (const way of [Way.Forward, Way.Right, Way.Backward, Way.Left]) {
      const clips = wayClips(w, way);
      for (let k = 1; k < clips.length; ++k) {
        expect(must(clips[k - 1]).speed).toBeLessThan(must(clips[k]).speed);
      }
      for (const g of clips) {
        expect(g.contact).toBeGreaterThanOrEqual(0);
        expect(g.contact).toBeLessThan(g.duration);
        expect(g.down).toBeGreaterThan(0);
        expect(g.down).toBeLessThan(g.duration);
      }
    }
    // slow, as people walk and jog backward and sideways (m/s)
    const back = wayClips(w, Way.Backward);
    expect(must(back[0]).speed).toBeGreaterThan(0.4);
    expect(must(back[0]).speed).toBeLessThan(0.8);
    expect(must(back[1]).speed).toBeGreaterThan(0.8);
    expect(must(back[1]).speed).toBeLessThan(1.3);
    for (const way of [Way.Right, Way.Left]) {
      const side = wayClips(w, way);
      expect(must(side[0]).speed).toBeGreaterThan(0.3);
      expect(must(side[0]).speed).toBeLessThan(0.7);
      expect(must(side[1]).speed).toBeGreaterThan(1);
      expect(must(side[1]).speed).toBeLessThan(1.8);
    }
    // a mirrored clip as fast as the one it mirrors, as long
    const right = wayClips(w, Way.Right);
    const left = wayClips(w, Way.Left);
    expect(Math.abs(must(left[0]).speed / must(right[0]).speed - 1)).toBeLessThan(0.02);
    expect(Math.abs(must(right[1]).speed / must(left[1]).speed - 1)).toBeLessThan(0.02);
    expect(must(left[0]).duration).toBe(must(right[0]).duration);
    // the forward ones played backward: as fast, as long
    expect(must(back[2]).clip).toBe(must(w.gaits[1]).clip);
    expect(must(back[2]).speed).toBe(must(w.gaits[1]).speed);

    // the strides for the gait table
    expect(w.strides.directional).toBe(true);
    expect(w.strides.sideways).toBe(true);
    for (const way of [Way.Forward, Way.Right, Way.Backward, Way.Left]) {
      const clips = wayClips(w, way);
      expect(w.strides.strides[way]).toEqual(
        clips.map((g) => ({ speed: g.speed, stride: strideOf(g) })),
      );
    }
    // the forward clips only: the classic way
    for (const way of [Way.Right, Way.Backward, Way.Left])
      expect(wayClips(forward, way)).toHaveLength(0);
    expect(wayClips(forward, Way.Forward)).toHaveLength(3);
    expect(forward.strides.directional).toBe(false);
  });

  it('plays a clip backward: the left foot down at the phase 0 where it leaves the ground played forward', () => {
    const clip: GaitClip = {
      clip: 0,
      contact: 0.3,
      down: 0.5,
      duration: 1.2,
      speed: 1,
      reverse: true,
    };
    expect(timeAt(clip, 0)).toBeCloseTo(0.8, 6);
    expect(timeAt(clip, 0.25)).toBeCloseTo(0.5, 6);
    expect(timeAt(clip, 1)).toBeCloseTo(0.8 - 1.2, 6);
    // the bundled jog played backward: its left foot down from the phase 0 to its time down
    const g = must(wayClips(w, Way.Backward)[2]);
    expect(g.reverse).toBe(true);
    const leftLower = (phase: number) => {
      const local = restCopy(w.model.rest);
      sampleClip(must(w.model.clips[g.clip]), timeAt(g, phase), local);
      const global = globals(w.model, local, []);
      const y = (name: string) =>
        new Vector3().setFromMatrixPosition(must(global[nodeIndex(w.model, name)])).y;
      return y('foot_l') < y('foot_r');
    };
    expect(leftLower((0.5 * g.down) / g.duration)).toBe(true);
    expect(leftLower((0.5 * g.down) / g.duration + 0.5)).toBe(false);
  });

  it('keeps a foot on the ground going each way at its clips speeds; diagonally, mixed, it slides a little', () => {
    const body = 30;
    /** How far the left foot goes (along the way or across it) between two phases. */
    const spread = (toward: number, speed: number, height: number, from: number, to: number) => {
      const r = (body + toward) * DEG;
      const way = new Vector3(Math.cos(r), 0, Math.sin(r));
      const stride = w.strides.mixAt(speed, toward * DEG).stride;
      const scale = height / PERSON_HEIGHT;
      let lowA = Infinity;
      let highA = -Infinity;
      let lowC = Infinity;
      let highC = -Infinity;
      for (let k = 0; k <= 10; ++k) {
        const phase = from + ((to - from) * k) / 10;
        const gait = phase * scale;
        const along = gait * stride;
        const f = figureAt(0, 3 + along * way.x, -2 + along * way.z, body, height, {
          gait,
          vx: way.x * speed,
          vy: way.z * speed,
        });
        const foot = leftFoot(w, f);
        const a = foot.x * way.x + foot.z * way.z; // along the way
        const c = foot.z * way.x - foot.x * way.z; // across it
        lowA = Math.min(lowA, a);
        highA = Math.max(highA, a);
        lowC = Math.min(lowC, c);
        highC = Math.max(highC, c);
      }
      return Math.max(highA - lowA, highC - lowC);
    };
    const toward = [0, 90, 180, -90];
    for (const way of [Way.Right, Way.Backward, Way.Left]) {
      for (const g of wayClips(w, way)) {
        for (const height of [PERSON_HEIGHT, 2.22]) {
          const d = spread(
            toward[way] ?? 0,
            g.speed,
            height,
            (0.25 * g.down) / g.duration,
            (0.75 * g.down) / g.duration,
          );
          expect(d, `${w.model.clips[g.clip]?.name} way ${way} height ${height}`).toBeLessThan(
            (0.03 * height) / PERSON_HEIGHT,
          );
        }
      }
    }
    // diagonally: between the two ways, by the speed; the left foot down
    // where it is low in the mix (two cycles, the middle of the longest time low)
    for (const t of [45, 135, -45, -135]) {
      for (const speed of [0.8, 1.5, 3]) {
        const r = (body + t) * DEG;
        const stride = w.strides.mixAt(speed, t * DEG).stride;
        const y: number[] = [];
        for (let k = 0; k < 200; ++k) {
          const gait = (2 * k) / 200;
          const along = gait * stride;
          const f = figureAt(0, along * Math.cos(r), along * Math.sin(r), body, PERSON_HEIGHT, {
            gait,
            vx: Math.cos(r) * speed,
            vy: Math.sin(r) * speed,
          });
          y.push(leftFoot(w, f).y);
        }
        const lowest = Math.min(...y);
        let best = 0;
        let first = 0;
        for (let k = 1; k < 200; ++k) {
          if ((y[k] ?? 0) >= lowest + 0.015 || (y[k - 1] ?? 0) < lowest + 0.015) continue;
          let n = 0;
          while (k + n < 200 && (y[k + n] ?? 0) < lowest + 0.015) ++n;
          if (k + n < 200 && n > best) {
            best = n;
            first = k;
          }
        }
        expect(best, `${t} at ${speed}`).toBeGreaterThan(8);
        const d = spread(
          t,
          speed,
          PERSON_HEIGHT,
          (2 * (first + 0.25 * best)) / 200,
          (2 * (first + 0.75 * best)) / 200,
        );
        // (most at 135 degrees at 1.5 m/s, 11 cm in rcssmonitor: the backward
        // jog and the forward jog played backward mixed, of other times down)
        expect(d, `${t} at ${speed}`).toBeLessThan(0.12);
      }
    }
  });

  it('keeps a foot on the ground through the gait table going backward and to the left, the gait going on', () => {
    for (const way of [Way.Backward, Way.Left]) {
      const g = must(wayClips(w, way)[way === Way.Backward ? 1 : 0]);
      // facing +x; backward -x, to the left (the field's -y)
      const vx = way === Way.Backward ? -g.speed : 0;
      const vy = way === Way.Backward ? 0 : -g.speed;
      const table = new GaitTable(w.strides, 0.1);
      table.update(goingFrames(80, vx, vy));
      expect(table.motion(0, 60, false, 0).gait).toBeGreaterThan(
        table.motion(0, 20, false, 0).gait + 1,
      );
      let low = Infinity;
      let high = -Infinity;
      let down = 0;
      for (let k = 200; k < 1200; ++k) {
        const index = Math.floor(k / 20);
        const alpha = (k % 20) / 20;
        const motion = table.motion(0, index, true, alpha);
        const f = figureAt(
          0,
          vx * 0.1 * (index + alpha),
          vy * 0.1 * (index + alpha),
          0,
          PERSON_HEIGHT,
          motion,
        );
        const phase = (motion.gait - Math.floor(motion.gait)) * g.duration;
        if (!(phase > 0.3 * g.down && phase < 0.7 * g.down)) {
          if (down > 0) break;
          continue;
        }
        ++down;
        const foot = leftFoot(w, f);
        const along = way === Way.Backward ? foot.x : foot.z;
        low = Math.min(low, along);
        high = Math.max(high, along);
      }
      expect(down).toBeGreaterThan(3);
      expect(high - low, `way ${way}`).toBeLessThan(0.04);
    }
  });

  it('turns the hips toward the way gone as the gait table takes it, the clips of two ways mixed for the rest', () => {
    const speed = 1.2;
    const going = (toward: number, gait = 0.3) => {
      const r = (20 + toward) * DEG;
      return figureAt(0, 0, 0, 20, 2.22, {
        gait,
        vx: speed * Math.cos(r),
        vy: speed * Math.sin(r),
      });
    };
    const at = (toward: number, node: string) => nodeAt(w, going(toward), 0, node);
    for (const toward of [60, -60, 120]) {
      const f = going(toward, 0);
      const twist = w.strides.twistAt(toward * DEG) / DEG;
      expect(Math.abs(twist)).toBeGreaterThan(5);
      expect(Math.abs(twistOf(w, f) - twist)).toBeLessThan(1e-3);
      const gait = gaitOf(w, f);
      const ways = w.strides.mixAt(speed, toward * DEG);
      // (the way gone through the velocity: the same but for the rounding)
      expect(gait.ways.a).toBe(ways.a);
      expect(gait.ways.b).toBe(ways.b);
      expect(gait.ways.t).toBeCloseTo(ways.t, 9);
      expect(gait.ways.t).toBeGreaterThan(0.1);
      expect(gait.ways.t).toBeLessThan(0.9);
      expect(gait.moving).toBe(1);
      // the hips turned, the chest keeping the body direction
      // (the clips turn them a little: compared with straight forward)
      const hips = facing(at(toward, 'thigh_l'), at(toward, 'thigh_r'));
      const chest = facing(at(toward, 'upperarm_l'), at(toward, 'upperarm_r'));
      expect(Math.abs(angleBetween(hips, 20 + twist)), `${toward}: ${hips}`).toBeLessThan(12);
      expect(Math.abs(angleBetween(chest, 20)), `${toward}: ${chest}`).toBeLessThan(12);
      // the left foot between the two ways' (each alone)
      const a = ways.a === Way.Forward ? 0 : toward > 0 ? 90 : -90;
      const b = ways.b === Way.Backward ? 180 : toward > 0 ? 90 : -90;
      const mixed = at(toward, 'foot_l');
      expect(mixed.distanceTo(at(a, 'foot_l'))).toBeGreaterThan(0.01);
      expect(mixed.distanceTo(at(b, 'foot_l'))).toBeGreaterThan(0.01);
    }
    // standing mixed in below the slowest way's walk
    const backWalk = must(wayClips(w, Way.Backward)[0]).speed;
    expect(
      Math.abs(
        gaitOf(w, figureAt(0, 0, 0, 0, 2.22, { vx: -0.5 * MOVING_FULL * backWalk })).moving - 0.5,
      ),
    ).toBeLessThan(1e-4);
    expect(gaitOf(w, figureAt(0, 0, 0, 0, 2.22, { vx: -backWalk })).moving).toBe(1);
    // forward only, the forward clips' walk (as mixAt())
    const slow = figureAt(0, 0, 0, 0, 2.22, { vx: 0.3 });
    expect(gaitOf(forward, slow).moving).toBe(mixAt(forward.gaits, 0.3).moving);
    expect(gaitOf(forward, slow).ways.b).toBe(Way.Forward);
  });

  it('turns on the spot: the hips back toward the legs lagging behind, the legs stepping as they turn', () => {
    const facings = (f: FigureInstance) => ({
      hips: facing(nodeAt(forward, f, 0, 'thigh_l'), nodeAt(forward, f, 0, 'thigh_r')),
      chest: facing(nodeAt(forward, f, 0, 'upperarm_l'), nodeAt(forward, f, 0, 'upperarm_r')),
    });
    const f0 = facings(figureAt(0, 0, 0, 20, 1.85));
    // the legs lagging behind a body turned to the right (or the left)
    for (const lag of [30, -30, 80]) {
      const f = facings(figureAt(0, 0, 0, 20, 1.85, { lag }));
      const expected = Math.max(-TURN_TWIST_MAX, Math.min(TURN_TWIST_MAX, lag));
      expect(Math.abs(angleBetween(f0.hips, f.hips) - expected), `${lag}: hips`).toBeLessThan(1);
      expect(Math.abs(angleBetween(f.chest, f0.chest)), `${lag}: chest`).toBeLessThan(1);
    }
    // running: the gait's (no lag)
    const run = { vx: 6 * Math.cos(20 * DEG), vy: 6 * Math.sin(20 * DEG) };
    const lagging = facings(figureAt(0, 0, 0, 20, 1.85, { ...run, lag: 30 }));
    const plain = facings(figureAt(0, 0, 0, 20, 1.85, run));
    expect(Math.abs(angleBetween(lagging.hips, plain.hips))).toBeLessThan(1e-3);

    // stepping: by how fast the legs turn, standing
    expect(turnStepOf(forward, figureAt(0, 0, 0, 0, 1.85))).toBe(0);
    expect(
      Math.abs(
        turnStepOf(forward, figureAt(0, 0, 0, 0, 1.85, { turnRate: -0.5 * TURN_RATE_FULL })) - 0.5,
      ),
    ).toBeLessThan(1e-4);
    expect(turnStepOf(forward, figureAt(0, 0, 0, 0, 1.85, { turnRate: 2 * TURN_RATE_FULL }))).toBe(
      1,
    );
    expect(
      turnStepOf(forward, figureAt(0, 0, 0, 0, 1.85, { turnRate: 2 * TURN_RATE_FULL, vx: 3 })),
    ).toBe(0);
    // without turning, as before: the steps going on do not step
    const still = figureAt(0, 0, 0, 0, 1.85);
    const turned = figureAt(0, 0, 0, 0, 1.85, { steps: 0.5 });
    expect(
      nodeAt(forward, still, 0, 'foot_l').distanceTo(nodeAt(forward, turned, 0, 'foot_l')),
    ).toBeLessThan(1e-5);

    // the walk's steps by the steps taken (a cycle two), smaller than
    // walking: the left foot's range back and forth over a cycle
    const walk = must(forward.gaits[0]);
    const stepping = (steps: number) =>
      figureAt(0, 0, 0, 0, 1.85, { turnRate: 2 * TURN_RATE_FULL, steps });
    let stepMin = Infinity;
    let stepMax = -Infinity;
    let walkMin = Infinity;
    let walkMax = -Infinity;
    for (let k = 0; k < 16; ++k) {
      const x = leftFoot(forward, stepping((2 * k) / 16)).x;
      stepMin = Math.min(stepMin, x);
      stepMax = Math.max(stepMax, x);
      const wx = leftFoot(forward, figureAt(0, 0, 0, 0, 1.85, { vx: walk.speed, gait: k / 16 })).x;
      walkMin = Math.min(walkMin, wx);
      walkMax = Math.max(walkMax, wx);
    }
    const ratio = (stepMax - stepMin) / (walkMax - walkMin);
    expect(ratio, `${ratio} of ${walkMax - walkMin} m`).toBeGreaterThan(0.3);
    expect(ratio, `${ratio} of ${walkMax - walkMin} m`).toBeLessThan(0.7);
    // a step on, the other foot; two steps on (a cycle), the same
    const at0 = leftFoot(forward, stepping(0));
    expect(leftFoot(forward, stepping(1)).distanceTo(at0)).toBeGreaterThan(0.05);
    expect(leftFoot(forward, stepping(2)).distanceTo(at0)).toBeLessThan(1e-3);
    expect(
      leftFoot(forward, stepping(2.11)).distanceTo(leftFoot(forward, stepping(0.11))),
    ).toBeLessThan(1e-3);
  });
});

// Phase 4 (docs/plan/2026-12-05-00_figure-motion.md 4.4): rcssmonitor's
// upSchedule and bundledActions; the clips of the actions of the bundled
// Actions.glb, read into the motion.
describe('the clips of the actions', () => {
  let bundled: FigureMotionModel;
  let forward: FigureMotionModel;
  beforeAll(async () => {
    bundled = await loadBundledMotion();
    forward = await loadMotion();
  });

  /** A clip of an action's pose at a time, kept in it. */
  const poseOfClip = (c: ActionClip, time: number) => {
    const local = restCopy(bundled.model.rest);
    sampleClip(must(bundled.model.clips[c.clip]), actionAt(c, time), local);
    return bundled.rig.poseOf(local);
  };
  /** How far two poses are apart: the roles' rotations (rad) and the hips' moves (hip heights). */
  const apart = (a: HumanoidPose, b: HumanoidPose) => {
    let most = a.hips.distanceTo(b.hips);
    for (let r = 0; r < HUMAN_BONE_COUNT; ++r) {
      most = Math.max(most, 2 * Math.acos(Math.min(1, Math.abs(a.get(r).dot(b.get(r))))));
    }
    return most;
  };
  /** A figure's pose (of the roles), as drawn. */
  const posed = (f: FigureInstance) => bundled.rig.poseOf(localPose(bundled, f, 0));

  it('schedules getting up to end with the action: at its own speed as late as it can, faster when short, its start left out', () => {
    const ends = (s: UpSchedule, duration: number, end: number) =>
      Math.abs(s.offset + s.speed * CYCLE_TIME * (end - s.start) - duration) < 1e-4;
    // the slide's getting up (0.5 s) after a tackle held 10 cycles
    let s = upSchedule(0.5, 0, 11.5);
    expect(s.speed).toBe(1);
    expect(s.start).toBeCloseTo(6.5, 4);
    expect(s.offset).toBe(0);
    expect(ends(s, 0.5, 11.5)).toBe(true);
    // not the time: faster, from the body down
    s = upSchedule(0.5, 0, 3.5);
    expect(s.speed).toBeCloseTo(5 / 3.5, 4);
    expect(s.start).toBeCloseTo(0, 4);
    expect(s.offset).toBe(0);
    expect(ends(s, 0.5, 3.5)).toBe(true);
    // far from the time: twice as fast, its start left out
    s = upSchedule(1.5, 1.8, 6.8);
    expect(s.speed).toBe(UP_SPEED_MAX);
    expect(s.start).toBe(1.8);
    expect(s.offset).toBeCloseTo(0.5, 4);
    expect(ends(s, 1.5, 6.8)).toBe(true);
    // no time
    s = upSchedule(0.5, 3, 2);
    expect(s.start).toBe(2);
    expect(s.offset).toBe(0.5);
  });

  it('slides by the clip from its moment and gets up by the clips to end with the action; sits down after a foul as made here', () => {
    const a = bundled.actions;
    const tackle = must(a.tackle);
    const tackleUp = must(a.tackleUp);
    const getUp = must(a.getUp);
    const name = (c: ActionClip) => bundled.model.clips[c.clip]?.name;
    expect(name(tackle)).toBe('Actions.glb:"Slide_Start"');
    expect(name(tackleUp)).toBe('Actions.glb:"Slide_Exit"');
    expect(name(getUp)).toBe('Actions.glb:"LayToIdle"');
    expect(tackle.moment).toBeGreaterThan(0.15);
    expect(tackle.moment).toBeLessThan(0.35);
    expect(tackle.down).toBe(tackle.moment);
    expect(Math.abs(tackleUp.duration - 0.5)).toBeLessThan(0.01);
    expect(Math.abs(getUp.duration - 1.533)).toBeLessThan(0.01);
    expect(forward.actions).toEqual(NO_ACTION_CLIPS);
    // the slide's moment: the first sample of it (60 a second) with the
    // hips down to DOWN_HIPS of their height
    expect(poseOfClip(tackle, tackle.moment).hips.y).toBeLessThanOrEqual(DOWN_HIPS - 1);
    expect(poseOfClip(tackle, tackle.moment - 1 / 60).hips.y).toBeGreaterThan(DOWN_HIPS - 1);

    const pelvis = (m: FigureMotionModel, f: FigureInstance) => nodeAt(m, f, 0, 'pelvis').y;
    const tackling = (phase: number, last: number) => acting({ tackle: { phase, last } });
    // a tackle held 10 cycles: sliding feet first from the moment, up by its end
    const standing = pelvis(bundled, acting({}));
    expect(pelvis(bundled, tackling(0.5, 9))).toBeLessThan(0.3 * standing);
    expect(nodeAt(bundled, tackling(0.5, 9), 0, 'foot_r').x).toBeGreaterThan(0.4); // facing +x
    const end = 9 + TACKLE_TAIL;
    const up = upSchedule(tackleUp.duration, 0, end);
    expect(pelvis(bundled, tackling(up.start - 0.5, 9))).toBeLessThan(0.3 * standing); // still sliding
    expect(pelvis(bundled, tackling(end - 1.2, 9))).toBeGreaterThan(0.55 * standing);
    // a foul's tackle (one cycle): getting up at once, faster
    const slid = pelvis(bundled, tackling(0.3, 0));
    expect(pelvis(bundled, tackling(1.8, 0))).toBeGreaterThan(slid + 0.3);

    // fouled: standing while the tackler slides in, sitting, getting up by the clip
    const fouled = (phase: number) => acting({ fouled: { phase, last: 4 } });
    expect(Math.abs(pelvis(bundled, fouled(0.5)) - standing)).toBeLessThan(1e-4);
    const seated = pelvis(bundled, fouled(FOULED_START + FOULED_FALL));
    expect(seated).toBeLessThan(0.25);
    expect(Math.abs(seated - pelvis(forward, fouled(FOULED_START + FOULED_FALL)))).toBeLessThan(
      1e-4,
    ); // the pose made here
    expect(pelvis(bundled, fouled(4 + FOULED_TAIL - 1.3))).toBeGreaterThan(seated + 0.3);
  });

  it('goes over to the clip of getting up over UP_BLEND cycles from when it starts, as scheduled', () => {
    const tackle = must(bundled.actions.tackle);
    const tackleUp = must(bundled.actions.tackleUp);
    const getUp = must(bundled.actions.getUp);
    // a tackle held 10 cycles: on the ground from the moment (ground 0), up
    // at the clip's own speed as late as it can
    const t = upSchedule(tackleUp.duration, 0, 9 + TACKLE_TAIL);
    const tackling = (phase: number) => acting({ tackle: { phase, last: 9 } });
    const upAt = (s: UpSchedule, c: ActionClip, cycles: number) =>
      poseOfClip(c, s.offset + s.speed * CYCLE_TIME * cycles);
    expect(
      apart(posed(tackling(t.start)), poseOfClip(tackle, tackle.moment + CYCLE_TIME * t.start)),
    ).toBeLessThan(1e-4);
    // halfway over (the hips in a line), then the clip of getting up
    const half = posed(tackling(t.start + 0.5 * UP_BLEND)).hips;
    const slid = poseOfClip(tackle, tackle.moment + CYCLE_TIME * (t.start + 0.5 * UP_BLEND)).hips;
    expect(half.distanceTo(slid.lerp(upAt(t, tackleUp, 0.5 * UP_BLEND).hips, 0.5))).toBeLessThan(
      1e-4,
    );
    expect(apart(posed(tackling(t.start + UP_BLEND)), upAt(t, tackleUp, UP_BLEND))).toBeLessThan(
      1e-4,
    );
    expect(apart(posed(tackling(t.start + 2.5)), upAt(t, tackleUp, 2.5))).toBeLessThan(1e-4);

    // fouled, held 4 cycles: getting up from the body down (sitting from
    // FOULED_START + FOULED_FALL), twice as fast, its start left out
    const f = upSchedule(getUp.duration, FOULED_START + FOULED_FALL, 4 + FOULED_TAIL);
    expect(f.start).toBeCloseTo(FOULED_START + FOULED_FALL, 6);
    expect(f.speed).toBe(UP_SPEED_MAX);
    expect(f.offset).toBeGreaterThan(0);
    const fouled = (phase: number) => acting({ fouled: { phase, last: 4 } });
    expect(apart(posed(fouled(f.start + UP_BLEND)), upAt(f, getUp, UP_BLEND))).toBeLessThan(1e-4);
    expect(apart(posed(fouled(f.start + 2)), upAt(f, getUp, 2))).toBeLessThan(1e-4);
  });

  it('puts the clips of the actions as they go, pinned only going somewhere; tells a missing file or clip, or a slide that does not come down', async () => {
    // the bundled clips (without root motion) go less than ACTION_TRAVEL:
    // put on the Mannequin as they go (a clip going farther is pinned:
    // humanoid.test.ts)
    const actions = await loadActions();
    const actionsRig = new HumanoidRig(actions, quaterniusBoneNames());
    for (const a of [bundled.actions.tackle, bundled.actions.tackleUp, bundled.actions.getUp]) {
      const put = must(bundled.model.clips[must(a).clip]);
      const name = put.name.replace(/^Actions\.glb:"(.*)"$/, '$1');
      const travel = clipTravel(actions, actionsRig, must(actions.clips[clipIndex(actions, name)]));
      expect(travel, name).toBeGreaterThan(0.05);
      expect(travel, name).toBeLessThan(ACTION_TRAVEL);
      expect(Math.abs(clipTravel(bundled.model, bundled.rig, put) - travel), name).toBeLessThan(
        1e-3,
      );
    }

    const model = await loadMannequin();
    const rig = new HumanoidRig(model, quaterniusBoneNames());
    const tackle = { file: 'Actions.glb', clip: 'Slide_Start' };
    expect(() => motionOf(model, rig, { ...MANNEQUIN_CLIPS, tackle })).toThrow(
      'no file Actions.glb',
    );
    const files = new Map([
      ['Actions.glb', actions],
      ['Mannequin.glb', model],
    ]);
    expect(() =>
      motionOf(
        model,
        rig,
        { ...MANNEQUIN_CLIPS, getUp: { file: 'Actions.glb', clip: 'Nope' } },
        files,
      ),
    ).toThrow('no clip "Nope" in Actions.glb');
    expect(() =>
      motionOf(
        model,
        rig,
        { ...MANNEQUIN_CLIPS, tackle: { file: 'Mannequin.glb', clip: 'Walk_Loop' } },
        files,
      ),
    ).toThrow('Mannequin.glb:"Walk_Loop" is not of falling (the hips do not come down)');
  });
});

/** Where a node of a body, moved by a motion, is in the world. */
function bodyNodeAt(
  m: FigureMotionModel,
  b: FigureBody,
  figure: FigureInstance,
  time: number,
  name: string,
): Vector3 {
  const local = localPose(m, figure, time, b);
  const g = globals(b.model, local, [])[nodeIndex(b.model, name)] as Matrix4;
  return new Vector3().setFromMatrixPosition(g).applyMatrix4(modelMatrix(b, figure));
}

// Phase 5 (docs/plan/2026-12-05-00_figure-motion.md 4.5): rcssmonitor's
// humanBody; the Mannequin's motion on the Human pack's bodies (a man's,
// a woman's), each of its own bones' lengths.
describe('the motion on the human bodies', () => {
  let bundled: FigureMotionModel;
  let forward: FigureMotionModel;
  let humans: LoadedHuman[];
  beforeAll(async () => {
    bundled = await loadBundledMotion();
    forward = await loadMotion();
    humans = await loadHumanBodies();
  });

  it("reads each body's strides: the forward clips read on it, their mean of the motion's", () => {
    // the motion's own model: its strides
    expect(bundled.stride).toBe(1);
    expect(bundled.motionSkeleton).toBe(true);
    const [man, woman] = humans.map((h) => h.body);
    humans.forEach((h, i) => {
      const what = `body ${i}`;
      expect(h.body.motionSkeleton, what).toBe(false);
      // the motion's bones all in it, but the Mannequin's meshes
      const missing = bundled.model.names.filter((n) => !h.model.names.includes(n));
      expect(missing, what).toEqual(['Mannequin', 'Mannequin_1', 'Mannequin_2']);
      expect(h.body.motionNode.filter((k) => k >= 0).length, what).toBe(
        bundled.model.names.length - missing.length,
      );
      expect(h.model.clips, what).toEqual([]); // the motion's clips play on it
      let sum = 0;
      for (const g of bundled.gaits) {
        const onBody = must(analyzeGait(bundled.model, bundled.rig, g.clip, undefined, h.body));
        expect(onBody.duration, what).toBe(g.duration);
        sum += onBody.speed / g.speed;
      }
      expect(Math.abs(h.body.stride - sum / bundled.gaits.length), what).toBeLessThan(1e-5);
      // of the forward clips only: the motion without the other ways reads the same
      expect(loadBody(forward, h.model, quaterniusBoneNames()).stride, what).toBe(h.body.stride);
    });
    // the man's legs longer than the Mannequin's; the woman's of her own
    const height = (b: FigureBody) => b.model.maxY - b.model.minY;
    expect(height(must(man))).toBeGreaterThan(1.8);
    expect(height(must(man))).toBeLessThan(1.9);
    expect(height(must(woman))).toBeGreaterThan(1.7);
    expect(height(must(woman))).toBeLessThan(1.85);
    expect(must(man).stride).toBeGreaterThan(1.01);
    expect(must(man).stride).toBeLessThan(1.1);
    expect(must(woman).stride).toBeGreaterThan(0.95);
    expect(must(woman).stride).toBeLessThan(1.1);
    expect(must(woman).stride).not.toBe(must(man).stride);
  });

  it('stands each body at its height on the ground, moving as the Mannequin', () => {
    const f = figureAt(3, 10, -5, 30, PERSON_HEIGHT);
    const handOfMannequin = bodyNodeAt(bundled, bundled, f, 1, 'hand_l').y;
    humans.forEach((h, i) => {
      const what = `body ${i}`;
      const b = h.body;
      const low = new Vector3(0, b.model.minY, 0).applyMatrix4(modelMatrix(b, f));
      expect(low.distanceTo(new Vector3(10, 0, -5)), what).toBeLessThan(1e-4);
      const top = new Vector3(0, b.model.maxY, 0).applyMatrix4(modelMatrix(b, f));
      expect(Math.abs(top.y - PERSON_HEIGHT), what).toBeLessThan(1e-3);
      const head = bodyNodeAt(bundled, b, f, 0, 'Head').y;
      expect(head, what).toBeGreaterThan(1.45);
      expect(head, what).toBeLessThan(1.75);
      expect(bodyNodeAt(bundled, b, f, 0, 'foot_l').y, what).toBeLessThan(0.2);
      // the hand at the same height of the body in the idle clip
      const hand = bodyNodeAt(bundled, b, f, 1, 'hand_l').y;
      expect(Math.abs(hand - handOfMannequin), what).toBeLessThan(0.1);
    });
  });

  it("keeps a foot on the ground where it came down with the body's strides, forward and backward", () => {
    humans.forEach((h, i) => {
      // the classic way backward: the forward clips played backward
      const b = loadBody(forward, h.model, quaterniusBoneNames());
      for (const g of forward.gaits) {
        const name = forward.model.clips[g.clip]?.name;
        for (const way of [1, -1]) {
          let low = Infinity;
          let high = -Infinity;
          for (let k = 0; k <= 10; ++k) {
            const phase = ((0.25 + 0.05 * k) * g.down) / g.duration; // within the time down
            // the body's own stride: the gait walked for the motion's is longer by it
            const gait = (way > 0 ? phase : phase - 1) * b.stride;
            const f = figureAt(0, gait * strideOf(g), 0, 0, PERSON_HEIGHT, {
              gait,
              vx: way * g.speed, // the clip alone (the mix is by the speed)
            });
            const foot = bodyNodeAt(forward, b, f, 0, 'foot_l')
              .add(bodyNodeAt(forward, b, f, 0, 'ball_l'))
              .multiplyScalar(0.5);
            low = Math.min(low, foot.x);
            high = Math.max(high, foot.x);
          }
          // (closer than the Mannequin's own 6 cm: without the body's stride, 3.5 cm)
          expect(high - low, `${name} way ${way} body ${i}`).toBeLessThan(0.025);
        }
      }
    });
  });

  it("turns each bone without a role (a finger) from the body's rest as the motion's from its own", () => {
    const k = nodeIndex(bundled.model, 'index_01_l');
    // a body of the Mannequin's bones, the finger at rest turned otherwise
    const rest = restCopy(bundled.model.rest);
    const restOfBody = must(rest[k])
      .r.clone()
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.3));
    must(rest[k]).r.copy(restOfBody);
    const body = loadBody(bundled, { ...bundled.model, rest, clips: [] }, quaterniusBoneNames());
    // the motion's finger bent from its rest
    const motion = restCopy(bundled.model.rest);
    const bend = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.5);
    must(motion[k]).r.multiply(bend);
    const local = bodyNodes(bundled, body, motion);
    // (the file's rest is of length 1 - 2e-8: acos() of their dot magnifies it)
    const want = restOfBody.clone().multiply(bend).normalize();
    expect(must(local[k]).r.angleTo(want)).toBeLessThan(1e-5);
    // the motion's own model: its nodes as they are
    expect(bodyNodes(bundled, bundled, motion)).toBe(motion);
  });

  it("puts the thighs where the actions pose them in the model, on each body as on the Mannequin's", () => {
    // the thighs from the hips to the knees in the world (the knees bend
    // from each body's rest: the shins not quite the same)
    const legs = (m: FigureMotionModel, b: FigureBody, f: FigureInstance) =>
      [
        ['thigh_l', 'calf_l'],
        ['thigh_r', 'calf_r'],
      ].map(([from, to]) =>
        bodyNodeAt(m, b, f, 0, to ?? '')
          .sub(bodyNodeAt(m, b, f, 0, from ?? ''))
          .normalize(),
      );
    const posed: [string, FigureInstance][] = [
      ['sitting', acting({ fouled: { phase: 3, last: 5 } })],
      ['kicking back', acting({ kick: kickOf(-0.45, KickKind.Shot, true) })],
    ];
    humans.forEach((h, i) => {
      const b = loadBody(forward, h.model, quaterniusBoneNames());
      for (const [name, f] of posed) {
        const ours = legs(forward, b, f);
        const mannequin = legs(forward, forward, f);
        ours.forEach((d, k) => {
          expect(d.angleTo(must(mannequin[k])), `${name} body ${i} leg ${k}`).toBeLessThan(0.01);
        });
      }
    });
  });

  it('takes the kicking toes to the ball and sits down after a foul on each body, as the Mannequin', () => {
    // the figure at (2, 1) facing the field's +y; the ball 0.5 m ahead, 0.15 m to the right
    const kick = kickOf(0, KickKind.Shot, true, 0, {
      ballX: 1.85,
      ballY: 1.5,
      dirX: 0,
      dirY: 1,
      ballRadius: 0.11,
    });
    const k = acting({ kick }, { x: 2, y: 1, body: 90 });
    const sitting = acting({ fouled: { phase: 3, last: 5 } });
    humans.forEach((h, i) => {
      const toes = bodyNodeAt(bundled, h.body, k, 0, 'ball_r');
      expect(toes.distanceTo(kickTarget(kick)), `body ${i}`).toBeLessThan(0.03);
      // the pose made here: the hands and the feet near the ground
      const b = loadBody(forward, h.model, quaterniusBoneNames());
      for (const name of ['hand_l', 'hand_r', 'foot_l', 'foot_r']) {
        const y = bodyNodeAt(forward, b, sitting, 0, name).y;
        expect(y, `${name} body ${i}`).toBeGreaterThan(-0.08);
        expect(y, `${name} body ${i}`).toBeLessThan(0.25);
      }
    });
  });
});
