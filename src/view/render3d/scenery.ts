// The scenery of the 3D view, each part shown or not by the 3D tab of the
// preference dialog:
// - the grass mowed in stripes across the pitch (grassBands, drawn on the
//   field texture under the lines; realistic, grass.ts);
// - the sky: a dome around the camera from the pale horizon to the blue
//   above, with a haze that melts the far ground into it.
// The stands are stands.ts.
import { BackSide, Color, Fog, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { PITCH } from '../../core/constants';
import type { QtPainter } from '../render2d/qt-painter';
import type { Viewport } from '../render2d/viewport';
import { shade, TEXTURE_AREA } from './scene-math';

// ---- grass

/** The mowed stripes: across the pitch, this wide, one edge on the halfway line. */
export const GRASS = Object.freeze({ width: PITCH.length / 20, light: 1.05, dark: 0.92 });

/**
 * The stripes over the drawn ground, from left to right: [from, to) in
 * field x, and whether it is a dark one. The stripes left and right of the
 * halfway line differ, as the mower turns there.
 */
export function grassBands(): { from: number; to: number; dark: boolean }[] {
  const half = TEXTURE_AREA.length / 2;
  const bands: { from: number; to: number; dark: boolean }[] = [];
  for (let k = Math.floor(-half / GRASS.width); k * GRASS.width < half; ++k) {
    bands.push({
      from: Math.max(-half, k * GRASS.width),
      to: Math.min(half, (k + 1) * GRASS.width),
      dark: k % 2 !== 0,
    });
  }
  return bands;
}

/** Paints the stripes of the field color, over it and under the lines (drawField's grass). */
export function paintGrassStripes(p: QtPainter, vp: Viewport, field: string): void {
  const light = shade(field, GRASS.light);
  const dark = shade(field, GRASS.dark);
  for (const b of grassBands()) {
    const x = vp.screenX(b.from);
    p.fillRect(x, 0, vp.screenX(b.to) - x, vp.height, b.dark ? dark : light);
  }
}

// ---- sky

export const SKY = Object.freeze({
  zenith: '#3d7ccc',
  horizon: '#d4e4f0',
  /** Below the horizon, beyond the ground: as the ground beyond the pitch, in the haze. */
  below: '#6f9f7f',
  /** The dome's radius, within the cameras' far plane (2000 m). */
  radius: 1900,
  /** The haze: none on the stadium, all of it at the edge of the ground (1500 m). */
  hazeFrom: 600,
  hazeTo: 1500,
});

/** How far the ground beyond the pitch goes from its center (m), to melt into the haze. */
export const FAR_GROUND = SKY.hazeTo;

const SKY_VERTEX = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAGMENT = /* glsl */ `
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 below;
varying vec3 vDirection;
void main() {
  float h = normalize(vDirection).y;
  vec3 c = h >= 0.0 ? mix(horizon, zenith, pow(h, 0.55)) : mix(horizon, below, min(1.0, -h * 12.0));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

/** The sky dome, to be kept around the camera (follow), and the haze that goes with it. */
export class Sky {
  readonly mesh: Mesh;
  readonly fog = new Fog(SKY.horizon, SKY.hazeFrom, SKY.hazeTo);
  private readonly material: ShaderMaterial;

  constructor() {
    const linear = (c: string) => new Color(c);
    this.material = new ShaderMaterial({
      uniforms: {
        zenith: { value: linear(SKY.zenith) },
        horizon: { value: linear(SKY.horizon) },
        below: { value: linear(SKY.below) },
      },
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: BackSide,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new Mesh(new SphereGeometry(SKY.radius, 32, 16), this.material);
    // First of all, under the ground (render3d.ts, the ground).
    this.mesh.renderOrder = -3;
    this.mesh.frustumCulled = false;
  }

  /** Centered on the camera, so that it is as far in every direction. */
  follow(at: Vector3): void {
    this.mesh.position.copy(at);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
