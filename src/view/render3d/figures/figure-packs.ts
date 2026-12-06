// The bundled figure packs' bodies (docs/plan/2026-12-05-00_figure-motion.md
// 4.5): rcssmonitor's FigureBodySpec and FigurePack::cast(), as far as its
// two bundled packs go (resources/figures/mannequin, human): which model
// each body is, how its materials are painted, the hairstyles and the
// extras it wears. No three.js and no assets: the models are named by
// file, gltf.ts loads them; the unit tests read the casts.
import { type FigureCast, FigureSex } from './figure-looks';

/** A body of a pack and how it is painted (rcssmonitor's FigureBodySpec). */
export interface BodySpec {
  /** Its model's file (models/); null: the motion's own model. */
  readonly file: string | null;
  readonly sex: FigureSex;
  /** The materials in the player's (team or state) color. */
  readonly team: readonly string[];
  /** The materials in the hair's color (the eyebrows, the hairstyles, the extras). */
  readonly hair: readonly string[];
  /** The materials of the skin, the uniform painted over it (figure-uniform.ts). */
  readonly uniform: readonly string[];
  /** The hairstyles (materials): a player wears one; each a bit by its place. */
  readonly hairstyles: readonly string[];
  /** The one of a player not known for sure (its place). */
  readonly standardHairstyle: number;
  /** The extras (materials), each worn by its chance: bits after the hairstyles'. */
  readonly extras: readonly { readonly material: string; readonly chance: number }[];
}

/** The Mannequin pack's body: the motion's model, all in the player's color but its joints. */
export const MANNEQUIN_BODIES: readonly BodySpec[] = [
  {
    file: null,
    sex: FigureSex.Any,
    team: ['M_Main'],
    hair: [],
    uniform: [],
    hairstyles: [],
    standardHairstyle: 0,
    extras: [],
  },
];

/**
 * The Human pack's bodies: a man and a woman of the Universal Base
 * Characters (models/README.md), in the uniform over the skin, the
 * eyebrows and the hairstyles in the hair's color, the eyes as they are.
 */
export const HUMAN_BODIES: readonly BodySpec[] = [
  {
    file: 'BaseCharacterMale.glb',
    sex: FigureSex.Male,
    team: [],
    hair: ['Eyebrows', 'Hair_SimpleParted', 'Hair_Buzzed', 'Hair_Beard'],
    uniform: ['Body'],
    hairstyles: ['Hair_SimpleParted', 'Hair_Buzzed'],
    standardHairstyle: 0,
    extras: [{ material: 'Hair_Beard', chance: 0.3 }],
  },
  {
    file: 'BaseCharacterFemale.glb',
    sex: FigureSex.Female,
    team: [],
    hair: ['Eyebrows', 'Hair_Buns', 'Hair_Long', 'Hair_BuzzedFemale'],
    uniform: ['Body'],
    hairstyles: ['Hair_Buns', 'Hair_Long', 'Hair_BuzzedFemale'],
    standardHairstyle: 2,
    extras: [],
  },
];

/** A material's bit of a body: a hairstyle's by its place, an extra's after them; 0 for the others (rcssmonitor's FigureBodySpec::bitOf()). */
export function bitOf(spec: BodySpec, material: string): number {
  const h = spec.hairstyles.indexOf(material);
  if (h >= 0) return 1 << h;
  const e = spec.extras.findIndex((x) => x.material === material);
  return e >= 0 ? 1 << (spec.hairstyles.length + e) : 0;
}

/** The bodies of a pack as the looks are drawn from them (rcssmonitor's FigurePack::cast()). */
export function castOf(bodies: readonly BodySpec[]): FigureCast {
  return bodies.map((b) => ({
    sex: b.sex,
    hairstyles: b.hairstyles.map((h) => bitOf(b, h)),
    standardHair: b.hairstyles.length === 0 ? 0 : bitOf(b, b.hairstyles[b.standardHairstyle] ?? ''),
    extras: b.extras.map((e) => ({ bit: bitOf(b, e.material), chance: e.chance })),
  }));
}
