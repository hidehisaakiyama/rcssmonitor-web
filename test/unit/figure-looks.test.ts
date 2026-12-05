// Each player's looks as a human figure (docs/plan/2026-12-05-00_figure-motion.md
// 4.5, S7): the scenes of rcssmonitor's test/test_figure_looks.cpp
// (standards, own, otherCasts, blended), and looks that rcssmonitor's
// FigureLooks draws for the same players (the same hash and numbers).
import { describe, expect, it } from 'vitest';
import {
  blendLook,
  type FigureBodies,
  type FigureCast,
  type FigureCastBody,
  type FigureLook,
  FigureSex,
  HAIRS,
  lookOf,
  type Rgb,
  SKINS,
  standardLook,
  STANDARD_HAIR,
  STANDARD_SKIN,
} from '../../src/view/render3d/figures/figure-looks';
import { castOf, HUMAN_BODIES } from '../../src/view/render3d/figures/figure-packs';

const MAN = 0;
const WOMAN = 1;
// the man's hairstyles and his beard, the woman's hairstyles (bits of their bodies)
const SIMPLE_PARTED = 1 << 0;
const BUZZED = 1 << 1;
const BEARD = 1 << 2;
const BUNS = 1 << 0;
const LONG = 1 << 1;
const BUZZED_FEMALE = 1 << 2;

/** As the Human pack's cast. */
function humanCast(): FigureCastBody[] {
  return [
    {
      sex: FigureSex.Male,
      hairstyles: [SIMPLE_PARTED, BUZZED],
      standardHair: SIMPLE_PARTED,
      extras: [{ bit: BEARD, chance: 0.3 }],
    },
    {
      sex: FigureSex.Female,
      hairstyles: [BUNS, LONG, BUZZED_FEMALE],
      standardHair: BUZZED_FEMALE,
      extras: [],
    },
  ];
}

const ANY: FigureCastBody = { sex: FigureSex.Any, hairstyles: [], standardHair: 0, extras: [] };
const same = (a: FigureLook, b: FigureLook) =>
  a.body === b.body &&
  a.hair === b.hair &&
  a.skin.every((v, i) => v === b.skin[i]) &&
  a.hairColor.every((v, i) => v === b.hairColor[i]);
const near = (a: Rgb, b: Rgb, tolerance = 1e-5) =>
  a.every((v, i) => Math.abs(v - (b[i] ?? NaN)) < tolerance);
const male = (l: FigureLook) => l.body === MAN && [SIMPLE_PARTED, BUZZED].includes(l.hair & ~BEARD);
const female = (l: FigureLook) => l.body === WOMAN && [BUNS, LONG, BUZZED_FEMALE].includes(l.hair);

/** The looks of 198 players: 9 teams, both sides, 11 each. */
function forPlayers(f: (side: string, unum: number, team: string) => void): void {
  for (const team of [
    'HELIOS',
    'CYRUS',
    'YuShan',
    'Oxsy',
    '',
    'FCPortugal',
    'WrightEagle',
    'MT',
    'Alice',
  ]) {
    for (const side of ['l', 'r']) {
      for (let unum = 1; unum <= 11; ++unum) f(side, unum, team);
    }
  }
}

describe('the players looks', () => {
  it('the bundled Human pack casts as rcssmonitor reads its figure.json', () => {
    expect(castOf(HUMAN_BODIES)).toEqual(humanCast());
  });

  it('draw the standard looks: the first man with his standard hairstyle, the first woman with women only', () => {
    const cast = humanCast();
    for (const b of ['mixed', 'male'] as const) {
      const l = standardLook(b, cast);
      expect(l.body).toBe(MAN);
      expect(l.hair).toBe(SIMPLE_PARTED);
      expect(l.skin).toEqual(STANDARD_SKIN);
      expect(l.hairColor).toEqual(STANDARD_HAIR);
    }
    const w = standardLook('female', cast);
    expect(w.body).toBe(WOMAN);
    expect(w.hair).toBe(BUZZED_FEMALE);
    // a body of anyone's without hairstyles (the Mannequin); the woman
    // first; no woman's body: the first; no bodies at all
    expect(standardLook('female', [ANY])).toMatchObject({ body: 0, hair: 0 });
    const swapped = [cast[1] as FigureCastBody, cast[0] as FigureCastBody];
    expect(standardLook('mixed', swapped).body).toBe(1);
    expect(standardLook('female', swapped).body).toBe(0);
    expect(standardLook('female', [cast[0] as FigureCastBody]).body).toBe(0);
    expect(standardLook('mixed', [])).toMatchObject({ body: 0, hair: 0 });
  });

  it("draw a player's own looks: the same for the same player, men and women about half and half, a beard for a third of the men", () => {
    const cast = humanCast();
    const a = lookOf('l', 7, 'HELIOS', 'mixed', cast);
    expect(same(a, lookOf('l', 7, 'HELIOS', 'mixed', cast))).toBe(true);
    expect(same(a, lookOf('l', 7, 'CYRUS', 'mixed', cast))).toBe(false);
    expect(same(a, lookOf('r', 7, 'HELIOS', 'mixed', cast))).toBe(false);
    expect(same(a, lookOf('l', 8, 'HELIOS', 'mixed', cast))).toBe(false);

    let women = 0;
    let men = 0;
    let beards = 0;
    let n = 0;
    const styles = new Set<number>();
    const hairReds = new Set<number>();
    let lightest = 0;
    let darkest = 1;
    forPlayers((side, unum, team) => {
      const l = lookOf(side, unum, team, 'mixed', cast);
      ++n;
      expect(male(l) || female(l)).toBe(true);
      if (l.body === WOMAN) ++women;
      else {
        ++men;
        if (l.hair & BEARD) ++beards;
      }
      styles.add((l.body << 8) | (l.hair & ~(l.body === MAN ? BEARD : 0)));
      hairReds.add(l.hairColor[0]);
      // the skin between the lightest and the darkest, red over green over blue
      expect(l.skin[0]).toBeGreaterThanOrEqual(0.4 - 1e-5);
      expect(l.skin[0]).toBeLessThanOrEqual(0.96 + 1e-5);
      expect(l.skin[0] > l.skin[1] && l.skin[1] > l.skin[2]).toBe(true);
      lightest = Math.max(lightest, l.skin[0]);
      darkest = Math.min(darkest, l.skin[0]);
      // one body only by the option
      expect(male(lookOf(side, unum, team, 'male', cast))).toBe(true);
      expect(female(lookOf(side, unum, team, 'female', cast))).toBe(true);
    });
    expect(women).toBeGreaterThan(n * 0.35);
    expect(women).toBeLessThan(n * 0.65);
    expect(beards).toBeGreaterThan(men * 0.15);
    expect(beards).toBeLessThan(men * 0.45);
    expect(styles.size).toBe(5); // all the hairstyles
    expect(hairReds.size).toBe(HAIRS.length); // all the hair colors
    expect(lightest > 0.85 && darkest < 0.55).toBe(true);
    expect(SKINS).toHaveLength(6);
  });

  it('draw the same numbers as rcssmonitor (FNV-1a and splitmix64 in 64 bits): its looks of the same players', () => {
    // rcssmonitor's FigureLooks::of() of the Human pack's cast (2026-12-05;
    // a team's name hashed as its UTF-8 bytes)
    const cases: [string, string, number, FigureBodies, number, number, Rgb, Rgb][] = [
      [
        'HELIOS',
        'l',
        1,
        'mixed',
        0,
        2,
        [0.823433459, 0.623433471, 0.483433455],
        [0.1, 0.06, 0.035],
      ],
      [
        'HELIOS',
        'l',
        1,
        'female',
        1,
        4,
        [0.823433459, 0.623433471, 0.483433455],
        [0.1, 0.06, 0.035],
      ],
      ['CYRUS', 'r', 7, 'male', 0, 2, [0.909180105, 0.719062984, 0.588945806], [0.26, 0.16, 0.09]],
      ['', 'l', 10, 'mixed', 1, 4, [0.782451093, 0.582451105, 0.44245109], [0.1, 0.06, 0.035]],
      ['', 'l', 10, 'male', 0, 2, [0.782451093, 0.582451105, 0.44245109], [0.1, 0.06, 0.035]],
      [
        '日本語チーム',
        'r',
        3,
        'mixed',
        0,
        1,
        [0.913283646, 0.72525382, 0.596567214],
        [0.1, 0.06, 0.035],
      ],
      [
        '日本語チーム',
        'r',
        3,
        'female',
        1,
        2,
        [0.913283646, 0.72525382, 0.596567214],
        [0.1, 0.06, 0.035],
      ],
    ];
    for (const [team, side, unum, bodies, body, hair, skin, hairColor] of cases) {
      const l = lookOf(side, unum, team, bodies, humanCast());
      const what = `${team} ${side} ${unum} ${bodies}`;
      expect(l.body, what).toBe(body);
      expect(l.hair, what).toBe(hair);
      expect(near(l.skin, skin, 1e-6), what).toBe(true);
      expect(near(l.hairColor, hairColor, 1e-6), what).toBe(true);
    }
  });

  it("draw other packs' bodies: anyone's, as often each, the option's sex or all, extras each by its chance", () => {
    const human = humanCast();
    forPlayers((side, unum, team) => {
      for (const b of ['mixed', 'male', 'female'] as const) {
        const l = lookOf(side, unum, team, b, [ANY]);
        expect(l.body).toBe(0);
        expect(l.hair).toBe(0);
        // the colors as the Human's
        const h = lookOf(side, unum, team, b, human);
        expect(l.skin).toEqual(h.skin);
        expect(l.hairColor).toEqual(h.hairColor);
      }
    });
    expect(lookOf('l', 1, 'A', 'mixed', [])).toMatchObject({ body: 0, hair: 0 });

    // two men and a woman (after them): each man about as often
    const three: FigureCast = [
      { ...(human[0] as FigureCastBody), hairstyles: [1], standardHair: 1 },
      human[1] as FigureCastBody,
      human[0] as FigureCastBody,
    ];
    const counts = [0, 0, 0];
    let womenOnly = 0;
    const menOnly = [0, 0, 0];
    forPlayers((side, unum, team) => {
      const l = lookOf(side, unum, team, 'mixed', three);
      counts[l.body] = (counts[l.body] ?? 0) + 1;
      // the same lot: a woman where the Human's is a woman
      expect(l.body === 1).toBe(lookOf(side, unum, team, 'mixed', human).body === WOMAN);
      if (lookOf(side, unum, team, 'female', three).body === 1) ++womenOnly;
      const m = lookOf(side, unum, team, 'male', three).body;
      menOnly[m] = (menOnly[m] ?? 0) + 1;
    });
    expect((counts[0] ?? 0) > 30 && (counts[2] ?? 0) > 30 && (counts[1] ?? 0) > 60).toBe(true);
    expect(womenOnly).toBe(198);
    expect(menOnly[1]).toBe(0);
    expect((menOnly[0] ?? 0) > 70 && (menOnly[2] ?? 0) > 70).toBe(true);

    // men only in the pack: the option of women takes them all
    forPlayers((side, unum, team) => {
      expect(lookOf(side, unum, team, 'female', [human[0] as FigureCastBody]).body).toBe(0);
    });

    // two extras: each by its own chance, apart from each other
    const extras: FigureCast = [
      {
        ...(human[0] as FigureCastBody),
        extras: [
          { bit: 1 << 2, chance: 0.5 },
          { bit: 1 << 3, chance: 0.5 },
        ],
      },
      human[1] as FigureCastBody,
    ];
    const halfBeard: FigureCast = [
      { ...(human[0] as FigureCastBody), extras: [{ bit: BEARD, chance: 0.5 }] },
      human[1] as FigureCastBody,
    ];
    let first = 0;
    let second = 0;
    let both = 0;
    let menN = 0;
    forPlayers((side, unum, team) => {
      const l = lookOf(side, unum, team, 'male', extras);
      ++menN;
      if (l.hair & (1 << 2)) ++first;
      if (l.hair & (1 << 3)) ++second;
      if (l.hair & (1 << 2) && l.hair & (1 << 3)) ++both;
      // the first extra by the same number as the Human's beard
      expect((l.hair & (1 << 2)) !== 0).toBe(
        (lookOf(side, unum, team, 'male', halfBeard).hair & BEARD) !== 0,
      );
    });
    expect(first > menN * 0.35 && first < menN * 0.65).toBe(true);
    expect(second > menN * 0.35 && second < menN * 0.65).toBe(true);
    expect(both > menN * 0.12 && both < menN * 0.38).toBe(true);
  });

  it('blend the looks as far as known: the own ones for sure, the standard ones not at all, the colors between', () => {
    const own: FigureLook = {
      body: WOMAN,
      hair: LONG,
      skin: [0.4, 0.3, 0.2],
      hairColor: [0.8, 0.6, 0.4],
    };
    const plain = standardLook('mixed', humanCast());
    expect(same(blendLook(own, plain, 1), own)).toBe(true);
    expect(same(blendLook(own, plain, 2), own)).toBe(true);
    expect(same(blendLook(own, plain, 0), plain)).toBe(true);
    expect(same(blendLook(own, plain, -1), plain)).toBe(true);
    const half = blendLook(own, plain, 0.5);
    expect(half.body).toBe(plain.body);
    expect(half.hair).toBe(plain.hair);
    expect(
      near(half.skin, own.skin.map((v, i) => 0.5 * (v + (plain.skin[i] ?? 0))) as unknown as Rgb),
    ).toBe(true);
    expect(
      near(
        half.hairColor,
        own.hairColor.map((v, i) => 0.5 * (v + (plain.hairColor[i] ?? 0))) as unknown as Rgb,
      ),
    ).toBe(true);
    const almost = blendLook(own, plain, 0.99);
    expect(almost.body).toBe(plain.body);
    expect(
      near(
        almost.skin,
        plain.skin.map((v, i) => v + ((own.skin[i] ?? 0) - v) * 0.99) as unknown as Rgb,
      ),
    ).toBe(true);
  });
});
