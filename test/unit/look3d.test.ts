// The look of the 3D view (docs/plan/2026-12-02-00_desktop-port.md §C):
// the simple shadows (W16), the realistic grass (W21) and the stands (W28),
// after rcssmonitor's test_sun_3d, test_grass_3d and test_stands_3d.
import { ShaderChunk, ShaderLib, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BALL_CHUNKS, injectBallPattern, pentagonCenters } from '../../src/view/render3d/ball';
import { BLOB_SIZE, blobImage } from '../../src/view/render3d/blob';
import {
  bladesFade,
  GRASS_CHUNKS,
  injectGrass,
  noiseImage,
  paintGround,
  REALISTIC_GRASS,
  stripeShade,
  wearAt,
} from '../../src/view/render3d/grass';
import { blobAlpha, blobShadow, BOARDS, SUN } from '../../src/view/render3d/scene-math';
import { GRASS } from '../../src/view/render3d/scenery';
import {
  chance,
  CROWD_SCALE,
  imageHeight,
  imageWidth,
  insideStand,
  mix64,
  rowTop,
  stand,
  standDepth,
  standImage,
  standMesh,
  STANDS,
  standTop,
} from '../../src/view/render3d/stands';

/** Whether two images have the same pixels (toEqual takes seconds over millions of them). */
function sameBytes(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; ++i) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

describe('the simple shadows', () => {
  it('reach from the feet away from the sun to the top of the head, as wide as the body', () => {
    const height = 1.85;
    const width = 0.6;
    const b = blobShadow(3, -4, height, width);
    const d = new Vector3(SUN.x, SUN.y, SUN.z).normalize();
    const feet = new Vector3(3, 0, -4);
    const top = new Vector3(3, height, -4);
    const shade = top.clone().sub(d.clone().multiplyScalar(height / d.y)); // the top's shadow
    const away = shade.clone().sub(feet).normalize();
    // The unit disc's point (u along it, v across) on the ground.
    const at = (u: number, v: number) =>
      new Vector3(
        b.x + Math.cos(b.yaw) * u * b.length + Math.sin(b.yaw) * v * b.width,
        0,
        b.z - Math.sin(b.yaw) * u * b.length + Math.cos(b.yaw) * v * b.width,
      );
    const near = (p: Vector3, q: Vector3) => expect(p.distanceTo(q)).toBeLessThan(1e-9);
    // The ends along it, and the middle.
    near(at(1, 0), shade.clone().addScaledVector(away, width / 2));
    near(at(-1, 0), feet.clone().addScaledVector(away, -width / 2));
    near(at(0, 0), feet.clone().add(shade).multiplyScalar(0.5));
    // Across: as wide as the body.
    const side = at(0, 1).sub(at(0, 0));
    expect(side.length()).toBeCloseTo(width / 2, 9);
    expect(side.dot(away)).toBeCloseTo(0, 9);
    // About as long as the player is tall (the sun 44 degrees up), to the right and the near side.
    expect(Math.abs(shade.distanceTo(feet) - height)).toBeLessThan(0.1 * height);
    expect(away.x).toBeGreaterThan(0);
    expect(away.z).toBeGreaterThan(0);
  });

  it('are as dark as can be out to 0.35 of the way to the edge, then fade out', () => {
    expect(blobAlpha(0)).toBe(1);
    expect(blobAlpha(0.35)).toBe(1);
    expect(blobAlpha(0.675)).toBeCloseTo(0.5, 9);
    expect(blobAlpha(1)).toBe(0);
    expect(blobAlpha(1.4)).toBe(0);
    const image = blobImage();
    const alpha = (x: number, y: number) => image[(y * BLOB_SIZE + x) * 4 + 3];
    const half = BLOB_SIZE / 2;
    expect(alpha(half, half)).toBe(255);
    expect(alpha(0, 0)).toBe(0); // the corners: beyond the disc
    expect(alpha(0, half)).toBeLessThan(10); // its edge
    expect(alpha(half - 1, 3)).toBe(alpha(half, BLOB_SIZE - 4)); // round
    expect(image[0]).toBe(255); // white, made black by the material
  });
});

describe('the realistic grass', () => {
  it('has a noise that tiles, about the middle with a spread, the same for the same seed', () => {
    const n = REALISTIC_GRASS.noiseSize;
    const a = noiseImage();
    expect(a).toHaveLength(n * n);
    expect(noiseImage()).toEqual(a);
    expect(noiseImage(n, 7)).not.toEqual(a);
    const v = (x: number, y: number) => (a[y * n + x] ?? 0) / 255;
    let mean = 0;
    let sq = 0;
    let inside = 0;
    let across = 0;
    let insideDown = 0;
    let acrossDown = 0;
    for (let y = 0; y < n; ++y) {
      for (let x = 0; x < n; ++x) {
        mean += v(x, y);
        sq += v(x, y) ** 2;
      }
      for (let x = 0; x + 1 < n; ++x) {
        inside += Math.abs(v(x, y) - v(x + 1, y));
      }
      across += Math.abs(v(n - 1, y) - v(0, y));
    }
    for (let x = 0; x < n; ++x) {
      for (let y = 0; y + 1 < n; ++y) {
        insideDown += Math.abs(v(x, y) - v(x, y + 1));
      }
      acrossDown += Math.abs(v(x, n - 1) - v(x, 0));
    }
    mean /= n * n;
    const sd = Math.sqrt(sq / (n * n) - mean * mean);
    expect(Math.abs(mean - 0.5)).toBeLessThan(0.05);
    expect(sd).toBeGreaterThan(0.1);
    expect(sd).toBeLessThan(0.3);
    // Across its edges as smooth as inside.
    expect(across / n).toBeLessThan((2 * inside) / (n * (n - 1)));
    expect(acrossDown / n).toBeLessThan((2 * insideDown) / (n * (n - 1)));
  });

  it('shades the stripes by the way the camera looks at them', () => {
    const w = GRASS.width;
    const near = { x: 0, y: 25, z: 70 };
    const far = { x: 0, y: 25, z: -70 };
    for (const x of [0.5 * w, 2.5 * w, -1.5 * w]) {
      // Even stripes (k = 0, 2, -2) light from the main cameras' side, odd ones dark.
      expect(stripeShade(x, -10, near)).toBeGreaterThan(1.03);
      expect(stripeShade(x + w, -10, near)).toBeLessThan(0.97);
      // Swapped from the other side, but fainter: the fixed part stays.
      expect(stripeShade(x, 10, far)).toBeLessThan(0.99);
      expect(stripeShade(x + w, 10, far)).toBeGreaterThan(1.01);
    }
    // Straight above, and seen across: the fixed part only.
    const fixed = REALISTIC_GRASS.stripeContrast * REALISTIC_GRASS.stripeFixed;
    expect(stripeShade(0.5 * w, 0, { x: 0.5 * w, y: 50, z: 0 })).toBeCloseTo(1 + fixed, 9);
    expect(stripeShade(1.5 * w, 0, { x: 1.5 * w, y: 50, z: 0 })).toBeCloseTo(1 - fixed, 9);
    expect(stripeShade(0.5 * w, 0, { x: -80, y: 0, z: 0 })).toBeCloseTo(1 + fixed, 9);
    // Within the contrast, from anywhere.
    for (let cx = -60; cx <= 60; cx += 30) {
      for (let x = -50; x <= 50; x += 3.7) {
        const s = stripeShade(x, 7, { x: cx, y: 1, z: -cx });
        expect(s).toBeGreaterThanOrEqual(1 - REALISTIC_GRASS.stripeContrast - 1e-9);
        expect(s).toBeLessThanOrEqual(1 + REALISTIC_GRASS.stripeContrast + 1e-9);
      }
    }
  });

  it('shows the blades near the camera only', () => {
    const { bladesNear, bladesFar } = REALISTIC_GRASS;
    expect(bladesFade(0)).toBe(1);
    expect(bladesFade(bladesNear)).toBe(1);
    expect(bladesFade((bladesNear + bladesFar) / 2)).toBe(0.5);
    expect(bladesFade(bladesFar)).toBe(0);
    expect(bladesFade(70)).toBe(0); // the broadcast camera: no reading
  });

  it('is worn in the goal mouths, less at the penalty spots and the center, none elsewhere', () => {
    expect(wearAt(-49.5, 0)).toBe(1);
    expect(wearAt(49.5, 0)).toBe(1);
    expect(Math.abs(wearAt(41.5, 0) - 0.6)).toBeLessThan(0.15);
    expect(wearAt(0, 0)).toBeCloseTo(0.5, 9);
    expect(wearAt(25, 20)).toBe(0);
    expect(wearAt(0, 30)).toBe(0);
    expect(wearAt(-52, 30)).toBe(0); // the corner
    expect(wearAt(49.5, 6)).toBeGreaterThan(0); // fading out
    expect(wearAt(49.5, 6)).toBeLessThan(0.5);
    expect(wearAt(39.5, 0)).toBeGreaterThan(0); // the edge of a penalty spot's
    expect(wearAt(0, 3.5)).toBeGreaterThan(0); // and of the center's
    for (let z = -10; z <= 10; z += 2.5) {
      expect(wearAt(-45, z)).toBe(wearAt(45, z));
    }
  });

  it('paints the patches and the wear into the field texture', () => {
    const scale = 4; // pixels per meter
    const field = [0x1f, 0xa0, 0x1f] as const;
    const width = 115 * scale;
    const height = 78 * scale;
    const plain = () => {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let i = 0; i < data.length; i += 4) {
        data.set([...field, 255], i);
      }
      return data;
    };
    const painted = plain();
    paintGround(painted, width, height, scale);
    const again = plain();
    paintGround(again, width, height, scale);
    expect(sameBytes(again, painted)).toBe(true);
    const at = (x: number, z: number) => {
      const i =
        (Math.floor(height / 2 + z * scale) * width + Math.floor(width / 2 + x * scale)) * 4;
      return [painted[i] ?? 0, painted[i + 1] ?? 0, painted[i + 2] ?? 0] as const;
    };
    // The right goal mouth: redder, less green.
    const worn = at(49.5, 0);
    expect(worn[0]).toBeGreaterThan(field[0] + 15);
    expect(worn[1]).toBeLessThan(field[1]);
    // The patches elsewhere: lighter and darker, never redder than the patches allow.
    let lighter = 0;
    let darker = 0;
    const half = REALISTIC_GRASS.patchAmount / 2;
    for (let x = -30; x <= 30; x += 1.5) {
      for (let z = -30; z <= -10; z += 1.5) {
        const c = at(x, z);
        const k = c[1] / field[1];
        expect(k).toBeGreaterThan(1 - half - 0.02);
        expect(k).toBeLessThan(1 + half + 0.02);
        expect(Math.abs(c[0] / field[0] - k)).toBeLessThan(0.08); // the same factor: not redder
        lighter += k > 1.02 ? 1 : 0;
        darker += k < 0.98 ? 1 : 0;
      }
    }
    expect(lighter).toBeGreaterThan(10);
    expect(darker).toBeGreaterThan(10);
    // All the rows painted: near the bottom too.
    let changed = 0;
    for (let x = -50; x <= 50; x += 0.5) {
      const c = at(x, 37.5);
      changed += c[0] !== field[0] || c[1] !== field[1] || c[2] !== field[2] ? 1 : 0;
    }
    expect(changed).toBeGreaterThan(150);
  });
});

describe("the lines added to three.js's materials (U27)", () => {
  // A copy of a material's shaders, as onBeforeCompile gets them.
  const shaders = (lib: { vertexShader: string; fragmentShader: string }) => ({
    vertexShader: lib.vertexShader,
    fragmentShader: lib.fragmentShader,
    uniforms: {},
  });

  it("go into the basic material's shaders for the grass", () => {
    const s = shaders(ShaderLib.basic);
    for (const c of GRASS_CHUNKS.vertex) {
      expect(ShaderLib.basic.vertexShader).toContain(c);
    }
    for (const c of GRASS_CHUNKS.fragment) {
      expect(ShaderLib.basic.fragmentShader).toContain(c);
    }
    const uniforms = {
      grassRealistic: { value: 1 },
      grassCamera: { value: new Vector3() },
      grassNoise: { value: null as never },
    };
    expect(injectGrass(s, uniforms)).toBe(true);
    expect(s.vertexShader).toContain('vGrassWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    expect(s.fragmentShader).toContain('uniform sampler2D grassNoise;');
    expect(s.fragmentShader).toContain('diffuseColor.rgb = sRGBTransferEOTF(');
    expect(s.uniforms).toHaveProperty('grassRealistic');
    // The sRGB functions it uses, which three.js puts before every fragment shader.
    expect(ShaderChunk.colorspace_pars_fragment).toContain('vec4 sRGBTransferOETF(');
    expect(ShaderChunk.colorspace_pars_fragment).toContain('vec4 sRGBTransferEOTF(');
    // A shader without the chunks: told.
    expect(injectGrass({ vertexShader: '', fragmentShader: '', uniforms: {} }, uniforms)).toBe(
      false,
    );
  });

  it("go into the Lambert material's shaders for the ball's pattern", () => {
    const s = shaders(ShaderLib.lambert);
    for (const c of BALL_CHUNKS.vertex) {
      expect(ShaderLib.lambert.vertexShader).toContain(c);
    }
    for (const c of BALL_CHUNKS.fragment) {
      expect(ShaderLib.lambert.fragmentShader).toContain(c);
    }
    const { centers, toward } = pentagonCenters();
    const uniforms = {
      ballCenters: { value: centers },
      ballToward: { value: toward },
      ballPatterned: { value: 1 },
    };
    expect(injectBallPattern(s, uniforms)).toBe(true);
    expect(s.vertexShader).toContain('vBallDirection = position;');
    expect(s.fragmentShader).toContain('ballPattern(normalize(vBallDirection))');
  });
});

describe('the stands', () => {
  type Vec = readonly [number, number, number];
  const cross = (a: Vec, b: Vec): Vec => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const same = (a: Vec, b: Vec) => a.every((v, i) => Math.abs(v - (b[i] ?? 0)) < 1e-12);

  it('are four, along both touch lines and behind both goals, the corners open', () => {
    const [far, near, left, right] = [0, 1, 2, 3].map(stand) as [
      ReturnType<typeof stand>,
      ReturnType<typeof stand>,
      ReturnType<typeof stand>,
      ReturnType<typeof stand>,
    ];
    expect(far.out).toEqual([0, 0, -1]);
    expect(near.out).toEqual([0, 0, 1]);
    expect(left.out).toEqual([-1, 0, 0]);
    expect(right.out).toEqual([1, 0, 0]);
    for (let i = 0; i < STANDS.count; ++i) {
      // To the right seen from the pitch: looking out, along = out x up.
      const s = stand(i);
      expect(same(s.along, cross(s.out, [0, 1, 0]))).toBe(true);
    }
    expect(far.front).toBe(34 + BOARDS.offset + 2);
    expect(left.front).toBe(52.5 + BOARDS.offset + 2);
    expect(far.halfLength).toBe(52.5 + BOARDS.offset);
    expect(left.halfLength).toBe(34 + BOARDS.offset);
    // The corners open: a side stand ends before an end stand begins.
    expect(far.halfLength).toBeLessThan(left.front);
    expect(left.halfLength).toBeLessThan(far.front);
    // Rows, seats and people twice rcssmonitor's (U28): 8 rows of 0.84 m by
    // 1.7 m, seats 1 m wide; about as high (7.5 m) and as deep (13.6 m).
    expect(CROWD_SCALE).toBe(2);
    expect([STANDS.rows, STANDS.riser, STANDS.tread, STANDS.seat]).toEqual([8, 0.84, 1.7, 1]);
    expect(standTop()).toBeCloseTo(7.08, 9);
    expect(standDepth()).toBeCloseTo(13.6, 9);
    // A person keeps rcssmonitor's 12 pixels across a seat.
    expect(STANDS.seat * STANDS.pixelsPerMeter).toBe(12);
  });

  it('are closed solids of faces turned out, within their place and their images', () => {
    for (let index = 0; index < STANDS.count; ++index) {
      const s = stand(index);
      const m = standMesh(index);
      expect(m.positions.length % 9).toBe(0);
      let up = 0;
      let pitch = 0;
      let back = 0;
      let ends = 0;
      for (let i = 0; i < m.positions.length; i += 9) {
        const p = (k: number): Vec => [
          m.positions[i + 3 * k] ?? 0,
          m.positions[i + 3 * k + 1] ?? 0,
          m.positions[i + 3 * k + 2] ?? 0,
        ];
        const n: Vec = [m.normals[i] ?? 0, m.normals[i + 1] ?? 0, m.normals[i + 2] ?? 0];
        const [a, b, c] = [p(0), p(1), p(2)];
        const facing = cross(
          [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
        );
        expect(Math.hypot(...facing)).toBeGreaterThan(1e-6);
        expect(dot(facing, n)).toBeGreaterThan(0); // counterclockwise seen from where it faces
        if (same(n, [0, 1, 0])) {
          ++up;
        } else if (same(n, [-s.out[0], -s.out[1], -s.out[2]])) {
          ++pitch;
        } else if (same(n, s.out)) {
          ++back;
        } else if (Math.abs(dot(n, s.along)) === 1) {
          // At an end, facing out of the stand along it.
          ++ends;
          expect(dot(n, s.along) * dot(a, s.along)).toBeGreaterThan(0);
        } else {
          throw new Error(`a face of another direction: ${n.join(', ')}`);
        }
        for (const q of [a, b, c]) {
          expect(Math.abs(dot(q, s.along))).toBeLessThanOrEqual(s.halfLength + 1e-9);
          const d = dot(q, s.out) - s.front;
          expect(d).toBeGreaterThanOrEqual(-1e-9);
          expect(d).toBeLessThanOrEqual(standDepth() + 1e-9);
          expect(q[1]).toBeGreaterThanOrEqual(0);
          expect(q[1]).toBeLessThanOrEqual(standTop() + 1e-9);
        }
      }
      for (const uv of m.uvs) {
        expect(uv).toBeGreaterThanOrEqual(0);
        expect(uv).toBeLessThanOrEqual(1);
      }
      expect(up).toBe(2 * STANDS.rows); // a tread a row
      expect(pitch).toBe(2 * STANDS.rows); // the front wall and the risers between the rows
      expect(back).toBe(2); // the back wall: seen from behind, not see-through
      expect(ends).toBe(2 * 2 * STANDS.rows);
    }
  });

  it('tell a camera inside them: below the rows, within their length and depth', () => {
    const f = stand(1).front;
    expect(insideStand(1, { x: 0, y: 1, z: f + 1 })).toBe(true);
    expect(insideStand(1, { x: 10, y: 4, z: f + 10 })).toBe(true);
    expect(insideStand(1, { x: 0, y: 9, z: f + 10 })).toBe(false); // above
    expect(insideStand(1, { x: 0, y: 1, z: f - 0.5 })).toBe(false); // in front
    expect(insideStand(1, { x: 0, y: 1, z: f + standDepth() + 0.5 })).toBe(false); // behind
    expect(insideStand(1, { x: stand(1).halfLength + 1, y: 1, z: f + 5 })).toBe(false); // beyond its end
    expect(insideStand(0, { x: 0, y: 1, z: f + 1 })).toBe(false); // not the other one
    // Behind a goal: the goal camera (x = 70.5, 10 m up) is above the rows.
    expect(insideStand(2, { x: -70.5, y: 10, z: 0 })).toBe(false);
    expect(insideStand(2, { x: -70.5, y: 2, z: 0 })).toBe(true);
  });

  it("hash the seats as rcssmonitor's 64-bit hash does", () => {
    const M = (1n << 64n) - 1n;
    const mix = (x: bigint) => {
      x = (x + 0x9e3779b97f4a7c15n) & M;
      x = ((x ^ (x >> 30n)) * 0xbf58476d1ce4e5b9n) & M;
      x = ((x ^ (x >> 27n)) * 0x94d049bb133111ebn) & M;
      return x ^ (x >> 31n);
    };
    let state = 12345n;
    for (let i = 0; i < 200; ++i) {
      state = mix(state + BigInt(i));
      const [hi, lo] = mix64(Number(state >> 32n), Number(state & 0xffffffffn));
      expect((BigInt(hi) << 32n) | BigInt(lo)).toBe(mix(state));
    }
    // chance() of a seat: the top 24 bits of the hash of its key.
    const key = (4n << 56n) ^ (15n << 40n) ^ (231n << 16n) ^ 9n;
    expect(chance(3, 15, 231, 9)).toBe(Number(mix(key) >> 40n) / 2 ** 24);
  });

  it('have their crowds: fans toward their end, mostly the keeper behind a goal, no one on the stairs, the top row a walkway', () => {
    const left = [0xe0, 0x20, 0xc0] as const; // magenta: no one else wears it
    const right = [0x10, 0xe0, 0xe0] as const; // cyan
    const hex = (c: readonly number[]) =>
      `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    const images = [];
    for (let index = 0; index < STANDS.count; ++index) {
      const s = stand(index);
      const img = standImage(index, hex(left), hex(right));
      expect([img.width, img.height]).toEqual([imageWidth(index), imageHeight()]);
      expect(sameBytes(standImage(index, hex(left), hex(right)).data, img.data)).toBe(true);
      images.push(img);
      const d = img.data;
      const color = (x: number, y: number) => {
        const i = (y * img.width + x) * 4;
        return [d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0] as const;
      };
      /** How far the pixel (x, y) is from a color (the sum over red, green and blue). */
      const distance = (x: number, y: number, c: readonly number[]) => {
        const i = (y * img.width + x) * 4;
        return (
          Math.abs((d[i] ?? 0) - (c[0] ?? 0)) +
          Math.abs((d[i + 1] ?? 0) - (c[1] ?? 0)) +
          Math.abs((d[i + 2] ?? 0) - (c[2] ?? 0))
        );
      };
      const rowsEnd = rowTop(STANDS.rows - 1) + STANDS.rowPixels;
      // The people in a color along a part of the stand (a along it).
      const count = (c: readonly number[], a0: number, a1: number) => {
        let n = 0;
        const x0 = Math.trunc((a0 + s.halfLength) * STANDS.pixelsPerMeter);
        const x1 = Math.trunc((a1 + s.halfLength) * STANDS.pixelsPerMeter);
        for (let y = 0; y < rowsEnd; ++y) {
          for (let x = Math.max(0, x0); x < Math.min(img.width, x1); ++x) {
            n += distance(x, y, c) < 60 ? 1 : 0;
          }
        }
        return n;
      };
      const L = s.halfLength;
      if (index < 2) {
        // A side: the left team's fans where the stand is at x < 0 (the far one along +x, the near one along -x).
        const aLeft = s.along[0] > 0 ? -L : (L * 2) / 3;
        const aRight = s.along[0] > 0 ? (L * 2) / 3 : -L;
        const ll = count(left, aLeft, aLeft + L / 3);
        const lr = count(left, aRight, aRight + L / 3);
        const rr = count(right, aRight, aRight + L / 3);
        const rl = count(right, aLeft, aLeft + L / 3);
        expect(ll, `${ll} ${lr}`).toBeGreaterThan(3 * lr);
        expect(rr, `${rr} ${rl}`).toBeGreaterThan(3 * rl);
      } else {
        // Behind a goal: mostly the team that keeps it.
        const keeper = index === 2 ? left : right;
        const other = index === 2 ? right : left;
        const k = count(keeper, -L, L);
        const o = count(other, -L, L);
        expect(k, `${k} ${o}`).toBeGreaterThan(10 * o);
      }
      expect(count([0x1c, 0x1c, 0x1e], -L, L)).toBeGreaterThan(0); // the plain clothes
      // The stairs at a = 0: no one, and painted every row.
      const stair = Math.trunc(L * STANDS.pixelsPerMeter);
      let nearest = Infinity;
      for (let y = 0; y < rowsEnd; ++y) {
        for (let x = stair - 4; x <= stair + 4; ++x) {
          nearest = Math.min(nearest, distance(x, y, left), distance(x, y, right));
        }
      }
      expect(nearest).toBeGreaterThan(60);
      // The stairs come up to the walkway of the top row, painted in every row below it.
      for (let r = 0; r < STANDS.rows - 1; ++r) {
        const c = color(stair, rowTop(r) + 4);
        // Gray and light (HSL saturation under 40 of 255, lightness over 90 of 255).
        const max = Math.max(...c);
        const min = Math.min(...c);
        expect(max - min).toBeLessThan(25);
        expect((max + min) / 2).toBeGreaterThan(90);
      }
      // The top row, a walkway (docs/plan/2026-12-02-00_desktop-port.md §H): the
      // treads' color over its whole band, no seats, no one, no stairs. The row
      // below it has its people.
      const tread = [0x38, 0x39, 0x3c] as const;
      const band = (r: number) => [rowTop(r), rowTop(r) + STANDS.rowPixels] as const;
      const [top0, top1] = band(STANDS.rows - 1);
      let notTread = 0;
      for (let y = top0; y < top1; ++y) {
        for (let x = 0; x < img.width; ++x) {
          notTread += distance(x, y, tread) === 0 ? 0 : 1;
        }
      }
      expect(notTread).toBe(0);
      const [below0, below1] = band(STANDS.rows - 2);
      let fans = 0;
      for (let y = below0; y < below1; ++y) {
        for (let x = 0; x < img.width; ++x) {
          fans += Math.min(distance(x, y, left), distance(x, y, right)) < 60 ? 1 : 0;
        }
      }
      expect(fans).toBeGreaterThan(0);
    }
    // Each stand its own crowd.
    const [far, near, behindLeft, behindRight] = images;
    expect(far && near && sameBytes(far.data, near.data)).toBe(false);
    expect(behindLeft && behindRight && sameBytes(behindLeft.data, behindRight.data)).toBe(false);
  });
});
