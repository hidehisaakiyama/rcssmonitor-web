// The human figures: a rigged glTF model (the CC0 Quaternius Mannequin,
// models/README.md), posed by figure-motion.ts. Each player has a copy of
// the model; every time it is drawn, its nodes take the transforms that
// the motion makes from the log (docs/plan/2026-12-05-00_figure-motion.md
// 4.1): the clips' keys read as rcssmonitor reads them, through the
// humanoid layer, without three.js's AnimationMixer, and the actions
// (figure-actions.ts) over them. So a frame shows the same however it is
// reached, and stepping back walks back. The clips of walking and jogging
// backward and sideways are BVH files (100STYLE), read and put on the
// Mannequin's skeleton when the figures load (4.3); those of the slide and
// getting up are in Actions.glb, a skeleton of the Mannequin's bones
// loaded with it (4.4).
// The jersey material is copied for each player, in its color. A figure is
// as tall as figureHeight() says (FigureInput.height).
import {
  Box3,
  Group,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type Material,
  type Mesh,
  type Object3D,
  type SkinnedMesh,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { MAX_PLAYER } from '../../../core/constants';
import { type ActionContext, readActions } from './figure-actions';
import {
  type FigureInstance,
  type FigureMotionModel,
  localPose,
  MANNEQUIN_CLIPS,
  modelMatrix,
  type MotionClips,
  motionOf,
  weightsOf,
} from './figure-motion';
import type { FigureInput, Figures, FigureState, FigureTime } from './figures';
import { gaitTableOf, STILL } from './gait-table';
import { boneBox } from './head-center';
import { HumanBone, HumanoidRig, quaterniusBoneNames } from './humanoid';
import { modelOf, type NodeTransform, type SkeletonModel } from './skeleton';
import actionsUrl from './models/Actions.glb?url';
import jogBackBvh from './models/JogBack.bvh?raw';
import jogLeftBvh from './models/JogLeft.bvh?raw';
import mannequinUrl from './models/Mannequin.glb?url';
import walkBackBvh from './models/WalkBack.bvh?raw';
import walkRightBvh from './models/WalkRight.bvh?raw';

/** What a model offers, by name. */
export interface ModelRig {
  readonly url: string;
  readonly clips: MotionClips;
  /** The other model files of the clips (MotionClips' ModelClip), by name: their URLs. */
  readonly files?: Readonly<Record<string, string>>;
  /** The materials painted in the jersey color. */
  readonly jersey: readonly string[];
}

/**
 * Quaternius' Mannequin (Universal Animation Library), an Unreal-like rig,
 * with the clips of walking and jogging backward and sideways of the
 * 100STYLE dataset (the other sides mirrored), and of the slide and
 * getting up of the Universal Animation Library 2 (Actions.glb), as
 * rcssmonitor's figure.json bundles them.
 */
export const MANNEQUIN: ModelRig = {
  url: mannequinUrl,
  clips: {
    ...MANNEQUIN_CLIPS,
    walkBack: { name: 'WalkBack.bvh', text: walkBackBvh },
    jogBack: { name: 'JogBack.bvh', text: jogBackBvh },
    walkRight: { name: 'WalkRight.bvh', text: walkRightBvh },
    jogLeft: { name: 'JogLeft.bvh', text: jogLeftBvh },
    tackle: { file: 'Actions.glb', clip: 'Slide_Start' },
    tackleUp: { file: 'Actions.glb', clip: 'Slide_Exit' },
    getUp: { file: 'Actions.glb', clip: 'LayToIdle' },
  },
  files: { 'Actions.glb': actionsUrl },
  jersey: ['M_Main'],
};

/** One player's copy of the model. */
interface Figure {
  readonly root: Object3D;
  /** By node index of the motion's model. */
  readonly nodes: readonly Object3D[];
  readonly jersey: MeshStandardMaterial[];
}

export class GltfFigures implements Figures {
  readonly group = new Group();
  private figures: Figure[] = [];
  private motion: FigureMotionModel | null = null;
  /** The center of the head in the head bone's space (head-center.ts), or null. */
  private headCenterInBone: Vector3 | null = null;
  private ready = false;
  private failed = '';
  private state: FigureState = {
    model: 'figure',
    ready: false,
    drawn: 0,
    kicks: 0,
    tackles: 0,
    catches: 0,
    fouled: 0,
    knees: [],
    heads: [],
  };
  private readonly place = new Matrix4();

  constructor(
    private readonly rig: ModelRig = MANNEQUIN,
    private readonly onReady: () => void = () => {},
  ) {
    // the model, and the other files of its clips (skeletons with clips)
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const files = Object.entries(rig.files ?? {});
    void Promise.all([loader.loadAsync(rig.url), ...files.map(([, url]) => loader.loadAsync(url))])
      .then(([gltf, ...others]) => {
        const models = new Map<string, SkeletonModel>();
        others.forEach((o, i) => {
          const name = files[i]?.[0];
          if (name !== undefined) models.set(name, modelOf(o.scene, o.animations));
        });
        this.build(gltf, models);
      })
      .catch((e: unknown) => {
        this.failed = e instanceof Error ? e.message : String(e);
      });
  }

  update(players: readonly FigureInput[], time: FigureTime): void {
    const m = this.motion;
    if (!this.ready || !m) {
      return;
    }
    const counts = { kicks: 0, tackles: 0, catches: 0, fouled: 0 };
    const drawn = new Set<number>();
    const table = time.store ? gaitTableOf(time.store, m.strides, time.step) : null;
    const seconds = (time.frameIndex + time.alpha) * time.step;
    const context: ActionContext = {
      catchBanCycle: time.catchCycles,
      goalWidth: time.goalWidth,
      ballRadius: time.ballRadius,
      flight: time.flight,
    };
    for (const input of players) {
      const f = this.figures[input.index];
      if (!f) {
        continue;
      }
      drawn.add(input.index);
      const p = input.player;
      const motion =
        table?.motion(input.index, time.frameIndex, time.next !== undefined, time.alpha) ?? STILL;
      // What it does besides walking, from the frames around (figure-actions.ts).
      const actions = readActions(
        time.store,
        input.index,
        time.frameIndex,
        time.next !== undefined,
        time.alpha,
        p,
        context,
      );
      const figure: FigureInstance = {
        index: input.index,
        x: p.x,
        y: p.y,
        body: p.body,
        height: input.height,
        motion,
        actions,
      };
      // Counted while their poses count (rcssmonitor's View3DState).
      const w = weightsOf(actions);
      counts.kicks += w.kick > 0 ? 1 : 0;
      counts.tackles += w.tackle > 0 ? 1 : 0;
      counts.fouled += w.fouled > 0 ? 1 : 0;
      counts.catches += w.caught > 0 ? 1 : 0;
      const local = localPose(m, figure, seconds);
      this.put(f, local);
      f.root.matrix.copy(modelMatrix(m, figure, this.place));
      f.root.matrixWorldNeedsUpdate = true;
      f.root.visible = true;
      for (const mat of f.jersey) {
        mat.color.copy(input.color);
      }
      f.root.updateMatrixWorld(true);
    }
    this.figures.forEach((f, i) => {
      f.root.visible = drawn.has(i);
    });
    this.state = {
      model: 'figure',
      ready: true,
      drawn: drawn.size,
      ...counts,
      knees: [],
      heads: [],
    };
  }

  /** The nodes of a figure as the motion has them. */
  private put(f: Figure, local: readonly NodeTransform[]): void {
    f.nodes.forEach((o, i) => {
      const n = local[i];
      if (n) {
        o.position.copy(n.t);
        o.quaternion.copy(n.r);
        o.scale.copy(n.s);
      }
    });
  }

  inspect(): FigureState {
    const m = this.motion;
    const at = new Vector3();
    const round = (v: number) => Math.round(v * 1e4) / 1e4;
    const bone = (f: Figure, role: HumanBone) => (m ? f.nodes[m.rig.node(role)] : undefined);
    const knees = this.figures.map((f) => {
      const knee = bone(f, HumanBone.LeftLowerLeg);
      if (!f.root.visible || !knee) {
        return null;
      }
      knee.getWorldPosition(at);
      return { x: round(at.x), y: round(at.y), z: round(at.z) };
    });
    const q = new Quaternion();
    const heads = this.figures.map((f) => {
      const head = bone(f, HumanBone.Head);
      if (!f.root.visible || !head) {
        return null;
      }
      head.getWorldQuaternion(q);
      return [q.x, q.y, q.z, q.w].map(round);
    });
    return { ...this.state, knees, heads };
  }

  /** Why the model did not load, if it did not. */
  get error(): string {
    return this.failed;
  }

  /**
   * Where the center of a drawn figure's head is (world X, Y, Z), as its
   * head bone is turned now; null where the player is not drawn as a figure.
   */
  headCenter(index: number): { x: number; y: number; z: number } | null {
    const f = this.figures[index];
    const m = this.motion;
    const head = m ? f?.nodes[m.rig.node(HumanBone.Head)] : undefined;
    if (!f?.root.visible || !head || !this.headCenterInBone) {
      return null;
    }
    head.updateWorldMatrix(true, false);
    const at = this.headCenterInBone.clone().applyMatrix4(head.matrixWorld);
    return { x: at.x, y: at.y, z: at.z };
  }

  /**
   * The center of the head in the head bone's space, from the skinned
   * meshes in their bind pose: of the box around the vertices the head bone
   * moves in all of them (the model's body and its joints are two).
   */
  private findHeadCenter(scene: Object3D, headName: string): Vector3 | null {
    const box = new Box3();
    scene.traverse((o) => {
      const mesh = o as SkinnedMesh;
      if (!mesh.isSkinnedMesh) {
        return;
      }
      const bone = mesh.skeleton.bones.findIndex((b) => b.name === headName);
      const inverse = mesh.skeleton.boneInverses[bone];
      const g = mesh.geometry;
      const position = g.getAttribute('position');
      const index = g.getAttribute('skinIndex');
      const weight = g.getAttribute('skinWeight');
      if (bone < 0 || !inverse || !position || !index || !weight) {
        return;
      }
      // Through the accessors: the model's attributes may be quantized.
      const n = position.count;
      const p = new Float32Array(n * 3);
      const si = new Float32Array(n * 4);
      const sw = new Float32Array(n * 4);
      for (let i = 0; i < n; ++i) {
        for (let k = 0; k < 3; ++k) {
          p[i * 3 + k] = position.getComponent(i, k);
        }
        for (let k = 0; k < 4; ++k) {
          si[i * 4 + k] = index.getComponent(i, k);
          sw[i * 4 + k] = weight.getComponent(i, k);
        }
      }
      boneBox(p, si, sw, bone, inverse.clone().multiply(mesh.bindMatrix), box);
    });
    return box.isEmpty() ? null : box.getCenter(new Vector3());
  }

  dispose(): void {
    for (const f of this.figures) {
      for (const m of f.jersey) {
        m.dispose();
      }
    }
    this.figures = [];
  }

  private build(gltf: GLTF, files: ReadonlyMap<string, SkeletonModel>): void {
    try {
      const model = modelOf(gltf.scene, gltf.animations);
      const rig = new HumanoidRig(model, quaterniusBoneNames());
      this.motion = motionOf(model, rig, this.rig.clips, files);
      this.headCenterInBone = this.findHeadCenter(
        gltf.scene,
        model.names[rig.node(HumanBone.Head)] ?? '',
      );
    } catch (e: unknown) {
      this.failed = e instanceof Error ? e.message : String(e);
      return;
    }
    for (let i = 0; i < 2 * MAX_PLAYER; ++i) {
      const root = clone(gltf.scene);
      root.matrixAutoUpdate = false;
      root.visible = false;
      const jersey: MeshStandardMaterial[] = [];
      const nodes: Object3D[] = [];
      root.traverse((o) => {
        if (o !== root) {
          nodes.push(o); // in the order of modelOf()
        }
        const mesh = o as Mesh;
        if (!mesh.isMesh) {
          return;
        }
        mesh.frustumCulled = false; // the posed bounds are not the bind pose's
        mesh.castShadow = true;
        const swap = (m: Material) => {
          if (this.rig.jersey.includes(m.name) && m instanceof MeshStandardMaterial) {
            const own = m.clone();
            jersey.push(own);
            return own;
          }
          return m;
        };
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map(swap)
          : swap(mesh.material);
      });
      this.figures.push({ root, nodes, jersey });
      this.group.add(root);
    }
    this.ready = true;
    this.onReady();
  }
}
