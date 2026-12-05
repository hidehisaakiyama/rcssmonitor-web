// The credits of the human figures' assets, shown under the Model in the
// Players & Ball tab (as rcssmonitor's Credits line and its tooltip) and in
// Help > About (docs/plan/2026-12-05-00_figure-motion.md D8). The text is
// rcssmonitor's figure.json's of its bundled packs. Without three.js, so
// that the dialogs import it without loading the 3D view.

/** One asset's credit (rcssmonitor's FigureCredit). */
export interface FigureCredit {
  readonly title: string;
  readonly author: string;
  readonly license: string;
  readonly url: string;
}

/**
 * The Mannequin and its motion (rcssmonitor's
 * resources/figures/mannequin/figure.json): its clips, walking and jogging
 * backward and sideways (Phase 3), the slide and getting up (Phase 4).
 */
export const MANNEQUIN_CREDITS: readonly FigureCredit[] = [
  {
    title: 'Universal Animation Library [Standard]',
    author: 'Quaternius',
    license: 'CC0 1.0',
    url: 'https://quaternius.com/packs/universalanimationlibrary.html',
  },
  {
    title:
      'The 100STYLE Dataset (Neutral: a cycle each of walking and jogging backward and sideways, cut, looped and thinned to 30 fps)',
    author: 'Ian Mason',
    license: 'CC BY 4.0',
    url: 'https://www.ianxmason.com/100style/',
  },
  {
    title: 'Universal Animation Library 2 [Standard] (the slide and getting up)',
    author: 'Quaternius',
    license: 'CC0 1.0',
    url: 'https://quaternius.com/packs/universalanimationlibrary2.html',
  },
];

/**
 * The Human pack (rcssmonitor's resources/figures/human/figure.json): its
 * bodies, then the credits of the Mannequin's motion that moves them
 * (rcssmonitor's FigurePack::allCredits()).
 */
export const HUMAN_CREDITS: readonly FigureCredit[] = [
  {
    title: 'Universal Base Characters [Standard]',
    author: 'Quaternius',
    license: 'CC0 1.0',
    url: 'https://quaternius.com/packs/universalbasecharacters.html',
  },
  ...MANNEQUIN_CREDITS,
];

/** "Quaternius (CC0 1.0); ...": who and which license, once each (rcssmonitor's FigurePack::creditLine()). */
export function creditLine(credits: readonly FigureCredit[]): string {
  const parts: string[] = [];
  for (const c of credits) {
    let s = c.author === '' ? c.title : c.author;
    if (c.license !== '') {
      s += s === '' ? c.license : ` (${c.license})`;
    }
    if (s !== '' && !parts.includes(s)) {
      parts.push(s);
    }
  }
  return parts.join('; ');
}

/** "<title> by <author> (<license>)" (rcssmonitor's FigureCredit::text()). */
export function creditTitle(c: FigureCredit): string {
  let s = c.title;
  if (c.author !== '') {
    s += (s === '' ? '' : ' by ') + c.author;
  }
  if (c.license !== '') {
    s += s === '' ? c.license : ` (${c.license})`;
  }
  return s;
}

/** Each credit on a line, its URL on the next one, indented (rcssmonitor's FigurePack::creditText()). */
export function creditText(credits: readonly FigureCredit[]): string {
  return credits
    .map((c) => {
      const s = creditTitle(c);
      return c.url === '' ? s : s === '' ? c.url : `${s}\n  ${c.url}`;
    })
    .filter((s) => s !== '')
    .join('\n');
}
