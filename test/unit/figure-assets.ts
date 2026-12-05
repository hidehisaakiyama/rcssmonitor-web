// The figures' bundled model for the unit tests, read as the 3D view reads
// it (GLTFLoader with the meshopt decoder), once.
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  type FigureMotionModel,
  MANNEQUIN_CLIPS,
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

/** The Mannequin's motion: its rig, its idle clip and its clips of walking and running. */
export async function loadMotion(): Promise<FigureMotionModel> {
  const model = await loadMannequin();
  return motionOf(model, new HumanoidRig(model, quaterniusBoneNames()), MANNEQUIN_CLIPS);
}
