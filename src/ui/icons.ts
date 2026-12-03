// Tool bar icons: rcssmonitor's (icons/svg/, docs/icons.md), 16 x 16 SVG
// drawn in the colors of the light color scheme. Ten are copies of
// soccerwindow2's (named below); both are GPL-3.0-or-later. For the dark
// color scheme the colors are replaced by those of ICON_PALETTE, as
// rcssmonitor's generate.sh does with palette.txt
// (docs/plan/2026-12-02-00_desktop-port.md §E, W1).
//
// The 3D view and the viewpoints have no rcssmonitor icon: they are drawn
// here in the same manner (U32).

/** Each color of the icons: its role, in the light and the dark color schemes (rcssmonitor's icons/palette.txt). */
export const ICON_PALETTE: readonly (readonly [role: string, light: string, dark: string])[] = [
  // lines and glyphs
  ['fg', '#303030', '#e0e0e0'],
  // secondary lines and shapes
  ['fg2', '#7a7a7a', '#a0a0a0'],
  // fill of sheets of paper and labels
  ['paper', '#ffffff', '#505050'],
  // folders
  ['folder', '#f4c542', '#e3b23c'],
  ['folder_back', '#c99a1e', '#9c7716'],
  // accent colors
  ['blue', '#3b78d8', '#5a96f0'],
  ['red', '#d93a2f', '#ef5345'],
  // players (the color of the players in the field: #ffd700)
  ['yellow', '#f5c800', '#ffd700'],
  // the field state in the data (the color of the field: #1fa01f)
  ['field', '#1fa01f', '#3cbf4c'],
  // the debug server
  ['orange', '#e8730c', '#ff9a3c'],
  // debug view
  ['pink', '#e0247a', '#ff5aa5'],
  ['green', '#18a84e', '#42d67a'],
  // the lines of the field (white in both color schemes)
  ['field_line', '#f8f8f8', '#f8f8f8'],
];

/** The icons' bodies, in the light colors only. */
const SOURCES = {
  // open: open a game log to replay (a folder and a triangle) (soccerwindow2's open_rcg.svg)
  open:
    '<path d="M1.5,14.5 V4.5 H5.5 L6.5,5.5 H11.5 V14.5 Z" fill="#c99a1e" stroke="#303030"/>' +
    '<path d="M1.5,14.5 L4.5,8.5 H15.5 L12.5,14.5 Z" fill="#f4c542" stroke="#303030" stroke-linejoin="round"/>' +
    '<path d="M11,0 L15,3.5 L11,7 Z" fill="#303030"/>',
  // connect: connect to the server (a plug in its socket)
  connect:
    '<rect x="0" y="7" width="3" height="2" fill="#303030"/>' +
    '<rect x="3" y="4" width="5" height="8" rx="1" fill="#303030"/>' +
    '<rect x="8" y="5" width="4" height="1" fill="#303030"/>' +
    '<rect x="8" y="10" width="4" height="1" fill="#303030"/>' +
    '<path d="M10.5,2.5 H14.5 V13.5 H10.5" fill="none" stroke="#303030"/>',
  // disconnect: disconnect from the server (the plug pulled out of its socket)
  disconnect:
    '<rect x="0" y="7" width="1" height="2" fill="#303030"/>' +
    '<rect x="1" y="4" width="5" height="8" rx="1" fill="#303030"/>' +
    '<rect x="6" y="5" width="3" height="1" fill="#303030"/>' +
    '<rect x="6" y="10" width="3" height="1" fill="#303030"/>' +
    '<path d="M10.5,2.5 H14.5 V13.5 H10.5" fill="none" stroke="#303030"/>',
  // kick_off: the referee's kick off (a ball)
  kickOff:
    '<circle cx="8" cy="8" r="6.5" fill="#ffffff" stroke="#303030"/>' +
    '<path d="M8,5 L10.9,7.1 L9.8,10.5 H6.2 L5.1,7.1 Z" fill="#303030"/>' +
    '<path d="M8,5 V1.5 M10.9,7.1 L14.2,6 M9.8,10.5 L11.8,13.3 M6.2,10.5 L4.2,13.3 M5.1,7.1 L1.8,6" fill="none" stroke="#303030"/>',
  // live_mode: live mode (LIVE in red) (soccerwindow2's logplayer_live_mode.svg)
  live: '<path d="M0,3 H2 V11 H3 V13 H0 Z M4,3 H6 V13 H4 Z M7,3 H9 L9.5,8.5 L10,3 H12 L10.5,13 H8.5 Z M13,3 H16 V5 H14 V7 H16 V9 H14 V11 H16 V13 H13 Z" fill="#d93a2f"/>',
  // live_delay: draw a live game some seconds behind (a stopwatch at a quarter to); for W8
  liveDelay:
    '<rect x="6" y="0" width="4" height="2" fill="#303030"/>' +
    '<rect x="7" y="2" width="2" height="1" fill="#303030"/>' +
    '<circle cx="8" cy="9" r="5.5" fill="#ffffff" stroke="#303030"/>' +
    '<rect x="7" y="5" width="2" height="5" fill="#303030"/>' +
    '<rect x="4" y="8" width="4" height="2" fill="#303030"/>',
  // view_3d (not in rcssmonitor): the 3D view (3D in the letters of LIVE)
  view3d:
    '<path d="M2,3 H7 V13 H2 V11 H5 V9 H3 V7 H5 V5 H2 Z" fill="#303030"/>' +
    '<path d="M9,3 H12.5 L14,4.5 V11.5 L12.5,13 H9 Z M11,5 V11 H12 V5 Z" fill="#303030" fill-rule="evenodd"/>',
  // play: play forward (a triangle pointing to the right) (soccerwindow2's logplayer_play_forward.svg)
  play: '<path d="M5,3 L10,8 L5,13 Z" fill="#303030"/>',
  // stop: stop (a square) (soccerwindow2's logplayer_stop.svg)
  stop: '<rect x="4" y="4" width="8" height="8" fill="#303030"/>',
  // step_back: one step back (a bar and a triangle) (soccerwindow2's logplayer_one_step_back.svg)
  stepBackward:
    '<rect x="4" y="3" width="2" height="10" fill="#303030"/>' +
    '<path d="M12,3 L7,8 L12,13 Z" fill="#303030"/>',
  // step_forward: one step forward (a triangle and a bar) (soccerwindow2's logplayer_one_step_forward.svg)
  stepForward:
    '<path d="M4,3 L9,8 L4,13 Z" fill="#303030"/>' +
    '<rect x="10" y="3" width="2" height="10" fill="#303030"/>',
  // slower: decelerate the replay (a triangle pointing down and minus) (soccerwindow2's logplayer_shift_down.svg)
  decelerate:
    '<path d="M2,3 H12 L7,8 Z" fill="#303030"/>' +
    '<rect x="9" y="11" width="6" height="2" fill="#303030"/>',
  // faster: accelerate the replay (a triangle pointing up and plus) (soccerwindow2's logplayer_shift_up.svg)
  accelerate:
    '<path d="M2,13 H12 L7,8 Z" fill="#303030"/>' +
    '<path d="M9,4 H15 V6 H9 Z M11,2 H13 V8 H11 Z" fill="#303030"/>',
  // prev_score: jump to the previous goal (a triangle and G) (soccerwindow2's logplayer_go_prev_score.svg)
  previousScore:
    '<path d="M6,3 L1,8 L6,13 Z" fill="#303030"/>' +
    '<path d="M14,5.5 C14,4.5 13,4 11.5,4 C9.5,4 9,5.5 9,8 C9,10.5 9.5,12 11.5,12 C13,12 14,11.5 14,10 V8.5 H11.5" fill="none" stroke="#303030" stroke-width="2"/>',
  // next_score: jump to the next goal (a triangle and G) (soccerwindow2's logplayer_go_next_score.svg)
  nextScore:
    '<path d="M1,3 L6,8 L1,13 Z" fill="#303030"/>' +
    '<path d="M14,5.5 C14,4.5 13,4 11.5,4 C9.5,4 9,5.5 9,8 C9,10.5 9.5,12 11.5,12 C13,12 14,11.5 14,10 V8.5 H11.5" fill="none" stroke="#303030" stroke-width="2"/>',
  // viewpoints (not in rcssmonitor): the viewpoints of the whole pitch (a viewfinder around the pitch)
  viewpoints:
    '<path d="M1.5,5 V1.5 H5 M11,1.5 H14.5 V5 M14.5,11 V14.5 H11 M5,14.5 H1.5 V11" fill="none" stroke="#303030"/>' +
    '<rect x="3" y="5" width="10" height="6" fill="#1fa01f"/>' +
    '<rect x="7.5" y="5" width="1" height="6" fill="#f8f8f8"/>',
  // loop: replay the game log again from the start at its end (arrows in a loop) (the shape of soccerwindow2's refresh.svg, in fg)
  loop:
    '<path d="M3,9 V6 A3,3 0 0 1 6,3 H10 A3,3 0 0 1 13,6 V6.5 M13,7 V10 A3,3 0 0 1 10,13 H6 A3,3 0 0 1 3,10 V9.5" fill="none" stroke="#303030" stroke-width="2"/>' +
    '<path d="M10,6 H16 L13,9 Z M0,10 H6 L3,7 Z" fill="#303030"/>',
} as const;

export type IconName = keyof typeof SOURCES;
export const ICON_NAMES = Object.keys(SOURCES) as IconName[];

/** The light and the dark color schemes, as the page shows them. */
export type Scheme = 'light' | 'dark';

const TO_DARK = new Map(ICON_PALETTE.map(([, light, dark]) => [light, dark]));

/** The colors (#rrggbb) an icon's body uses. */
export function iconColors(body: string): string[] {
  return [...new Set(body.match(/#[0-9a-f]{6}/g) ?? [])];
}

/** An icon's body in the light colors, as rcssmonitor's SVG file has it. */
export function iconSource(name: IconName): string {
  return SOURCES[name];
}

/**
 * The SVG of an icon for a color scheme: in the dark one, each light color
 * is replaced by its dark one (generate.sh's palette.awk).
 */
export function iconSvg(name: IconName, scheme: Scheme): string {
  const body =
    scheme === 'dark'
      ? SOURCES[name].replace(/#[0-9a-f]{6}/g, (c) => TO_DARK.get(c) ?? c)
      : SOURCES[name];
  return `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">${body}</svg>`;
}
