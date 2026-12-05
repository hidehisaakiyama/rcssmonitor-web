// The skinned meshes of a body's model (a human body, loaded by GLTFLoader)
// as figure-uniform.ts reads them (docs/plan/2026-12-05-00_figure-motion.md
// 4.5): each vertex where the rest pose puts it in the model, its normal
// there, its joints as the model's node indices and their weights, and the
// triangles; and the uniform's data put on the meshes of the skin (their
// parts, their places at rest, their scalp marks) as vertex attributes for
// the figures' material (figure-material.ts). three.js, but no WebGL: the
// unit tests read the bundled bodies with it.
import { BufferAttribute, type Object3D, type SkinnedMesh, Vector3, Vector4 } from 'three';
import type { HumanoidRig } from './humanoid';
import { UNIFORM_ATTRIBUTES } from './figure-material';
import { type Cuts, cutsOf, paintParts, paintScalp, SCALP_HAIRS } from './figure-uniform';
import type { SkeletonModel } from './skeleton';

/** A skinned mesh of a body, read at rest. */
export interface BodyMesh {
  readonly mesh: SkinnedMesh;
  /** Its material's name. */
  readonly material: string;
  /** Each vertex at rest in the model: 3 a vertex. */
  readonly rest: Float32Array;
  /** Its normal at rest (of length 1): 3 a vertex. */
  readonly normal: Float32Array;
  /** Its 4 joints as the model's node indices (-1: none). */
  readonly joints: Int32Array;
  /** Their weights, 4 a vertex. */
  readonly weights: Float32Array;
  /** 3 a triangle. */
  readonly indices: Uint32Array;
}

/**
 * The skinned meshes of a body's scene, at rest: call it before the scene
 * is posed (its bones where the file puts them).
 * @param scene the model's scene (its nodes as modelOf() reads them)
 */
export function bodyMeshes(scene: Object3D): BodyMesh[] {
  // the nodes' indices as modelOf() gives them
  const nodeOf = new Map<Object3D, number>();
  let n = 0;
  scene.traverse((o) => {
    if (o !== scene) nodeOf.set(o, n++);
  });
  scene.updateMatrixWorld(true);
  const meshes: BodyMesh[] = [];
  scene.traverse((o) => {
    const mesh = o as SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const g = mesh.geometry;
    const position = g.getAttribute('position');
    const normalAttr = g.getAttribute('normal');
    const skinIndex = g.getAttribute('skinIndex');
    const skinWeight = g.getAttribute('skinWeight');
    if (!position || !skinIndex || !skinWeight) return;
    const count = position.count;
    const rest = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const joints = new Int32Array(count * 4);
    const weights = new Float32Array(count * 4);
    const p = new Vector3();
    const q = new Vector3();
    const d = new Vector4();
    for (let v = 0; v < count; ++v) {
      // where the rest pose puts it (the attributes may be quantized: the
      // node's matrix takes them back), through the skin
      mesh.getVertexPosition(v, p);
      p.applyMatrix4(mesh.matrixWorld);
      rest.set([p.x, p.y, p.z], v * 3);
      // its normal the same way, as a direction (w 0: not moved)
      if (normalAttr) {
        d.set(normalAttr.getX(v), normalAttr.getY(v), normalAttr.getZ(v), 0);
        mesh.applyBoneTransform(v, d);
        d.applyMatrix4(mesh.matrixWorld);
        q.set(d.x, d.y, d.z).normalize();
      } else {
        q.set(0, 1, 0);
      }
      normal.set([q.x, q.y, q.z], v * 3);
      for (let k = 0; k < 4; ++k) {
        const bone = mesh.skeleton.bones[skinIndex.getComponent(v, k)];
        joints[v * 4 + k] = bone ? (nodeOf.get(bone) ?? -1) : -1;
        weights[v * 4 + k] = skinWeight.getComponent(v, k);
      }
    }
    const index = g.getIndex();
    const indices = new Uint32Array(index ? index.count : count);
    for (let i = 0; i < indices.length; ++i) indices[i] = index ? index.getX(i) : i;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    meshes.push({ mesh, material: material?.name ?? '', rest, normal, joints, weights, indices });
  });
  return meshes;
}

/** The uniform's data of a body's skin meshes. */
export interface BodyUniform {
  readonly cuts: Cuts;
  /** Of each mesh of the skin: its parts (2 a vertex) and scalp marks (SCALP_HAIRS a vertex). */
  readonly skins: readonly {
    readonly mesh: BodyMesh;
    readonly part: Float32Array;
    readonly scalp: Float32Array;
  }[];
}

/**
 * The uniform of a body (rcssmonitor's Figures3D::loadBody(), its part of
 * the uniform): the parts of its skin, the planes where the clothes end,
 * and the skin under each hairstyle (or extra), in the order of the model's
 * meshes, at most SCALP_HAIRS.
 * @param uniform the materials of the skin, painted with the uniform
 * @param bitOf a material's hairstyle or extra bit (0: neither)
 */
export function bodyUniform(
  model: SkeletonModel,
  rig: HumanoidRig,
  meshes: readonly BodyMesh[],
  uniform: readonly string[],
  bitOf: (material: string) => number,
): BodyUniform {
  const skins = meshes
    .filter((m) => uniform.includes(m.material))
    .map((mesh) => ({ mesh, part: paintParts(model, rig, mesh.joints, mesh.weights) }));
  const cuts = cutsOf(
    model,
    rig,
    skins.map((s) => ({ rest: s.mesh.rest, part: s.part, indices: s.mesh.indices })),
  );
  const hairs: { triangles: Float32Array; bit: number }[] = [];
  for (const m of meshes) {
    const bit = bitOf(m.material);
    if (bit === 0 || hairs.some((h) => h.bit === bit) || hairs.length >= SCALP_HAIRS) continue;
    const triangles = new Float32Array(m.indices.length * 3);
    m.indices.forEach((v, i) => {
      triangles.set(m.rest.subarray(v * 3, v * 3 + 3), i * 3);
    });
    hairs.push({ triangles, bit });
  }
  const scalp = paintScalp(
    skins.map((s) => ({ rest: s.mesh.rest, normal: s.mesh.normal, indices: s.mesh.indices })),
    hairs,
  );
  return {
    cuts: { planes: cuts.planes, scalp: scalp.bits },
    skins: skins.map((s, i) => ({ ...s, scalp: scalp.marks[i] ?? new Float32Array() })),
  };
}

/** Put a body's uniform data on its skin meshes' geometries, for the figures' material (shared by the copies). */
export function putUniformAttributes(u: BodyUniform): void {
  for (const s of u.skins) {
    const g = s.mesh.mesh.geometry;
    g.setAttribute(UNIFORM_ATTRIBUTES.rest, new BufferAttribute(s.mesh.rest, 3));
    g.setAttribute(UNIFORM_ATTRIBUTES.part, new BufferAttribute(s.part, 2));
    g.setAttribute(UNIFORM_ATTRIBUTES.scalp, new BufferAttribute(s.scalp, SCALP_HAIRS));
  }
}
