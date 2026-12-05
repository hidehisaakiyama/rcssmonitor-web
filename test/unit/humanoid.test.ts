// The humanoid layer (docs/plan/2026-12-05-00_figure-motion.md 4.1, 4.3,
// 4.4): the scenes of rcssmonitor's test/test_humanoid.cpp (roles, rest,
// roundTrip, retarget, mix, turnInModel; Phase 3: retargetClips on a
// bundled BVH skeleton, mirrored, mirrorClip; inPlace, its clip's travel
// and pinning from Phase 4), on the bundled Mannequin.
import { readFileSync } from 'node:fs';
import { Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { readBvh } from '../../src/view/render3d/figures/bvh';
import {
  clipDrift,
  ClipPlace,
  clipTravel,
  HUMAN_BONE_COUNT,
  HumanBone,
  humanBoneName,
  humanBoneRequired,
  HumanoidPose,
  HumanoidRig,
  mirrorClip,
  quaterniusBoneNames,
  retargetClip,
  settleCapture,
  xsensBoneNames,
} from '../../src/view/render3d/figures/humanoid';
import {
  type Clip,
  clipIndex,
  globals,
  nodeIndex,
  type NodeTransform,
  restCopy,
  sampleClip,
  type SkeletonModel,
} from '../../src/view/render3d/figures/skeleton';
import { loadMannequin, must } from './figure-assets';

const DEG = Math.PI / 180;
const axisAngle = (x: number, y: number, z: number, deg: number) =>
  new Quaternion().setFromAxisAngle(new Vector3(x, y, z).normalize(), deg * DEG);

/** The same rotation (q or -q), within a tolerance. */
function same(a: Quaternion, b: Quaternion, tolerance = 1e-4): boolean {
  return Math.abs(Math.abs(a.clone().normalize().dot(b.clone().normalize())) - 1) < tolerance;
}

/** The nodes' rotations in the model, through their parents. */
function modelRotations(m: SkeletonModel, local: readonly NodeTransform[]): Quaternion[] {
  const r: Quaternion[] = [];
  for (const i of m.order) {
    const p = m.parent[i] ?? -1;
    r[i] = (p >= 0 ? (r[p] as Quaternion).clone() : new Quaternion()).multiply(
      (local[i] as NodeTransform).r,
    );
  }
  return r;
}

function modelPosition(m: SkeletonModel, local: readonly NodeTransform[], node: number): Vector3 {
  return new Vector3().setFromMatrixPosition(globals(m, local, [])[node] as Matrix4);
}

function sampled(m: SkeletonModel, clip: string, time: number): NodeTransform[] {
  const local = restCopy(m.rest);
  sampleClip(must(m.clips[clipIndex(m, clip)]), time, local);
  return local;
}

/** A model's nodes in a clip not of its own (made by a test) at a time. */
function sampledClip(m: SkeletonModel, clip: Clip, time: number): NodeTransform[] {
  const local = restCopy(m.rest);
  sampleClip(clip, time, local);
  return local;
}

/** How node n is turned in `pose` from `rest` (both modelRotations()). */
const turnOf = (pose: readonly Quaternion[], rest: readonly Quaternion[], n: number) =>
  must(pose[n]).clone().multiply(must(rest[n]).clone().conjugate());

describe('the humanoid layer', () => {
  let model: SkeletonModel;
  let rig: HumanoidRig;
  beforeAll(async () => {
    model = await loadMannequin();
    rig = new HumanoidRig(model, quaterniusBoneNames());
  });

  it('names the roles, and finds every one in the Mannequin', () => {
    expect(humanBoneName(HumanBone.Hips)).toBe('hips');
    expect(humanBoneName(HumanBone.LeftUpperArm)).toBe('leftUpperArm');
    expect(humanBoneName(HumanBone.RightToes)).toBe('rightToes');
    expect(humanBoneRequired(HumanBone.Head)).toBe(true);
    expect(humanBoneRequired(HumanBone.Neck)).toBe(false);
    for (let b = 0; b < HUMAN_BONE_COUNT; ++b) {
      expect(rig.node(b), humanBoneName(b)).toBeGreaterThanOrEqual(0);
    }
    expect(model.names[rig.node(HumanBone.LeftLowerLeg)]).toBe('calf_l');
    expect(rig.hipHeight).toBeGreaterThan(0.8);
    expect(rig.hipHeight).toBeLessThan(1.2);
    // a required role without its bone: not built, with the role named
    const names = [...quaterniusBoneNames()];
    names[HumanBone.Head] = 'no head';
    names[HumanBone.Neck] = ''; // optional: fine
    expect(() => new HumanoidRig(model, names)).toThrow(/head/);
    expect(() => new HumanoidRig(model, names)).not.toThrow(/neck/);
  });

  it('turns no role at rest, and the hips have not moved', () => {
    const pose = rig.poseOf(model.rest);
    for (let b = 0; b < HUMAN_BONE_COUNT; ++b) {
      expect(same(pose.get(b), new Quaternion()), humanBoneName(b)).toBe(true);
    }
    expect(pose.hips.length()).toBeLessThan(1e-5);
  });

  it('puts a pose read from the skeleton back on it, every role as turned and the hips where they were', () => {
    for (const clip of model.clips) {
      for (const t of [0, 0.37, 0.81]) {
        const motion = sampled(model, clip.name, t * clip.duration);
        const pose = rig.poseOf(motion);
        const local = restCopy(model.rest);
        rig.apply(pose, local);
        const a = modelRotations(model, motion);
        const b = modelRotations(model, local);
        for (let r = 0; r < HUMAN_BONE_COUNT; ++r) {
          const n = rig.node(r);
          expect(same(must(a[n]), must(b[n])), `${clip.name} ${humanBoneName(r)}`).toBe(true);
        }
        const hips = rig.node(HumanBone.Hips);
        expect(
          modelPosition(model, motion, hips).distanceTo(modelPosition(model, local, hips)),
        ).toBeLessThan(1e-4);
      }
    }
    // a walk turns the legs: not the rest
    const walk = rig.poseOf(sampled(model, 'Walk_Loop', 0.2));
    expect(same(walk.get(HumanBone.LeftUpperLeg), new Quaternion(), 1e-3)).toBe(false);
  });

  it('retargets a pose to a skeleton turned otherwise at rest and twice as large', () => {
    // the bones of some roles turned differently at rest: the bones below
    // them keep their places in the model (their rest turned back)
    const rest = restCopy(model.rest);
    for (const name of ['upperarm_l', 'spine_02', 'thigh_r']) {
      const n = nodeIndex(model, name);
      const extra = axisAngle(0.3, 1, -0.4, 40);
      must(rest[n]).r.multiply(extra);
      model.parent.forEach((p, c) => {
        if (p === n) {
          const back = extra.clone().conjugate();
          must(rest[c]).r.premultiply(back);
          must(rest[c]).t.applyQuaternion(back);
        }
      });
    }
    // twice as large
    for (const t of rest) t.t.multiplyScalar(2);
    const other: SkeletonModel = { ...model, rest, minY: model.minY * 2, maxY: model.maxY * 2 };
    const otherRig = new HumanoidRig(other, quaterniusBoneNames());
    expect(Math.abs(otherRig.hipHeight - 2 * rig.hipHeight)).toBeLessThan(1e-3);
    // the bones turned at rest are where they were in the model
    const hand = nodeIndex(other, 'hand_l');
    expect(
      modelPosition(other, other.rest, hand).distanceTo(
        modelPosition(model, model.rest, hand).multiplyScalar(2),
      ),
    ).toBeLessThan(1e-3);

    const motion = sampled(model, 'Jog_Fwd_Loop', 0.3);
    const pose = rig.poseOf(motion);
    const local = restCopy(other.rest);
    otherRig.apply(pose, local);
    // D = (rotation in the pose) (rotation at rest)^-1, the same on both
    const a = modelRotations(model, motion);
    const a0 = modelRotations(model, model.rest);
    const b = modelRotations(other, local);
    const b0 = modelRotations(other, other.rest);
    for (let r = 0; r < HUMAN_BONE_COUNT; ++r) {
      const n = rig.node(r);
      expect(same(turnOf(a, a0, n), turnOf(b, b0, n)), humanBoneName(r)).toBe(true);
    }
    // so the hand is where it was, twice as far, relative to the hips
    const hips = nodeIndex(other, 'pelvis');
    const da = modelPosition(model, motion, hand).sub(modelPosition(model, motion, hips));
    const db = modelPosition(other, local, hand).sub(modelPosition(other, local, hips));
    expect(db.distanceTo(da.multiplyScalar(2))).toBeLessThan(1e-3);
    // the hips moved from rest twice as far
    const ma = modelPosition(model, motion, hips).sub(modelPosition(model, model.rest, hips));
    const mb = modelPosition(other, local, hips).sub(modelPosition(other, other.rest, hips));
    expect(ma.length()).toBeGreaterThan(1e-3);
    expect(mb.distanceTo(ma.multiplyScalar(2))).toBeLessThan(1e-3);
  });

  it('mixes two poses: the ends, halfway the shorter way, the hips in a line', () => {
    const a = new HumanoidPose();
    const b = new HumanoidPose();
    a.get(HumanBone.Head).copy(axisAngle(0, 1, 0, 10));
    const q = axisAngle(0, 1, 0, 50);
    b.get(HumanBone.Head).set(-q.x, -q.y, -q.z, -q.w); // written negated
    a.hips.set(0, 0.1, 0);
    b.hips.set(0.2, -0.1, 0);
    expect(same(HumanoidPose.mix(a, b, 0).get(HumanBone.Head), a.get(HumanBone.Head))).toBe(true);
    expect(same(HumanoidPose.mix(a, b, 1).get(HumanBone.Head), b.get(HumanBone.Head))).toBe(true);
    const half = HumanoidPose.mix(a, b, 0.5);
    expect(same(half.get(HumanBone.Head), axisAngle(0, 1, 0, 30), 1e-3)).toBe(true);
    expect(same(half.get(HumanBone.Hips), new Quaternion())).toBe(true);
    expect(half.hips.distanceTo(new Vector3(0.1, 0, 0))).toBeLessThan(1e-6);
  });

  it('turns a role in the model with the roles below, not those above', () => {
    const before = rig.poseOf(sampled(model, 'Jog_Fwd_Loop', 0.4));
    const a = restCopy(model.rest);
    rig.apply(before, a);
    const ra = modelRotations(model, a);
    // the hips: all the roles turn
    const turn = axisAngle(0, 1, 0, 30);
    const pose = before.clone();
    rig.turnInModel(pose, HumanBone.Hips, turn);
    const b = restCopy(model.rest);
    rig.apply(pose, b);
    const rb = modelRotations(model, b);
    for (let r = 0; r < HUMAN_BONE_COUNT; ++r) {
      const n = rig.node(r);
      expect(same(turnOf(rb, ra, n), turn), humanBoneName(r)).toBe(true);
    }
    // then the chest back: the chest and above as before, the legs and the spine turned
    rig.turnInModel(pose, HumanBone.Chest, turn.clone().conjugate());
    const c = restCopy(model.rest);
    rig.apply(pose, c);
    const rc = modelRotations(model, c);
    for (const r of [
      HumanBone.Chest,
      HumanBone.Head,
      HumanBone.LeftHand,
      HumanBone.RightUpperArm,
    ]) {
      expect(same(must(rc[rig.node(r)]), must(ra[rig.node(r)])), humanBoneName(r)).toBe(true);
    }
    for (const r of [HumanBone.Hips, HumanBone.Spine, HumanBone.LeftFoot]) {
      const n = rig.node(r);
      expect(same(turnOf(rc, ra, n), turn), humanBoneName(r)).toBe(true);
    }
    // D read through the roles: the bone's turn from rest in the model
    const r0 = modelRotations(model, model.rest);
    for (const r of [HumanBone.Hips, HumanBone.Chest, HumanBone.LeftFoot]) {
      expect(same(rig.turnedInModel(pose, r), turnOf(rc, r0, rig.node(r))), humanBoneName(r)).toBe(
        true,
      );
    }
  });

  it('puts a clip on another skeleton (a bundled BVH one): keys at the rate, each the pose put on it', () => {
    // the skeleton of a bundled clip of 100STYLE (XSens MVN's, in cm), settled
    const taken = readBvh(readFileSync('src/view/render3d/figures/models/WalkBack.bvh', 'utf8'));
    const box = settleCapture(taken, new HumanoidRig(taken, xsensBoneNames()));
    const boxRig = new HumanoidRig(box, xsensBoneNames());
    const walk = must(model.clips[clipIndex(model, 'Walk_Loop')]);
    const put = retargetClip(model, rig, walk, box, boxRig, ClipPlace.AsItIs);
    expect(put.duration).toBe(walk.duration);
    const steps = Math.ceil(walk.duration * 30 - 1e-3);
    const hips = boxRig.node(HumanBone.Hips);
    expect(must(put.nodes[hips]?.t).times).toHaveLength(steps + 1);
    expect(must(put.nodes[hips]?.r).times[steps]).toBe(walk.duration);
    // no role, no name of the clip's: no keys
    expect(put.nodes[nodeIndex(box, 'Chest3')]).toBeUndefined();
    expect(put.nodes[nodeIndex(box, 'Head_End')]).toBeUndefined();
    const end = walk.duration - 1e-4;
    for (const k of [0, 7, Math.floor(steps / 2), steps]) {
      const t = k === steps ? end : (walk.duration * k) / steps;
      const want = restCopy(box.rest);
      boxRig.apply(rig.poseOf(sampled(model, 'Walk_Loop', t)), want);
      const got = restCopy(box.rest);
      sampleClip(put, t, got);
      for (let b = 0; b < HUMAN_BONE_COUNT; ++b) {
        const n = boxRig.node(b);
        expect(
          Math.abs(must(got[n]).r.dot(must(want[n]).r)),
          `${k} ${humanBoneName(b)}`,
        ).toBeGreaterThan(0.99999);
      }
      // (in cm: within 1e-4 hip heights)
      expect(must(got[hips]).t.distanceTo(must(want[hips]).t)).toBeLessThan(
        1e-4 * boxRig.hipHeight,
      );
    }
    // on itself: the roles as they were, the fingers too
    const self = retargetClip(model, rig, walk, model, rig, ClipPlace.AsItIs);
    const finger = nodeIndex(model, 'index_02_l');
    expect(finger).toBeGreaterThanOrEqual(0);
    expect(self.nodes[finger]?.r).toBeDefined();
    const want = sampled(model, 'Walk_Loop', 0.4);
    const got = restCopy(model.rest);
    sampleClip(self, 0.4, got);
    for (const n of [finger, rig.node(HumanBone.LeftLowerArm), rig.node(HumanBone.RightFoot)]) {
      expect(Math.abs(must(got[n]).r.dot(must(want[n]).r)), model.names[n]).toBeGreaterThan(0.9999);
    }
  });

  it('puts a clip going forward (a root motion) in place, and pins one going there and back, the rest of its motion kept', () => {
    const walk = must(model.clips[clipIndex(model, 'Walk_Loop')]);
    expect(clipDrift(model, rig, walk)).toBeLessThan(1e-3);
    const root = nodeIndex(model, 'root');
    expect(root).toBeGreaterThanOrEqual(0);
    // +z of the model in the root's parent's frame
    const p = model.parent[root] ?? -1;
    const g = globals(model, model.rest, []);
    const ahead = new Vector3(0, 0, 1.28);
    if (p >= 0) ahead.applyMatrix3(new Matrix3().setFromMatrix4(must(g[p]).clone().invert()));
    /** The walk with its root moved ahead by a part of the stride (its keys sampled). */
    const moved = (part: (k: number) => number): Clip => {
      const times: number[] = [];
      const values: number[] = [];
      for (let k = 0; k <= 40; ++k) {
        const t = (walk.duration * k) / 40;
        const local = restCopy(model.rest);
        sampleClip(walk, Math.min(t, walk.duration - 1e-4), local);
        const at = must(local[root]).t.clone().addScaledVector(ahead, part(k));
        times.push(t);
        values.push(at.x, at.y, at.z);
      }
      const nodes = [...walk.nodes];
      nodes[root] = { ...walk.nodes[root], t: { times, values, step: false } };
      return { ...walk, nodes };
    };
    // the stride added in a line
    const forward = moved((k) => k / 40);
    const drift = clipDrift(model, rig, forward) * rig.hipHeight;
    expect(Math.abs(drift - 1.28), `${drift}`).toBeLessThan(0.01);

    const put = retargetClip(model, rig, forward, model, rig, ClipPlace.InPlace);
    expect(clipDrift(model, rig, put)).toBeLessThan(1e-3);
    for (const t of [0, 0.4, 0.8, 1.2]) {
      const local = restCopy(model.rest);
      sampleClip(put, t, local);
      const got = rig.poseOf(local);
      const want = rig.poseOf(sampled(model, 'Walk_Loop', t));
      expect(got.hips.distanceTo(want.hips), `${t}`).toBeLessThan(1e-3);
    }
    const kept = retargetClip(model, rig, forward, model, rig, ClipPlace.AsItIs);
    expect(Math.abs(clipDrift(model, rig, kept) * rig.hipHeight - 1.28)).toBeLessThan(0.01);

    // a clip going there and back: no drift, but its travel
    const there = moved((k) => Math.sin((Math.PI * k) / 40));
    expect(clipDrift(model, rig, there)).toBeLessThan(1e-3);
    const travel = clipTravel(model, rig, there) * rig.hipHeight;
    expect(Math.abs(travel - 1.28), `${travel}`).toBeLessThan(0.02);
    expect(clipTravel(model, rig, forward)).toBeGreaterThanOrEqual(
      clipDrift(model, rig, forward) - 1e-4,
    );
    // pinned: the hips kept horizontally where they start, their height as it goes
    const pinned = retargetClip(model, rig, there, model, rig, ClipPlace.Pinned);
    expect(clipTravel(model, rig, pinned)).toBeLessThan(1e-3);
    const start = rig.poseOf(sampledClip(model, there, 0)).hips;
    for (const t of [0.2, 0.5, 0.9]) {
      const got = rig.poseOf(sampledClip(model, pinned, t)).hips;
      const want = rig.poseOf(sampled(model, 'Walk_Loop', t)).hips;
      expect(Math.abs(got.x - start.x), `${t}`).toBeLessThan(1e-3);
      expect(Math.abs(got.z - start.z), `${t}`).toBeLessThan(1e-3);
      expect(Math.abs(got.y - want.y), `${t}`).toBeLessThan(1e-3);
    }
    // as it is: the same travel
    const as = retargetClip(model, rig, there, model, rig, ClipPlace.AsItIs);
    expect(Math.abs(clipTravel(model, rig, as) * rig.hipHeight - travel)).toBeLessThan(0.01);
  });

  it("mirrors a pose left to right: each role the other side's mirrored, the hips the other way", () => {
    const pose = rig.poseOf(sampled(model, 'Jog_Fwd_Loop', 0.3));
    pose.hips.set(0.1, -0.05, 0.2);
    const m = pose.mirrored();
    const mirror = (q: Quaternion) => new Quaternion(q.x, -q.y, -q.z, q.w);
    expect(same(m.get(HumanBone.LeftUpperLeg), mirror(pose.get(HumanBone.RightUpperLeg)))).toBe(
      true,
    );
    expect(same(m.get(HumanBone.RightLowerArm), mirror(pose.get(HumanBone.LeftLowerArm)))).toBe(
      true,
    );
    expect(same(m.get(HumanBone.LeftShoulder), mirror(pose.get(HumanBone.RightShoulder)))).toBe(
      true,
    );
    expect(same(m.get(HumanBone.RightToes), mirror(pose.get(HumanBone.LeftToes)))).toBe(true);
    expect(same(m.get(HumanBone.Spine), mirror(pose.get(HumanBone.Spine)))).toBe(true);
    expect(same(m.get(HumanBone.Head), mirror(pose.get(HumanBone.Head)))).toBe(true);
    expect(m.hips.equals(new Vector3(-0.1, -0.05, 0.2))).toBe(true);
    const back = m.mirrored();
    for (let b = 0; b < HUMAN_BONE_COUNT; ++b) expect(same(back.get(b), pose.get(b))).toBe(true);
    expect(back.hips.equals(pose.hips)).toBe(true);
    // a turn to the left (about +y) mirrored: to the right; a bow (about +x): a bow
    const turn = new HumanoidPose();
    turn.get(HumanBone.Hips).copy(axisAngle(0, 1, 0, 30));
    turn.get(HumanBone.Chest).copy(axisAngle(1, 0, 0, 20));
    expect(same(turn.mirrored().get(HumanBone.Hips), axisAngle(0, 1, 0, -30))).toBe(true);
    expect(same(turn.mirrored().get(HumanBone.Chest), axisAngle(1, 0, 0, 20))).toBe(true);
  });

  it("mirrors a clip: each role's bone where the other side's is, mirrored across x = 0; the fingers as they are", () => {
    const walk = must(model.clips[clipIndex(model, 'Walk_Loop')]);
    const m = mirrorClip(model, rig, walk);
    expect(m.duration).toBe(walk.duration);
    expect(must(m.nodes[rig.node(HumanBone.Hips)]?.r).times).toHaveLength(
      Math.ceil(walk.duration * 30 - 1e-3) + 1,
    );
    const mirror = (v: Vector3) => new Vector3(-v.x, v.y, v.z);
    const finger = nodeIndex(model, 'index_02_l');
    for (const t of [0, 0.37, 0.8, 1.1]) {
      const a = sampled(model, 'Walk_Loop', t);
      const b = restCopy(model.rest);
      sampleClip(m, t, b);
      for (const [from, to] of [
        [HumanBone.LeftFoot, HumanBone.RightFoot],
        [HumanBone.RightFoot, HumanBone.LeftFoot],
        [HumanBone.LeftHand, HumanBone.RightHand],
        [HumanBone.LeftLowerLeg, HumanBone.RightLowerLeg],
        [HumanBone.Head, HumanBone.Head],
        [HumanBone.Hips, HumanBone.Hips],
      ] as const) {
        const was = modelPosition(model, a, rig.node(from));
        const now = modelPosition(model, b, rig.node(to));
        expect(now.distanceTo(mirror(was)), `${humanBoneName(to)} at ${t}`).toBeLessThan(0.005);
      }
      // the fingers as the clip has them
      expect(same(must(b[finger]).r, must(a[finger]).r, 1e-3)).toBe(true);
    }
  });
});
