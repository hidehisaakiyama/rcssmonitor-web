// The figures' bundled models and clips for the unit tests, read as the 3D
// view reads them (GLTFLoader with the meshopt decoder), once.
import { readFileSync } from 'node:fs';
import type { Object3D } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  type ClipFile,
  type FigureBody,
  type FigureMotionModel,
  loadBody,
  MANNEQUIN_CLIPS,
  type MotionClips,
  motionOf,
} from '../../src/view/render3d/figures/figure-motion';
import { type BodySpec, HUMAN_BODIES } from '../../src/view/render3d/figures/figure-packs';
import { HumanoidRig, quaterniusBoneNames } from '../../src/view/render3d/figures/humanoid';
import { modelOf, type SkeletonModel } from '../../src/view/render3d/figures/skeleton';

/** An element that must be there (the test fails if not). */
export function must<T>(value: T | undefined | null, what = 'a value'): T {
  if (value === undefined || value === null) {
    throw new Error(`no ${what}`);
  }
  return value;
}

const MODELS = 'src/view/render3d/figures/models';

/** A bundled glTF file (src/view/render3d/figures/models/), as the 3D view loads it. */
async function parseGlb(name: string): Promise<GLTF> {
  const buf = readFileSync(`${MODELS}/${name}`);
  const data = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  await MeshoptDecoder.ready;
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '');
}

/** A bundled glTF file's skeleton and clips. */
async function loadGlb(name: string): Promise<SkeletonModel> {
  const gltf = await parseGlb(name);
  return modelOf(gltf.scene, gltf.animations);
}

let mannequin: Promise<SkeletonModel> | null = null;
let actions: Promise<SkeletonModel> | null = null;

/** The Mannequin's skeleton and clips (Mannequin.glb). */
export function loadMannequin(): Promise<SkeletonModel> {
  mannequin ??= loadGlb('Mannequin.glb');
  return mannequin;
}

/** The skeleton and the clips of the actions (Actions.glb: the slide, getting up from it and from the ground). */
export function loadActions(): Promise<SkeletonModel> {
  actions ??= loadGlb('Actions.glb');
  return actions;
}

/**
 * The Mannequin's motion with its forward clips only (the classic way, as
 * rcssmonitor's test_figures_3d forwardOnly()): its rig, its idle clip and
 * its clips of walking and running; no clips of the actions.
 */
export async function loadMotion(): Promise<FigureMotionModel> {
  const model = await loadMannequin();
  return motionOf(model, new HumanoidRig(model, quaterniusBoneNames()), MANNEQUIN_CLIPS);
}

/** A bundled BVH file (src/view/render3d/figures/models/). */
export function bundledBvh(name: string): ClipFile {
  return { name, text: readFileSync(`${MODELS}/${name}`, 'utf8') };
}

/**
 * The clips that the 3D view gives the Mannequin (gltf.ts MANNEQUIN): with
 * walking and jogging backward and sideways, and the slide and getting up.
 */
export function bundledClips(): MotionClips {
  return {
    ...MANNEQUIN_CLIPS,
    walkBack: bundledBvh('WalkBack.bvh'),
    jogBack: bundledBvh('JogBack.bvh'),
    walkRight: bundledBvh('WalkRight.bvh'),
    jogLeft: bundledBvh('JogLeft.bvh'),
    tackle: { file: 'Actions.glb', clip: 'Slide_Start' },
    tackleUp: { file: 'Actions.glb', clip: 'Slide_Exit' },
    getUp: { file: 'Actions.glb', clip: 'LayToIdle' },
  };
}

/** A human body of the Human pack, read as the 3D view reads it (not posed). */
export interface LoadedHuman {
  readonly spec: BodySpec;
  readonly scene: Object3D;
  readonly model: SkeletonModel;
  readonly body: FigureBody;
}

let humans: Promise<LoadedHuman[]> | null = null;

/** The Human pack's bodies (a man's, a woman's) for the bundled motion, once. */
export function loadHumanBodies(): Promise<LoadedHuman[]> {
  humans ??= (async () => {
    const m = await loadBundledMotion();
    return Promise.all(
      HUMAN_BODIES.map(async (spec) => {
        const gltf = await parseGlb(must(spec.file, 'a model file'));
        const model = modelOf(gltf.scene, gltf.animations);
        return { spec, scene: gltf.scene, model, body: loadBody(m, model, quaterniusBoneNames()) };
      }),
    );
  })();
  return humans;
}

let bundled: Promise<FigureMotionModel> | null = null;

/**
 * The Mannequin's motion as the 3D view makes it (rcssmonitor's bundled
 * pack): with the clips of walking and jogging backward and sideways, and
 * of the slide and getting up; once.
 */
export function loadBundledMotion(): Promise<FigureMotionModel> {
  bundled ??= (async () => {
    const model = await loadMannequin();
    const files = new Map([['Actions.glb', await loadActions()]]);
    return motionOf(model, new HumanoidRig(model, quaterniusBoneNames()), bundledClips(), files);
  })();
  return bundled;
}
