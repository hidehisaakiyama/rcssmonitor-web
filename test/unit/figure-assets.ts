// The figures' bundled model for the unit tests, read as the 3D view reads
// it (GLTFLoader with the meshopt decoder), once.
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  type ClipFile,
  type FigureMotionModel,
  MANNEQUIN_CLIPS,
  type MotionClips,
  motionOf,
} from '../../src/view/render3d/figures/figure-motion';
import { HumanoidRig, quaterniusBoneNames } from '../../src/view/render3d/figures/humanoid';
import { modelOf, type SkeletonModel } from '../../src/view/render3d/figures/skeleton';

/** An element that must be there (the test fails if not). */
export function must<T>(value: T | undefined | null, what = 'a value'): T {
  if (value === undefined || value === null) {
    throw new Error(`no ${what}`);
  }
  return value;
}

let mannequin: Promise<SkeletonModel> | null = null;

/** The Mannequin's skeleton and clips (src/view/render3d/figures/models/Mannequin.glb). */
export function loadMannequin(): Promise<SkeletonModel> {
  mannequin ??= (async () => {
    const buf = readFileSync('src/view/render3d/figures/models/Mannequin.glb');
    const data = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    await MeshoptDecoder.ready;
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '');
    return modelOf(gltf.scene, gltf.animations);
  })();
  return mannequin;
}

/**
 * The Mannequin's motion with its forward clips only (the classic way, as
 * rcssmonitor's test_figures_3d forwardOnly()): its rig, its idle clip and
 * its clips of walking and running.
 */
export async function loadMotion(): Promise<FigureMotionModel> {
  const model = await loadMannequin();
  return motionOf(model, new HumanoidRig(model, quaterniusBoneNames()), MANNEQUIN_CLIPS);
}

const MODELS = 'src/view/render3d/figures/models';

/** A bundled BVH file (src/view/render3d/figures/models/). */
export function bundledBvh(name: string): ClipFile {
  return { name, text: readFileSync(`${MODELS}/${name}`, 'utf8') };
}

/** The clips that the 3D view gives the Mannequin (gltf.ts MANNEQUIN): with walking and jogging backward and sideways. */
export function bundledClips(): MotionClips {
  return {
    ...MANNEQUIN_CLIPS,
    walkBack: bundledBvh('WalkBack.bvh'),
    jogBack: bundledBvh('JogBack.bvh'),
    walkRight: bundledBvh('WalkRight.bvh'),
    jogLeft: bundledBvh('JogLeft.bvh'),
  };
}

let ways: Promise<FigureMotionModel> | null = null;

/** The Mannequin's motion as the 3D view makes it: with the clips of walking and jogging backward and sideways, once. */
export function loadWaysMotion(): Promise<FigureMotionModel> {
  ways ??= (async () => {
    const model = await loadMannequin();
    return motionOf(model, new HumanoidRig(model, quaterniusBoneNames()), bundledClips());
  })();
  return ways;
}
