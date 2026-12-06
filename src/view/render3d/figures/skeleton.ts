// The skeleton and the clips of a figure's model as plain data, to pose it
// without three.js's AnimationMixer (docs/plan/2026-12-05-00_figure-motion.md
// 4.1, S2, S5): rcssmonitor's GltfModel (src/view3d/gltf_model), as far as
// the motion needs it. The nodes, their parents and their rest transforms,
// and the keys of the clips are read from a model that GLTFLoader loaded
// (modelOf()); a pose is the nodes' transforms (local), sampled from the
// clips as rcssmonitor does (sampleClip()), so that a figure takes the same
// pose as there. No WebGL: the unit tests use it.
//
// glTF's space: y up, and a person faces +z with its left at +x.
import {
  type AnimationClip,
  type KeyframeTrack,
  InterpolateDiscrete,
  Matrix4,
  type Object3D,
  Quaternion,
  type SkinnedMesh,
  Vector3,
} from 'three';

/** Where a node is relative to its parent: moved by t, turned by r, scaled by s (applied in the order scale, turn, move). */
export interface NodeTransform {
  readonly t: Vector3;
  readonly r: Quaternion;
  readonly s: Vector3;
}

export function nodeTransform(
  t = new Vector3(),
  r = new Quaternion(),
  s = new Vector3(1, 1, 1),
): NodeTransform {
  return { t, r, s };
}

export function copyTransform(to: NodeTransform, from: NodeTransform): void {
  to.t.copy(from.t);
  to.r.copy(from.r);
  to.s.copy(from.s);
}

/** Transforms like `rest`, copied (rcssmonitor's `local = model.rest`). */
export function restCopy(rest: readonly NodeTransform[]): NodeTransform[] {
  return rest.map((n) => nodeTransform(n.t.clone(), n.r.clone(), n.s.clone()));
}

/** The keys of a node's translation (3 numbers a key), rotation (4: x, y, z, w) or scale (3). */
export interface Channel {
  /** Seconds, ascending. */
  readonly times: ArrayLike<number>;
  readonly values: ArrayLike<number>;
  /** Held until the next key, not interpolated. */
  readonly step: boolean;
}

export interface NodeChannels {
  t?: Channel;
  r?: Channel;
  s?: Channel;
}

export interface Clip {
  readonly name: string;
  /** Seconds. */
  readonly duration: number;
  /** By node index; undefined: the clip does not move the node. */
  readonly nodes: readonly (NodeChannels | undefined)[];
}

/** A skeleton and its clips (rcssmonitor's GltfModel, without the mesh). */
export interface SkeletonModel {
  /** By node index. */
  readonly names: readonly string[];
  /** By node index, -1 at a root. */
  readonly parent: readonly number[];
  /** By node index: the transforms in the file. */
  readonly rest: readonly NodeTransform[];
  /** Node indices, parents before their children. */
  readonly order: readonly number[];
  readonly clips: readonly Clip[];
  /** The lowest and highest points of the skinned mesh at rest (m); 0 without a mesh. */
  readonly minY: number;
  readonly maxY: number;
  /** A motion capture (a BVH file): its root placed in the room it was taken in (settleCapture()). */
  readonly capture?: boolean;
}

/** The height of the skinned mesh at rest (m). */
export function modelHeight(model: SkeletonModel): number {
  return model.maxY - model.minY;
}

export function nodeIndex(model: SkeletonModel, name: string): number {
  return model.names.indexOf(name);
}

export function clipIndex(model: SkeletonModel, name: string): number {
  return model.clips.findIndex((c) => c.name === name);
}

/**
 * The value of a channel at a time, n numbers a key: linear between the
 * keys (a rotation's a normalized linear mix, the shorter way), held for a
 * step channel, and the end keys outside them (rcssmonitor's
 * sample_channel()).
 */
export function sampleChannel(c: Channel, time: number, n: number, out: number[]): void {
  const ts = c.times;
  const count = ts.length;
  const v = c.values;
  if (count === 1 || time <= (ts[0] ?? 0)) {
    for (let k = 0; k < n; ++k) out[k] = v[k] ?? 0;
    return;
  }
  if (time >= (ts[count - 1] ?? 0)) {
    for (let k = 0; k < n; ++k) out[k] = v[(count - 1) * n + k] ?? 0;
    return;
  }
  // ts[i - 1] <= time < ts[i] (the first key after time)
  let lo = 0;
  let hi = count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((ts[mid] ?? 0) <= time) lo = mid + 1;
    else hi = mid;
  }
  const i = lo;
  const a = (i - 1) * n;
  if (c.step) {
    for (let k = 0; k < n; ++k) out[k] = v[a + k] ?? 0;
    return;
  }
  const b = i * n;
  const t0 = ts[i - 1] ?? 0;
  const u = (time - t0) / ((ts[i] ?? 0) - t0);
  if (n === 4) {
    let dot = 0;
    for (let k = 0; k < 4; ++k) dot += (v[a + k] ?? 0) * (v[b + k] ?? 0);
    const sign = dot < 0 ? -1 : 1;
    let length = 0;
    for (let k = 0; k < 4; ++k) {
      const x = v[a + k] ?? 0;
      out[k] = x + (sign * (v[b + k] ?? 0) - x) * u;
      length += (out[k] ?? 0) * (out[k] ?? 0);
    }
    length = Math.sqrt(length);
    for (let k = 0; k < 4; ++k) out[k] = (out[k] ?? 0) / length;
    return;
  }
  for (let k = 0; k < n; ++k) {
    const x = v[a + k] ?? 0;
    out[k] = x + ((v[b + k] ?? 0) - x) * u;
  }
}

const sampled = [0, 0, 0, 0];

/**
 * The transforms of the nodes in a clip at a time, looped by its duration
 * (rcssmonitor's GltfModel::sample()). A node without keys in the clip
 * keeps what `local` has, so start it from rest.
 */
export function sampleClip(clip: Clip, time: number, local: NodeTransform[]): void {
  const d = clip.duration;
  const t = d > 0 ? ((time % d) + d) % d : 0;
  const n = Math.min(clip.nodes.length, local.length);
  for (let i = 0; i < n; ++i) {
    const nc = clip.nodes[i];
    const node = local[i];
    if (!nc || !node) continue;
    if (nc.t) {
      sampleChannel(nc.t, t, 3, sampled);
      node.t.set(sampled[0] ?? 0, sampled[1] ?? 0, sampled[2] ?? 0);
    }
    if (nc.r) {
      sampleChannel(nc.r, t, 4, sampled);
      node.r.set(sampled[0] ?? 0, sampled[1] ?? 0, sampled[2] ?? 0, sampled[3] ?? 1);
    }
    if (nc.s) {
      sampleChannel(nc.s, t, 3, sampled);
      node.s.set(sampled[0] ?? 1, sampled[1] ?? 1, sampled[2] ?? 1);
    }
  }
}

/** A node's transform as a matrix (scale, turn, move). */
export function transformMatrix(n: NodeTransform, out: Matrix4): Matrix4 {
  return out.compose(n.t, n.r, n.s);
}

const nodeMatrix = new Matrix4();

/** The transforms of the nodes in the model, through their parents (rcssmonitor's GltfModel::globals()). */
export function globals(
  model: SkeletonModel,
  local: readonly NodeTransform[],
  out: Matrix4[],
): Matrix4[] {
  while (out.length < model.rest.length) out.push(new Matrix4());
  for (const i of model.order) {
    const node = local[i] ?? model.rest[i];
    const g = out[i];
    if (!node || !g) continue;
    transformMatrix(node, nodeMatrix);
    const p = model.parent[i] ?? -1;
    const pg = p >= 0 ? out[p] : undefined;
    if (pg) g.multiplyMatrices(pg, nodeMatrix);
    else g.copy(nodeMatrix);
  }
  return out;
}

/** Where a node is in the model (the translation of its global matrix). */
export function positionOf(global: readonly Matrix4[], node: number, out = new Vector3()): Vector3 {
  const g = global[node];
  return g ? out.setFromMatrixPosition(g) : out.set(0, 0, 0);
}

/**
 * The skeleton and the clips of a model that GLTFLoader loaded: every node
 * under `scene` (the scene itself not), its parent, and its transform as
 * loaded (the rest); the keys of each clip by node; the lowest and the
 * highest points of the skinned meshes at rest. Call it before the model
 * is posed.
 */
export function modelOf(scene: Object3D, animations: readonly AnimationClip[]): SkeletonModel {
  const objects: Object3D[] = [];
  const parent: number[] = [];
  const at = new Map<Object3D, number>();
  scene.traverse((o) => {
    if (o === scene) return;
    at.set(o, objects.length);
    objects.push(o);
    parent.push(o.parent && o.parent !== scene ? (at.get(o.parent) ?? -1) : -1);
  });
  const names = objects.map((o) => o.name);
  const rest = objects.map((o) =>
    nodeTransform(o.position.clone(), o.quaternion.clone(), o.scale.clone()),
  );
  const order = objects.map((_, i) => i); // traverse visits parents first

  const byName = new Map<string, number>();
  names.forEach((n, i) => {
    if (!byName.has(n)) byName.set(n, i);
  });
  const clips: Clip[] = animations.map((a) => {
    const nodes: (NodeChannels | undefined)[] = [];
    for (const track of a.tracks) {
      const dot = track.name.lastIndexOf('.');
      const node = byName.get(track.name.slice(0, dot));
      const property = track.name.slice(dot + 1);
      if (node === undefined) continue;
      const channels = (nodes[node] ??= {});
      const channel = channelOf(track);
      if (property === 'position') channels.t = channel;
      else if (property === 'quaternion') channels.r = channel;
      else if (property === 'scale') channels.s = channel;
    }
    return { name: a.name, duration: a.duration, nodes };
  });

  // The skinned vertices at rest, in the scene (the model).
  scene.updateMatrixWorld(true);
  let minY = Infinity;
  let maxY = -Infinity;
  const v = new Vector3();
  scene.traverse((o) => {
    const mesh = o as SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    mesh.skeleton.update();
    const position = mesh.geometry.getAttribute('position');
    if (!position) return;
    for (let i = 0; i < position.count; ++i) {
      mesh.getVertexPosition(i, v);
      v.applyMatrix4(mesh.matrixWorld);
      minY = Math.min(minY, v.y);
      maxY = Math.max(maxY, v.y);
    }
  });
  if (minY > maxY) minY = maxY = 0; // a skeleton of clips
  return { names, parent, rest, order, clips, minY, maxY };
}

function channelOf(track: KeyframeTrack): Channel {
  return {
    times: track.times,
    values: track.values,
    step: track.getInterpolation() === InterpolateDiscrete,
  };
}
