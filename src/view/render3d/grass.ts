// The realistic grass of the 3D view (grass_3d = realistic; rcssmonitor
// src/view3d/grass_3d.cpp and shaders/ground.frag;
// docs/plan/2026-12-02-00_desktop-port.md §C, W21). What does not depend on
// the camera is painted once into the field texture (paintGround(): the
// patches and the wear); the ground's material multiplies its colors by the
// rest (the stripes, and the blades near the camera), as stripeShade() and
// bladesFade() compute, by a few lines added to three.js's basic material
// (injectGrass(), U27).
//
// - The mowed stripes, by the way the camera looks: a mower bends the
//   blades its way, and they look lighter seen along it, darker seen
//   against it (seen from the other end, a stripe's light and dark swap).
//   The stripes (GRASS.width, one edge on the halfway line) are mowed along
//   the field's y, one way and back in turn; the even ones away from the
//   near side, so that from the main cameras they are light as the plain
//   stripes. A part of it, STRIPE_FIXED, does not depend on the way, so that
//   they show from the ends of the pitch too. Looking straight down, only
//   that part.
// - The blades and the patches of the grass: a noise image made at the
//   start (noiseImage(), nothing to bundle). The patches, one tile in
//   PATCH_TILE meters, are painted into the field texture. The blades, one
//   tile in DETAIL_TILE meters, are read by the shader only nearer than
//   BLADES_FAR (far away they would average out anyway).
// - The wear where the players tread most: the goal mouths, the penalty
//   spots and the center, toward dry grass and soil (WEAR_COLOR), patchy by
//   the noise, painted into the field texture.
//
// rcssmonitor multiplies the texture's colors as they are (sRGB); three.js
// works on linear colors, so the shader turns them to sRGB and back around
// the multiplication.
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  UnsignedByteType,
  type Vector3,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { GRASS } from './scenery';
import { smoothstep } from './scene-math';

export const REALISTIC_GRASS = Object.freeze({
  /** How much lighter or darker a stripe is (times 1 + or -): 1.065 and 0.935. */
  stripeContrast: 0.065,
  /** Of that, the part that does not depend on the way the camera looks. */
  stripeFixed: 0.35,
  /** The blades: the noise one tile in this many meters, the colors times 1 +- half of detailAmount. */
  detailTile: 1.7,
  detailAmount: 0.16,
  /** The patches: one tile in this many meters, times 1 +- half of patchAmount. */
  patchTile: 23,
  patchAmount: 0.12,
  /** The worn grass: the colors toward this, dry grass and soil (RGB 0-1), as far as worn. */
  wearColor: [0.5, 0.5, 0.28] as const,
  /** At most this much worn. */
  wearMax: 0.6,
  /** The pixels of the noise image, across and down. */
  noiseSize: 256,
  /** The blades in full nearer than this from the camera (m), none farther than that. */
  bladesNear: 15,
  bladesFar: 30,
});

const G = REALISTIC_GRASS;

/** A worn spot: where, how far out (m) it fades (an ellipse: rx along x, rz along z), how worn in the middle. */
const SPOTS = [
  { x: -49.5, z: 0, rx: 7, rz: 9, amount: 1 }, // the left goal mouth
  { x: 49.5, z: 0, rx: 7, rz: 9, amount: 1 }, // the right goal mouth
  { x: -41.5, z: 0, rx: 2.5, rz: 2.5, amount: 0.6 }, // the left penalty spot
  { x: 41.5, z: 0, rx: 2.5, rz: 2.5, amount: 0.6 }, // the right penalty spot
  { x: 0, z: 0, rx: 4, rz: 4, amount: 0.5 }, // the center
] as const;

/**
 * The noise of the grass: a gray image (0-255) of values about the middle,
 * of a few octaves, that tiles (its right edge goes on to its left, its
 * bottom to its top). The same seed, the same image.
 * @param size the pixels across and down (a power of 2)
 */
export function noiseImage(size: number = G.noiseSize, seed = 20261115): Uint8Array {
  // Values on lattices of 4, 8, 16, 32 and 64 cells across (each wraps
  // around, so the image tiles), smoothly interpolated and summed with
  // halving weights (fractal noise).
  let state = seed >>> 0;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0; // an LCG: enough for a texture
    return ((state >>> 8) & 0xffffff) / 0xffffff;
  };
  const sum = new Float64Array(size * size);
  let total = 0;
  let weight = 1;
  for (let cells = 4; cells <= 64 && cells <= size; cells *= 2) {
    const lattice = new Float64Array(cells * cells);
    for (let i = 0; i < lattice.length; ++i) {
      lattice[i] = next();
    }
    const at = (i: number, j: number) =>
      lattice[(((j % cells) + cells) % cells) * cells + (((i % cells) + cells) % cells)] ?? 0;
    for (let y = 0; y < size; ++y) {
      for (let x = 0; x < size; ++x) {
        const fx = (x * cells) / size;
        const fy = (y * cells) / size;
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        const tx = smoothstep(0, 1, fx - ix);
        const ty = smoothstep(0, 1, fy - iy);
        const top = at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx;
        const bottom = at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx;
        sum[y * size + x] = (sum[y * size + x] ?? 0) + weight * (top * (1 - ty) + bottom * ty);
      }
    }
    total += weight;
    weight *= 0.6;
  }
  // Stretched to use the gray levels around the middle.
  let lo = Infinity;
  let hi = -Infinity;
  let mean = 0;
  for (let i = 0; i < sum.length; ++i) {
    const v = (sum[i] ?? 0) / total;
    sum[i] = v;
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
    mean += v;
  }
  mean /= sum.length;
  const half = Math.max(mean - lo, hi - mean, 1e-6);
  const image = new Uint8Array(size * size);
  for (let i = 0; i < sum.length; ++i) {
    const v = 0.5 + (0.5 * ((sum[i] ?? 0) - mean)) / half;
    image[i] = Math.round(Math.min(1, Math.max(0, v)) * 255);
  }
  return image;
}

/** The camera, where it is in the world (X, Y, Z). */
export interface Eye {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * How the mowed stripes shade a point of the ground (the shader computes the
 * same): the factor of the colors, about 1 - stripeContrast to 1 + stripeContrast.
 * @param x, z the point (world, m)
 */
export function stripeShade(x: number, z: number, camera: Eye): number {
  // The stripe, and the way it was mowed: the even ones toward -Z (away
  // from the near side, where the main cameras are), the odd ones back.
  const light = Math.floor(x / GRASS.width) % 2 === 0 ? 1 : -1;
  // Seen along it (the view from the camera to the point, level): lighter.
  const vx = x - camera.x;
  const vy = -camera.y;
  const vz = z - camera.z;
  const length = Math.hypot(vx, vy, vz);
  const along = length > 1e-6 ? (vz / length) * -light : 0;
  return 1 + G.stripeContrast * (G.stripeFixed * light + (1 - G.stripeFixed) * along);
}

/** How much of the blades shows at a distance from the camera: 1 nearer than bladesNear, 0 beyond bladesFar. */
export function bladesFade(distance: number): number {
  return 1 - smoothstep(G.bladesNear, G.bladesFar, distance);
}

/**
 * How worn the grass is at a point, before the noise: 0-1, most in the goal
 * mouths, at the penalty spots and the center.
 * @param x, z the point (world, m)
 */
export function wearAt(x: number, z: number): number {
  // None but beyond the penalty spots' reach or within the center's (the
  // spots reach no farther): most of the pitch is out at once.
  if (Math.abs(x) <= 39 && x * x + z * z >= 16) {
    return 0;
  }
  let wear = 0;
  for (const s of SPOTS) {
    const d = Math.hypot((x - s.x) / s.rx, (z - s.z) / s.rz);
    wear = Math.max(wear, s.amount * (1 - smoothstep(0, 1, d)));
  }
  return wear;
}

let noise: Uint8Array | null = null;

/** The noise image of the default size and seed, made once. */
function sharedNoise(): Uint8Array {
  noise ??= noiseImage();
  return noise;
}

/**
 * Paints the patches and the wear into the field texture's pixels: each
 * pixel toward wearColor as far as worn (wearAt(), patchy by the noise),
 * times 1 +- half of patchAmount by the noise at patchTile meters a tile.
 * @param data the pixels (RGBA, as ImageData's), the center of the pitch at
 *   the middle of the image, field +y down
 * @param scale pixels per meter
 */
export function paintGround(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  scale: number,
): void {
  const image = sharedNoise();
  const n = G.noiseSize; // a power of 2: wraps by a mask
  const mask = n - 1;
  const wear = G.wearColor.map((c) => c * 255);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const perPixel = n / (G.patchTile * scale); // texels of the noise a pixel
  for (let py = 0; py < height; ++py) {
    const z = (py + 0.5 - cy) / scale;
    // The noise's row of this line (bilinear between two rows), once a line.
    const v = (z / G.patchTile + 0.71) * n - 0.5;
    const j = Math.floor(v);
    const tv = v - j;
    const row0 = (j & mask) * n;
    const row1 = ((j + 1) & mask) * n;
    let u = ((0.5 - cx) / scale / G.patchTile + 0.37) * n - 0.5;
    for (let px = 0; px < width; ++px, u += perPixel) {
      const i = Math.floor(u);
      const tu = u - i;
      const i0 = i & mask;
      const i1 = (i + 1) & mask;
      const patch =
        (((image[row0 + i0] ?? 0) * (1 - tu) + (image[row0 + i1] ?? 0) * tu) * (1 - tv) +
          ((image[row1 + i0] ?? 0) * (1 - tu) + (image[row1 + i1] ?? 0) * tu) * tv) /
        255;
      const x = (px + 0.5 - cx) / scale;
      const base = wearAt(x, z);
      const worn = base > 0 ? Math.min(1, Math.max(0, base * G.wearMax * (0.4 + 1.2 * patch))) : 0;
      const factor = 1 + G.patchAmount * (patch - 0.5);
      const at = (py * width + px) * 4;
      for (let k = 0; k < 3; ++k) {
        const c = data[at + k] ?? 0;
        // Rounded half up, as rcssmonitor (the array itself rounds half to even).
        const value = (c + ((wear[k] ?? 0) - c) * worn) * factor;
        data[at + k] = Math.floor(Math.min(255, Math.max(0, value)) + 0.5);
      }
    }
  }
}

/** The uniforms of the grass in the ground's shader, shared with its material. */
export interface GrassUniforms {
  readonly grassRealistic: { value: number };
  readonly grassCamera: { value: Vector3 };
  readonly grassNoise: { value: DataTexture };
}

/** The noise of the blades, as a texture that tiles both ways. */
export function noiseTexture(): DataTexture {
  const n = G.noiseSize;
  const t = new DataTexture(sharedNoise(), n, n, RedFormat, UnsignedByteType);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/**
 * Where the grass's lines go in three.js's basic material (MeshBasicMaterial):
 * after these chunks. A unit test checks that the material's shaders have them,
 * so that a later three.js that renames them is noticed (U27).
 */
export const GRASS_CHUNKS = Object.freeze({
  vertex: ['#include <common>', '#include <begin_vertex>'],
  fragment: ['#include <common>', '#include <map_fragment>'],
});

const f = (v: number) => v.toFixed(4);

/** The fragment shader's lines, after the texture's colors (map_fragment): rcssmonitor's ground.frag. */
const GRASS_FRAGMENT = /* glsl */ `
if (grassRealistic > 0.5) {
  // As rcssmonitor: on the image's colors (sRGB).
  vec3 c = sRGBTransferOETF(vec4(diffuseColor.rgb, 1.0)).rgb;
  vec2 p = vGrassWorld.xz;
  // The stripe and the way it was mowed: the even ones toward -Z, the odd ones back.
  float light = mod(floor(p.x / ${f(GRASS.width)}), 2.0) == 0.0 ? 1.0 : -1.0;
  vec3 view = vec3(p.x, 0.0, p.y) - grassCamera;
  float len = length(view);
  float along = len > 1.0e-6 ? dot(view.xz / len, vec2(0.0, -light)) : 0.0;
  c *= 1.0 + ${f(G.stripeContrast)} * (${f(G.stripeFixed)} * light + ${f(1 - G.stripeFixed)} * along);
  // The blades, near the camera only (far away they would average out).
  if (len < ${f(G.bladesFar)}) {
    float blades = texture2D(grassNoise, p / ${f(G.detailTile)}).r;
    c *= 1.0 + ${f(G.detailAmount)} * (blades - 0.5) *
      (1.0 - smoothstep(${f(G.bladesNear)}, ${f(G.bladesFar)}, len));
  }
  diffuseColor.rgb = sRGBTransferEOTF(vec4(min(c, vec3(1.0)), 1.0)).rgb;
}`;

/**
 * Adds the grass to the basic material's shaders (its onBeforeCompile):
 * the point's place in the world from the vertex shader, and the stripes
 * and the blades over the texture's colors while grassRealistic is 1 (a
 * uniform: no recompile). Returns whether every chunk was found.
 */
export function injectGrass(
  shader: Pick<WebGLProgramParametersWithUniforms, 'vertexShader' | 'fragmentShader' | 'uniforms'>,
  uniforms: GrassUniforms,
): boolean {
  const [vCommon, vBegin] = GRASS_CHUNKS.vertex as [string, string];
  const [fCommon, fMap] = GRASS_CHUNKS.fragment as [string, string];
  const found =
    shader.vertexShader.includes(vCommon) &&
    shader.vertexShader.includes(vBegin) &&
    shader.fragmentShader.includes(fCommon) &&
    shader.fragmentShader.includes(fMap);
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace(vCommon, `${vCommon}\nvarying vec3 vGrassWorld;`)
    .replace(vBegin, `${vBegin}\nvGrassWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
  shader.fragmentShader = shader.fragmentShader
    .replace(
      fCommon,
      `${fCommon}
uniform float grassRealistic;
uniform vec3 grassCamera;
uniform sampler2D grassNoise;
varying vec3 vGrassWorld;`,
    )
    .replace(fMap, `${fMap}\n${GRASS_FRAGMENT}`);
  return found;
}
