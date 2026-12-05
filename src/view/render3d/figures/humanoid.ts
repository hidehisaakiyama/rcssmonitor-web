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
import { Matrix4, Quaternion, Vector3 } from 'three';
import {
  globals,
  nodeIndex,
  type NodeTransform,
  nodeTransform,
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

/** The names of the bones of each role, by the role ('' : none). */
export type HumanBoneNames = readonly string[];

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
