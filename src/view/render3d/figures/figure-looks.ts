// Each player's looks as a human figure (docs/plan/2026-12-05-00_figure-motion.md
// 4.5, S7): rcssmonitor's FigureLooks (src/view3d/figure_looks). Its body
// of the figure pack's (by the option, men and women mixed or one of
// them), its hairstyle (and the extras, a beard), the colors of its skin
// and its hair. They are drawn by lot, but the same for the same player of
// the same team (a hash of the team's name, the side and the number): a
// frame looks the same however it is reached, and a team looks the same in
// every game, and as in rcssmonitor (the same hash and numbers, in 64-bit
// integers: BigInt).
//
// The player camera's player knows another player's looks only as far as
// it knows who it is (the opacity of its number): the colors come toward
// the standard ones by it, and the body and the hairstyle are the standard
// ones unless it is sure (blend()), as the height. No three.js: the colors
// are [r, g, b], 0 to 1 (sRGB).

/** A color: r, g, b (0 to 1, sRGB). */
export type Rgb = readonly [number, number, number];

/** How a player looks as a human figure (rcssmonitor's FigureLook). */
export interface FigureLook {
  /** Of the figure pack's bodies (FigureCast). */
  readonly body: number;
  /** The hairstyles worn (the body's bits). */
  readonly hair: number;
  readonly skin: Rgb;
  readonly hairColor: Rgb;
}

/** Whose a body of a figure pack is. */
export enum FigureSex {
  Any,
  Male,
  Female,
}

/** The bodies drawn (figure_bodies_3d): men and women mixed, or one of them. */
export const FIGURE_BODIES = ['mixed', 'male', 'female'] as const;
export type FigureBodies = (typeof FIGURE_BODIES)[number];

/** A body of a figure pack, as the looks are drawn from it (rcssmonitor's FigureCast::Body). */
export interface FigureCastBody {
  readonly sex: FigureSex;
  /** One of them worn, each as often: bits. */
  readonly hairstyles: readonly number[];
  /** Worn by a player not known for sure. */
  readonly standardHair: number;
  /** Each worn by its chance, over a hairstyle (a beard). */
  readonly extras: readonly { readonly bit: number; readonly chance: number }[];
}

/** The bodies of a figure pack (rcssmonitor's FigureCast). */
export type FigureCast = readonly FigureCastBody[];

/** The colors of the skin, from light to dark: a player's is somewhere between two next to each other. */
export const SKINS: readonly Rgb[] = [
  [0.96, 0.8, 0.69],
  [0.91, 0.72, 0.59],
  [0.84, 0.64, 0.5], // the standard
  [0.72, 0.52, 0.38],
  [0.56, 0.38, 0.26],
  [0.4, 0.26, 0.18],
];

/** The colors of the hair, and how often each is drawn. */
export const HAIRS: readonly { readonly color: Rgb; readonly weight: number }[] = [
  { color: [0.05, 0.04, 0.035], weight: 0.3 }, // black
  { color: [0.1, 0.06, 0.035], weight: 0.3 }, // dark brown (the standard)
  { color: [0.26, 0.16, 0.09], weight: 0.18 }, // brown
  { color: [0.6, 0.46, 0.27], weight: 0.08 }, // dark blond
  { color: [0.8, 0.67, 0.4], weight: 0.08 }, // blond
  { color: [0.46, 0.19, 0.08], weight: 0.06 }, // red
];

/** The standard skin and hair. */
export const STANDARD_SKIN: Rgb = [0.84, 0.64, 0.5];
export const STANDARD_HAIR: Rgb = [0.1, 0.06, 0.035];

const MASK = (1n << 64n) - 1n;

/** Numbers drawn by lot from a seed (splitmix64): the same seed, the same numbers. */
class Lot {
  constructor(private state: bigint) {}

  /** From 0 up to 1. */
  next(): number {
    this.state = (this.state + 0x9e3779b97f4a7c15n) & MASK;
    let z = this.state;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK;
    z ^= z >> 31n;
    return Number(z >> 11n) * (1 / 9007199254740992);
  }
}

const utf8 = new TextEncoder();

/** A hash (FNV-1a, 64 bits) of the team (its UTF-8 bytes), the side ('l', 'r' or 'n') and the number. */
export function seedOf(side: string, unum: number, team: string): bigint {
  let h = 0xcbf29ce484222325n;
  const add = (c: number) => {
    h = ((h ^ BigInt(c & 0xff)) * 0x100000001b3n) & MASK;
  };
  for (const c of utf8.encode(team)) add(c);
  add('|'.charCodeAt(0));
  add((side === 'l' || side === 'r' ? side : 'n').charCodeAt(0));
  add(unum & 0xff);
  return h;
}

/** The bodies of a sex: its own and anyone's, in the order of the pack; all of them if none is. */
function bodiesOf(cast: FigureCast, sex: FigureSex): number[] {
  const list: number[] = [];
  cast.forEach((b, i) => {
    if (b.sex === sex || b.sex === FigureSex.Any) list.push(i);
  });
  return list.length > 0 ? list : cast.map((_, i) => i);
}

/** One of a list by a number drawn from 0 up to 1. */
function pick<T>(list: readonly T[], along: number): T {
  const n = list.length;
  return list[Math.min(n - 1, Math.max(0, Math.trunc(along * n)))] as T;
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/**
 * The standard looks (of a player not known for sure): the first man's
 * body of the pack, with its standard hairstyle (the first woman's with
 * women only), and the standard colors.
 */
export function standardLook(bodies: FigureBodies, cast: FigureCast): FigureLook {
  if (cast.length === 0) {
    return { body: 0, hair: 0, skin: STANDARD_SKIN, hairColor: STANDARD_HAIR };
  }
  const body = bodiesOf(cast, bodies === 'female' ? FigureSex.Female : FigureSex.Male)[0] ?? 0;
  return {
    body,
    hair: cast[body]?.standardHair ?? 0,
    skin: STANDARD_SKIN,
    hairColor: STANDARD_HAIR,
  };
}

/**
 * A player's own looks.
 * @param side its side ('l', 'r')
 * @param unum its number
 * @param team its team's name (may be empty)
 * @param bodies the option: men and women mixed, or one of them
 * @param cast the bodies of the figure pack
 */
export function lookOf(
  side: string,
  unum: number,
  team: string,
  bodies: FigureBodies,
  cast: FigureCast,
): FigureLook {
  const lot = new Lot(seedOf(side, unum, team));

  // the body, by the option: of men and women (each half), or of one of
  // them; one of the bodies of that sex by the same number, so that as
  // many numbers are drawn for any pack
  const sex = lot.next();
  let body = 0;
  if (cast.length > 0) {
    if (bodies === 'female') body = pick(bodiesOf(cast, FigureSex.Female), sex);
    else if (bodies === 'male') body = pick(bodiesOf(cast, FigureSex.Male), sex);
    else if (sex < 0.5) body = pick(bodiesOf(cast, FigureSex.Female), sex / 0.5);
    else body = pick(bodiesOf(cast, FigureSex.Male), (sex - 0.5) / 0.5);
  }

  // one of the body's hairstyles; the first extra (a man's beard) by the
  // next number, the others after the colors
  const style = lot.next();
  const firstExtra = lot.next();
  const b = cast[body];
  let hair = b && b.hairstyles.length > 0 ? pick(b.hairstyles, style) : 0;

  // the skin anywhere along its colors
  const along = lot.next() * (SKINS.length - 1);
  const k = Math.min(SKINS.length - 2, Math.trunc(along));
  const skin = mix(SKINS[k] as Rgb, SKINS[k + 1] as Rgb, along - k);

  // the hair's color by how often each is
  const total = HAIRS.reduce((s, h) => s + h.weight, 0);
  let draw = lot.next() * total;
  let hairColor = (HAIRS[0] as (typeof HAIRS)[number]).color;
  for (const h of HAIRS) {
    if (draw < h.weight) {
      hairColor = h.color;
      break;
    }
    draw -= h.weight;
  }

  b?.extras.forEach((e, i) => {
    const chance = i === 0 ? firstExtra : lot.next();
    if (chance < e.chance) hair |= e.bit;
  });
  return { body, hair, skin, hairColor };
}

/**
 * The looks as known for sure as certainty (0 to 1): the colors between
 * the standard ones and the own ones, the body and the hairstyle the own
 * ones only at 1.
 */
export function blendLook(own: FigureLook, standard: FigureLook, certainty: number): FigureLook {
  if (certainty >= 1) return own;
  if (certainty <= 0) return standard;
  return {
    body: standard.body,
    hair: standard.hair,
    skin: mix(standard.skin, own.skin, certainty),
    hairColor: mix(standard.hairColor, own.hairColor, certainty),
  };
}
