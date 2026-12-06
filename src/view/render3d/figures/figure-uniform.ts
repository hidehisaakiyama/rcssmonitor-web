// The uniform of a footballer painted on a human body without clothes
// (docs/plan/2026-12-05-00_figure-motion.md 4.5, S9): rcssmonitor's
// FigureUniform (src/view3d/figure_uniform). The shirt with short sleeves
// and the socks in the figure's color, the shorts darker, the shoes, and
// the skin of the figure's color (figure-looks.ts). No texture: the parts
// of the body come from the skin's weights, and where the clothes end from
// the skeleton at rest, so that any humanoid model can wear it.
//
// - Each vertex has how much the bones of the arms and of the legs move it
//   (paintParts(); a bone without a role, such as a finger, counts for the
//   role above it). A point is on an arm or a leg where that is more than
//   half, else on the torso (with the head); the side by the plane between
//   the shoulders (partAt()).
// - The clothes end at planes across the limbs and the body, at rest
//   (cutsOf()): the sleeves across the upper arms, the shorts across the
//   thighs, the socks below the knees, the shoes above the ankles, the
//   collar at the neck, the shorts' waist above the hips.
// - Where a point of the body is at rest picks its color (regionAt()). The
//   figures' material (figure-material.ts) does the same for every pixel,
//   with the weights and the point at rest carried from the vertices
//   (interpolated across a triangle), so that the edges of the clothes are
//   smooth, not along the triangles.
// - The skin under a hairstyle is marked (paintScalp()), painted in the
//   hair's color on a figure wearing it: no scalp through its gaps.
//
// No WebGL: the unit tests use it. The model's space: y up, a person facing
// +z with its left at +x (glTF's).
import { Vector3 } from 'three';
import { type Rgb } from './figure-looks';
import { HUMAN_BONE_COUNT, HumanBone, type HumanoidRig } from './humanoid';
import { globals, type SkeletonModel } from './skeleton';

/** The parts of the body (partAt()). */
export enum Part {
  /** With the neck and the head. */
  Torso = 0,
  LeftArm = 1,
  RightArm = 2,
  LeftLeg = 3,
  RightLeg = 4,
}

/** What a point of the body wears. */
export enum Region {
  Skin,
  Shirt,
  Shorts,
  Socks,
  Shoes,
}

/** Where the sleeves end: this part of the way from the shoulder to the elbow. */
export const SLEEVE = 0.4;
/** Where the shorts end: this part of the way from the hip to the knee. */
export const HEM = 0.5;
/** Where the socks start: this part of the way from the knee to the ankle. */
export const SOCK = 0.12;
/** Where the shoes start: this part of the way from the ankle up to the knee. */
export const SHOE = 0.08;
/** Where the shorts' waist is: this part of the way from the hips up to the spine. */
export const WAIST = 0.5;
/** The neck's width is measured this part of the way from its root to the head (above the shoulders, below the jaw). */
export const NECK_MEASURED = 0.7;
/** The collar: around the neck, this many times as wide as the neck there (the median of its points' distances). */
export const COLLAR_WIDTH = 1.3;
/** The collar goes down at most this far below the neck's root (m). */
export const COLLAR_DROP = 0.04;
/** The collar's width grows by this much for its height above that: round, not square, where the neck meets the back. */
export const COLLAR_SLOPE = 0.5;
/** Above this part of the way from the neck's root to the head, all is the skin (the chin, the head). */
export const CHIN = 0.4;
/** The skin this near a hairstyle (m), the hair outward of it (within 60 degrees of its normal), is under it. */
export const SCALP = 0.012;
/** Nearer than this (m), under it whichever way. */
export const SCALP_TOUCH = 0.003;
/** The hairstyles of a model whose scalps are marked at most. */
export const SCALP_HAIRS = 4;

/** The color of the shoes (sRGB, as the 3D view's other colors). */
export const SHOE_COLOR: Rgb = [0.07, 0.07, 0.08];
/** The shorts are the figure's color times this (sRGB). */
export const SHORTS_SHADE = 0.4;

/** The planes of Cuts, in order (rcssmonitor's FigureUniform::Cuts). */
export enum Cut {
  /** Beyond (toward the hands): the skin of the arms. */
  SleeveLeft,
  SleeveRight,
  /** Beyond (toward the knees): out of the shorts. */
  HemLeft,
  HemRight,
  /** Beyond (toward the feet): the socks. */
  SockLeft,
  SockRight,
  /** Beyond (toward the feet): the shoes. */
  ShoeLeft,
  ShoeRight,
  /** Beyond (toward the head): the skin of the neck, within the collar's width. */
  Collar,
  /** Beyond (down): the shorts. */
  Waist,
  /** Beyond: the left side (between the shoulders). */
  Left,
  /** Beyond (toward the head): the skin, of any width. */
  Chin,
  /** Not a plane: a point of the neck's middle line (x, y, z) and the collar's radius (w); the line along Collar's normal. */
  Neck,
  Count,
}

/** A plane (n, w), n of length 1: dot(n, p) + w > 0 is beyond it. */
export type Plane = readonly [number, number, number, number];

/** The planes where the clothes end, in the model at rest, and the hairstyles of the scalps (rcssmonitor's FigureUniform::Cuts). */
export interface Cuts {
  /** By Cut. */
  readonly planes: readonly Plane[];
  /** The hairstyle (its bit of the body) of each scalp mark of the vertices; 0: none. */
  readonly scalp: readonly number[];
}

/** The plane through a point across a direction (toward: the side beyond it, any length). */
export function planeAt(point: Vector3, toward: Vector3): Plane {
  const n = toward.clone().normalize();
  return [n.x, n.y, n.z, -n.dot(point)];
}

/** How far a point is beyond a plane (m; negative: before it). */
export function beyond(cuts: Cuts, plane: Cut, p: Vector3): number {
  const c = cuts.planes[plane] ?? [0, 0, 0, 0];
  return c[0] * p.x + c[1] * p.y + c[2] * p.z + c[3];
}

/** How far a point is from the neck's middle line, across it (m). */
export function fromNeck(cuts: Cuts, p: Vector3): number {
  const a = cuts.planes[Cut.Collar] ?? [0, 1, 0, 0];
  const m = cuts.planes[Cut.Neck] ?? [0, 0, 0, 0];
  const axis = new Vector3(a[0], a[1], a[2]);
  const d = p.clone().sub(new Vector3(m[0], m[1], m[2]));
  return d.addScaledVector(axis, -d.dot(axis)).length();
}

/** Within the collar: the skin of the neck (wider higher up, by COLLAR_SLOPE), and all above the chin. */
export function inCollar(cuts: Cuts, p: Vector3): boolean {
  const h = beyond(cuts, Cut.Collar, p);
  const radius = cuts.planes[Cut.Neck]?.[3] ?? 0;
  return beyond(cuts, Cut.Chin, p) > 0 || (h > 0 && fromNeck(cuts, p) < radius + COLLAR_SLOPE * h);
}

/** The part of the body of a role. */
function partOfRole(bone: HumanBone): Part {
  switch (bone) {
    case HumanBone.LeftUpperArm:
    case HumanBone.LeftLowerArm:
    case HumanBone.LeftHand:
      return Part.LeftArm;
    case HumanBone.RightUpperArm:
    case HumanBone.RightLowerArm:
    case HumanBone.RightHand:
      return Part.RightArm;
    case HumanBone.LeftUpperLeg:
    case HumanBone.LeftLowerLeg:
    case HumanBone.LeftFoot:
    case HumanBone.LeftToes:
      return Part.LeftLeg;
    case HumanBone.RightUpperLeg:
    case HumanBone.RightLowerLeg:
    case HumanBone.RightFoot:
    case HumanBone.RightToes:
      return Part.RightLeg;
    default:
      // the hips, the spine, the chest, the neck, the head and the shoulders
      return Part.Torso;
  }
}

/**
 * How much the bones of the arms and of the legs move each vertex (2 a
 * vertex: the arms', the legs'); a node without a role counts for the
 * nearest role above it (rcssmonitor's paintParts()).
 * @param joints each vertex's 4 joints, as the model's node indices (-1: none)
 * @param weights their weights, 4 a vertex
 */
export function paintParts(
  model: SkeletonModel,
  rig: HumanoidRig,
  joints: ArrayLike<number>,
  weights: ArrayLike<number>,
): Float32Array {
  const nodes = model.names.length;
  const roleOf = new Array<number>(nodes).fill(-1);
  for (let b = 0; b < HUMAN_BONE_COUNT; ++b) {
    const n = rig.node(b);
    if (n >= 0 && n < nodes) roleOf[n] = b;
  }
  const partOf = model.names.map((_, i) => {
    let j = i;
    while (j >= 0 && (roleOf[j] ?? -1) < 0) j = model.parent[j] ?? -1;
    return j >= 0 ? partOfRole(roleOf[j] as HumanBone) : Part.Torso;
  });
  const count = Math.floor(weights.length / 4);
  const parts = new Float32Array(count * 2);
  for (let v = 0; v < count; ++v) {
    for (let k = 0; k < 4; ++k) {
      const node = joints[v * 4 + k] ?? -1;
      if (node < 0 || node >= nodes) continue;
      const p = partOf[node];
      const w = weights[v * 4 + k] ?? 0;
      if (p === Part.LeftArm || p === Part.RightArm) parts[v * 2] = (parts[v * 2] ?? 0) + w;
      if (p === Part.LeftLeg || p === Part.RightLeg) parts[v * 2 + 1] = (parts[v * 2 + 1] ?? 0) + w;
    }
  }
  return parts;
}

/** A body's skin (the uniform's material): its vertices at rest in the model, their parts (paintParts()) and its triangles. */
export interface SkinMesh {
  /** 3 a vertex. */
  readonly rest: ArrayLike<number>;
  /** 2 a vertex: the arms', the legs'. */
  readonly part: ArrayLike<number>;
  /** 3 a triangle. */
  readonly indices: ArrayLike<number>;
}

const restAt = (rest: ArrayLike<number>, v: number, out = new Vector3()) =>
  out.set(rest[v * 3] ?? 0, rest[v * 3 + 1] ?? 0, rest[v * 3 + 2] ?? 0);

/**
 * The planes where the clothes end, from the model's skeleton at rest, and
 * the collar from the neck of the skin (rcssmonitor's cutsOf()).
 * @param skins the meshes of the skin, whose neck the collar goes round
 */
export function cutsOf(model: SkeletonModel, rig: HumanoidRig, skins: readonly SkinMesh[]): Cuts {
  const global = globals(model, model.rest, []);
  const at = (b: HumanBone) => {
    const n = rig.node(b);
    const g = global[n];
    return n >= 0 && g ? new Vector3().setFromMatrixPosition(g) : new Vector3();
  };
  const between = (from: HumanBone, to: HumanBone, t: number) => at(from).lerp(at(to), t);

  const planes: Plane[] = new Array<Plane>(Cut.Count).fill([0, 0, 0, 0]);
  const upperArm = [HumanBone.LeftUpperArm, HumanBone.RightUpperArm];
  const lowerArm = [HumanBone.LeftLowerArm, HumanBone.RightLowerArm];
  const upperLeg = [HumanBone.LeftUpperLeg, HumanBone.RightUpperLeg];
  const lowerLeg = [HumanBone.LeftLowerLeg, HumanBone.RightLowerLeg];
  const foot = [HumanBone.LeftFoot, HumanBone.RightFoot];
  for (let s = 0; s < 2; ++s) {
    const ua = upperArm[s] as HumanBone;
    const la = lowerArm[s] as HumanBone;
    const ul = upperLeg[s] as HumanBone;
    const ll = lowerLeg[s] as HumanBone;
    const f = foot[s] as HumanBone;
    const arm = at(la).sub(at(ua));
    const thigh = at(ll).sub(at(ul));
    const shin = at(f).sub(at(ll));
    planes[Cut.SleeveLeft + s] = planeAt(between(ua, la, SLEEVE), arm);
    planes[Cut.HemLeft + s] = planeAt(between(ul, ll, HEM), thigh);
    planes[Cut.SockLeft + s] = planeAt(between(ll, f, SOCK), shin);
    planes[Cut.ShoeLeft + s] = planeAt(between(f, ll, SHOE), shin);
  }
  // The collar round the neck: the skin within its width above the neck's
  // root (a little below it at most), and all above the chin. The neck's
  // middle line through the middle of the neck's skin (the bones are
  // toward its back), along the bones; its width the median distance of
  // the skin from it (the trapezius may reach the neck's middle at the
  // back: measured higher, and not by the farthest).
  const neck = at(HumanBone.Neck);
  const up = at(HumanBone.Head).sub(neck);
  const length = up.length();
  const axis = up.clone().normalize();
  planes[Cut.Collar] = planeAt(neck.clone().addScaledVector(axis, -COLLAR_DROP), axis);
  planes[Cut.Chin] = planeAt(neck.clone().addScaledVector(axis, length * CHIN), axis);
  let middle = neck.clone().addScaledVector(axis, length * NECK_MEASURED);
  let radius = 0;
  {
    // the skin's points across the neck's middle, but the arms' and the
    // legs' (each as often as its triangles use it, as rcssmonitor counts)
    const ring: Vector3[] = [];
    const x = new Vector3();
    for (const skin of skins) {
      for (let i = 0; i < skin.indices.length; ++i) {
        const v = skin.indices[i] ?? 0;
        restAt(skin.rest, v, x);
        if (
          (skin.part[v * 2] ?? 0) < 0.5 &&
          (skin.part[v * 2 + 1] ?? 0) < 0.5 &&
          Math.abs(x.clone().sub(middle).dot(axis)) < (0.01 * length) / 0.08
        ) {
          ring.push(x.clone());
        }
      }
    }
    if (ring.length > 0) {
      middle = ring.reduce((s, p) => s.add(p), new Vector3()).divideScalar(ring.length);
      const distances = ring
        .map((p) => {
          const d = p.clone().sub(middle);
          return d.addScaledVector(axis, -d.dot(axis)).length();
        })
        .sort((a, b) => a - b);
      radius = distances[Math.floor(distances.length / 2)] ?? 0;
    }
  }
  planes[Cut.Neck] = [middle.x, middle.y, middle.z, radius * COLLAR_WIDTH];
  // the waist above the hips, the shorts below it
  planes[Cut.Waist] = planeAt(
    between(HumanBone.Hips, HumanBone.Spine, WAIST),
    at(HumanBone.Hips).sub(at(HumanBone.Spine)),
  );
  // the left side, beyond the plane halfway between the shoulders
  planes[Cut.Left] = planeAt(
    between(HumanBone.LeftUpperArm, HumanBone.RightUpperArm, 0.5),
    at(HumanBone.LeftUpperArm).sub(at(HumanBone.RightUpperArm)),
  );
  return { planes, scalp: [0, 0, 0, 0] };
}

/** The nearest point of a triangle to a point (Ericson, Real-Time Collision Detection 5.1.5). */
export function nearestOnTriangle(p: Vector3, a: Vector3, b: Vector3, c: Vector3): Vector3 {
  const ab = b.clone().sub(a);
  const ac = c.clone().sub(a);
  const ap = p.clone().sub(a);
  const d1 = ab.dot(ap);
  const d2 = ac.dot(ap);
  if (d1 <= 0 && d2 <= 0) return a.clone();
  const bp = p.clone().sub(b);
  const d3 = ab.dot(bp);
  const d4 = ac.dot(bp);
  if (d3 >= 0 && d4 <= d3) return b.clone();
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return a.clone().addScaledVector(ab, d1 / (d1 - d3));
  const cp = p.clone().sub(c);
  const d5 = ab.dot(cp);
  const d6 = ac.dot(cp);
  if (d6 >= 0 && d5 <= d6) return c.clone();
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return a.clone().addScaledVector(ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    return b.clone().addScaledVector(c.clone().sub(b), (d4 - d3) / (d4 - d3 + (d5 - d6)));
  }
  const denom = 1 / (va + vb + vc);
  return a
    .clone()
    .addScaledVector(ab, vb * denom)
    .addScaledVector(ac, vc * denom);
}

/** A skin mesh for the scalps: its vertices at rest, their normals at rest, its triangles. */
export interface ScalpSkin {
  /** 3 a vertex. */
  readonly rest: ArrayLike<number>;
  /** 3 a vertex. */
  readonly normal: ArrayLike<number>;
  /** 3 a triangle. */
  readonly indices: ArrayLike<number>;
}

/** A hairstyle: its triangles at rest (9 numbers a triangle), and its bit of the body. */
export interface ScalpHair {
  readonly triangles: ArrayLike<number>;
  readonly bit: number;
}

/**
 * Mark the skin under each hairstyle: within SCALP of its triangles,
 * outward (or within SCALP_TOUCH), at rest (rcssmonitor's paintScalp()).
 * The triangles of a hairstyle are put in the cells of a grid (SCALP wide)
 * that their boxes, SCALP larger, touch: a point is looked for in its own
 * cell only.
 * @param hairs at most SCALP_HAIRS: their marks' order
 * @returns the marks (SCALP_HAIRS a vertex of each skin: 1 under that
 *   hairstyle, else 0), and the hairstyles' bits (Cuts.scalp)
 */
export function paintScalp(
  skins: readonly ScalpSkin[],
  hairs: readonly ScalpHair[],
): { readonly marks: Float32Array[]; readonly bits: number[] } {
  const marks = skins.map((s) => new Float32Array((s.rest.length / 3) * SCALP_HAIRS));
  const bits = [0, 0, 0, 0];
  // the vertices of the skin, each once
  const vertices = skins.map((s) => {
    const seen = new Set<number>();
    const list: number[] = [];
    for (let i = 0; i < s.indices.length; ++i) {
      const k = s.indices[i] ?? 0;
      if (!seen.has(k)) {
        seen.add(k);
        list.push(k);
      }
    }
    return list;
  });
  const cell = (x: number) => Math.floor(x / SCALP);
  const count = Math.min(SCALP_HAIRS, hairs.length);
  for (let slot = 0; slot < count; ++slot) {
    const hair = hairs[slot] as ScalpHair;
    bits[slot] = hair.bit;
    const t = hair.triangles;
    const tris = Math.floor(t.length / 9);
    if (tris < 1) continue;
    const grid = new Map<string, number[]>();
    for (let k = 0; k < tris; ++k) {
      const low = [0, 0, 0];
      const high = [0, 0, 0];
      for (let a = 0; a < 3; ++a) {
        const v0 = t[k * 9 + a] ?? 0;
        const v1 = t[k * 9 + 3 + a] ?? 0;
        const v2 = t[k * 9 + 6 + a] ?? 0;
        low[a] = cell(Math.min(v0, v1, v2) - SCALP);
        high[a] = cell(Math.max(v0, v1, v2) + SCALP);
      }
      for (let x = low[0] ?? 0; x <= (high[0] ?? 0); ++x) {
        for (let y = low[1] ?? 0; y <= (high[1] ?? 0); ++y) {
          for (let z = low[2] ?? 0; z <= (high[2] ?? 0); ++z) {
            const key = `${x},${y},${z}`;
            let list = grid.get(key);
            if (!list) {
              list = [];
              grid.set(key, list);
            }
            list.push(k);
          }
        }
      }
    }
    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    skins.forEach((skin, s) => {
      const mark = marks[s] as Float32Array;
      for (const v of vertices[s] ?? []) {
        const p = restAt(skin.rest, v);
        const list = grid.get(`${cell(p.x)},${cell(p.y)},${cell(p.z)}`);
        if (!list) continue;
        // the skin's normal at rest
        const n = restAt(skin.normal, v).normalize();
        for (const k of list) {
          a.set(t[k * 9] ?? 0, t[k * 9 + 1] ?? 0, t[k * 9 + 2] ?? 0);
          b.set(t[k * 9 + 3] ?? 0, t[k * 9 + 4] ?? 0, t[k * 9 + 5] ?? 0);
          c.set(t[k * 9 + 6] ?? 0, t[k * 9 + 7] ?? 0, t[k * 9 + 8] ?? 0);
          const to = nearestOnTriangle(p, a, b, c).sub(p);
          const d = to.length();
          if (d < SCALP && (d < SCALP_TOUCH || to.dot(n) > 0.5 * d)) {
            mark[v * SCALP_HAIRS + slot] = 1;
            break;
          }
        }
      }
    });
  }
  return { marks, bits };
}

/** The part of the body of a point (as the figures' material decides). */
export function partAt(cuts: Cuts, arm: number, leg: number, rest: Vector3): Part {
  const left = beyond(cuts, Cut.Left, rest) >= 0;
  if (arm > 0.5) return left ? Part.LeftArm : Part.RightArm;
  if (leg > 0.5) return left ? Part.LeftLeg : Part.RightLeg;
  return Part.Torso;
}

/** What a point of the body wears (as the figures' material decides). */
export function regionAt(cuts: Cuts, part: Part, rest: Vector3): Region {
  switch (part) {
    case Part.LeftArm:
    case Part.RightArm: {
      const s = part === Part.LeftArm ? 0 : 1;
      return beyond(cuts, Cut.SleeveLeft + s, rest) > 0 ? Region.Skin : Region.Shirt;
    }
    case Part.LeftLeg:
    case Part.RightLeg: {
      const s = part === Part.LeftLeg ? 0 : 1;
      if (beyond(cuts, Cut.HemLeft + s, rest) <= 0) return Region.Shorts;
      if (beyond(cuts, Cut.SockLeft + s, rest) <= 0) return Region.Skin;
      if (beyond(cuts, Cut.ShoeLeft + s, rest) <= 0) return Region.Socks;
      return Region.Shoes;
    }
    default:
      if (inCollar(cuts, rest)) return Region.Skin;
      if (beyond(cuts, Cut.Waist, rest) > 0) return Region.Shorts;
      return Region.Shirt;
  }
}

/** The color of a region (sRGB): the shirt and the socks the figure's, the shorts darker, the shoes, the skin. */
export function colorOf(region: Region, color: Rgb, skin: Rgb): Rgb {
  switch (region) {
    case Region.Skin:
      return skin;
    case Region.Shorts:
      return [color[0] * SHORTS_SHADE, color[1] * SHORTS_SHADE, color[2] * SHORTS_SHADE];
    case Region.Shoes:
      return SHOE_COLOR;
    default:
      return color;
  }
}
