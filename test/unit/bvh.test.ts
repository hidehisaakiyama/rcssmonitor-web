// BVH files (docs/plan/2026-12-05-00_figure-motion.md 4.3): the scenes of
// rcssmonitor's test/test_bvh_model.cpp (isBvh, small, shortMotion, broken,
// loaded, bundled), and the bundled clips settled from the room they were
// taken in (settleCapture(), as test_bvh_model's settled on them).
import { readFileSync } from 'node:fs';
import { type Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { isBvh, readBvh } from '../../src/view/render3d/figures/bvh';
import {
  HumanBone,
  HumanoidRig,
  settleCapture,
  xsensBoneNames,
} from '../../src/view/render3d/figures/humanoid';
import {
  type Channel,
  globals,
  modelHeight,
  type NodeTransform,
  restCopy,
  sampleClip,
  type SkeletonModel,
} from '../../src/view/render3d/figures/skeleton';
import { must } from './figure-assets';

/*
  a small skeleton: the hips (moved, from an OFFSET not at the origin, and
  turned, Z X Y), the spine (Z X Y), the neck (X Z Y) with an End Site, and
  another "Spine" (a name taken) moved along y only; 3 frames of 0.1 s
*/
const SMALL =
  'HIERARCHY\n' +
  'ROOT Hips\n' +
  '{\n' +
  '  OFFSET 4 90 -3\n' +
  '  CHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation\n' +
  '  JOINT Spine\n' +
  '  {\n' +
  '    OFFSET 0 10 0\n' +
  '    CHANNELS 3 Zrotation Xrotation Yrotation\n' +
  '    JOINT Neck\n' +
  '    {\n' +
  '      OFFSET 0 20 1\n' +
  '      CHANNELS 3 Xrotation Zrotation Yrotation\n' +
  '      End Site\n' +
  '      {\n' +
  '        OFFSET 0 5 0\n' +
  '      }\n' +
  '    }\n' +
  '  }\n' +
  '  JOINT Spine\n' +
  '  {\n' +
  '    OFFSET 1 0 3\n' +
  '    CHANNELS 1 Yposition\n' +
  '    End Site\n' +
  '    {\n' +
  '      OFFSET 0 0 2\n' +
  '    }\n' +
  '  }\n' +
  '}\n' +
  'MOTION\n' +
  'Frames: 3\n' +
  'Frame Time: 0.1\n' +
  // hips (x y z, z x y), spine (z x y), neck (x z y), the other spine (y)
  '1 91 2 0 0 0   90 90 0   90 90 0   7\n' +
  '3 92 4 0 0 0   0 0 90    0 0 0     8\n' +
  '5 93 6 0 0 0   0 0 0     0 0 0     9\n';

const MODELS = 'src/view/render3d/figures/models';

/** A node's rotation in a channel at a key. */
function keyOf(r: Channel | undefined, k: number): Quaternion {
  const v = must(r, 'a rotation channel').values;
  return new Quaternion(v[k * 4], v[k * 4 + 1], v[k * 4 + 2], v[k * 4 + 3]);
}

function moveOf(t: Channel | undefined, k: number): Vector3 {
  const v = must(t, 'a translation channel').values;
  return new Vector3(v[k * 3], v[k * 3 + 1], v[k * 3 + 2]);
}

const near = (a: Vector3, b: Vector3, tolerance = 1e-4) => a.distanceTo(b) < tolerance;

/** Why a file cannot be read ("read" if it can). */
function why(text: string): string {
  try {
    readBvh(text);
    return 'read';
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** The bundled clips of 100STYLE, and the way each goes from the hips' heading (degree, to the left positive). */
const BUNDLED = [
  { file: 'WalkBack', way: 180 },
  { file: 'JogBack', way: 180 },
  { file: 'WalkRight', way: -90 },
  { file: 'JogLeft', way: 90 },
];

function bundled(file: string): SkeletonModel {
  return readBvh(readFileSync(`${MODELS}/${file}.bvh`, 'utf8'), `${file}.bvh`);
}

/** Where a node is, through its parents. */
const at = (g: readonly Matrix4[], node: number) =>
  new Vector3().setFromMatrixPosition(must(g[node]));

describe('BVH files', () => {
  it('tells a BVH file by its header (after a byte order mark or white space), or by its name', () => {
    expect(isBvh(SMALL)).toBe(true);
    expect(isBvh('\uFEFF\r\n  HIERARCHY\n')).toBe(true);
    expect(isBvh('anything', 'dir/Walk.BVH')).toBe(true);
    expect(isBvh('glTF', 'dir/Walk.glb')).toBe(false);
    expect(isBvh('HIERARCH')).toBe(false);
  });

  it('reads the nodes at their OFFSETs and a clip of a key a frame, the rotations in the order written', () => {
    const m = readBvh(SMALL, 'dir/small.bvh');
    // the nodes: End Sites too, and a name taken given another
    expect(m.names).toEqual(['Hips', 'Spine', 'Neck', 'Neck_End', 'Spine.2', 'Spine.2_End']);
    expect(m.parent).toEqual([-1, 0, 1, 2, 0, 4]);
    expect(m.order).toEqual([0, 1, 2, 3, 4, 5]);
    expect(near(must(m.rest[0]).t, new Vector3(4, 90, -3))).toBe(true);
    expect(near(must(m.rest[2]).t, new Vector3(0, 20, 1))).toBe(true);
    expect(near(must(m.rest[3]).t, new Vector3(0, 5, 0))).toBe(true);
    expect(near(must(m.rest[5]).t, new Vector3(0, 0, 2))).toBe(true);
    for (const r of m.rest) expect(r.r.equals(new Quaternion())).toBe(true);
    // a motion capture without a mesh
    expect(m.capture).toBe(true);
    expect(modelHeight(m)).toBe(0);

    expect(m.clips).toHaveLength(1);
    const c = must(m.clips[0]);
    expect(c.name).toBe('small');
    expect(Math.abs(c.duration - 0.2)).toBeLessThan(1e-6);
    expect(Array.from(must(c.nodes[0]?.r).times)).toEqual([0, 0.1, 0.2]);
    // the hips placed by their channels, not their OFFSET
    expect(near(moveOf(c.nodes[0]?.t, 0), new Vector3(1, 91, 2))).toBe(true);
    expect(near(moveOf(c.nodes[0]?.t, 2), new Vector3(5, 93, 6))).toBe(true);
    // the other spine: y by its channel, x and z of its OFFSET; not turned
    expect(near(moveOf(c.nodes[4]?.t, 1), new Vector3(1, 8, 3))).toBe(true);
    expect(c.nodes[4]?.r).toBeUndefined();
    expect(c.nodes[1]?.t).toBeUndefined();
    expect(c.nodes[3]).toBeUndefined();
    expect(c.nodes[5]).toBeUndefined();

    // Z X Y: R = Rz Rx Ry; X Z Y: R = Rx Rz Ry
    const up = new Vector3(0, 1, 0);
    expect(near(up.clone().applyQuaternion(keyOf(c.nodes[1]?.r, 0)), new Vector3(0, 0, 1))).toBe(
      true,
    );
    expect(near(up.clone().applyQuaternion(keyOf(c.nodes[2]?.r, 0)), new Vector3(-1, 0, 0))).toBe(
      true,
    );
    expect(
      near(new Vector3(1, 0, 0).applyQuaternion(keyOf(c.nodes[1]?.r, 1)), new Vector3(0, 0, -1)),
    ).toBe(true);
    expect(keyOf(c.nodes[1]?.r, 2).equals(new Quaternion())).toBe(true);

    // sampled: between the keys
    const local = restCopy(m.rest);
    sampleClip(c, 0.05, local);
    expect(near(must(local[0]).t, new Vector3(2, 91.5, 3))).toBe(true);

    // without a name: "motion"
    expect(readBvh(SMALL).clips[0]?.name).toBe('motion');
  });

  it('keeps the whole frames of a motion cut short; no frames: a skeleton without a clip', () => {
    const cut = SMALL.slice(0, SMALL.lastIndexOf('0 0 0     9')); // the third frame cut in the middle
    const m = readBvh(cut);
    expect(m.clips).toHaveLength(1);
    expect(must(m.clips[0]?.nodes[0]?.r).times).toHaveLength(2);
    expect(Math.abs((m.clips[0]?.duration ?? 0) - 0.1)).toBeLessThan(1e-6);

    const none = `${SMALL.slice(0, SMALL.indexOf('MOTION'))}MOTION\nFrames: 0\nFrame Time: 0.0333333\n`;
    const s = readBvh(none);
    expect(s.clips).toHaveLength(0);
    expect(s.rest).toHaveLength(6);
  });

  it('tells what is wrong', () => {
    const replaced = (from: string, to: string) => SMALL.replace(from, to);
    expect(why('MOTION')).toBe('not a BVH file (no HIERARCHY)');
    expect(why('HIERARCHY\nMOTION\n')).toBe('no ROOT in the hierarchy');
    expect(why(replaced('Xrotation Zrotation', 'Xrotation Wrotation'))).toBe(
      'an unknown channel at Neck',
    );
    expect(why(replaced('CHANNELS 3 Zrotation', 'CHANNELS 7 Zrotation'))).toBe(
      'a wrong number of channels at Spine',
    );
    expect(why(replaced('End Site\n      {', 'End Sight\n      {'))).toBe(
      'a broken End Site at Neck',
    );
    expect(why(replaced('OFFSET 0 20 1', 'OFFSET 0 20'))).toBe('a broken OFFSET at Neck');
    expect(why(replaced('JOINT Neck', 'JOINT'))).toBe('a joint without a name');
    expect(why(replaced('JOINT Neck\n    {', 'JOINT Neck\n    ('))).toBe(
      'no { after the joint Neck',
    );
    expect(why(SMALL.slice(0, SMALL.indexOf('  JOINT Spine\n  {\n    OFFSET 1')))).toBe(
      'the hierarchy is cut short',
    );
    expect(why(replaced('MOTION', 'MOTIONS'))).toBe('no MOTION after the hierarchy');
    expect(why(replaced('Frames: 3', 'Frames: x'))).toBe('no number of frames');
    expect(why(replaced('Frame Time: 0.1', 'Frame Time: x'))).toBe('no frame time');
    expect(why(replaced('Frame Time: 0.1', 'FrameTime: 0.1'))).toBe('no frame time');
    expect(why(replaced('Frame Time: 0.1', 'Frame Time: 0'))).toBe('a frame time not above 0');
    expect(
      why(replaced('  JOINT Spine\n  {\n    OFFSET 1', '  BONE Spine\n  {\n    OFFSET 1')),
    ).toBe('"BONE" in the joint Hips');
  });

  it('names the clip after the file, without its folder and extension', () => {
    expect(readBvh(SMALL, '/home/someone/Walking.bvh').clips[0]?.name).toBe('Walking');
    expect(readBvh(SMALL, 'C:\\clips\\Run.BVH').clips[0]?.name).toBe('Run');
    expect(readBvh(SMALL, 'Jog.Back.bvh').clips[0]?.name).toBe('Jog.Back');
  });

  it("reads the bundled clips of 100STYLE: XSens MVN's skeleton, a cycle each at 30 fps, going their way", () => {
    for (const c of BUNDLED) {
      const m = bundled(c.file);
      expect(m.clips).toHaveLength(1);
      const clip = must(m.clips[0]);
      expect(clip.name).toBe(c.file);
      const rig = new HumanoidRig(m, xsensBoneNames());
      expect(m.names[rig.node(HumanBone.UpperChest)]).toBe('Chest4');
      const hips = rig.node(HumanBone.Hips);
      const r = must(clip.nodes[hips]?.r);
      const keys = r.times.length;
      expect(clip.duration, c.file).toBeGreaterThan(0.4);
      expect(clip.duration, c.file).toBeLessThan(1.5);
      expect(Math.abs((keys - 1) / clip.duration - 30), c.file).toBeLessThan(1);
      // the end meets the start: every joint's turn, the hips' height
      clip.nodes.forEach((nc, n) => {
        if (!nc?.r) return;
        const last = nc.r.times.length - 1;
        expect(
          Math.abs(keyOf(nc.r, 0).dot(keyOf(nc.r, last))),
          `${c.file} ${m.names[n]}`,
        ).toBeGreaterThan(0.99999);
      });
      const t = clip.nodes[hips]?.t;
      const last = must(t).times.length - 1;
      const start = moveOf(t, 0);
      const end = moveOf(t, last);
      expect(Math.abs(start.y - end.y)).toBeLessThan(1e-3);
      // across the floor (cm), the way of the clip from the hips' heading at the start
      const across = new Vector3(end.x - start.x, 0, end.z - start.z);
      expect(across.length(), c.file).toBeGreaterThan(30);
      const local = restCopy(m.rest);
      sampleClip(clip, 0, local);
      const g = globals(m, local, []);
      const left = at(g, rig.node(HumanBone.LeftUpperLeg)).sub(
        at(g, rig.node(HumanBone.RightUpperLeg)),
      );
      const facing = Math.atan2(-left.z, left.x); // a person faces +z with its left at +x
      const going = Math.atan2(across.x, across.z);
      const off = ((((((going - facing) * 180) / Math.PI - c.way) % 360) + 540) % 360) - 180;
      expect(Math.abs(off), `${c.file}: ${off}`).toBeLessThan(15);
    }
  });

  it('settles the bundled clips from the room they were taken in: standing on y = 0, from above the origin, facing +z', () => {
    for (const c of BUNDLED) {
      const taken = bundled(c.file);
      const m = settleCapture(taken, new HumanoidRig(taken, xsensBoneNames()));
      const rig = new HumanoidRig(m, xsensBoneNames());
      const hips = rig.node(HumanBone.Hips);
      // the body: the hips and the bones below them
      const body: boolean[] = [];
      for (const i of m.order) {
        const p = m.parent[i] ?? -1;
        body[i] = i === hips || (p >= 0 && body[p] === true);
      }
      const lowestOf = (g: readonly Matrix4[]) =>
        Math.min(...g.map((x, i) => (body[i] ? (x.elements[13] ?? 0) : Infinity)));
      const headingOf = (g: readonly Matrix4[]) => {
        const l = at(g, rig.node(HumanBone.LeftUpperLeg)).sub(
          at(g, rig.node(HumanBone.RightUpperLeg)),
        );
        return (Math.atan2(-l.z, l.x) * 180) / Math.PI;
      };
      // the rest: above the origin, standing on y = 0, the hips at their height (cm)
      let g = globals(m, m.rest, []);
      expect(Math.abs(at(g, hips).x)).toBeLessThan(1e-3);
      expect(Math.abs(at(g, hips).z)).toBeLessThan(1e-3);
      expect(Math.abs(lowestOf(g)), c.file).toBeLessThan(1e-3);
      expect(rig.hipHeight).toBeGreaterThan(80);
      expect(rig.hipHeight).toBeLessThan(110);
      // the clip, at its keys: starting above the origin, coming down to
      // y = 0, facing +z (its mean heading)
      const clip = must(m.clips[0]);
      let lowest = Infinity;
      let heading = 0;
      let samples = 0;
      for (let k = 0; k < must(clip.nodes[hips]?.t).times.length; ++k) {
        const local = restCopy(m.rest);
        sampleClip(
          clip,
          Math.min(must(clip.nodes[hips]?.t).times[k] ?? 0, clip.duration - 1e-4),
          local,
        );
        g = globals(m, local, g);
        if (k === 0) expect(Math.hypot(at(g, hips).x, at(g, hips).z), c.file).toBeLessThan(0.01);
        lowest = Math.min(lowest, lowestOf(g));
        heading += headingOf(g);
        ++samples;
      }
      expect(Math.abs(lowest), c.file).toBeLessThan(0.01);
      expect(Math.abs(heading / samples), c.file).toBeLessThan(2);

      // settled again: nothing moves
      const again = settleCapture(m, rig);
      expect(must(again.rest[hips]).t.distanceTo(must(m.rest[hips]).t)).toBeLessThan(1e-3);
      const was = must(clip.nodes[hips]);
      const now = must(again.clips[0]?.nodes[hips]);
      Array.from(must(was.t).values).forEach((v, k) => {
        expect(Math.abs((must(now.t).values[k] ?? 0) - v)).toBeLessThan(1e-3);
      });
      Array.from(must(was.r).values).forEach((v, k) => {
        expect(Math.abs((must(now.r).values[k] ?? 0) - v)).toBeLessThan(1e-4);
      });
      // the rest of the skeleton as it was
      m.rest.forEach((n: NodeTransform, i) => {
        if (i !== hips) expect(n.t.distanceTo(must(taken.rest[i]).t)).toBeLessThan(1e-9);
      });
    }
  });
});
