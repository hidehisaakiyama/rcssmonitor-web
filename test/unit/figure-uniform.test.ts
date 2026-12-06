// The uniform painted on the human bodies (docs/plan/2026-12-05-00_figure-motion.md
// 4.5, S9): the scenes of rcssmonitor's test/test_figure_uniform.cpp
// (plane, parts, regions, scalpSynthetic, scalpBodies, colors, body), on
// the bundled bodies; and where it goes into three.js's material.
import { type Matrix4, ShaderLib, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  type BodyUniform,
  bodyMeshes,
  bodyUniform,
} from '../../src/view/render3d/figures/body-skin';
import {
  UNIFORM_ANCHORS,
  UNIFORM_ATTRIBUTES,
  uniformShaders,
} from '../../src/view/render3d/figures/figure-material';
import { bitOf } from '../../src/view/render3d/figures/figure-packs';
import {
  colorOf,
  Cut,
  type Cuts,
  fromNeck,
  beyond,
  paintScalp,
  Part,
  partAt,
  planeAt,
  type Plane,
  Region,
  regionAt,
  SCALP,
  SCALP_HAIRS,
  SHOE_COLOR,
  SHORTS_SHADE,
} from '../../src/view/render3d/figures/figure-uniform';
import { HumanBone } from '../../src/view/render3d/figures/humanoid';
import { globals } from '../../src/view/render3d/figures/skeleton';
import { type LoadedHuman, loadHumanBodies, must } from './figure-assets';

const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Cuts of these planes, the others 0. */
function cutsWith(planes: Partial<Record<Cut, Plane>>): Cuts {
  const all: Plane[] = Array.from(
    { length: Cut.Count },
    (_, k) => planes[k as Cut] ?? [0, 0, 0, 0],
  );
  return { planes: all, scalp: [0, 0, 0, 0] };
}

describe('the uniform', () => {
  it('a plane through a point across a direction: positive beyond it, in meters', () => {
    const c = cutsWith({ [Cut.Waist]: planeAt(v3(1, 2, 3), v3(0, -5, 0)) });
    expect(beyond(c, Cut.Waist, v3(7, 1.5, -2))).toBeCloseTo(0.5, 6);
    expect(beyond(c, Cut.Waist, v3(0, 2.25, 0))).toBeCloseTo(-0.25, 6);
    expect(beyond(c, Cut.Waist, v3(0, 2, 9))).toBe(0);
  });

  it('the part of a point: an arm or a leg where its bones move it more than half, the side by the plane between the shoulders', () => {
    const c = cutsWith({ [Cut.Left]: planeAt(v3(0, 1.4, 0), v3(1, 0, 0)) });
    expect(partAt(c, 0.6, 0, v3(0.3, 1.4, 0))).toBe(Part.LeftArm);
    expect(partAt(c, 0.6, 0, v3(-0.3, 1.4, 0))).toBe(Part.RightArm);
    expect(partAt(c, 0.4, 0, v3(0.3, 1.4, 0))).toBe(Part.Torso);
    expect(partAt(c, 0, 0.9, v3(0.1, 0.5, 0))).toBe(Part.LeftLeg);
    expect(partAt(c, 0, 0.9, v3(-0.1, 0.5, 0))).toBe(Part.RightLeg);
    expect(partAt(c, 0.3, 0.3, v3(0, 1, 0))).toBe(Part.Torso);
  });

  it('what a point wears by its part and the planes: the sleeves, the shorts, the knees, the socks, the shoes, the waist, the collar', () => {
    // a body along y (up), the arms along x
    const down = v3(0, -1, 0);
    const c = cutsWith({
      [Cut.SleeveLeft]: planeAt(v3(0.3, 0, 0), v3(1, 0, 0)),
      [Cut.SleeveRight]: planeAt(v3(-0.3, 0, 0), v3(-1, 0, 0)),
      [Cut.HemLeft]: planeAt(v3(0, 0.7, 0), down),
      [Cut.HemRight]: planeAt(v3(0, 0.7, 0), down),
      [Cut.SockLeft]: planeAt(v3(0, 0.45, 0), down),
      [Cut.SockRight]: planeAt(v3(0, 0.45, 0), down),
      [Cut.ShoeLeft]: planeAt(v3(0, 0.12, 0), down),
      [Cut.ShoeRight]: planeAt(v3(0, 0.12, 0), down),
      [Cut.Collar]: planeAt(v3(0, 1.5, 0), down.clone().negate()),
      [Cut.Chin]: planeAt(v3(0, 1.6, 0), down.clone().negate()),
      [Cut.Neck]: [0, 1.55, 0.02, 0.07], // the neck's middle line through (0, *, 0.02), 7 cm wide
      [Cut.Waist]: planeAt(v3(0, 1, 0), down),
    });
    expect(regionAt(c, Part.LeftArm, v3(0.2, 1.4, 0))).toBe(Region.Shirt);
    expect(regionAt(c, Part.LeftArm, v3(0.5, 1.4, 0))).toBe(Region.Skin);
    expect(regionAt(c, Part.RightArm, v3(-0.2, 1.4, 0))).toBe(Region.Shirt);
    expect(regionAt(c, Part.RightArm, v3(-0.5, 1.4, 0))).toBe(Region.Skin);
    // each arm by its own sleeve
    expect(regionAt(c, Part.RightArm, v3(0.5, 1.4, 0))).toBe(Region.Shirt);
    for (const leg of [Part.LeftLeg, Part.RightLeg]) {
      expect(regionAt(c, leg, v3(0.1, 0.8, 0))).toBe(Region.Shorts);
      expect(regionAt(c, leg, v3(0.1, 0.55, 0))).toBe(Region.Skin);
      expect(regionAt(c, leg, v3(0.1, 0.3, 0))).toBe(Region.Socks);
      expect(regionAt(c, leg, v3(0.1, 0.05, 0.1))).toBe(Region.Shoes);
    }
    expect(regionAt(c, Part.Torso, v3(0, 1.3, 0.1))).toBe(Region.Shirt);
    expect(regionAt(c, Part.Torso, v3(0, 0.9, 0.1))).toBe(Region.Shorts);
    // the neck within the collar above it; the shoulders beside the neck not
    expect(fromNeck(c, v3(0.05, 1.2, 0.02))).toBeCloseTo(0.05, 6);
    expect(regionAt(c, Part.Torso, v3(0, 1.51, 0.08))).toBe(Region.Skin);
    expect(regionAt(c, Part.Torso, v3(0, 1.49, 0.08))).toBe(Region.Shirt);
    expect(regionAt(c, Part.Torso, v3(0.12, 1.51, 0.02))).toBe(Region.Shirt);
    // wider higher up: 4 cm up, 2 cm wider (COLLAR_SLOPE 0.5)
    expect(regionAt(c, Part.Torso, v3(0.085, 1.51, 0.02))).toBe(Region.Shirt);
    expect(regionAt(c, Part.Torso, v3(0.085, 1.55, 0.02))).toBe(Region.Skin);
    // above the chin: the skin, however wide
    expect(regionAt(c, Part.Torso, v3(0.3, 1.61, 0))).toBe(Region.Skin);
  });

  it('marks the skin under a hairstyle: near its triangles with the hair outward (or touching), not beyond its edge nor far below it', () => {
    // a skin of four vertices on y = 0 facing up, a hair triangle 5 mm above x 0 to 1, z 0 to 1
    const rest = [0.2, 0, 0.2, 1.01, 0, 0, 0.5, -0.02, 0.2, 0.3, 0.003, 0.2];
    const normal = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0];
    const skin = { rest, normal, indices: [0, 1, 2, 0, 2, 3] };
    const hair = [0, 0.005, 0, 1, 0.005, 0, 0, 0.005, 2];
    const { marks, bits } = paintScalp(
      [skin],
      [
        { triangles: [], bit: 0 }, // no such material
        { triangles: hair, bit: 16 },
      ],
    );
    expect(bits).toEqual([0, 16, 0, 0]);
    const m = must(marks[0]);
    const mark = (v: number, slot: number) => m[v * SCALP_HAIRS + slot];
    expect(mark(0, 1)).toBe(1); // under it
    // beyond its corner, though within SCALP of it (1.1 cm)
    expect(v3(1, 0.005, 0).distanceTo(v3(1.01, 0, 0))).toBeLessThan(SCALP);
    expect(mark(1, 1)).toBe(0);
    expect(mark(2, 1)).toBe(0); // 2.5 cm below it
    expect(mark(3, 1)).toBe(1); // facing away, but touching it (2 mm)
    for (let v = 0; v < 4; ++v) expect(mark(v, 0)).toBe(0);
  });

  it('the colors: the shirt and the socks of the figure, the shorts darker, the skin, the shoes', () => {
    const red = [1, 0, 0] as const;
    const skin = [0.5, 0.4, 0.3] as const;
    expect(colorOf(Region.Shirt, red, skin)).toEqual(red);
    expect(colorOf(Region.Socks, red, skin)).toEqual(red);
    expect(colorOf(Region.Shorts, red, skin)).toEqual([SHORTS_SHADE, 0, 0]);
    expect(colorOf(Region.Skin, red, skin)).toEqual(skin);
    expect(colorOf(Region.Shoes, red, skin)).toEqual(SHOE_COLOR);
  });

  it("goes into three.js's standard material at its anchors (S9)", () => {
    const { vertexShader, fragmentShader } = ShaderLib.standard;
    for (const anchor of [UNIFORM_ANCHORS.vertexDeclarations, UNIFORM_ANCHORS.vertexMain]) {
      expect(vertexShader).toContain(anchor);
    }
    for (const anchor of [UNIFORM_ANCHORS.fragmentDeclarations, UNIFORM_ANCHORS.fragmentColor]) {
      expect(fragmentShader).toContain(anchor);
    }
    const s = uniformShaders(vertexShader, fragmentShader);
    expect(s.vertex).toContain(`attribute vec3 ${UNIFORM_ATTRIBUTES.rest};`);
    expect(s.vertex).toContain(`attribute vec2 ${UNIFORM_ATTRIBUTES.part};`);
    expect(s.vertex).toContain(`attribute vec4 ${UNIFORM_ATTRIBUTES.scalp};`);
    expect(s.fragment).toContain('figUniformColor()');
    expect(s.fragment).not.toContain(UNIFORM_ANCHORS.fragmentColor);
  });
});

describe('the uniform on the bundled bodies', () => {
  let bodies: LoadedHuman[];
  let uniforms: BodyUniform[];
  beforeAll(async () => {
    bodies = await loadHumanBodies();
    uniforms = bodies.map((b) =>
      bodyUniform(b.model, b.body.rig, bodyMeshes(b.scene), b.spec.uniform, (m) =>
        bitOf(b.spec, m),
      ),
    );
  });

  const boneAt = (b: LoadedHuman, bone: HumanBone) =>
    new Vector3().setFromMatrixPosition(
      globals(b.model, b.model.rest, [])[b.body.rig.node(bone)] as Matrix4,
    );

  /** A vertex of the skin at rest: its place, normal, parts and scalp marks. */
  const vertexOf = (s: BodyUniform['skins'][number], v: number, d = 0) => ({
    rest: new Vector3().fromArray(s.mesh.rest, v * 3),
    normal: new Vector3().fromArray(s.mesh.normal, v * 3),
    arm: s.part[v * 2] ?? 0,
    leg: s.part[v * 2 + 1] ?? 0,
    scalp: Array.from(s.scalp.subarray(v * SCALP_HAIRS, v * SCALP_HAIRS + SCALP_HAIRS)),
    d,
  });
  type SkinVertex = ReturnType<typeof vertexOf>;

  /** The skin's vertex nearest a point at rest. */
  const nearest = (u: BodyUniform, p: Vector3): SkinVertex => {
    let best: SkinVertex | null = null;
    for (const s of u.skins) {
      const count = s.mesh.rest.length / 3;
      for (let v = 0; v < count; ++v) {
        const d = new Vector3().fromArray(s.mesh.rest, v * 3).distanceTo(p);
        if (!best || d < best.d) best = vertexOf(s, v, d);
      }
    }
    return must(best);
  };

  /** The highest vertex of the skin above a point (the top of a shoulder), not of an arm and below the head (rcssmonitor's shoulderTop()). */
  const shoulderTop = (u: BodyUniform, p: Vector3, below: number): SkinVertex | null => {
    let top: SkinVertex | null = null;
    for (const s of u.skins) {
      const count = s.mesh.rest.length / 3;
      for (let v = 0; v < count; ++v) {
        const x = vertexOf(s, v);
        if (
          Math.abs(x.rest.x - p.x) < 0.01 &&
          Math.abs(x.rest.z - p.z) < 0.03 &&
          x.rest.y < below &&
          x.arm < 0.5 &&
          (!top || x.rest.y > top.rest.y)
        ) {
          top = x;
        }
      }
    }
    return top;
  };

  it('reads the skin of each body at rest in the model: standing on its feet, the normals outward', () => {
    bodies.forEach((b, i) => {
      const u = must(uniforms[i]);
      const head = boneAt(b, HumanBone.Head);
      // the head's skin facing out: up at the top, forward at the face, back and to each side
      const out: [string, Vector3][] = [
        ['top', v3(0, 1, 0)],
        ['face', v3(0, 0, 1)],
        ['back', v3(0, 0, -1)],
        ['left', v3(1, 0, 0)],
        ['right', v3(-1, 0, 0)],
      ];
      for (const [name, dir] of out) {
        // (0.2 m from the middle of the head: farther, a shoulder's skin is nearer)
        const v = nearest(
          u,
          head
            .clone()
            .add(v3(0, 0.08, 0))
            .addScaledVector(dir, 0.2),
        );
        const what = `${name} of the head of body ${i}`;
        expect(v.normal.length(), what).toBeCloseTo(1, 4);
        expect(v.normal.dot(dir), what).toBeGreaterThan(0.7);
      }
      // the soles on the ground
      let low = Infinity;
      for (const s of u.skins) {
        for (let k = 1; k < s.mesh.rest.length; k += 3) low = Math.min(low, s.mesh.rest[k] ?? 0);
      }
      expect(Math.abs(low - b.model.minY), `body ${i}`).toBeLessThan(0.01);
    });
  });

  it('paints each material of the bodies: the body in the uniform, the eyebrows and the hairstyles in the hair, the eyes as they are', () => {
    bodies.forEach((b, i) => {
      let styles = 0;
      const materials = new Set(bodyMeshes(b.scene).map((m) => m.material));
      for (const material of materials) {
        const what = `${material} of body ${i}`;
        const painted = [b.spec.team, b.spec.hair, b.spec.uniform].filter((l) =>
          l.includes(material),
        );
        if (material === 'Eyes') {
          expect(painted, what).toEqual([]);
        } else {
          expect(painted.length, what).toBe(1);
          if (material === 'Body') expect(b.spec.uniform, what).toContain(material);
          else expect(b.spec.hair, what).toContain(material);
        }
        styles |= bitOf(b.spec, material);
      }
      // the hairstyles and the extras (the beard), each of its own bit, all in the model
      expect(styles, `body ${i}`).toBe(1 | 2 | 4);
      for (const m of [...b.spec.team, ...b.spec.hair, ...b.spec.uniform]) {
        expect(materials.has(m), `${m} of body ${i}`).toBe(true);
      }
    });
  });

  it("marks the skin under each body's hairstyles: the back of the head, not the face nor the nape", () => {
    const styles = [
      ['Hair_SimpleParted', 'Hair_Buzzed', 'Hair_Beard'],
      ['Hair_Buns', 'Hair_Long', 'Hair_BuzzedFemale'],
    ];
    bodies.forEach((b, i) => {
      const u = must(uniforms[i]);
      const names = must(styles[i]);
      // the scalps in the order of the model's meshes, each of its hairstyle's bit
      names.forEach((s, k) => expect(u.cuts.scalp[k]).toBe(bitOf(b.spec, s)));
      expect(u.cuts.scalp[3]).toBe(0);
      const head = boneAt(b, HumanBone.Head);
      const neck = boneAt(b, HumanBone.Neck);
      const back = nearest(u, head.clone().add(v3(0, 0.1, -0.1)));
      const face = nearest(u, head.clone().add(v3(0, 0.06, 0.12)));
      const nape = nearest(
        u,
        neck
          .clone()
          .lerp(head, 0.3)
          .add(v3(0, 0, -0.06)),
      );
      const chin = nearest(u, head.clone().add(v3(0, -0.02, 0.1)));
      names.forEach((style, k) => {
        const what = `${style} of body ${i}`;
        const beard = style === 'Hair_Beard';
        // the short hair close on the scalp (the long one away from it covers it itself)
        if (['Hair_SimpleParted', 'Hair_Buzzed', 'Hair_BuzzedFemale'].includes(style)) {
          expect(back.scalp[k], `back of the head, ${what}`).toBe(1);
        }
        if (beard) expect(back.scalp[k], `back of the head under the beard, ${what}`).toBe(0);
        expect(face.scalp[k], `face, ${what}`).toBe(0);
        expect(nape.scalp[k], `nape, ${what}`).toBe(0);
        if (beard) expect(chin.scalp[k], `chin under the beard, ${what}`).toBe(1);
      });
    });
  });

  it("paints each body's vertices by the parts whose bones move them, what a footballer wears where he wears it", () => {
    bodies.forEach((b, i) => {
      const u = must(uniforms[i]);
      const c = u.cuts;
      const at = (bone: HumanBone) => boneAt(b, bone);
      const hipL = at(HumanBone.LeftUpperLeg);
      const kneeL = at(HumanBone.LeftLowerLeg);
      const ankleL = at(HumanBone.LeftFoot);
      const toesL = at(HumanBone.LeftToes);
      const shoulderR = at(HumanBone.RightUpperArm);
      const shoulderL = at(HumanBone.LeftUpperArm);
      const elbowR = at(HumanBone.RightLowerArm);
      const handR = at(HumanBone.RightHand);
      const chest = at(HumanBone.UpperChest);
      const neck = at(HumanBone.Neck);
      const head = at(HumanBone.Head);
      const hips = at(HumanBone.Hips);
      // the left of the model is +x
      expect(hipL.x).toBeGreaterThan(0);
      expect(shoulderR.x).toBeLessThan(0);
      const points: [string, Vector3, Part, Region][] = [
        [
          'upper arm',
          shoulderR
            .clone()
            .lerp(elbowR, 0.2)
            .add(v3(0, 0.06, 0)),
          Part.RightArm,
          Region.Shirt,
        ],
        [
          'forearm',
          elbowR
            .clone()
            .lerp(handR, 0.5)
            .add(v3(0, 0.04, 0)),
          Part.RightArm,
          Region.Skin,
        ],
        [
          'finger',
          handR.clone().addScaledVector(handR.clone().sub(elbowR).normalize(), 0.12),
          Part.RightArm,
          Region.Skin,
        ],
        ['chest', chest.clone().add(v3(0, 0, 0.15)), Part.Torso, Region.Shirt],
        ['back', chest.clone().add(v3(0, -0.1, -0.15)), Part.Torso, Region.Shirt],
        ['belly', hips.clone().add(v3(0, 0.2, 0.15)), Part.Torso, Region.Shirt],
        [
          'thigh',
          hipL
            .clone()
            .lerp(kneeL, 0.25)
            .add(v3(0, 0, 0.1)),
          Part.LeftLeg,
          Region.Shorts,
        ],
        ['knee', kneeL.clone().add(v3(0, 0, 0.07)), Part.LeftLeg, Region.Skin],
        [
          'shin',
          kneeL
            .clone()
            .lerp(ankleL, 0.5)
            .add(v3(0, 0, 0.06)),
          Part.LeftLeg,
          Region.Socks,
        ],
        ['toes', toesL.clone().add(v3(0, 0.03, 0.04)), Part.LeftLeg, Region.Shoes],
        // the neck within the collar
        [
          'front of the neck',
          neck
            .clone()
            .lerp(head, 0.5)
            .add(v3(0, 0, 0.1)),
          Part.Torso,
          Region.Skin,
        ],
        [
          'back of the neck',
          neck
            .clone()
            .lerp(head, 0.5)
            .add(v3(0, 0, -0.03)),
          Part.Torso,
          Region.Skin,
        ],
        ['face', head.clone().add(v3(0, 0.08, 0.12)), Part.Torso, Region.Skin],
        ['top of the head', head.clone().add(v3(0, 0.2, 0)), Part.Torso, Region.Skin],
      ];
      for (const [name, p, part, region] of points) {
        const v = nearest(u, p);
        const what = `${name} of body ${i}`;
        expect(v.d, what).toBeLessThan(0.1);
        const got = partAt(c, v.arm, v.leg, v.rest);
        expect(got, `${what}: part`).toBe(part);
        expect(regionAt(c, got, v.rest), `${what}: region`).toBe(region);
      }
      // the shoulders' tops beside the neck in the shirt, not the skin of
      // the neck (rcssmonitor: once torn from the neck to the shoulders)
      for (const shoulder of [shoulderL, shoulderR]) {
        for (const t of [0.6, 0.7, 0.8]) {
          const top = must(shoulderTop(u, neck.clone().lerp(shoulder, t), head.y));
          const what = `the shoulder's top at ${t} of body ${i} (${top.rest.y} m high)`;
          const got = partAt(c, top.arm, top.leg, top.rest);
          expect(got, what).toBe(Part.Torso);
          expect(regionAt(c, got, top.rest), what).toBe(Region.Shirt);
        }
      }
      // the planes in order down a leg, and the collar at the neck below the head
      expect(beyond(c, Cut.HemLeft, hipL)).toBeLessThan(0);
      expect(beyond(c, Cut.HemLeft, kneeL)).toBeGreaterThan(0);
      expect(beyond(c, Cut.SockLeft, kneeL)).toBeLessThan(0);
      expect(beyond(c, Cut.SockLeft, ankleL)).toBeGreaterThan(0);
      expect(beyond(c, Cut.ShoeLeft, ankleL)).toBeGreaterThan(0);
      expect(beyond(c, Cut.ShoeLeft, kneeL)).toBeLessThan(0);
      expect(beyond(c, Cut.SleeveRight, shoulderR)).toBeLessThan(0);
      expect(beyond(c, Cut.SleeveRight, elbowR)).toBeGreaterThan(0);
      expect(beyond(c, Cut.SleeveLeft, elbowR)).toBeLessThan(0); // the other arm's sleeve
      expect(beyond(c, Cut.Left, shoulderL)).toBeGreaterThan(0);
      expect(beyond(c, Cut.Left, shoulderR)).toBeLessThan(0);
      expect(beyond(c, Cut.Collar, head)).toBeGreaterThan(0);
      expect(beyond(c, Cut.Collar, chest)).toBeLessThan(0);
      expect(beyond(c, Cut.Chin, head)).toBeGreaterThan(0);
      expect(beyond(c, Cut.Chin, neck)).toBeLessThan(0);
      expect(beyond(c, Cut.Waist, hips)).toBeGreaterThan(0);
      expect(beyond(c, Cut.Waist, chest)).toBeLessThan(0);
      // the collar about as wide as a neck, round its middle (in front of the bones)
      const neckLine = must(c.planes[Cut.Neck]);
      expect(neckLine[3]).toBeGreaterThan(0.04);
      expect(neckLine[3]).toBeLessThan(0.12);
      expect(neckLine[2]).toBeGreaterThan(neck.z);
      // as rcssmonitor measures it on its (not compressed) files: the
      // median of the neck's skin from its middle line, 1.3 times
      expect(Math.abs(neckLine[3] - must([0.0808265, 0.0620524][i])), `body ${i}`).toBeLessThan(
        1e-3,
      );
    });
  });
});
