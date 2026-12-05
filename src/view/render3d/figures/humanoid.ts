// The bones of a human figure by their roles, and poses that any skeleton
// can take (docs/plan/2026-12-05-00_figure-motion.md 4.1): rcssmonitor's
// src/view3d/humanoid (HumanoidRig, HumanoidPose), without what only the
// user's figure packs need (other skeletons' names, the A pose; S1).
//
// A role's rotation is "normalized": with G the bone's rotation in the
// model in a pose and R at rest, the bone turned D = G R^-1 in the model,
// and the role's rotation is D(the role above)^-1 D. So a pose read on one
// skeleton (poseOf()) can be put on another of the same rest (apply()), and
// a role can be turned in the model's directions (turnInModel()).
import { Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import {
  type Clip,
  type Channel,
  globals,
  nodeIndex,
  type NodeChannels,
  type NodeTransform,
  nodeTransform,
  restCopy,
  sampleClip,
  type SkeletonModel,
  transformMatrix,
} from './skeleton';

/** The roles, as VRM's humanoid bones. */
export enum HumanBone {
  Hips,
  Spine,
  Chest,
  UpperChest,
  Neck,
  Head,
  LeftShoulder,
  LeftUpperArm,
  LeftLowerArm,
  LeftHand,
  RightShoulder,
  RightUpperArm,
  RightLowerArm,
  RightHand,
  LeftUpperLeg,
  LeftLowerLeg,
  LeftFoot,
  LeftToes,
  RightUpperLeg,
  RightLowerLeg,
  RightFoot,
  RightToes,
}

export const HUMAN_BONE_COUNT = HumanBone.RightToes + 1;

interface RoleInfo {
  readonly name: string;
  /** The role above it (the hips: itself, none). */
  readonly parent: HumanBone;
  readonly required: boolean;
}

const B = HumanBone;
const ROLES: readonly RoleInfo[] = [
  { name: 'hips', parent: B.Hips, required: true },
  { name: 'spine', parent: B.Hips, required: true },
  { name: 'chest', parent: B.Spine, required: false },
  { name: 'upperChest', parent: B.Chest, required: false },
  { name: 'neck', parent: B.UpperChest, required: false },
  { name: 'head', parent: B.Neck, required: true },
  { name: 'leftShoulder', parent: B.UpperChest, required: false },
  { name: 'leftUpperArm', parent: B.LeftShoulder, required: true },
  { name: 'leftLowerArm', parent: B.LeftUpperArm, required: true },
  { name: 'leftHand', parent: B.LeftLowerArm, required: true },
  { name: 'rightShoulder', parent: B.UpperChest, required: false },
  { name: 'rightUpperArm', parent: B.RightShoulder, required: true },
  { name: 'rightLowerArm', parent: B.RightUpperArm, required: true },
  { name: 'rightHand', parent: B.RightLowerArm, required: true },
  { name: 'leftUpperLeg', parent: B.Hips, required: true },
  { name: 'leftLowerLeg', parent: B.LeftUpperLeg, required: true },
  { name: 'leftFoot', parent: B.LeftLowerLeg, required: true },
  { name: 'leftToes', parent: B.LeftFoot, required: false },
  { name: 'rightUpperLeg', parent: B.Hips, required: true },
  { name: 'rightLowerLeg', parent: B.RightUpperLeg, required: true },
  { name: 'rightFoot', parent: B.RightLowerLeg, required: true },
  { name: 'rightToes', parent: B.RightFoot, required: false },
];

/** The role's name as VRM writes it. */
export function humanBoneName(bone: HumanBone): string {
  return ROLES[bone]?.name ?? '';
}

export function humanBoneRequired(bone: HumanBone): boolean {
  return ROLES[bone]?.required ?? false;
}

/** Each role's other side (the middle ones their own). */
const OTHER_SIDE: readonly HumanBone[] = Array.from({ length: HUMAN_BONE_COUNT }, (_, b) => {
  const pairs: [HumanBone, HumanBone][] = [
    [B.LeftShoulder, B.RightShoulder],
    [B.LeftUpperArm, B.RightUpperArm],
    [B.LeftLowerArm, B.RightLowerArm],
    [B.LeftHand, B.RightHand],
    [B.LeftUpperLeg, B.RightUpperLeg],
    [B.LeftLowerLeg, B.RightLowerLeg],
    [B.LeftFoot, B.RightFoot],
    [B.LeftToes, B.RightToes],
  ];
  for (const [l, r] of pairs) {
    if (b === l) return r;
    if (b === r) return l;
  }
  return b as HumanBone;
});

/** The names of the bones of each role, by the role ('' : none). */
export type HumanBoneNames = readonly string[];

/**
 * The bones of XSens MVN's BVH files (100STYLE's): four bones of the
 * spine, the collars on the last (Chest3 has no role); the Collar a
 * shoulder, the Shoulder an upper arm, the Hip an upper leg.
 */
export function xsensBoneNames(): HumanBoneNames {
  return [
    'Hips',
    'Chest',
    'Chest2',
    'Chest4',
    'Neck',
    'Head',
    'LeftCollar',
    'LeftShoulder',
    'LeftElbow',
    'LeftWrist',
    'RightCollar',
    'RightShoulder',
    'RightElbow',
    'RightWrist',
    'LeftHip',
    'LeftKnee',
    'LeftAnkle',
    'LeftToe',
    'RightHip',
    'RightKnee',
    'RightAnkle',
    'RightToe',
  ];
}

/**
 * The bones of the Quaternius rig (the Universal Animation Library, the
 * Universal Base Characters), named as Unreal's mannequin.
 */
export function quaterniusBoneNames(): HumanBoneNames {
  const names: string[] = [];
  const set = (bone: HumanBone, name: string) => {
    names[bone] = name;
  };
  set(B.Hips, 'pelvis');
  set(B.Spine, 'spine_01');
  set(B.Chest, 'spine_02');
  set(B.UpperChest, 'spine_03');
  set(B.Neck, 'neck_01');
  set(B.Head, 'Head');
  set(B.LeftShoulder, 'clavicle_l');
  set(B.LeftUpperArm, 'upperarm_l');
  set(B.LeftLowerArm, 'lowerarm_l');
  set(B.LeftHand, 'hand_l');
  set(B.RightShoulder, 'clavicle_r');
  set(B.RightUpperArm, 'upperarm_r');
  set(B.RightLowerArm, 'lowerarm_r');
  set(B.RightHand, 'hand_r');
  set(B.LeftUpperLeg, 'thigh_l');
  set(B.LeftLowerLeg, 'calf_l');
  set(B.LeftFoot, 'foot_l');
  set(B.LeftToes, 'ball_l');
  set(B.RightUpperLeg, 'thigh_r');
  set(B.RightLowerLeg, 'calf_r');
  set(B.RightFoot, 'foot_r');
  set(B.RightToes, 'ball_r');
  return names;
}

/**
 * A pose that any skeleton can take: for each role, how its bone is turned
 * from rest, relative to the role above it (identity at rest), and how far
 * the hips moved from their rest place, in hip heights.
 */
export class HumanoidPose {
  readonly rotations: Quaternion[] = Array.from(
    { length: HUMAN_BONE_COUNT },
    () => new Quaternion(),
  );
  readonly hips = new Vector3();

  get(bone: HumanBone): Quaternion {
    return this.rotations[bone] as Quaternion;
  }

  copy(other: HumanoidPose): this {
    this.rotations.forEach((q, i) => q.copy(other.rotations[i] as Quaternion));
    this.hips.copy(other.hips);
    return this;
  }

  clone(): HumanoidPose {
    return new HumanoidPose().copy(this);
  }

  /**
   * The pose mirrored left to right (across the model's plane x = 0, a
   * person at rest being its own mirror): each role takes its other side's
   * rotation, mirrored (its axis (x, y, z) to (x, -y, -z)), and the hips
   * move the other way sideways.
   */
  mirrored(): HumanoidPose {
    const pose = new HumanoidPose();
    for (let b = 0; b < HUMAN_BONE_COUNT; ++b) {
      const q = this.get(OTHER_SIDE[b] ?? b);
      pose.get(b).set(q.x, -q.y, -q.z, q.w);
    }
    pose.hips.set(-this.hips.x, this.hips.y, this.hips.z);
    return pose;
  }

  /**
   * Between two poses: each role's rotation the shorter way (a normalized
   * linear mix), the hips' move in a line.
   */
  static mix(a: HumanoidPose, b: HumanoidPose, t: number): HumanoidPose {
    if (t <= 0) return a.clone();
    if (t >= 1) return b.clone();
    const pose = new HumanoidPose();
    for (let k = 0; k < HUMAN_BONE_COUNT; ++k) {
      const p = a.rotations[k] as Quaternion;
      const q = b.rotations[k] as Quaternion;
      const sign = p.dot(q) < 0 ? -1 : 1; // the shorter way
      (pose.rotations[k] as Quaternion)
        .set(
          p.x * (1 - t) + sign * q.x * t,
          p.y * (1 - t) + sign * q.y * t,
          p.z * (1 - t) + sign * q.z * t,
          p.w * (1 - t) + sign * q.w * t,
        )
        .normalize();
    }
    pose.hips
      .copy(a.hips)
      .multiplyScalar(1 - t)
      .addScaledVector(b.hips, t);
    return pose;
  }
}

const q1 = new Quaternion();
const q2 = new Quaternion();
const m1 = new Matrix4();
const v1 = new Vector3();

/**
 * A skeleton with its bones mapped to the roles: it reads a pose of the
 * skeleton as a HumanoidPose (poseOf()) and puts one on it (apply()). Both
 * skeletons are taken to be at rest in a T pose (the A pose of other
 * models comes with the figure packs, W9).
 */
export class HumanoidRig {
  private readonly nodes: number[] = [];
  private readonly parentRole: number[] = [];
  private readonly roleOfNode: number[];
  /** R: each role's bone in the model at rest. */
  private readonly restRotation: Quaternion[] = [];
  /** Where the hips are in the model at rest. */
  private readonly restHips = new Vector3();
  /** The height of the hips at rest above the lowest point of the mesh (m). */
  readonly hipHeight: number;

  /**
   * @throws if a required role has no bone
   */
  constructor(
    readonly model: SkeletonModel,
    names: HumanBoneNames,
  ) {
    this.roleOfNode = model.names.map(() => -1);
    const missing: string[] = [];
    for (let b = 0; b < HUMAN_BONE_COUNT; ++b) {
      const name = names[b] ?? '';
      const node = name === '' ? -1 : nodeIndex(model, name);
      this.nodes[b] = node;
      if (node >= 0) this.roleOfNode[node] = b;
      else if (humanBoneRequired(b)) missing.push(humanBoneName(b));
    }
    if (missing.length > 0) {
      throw new Error(`no bone for ${missing.join(', ')}`);
    }
    // The nearest role above each role (skipping the roles without a bone).
    for (let b = 0; b < HUMAN_BONE_COUNT; ++b) {
      let p: number = b === B.Hips ? -1 : (ROLES[b]?.parent ?? -1);
      while (p >= 0 && (this.nodes[p] ?? -1) < 0) {
        p = p === B.Hips ? -1 : (ROLES[p]?.parent ?? -1);
      }
      this.parentRole[b] = p;
    }
    // The bones at rest in the model.
    const global = globals(model, model.rest, []);
    const rotation = this.rotationsOf(model.rest);
    for (let b = 0; b < HUMAN_BONE_COUNT; ++b) {
      const node = this.nodes[b] ?? -1;
      this.restRotation[b] =
        node < 0 ? new Quaternion() : (rotation[node] as Quaternion).clone().normalize();
    }
    const hips = global[this.node(B.Hips)];
    if (hips) this.restHips.setFromMatrixPosition(hips);
    this.hipHeight = Math.max(0.01, this.restHips.y - model.minY);
  }

  /** The node of a role, or -1. */
  node(bone: HumanBone): number {
    return this.nodes[bone] ?? -1;
  }

  /** The role of a node, or -1 (a bone without a role: a finger, the root). */
  roleOf(node: number): number {
    return this.roleOfNode[node] ?? -1;
  }

  /** The nodes' rotations in the model, through their parents. */
  private rotationsOf(local: readonly NodeTransform[]): Quaternion[] {
    const model = this.model;
    const rotation: Quaternion[] = model.rest.map(() => new Quaternion());
    for (const i of model.order) {
      const r = (local[i] ?? model.rest[i])?.r;
      const p = model.parent[i] ?? -1;
      const out = rotation[i] as Quaternion;
      if (p >= 0) out.multiplyQuaternions(rotation[p] as Quaternion, r ?? q1.identity());
      else out.copy(r ?? q1.identity());
    }
    return rotation;
  }

  /** The pose of the skeleton as a HumanoidPose (`local`: the nodes' transforms, e.g. a clip sampled). */
  poseOf(local: readonly NodeTransform[], out = new HumanoidPose()): HumanoidPose {
    const rotation = this.rotationsOf(local);
    const turned: Quaternion[] = [];
    for (let b = 0; b < HUMAN_BONE_COUNT; ++b) {
      const node = this.nodes[b] ?? -1;
      turned[b] = new Quaternion();
      if (node < 0) {
        (out.rotations[b] as Quaternion).identity();
        continue;
      }
      // D: how the role's bone turned from rest, in the model
      const d = (turned[b] as Quaternion)
        .multiplyQuaternions(
          rotation[node] as Quaternion,
          q1.copy(this.restRotation[b] as Quaternion).conjugate(),
        )
        .normalize();
      const p = this.parentRole[b] ?? -1;
      const r = out.rotations[b] as Quaternion;
      if (p >= 0)
        r.multiplyQuaternions(q1.copy(turned[p] as Quaternion).conjugate(), d).normalize();
      else r.copy(d).normalize();
    }
    const global = globals(this.model, local, []);
    const hips = global[this.node(B.Hips)];
    if (hips) {
      out.hips.setFromMatrixPosition(hips).sub(this.restHips).divideScalar(this.hipHeight);
    }
    return out;
  }

  /**
   * Put a pose on the skeleton: the rotations of the bones of the roles,
   * and the translation of the hips. `local` (by node index) is filled
   * first by the caller: the rest, or for the bones without a role what it
   * likes (the fingers of a clip of the same skeleton).
   */
  apply(pose: HumanoidPose, local: NodeTransform[]): void {
    const model = this.model;
    while (local.length < model.rest.length) local.push(nodeTransform());
    const rotation: Quaternion[] = [];
    const global: Matrix4[] = [];
    const turned: Quaternion[] = [];
    for (const i of model.order) {
      const p = model.parent[i] ?? -1;
      const parentRotation = p >= 0 ? (rotation[p] as Quaternion) : q2.identity();
      const node = local[i] as NodeTransform;
      const b = this.roleOfNode[i] ?? -1;
      if (b >= 0) {
        const pb = this.parentRole[b] ?? -1;
        const t = (turned[b] = new Quaternion());
        if (pb >= 0) t.multiplyQuaternions(turned[pb] as Quaternion, pose.get(b));
        else t.copy(pose.get(b));
        // the bone's rotation in the model, and so relative to its parent
        const wanted = q1.multiplyQuaternions(t, this.restRotation[b] as Quaternion);
        node.r.copy(parentRotation).conjugate().multiply(wanted).normalize();
        if (b === B.Hips) {
          const at = v1.copy(this.restHips).addScaledVector(pose.hips, this.hipHeight);
          const parentGlobal = p >= 0 ? (global[p] as Matrix4) : m1.identity();
          node.t.copy(at).applyMatrix4(m1.copy(parentGlobal).invert());
        }
      }
      rotation[i] = (p >= 0 ? (rotation[p] as Quaternion).clone() : new Quaternion()).multiply(
        node.r,
      );
      const g = (global[i] = transformMatrix(node, new Matrix4()));
      if (p >= 0) g.premultiply(global[p] as Matrix4);
    }
  }

  /**
   * Turn a role's bone in the model, the bones below it following (as the
   * hips turned about the vertical carry the legs and the back): `turn` is
   * in the directions of the model, about the bone's own joint.
   */
  turnInModel(pose: HumanoidPose, bone: HumanBone, turn: Quaternion): void {
    if (this.node(bone) < 0) return;
    // D of the role above, through the roles above it
    const above = new Quaternion();
    for (let p = this.parentRole[bone] ?? -1; p >= 0; p = this.parentRole[p] ?? -1) {
      above.premultiply(pose.get(p));
    }
    // D' = turn D, the roles below keeping their rotations relative to it:
    // N' = above^-1 turn above N
    const n = pose.get(bone);
    const r = q1.copy(above).conjugate().multiply(turn).multiply(above).multiply(n).normalize();
    n.copy(r);
  }

  /** How a role's bone is turned from rest in the model (D, through the roles above); identity without a bone. */
  turnedInModel(pose: HumanoidPose, bone: HumanBone): Quaternion {
    const turned = new Quaternion();
    if (this.node(bone) < 0) return turned;
    for (let r: number = bone; r >= 0; r = this.parentRole[r] ?? -1) {
      turned.premultiply(pose.get(r));
    }
    return turned;
  }

  /** Turn a role's bone so that it is turned from rest in the model by `turned` (D), the bones below following. */
  setTurnedInModel(pose: HumanoidPose, bone: HumanBone, turned: Quaternion): void {
    if (this.node(bone) < 0) return;
    const p = this.parentRole[bone] ?? -1;
    const above = p >= 0 ? this.turnedInModel(pose, p) : new Quaternion();
    pose.get(bone).copy(above.conjugate().multiply(turned)).normalize();
  }
}

// ---- clips put on skeletons (rcssmonitor's humanoid.cpp; Phase 3)

/** A bone's name without the prefix of its skeleton: after the last ':' (Mixamo's), as it is otherwise. */
export function boneKey(name: string): string {
  const colon = name.lastIndexOf(':');
  return colon >= 0 ? name.slice(colon + 1) : name;
}

/** A clip's time near its end, not looped back to its start. */
function endOf(clip: Clip): number {
  return Math.max(0, clip.duration - Math.min(1e-4, clip.duration * 0.01));
}

/** The pose of a skeleton in a clip at a time, and the nodes sampled. */
function poseAt(
  model: SkeletonModel,
  rig: HumanoidRig,
  clip: Clip,
  time: number,
): { pose: HumanoidPose; local: NodeTransform[] } {
  const local = restCopy(model.rest);
  sampleClip(clip, time, local);
  return { pose: rig.poseOf(local), local };
}

/**
 * How far the hips go across a clip, horizontally, in hip heights: a clip
 * not in place (a "root motion": a walk going forward), or about 0.
 */
export function clipDrift(model: SkeletonModel, rig: HumanoidRig, clip: Clip): number {
  const start = poseAt(model, rig, clip, 0).pose.hips;
  const end = poseAt(model, rig, clip, endOf(clip)).pose.hips;
  return Math.hypot(end.x - start.x, end.z - start.z);
}

/**
 * How far the hips go from where they start at most across a clip,
 * horizontally, in hip heights (sampled at 30 a second): a clip going
 * somewhere (a slide), even if it comes back (rcssmonitor's clipTravel()).
 */
export function clipTravel(model: SkeletonModel, rig: HumanoidRig, clip: Clip): number {
  const steps = Math.max(1, Math.ceil(clip.duration * 30 - 1e-3));
  let start: Vector3 | null = null;
  let most = 0;
  for (let k = 0; k <= steps; ++k) {
    const hips = poseAt(model, rig, clip, k === steps ? endOf(clip) : (clip.duration * k) / steps)
      .pose.hips;
    start ??= hips.clone();
    most = Math.max(most, Math.hypot(hips.x - start.x, hips.z - start.z));
  }
  return most;
}

/** Where a clip put on a skeleton goes across the floor. */
export enum ClipPlace {
  /** As the clip goes. */
  AsItIs,
  /** The hips' horizontal drift across the clip taken off in a line (a root motion: then in place, and loops). */
  InPlace,
  /** The hips kept horizontally where they start (an action going somewhere: done where the player is). */
  Pinned,
}

/** retargetClip(), and the poses mirrored if told (mirrorClip()): rcssmonitor's putClip(). */
function putClip(
  source: SkeletonModel,
  sourceRig: HumanoidRig,
  clip: Clip,
  target: SkeletonModel,
  targetRig: HumanoidRig,
  place: ClipPlace,
  rate: number,
  mirror: boolean,
): Clip {
  const steps = Math.max(1, Math.ceil(clip.duration * rate - 1e-3));
  // the bones without a role of the same names in both
  const same = target.names.map((name, j) => {
    if (targetRig.roleOf(j) >= 0) return -1;
    const key = boneKey(name);
    if (key === '') return -1;
    return source.names.findIndex((n, i) => sourceRig.roleOf(i) < 0 && boneKey(n) === key);
  });
  // the poses at the samples (the last one at the clip's end)
  const poses: HumanoidPose[] = [];
  const locals: NodeTransform[][] = [];
  for (let k = 0; k <= steps; ++k) {
    const { pose, local } = poseAt(
      source,
      sourceRig,
      clip,
      k === steps ? endOf(clip) : (clip.duration * k) / steps,
    );
    poses.push(mirror ? pose.mirrored() : pose);
    locals.push(local);
  }
  // in place: the hips' horizontal drift taken off in a line (so the end
  // meets the start); pinned: the hips kept where they start
  const first = poses[0] as HumanoidPose;
  if (place === ClipPlace.InPlace) {
    const drift = (poses[steps] as HumanoidPose).hips.clone().sub(first.hips).setY(0);
    poses.forEach((p, k) => p.hips.addScaledVector(drift, -k / steps));
  } else if (place === ClipPlace.Pinned) {
    const { x, z } = first.hips;
    for (const p of poses) p.hips.set(x, p.hips.y, z);
  }
  // on the target: the roles' bones, the hips' place, the bones of the same names
  const channels = target.names.map(() => ({
    times: [] as number[],
    r: [] as number[],
    t: [] as number[],
  }));
  for (let k = 0; k <= steps; ++k) {
    const local = restCopy(target.rest);
    same.forEach((s, j) => {
      if (s < 0) return;
      const turn = (source.rest[s] as NodeTransform).r
        .clone()
        .conjugate()
        .multiply((locals[k]?.[s] as NodeTransform).r);
      (local[j] as NodeTransform).r
        .copy((target.rest[j] as NodeTransform).r)
        .multiply(turn)
        .normalize();
    });
    targetRig.apply(poses[k] as HumanoidPose, local);
    const time = (clip.duration * k) / steps;
    local.forEach((n, j) => {
      const role = targetRig.roleOf(j);
      if (role < 0 && (same[j] ?? -1) < 0) return;
      const c = channels[j];
      if (!c) return;
      c.times.push(time);
      c.r.push(n.r.x, n.r.y, n.r.z, n.r.w);
      if (role === B.Hips) c.t.push(n.t.x, n.t.y, n.t.z);
    });
  }
  const nodes: (NodeChannels | undefined)[] = channels.map((c) => {
    if (c.times.length === 0) return undefined;
    const r: Channel = { times: c.times, values: c.r, step: false };
    return c.t.length > 0 ? { r, t: { times: c.times, values: c.t, step: false } } : { r };
  });
  return { name: clip.name, duration: clip.duration, nodes };
}

/**
 * A clip of one skeleton put on another, through the humanoid roles:
 * sampled at a rate, each pose read on the one and put on the other; the
 * bones without a role of the same names by their turns from rest.
 * @param rate samples a second
 */
export function retargetClip(
  source: SkeletonModel,
  sourceRig: HumanoidRig,
  clip: Clip,
  target: SkeletonModel,
  targetRig: HumanoidRig,
  place: ClipPlace,
  rate = 30,
): Clip {
  return putClip(source, sourceRig, clip, target, targetRig, place, rate, false);
}

/**
 * A clip mirrored left to right (HumanoidPose.mirrored()): a walk to the
 * right made a walk to the left, sampled at a rate on its own skeleton;
 * the bones without a role as they are.
 */
export function mirrorClip(model: SkeletonModel, rig: HumanoidRig, clip: Clip, rate = 30): Clip {
  return putClip(model, rig, clip, model, rig, ClipPlace.AsItIs, rate, true);
}

/**
 * A motion capture (a BVH file) settled in the figures' space
 * (rcssmonitor's settleCapture()): its rest standing on y = 0 (the body's
 * lowest bone at 0, the hips above the origin), and each clip moved and
 * turned about the vertical so that it starts with the hips above the
 * origin, faces +z (its mean heading, from the hips' left side), and comes
 * down to y = 0 (the body's lowest bone across it). The body is the hips
 * and the bones below them. What is moved is the highest of the hips and
 * the bones above them that a clip moves, by its translation keys.
 * Call it with the model upright (+y up), and build the rig again after it.
 * @returns the model settled, or as it is without the hips and the upper legs
 */
export function settleCapture(model: SkeletonModel, rig: HumanoidRig): SkeletonModel {
  const hips = rig.node(B.Hips);
  const left = rig.node(B.LeftUpperLeg);
  const right = rig.node(B.RightUpperLeg);
  if (hips < 0 || left < 0 || right < 0) return model;
  // the bone that places the skeleton: the highest of the hips and the
  // bones above them that a clip moves
  let mover = hips;
  for (let n = hips; n >= 0; n = model.parent[n] ?? -1) {
    for (const c of model.clips) {
      const nc = c.nodes[n];
      if (nc && (nc.t || nc.r || nc.s)) mover = n;
    }
  }
  // the body: the hips and the bones below them
  const body: boolean[] = [];
  for (const i of model.order) {
    const p = model.parent[i] ?? -1;
    body[i] = i === hips || (p >= 0 && body[p] === true);
  }
  const lowestOf = (g: readonly Matrix4[]) => {
    let y = Infinity;
    g.forEach((m, i) => {
      if (body[i]) y = Math.min(y, m.elements[13] ?? 0);
    });
    return y;
  };
  const rest = restCopy(model.rest);
  const global = globals(model, model.rest, []);
  const up = model.parent[mover] ?? -1;
  const above = up >= 0 ? (global[up] as Matrix4).clone() : new Matrix4();
  const into = above.clone().invert();
  const intoVector = new Matrix3().setFromMatrix4(into);
  // the rest: the hips above the origin, the body's lowest bone at y = 0
  const restHips = new Vector3().setFromMatrixPosition(global[hips] as Matrix4);
  const shift = new Vector3(-restHips.x, -lowestOf(global), -restHips.z).applyMatrix3(intoVector);
  (rest[mover] as NodeTransform).t.add(shift);
  const settled: SkeletonModel = { ...model, rest };

  // each clip moving the mover: where the hips start, how low the body
  // comes, which way the hips face; the mover moved and turned so
  const aboveTurn = new Quaternion()
    .setFromRotationMatrix(new Matrix4().extractRotation(above))
    .normalize();
  const clips = model.clips.map((c): Clip => {
    const t = c.nodes[mover]?.t;
    if (!t) return c;
    let floor = Infinity;
    const start = new Vector3();
    const side = new Vector3(); // the left side, summed across the clip
    const g: Matrix4[] = [];
    for (let k = 0; k < t.times.length; ++k) {
      const local = restCopy(settled.rest);
      sampleClip(c, Math.min(t.times[k] ?? 0, Math.max(0, c.duration - 1e-4)), local);
      globals(settled, local, g);
      floor = Math.min(floor, lowestOf(g));
      if (k === 0) start.setFromMatrixPosition(g[hips] as Matrix4);
      const l = new Vector3()
        .setFromMatrixPosition(g[left] as Matrix4)
        .sub(new Vector3().setFromMatrixPosition(g[right] as Matrix4))
        .setY(0);
      if (l.lengthSq() > 1e-12) side.add(l.normalize());
    }
    // facing = left x up: (-z, 0, x) of the left; turned back to +z
    const facing = side.lengthSq() > 1e-12 ? Math.atan2(-side.z, side.x) : 0;
    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -facing);
    const from = new Vector3(start.x, floor, start.z);
    const tv: number[] = [];
    for (let k = 0; k < t.times.length; ++k) {
      const at = new Vector3(
        t.values[k * 3] ?? 0,
        t.values[k * 3 + 1] ?? 0,
        t.values[k * 3 + 2] ?? 0,
      ).applyMatrix4(above);
      const back = at.sub(from).applyQuaternion(turn).applyMatrix4(into);
      tv.push(back.x, back.y, back.z);
    }
    // the mover's rotation in the model turned too: above r -> turn above r
    const change = aboveTurn.clone().conjugate().multiply(turn).multiply(aboveTurn).normalize();
    const old = c.nodes[mover]?.r;
    let r: Channel | undefined = old;
    const identity = Math.abs(turn.w) >= 1 - 1e-12;
    if (!old && !identity) {
      // keys of the rest's rotation, turned (at the translation's times)
      const q = change
        .clone()
        .multiply((settled.rest[mover] as NodeTransform).r)
        .normalize();
      r = {
        times: t.times,
        values: Array.from(t.times, () => [q.x, q.y, q.z, q.w]).flat(),
        step: false,
      };
    } else if (old) {
      const rv: number[] = [];
      for (let k = 0; k < old.times.length; ++k) {
        const q = change
          .clone()
          .multiply(
            new Quaternion(
              old.values[k * 4],
              old.values[k * 4 + 1],
              old.values[k * 4 + 2],
              old.values[k * 4 + 3],
            ),
          )
          .normalize();
        rv.push(q.x, q.y, q.z, q.w);
      }
      r = { times: old.times, values: rv, step: old.step };
    }
    const nodes = [...c.nodes];
    nodes[mover] = {
      ...c.nodes[mover],
      t: { times: t.times, values: tv, step: t.step },
      ...(r ? { r } : {}),
    };
    return { ...c, nodes };
  });
  return { ...settled, clips };
}
