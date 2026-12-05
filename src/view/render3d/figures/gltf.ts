// The human figures: rigged glTF models of a figure pack (rcssmonitor's
// FigurePack, as far as its two bundled packs go), posed by
// figure-motion.ts (docs/plan/2026-12-05-00_figure-motion.md 4.1-4.5).
//
// A pack has a motion, the CC0 Quaternius Mannequin with its clips
// (models/README.md): the clips' keys read as rcssmonitor reads them,
// through the humanoid layer, without three.js's AnimationMixer, and the
// actions (figure-actions.ts) over them, so that a frame shows the same
// however it is reached, and stepping back walks back. The clips of walking
// and jogging backward and sideways are BVH files (100STYLE), read and put
// on the Mannequin's skeleton when the figures load (4.3); those of the
// slide and getting up are in Actions.glb, a skeleton of the Mannequin's
// bones loaded with it (4.4).
//
// And bodies to draw: the Mannequin itself, all in the player's color but
// its joints; or the human bodies of the Universal Base Characters, a
// man's and a woman's (4.5), the motion's clips going onto them through
// the humanoid layer, each player in its own looks (figure-looks.ts: its
// body, its hairstyle, the colors of its skin and its hair). Each player
// has a copy of each body it may be drawn with, made when first needed;
// its materials are its own, in its colors. A figure is as tall as
// figureHeight() says (FigureInput.height).
import {
  Box3,
  Color,
  Group,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  type Skeleton,
  SRGBColorSpace,
  Vector3,
  type Material,
  type Mesh,
  type Object3D,
  type SkinnedMesh,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { MAX_PLAYER, Side } from '../../../core/constants';
import { bodyMeshes, bodyUniform, putUniformAttributes } from './body-skin';
import { paintUniform, type UniformPaint } from './figure-material';
import type { Cuts } from './figure-uniform';
import { type ActionContext, readActions } from './figure-actions';
import {
  blendLook,
  type FigureBodies,
  type FigureCast,
  type FigureLook,
  lookOf,
  type Rgb,
  standardLook,
} from './figure-looks';
import { bitOf, type BodySpec, castOf, HUMAN_BODIES, MANNEQUIN_BODIES } from './figure-packs';
import {
  type FigureBody,
  type FigureInstance,
  type FigureMotionModel,
  loadBody,
  localPose,
  MANNEQUIN_CLIPS,
  modelMatrix,
  type MotionClips,
  motionOf,
  weightsOf,
} from './figure-motion';
import type { FigureInput, FigureModel, Figures, FigureState, FigureTime } from './figures';
import { gaitTableOf, STILL } from './gait-table';
import { boneBox } from './head-center';
import { HumanBone, HumanoidRig, quaterniusBoneNames } from './humanoid';
import { modelOf, type NodeTransform, type SkeletonModel } from './skeleton';
import actionsUrl from './models/Actions.glb?url';
import femaleUrl from './models/BaseCharacterFemale.glb?url';
import maleUrl from './models/BaseCharacterMale.glb?url';
import jogBackBvh from './models/JogBack.bvh?raw';
import jogLeftBvh from './models/JogLeft.bvh?raw';
import mannequinUrl from './models/Mannequin.glb?url';
import walkBackBvh from './models/WalkBack.bvh?raw';
import walkRightBvh from './models/WalkRight.bvh?raw';

/** A motion: its model with the clips, by URL (rcssmonitor's FigureMotionSpec). */
export interface MotionSpec {
  readonly url: string;
  readonly clips: MotionClips;
  /** The other model files of the clips (MotionClips' ModelClip), by name: their URLs. */
  readonly files?: Readonly<Record<string, string>>;
}

/** A figure pack (rcssmonitor's FigurePack): its motion and its bodies (figure-packs.ts). */
export interface FigurePack {
  readonly model: FigureModel;
  readonly motion: MotionSpec;
  readonly bodies: readonly BodySpec[];
}

/** The bodies' model files (BodySpec.file): their URLs. */
const BODY_URLS: Readonly<Record<string, string>> = {
  'BaseCharacterMale.glb': maleUrl,
  'BaseCharacterFemale.glb': femaleUrl,
};

/**
 * Quaternius' Mannequin (Universal Animation Library), an Unreal-like rig,
 * with the clips of walking and jogging backward and sideways of the
 * 100STYLE dataset (the other sides mirrored), and of the slide and
 * getting up of the Universal Animation Library 2 (Actions.glb), as
 * rcssmonitor's figure.json bundles them.
 */
export const MANNEQUIN_MOTION: MotionSpec = {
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
};

/** The Mannequin pack (rcssmonitor's resources/figures/mannequin): the motion's model drawn, all in the player's color but its joints. */
export const MANNEQUIN: FigurePack = {
  model: 'mannequin',
  motion: MANNEQUIN_MOTION,
  bodies: MANNEQUIN_BODIES,
};

/**
 * The Human pack (rcssmonitor's resources/figures/human): men and women of
 * the Universal Base Characters, moved by the Mannequin's motion, each
 * player with its own body, hairstyle and colors.
 */
export const HUMAN: FigurePack = {
  model: 'human',
  motion: MANNEQUIN_MOTION,
  bodies: HUMAN_BODIES,
};

/** A body read: its model and roles for the motion, its scene to copy, the center of its head. */
interface LoadedBody {
  readonly spec: BodySpec;
  readonly body: FigureBody;
  readonly scene: Object3D;
  /** The center of the head in the head bone's space (head-center.ts), or null. */
  readonly headCenter: Vector3 | null;
  /** The uniform's planes and scalps, with a skin to paint (figure-uniform.ts). */
  readonly cuts: Cuts | null;
}

/** One player's copy of a body. */
interface Copy {
  readonly root: Object3D;
  /** By the body's node index. */
  readonly nodes: readonly Object3D[];
  readonly team: MeshStandardMaterial[];
  readonly hair: MeshStandardMaterial[];
  readonly uniform: MeshStandardMaterial[];
  /** The uniforms of the skin's materials (figure-material.ts). */
  readonly paints: UniformPaint[];
  /** The meshes worn by bits (the hairstyles, the extras). */
  readonly worn: readonly { readonly mesh: Object3D; readonly bit: number }[];
}

/** A player: its copies by body, and which is drawn. */
interface Player {
  readonly copies: (Copy | undefined)[];
  shown: number;
  look: FigureLook | null;
}

const sideChar = (side: Side) => (side === Side.Left ? 'l' : side === Side.Right ? 'r' : 'n');

/**
 * How a skeleton's binding differs from another's of the same bones: D such
 * that each of its inverse bind matrices is the other's times D (the meshes
 * of a body bound at other places: its hairstyles, its eyes); null if the
 * bones differ, or no one D does. A mesh bound to b can then be bound to a
 * with D times its bind matrix: the vertices skinned the same (three.js's
 * skinning: bone matrix x inverse bind x bind matrix).
 */
function bindOffset(a: Skeleton, b: Skeleton): Matrix4 | null {
  if (a.bones.length !== b.bones.length || !a.bones.every((bone, i) => bone === b.bones[i])) {
    return null;
  }
  const a0 = a.boneInverses[0];
  const b0 = b.boneInverses[0];
  if (!a0 || !b0) return null;
  const d = a0.clone().invert().multiply(b0);
  const check = new Matrix4();
  const ok = a.boneInverses.every((m, i) => {
    const n = b.boneInverses[i];
    if (!n) return false;
    check.multiplyMatrices(m, d);
    return check.elements.every((v, k) => Math.abs(v - (n.elements[k] ?? 0)) < 1e-4);
  });
  return ok ? d : null;
}
const rgb = (c: Rgb, out: Color) => out.setRGB(c[0], c[1], c[2], SRGBColorSpace);

export class GltfFigures implements Figures {
  readonly group = new Group();
  private players: Player[] = [];
  private motion: FigureMotionModel | null = null;
  private bodies: LoadedBody[] = [];
  private readonly cast: FigureCast;
  private choice: FigureBodies = 'mixed';
  private ready = false;
  private failed = '';
  /** The scenes loaded (their geometries and materials, freed by dispose()). */
  private loaded: Object3D[] = [];
  private disposed = false;
  private state: FigureState;
  private readonly place = new Matrix4();

  constructor(
    private readonly pack: FigurePack = MANNEQUIN,
    private readonly onReady: () => void = () => {},
  ) {
    this.cast = castOf(pack.bodies);
    this.state = {
      model: pack.model,
      ready: false,
      drawn: 0,
      kicks: 0,
      tackles: 0,
      catches: 0,
      fouled: 0,
      knees: [],
      heads: [],
      bodies: [],
    };
    // the motion's model, the other files of its clips (skeletons with
    // clips), and the bodies' models
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const files = Object.entries(pack.motion.files ?? {});
    const bodyUrls = pack.bodies.map((b) => (b.file ? (BODY_URLS[b.file] ?? null) : null));
    void Promise.all([
      loader.loadAsync(pack.motion.url),
      Promise.all(files.map(([, url]) => loader.loadAsync(url))),
      Promise.all(bodyUrls.map((url) => (url ? loader.loadAsync(url) : null))),
    ])
      .then(([gltf, others, bodies]) => {
        this.loaded = [gltf.scene, ...others.map((o) => o.scene)];
        for (const b of bodies) if (b) this.loaded.push(b.scene);
        if (this.disposed) {
          // another model chosen while these loaded: freed at once
          this.dispose();
          return;
        }
        const models = new Map<string, SkeletonModel>();
        others.forEach((o, i) => {
          const name = files[i]?.[0];
          if (name !== undefined) models.set(name, modelOf(o.scene, o.animations));
        });
        this.build(gltf, models, bodies);
      })
      .catch((e: unknown) => {
        this.failed = e instanceof Error ? e.message : String(e);
      });
  }

  setBodies(bodies: FigureBodies): void {
    this.choice = bodies;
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
    const standard = standardLook(this.choice, this.cast);
    for (const input of players) {
      const player = this.players[input.index];
      if (!player) {
        continue;
      }
      const p = input.player;
      // its looks, as far as the player camera's player knows who it is
      const own = lookOf(sideChar(p.side), p.unum, input.team, this.choice, this.cast);
      const look = blendLook(own, standard, input.certainty);
      const b = this.bodies[look.body] ?? this.bodies[0];
      const copy = b ? this.copyOf(player, look.body, b) : undefined;
      if (!b || !copy) {
        continue;
      }
      drawn.add(input.index);
      player.copies.forEach((c, k) => {
        if (c) c.root.visible = k === look.body;
      });
      player.shown = look.body;
      player.look = look;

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
      const local = localPose(m, figure, seconds, b.body);
      this.put(copy, local);
      copy.root.matrix.copy(modelMatrix(b.body, figure, this.place));
      copy.root.matrixWorldNeedsUpdate = true;
      this.paint(copy, input, look);
      copy.root.updateMatrixWorld(true);
    }
    this.players.forEach((player, i) => {
      if (!drawn.has(i)) {
        player.copies.forEach((c) => {
          if (c) c.root.visible = false;
        });
        player.look = null;
      }
    });
    this.state = {
      model: this.pack.model,
      ready: true,
      drawn: drawn.size,
      ...counts,
      knees: [],
      heads: [],
      bodies: [],
    };
  }

  /** A player's copy of a body, made when first needed. */
  private copyOf(player: Player, index: number, b: LoadedBody): Copy | undefined {
    let copy = player.copies[index];
    if (!copy) {
      copy = this.copy(b);
      player.copies[index] = copy;
      this.group.add(copy.root);
    }
    return copy;
  }

  /** Its materials in its colors, its hairstyles and extras as it wears them. */
  private paint(copy: Copy, input: FigureInput, look: FigureLook): void {
    for (const mat of copy.team) {
      mat.color.copy(input.color);
    }
    for (const mat of copy.hair) {
      rgb(look.hairColor, mat.color);
    }
    // the uniform: the shirt in the player's color, over its skin, the
    // scalp under the hairstyle worn in its hair's color
    for (const mat of copy.uniform) {
      mat.color.copy(input.color);
    }
    for (const p of copy.paints) {
      p.setSkin(look.skin);
      p.setHair(look.hairColor);
      p.setWorn(look.hair);
    }
    for (const w of copy.worn) {
      w.mesh.visible = (look.hair & w.bit) !== 0;
    }
  }

  /** The nodes of a copy as the pose has them. */
  private put(copy: Copy, local: readonly NodeTransform[]): void {
    copy.nodes.forEach((o, i) => {
      const n = local[i];
      if (n) {
        o.position.copy(n.t);
        o.quaternion.copy(n.r);
        o.scale.copy(n.s);
      }
    });
  }

  /** The copy of a player drawn now, and its body. */
  private shownOf(i: number): { copy: Copy; body: LoadedBody } | null {
    const player = this.players[i];
    const copy = player?.copies[player.shown];
    const body = player ? this.bodies[player.shown] : undefined;
    return copy?.root.visible && body ? { copy, body } : null;
  }

  inspect(): FigureState {
    const at = new Vector3();
    const round = (v: number) => Math.round(v * 1e4) / 1e4;
    const bone = (i: number, role: HumanBone) => {
      const s = this.shownOf(i);
      return s ? s.copy.nodes[s.body.body.rig.node(role)] : undefined;
    };
    const knees = this.players.map((_, i) => {
      const knee = bone(i, HumanBone.LeftLowerLeg);
      if (!knee) {
        return null;
      }
      knee.getWorldPosition(at);
      return { x: round(at.x), y: round(at.y), z: round(at.z) };
    });
    const q = new Quaternion();
    const heads = this.players.map((_, i) => {
      const head = bone(i, HumanBone.Head);
      if (!head) {
        return null;
      }
      head.getWorldQuaternion(q);
      return [q.x, q.y, q.z, q.w].map(round);
    });
    const bodies = this.players.map((player, i) =>
      this.shownOf(i) && player.look ? { body: player.look.body, hair: player.look.hair } : null,
    );
    // ready as soon as loaded: the view draws the figures from its next
    // draw on (onReady asks for it), not from the one after
    return { ...this.state, ready: this.ready, knees, heads, bodies };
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
    const s = this.shownOf(index);
    const head = s ? s.copy.nodes[s.body.body.rig.node(HumanBone.Head)] : undefined;
    if (!s || !head || !s.body.headCenter) {
      return null;
    }
    head.updateWorldMatrix(true, false);
    const at = s.body.headCenter.clone().applyMatrix4(head.matrixWorld);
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

  /**
   * Frees what the figures hold on the GPU: the copies' own materials and
   * skeletons (their bone textures), and the loaded models' geometries and
   * materials (shared by the copies), so that choosing the model again and
   * again does not pile them up.
   */
  dispose(): void {
    this.disposed = true;
    const skeletons = new Set<Skeleton>();
    for (const player of this.players) {
      for (const c of player.copies) {
        if (!c) continue;
        for (const m of [...c.team, ...c.hair, ...c.uniform]) {
          m.dispose();
        }
        c.root.traverse((o) => {
          const mesh = o as SkinnedMesh;
          if (mesh.isSkinnedMesh) skeletons.add(mesh.skeleton);
        });
        this.group.remove(c.root);
      }
    }
    for (const s of skeletons) {
      s.dispose();
    }
    for (const scene of this.loaded) {
      scene.traverse((o) => {
        const mesh = o as Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          m.dispose();
        }
      });
    }
    this.loaded = [];
    this.players = [];
  }

  /**
   * A copy of a body: its own materials of those painted, its meshes worn
   * by bits. Its skinned meshes of the same bones (a body, its eyes, its
   * hairstyles) share one skeleton, each bound by the difference of its
   * binding (bindOffset()), so that one bone texture a figure goes to the
   * GPU each frame, not one a mesh (SkeletonUtils.clone() makes one a mesh).
   */
  private copy(b: LoadedBody): Copy {
    const root = clone(b.scene);
    root.matrixAutoUpdate = false;
    root.visible = false;
    const shared: Skeleton[] = [];
    root.traverse((o) => {
      const mesh = o as SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      for (const s of shared) {
        const d = bindOffset(s, mesh.skeleton);
        if (d) {
          mesh.bind(s, d.multiply(mesh.bindMatrix));
          return;
        }
      }
      shared.push(mesh.skeleton);
    });
    const team: MeshStandardMaterial[] = [];
    const hair: MeshStandardMaterial[] = [];
    const uniform: MeshStandardMaterial[] = [];
    const paints: UniformPaint[] = [];
    const worn: { mesh: Object3D; bit: number }[] = [];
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
        const into = b.spec.team.includes(m.name)
          ? team
          : b.spec.hair.includes(m.name)
            ? hair
            : b.spec.uniform.includes(m.name)
              ? uniform
              : null;
        if (into && m instanceof MeshStandardMaterial) {
          const own = m.clone();
          into.push(own);
          if (into === uniform && b.cuts) paints.push(paintUniform(own, b.cuts));
          return own;
        }
        return m;
      };
      const first = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const bit = first ? bitOf(b.spec, first.name) : 0;
      if (bit !== 0) worn.push({ mesh, bit });
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    });
    return { root, nodes, team, hair, uniform, paints, worn };
  }

  private build(
    gltf: GLTF,
    files: ReadonlyMap<string, SkeletonModel>,
    bodies: readonly (GLTF | null)[],
  ): void {
    try {
      const model = modelOf(gltf.scene, gltf.animations);
      const rig = new HumanoidRig(model, quaterniusBoneNames());
      const m = motionOf(model, rig, this.pack.motion.clips, files);
      this.motion = m;
      this.bodies = this.pack.bodies.map((spec, i) => {
        const g = bodies[i];
        // the motion's own model, or another body of its bones
        const scene = g ? g.scene : gltf.scene;
        const body = g ? loadBody(m, modelOf(g.scene, g.animations), quaterniusBoneNames()) : m;
        const head = body.model.names[body.rig.node(HumanBone.Head)] ?? '';
        // the uniform: read on the skin at rest, put on its meshes for the material
        let cuts: Cuts | null = null;
        if (spec.uniform.length > 0) {
          const u = bodyUniform(body.model, body.rig, bodyMeshes(scene), spec.uniform, (name) =>
            bitOf(spec, name),
          );
          putUniformAttributes(u);
          cuts = u.cuts;
        }
        return { spec, body, scene, headCenter: this.findHeadCenter(scene, head), cuts };
      });
    } catch (e: unknown) {
      this.failed = e instanceof Error ? e.message : String(e);
      return;
    }
    this.players = Array.from({ length: 2 * MAX_PLAYER }, () => ({
      copies: [],
      shown: 0,
      look: null,
    }));
    this.ready = true;
    this.onReady();
  }
}
