// The motion of the human figures (docs/plan/2026-12-05-00_figure-motion.md
// 4.1-4.3): rcssmonitor's Figures3D (src/view3d/figures_3d), what poses a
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
// (the idle clip) is mixed in below a walk. With clips of walking and
// jogging backward and sideways (BVH files, put on the model's skeleton
// when it loads), the clips of the two ways around the way the figure goes
// are mixed (GaitWays), the hips turned toward it near forward and
// backward. With the forward clips only (the classic way), going sideways
// the hips turn toward the way the figure goes, the chest keeping the body
// direction, and going backward the clips play backward. The figure leans
// toward its acceleration, about its feet: forward when speeding up, back
// when slowing down, in when turning. Standing, it turns on the spot: its
// legs lag behind the body direction and step as they turn.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { DEG2RAD } from '../../../core/geometry';
// A person's height (m): the strides of the clips are for it.
import { PERSON_HEIGHT } from '../scene-math';
import {
  CATCH_LEAD,
  CATCH_TAIL,
  type FigureActions,
  type FigureCatch,
  type FigureKick,
  FOULED_FALL,
  FOULED_START,
  FOULED_TAIL,
  KICK_LEAD,
  KICK_TAIL,
  KickKind,
  TACKLE_LEAD,
  TACKLE_TAIL,
} from './figure-actions';
import { readBvh } from './bvh';
import { type FigureMotion, GaitWays, Way, type WaysMix } from './gait-table';
import {
  ClipPlace,
  clipDrift,
  clipTravel,
  HUMAN_BONE_COUNT,
  HumanBone,
  type HumanBoneNames,
  HumanoidPose,
  HumanoidRig,
  mirrorClip,
  retargetClip,
  settleCapture,
  xsensBoneNames,
} from './humanoid';
import {
  type Clip,
  clipIndex,
  globals,
  modelHeight,
  nodeIndex,
  type NodeTransform,
  nodeTransform,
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
  /** Played backward (a forward clip, for going backward). */
  readonly reverse?: boolean;
}

/** m per cycle. */
export function strideOf(g: GaitClip): number {
  return g.speed * g.duration;
}

/**
 * The clip's time at a phase of the gait (0 to 1, the left foot coming
 * down at 0); played backward, the left foot comes down where it leaves the
 * ground played forward.
 */
export function timeAt(g: GaitClip, phase: number): number {
  return g.reverse ? g.contact + g.down - phase * g.duration : g.contact + phase * g.duration;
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
 * @param body the feet of another model (a body) taking the clip's pose
 *   through the humanoid layer, or else the clip's model's own
 */
export function analyzeGait(
  model: SkeletonModel,
  rig: HumanoidRig,
  clip: number,
  travel = new Vector3(0, 0, 1),
  body?: { readonly model: SkeletonModel; readonly rig: HumanoidRig },
): GaitClip | null {
  const c = model.clips[clip];
  const feetModel = body?.model ?? model;
  const feetRig = body?.rig ?? rig;
  const height = heightOf(feetModel, feetRig);
  if (!c || c.duration <= 0 || heightOf(model, rig) <= 0 || height <= 0) return null;
  const feet = [HumanBone.LeftFoot, HumanBone.RightFoot];
  const toes = [HumanBone.LeftToes, HumanBone.RightToes];

  // the ankles and the toes over the cycle (how far along the way gone)
  const ankleY: number[][] = [[], []];
  const toeY: number[][] = [[], []];
  const along: number[][] = [[], []];
  const local = restCopy(model.rest);
  const bodyLocal = restCopy(feetModel.rest);
  const global: Matrix4[] = [];
  const ankle = new Vector3();
  const toe = new Vector3();
  for (let k = 0; k < GAIT_SAMPLES; ++k) {
    model.rest.forEach((n, i) => copyTransform(local[i] as NodeTransform, n));
    sampleClip(c, (c.duration * k) / GAIT_SAMPLES, local);
    if (body) {
      feetModel.rest.forEach((n, i) => copyTransform(bodyLocal[i] as NodeTransform, n));
      feetRig.apply(rig.poseOf(local), bodyLocal);
      globals(feetModel, bodyLocal, global);
    } else {
      globals(model, local, global);
    }
    for (let s = 0; s < 2; ++s) {
      ankle.setFromMatrixPosition(global[feetRig.node(feet[s] as HumanBone)] as Matrix4);
      const t = feetRig.node(toes[s] as HumanBone);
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

/** How clips of walking and running (slowest first) are mixed at a speed (m/s): rcssmonitor's mixAt(), mixOf() and the standing mixed in below a walk. */
export function mixAt(gaits: readonly GaitClip[], speed: number): GaitMix {
  const first = gaits[0];
  if (!first) return { moving: 0, from: 0, to: 0, t: 0 };
  return { ...mixOf(gaits, speed), moving: clamp01(speed / (MOVING_FULL * first.speed)) };
}

/** Between which clips of walking and running (slowest first) a speed (m/s) is (rcssmonitor's mixOf()). */
function mixOf(gaits: readonly GaitClip[], speed: number): GaitMix {
  if (gaits.length === 0) return { moving: 0, from: 0, to: 0, t: 0 };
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
  return { moving: 0, from, to, t };
}

/**
 * A body drawn for the figures (rcssmonitor's Figures3D::Body): the
 * motion's own model, or another of its bones (a human body), which the
 * motion's clips go onto through the humanoid layer. The neck, the
 * actions' poses and the kicking foot's IK are made on it.
 */
export interface FigureBody {
  readonly model: SkeletonModel;
  /** Its roles. */
  readonly rig: HumanoidRig;
  /** Each leg and arm (left, right) from its rest to hanging down, in the model. */
  readonly legDown: readonly [Quaternion, Quaternion];
  readonly armDown: readonly [Quaternion, Quaternion];
  /** By its node index: the motion's node of the same name, or -1. */
  readonly motionNode: readonly number[];
  /** The motion's own model: its nodes taken as they are. */
  readonly motionSkeleton: boolean;
  /** A gait cycle of the body is this many times the motion's, for the same height (longer legs, longer strides). */
  readonly stride: number;
}

/** Each leg and each arm (left, right) of a skeleton from its rest (a T pose) to hanging down, in the model. */
function limbsDown(
  model: SkeletonModel,
  rig: HumanoidRig,
): Pick<FigureBody, 'legDown' | 'armDown'> {
  const global = globals(model, model.rest, []);
  const down = (upper: HumanBone, lower: HumanBone): Quaternion => {
    const u = global[rig.node(upper)];
    const l = global[rig.node(lower)];
    if (!u || !l) return new Quaternion();
    const rest = new Vector3().setFromMatrixPosition(l).sub(new Vector3().setFromMatrixPosition(u));
    return new Quaternion().setFromUnitVectors(rest.normalize(), new Vector3(0, -1, 0));
  };
  return {
    legDown: [
      down(HumanBone.LeftUpperLeg, HumanBone.LeftLowerLeg),
      down(HumanBone.RightUpperLeg, HumanBone.RightLowerLeg),
    ],
    armDown: [
      down(HumanBone.LeftUpperArm, HumanBone.LeftLowerArm),
      down(HumanBone.RightUpperArm, HumanBone.RightLowerArm),
    ],
  };
}

/**
 * The motion of the figures: a model with its clips of standing, walking
 * and running, and of the actions; it is a body too, drawn as it is (the
 * Mannequin).
 */
export interface FigureMotionModel extends FigureBody {
  /** The clip of standing. */
  readonly idle: number;
  /** Walking and running forward, slowest first (ways[Way.Forward]). */
  readonly gaits: readonly GaitClip[];
  /** Walking and running by the way (Way), slowest first. */
  readonly ways: readonly (readonly GaitClip[])[];
  /** The clips' strides at their speeds by the way, for the gait table. */
  readonly strides: GaitWays;
  /** The clips of the actions, if told (else the poses made here). */
  readonly actions: ActionClips;
}

/**
 * A clip of an action, as read from its motion: where in it the action's
 * moment is, and when the body is down on the ground (rcssmonitor's
 * ActionClip).
 */
export interface ActionClip {
  /** In the motion model's clips. */
  readonly clip: number;
  /** s */
  readonly duration: number;
  /** s from its start: a slide on the ground. */
  readonly moment: number;
  /** s from its start: when the body comes down to the ground (negative: it does not). */
  readonly down: number;
}

/** A time of an action's clip, kept in it (not looped back to its start). */
export function actionAt(a: ActionClip, time: number): number {
  return Math.min(Math.max(0, time), Math.max(0, a.duration - Math.min(1e-4, a.duration * 0.01)));
}

/**
 * The clips of the actions of a motion (rcssmonitor's ActionClips, as far
 * as the bundled ones go: the slide and getting up; the others' poses are
 * made here). Those not told are null.
 */
export interface ActionClips {
  /** The slide; its moment on the ground (the foot meeting the ball). */
  readonly tackle: ActionClip | null;
  /** Getting up from it (or else getUp). */
  readonly tackleUp: ActionClip | null;
  /** Getting up from the ground (after a foul). */
  readonly getUp: ActionClip | null;
}

export const NO_ACTION_CLIPS: ActionClips = { tackle: null, tackleUp: null, getUp: null };

/** A clip of another file: a BVH file's text, read and put on the motion's skeleton. */
export interface ClipFile {
  /** The file's name (the clip's: rcssmonitor's figure.json writes it so). */
  readonly name: string;
  readonly text: string;
}

/** A clip of another model file (a glTF one of the motion's skeleton's bones), read before (motionOf()'s files). */
export interface ModelClip {
  /** The file's name. */
  readonly file: string;
  /** The clip's name in it. */
  readonly clip: string;
}

/** The clips of a motion: of its model by their names, or of other files. */
export interface MotionClips {
  readonly idle: string;
  readonly walk: string;
  readonly jog: string;
  readonly sprint: string;
  /** Walking and jogging backward and sideways, if told (a side not told: the other side's mirrored). */
  readonly walkBack?: ClipFile;
  readonly jogBack?: ClipFile;
  readonly walkLeft?: ClipFile;
  readonly walkRight?: ClipFile;
  readonly jogLeft?: ClipFile;
  readonly jogRight?: ClipFile;
  /** The actions, if told: the sliding tackle, getting up from it, getting up from the ground. */
  readonly tackle?: ModelClip;
  readonly tackleUp?: ModelClip;
  readonly getUp?: ModelClip;
}

/** The clips of the Mannequin (the Universal Animation Library [Standard]). */
export const MANNEQUIN_CLIPS: MotionClips = {
  idle: 'Idle_Loop',
  walk: 'Walk_Loop',
  jog: 'Jog_Fwd_Loop',
  sprint: 'Sprint_Loop',
};

/** A clip taken as a root motion (not in place) if its hips go this far across it (hip heights). */
const ROOT_MOTION = 0.05;

/** The way each way goes in the model: forward +z, to the right -x, backward -z, to the left +x. */
const TRAVEL = [
  new Vector3(0, 0, 1),
  new Vector3(-1, 0, 0),
  new Vector3(0, 0, -1),
  new Vector3(1, 0, 0),
];

/** Seconds of a cycle of the game, for the clips of the actions. */
export const CYCLE_TIME = 0.1;
/** The hips at this part of their height or lower: the body down on the ground. */
export const DOWN_HIPS = 0.4;
/** An action's clip whose hips go farther than this (hip heights) is pinned: done where the player is. */
export const ACTION_TRAVEL = 0.3;
/** A clip of getting up plays at most this many times as fast, to end when the player can go. */
export const UP_SPEED_MAX = 2;
/** Cycles over which a pose goes over to a clip of getting up. */
export const UP_BLEND = 1;
/** Samples a second of a clip read for an action. */
const ACTION_SAMPLES = 60;

/** The times of an action's clip, at ACTION_SAMPLES a second (the last one kept in it). */
function actionTimes(clip: Clip): number[] {
  const steps = Math.max(2, Math.ceil(clip.duration * ACTION_SAMPLES - 1e-3));
  const a = { clip: -1, duration: clip.duration, moment: 0, down: -1 };
  const times: number[] = [];
  for (let k = 0; k <= steps; ++k) times.push(actionAt(a, (clip.duration * k) / steps));
  return times;
}

/** When the body comes down to the ground in a clip: the hips to DOWN_HIPS of their height (s; negative: never). */
export function downTime(model: SkeletonModel, rig: HumanoidRig, clip: number): number {
  const c = model.clips[clip];
  if (!c) return -1;
  for (const t of actionTimes(c)) {
    const local = restCopy(model.rest);
    sampleClip(c, t, local);
    // the hips' place from their rest, in hip heights
    if (rig.poseOf(local).hips.y <= DOWN_HIPS - 1) return t;
  }
  return -1;
}

/**
 * The motion of a model: its clips of standing, walking and running, of
 * walking and jogging backward and sideways if told, and of the actions if
 * told, of other files put on its skeleton (rcssmonitor's
 * Figures3D::motionOf()).
 * @param files the other model files of the clips (ModelClip), by their names
 * @throws if a clip or a file is missing, or a clip is not of walking or
 *   running its way, or of falling
 */
export function motionOf(
  model: SkeletonModel,
  rig: HumanoidRig,
  clips: MotionClips,
  files: ReadonlyMap<string, SkeletonModel> = new Map(),
): FigureMotionModel {
  const added: Clip[] = [];
  const own = model.clips.map((c) => c);
  const at = () => ({ ...model, clips: [...own, ...added] });
  const index = (name: string) => {
    const i = clipIndex(model, name);
    if (i < 0) throw new Error(`no clip ${name}`);
    // a root motion taken off (the clip in place)
    const c = own[i] as Clip;
    if (clipDrift(model, rig, c) > ROOT_MOTION)
      own[i] = retargetClip(model, rig, c, model, rig, ClipPlace.InPlace);
    return i;
  };
  // a clip of another file (a BVH file): its skeleton by its bones (XSens
  // MVN's), settled from the room it was taken in, and put on the
  // model's, in place
  const fileClip = (file: ClipFile) => {
    let source = readBvh(file.text, file.name);
    let sourceRig = new HumanoidRig(source, xsensBoneNames());
    if (source.capture) {
      source = settleCapture(source, sourceRig);
      sourceRig = new HumanoidRig(source, xsensBoneNames());
    }
    const first = source.clips[0];
    if (!first) throw new Error(`${file.name}: no clips`);
    added.push({
      ...retargetClip(source, sourceRig, first, model, rig, ClipPlace.InPlace),
      name: file.name,
    });
    return own.length + added.length - 1;
  };
  const ways: GaitClip[][] = [[], [], [], []];
  const addGait = (clip: number, way: Way, text: string) => {
    const g = analyzeGait(at(), rig, clip, TRAVEL[way]);
    if (!g)
      throw new Error(
        `${text} is not of walking or running${['', ' to the right', ' backward', ' to the left'][way]}`,
      );
    ways[way]?.push(g);
  };
  const idle = index(clips.idle);
  for (const name of [clips.walk, clips.jog, clips.sprint]) addGait(index(name), Way.Forward, name);
  // the clips of the other ways, if told: backward; sideways, a side not
  // told the other side's mirrored
  for (const file of [clips.walkBack, clips.jogBack]) {
    if (file) addGait(fileClip(file), Way.Backward, file.name);
  }
  const mirrored = (clip: number) => {
    const c = at().clips[clip] as Clip;
    added.push({ ...mirrorClip(at(), rig, c), name: `${c.name} (mirrored)` });
    return own.length + added.length - 1;
  };
  for (const [left, right] of [
    [clips.walkLeft, clips.walkRight],
    [clips.jogLeft, clips.jogRight],
  ] as const) {
    if (!left && !right) continue;
    let l = left ? fileClip(left) : -1;
    let r = right ? fileClip(right) : -1;
    if (l < 0) l = mirrored(r);
    if (r < 0) r = mirrored(l);
    addGait(l, Way.Left, left?.name ?? `${right?.name ?? ''} mirrored`);
    addGait(r, Way.Right, right?.name ?? `${left?.name ?? ''} mirrored`);
  }
  for (const w of ways) w.sort((a, b) => a.speed - b.speed);
  // backward, with clips of other ways: then the forward ones played
  // backward, faster than the backward ones
  const back = ways[Way.Backward] as GaitClip[];
  if (back.length > 0 || (ways[Way.Left]?.length ?? 0) > 0) {
    const fastest = back.length === 0 ? -1 : (back[back.length - 1] as GaitClip).speed;
    for (const g of ways[Way.Forward] ?? []) {
      if (g.speed > fastest) back.push({ ...g, reverse: true });
    }
  }

  // the clips of the actions, if told: of another model file of the
  // motion's skeleton's bones, put on the model as they go, but pinned if
  // they go somewhere (a slide: done where the player is)
  const roleNames = Array.from(
    { length: HUMAN_BONE_COUNT },
    (_, b) => model.names[rig.node(b)] ?? '',
  );
  const actionOf = (c: ModelClip) => {
    const source = files.get(c.file);
    if (!source) throw new Error(`no file ${c.file}`);
    const i = clipIndex(source, c.clip);
    const from = source.clips[i];
    if (!from) throw new Error(`no clip "${c.clip}" in ${c.file}`);
    const sourceRig = new HumanoidRig(source, roleNames);
    const place =
      clipTravel(source, sourceRig, from) > ACTION_TRAVEL ? ClipPlace.Pinned : ClipPlace.AsItIs;
    added.push({
      ...retargetClip(source, sourceRig, from, model, rig, place),
      name: `${c.file}:"${c.clip}"`,
    });
    return own.length + added.length - 1;
  };
  const actionClip = (clip: number): ActionClip => ({
    clip,
    duration: at().clips[clip]?.duration ?? 0,
    moment: 0,
    down: downTime(at(), rig, clip),
  });
  // going down to the ground: the moment on it
  const fallOf = (c: ModelClip | undefined): ActionClip | null => {
    if (!c) return null;
    const a = actionClip(actionOf(c));
    if (a.down < 0)
      throw new Error(`${c.file}:"${c.clip}" is not of falling (the hips do not come down)`);
    return { ...a, moment: a.down };
  };
  // getting up: as it goes
  const plainOf = (c: ModelClip | undefined): ActionClip | null =>
    c ? actionClip(actionOf(c)) : null;
  const actions: ActionClips = {
    tackle: fallOf(clips.tackle),
    tackleUp: plainOf(clips.tackleUp),
    getUp: plainOf(clips.getUp),
  };

  const motion = at();
  return {
    model: motion,
    rig,
    // drawn as it is: its own nodes
    ...limbsDown(motion, rig),
    motionNode: motion.names.map((_, i) => i),
    motionSkeleton: true,
    stride: 1,
    idle,
    gaits: ways[Way.Forward] ?? [],
    ways,
    strides: new GaitWays(ways.map((w) => w.map((g) => ({ speed: g.speed, stride: strideOf(g) })))),
    actions,
  };
}

/**
 * Another body for a motion's clips: a model of the same bones (a human
 * body), read as rcssmonitor's Figures3D::loadBody() reads it (without
 * the uniform: figure-uniform.ts). Its strides: the forward clips read on
 * it (longer legs, longer strides), their mean of the motion's.
 * @param names its bones' roles
 * @throws if a role's bone is missing
 */
export function loadBody(
  m: FigureMotionModel,
  model: SkeletonModel,
  names: HumanBoneNames,
): FigureBody {
  const rig = new HumanoidRig(model, names);
  let sum = 0;
  let count = 0;
  for (const g of m.gaits) {
    const onBody = analyzeGait(m.model, m.rig, g.clip, undefined, { model, rig });
    if (g.speed > 0 && onBody) {
      sum += onBody.speed / g.speed;
      ++count;
    }
  }
  return {
    model,
    rig,
    ...limbsDown(model, rig),
    motionNode: model.names.map((name) => nodeIndex(m.model, name)),
    motionSkeleton: false,
    stride: count > 0 ? sum / count : 1,
  };
}

/**
 * A body's nodes from the motion's (rcssmonitor's Figures3D::bodyNodes()):
 * each bone turned from the body's rest as the motion's of its name from
 * its rest; the bones of the roles are put by the humanoid layer after it.
 * The motion's own model: its nodes as they are.
 */
export function bodyNodes(
  m: FigureMotionModel,
  body: FigureBody,
  motion: NodeTransform[],
): NodeTransform[] {
  if (body.motionSkeleton || motion.length !== m.model.rest.length) {
    return body.motionSkeleton ? motion : restCopy(body.model.rest);
  }
  const local = restCopy(body.model.rest);
  local.forEach((n, i) => {
    const k = body.motionNode[i] ?? -1;
    const from = m.model.rest[k];
    const to = motion[k];
    if (k < 0 || !from || !to) return;
    n.r.multiply(from.r.clone().conjugate()).multiply(to.r).normalize();
  });
  return local;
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
  /** What it does besides walking (nothing unless told). */
  readonly actions?: FigureActions;
}

/** How the clips are mixed for a figure, by its velocity and its body direction. */
export interface Gait {
  /** Walking or running (1) over standing (0). */
  readonly moving: number;
  /** The ways a and b, b by t. */
  readonly ways: WaysMix;
  /** The clips of way a and of way b. */
  readonly a: GaitMix;
  readonly b: GaitMix;
}

/** The way a figure goes from its body direction (radian, to the right positive; 0 standing). */
function towardOf(figure: FigureInstance): number {
  const v = figure.motion;
  return Math.hypot(v.vx, v.vy) < 1e-3 ? 0 : Math.atan2(v.vy, v.vx) - figure.body * DEG2RAD;
}

/** The clips of walking and running of a way, slowest first. */
export function wayClips(m: FigureMotionModel, way: Way): readonly GaitClip[] {
  return m.ways[way] ?? [];
}

/** How the clips are mixed for a figure (rcssmonitor's Figures3D::gaitOf()). */
export function gaitOf(m: FigureMotionModel, figure: FigureInstance): Gait {
  const speed = Math.hypot(figure.motion.vx, figure.motion.vy);
  const ways = m.strides.mixAt(speed, towardOf(figure));
  const a = wayClips(m, ways.a);
  const b = wayClips(m, ways.b);
  const af = a[0];
  const bf = b[0];
  if (!af || !bf) return { moving: 0, ways, a: mixOf(a, speed), b: mixOf(b, speed) };
  // standing mixed in below the slowest of the ways mixed
  const slowest = af.speed + (bf.speed - af.speed) * ways.t;
  return {
    moving: clamp01(speed / (MOVING_FULL * slowest)),
    ways,
    a: mixOf(a, speed),
    b: mixOf(b, speed),
  };
}

/**
 * How far the hips turn toward the way the figure goes (degree, as the
 * field's angles). With sideways clips, up to TWIST_FULL from forward or
 * backward, the clips mixed for the rest; without them, most going
 * diagonally, none going straight forward, backward or sideways (where the
 * gait turns between forward and backward). Less when slower than a walk.
 */
export function twistOf(m: FigureMotionModel, figure: FigureInstance): number {
  const v = figure.motion;
  if (Math.hypot(v.vx, v.vy) < 1e-3) return 0;
  const toward = towardOf(figure);
  const moving = gaitOf(m, figure).moving;
  if (m.strides.sideways) {
    return (m.strides.twistAt(toward) / DEG2RAD) * moving;
  }
  return TWIST_MAX * Math.sin(2 * toward) * moving;
}

/** Turning on the spot, the hips turn back toward the legs by at most this (degree). */
export const TURN_TWIST_MAX = 45;
/** The legs turning this fast (degree/s) step all the way, slower less. */
export const TURN_RATE_FULL = 180;
/** Stepping by the walk's clip (without a clip of turning), this much of it. */
export const TURN_STEP = 0.5;

/** How much a figure standing steps as its legs turn (0 to 1): by how fast they turn, while it stands. */
export function turnStepOf(m: FigureMotionModel, figure: FigureInstance): number {
  const still = 1 - gaitOf(m, figure).moving;
  return still * clamp01(Math.abs(figure.motion.turnRate ?? 0) / TURN_RATE_FULL);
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
 * up to the neck and the actions): standing, walking and running the way
 * it goes, and turning on the spot. The nodes are the motion's.
 * @param time the game's time (s), with the fraction to the next frame
 * @param body the body drawn: its strides, and its roles that turn
 */
export function gaitPose(
  m: FigureMotionModel,
  figure: FigureInstance,
  time: number,
  body: FigureBody = m,
): GaitPose {
  const motion = figure.motion;
  const gait = gaitOf(m, figure);

  // standing: the idle clip at the game's time, each player at its own point of it
  let pose = new HumanoidPose();
  let nodes = restCopy(m.model.rest);
  if (gait.moving < 1) {
    pose = sample(m, m.idle, time + figure.index * IDLE_OFFSET, nodes);
  }

  // walking and running: the gait clips at the phase of the gait walked
  // for the figure's height (a taller one takes longer strides, and so does
  // a body of longer legs), the left foot coming down at its start
  if (gait.moving > 0) {
    const cycles = (motion.gait * PERSON_HEIGHT) / (Math.max(0.1, figure.height) * body.stride);
    const phase = cycles - Math.floor(cycles);
    // each way's clips mixed by the speed, then the two ways; the bones
    // without a role (the fingers) of the clip that counts most
    let most = -1;
    const wayPose = (way: Way, mix: GaitMix, weight: number) => {
      const clips = wayClips(m, way);
      const a = clips[mix.from] as GaitClip;
      const b = clips[mix.to] as GaitClip;
      const aNodes = restCopy(m.model.rest);
      let p = sample(m, a.clip, timeAt(a, phase), aNodes);
      if (weight * (1 - mix.t) > most) {
        most = weight * (1 - mix.t);
        if (gait.moving >= 0.5) nodes = aNodes;
      }
      if (mix.to !== mix.from && mix.t > 0) {
        const bNodes = restCopy(m.model.rest);
        p = HumanoidPose.mix(p, sample(m, b.clip, timeAt(b, phase), bNodes), mix.t);
        if (weight * mix.t > most) {
          most = weight * mix.t;
          if (gait.moving >= 0.5) nodes = bNodes;
        }
      }
      return p;
    };
    let moving = wayPose(gait.ways.a, gait.a, 1 - gait.ways.t);
    if (gait.ways.b !== gait.ways.a && gait.ways.t > 0) {
      moving = HumanoidPose.mix(moving, wayPose(gait.ways.b, gait.b, gait.ways.t), gait.ways.t);
    }
    pose = gait.moving < 1 ? HumanoidPose.mix(pose, moving, gait.moving) : moving;

    // the hips toward the way the figure goes, the chest keeping the body
    // direction. A field angle is the model's turned the other way about
    // the vertical.
    const twist = twistOf(m, figure);
    if (twist !== 0) {
      body.rig.turnInModel(pose, HumanBone.Hips, aboutY(-twist));
      body.rig.turnInModel(pose, HumanBone.Spine, aboutY(0.5 * twist));
      body.rig.turnInModel(pose, HumanBone.Chest, aboutY(0.5 * twist));
    }
  }

  // turning on the spot: the legs step as they turn (the steps of the gait
  // table), by the walk's steps, smaller (no clip of turning bundled); and
  // they lag behind the body direction, the hips turned back toward them,
  // the chest keeping it
  const still = 1 - gait.moving;
  const step = turnStepOf(m, figure);
  const walk = wayClips(m, Way.Forward)[0];
  if (step > 0 && walk) {
    const cycles = 0.5 * (motion.steps ?? 0); // (a cycle of the walk: two steps)
    const stepping = sample(
      m,
      walk.clip,
      timeAt(walk, cycles - Math.floor(cycles)),
      restCopy(m.model.rest),
    );
    pose = HumanoidPose.mix(pose, stepping, step * TURN_STEP);
  }
  const lag = Math.min(TURN_TWIST_MAX, Math.max(-TURN_TWIST_MAX, motion.lag ?? 0)) * still;
  if (lag !== 0) {
    body.rig.turnInModel(pose, HumanBone.Hips, aboutY(lag));
    body.rig.turnInModel(pose, HumanBone.Spine, aboutY(-0.5 * lag));
    body.rig.turnInModel(pose, HumanBone.Chest, aboutY(-0.5 * lag));
  }
  return { pose, nodes };
}

/**
 * The nodes' transforms of a figure's body (by its node index): its clips'
 * pose, the neck and the actions over it, and the kicking foot to the
 * ball, on the body drawn, through the humanoid layer (rcssmonitor's
 * Figures3D::localPose()).
 * @param body the body drawn (the motion's own model by default)
 */
export function localPose(
  m: FigureMotionModel,
  figure: FigureInstance,
  time: number,
  body: FigureBody = m,
): NodeTransform[] {
  const { pose, nodes } = gaitPose(m, figure, time, body);
  const local = bodyNodes(m, body, nodes);
  act(m, figure, pose, body);
  reach(body, figure, pose, local);
  body.rig.apply(pose, local);
  return local;
}

const leanAxis = new Vector3();
const yAxis = new Vector3(0, 1, 0);
const turn = new Matrix4();

/**
 * Where a figure is in the world (three.js's: the field's x, up, the
 * field's y): standing on the ground at the player, facing its body
 * direction, as high as figure.height, leaning toward its acceleration
 * about its feet, and to a ball to catch to the side (rcssmonitor's
 * Figures3D::modelMatrix()).
 */
export function modelMatrix(b: FigureBody, figure: FigureInstance, out = new Matrix4()): Matrix4 {
  // A glTF person faces +z. The field's angle d (from +x toward +y, which
  // is the world's +z) is +x turned about y by -d, and +z turned by 90 - d.
  out.makeTranslation(figure.x, 0, figure.y);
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
  // to a ball to catch to the side: +y turned toward the right, -x
  const roll = rollOf(figure);
  if (roll !== 0) {
    out.multiply(turn.makeRotationAxis(FORWARD, roll * DEG2RAD));
  }
  const s = figure.height / Math.max(0.01, heightOf(b.model, b.rig));
  out.multiply(turn.makeScale(s, s, s));
  out.multiply(turn.makeTranslation(0, -b.model.minY, 0)); // the feet on the ground
  return out;
}

// ---- the actions (rcssmonitor's 7-3: Figures3D::act(), catchPose(), reach())

/** How the neck's angle is spread over the chest, the neck and the head. */
export const NECK_CHEST = 0.2;
export const NECK_NECK = 0.4;
export const NECK_HEAD = 0.4;
/** How far a goalie leans at most to a ball to catch to the side (degree). */
export const CATCH_ROLL = 35;
/** A touch keeps some of the running: its pose counts this much at most. */
export const KICK_TAP_WEIGHT = 0.8;
/** The kicking foot goes to the ball from this many cycles before the kick's moment, to this many after it. */
export const REACH_BEFORE = 0.4;
export const REACH_AFTER = 0.3;
/** Pointing farther to the side than this (degree), the chest turns toward it by half the rest, up to POINT_TURN_MAX. */
export const POINT_TURN_FROM = 60;
export const POINT_TURN_MAX = 60;
/** The arm points down from the shoulder's height (m) to the point, but not lower than POINT_PITCH_MIN (degree from hanging down). */
export const POINT_SHOULDER = 1.4;
export const POINT_PITCH_MIN = 30;
/** A ball caught this high (m) or lower is caught crouching, from CATCH_HIGH with the hands up, between them mixed. */
export const CATCH_LOW = 0.3;
export const CATCH_HIGH = 1.5;
/** The body turns toward the ball to catch by at most this (degree). */
export const CATCH_TURN = 50;

/** About the model's left (+x) and its forward (+z). */
const LEFT = new Vector3(1, 0, 0);
const FORWARD = new Vector3(0, 0, 1);

/** A rotation about the model's left (+x), degree. */
export function aboutX(degree: number, out = new Quaternion()): Quaternion {
  return out.setFromAxisAngle(LEFT, degree * DEG2RAD);
}

const clampTo = (v: number, limit: number) => Math.min(limit, Math.max(-limit, v));

/** Through points [x, y] (x ascending), eased between them (smoothstep), flat beyond the ends. */
export function curve(points: readonly (readonly [number, number])[], x: number): number {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return 0;
  if (x <= first[0]) return first[1];
  for (let i = 1; i < points.length; ++i) {
    const a = points[i - 1] as readonly [number, number];
    const b = points[i] as readonly [number, number];
    if (x <= b[0]) {
      const t = (x - a[0]) / Math.max(1e-6, b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t);
    }
  }
  return last[1];
}

/** How much each action's pose counts at the time drawn (0 to 1). */
export interface Weights {
  readonly kick: number;
  readonly tackle: number;
  readonly fouled: number;
  readonly caught: number;
}

/** How much each action's pose counts: by its phase, rising before its moment and falling after it. */
export function weightsOf(actions: FigureActions | undefined): Weights {
  let kick = 0;
  let tackle = 0;
  let fouled = 0;
  let caught = 0;
  const k = actions?.kick;
  if (k) {
    const top = k.kind === KickKind.Tap ? KICK_TAP_WEIGHT : 1; // a touch keeps some of the running
    const lead = KICK_LEAD[k.kind];
    const tail = KICK_TAIL[k.kind];
    kick = curve(
      [
        [-lead, 0],
        [-0.7 * lead, top],
        [tail - 0.5, top],
        [tail, 0],
      ],
      k.phase,
    );
  }
  const t = actions?.tackle;
  if (t) {
    tackle = curve(
      [
        [-TACKLE_LEAD, 0],
        [0, 1],
        [t.last + TACKLE_TAIL - 1.2, 1],
        [t.last + TACKLE_TAIL, 0],
      ],
      t.phase,
    );
  }
  const f = actions?.fouled;
  if (f) {
    // down from after the tackler slid in, while the server holds it
    const down = FOULED_START + FOULED_FALL;
    fouled = curve(
      [
        [FOULED_START, 0],
        [down, 1],
        [Math.max(down, f.last + FOULED_TAIL - 1.3), 1],
        [Math.max(down + 0.1, f.last + FOULED_TAIL), 0],
      ],
      f.phase,
    );
  }
  const c = actions?.caught;
  if (c) {
    caught = curve(
      [
        [-CATCH_LEAD, 0],
        [-0.3, 1],
        [c.hold + CATCH_TAIL - 1, 1],
        [c.hold + CATCH_TAIL, 0],
      ],
      c.phase,
    );
  }
  return { kick, tackle, fouled, caught };
}

/** When a clip of getting up plays: from start (cycles of the action's phase), at speed times its own, from offset (s) into it. */
export interface UpSchedule {
  readonly start: number;
  readonly speed: number;
  readonly offset: number;
}

/**
 * When a clip of getting up plays, to end when the action does (the player
 * can go then): as late as it can at its own speed, after the body is
 * down; faster if there is not the time, up to UP_SPEED_MAX; its start left
 * out if that is not enough (rcssmonitor's Figures3D::upSchedule()).
 * @param duration the clip's (s)
 * @param ground when the body is down (cycles of the phase)
 * @param end when the action ends (cycles of the phase)
 */
export function upSchedule(duration: number, ground: number, end: number): UpSchedule {
  const room = end - ground; // cycles from the body down to the action's end
  if (room <= 0) {
    // no time: down to the end (the pose then goes over to walking)
    return { start: end, speed: 1, offset: duration };
  }
  const length = duration / CYCLE_TIME; // cycles at its own speed
  const speed = Math.min(UP_SPEED_MAX, Math.max(1, length / room));
  const played = length / speed;
  if (played <= room) return { start: end - played, speed, offset: 0 };
  // its start left out
  return { start: ground, speed, offset: duration - speed * CYCLE_TIME * room };
}

/**
 * A pose of an action down on the ground getting up again: the pose down
 * (of the action's clip, or made here), going over to a clip of getting up
 * (upSchedule()) when it plays (rcssmonitor's Figures3D::rise()).
 * @param down the pose down at the time
 * @param up the clip of getting up (none: down as it is)
 * @param phase the action's phase (cycles)
 * @param ground when the body is down (cycles of the phase)
 * @param end when the action ends (cycles of the phase)
 */
export function rise(
  m: FigureMotionModel,
  down: HumanoidPose,
  up: ActionClip | null,
  phase: number,
  ground: number,
  end: number,
): HumanoidPose {
  if (!up) return down;
  const s = upSchedule(up.duration, ground, end);
  if (phase <= s.start) return down;
  const rising = sample(
    m,
    up.clip,
    actionAt(up, s.offset + s.speed * CYCLE_TIME * (phase - s.start)),
    restCopy(m.model.rest),
  );
  const blend = Math.max(1e-3, Math.min(UP_BLEND, 0.5 * (end - s.start)));
  return HumanoidPose.mix(
    down,
    rising,
    curve(
      [
        [0, 0],
        [blend, 1],
      ],
      phase - s.start,
    ),
  );
}

/** How far a goalie leans to a ball to catch more than half a meter to the side, most from 2 m (degree; to the right positive). */
export function rollOf(figure: FigureInstance): number {
  const c = figure.actions?.caught;
  if (!c || figure.actions?.fouled) return 0;
  const reach = clamp01((Math.abs(c.side) - 0.5) / 1.5);
  return weightsOf(figure.actions).caught * reach * CATCH_ROLL * (c.side < 0 ? -1 : 1);
}

/**
 * A leg or an arm: swung forward from hanging down (pitch; up is 180),
 * then turned to the right about the vertical (yaw), turned outward about
 * itself first (turn, as a foot for a pass), and the knee or the elbow bent
 * (degree).
 */
export interface LimbPose {
  readonly pitch: number;
  readonly yaw: number;
  readonly bend: number;
  readonly turn?: number;
}

const q1 = new Quaternion();
const q2 = new Quaternion();

/** A limb's turn in the model: swung, turned and turned outward from hanging down (`down`: from its rest to hanging down). */
function swingOf(limb: LimbPose, right: boolean, down: Quaternion): Quaternion {
  const turn = limb.turn ?? 0;
  return aboutY(-limb.yaw)
    .multiply(aboutX(-limb.pitch, q1))
    .multiply(aboutY(right ? -turn : turn, q2))
    .multiply(down);
}

/**
 * Put a leg (right: 1) as told, in the directions of the model, not the
 * hips' (a clip may lean them): a leg on the ground stays under the body.
 * A field angle (to the right) is the model's turned the other way about
 * the vertical; swinging forward turns -y toward +z, about -x.
 */
export function setLeg(m: FigureBody, pose: HumanoidPose, right: 0 | 1, limb: LimbPose): void {
  const down = m.legDown[right];
  m.rig.setTurnedInModel(
    pose,
    right ? HumanBone.RightUpperLeg : HumanBone.LeftUpperLeg,
    swingOf(limb, right === 1, down),
  );
  // the knee bends back: about +x from hanging down
  pose
    .get(right ? HumanBone.RightLowerLeg : HumanBone.LeftLowerLeg)
    .copy(down.clone().conjugate().multiply(aboutX(limb.bend)).multiply(down))
    .normalize();
}

/** Put an arm (right: 1) as told, from the chest (or in the model's directions). */
export function setArm(
  m: FigureBody,
  pose: HumanoidPose,
  right: 0 | 1,
  limb: LimbPose,
  inModel = false,
): void {
  const down = m.armDown[right];
  const swing = swingOf(limb, right === 1, down);
  const chest = m.rig.node(HumanBone.UpperChest) >= 0 ? HumanBone.UpperChest : HumanBone.Chest;
  m.rig.setTurnedInModel(
    pose,
    right ? HumanBone.RightUpperArm : HumanBone.LeftUpperArm,
    inModel ? swing : m.rig.turnedInModel(pose, chest).multiply(swing),
  );
  // the elbow bends forward: about -x from hanging down
  pose
    .get(right ? HumanBone.RightLowerArm : HumanBone.LeftLowerArm)
    .copy(down.clone().conjugate().multiply(aboutX(-limb.bend)).multiply(down))
    .normalize();
}

/**
 * The head by the neck, the body's action (one at a time: the fall after
 * a foul, the tackle, the kick) and the arms' (the goalie's catch, or else
 * pointing) over the pose of the clips (rcssmonitor's Figures3D::act()):
 * the slide by its clip and getting up by the clips, if the motion has
 * them (the bundled ones; those of the kick, the fall, the catch and the
 * dive are a figure pack's, W9: their poses are made here). The poses
 * are made on the body drawn (b).
 */
export function act(
  m: FigureMotionModel,
  figure: FigureInstance,
  pose: HumanoidPose,
  b: FigureBody = m,
): void {
  const actions = figure.actions;
  if (!actions) return;
  const rig = b.rig;

  // the head by the neck, spread over the chest, the neck and the head
  if (actions.neck !== 0) {
    const n = actions.neck;
    const neck = rig.node(HumanBone.Neck) >= 0;
    rig.turnInModel(pose, HumanBone.Chest, aboutY(-NECK_CHEST * n));
    if (neck) rig.turnInModel(pose, HumanBone.Neck, aboutY(-NECK_NECK * n));
    rig.turnInModel(pose, HumanBone.Head, aboutY(-(neck ? NECK_HEAD : NECK_NECK + NECK_HEAD) * n));
  }

  const w = weightsOf(actions);
  // the hips down by part of their height, the upper body leaned forward (+)
  const body = (target: HumanoidPose, drop: number, lean: number) => {
    target.hips.y -= drop;
    rig.turnInModel(target, HumanBone.Spine, aboutX(0.5 * lean));
    rig.turnInModel(target, HumanBone.Chest, aboutX(0.5 * lean));
  };

  // the body: one action at a time, the fall after a foul first; by the
  // clips of the motion if told, or else the poses made here
  const clips = m.actions;
  if (w.fouled > 0 && actions.fouled) {
    // sitting on the ground, leaning back on the hands, from when the
    // tackler has slid in; getting up by the clip to end with the action
    // (the player goes then)
    const f = actions.fouled;
    const target = pose.clone();
    body(target, 0.8, -70);
    setLeg(b, target, 0, { pitch: 88, yaw: -8, bend: 15 });
    setLeg(b, target, 1, { pitch: 90, yaw: 8, bend: 20 });
    setArm(b, target, 0, { pitch: -50, yaw: -25, bend: 10 });
    setArm(b, target, 1, { pitch: -50, yaw: 25, bend: 10 });
    const ground = FOULED_START + FOULED_FALL;
    const risen = rise(m, target, clips.getUp, f.phase, ground, f.last + FOULED_TAIL);
    pose.copy(HumanoidPose.mix(pose, risen, w.fouled));
  } else if (w.tackle > 0 && actions.tackle) {
    // sliding with the right leg ahead (or by the clip, on the ground at
    // the moment); getting up by the clip to end with the action
    const t = actions.tackle;
    const tackle = clips.tackle;
    let target = pose.clone();
    let ground = 0;
    if (tackle) {
      target = sample(
        m,
        tackle.clip,
        actionAt(tackle, tackle.moment + CYCLE_TIME * t.phase),
        restCopy(m.model.rest),
      );
      ground = Math.max(0, (tackle.down - tackle.moment) / CYCLE_TIME);
    } else {
      body(target, 0.45, -35);
      setLeg(b, target, 1, { pitch: 80, yaw: 0, bend: 5 });
      setLeg(b, target, 0, { pitch: 25, yaw: 0, bend: 110 });
      setArm(b, target, 0, { pitch: -40, yaw: -20, bend: 20 });
      setArm(b, target, 1, { pitch: -40, yaw: 20, bend: 20 });
    }
    const up = clips.tackleUp ?? clips.getUp;
    target = rise(m, target, up, t.phase, ground, t.last + TACKLE_TAIL);
    pose.copy(HumanoidPose.mix(pose, target, w.tackle));
  } else if (w.kick > 0 && actions.kick) {
    // the leg on the ball's side swings back, through the ball at the
    // moment, and on; the other arm out for balance
    const kick = actions.kick;
    const k = kick.phase;
    const leg: 0 | 1 = kick.right ? 1 : 0;
    const out = leg ? -1 : 1; // the other arm's outward, to its side
    const target = pose.clone();
    let swing: LimbPose;
    let arm: LimbPose | null = null;
    switch (kick.kind) {
      case KickKind.Shot:
        swing = {
          pitch: curve(
            [
              [-1, 0],
              [-0.45, -50],
              [0, 25],
              [0.6, 85],
              [1.5, 0],
            ],
            k,
          ),
          bend: curve(
            [
              [-1, 0],
              [-0.45, 100],
              [0, 10],
              [0.6, 20],
              [1.5, 0],
            ],
            k,
          ),
          yaw: clampTo(kick.way, 30),
        };
        arm = { pitch: 50, yaw: 40 * out, bend: 20 };
        break;
      case KickKind.Pass:
        // with the inside of the foot: the leg turned outward
        swing = {
          pitch: curve(
            [
              [-0.9, 0],
              [-0.4, -30],
              [0, 20],
              [0.5, 50],
              [1.3, 0],
            ],
            k,
          ),
          bend: curve(
            [
              [-0.9, 0],
              [-0.4, 70],
              [0, 15],
              [0.5, 15],
              [1.3, 0],
            ],
            k,
          ),
          yaw: clampTo(kick.way, 45),
          turn: 30,
        };
        arm = { pitch: 35, yaw: 30 * out, bend: 20 };
        break;
      default:
        swing = {
          pitch: curve(
            [
              [-0.6, 0],
              [-0.3, -10],
              [0, 20],
              [0.3, 25],
              [0.8, 0],
            ],
            k,
          ),
          bend: curve(
            [
              [-0.6, 0],
              [-0.3, 40],
              [0, 15],
              [0.8, 0],
            ],
            k,
          ),
          yaw: clampTo(kick.way, 45),
        };
        break;
    }
    setLeg(b, target, leg, swing);
    setLeg(b, target, leg ? 0 : 1, { pitch: -5, yaw: 0, bend: 15 });
    if (arm) setArm(b, target, leg ? 0 : 1, arm);
    pose.copy(HumanoidPose.mix(pose, target, w.kick));
  }

  // the arms: toward the ball for the goalie's catch, bending down for a
  // low one, up for a high one; or the one on the side pointed to
  if (w.caught > 0 && w.fouled <= 0 && actions.caught) {
    const high = clamp01((actions.caught.height - CATCH_LOW) / (CATCH_HIGH - CATCH_LOW));
    const target = pose.clone();
    catchPose(b, actions.caught, high, target);
    pose.copy(HumanoidPose.mix(pose, target, w.caught));
  } else if (actions.point && w.kick <= 0 && w.tackle <= 0 && w.fouled <= 0) {
    // with the arm on the side it points to; far to the side or behind,
    // the chest turns toward it too (the head keeping its way, by the
    // neck); the arm lower for a point near the feet, the elbow a little bent
    const way = actions.point.way;
    const arm: 0 | 1 = way >= 0 ? 1 : 0;
    const turn =
      (way >= 0 ? 1 : -1) *
      Math.min(POINT_TURN_MAX, Math.max(0, Math.abs(way) - POINT_TURN_FROM) * 0.5);
    if (turn !== 0) {
      rig.turnInModel(pose, HumanBone.Chest, aboutY(-turn));
      rig.turnInModel(
        pose,
        rig.node(HumanBone.Neck) >= 0 ? HumanBone.Neck : HumanBone.Head,
        aboutY(turn),
      );
    }
    const pitch = Math.max(
      POINT_PITCH_MIN,
      Math.atan2(actions.point.distance, POINT_SHOULDER) / DEG2RAD,
    );
    setArm(b, pose, arm, { pitch, yaw: way, bend: 10 }, true);
  }
}

/**
 * The goalie's catch by the ball's height (high: 0 crouching for a low
 * ball, 1 the hands up for a high one; between mixed), the hands toward
 * the ball (rcssmonitor's Figures3D::catchPose()).
 */
export function catchPose(
  m: FigureBody,
  caught: FigureCatch,
  high: number,
  target: HumanoidPose,
): void {
  const rig = m.rig;
  const yaw = clampTo(caught.way, CATCH_TURN);
  const low = 1 - high;
  // low: crouching deep (the feet under the hips, which go down as much),
  // leaning far forward, the hands down near the ground; bending at the
  // hips too (the legs are set after it, in the model's directions)
  rig.turnInModel(target, HumanBone.Hips, aboutX(40 * low));
  // the hips down by part of their height, the upper body leaned forward
  const lean = 45 * low + 5 * high;
  target.hips.y -= 0.35 * low;
  rig.turnInModel(target, HumanBone.Spine, aboutX(0.5 * lean));
  rig.turnInModel(target, HumanBone.Chest, aboutX(0.5 * lean));
  if (low > 0) {
    setLeg(m, target, 0, { pitch: 60 * low, yaw: 0, bend: 110 * low });
    setLeg(m, target, 1, { pitch: 60 * low, yaw: 0, bend: 110 * low });
  }
  // the arms' swing is from the chest, leaned with it: 85 from the chest
  // leaned 85 is hanging straight down to the ground
  const arm: LimbPose = { pitch: 85 + (150 - 85) * high, yaw, bend: 10 };
  setArm(m, target, 0, arm);
  setArm(m, target, 1, arm);
}

/**
 * How much the kicking foot goes to the ball: all the way at the kick's
 * moment (even for a touch, whose pose keeps some running), from
 * REACH_BEFORE before it to REACH_AFTER after it; not while tackling or down.
 */
export function reachOf(actions: FigureActions | undefined): number {
  const kick = actions?.kick;
  if (!kick) return 0;
  const w = weightsOf(actions);
  if (w.fouled > 0 || w.tackle > 0) return 0; // not kicking then
  const top = kick.kind === KickKind.Tap ? KICK_TAP_WEIGHT : 1;
  return (
    clamp01(w.kick / top) *
    curve(
      [
        [-REACH_BEFORE, 0],
        [0, 1],
        [REACH_AFTER, 0],
      ],
      kick.phase,
    )
  );
}

/** Where the kicking foot meets the ball (world): its back at its center's height, from where the foot sends it. */
export function kickTarget(kick: FigureKick): Vector3 {
  const r = kick.ballRadius;
  return new Vector3(kick.ballX - kick.dirX * r, r, kick.ballY - kick.dirY * r);
}

/** The shortest turn from one direction to another (rcssmonitor's QQuaternion::rotationTo()). */
function rotationTo(from: Vector3, to: Vector3): Quaternion {
  return new Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
}

/**
 * Around a kick's moment, the kicking leg by two bones' IK: the toes
 * toward the back of the ball by reachOf(), the foot keeping its turn, the
 * knee bending forward (rcssmonitor's Figures3D::reach()).
 */
export function reach(
  m: FigureBody,
  figure: FigureInstance,
  pose: HumanoidPose,
  nodes: readonly NodeTransform[],
): void {
  const w = reachOf(figure.actions);
  const kick = figure.actions?.kick;
  if (w <= 0 || !kick) return;
  const rig = m.rig;
  const right = kick.right;
  const upperBone = right ? HumanBone.RightUpperLeg : HumanBone.LeftUpperLeg;
  const lowerBone = right ? HumanBone.RightLowerLeg : HumanBone.LeftLowerLeg;
  const footBone = right ? HumanBone.RightFoot : HumanBone.LeftFoot;
  const toesBone = right ? HumanBone.RightToes : HumanBone.LeftToes;

  // where the leg is in the model in the pose so far
  const local = nodes.map((n) => nodeTransform(n.t.clone(), n.r.clone(), n.s.clone()));
  rig.apply(pose, local);
  const global = globals(m.model, local, []);
  const at = (b: HumanBone) => new Vector3().setFromMatrixPosition(global[rig.node(b)] as Matrix4);
  const hip = at(upperBone);
  const knee = at(lowerBone);
  const ankle = at(footBone);
  const toes = rig.node(toesBone) >= 0 ? at(toesBone) : ankle.clone();

  // the toes toward the ball, by the weight; the foot keeps its turn
  const ball = kickTarget(kick).applyMatrix4(modelMatrix(m, figure).invert());
  const toesGoal = toes.clone().addScaledVector(ball.clone().sub(toes), w);
  const ankleGoal = toesGoal.clone().sub(toes.clone().sub(ankle));

  // the thigh and the shin (two bones) reaching the ankle's goal, the knee
  // bending forward (the model's +z), or as now if the leg points that way
  const a = knee.distanceTo(hip);
  const b = ankle.distanceTo(knee);
  const to = ankleGoal.clone().sub(hip);
  if (a < 1e-4 || b < 1e-4 || to.length() < 1e-4) return;
  const d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, to.length()));
  const dir = to.clone().normalize();
  let side = FORWARD.clone().addScaledVector(dir, -FORWARD.dot(dir));
  if (side.length() < 0.1) {
    const bent = knee.clone().sub(hip);
    side = bent.addScaledVector(dir, -bent.dot(dir));
  }
  if (side.length() < 1e-4) return;
  side.normalize();
  const cosHip = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)));
  const kneeGoal = hip
    .clone()
    .addScaledVector(dir, a * cosHip)
    .addScaledVector(side, a * Math.sqrt(1 - cosHip * cosHip));

  const thigh = rotationTo(knee.clone().sub(hip), kneeGoal.clone().sub(hip));
  rig.turnInModel(pose, upperBone, thigh);
  const ankleNow = hip.clone().add(ankle.clone().sub(hip).applyQuaternion(thigh));
  const shin = rotationTo(
    ankleNow.sub(kneeGoal),
    hip.clone().addScaledVector(dir, d).sub(kneeGoal),
  );
  rig.turnInModel(pose, lowerBone, shin);
  rig.turnInModel(pose, footBone, shin.clone().multiply(thigh).conjugate());
}
