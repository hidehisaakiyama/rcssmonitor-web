// The stands of the 3D view (rcssmonitor src/view3d/stands_3d.cpp;
// docs/plan/2026-12-02-00_desktop-port.md §C, W28): their shape and their
// images.
//
// Four stands of one tier, along both touch lines and behind both goals,
// the corners open (as at many old English grounds): simple, so that none
// stands out, and closed, so that seen from behind or from outside a stand
// is a building, not a see-through shell. Each rises from a low wall
// STANDS.wall high, STANDS.rows rows of tread by riser, with stairs every
// STANDS.aisleEvery m and vomitories (the tunnels to the concourse) between
// them, a wall at its back and its ends. Unlike rcssmonitor's, the rows,
// the seats and the people are CROWD_SCALE times as large, fewer rows, and
// the top row is a walkway, floor only: with no riser behind it, its people
// would have only their legs (docs/plan/2026-12-02-00_desktop-port.md §H,
// U44, S25).
//
// The crowd is painted over the whole length of each stand (no tile
// repeating), after a real crowd: mostly dark and plain clothes; the fans in
// their team's color gathered toward their team's end (behind a goal, mostly
// the team that keeps it); fuller in the middle of a side than toward the
// corners; empty seats showing the seats' color; people seated, seen from
// the front.
//
// A camera inside a stand (below its rows: a close-up camera far and low
// near a touch line) would see it half, from within: insideStand() tells,
// and the stand is then not drawn at all.
//
// Each stand has its own image: the rows of seats in bands, then the plain
// bands of the front wall and of the concrete. Along it, the image goes the
// way that is right seen from the pitch (Stand.along).
import {
  BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshLambertMaterial,
  RGBAFormat,
  SRGBColorSpace,
  UnsignedByteType,
} from 'three';
import { PITCH } from '../../core/constants';
import { BOARDS, parseRgb } from './scene-math';

/**
 * How many times rcssmonitor's size the rows, the seats and the people are:
 * rcssmonitor's people, seated within a riser of 0.42 m, are about half as
 * large as real ones, too small beside the players (then drawn 1.2 times
 * life size, now life size by default; docs/plan/2026-12-02-00_desktop-port.md
 * U28). The rows are fewer by as
 * much (8 of 16), so that a stand is about as high and as deep; a person
 * keeps its pixels, stretched over the larger seat.
 */
export const CROWD_SCALE = 2;

const K = CROWD_SCALE;

export const STANDS = Object.freeze({
  /** From the touch lines and the goal lines to the front walls (m): 2 m beyond the boards. */
  front: BOARDS.offset + 2,
  /** The low wall under the first row (m). */
  wall: 1.2,
  /** The rows, and how deep and high each is (m). */
  rows: Math.round(16 / K),
  tread: 0.85 * K,
  riser: 0.42 * K,
  /** The stairs of the aisles: one in every this many meters along a stand, this wide (m). */
  aisleEvery: 14,
  aisleWidth: 1.2 * K,
  /** A seat is this wide (m). */
  seat: 0.5 * K,
  /** The vomitories: their rows (of rcssmonitor's 16: 5 to 7), and half their width (m). */
  tunnelRows: [Math.round(5 / K), Math.round(7 / K)] as const,
  tunnelHalfWidth: 1.3 * K,
  /** The number of stands. */
  count: 4,
  /** The image of a stand: pixels per meter along it, and per row. */
  pixelsPerMeter: 24 / K,
  rowPixels: 24,
});

const S = STANDS;
/** The plain bands of the image, under the rows of seats (pixels high). */
const WALL_PX = 36;
const CONCRETE_PX = 12;
/** Within a row's band: the riser (behind the seated, their heads and bodies) above the tread (their legs). */
const RISER_PX = 14;
const wallTop = () => S.rows * S.rowPixels;
const concreteTop = () => wallTop() + WALL_PX;

type Vec3 = readonly [number, number, number];

/**
 * Where a stand is: in the world, a point at (a along, height, depth back
 * from its front wall) is out * (front + depth) + along * a, a within
 * [-halfLength, halfLength].
 */
export interface Stand {
  /** Away from the pitch, level, of length 1. */
  readonly out: Vec3;
  /** To the right seen from the pitch, level, of length 1: the image goes this way. */
  readonly along: Vec3;
  /** From the center to the front wall (m). */
  readonly front: number;
  /** Along it, from its middle (m). */
  readonly halfLength: number;
}

/** A stand: 0 the far side (the field's -y), 1 the near side, 2 behind the left goal, 3 behind the right goal. */
export function stand(index: number): Stand {
  const halfWidth = PITCH.width / 2;
  const halfLength = PITCH.length / 2;
  const sideLength = halfLength + BOARDS.offset; // as far as the boards
  const endLength = halfWidth + BOARDS.offset;
  switch (index) {
    case 0:
      return {
        out: [0, 0, -1],
        along: [1, 0, 0],
        front: halfWidth + S.front,
        halfLength: sideLength,
      };
    case 1:
      return {
        out: [0, 0, 1],
        along: [-1, 0, 0],
        front: halfWidth + S.front,
        halfLength: sideLength,
      };
    case 2:
      return {
        out: [-1, 0, 0],
        along: [0, 0, -1],
        front: halfLength + S.front,
        halfLength: endLength,
      };
    default:
      return {
        out: [1, 0, 0],
        along: [0, 0, 1],
        front: halfLength + S.front,
        halfLength: endLength,
      };
  }
}

/** How deep a stand is, from its front wall to its back wall (m). */
export const standDepth = (): number => S.rows * S.tread;
/** How high its top row is (m). */
export const standTop = (): number => S.wall + (S.rows - 1) * S.riser;
/** The size of a stand's image. */
export const imageWidth = (index: number): number =>
  Math.round(2 * stand(index).halfLength * S.pixelsPerMeter);
export const imageHeight = (): number => concreteTop() + CONCRETE_PX;
/** The band of a row in the image (k: 0 at the front; pixels from the top). */
export const rowTop = (k: number): number => k * S.rowPixels;

/** A point of a stand in the world (a along, y up, depth back from its front wall). */
function place(s: Stand, a: number, y: number, depth: number): Vec3 {
  return [
    s.out[0] * (s.front + depth) + s.along[0] * a,
    y,
    s.out[2] * (s.front + depth) + s.along[2] * a,
  ];
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Whether a camera (world X, Y, Z) is inside a stand: below its rows, within its length and depth. */
export function insideStand(index: number, camera: { x: number; y: number; z: number }): boolean {
  const s = stand(index);
  const a = dot([camera.x, camera.y, camera.z], s.along);
  const d = dot([camera.x, 0, camera.z], s.out) - s.front;
  if (Math.abs(a) > s.halfLength || d < 0 || d > standDepth()) {
    return false;
  }
  // Below the row over that depth (and a little over it: the near plane).
  const k = Math.min(S.rows - 1, Math.floor(d / S.tread));
  return camera.y < S.wall + k * S.riser + 0.5;
}

/** A stand's triangles: world positions, their normals, and where in the stand's image (0-1, v down the image). */
export interface StandMesh {
  readonly positions: number[];
  readonly normals: number[];
  readonly uvs: number[];
}

/**
 * The triangles of a stand: the rows, the front wall, the back wall and the
 * ends, the faces outward of the solid, counterclockwise seen from where
 * they face.
 */
export function standMesh(index: number): StandMesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const s = stand(index);
  const L = s.halfLength;
  const W = imageWidth(index);
  const H = imageHeight();
  const toPitch: Vec3 = [-s.out[0], -s.out[1], -s.out[2]];
  const up: Vec3 = [0, 1, 0];
  const P = (a: number, y: number, d: number) => place(s, a, y, d);
  /** A quad a-b-c-d (around it) facing `n`, with where in the image (pixels) each corner is. */
  const quad = (p: readonly Vec3[], n: Vec3, px: readonly (readonly [number, number])[]) => {
    const [a, b, c] = p as [Vec3, Vec3, Vec3];
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
    const cross: Vec3 = [
      ab[1] * ac[2] - ab[2] * ac[1],
      ab[2] * ac[0] - ab[0] * ac[2],
      ab[0] * ac[1] - ab[1] * ac[0],
    ];
    const order = dot(cross, n) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const i of order) {
      const q = p[i] as Vec3;
      const t = px[i] as readonly [number, number];
      positions.push(q[0], q[1], q[2]);
      normals.push(n[0], n[1], n[2]);
      uvs.push(t[0] / W, t[1] / H);
    }
  };
  const band = (top: number, bottom: number) =>
    [
      [0, bottom],
      [W, bottom],
      [W, top],
      [0, top],
    ] as const;
  // The front wall under the first row.
  quad(
    [P(-L, 0, 0), P(L, 0, 0), P(L, S.wall, 0), P(-L, S.wall, 0)],
    toPitch,
    band(wallTop(), wallTop() + WALL_PX),
  );
  // The rows: each tread (its front edge at the bottom of the row's band, the
  // legs), and the riser up to the next (the bodies and heads); the last
  // tread, the walkway, goes back to the back wall.
  for (let k = 0; k < S.rows; ++k) {
    const y = S.wall + k * S.riser;
    const t = rowTop(k);
    const d0 = k * S.tread;
    const d1 = (k + 1) * S.tread;
    quad([P(-L, y, d0), P(L, y, d0), P(L, y, d1), P(-L, y, d1)], up, [
      [0, t + S.rowPixels],
      [W, t + S.rowPixels],
      [W, t + RISER_PX],
      [0, t + RISER_PX],
    ]);
    if (k < S.rows - 1) {
      quad(
        [P(-L, y, d1), P(L, y, d1), P(L, y + S.riser, d1), P(-L, y + S.riser, d1)],
        toPitch,
        band(t, t + RISER_PX),
      );
    }
  }
  // Closed: the back wall, out, and the ends, under each row down to the
  // ground, in concrete.
  const c0 = concreteTop() + 1;
  const c1 = concreteTop() + CONCRETE_PX - 1;
  const concrete = [
    [1, c1],
    [2, c1],
    [2, c0],
    [1, c0],
  ] as const;
  const depth = standDepth();
  quad(
    [P(-L, 0, depth), P(L, 0, depth), P(L, standTop(), depth), P(-L, standTop(), depth)],
    s.out,
    concrete,
  );
  for (const e of [-1, 1]) {
    const end: Vec3 = [s.along[0] * e, 0, s.along[2] * e];
    for (let k = 0; k < S.rows; ++k) {
      const d0 = k * S.tread;
      const d1 = (k + 1) * S.tread;
      const y = S.wall + k * S.riser;
      quad([P(e * L, 0, d0), P(e * L, 0, d1), P(e * L, y, d1), P(e * L, y, d0)], end, concrete);
    }
  }
  return { positions, normals, uvs };
}

// ---- the crowd

/** 0x9e3779b97f4a7c15 and the other constants of splitmix64, as their high and low 32 bits. */
const GOLDEN = [0x9e3779b9, 0x7f4a7c15] as const;
const MIX1 = [0xbf58476d, 0x1ce4e5b9] as const;
const MIX2 = [0x94d049bb, 0x133111eb] as const;
const TWO32 = 2 ** 32;

/** The low 64 bits of (ah:al) * (bh:bl), as [high, low] 32 bits. */
function mul64(ah: number, al: number, bh: number, bl: number): [number, number] {
  // al * bl in full, from 16-bit halves (every sum exact in a double).
  const a0 = al & 0xffff;
  const a1 = al >>> 16;
  const b0 = bl & 0xffff;
  const b1 = bl >>> 16;
  const mid = a1 * b0 + a0 * b1;
  const low = a0 * b0 + (mid % 65536) * 65536;
  const high = a1 * b1 + Math.floor(mid / 65536) + Math.floor(low / TWO32);
  return [(high + Math.imul(ah, bl) + Math.imul(al, bh)) >>> 0, low >>> 0];
}

/** (hi:lo) >> n for 0 < n < 32, as [high, low]. */
const shr = (hi: number, lo: number, n: number): [number, number] => [
  hi >>> n,
  ((lo >>> n) | (hi << (32 - n))) >>> 0,
];

/**
 * A little hash (rcssmonitor's mix: splitmix64's finalizer), on 64 bits
 * as [high, low] 32 bits: the same crowd every time, with nothing repeating.
 */
export function mix64(hi: number, lo: number): [number, number] {
  // x += golden
  let l = lo + GOLDEN[1];
  let h = (hi + GOLDEN[0] + (l >= TWO32 ? 1 : 0)) >>> 0;
  l >>>= 0;
  // x = (x ^ (x >> 30)) * MIX1
  let [sh, sl] = shr(h, l, 30);
  [h, l] = mul64((h ^ sh) >>> 0, (l ^ sl) >>> 0, MIX1[0], MIX1[1]);
  // x = (x ^ (x >> 27)) * MIX2
  [sh, sl] = shr(h, l, 27);
  [h, l] = mul64((h ^ sh) >>> 0, (l ^ sl) >>> 0, MIX2[0], MIX2[1]);
  // x ^ (x >> 31)
  [sh, sl] = shr(h, l, 31);
  return [(h ^ sh) >>> 0, (l ^ sl) >>> 0];
}

/** A number in [0, 1) of a seat and a purpose (rcssmonitor's chance()). */
export function chance(index: number, row: number, seat: number, what: number): number {
  // ((index + 1) << 56) ^ (row << 40) ^ (seat << 16) ^ what
  const [h] = mix64((((index + 1) << 24) ^ (row << 8)) >>> 0, ((seat << 16) ^ what) >>> 0);
  return (h >>> 8) / 2 ** 24; // the top 24 bits
}

type Rgb = readonly [number, number, number];
const hex = (v: number): Rgb => [(v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff];

/** What the others in a crowd wear: mostly dark and plain (a color and its weight). */
const CLOTHES: readonly (readonly [Rgb, number])[] = [
  [hex(0x1c1c1e), 18], // black
  [hex(0x3a3c40), 15], // charcoal
  [hex(0x232c45), 14], // navy
  [hex(0x3f5575), 12], // denim
  [hex(0x7c7e80), 10], // gray
  [hex(0xd8d6d0), 9], // white
  [hex(0xa8987a), 6], // beige
  [hex(0x5a402e), 5], // brown
  [hex(0x4d5538), 4], // olive
  [hex(0x8a2626), 3], // red
  [hex(0x5c1f2e), 2], // maroon
  [hex(0xc8a832), 2], // mustard
];
const SKIN = [0xe9c4a6, 0xd2a07c, 0xa87450, 0x6e462e, 0x482e22].map(hex);
const HAIR = hex(0x221b16);
const PANTS = [0x1e222a, 0x2e3d58, 0x3a3a3a, 0x6a6254].map(hex);
const SHOES = hex(0x181818);
const SEAT_COLOR = hex(0x2b406c); // the seats' blue
const SEAT_PAN = hex(0x223358);
const STEP_RISER = hex(0x555558); // the concrete behind the seats
// The floor in front of the seats, in the shade of the row (it faces the sky: lit more than the risers).
const STEP_TREAD = hex(0x38393c);
const STAIR = hex(0x747370); // the stairs of the aisles
const STAIR_EDGE = hex(0x9c9452); // their nosings, painted yellow (worn)
const TUNNEL = hex(0x121213);
const LINTEL = hex(0x6a6a6c);
const FRONT_WALL = hex(0x242e2a);
const FRONT_EDGE = hex(0xb8b8b0);
const CONCRETE = hex(0x8b8883);

/** A color times k, each channel rounded and within 0-255. */
const scaled = (c: Rgb, k: number): Rgb =>
  c.map((v) => Math.min(255, Math.max(0, Math.round(v * k)))) as unknown as Rgb;

function pick(r: number): Rgb {
  const total = CLOTHES.reduce((s, [, w]) => s + w, 0);
  let at = r * total;
  for (const [color, weight] of CLOTHES) {
    if (at < weight) {
      return color;
    }
    at -= weight;
  }
  return CLOTHES[0]?.[0] ?? HAIR;
}

/** A stand's image: RGBA pixels, row by row from the top. */
export interface StandImage {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

/**
 * The image of a stand: the crowd and the seats, the stairs and the
 * vomitories, the walkway of the top row, the walls.
 * @param left the left team's color (its fans toward the left end, x < 0)
 * @param right the right team's
 */
export function standImage(index: number, left: string, right: string): StandImage {
  const st = stand(index);
  const W = imageWidth(index);
  const H = imageHeight();
  const L = st.halfLength;
  const data = new Uint8ClampedArray(W * H * 4);
  const fill = (x0: number, x1: number, y0: number, y1: number, c: Rgb) => {
    for (let y = Math.max(0, y0); y < Math.min(H, y1); ++y) {
      for (let x = Math.max(0, x0); x < Math.min(W, x1); ++x) {
        const i = (y * W + x) * 4;
        data[i] = c[0];
        data[i + 1] = c[1];
        data[i + 2] = c[2];
        data[i + 3] = 255;
      }
    }
  };
  fill(0, W, 0, H, STEP_RISER);
  const teams: [Rgb, Rgb] = [parseRgb(left) ?? [255, 255, 255], parseRgb(right) ?? [255, 255, 255]];
  const ppm = S.pixelsPerMeter;
  // The rows of seats, and the crowd.
  const behindGoal = index >= 2;
  const seats = Math.round((2 * L) / S.seat);
  const inAisle = (a: number, margin: number) => {
    const k = Math.round(a / S.aisleEvery);
    return Math.abs(a - k * S.aisleEvery) < S.aisleWidth * 0.5 + margin;
  };
  const [firstTunnelRow, lastTunnelRow] = S.tunnelRows;
  const inTunnel = (a: number, row: number) =>
    row >= firstTunnelRow &&
    row <= lastTunnelRow &&
    [-35, -7, 7, 35].some((c) => Math.abs(c) + 1.5 < L && Math.abs(a - c) < S.tunnelHalfWidth);
  for (let r = 0; r < S.rows; ++r) {
    const t = rowTop(r);
    if (r === S.rows - 1) {
      // The top row, a walkway: the treads' color over its whole band, the
      // riser's part too (on no face, but where the image is made smaller
      // far away, it would tinge the walkway's back edge). The stairs have
      // come up to it in the row before. The other rows' crowds do not
      // change: chance() is of each row's own seats.
      fill(0, W, t, t + S.rowPixels, STEP_TREAD);
      continue;
    }
    fill(0, W, t, t + RISER_PX, STEP_RISER);
    fill(0, W, t + RISER_PX, t + S.rowPixels, STEP_TREAD);
    for (let i = 0; i < seats; ++i) {
      const a = -L + (i + 0.5) * S.seat;
      const p0 = Math.floor((a - S.seat * 0.5 + L) * ppm);
      const p1 = Math.min(W, Math.floor((a + S.seat * 0.5 + L) * ppm));
      const w = p1 - p0;
      if (w <= 0) {
        continue;
      }
      if (inAisle(a, 0)) {
        // The stairs: two steps a row, their nosings yellow.
        fill(p0, p1, t, t + S.rowPixels, STAIR);
        fill(p0, p1, t + RISER_PX - 1, t + RISER_PX, STAIR_EDGE);
        fill(p0, p1, t + S.rowPixels - 1, t + S.rowPixels, STAIR_EDGE);
        continue;
      }
      if (inAisle(a, S.seat * 0.5)) {
        continue; // the gap by the stairs
      }
      if (inTunnel(a, r)) {
        // The mouth of a vomitory, a lintel over it in its top row.
        fill(p0, p1, t, t + S.rowPixels, TUNNEL);
        if (r === lastTunnelRow) {
          fill(p0, p1, t, t + 3, LINTEL);
        }
        continue;
      }
      // The seat: its back against the riser, its pan on the tread.
      fill(p0 + 1, p1 - 1, t + 6, t + RISER_PX, SEAT_COLOR);
      fill(p0 + 1, p1 - 1, t + RISER_PX, t + RISER_PX + 4, SEAT_PAN);
      // Taken: along a side, more in the middle than toward the corners;
      // behind a goal, about as full all along.
      const edge = Math.abs(a) / L;
      const taken =
        (behindGoal ? 0.88 - 0.25 * edge * edge : 0.93 - 0.5 * edge * edge * edge) - 0.006 * K * r;
      if (chance(index, r, i, 1) > taken) {
        continue;
      }
      // A fan, of the team whose end is nearer (behind a goal, mostly the
      // team that keeps it), or one of the others.
      const at = place(st, a, 0, r * S.tread);
      const fanShare = behindGoal ? 0.7 : 0.45 + 0.2 * edge;
      let shirt: Rgb;
      if (chance(index, r, i, 2) < fanShare) {
        const ofLeft = chance(index, r, i, 3) < 1 / (1 + Math.exp(at[0] / 14));
        const team = teams[ofLeft ? 0 : 1];
        const k = chance(index, r, i, 4);
        shirt =
          k < 0.7
            ? scaled(team, 0.9 + 0.2 * chance(index, r, i, 5))
            : k < 0.85
              ? scaled(team, 0.6)
              : pick(chance(index, r, i, 5));
      } else {
        shirt = pick(chance(index, r, i, 5));
      }
      const skin = SKIN[Math.floor(chance(index, r, i, 6) * 5) % 5] ?? HAIR;
      const pants = PANTS[Math.floor(chance(index, r, i, 7) * 4) % 4] ?? HAIR;
      const shade = scaled(shirt, 0.72);
      const jitter = Math.floor(chance(index, r, i, 8) * 3) - 1;
      const cx = p0 + Math.trunc(w / 2) + jitter;
      // Seated, seen from the pitch: the legs and the shoes on the tread,
      // the body, the arms and the hands on the lap, the neck and the head
      // (its corners cut round) up the riser.
      fill(cx - 4, cx + 4, t + RISER_PX, t + RISER_PX + 3, pants); // the thighs and the knees
      fill(cx - 3, cx - 1, t + RISER_PX, t + RISER_PX + 6, pants);
      fill(cx + 1, cx + 3, t + RISER_PX, t + RISER_PX + 6, pants);
      fill(cx - 3, cx - 1, t + RISER_PX + 6, t + RISER_PX + 7, SHOES);
      fill(cx + 1, cx + 3, t + RISER_PX + 6, t + RISER_PX + 7, SHOES);
      fill(cx - 3, cx + 3, t + 7, t + RISER_PX + 1, shirt);
      fill(cx - 4, cx + 4, t + 8, t + 10, shirt); // the shoulders
      fill(cx - 4, cx - 3, t + 8, t + RISER_PX, shade); // the arms, in the shade a little
      fill(cx + 3, cx + 4, t + 8, t + RISER_PX, shade);
      fill(cx - 3, cx - 1, t + RISER_PX - 1, t + RISER_PX + 1, skin); // the hands
      fill(cx - 1, cx + 1, t + 6, t + 7, skin); // the neck
      fill(cx - 2, cx + 2, t + 2, t + 6, skin);
      fill(cx - 1, cx + 1, t + 1, t + 2, skin);
      if (chance(index, r, i, 9) < 0.6) {
        fill(cx - 2, cx + 2, t + 2, t + 3, HAIR);
        fill(cx - 1, cx + 1, t + 1, t + 2, HAIR);
      }
    }
  }
  // The front wall: dark, a pale line at its top; the concrete.
  fill(0, W, wallTop(), wallTop() + WALL_PX, FRONT_WALL);
  fill(0, W, wallTop(), wallTop() + 3, FRONT_EDGE);
  fill(0, W, concreteTop(), concreteTop() + CONCRETE_PX, CONCRETE);
  return { width: W, height: H, data };
}

/** The four stands, lit as the other solids, each with its own crowd in the team colors. */
export class Stands {
  readonly group = new Group();
  private readonly meshes: Mesh[] = [];
  private readonly textures: DataTexture[] = [];
  private readonly materials: MeshLambertMaterial[] = [];
  private readonly geometries: BufferGeometry[] = [];
  private drawn = '';

  constructor(anisotropy: number) {
    for (let index = 0; index < S.count; ++index) {
      const m = standMesh(index);
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(m.positions, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(m.normals, 3));
      geometry.setAttribute('uv', new Float32BufferAttribute(m.uvs, 2));
      // Of the image's size from the start: a texture keeps the size it was first sent to the GPU with.
      const W = imageWidth(index);
      const H = imageHeight();
      const texture = new DataTexture(
        new Uint8ClampedArray(W * H * 4),
        W,
        H,
        RGBAFormat,
        UnsignedByteType,
      );
      texture.colorSpace = SRGBColorSpace;
      texture.magFilter = LinearFilter;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      texture.anisotropy = anisotropy;
      const material = new MeshLambertMaterial({ map: texture });
      const mesh = new Mesh(geometry, material);
      this.geometries.push(geometry);
      this.textures.push(texture);
      this.materials.push(material);
      this.meshes.push(mesh);
      this.group.add(mesh);
    }
  }

  /** The crowds in the colors of the left and the right team, painted again when they change. */
  update(colors: readonly [string, string]): void {
    const key = colors.join(',');
    if (key === this.drawn) {
      return;
    }
    this.drawn = key;
    this.textures.forEach((texture, index) => {
      const image = standImage(index, colors[0], colors[1]);
      (texture.image.data as Uint8ClampedArray).set(image.data);
      texture.needsUpdate = true;
    });
  }

  /** A stand with the camera inside it is not drawn. */
  follow(camera: { x: number; y: number; z: number }): void {
    this.meshes.forEach((mesh, index) => {
      mesh.visible = !insideStand(index, camera);
    });
  }

  /** The stands drawn (when shown at all), by index. */
  shown(): number[] {
    return this.meshes.flatMap((m, i) => (m.visible ? [i] : []));
  }

  dispose(): void {
    for (const d of [...this.geometries, ...this.textures, ...this.materials]) {
      d.dispose();
    }
  }
}
