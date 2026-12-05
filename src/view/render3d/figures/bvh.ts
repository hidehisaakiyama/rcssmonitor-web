// A BVH file (motion capture) read as a skeleton and one clip
// (docs/plan/2026-12-05-00_figure-motion.md 4.3, D4): rcssmonitor's
// BvhModel (src/view3d/bvh_model). The bundled clips of walking and
// jogging backward and sideways are BVH files of the 100STYLE dataset;
// they are read when the figures load, settled from the room they were
// taken in (humanoid.ts settleCapture()) and put on the Mannequin's
// skeleton (retargetClip()), as rcssmonitor does.
//
// ROOT and JOINT are bones; an End Site is a bone `<joint>_End`. The rest
// is where the OFFSETs put the bones, not turned. The motion is one clip
// (named as the file without its extension), a key a frame: the rotation
// channels composed in the order written (Zrotation Xrotation Yrotation
// is R = Rz Rx Ry, as Blender reads it), a position channel in the place
// of the OFFSET. A motion cut short keeps its whole frames.
import { Quaternion, Vector3 } from 'three';
import { DEG2RAD } from '../../../core/geometry';
import {
  type Clip,
  type NodeChannels,
  nodeTransform,
  type NodeTransform,
  type SkeletonModel,
} from './skeleton';

/** A node's channel in a frame of the motion. */
enum Channel {
  XPosition,
  YPosition,
  ZPosition,
  XRotation,
  YRotation,
  ZRotation,
}

const CHANNELS: Readonly<Record<string, Channel>> = {
  xposition: Channel.XPosition,
  yposition: Channel.YPosition,
  zposition: Channel.ZPosition,
  xrotation: Channel.XRotation,
  yrotation: Channel.YRotation,
  zrotation: Channel.ZRotation,
};

/** A ROOT or a JOINT: its node, and its channels (the values of a frame from `first` on). */
interface Joint {
  readonly node: number;
  channels: Channel[];
  first: number;
}

/** The text without a byte order mark at its start. */
function withoutBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Whether the data looks like a BVH file: HIERARCHY first (after a byte order mark or white space), or a .bvh name. */
export function isBvh(text: string, name = ''): boolean {
  return /^\s*HIERARCHY/.test(withoutBom(text)) || /\.bvh$/i.test(name);
}

/**
 * Read a BVH file.
 * @param text the file
 * @param name its name, for the clip's (without the extension)
 * @returns the skeleton and its clip (none without a motion); `capture`:
 *   its root is placed in the room it was taken in
 * @throws why it cannot be read
 */
export function readBvh(text: string, name = ''): SkeletonModel {
  const words = withoutBom(text)
    .split(/\s+/)
    .filter((w) => w !== '');
  let at = 0;
  const next = () => words[at++] ?? '';
  const number = () => {
    const w = next();
    const v = Number(w);
    return w !== '' && Number.isFinite(v) ? v : null;
  };

  const names: string[] = [];
  const parent: number[] = [];
  const rest: NodeTransform[] = [];
  const taken = new Set<string>();
  const joints: Joint[] = [];
  let channelCount = 0;

  /** A node (at its parent's place until its OFFSET), of a name not taken yet. */
  const addNode = (wanted: string, up: number) => {
    let n = wanted;
    if (taken.has(n)) {
      let k = 2;
      while (taken.has(`${wanted}.${k}`)) ++k;
      n = `${wanted}.${k}`;
    }
    taken.add(n);
    names.push(n);
    parent.push(up);
    rest.push(nodeTransform());
    return names.length - 1;
  };
  const offset = (node: number) => {
    const x = number();
    const y = number();
    const z = number();
    if (x === null || y === null || z === null) {
      throw new Error(`a broken OFFSET at ${names[node]}`);
    }
    rest[node]?.t.set(x, y, z);
  };
  /** A ROOT or a JOINT whose name is next, and all under it. */
  const joint = (up: number): void => {
    const n = next();
    if (n === '' || n === '{') throw new Error('a joint without a name');
    const node = addNode(n, up);
    if (next() !== '{') throw new Error(`no { after the joint ${names[node]}`);
    const me: Joint = { node, channels: [], first: 0 };
    joints.push(me);
    for (;;) {
      const w = next();
      if (w === '}') return;
      if (w === 'OFFSET') {
        offset(node);
      } else if (w === 'CHANNELS') {
        const c = number();
        if (c === null || c < 0 || c > 6 || c !== Math.trunc(c)) {
          throw new Error(`a wrong number of channels at ${names[node]}`);
        }
        me.first = channelCount;
        me.channels = [];
        for (let k = 0; k < c; ++k) {
          const ch = CHANNELS[next().toLowerCase()];
          if (ch === undefined) throw new Error(`an unknown channel at ${names[node]}`);
          me.channels.push(ch);
        }
        channelCount += c;
      } else if (w === 'JOINT') {
        joint(node);
      } else if (w === 'End') {
        if (next() !== 'Site' || next() !== '{')
          throw new Error(`a broken End Site at ${names[node]}`);
        const end = addNode(`${names[node]}_End`, node);
        if (next() !== 'OFFSET') throw new Error(`a broken End Site at ${names[node]}`);
        offset(end);
        if (next() !== '}') throw new Error(`a broken End Site at ${names[node]}`);
      } else if (w === '') {
        throw new Error('the hierarchy is cut short');
      } else {
        throw new Error(`"${w}" in the joint ${names[node]}`);
      }
    }
  };

  if (next() !== 'HIERARCHY') throw new Error('not a BVH file (no HIERARCHY)');
  // the skeleton: one root or more
  let w = next();
  if (w !== 'ROOT') throw new Error('no ROOT in the hierarchy');
  while (w === 'ROOT') {
    joint(-1);
    w = next();
  }
  if (w !== 'MOTION') throw new Error('no MOTION after the hierarchy');
  // the motion: Frames: n, Frame Time: s, then a line a frame
  if (next() !== 'Frames:') throw new Error('no number of frames');
  const frames = number();
  if (frames === null || frames < 0) throw new Error('no number of frames');
  if (next() !== 'Frame' || next() !== 'Time:') throw new Error('no frame time');
  const frameTime = number();
  if (frameTime === null) throw new Error('no frame time');
  if (frames > 0 && frameTime <= 0) throw new Error('a frame time not above 0');
  // the frames whole (a file cut short keeps those it has)
  const values: number[] = [];
  let whole = 0;
  const row: number[] = [];
  while (whole < Math.trunc(frames)) {
    let ok = true;
    for (let c = 0; c < channelCount && ok; ++c) {
      const v = number();
      if (v === null) ok = false;
      else row[c] = v;
    }
    if (!ok) break;
    values.push(...row.slice(0, channelCount));
    ++whole;
  }
  const order = names.map((_, i) => i); // read parents first
  const model = {
    names,
    parent,
    rest,
    order,
    clips: [] as Clip[],
    minY: 0,
    maxY: 0,
    capture: true,
  };
  if (whole === 0) return model; // a skeleton without a motion

  // the clip: a key a frame for each joint with channels
  const nodes: (NodeChannels | undefined)[] = [];
  const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
  const turn = new Quaternion();
  for (const j of joints) {
    const turns = j.channels.some((c) => c >= Channel.XRotation);
    const moves = j.channels.some((c) => c <= Channel.ZPosition);
    if (!turns && !moves) continue;
    const times: number[] = [];
    const rv: number[] = [];
    const tv: number[] = [];
    const base = rest[j.node]?.t ?? new Vector3();
    for (let f = 0; f < whole; ++f) {
      const r = new Quaternion();
      const t = base.clone(); // a position channel takes the OFFSET's place
      j.channels.forEach((c, k) => {
        const v = values[f * channelCount + j.first + k] ?? 0;
        if (c === Channel.XPosition) t.x = v;
        else if (c === Channel.YPosition) t.y = v;
        else if (c === Channel.ZPosition) t.z = v;
        else r.multiply(turn.setFromAxisAngle(axes[c - Channel.XRotation] as Vector3, v * DEG2RAD));
      });
      times.push(frameTime * f);
      if (turns) {
        r.normalize();
        rv.push(r.x, r.y, r.z, r.w);
      }
      if (moves) tv.push(t.x, t.y, t.z);
    }
    nodes[j.node] = {
      ...(turns ? { r: { times, values: rv, step: false } } : {}),
      ...(moves ? { t: { times, values: tv, step: false } } : {}),
    };
  }
  const base = name.replace(/^.*[/\\]/, '').replace(/\.[^.]*$/, '');
  model.clips.push({
    name: name === '' ? 'motion' : base,
    duration: frameTime * (whole - 1),
    nodes,
  });
  return model;
}
