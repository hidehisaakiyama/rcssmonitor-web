// The motion of the human figures (docs/plan/2026-12-05-00_figure-motion.md
// 4.1): rcssmonitor's Figures3D (src/view3d/figures_3d), what poses a
// figure. No WebGL: gltf.ts draws the poses, and the unit tests check them.
//
// A pose is decided from the log every time it is drawn, from the frame
// and the fraction to the next one only (FigureMotion, from GaitTable), so
// that a frame looks the same however it is reached (paused, stepped back,
// jumped to). The clips go through the humanoid layer (HumanoidRig).
//
// Walking and running: the clips of walking, jogging and sprinting are read
// at one phase of the gait, the left foot coming down at its start, and
// mixed by the speed between their own speeds (analyzeGait() finds them
// from the clips); the phase is the gait walked (GaitTable) for the
// figure's height, so that a foot on the ground does not slide. Standing
// (the idle clip) is mixed in below a walk. Going sideways, the hips turn
// toward the way the figure goes, and the chest keeps the body direction;
// going backward, the clips play backward. The figure leans toward its
// acceleration, about its feet: forward when speeding up, back when slowing
// down, in when turning.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { DEG2RAD } from '../../../core/geometry';
// A person's height (m): the strides of the clips are for it.
import { PERSON_HEIGHT } from '../scene-math';
import type { FigureMotion, GaitStride } from './gait-table';
import { HumanBone, HumanoidPose, type HumanoidRig } from './humanoid';
import type { LimbPose, Pose } from './pose';
import {
  clipIndex,
  globals,
  modelHeight,
  type NodeTransform,
  copyTransform,
  restCopy,
  sampleClip,
  type SkeletonModel,
} from './skeleton';

/** How far apart the players' idle clips are (s), so that they do not move together. */
export const IDLE_OFFSET = 0.53;
/** The walk at this part of its speed and faster is all walking; slower, standing is mixed in. */
export const MOVING_FULL = 0.8;
/** How far the hips turn at most toward the way the figure goes (degree). */
export const TWIST_MAX = 40;
/** How far the figure leans at most (degree). */
export const TILT_MAX = 10;
/** The acceleration (m/s^2) at which the lean is three quarters (tanh 1) of TILT_MAX. */
export const TILT_ACCELERATION = 15;

/** The points of a clip read by analyzeGait(). */
const GAIT_SAMPLES = 240;
/** A foot is down while it is this part of its highest above its lowest. */
const FOOT_DOWN = 0.15;
/** A foot of a walk is lifted at least this part of the model's height. */
const FOOT_LIFT = 0.01;
/** A foot is on the ground while it goes back at this part of its usual speed while low. */
const FOOT_BACK = 0.5;
/** A person's height for the height of the hips, of a model without a mesh. */
const HEIGHT_PER_HIPS = 2;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** A model's height: its mesh's at rest, or else (a skeleton of clips) from its hips. */
export function heightOf(model: SkeletonModel, rig: HumanoidRig): number {
  const h = modelHeight(model);
  return h > 0 ? h : rig.hipHeight * HEIGHT_PER_HIPS;
}

/**
 * A clip of walking or running, as read from its motion (analyzeGait()):
 * when the left foot comes down, and how fast a foot on the ground goes
 * back, which is how fast the figure goes without sliding its feet.
 */
export interface GaitClip {
  /** In the model's clips. */
  readonly clip: number;
  /** When the left foot comes down (s from the clip's start). */
  readonly contact: number;
  /** How long the left foot stays down (s). */
  readonly down: number;
  /** One cycle of the gait (two steps, s). */
  readonly duration: number;
  /** m/s, for a figure of a person's height. */
  readonly speed: number;
}

/** m per cycle. */
export function strideOf(g: GaitClip): number {
  return g.speed * g.duration;
}

/** The clip's time at a phase of the gait (0 to 1, the left foot coming down at 0). */
export function timeAt(g: GaitClip, phase: number): number {
  return g.contact + phase * g.duration;
}

/** The longest run of true, going round from the end to the start: its first sample and length (0: none; the size: all). */
function longestRun(down: readonly boolean[]): { first: number; length: number } {
  const n = down.length;
  let best = 0;
  let first = 0;
  for (let i = 0; i < n; ++i) {
    // runs start where the one before is not down
    if (!down[i] || down[(i + n - 1) % n]) continue;
    let len = 0;
    while (len < n && down[(i + len) % n]) ++len;
    if (len > best) {
      best = len;
      first = i;
    }
  }
  if (best === 0 && n > 0 && down[0]) best = n; // all down: no run starts
  return { first, length: best };
}

/** The middle of the values, as rcssmonitor's std::nth_element at size / 2. */
function median(v: number[]): number {
  const sorted = [...v].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/**
 * Read a clip of walking or running (rcssmonitor's
 * Figures3D::analyzeGait()): when the left foot comes down (where it starts
 * to stay low), and how fast the feet go back while they stay low (the
 * median, both feet), for a figure of a person's height. The clip goes in
 * place, facing +z. Null if the feet do not come down and go back.
 */
export function analyzeGait(
  model: SkeletonModel,
  rig: HumanoidRig,
  clip: number,
  travel = new Vector3(0, 0, 1),
): GaitClip | null {
  const c = model.clips[clip];
  const height = heightOf(model, rig);
  if (!c || c.duration <= 0 || height <= 0) return null;
  const feet = [HumanBone.LeftFoot, HumanBone.RightFoot];
  const toes = [HumanBone.LeftToes, HumanBone.RightToes];

  // the ankles and the toes over the cycle (how far along the way gone)
  const ankleY: number[][] = [[], []];
  const toeY: number[][] = [[], []];
  const along: number[][] = [[], []];
  const local = restCopy(model.rest);
  const global: Matrix4[] = [];
  const ankle = new Vector3();
  const toe = new Vector3();
  for (let k = 0; k < GAIT_SAMPLES; ++k) {
    model.rest.forEach((n, i) => copyTransform(local[i] as NodeTransform, n));
    sampleClip(c, (c.duration * k) / GAIT_SAMPLES, local);
    globals(model, local, global);
    for (let s = 0; s < 2; ++s) {
      ankle.setFromMatrixPosition(global[rig.node(feet[s] as HumanBone)] as Matrix4);
      const t = rig.node(toes[s] as HumanBone);
      if (t >= 0) toe.setFromMatrixPosition(global[t] as Matrix4);
      else toe.copy(ankle);
      ankleY[s]?.push(ankle.y);
      toeY[s]?.push(toe.y);
      along[s]?.push(ankle.clone().add(toe).multiplyScalar(0.5).dot(travel));
    }
  }

  // A foot is down while its ankle or its toes are near their lowest.
  // The longest such run: from the foot coming down to it leaving.
  let speedSum = 0;
  let contact = 0;
  let downTime = 0;
  const dt = c.duration / GAIT_SAMPLES;
  for (let s = 0; s < 2; ++s) {
    const ay = ankleY[s] as number[];
    const ty = toeY[s] as number[];
    const al = along[s] as number[];
    const ankleMin = Math.min(...ay);
    const toeMin = Math.min(...ty);
    const h = ay.map((y, k) => Math.min(y - ankleMin, (ty[k] ?? 0) - toeMin));
    const high = Math.max(...h);
    if (high < FOOT_LIFT * height) return null; // not lifted: not walking
    const down = h.map((v) => v < FOOT_DOWN * high);
    let { first, length: len } = longestRun(down);
    if (len < 4 || len >= GAIT_SAMPLES) return null;

    // how fast it goes back while low: the median over the run, so that
    // the slow parts where it comes down and leaves count little
    const back = (i: number) => {
      const k = (first + i) % GAIT_SAMPLES;
      const before = al[(k + GAIT_SAMPLES - 1) % GAIT_SAMPLES] ?? 0;
      const after = al[(k + 1) % GAIT_SAMPLES] ?? 0;
      return (before - after) / (2 * dt);
    };
    const medianOf = (from: number, count: number) => {
      const v: number[] = [];
      for (let i = from; i < from + count; ++i) v.push(back(i));
      return median(v);
    };
    const lowSpeed = medianOf(0, len);
    if (lowSpeed <= 0) return null; // not going back

    // On the ground: the longest part of the run going back at half of
    // that or faster. A foot may come low before it lands, hardly going
    // back (a sprint's): not yet on the ground.
    let bestFrom = 0;
    let bestLen = 0;
    for (let i = 0; i < len;) {
      let j = i;
      while (j < len && back(j) >= FOOT_BACK * lowSpeed) ++j;
      if (j - i > bestLen) {
        bestFrom = i;
        bestLen = j - i;
      }
      i = Math.max(j, i + 1);
    }
    if (bestLen < 2) return null;
    const speed = medianOf(bestFrom, bestLen);
    first = (first + bestFrom) % GAIT_SAMPLES;
    len = bestLen;

    speedSum += speed;
    if (s === 0) {
      contact = (c.duration * first) / GAIT_SAMPLES;
      downTime = (c.duration * len) / GAIT_SAMPLES;
    }
  }
  return {
    clip,
    contact,
    down: downTime,
    duration: c.duration,
    speed: (speedSum * 0.5 * PERSON_HEIGHT) / height,
  };
}

/** How the clips are mixed at a speed: between `from` and `to` by t. */
export interface GaitMix {
  /** Walking or running (1) over standing (0). */
  readonly moving: number;
  readonly from: number;
  readonly to: number;
  /** How far toward `to`. */
  readonly t: number;
}

/** How clips of walking and running (slowest first) are mixed at a speed (m/s): rcssmonitor's mixOf(), and the standing mixed in below a walk. */
export function mixAt(gaits: readonly GaitClip[], speed: number): GaitMix {
  const first = gaits[0];
  if (!first) return { moving: 0, from: 0, to: 0, t: 0 };
  const last = gaits.length - 1;
  let from = last; // faster than all: the fastest
  let to = last;
  let t = 0;
  for (let k = 0; k <= last; ++k) {
    const g = gaits[k] as GaitClip;
    if (speed <= g.speed) {
      // at a clip's speed or below the slowest: that clip; else from the one before
      to = k;
      from = k === 0 || speed === g.speed ? k : k - 1;
      if (from !== to) {
        const a = (gaits[k - 1] as GaitClip).speed;
        t = (speed - a) / (g.speed - a);
      }
      break;
    }
  }
  return { moving: clamp01(speed / (MOVING_FULL * first.speed)), from, to, t };
}

/** The motion of the figures: a model with its clips of standing, walking and running. */
export interface FigureMotionModel {
  readonly model: SkeletonModel;
  readonly rig: HumanoidRig;
  /** The clip of standing. */
  readonly idle: number;
  /** Walking and running, slowest first. */
  readonly gaits: readonly GaitClip[];
  /** The clips' strides at their speeds, for the gait table. */
  readonly strides: readonly GaitStride[];
}

/** The names of the clips of a motion. */
export interface MotionClips {
  readonly idle: string;
  readonly walk: string;
  readonly jog: string;
  readonly sprint: string;
}

/** The clips of the Mannequin (the Universal Animation Library [Standard]). */
export const MANNEQUIN_CLIPS: MotionClips = {
  idle: 'Idle_Loop',
  walk: 'Walk_Loop',
  jog: 'Jog_Fwd_Loop',
  sprint: 'Sprint_Loop',
};

/**
 * The motion of a model: its clips of standing, walking and running.
 * @throws if a clip is missing or is not of walking or running
 */
export function motionOf(
  model: SkeletonModel,
  rig: HumanoidRig,
  clips: MotionClips,
): FigureMotionModel {
  const index = (name: string) => {
    const i = clipIndex(model, name);
    if (i < 0) throw new Error(`no clip ${name}`);
    return i;
  };
  const idle = index(clips.idle);
  const gaits = [clips.walk, clips.jog, clips.sprint].map((name) => {
    const g = analyzeGait(model, rig, index(name));
    if (!g) throw new Error(`${name} is not of walking or running`);
    return g;
  });
  gaits.sort((a, b) => a.speed - b.speed);
  return {
    model,
    rig,
    idle,
    gaits,
    strides: gaits.map((g) => ({ speed: g.speed, stride: strideOf(g) })),
  };
}

/** A player drawn as a human figure, where it is and how it moves. */
export interface FigureInstance {
  /** Its index in the frame's players (0-21). */
  readonly index: number;
  /** On the field (m). */
  readonly x: number;
  readonly y: number;
  /** The body direction (degree). */
  readonly body: number;
  /** From the ground to the top of the head (m). */
  readonly height: number;
  readonly motion: FigureMotion;
}

/**
 * How far the hips turn toward the way the figure goes (degree, as the
 * field's angles): most going diagonally, none going straight forward,
 * backward or sideways (where the gait turns between forward and
 * backward), less when slower than a walk.
 */
export function twistOf(m: FigureMotionModel, figure: FigureInstance): number {
  const v = figure.motion;
  const speed = Math.hypot(v.vx, v.vy);
  if (speed < 1e-3) return 0;
  const toward = Math.atan2(v.vy, v.vx) - figure.body * DEG2RAD;
  return TWIST_MAX * Math.sin(2 * toward) * mixAt(m.gaits, speed).moving;
}

const UP = new Vector3(0, 1, 0);
/** A rotation about the model's vertical (+y), degree. */
export function aboutY(degree: number, out = new Quaternion()): Quaternion {
  return out.setFromAxisAngle(UP, degree * DEG2RAD);
}

/** A clip's pose at a time, through the humanoid layer, and the nodes of the motion. */
function sample(
  m: FigureMotionModel,
  clip: number,
  time: number,
  nodes: NodeTransform[],
): HumanoidPose {
  m.model.rest.forEach((n, i) => copyTransform(nodes[i] as NodeTransform, n));
  const c = m.model.clips[clip];
  if (c) sampleClip(c, time, nodes);
  return m.rig.poseOf(nodes);
}

/** A figure's pose from its clips, before anything is put over it, and the nodes of the motion for the bones without a role. */
export interface GaitPose {
  readonly pose: HumanoidPose;
  readonly nodes: NodeTransform[];
}

/**
 * The pose of a figure by its clips (rcssmonitor's Figures3D::localPose()
 * up to the turns of the hips): standing, walking and running.
 * @param time the game's time (s), with the fraction to the next frame
 */
export function gaitPose(m: FigureMotionModel, figure: FigureInstance, time: number): GaitPose {
  const motion = figure.motion;
  const speed = Math.hypot(motion.vx, motion.vy);
  const mix = mixAt(m.gaits, speed);

  // standing: the idle clip at the game's time, each player at its own point of it
  let pose = new HumanoidPose();
  let nodes = restCopy(m.model.rest);
  if (mix.moving < 1) {
    pose = sample(m, m.idle, time + figure.index * IDLE_OFFSET, nodes);
  }

  // walking and running: the gait clips at the phase of the gait walked
  // for the figure's height (a taller one takes longer strides), the left
  // foot coming down at its start
  if (mix.moving > 0) {
    const cycles = (motion.gait * PERSON_HEIGHT) / Math.max(0.1, figure.height);
    const phase = cycles - Math.floor(cycles);
    const a = m.gaits[mix.from] as GaitClip;
    const b = m.gaits[mix.to] as GaitClip;
    // the bones without a role (the fingers) of the clip that counts most
    const aNodes = restCopy(m.model.rest);
    let moving = sample(m, a.clip, timeAt(a, phase), aNodes);
    if (mix.moving >= 0.5) nodes = aNodes;
    if (mix.to !== mix.from && mix.t > 0) {
      const bNodes = restCopy(m.model.rest);
      moving = HumanoidPose.mix(moving, sample(m, b.clip, timeAt(b, phase), bNodes), mix.t);
      if (mix.t > 1 - mix.t && mix.moving >= 0.5) nodes = bNodes;
    }
    pose = mix.moving < 1 ? HumanoidPose.mix(pose, moving, mix.moving) : moving;

    // the hips toward the way the figure goes, the chest keeping the body
    // direction. A field angle is the model's turned the other way about
    // the vertical.
    const twist = twistOf(m, figure);
    if (twist !== 0) {
      m.rig.turnInModel(pose, HumanBone.Hips, aboutY(-twist));
      m.rig.turnInModel(pose, HumanBone.Spine, aboutY(0.5 * twist));
      m.rig.turnInModel(pose, HumanBone.Chest, aboutY(0.5 * twist));
    }
  }
  return { pose, nodes };
}

/**
 * The nodes' transforms of a figure (by node index): its clips' pose, with
 * `over` put on it (the actions), through the humanoid layer.
 */
export function localPose(
  m: FigureMotionModel,
  figure: FigureInstance,
  time: number,
  over?: (pose: HumanoidPose) => void,
): NodeTransform[] {
  const { pose, nodes } = gaitPose(m, figure, time);
  over?.(pose);
  m.rig.apply(pose, nodes);
  return nodes;
}

const leanAxis = new Vector3();
const yAxis = new Vector3(0, 1, 0);
const turn = new Matrix4();

/**
 * Where a figure is in the world (three.js's: the field's x, up, the
 * field's y): standing on the ground at the player, facing its body
 * direction, as high as figure.height, leaning toward its acceleration
 * about its feet (rcssmonitor's Figures3D::modelMatrix()).
 * @param drop how far down it goes (m), as in a sliding tackle
 */
export function modelMatrix(
  m: FigureMotionModel,
  figure: FigureInstance,
  drop = 0,
  out = new Matrix4(),
): Matrix4 {
  // A glTF person faces +z. The field's angle d (from +x toward +y, which
  // is the world's +z) is +x turned about y by -d, and +z turned by 90 - d.
  out.makeTranslation(figure.x, -drop, figure.y);
  out.multiply(turn.makeRotationAxis(yAxis, (90 - figure.body) * DEG2RAD));

  // leaning toward the acceleration, about the feet: in the model, its
  // forward is +z and its left +x; leaning turns +y toward them
  const { ax, ay } = figure.motion;
  const accel = Math.hypot(ax, ay);
  if (accel > 1e-3) {
    const rad = figure.body * DEG2RAD;
    const forward = ax * Math.cos(rad) + ay * Math.sin(rad);
    const left = ax * Math.sin(rad) - ay * Math.cos(rad);
    leanAxis.set(forward / accel, 0, -left / accel).normalize();
    out.multiply(
      turn.makeRotationAxis(leanAxis, TILT_MAX * Math.tanh(accel / TILT_ACCELERATION) * DEG2RAD),
    );
  }
  const s = figure.height / Math.max(0.01, heightOf(m.model, m.rig));
  out.multiply(turn.makeScale(s, s, s));
  out.multiply(turn.makeTranslation(0, -m.model.minY, 0)); // the feet on the ground
  return out;
}

/** About the model's left (+x), degree. */
const LEFT = new Vector3(1, 0, 0);
const qTurn = new Quaternion();

/**
 * The web version's actions (pose.ts: the head by the neck, the kick, the
 * tackle, the fall after a foul, the catch, the pointing arm) put over a
 * pose as they were over the clips, by turns of the roles' bones in the
 * model (docs/plan/2026-12-05-00_figure-motion.md 4.1: Phase 1 keeps them;
 * Phase 2 puts rcssmonitor's in their place). An angle about the model's
 * vertical turns as the field's the other way; a pitch about its left.
 */
export function actOver(
  rig: HumanoidRig,
  pose: HumanoidPose,
  action: Pose,
  pointing: boolean,
): void {
  const about = (bone: HumanBone, axis: 'up' | 'left', deg: number) => {
    if (Math.abs(deg) < 1e-3) return;
    qTurn.setFromAxisAngle(axis === 'up' ? UP : LEFT, deg * DEG2RAD);
    rig.turnInModel(pose, bone, qTurn);
  };
  const leg = (upper: HumanBone, lower: HumanBone, l: LimbPose) => {
    // swung by the pitch, then turned by the yaw (turning a hanging leg
    // first would not show), and the knee's bend
    about(lower, 'left', l.bend);
    about(upper, 'left', -l.pitch);
    about(upper, 'up', -l.yaw);
  };
  const arm = (upper: HumanBone, a: LimbPose) => {
    about(upper, 'left', -a.pitch);
    about(upper, 'up', -a.yaw);
  };
  about(HumanBone.Head, 'up', -action.head);
  const acting =
    action.action === 'kick' || action.action === 'tackle' || action.action === 'fouled';
  if (acting) {
    about(HumanBone.Chest, 'left', action.lean * 0.5);
    leg(HumanBone.LeftUpperLeg, HumanBone.LeftLowerLeg, action.legL);
    leg(HumanBone.RightUpperLeg, HumanBone.RightLowerLeg, action.legR);
  }
  if (action.action === 'catch' || action.action === 'fouled') {
    arm(HumanBone.LeftUpperArm, action.armL);
    arm(HumanBone.RightUpperArm, action.armR);
  } else if (pointing && action.action === null) {
    arm(HumanBone.RightUpperArm, action.armR);
  }
}
