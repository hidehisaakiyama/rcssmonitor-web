// The geometry of the 3D view, without three.js, so that it can be tested.
//
// Field coordinates (x to the right, y down on the 2D screen, angles
// clockwise on the screen) map to three.js world coordinates as
// X = x, Z = y and Y = height. Seen from above with -Z up, the 3D view
// shows the field as the 2D view does.
import { PITCH, Side } from '../../core/constants';
import { isAlive, isGoalie, type BallState, type PlayerState } from '../../core/frame';
import { DEG2RAD } from '../../core/geometry';
import type { PlayerType, ServerParam } from '../../core/params';
import type { Palette } from '../palette';
import type { ViewOptions } from '../view-state';

export interface World {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A field point at a height, in world coordinates. */
export function toWorld(x: number, y: number, height = 0): World {
  return { x, y: height, z: y };
}

/**
 * The rotation about the world Y axis that turns +X to a field direction
 * (degrees, clockwise on the screen). Rotating by a about Y takes +X to
 * (cos a, 0, -sin a), so the field direction d needs a = -d.
 */
export function yaw(directionDeg: number): number {
  return -directionDeg * DEG2RAD;
}

/** The height of the goals (crossbar), when the server does not give one. */
export const GOAL_HEIGHT = 2.44;

/**
 * The setting ball_size_3d (m), the 3D view's own (rcssmonitor's Options):
 * by default 0, the real size, which any value below 0.01 means too.
 */
export const BALL_SIZE_3D = { real: 0, min: 0, max: 1 } as const;

/**
 * The ball's radius in the 3D view: the setting ball_size_3d, or below 0.01
 * the real size (the server's ball_size). The 2D view's ball_size is its own.
 */
export function ballRadius(size: number, sp: ServerParam): number {
  return size >= 0.01 ? size : sp.ball_size;
}

/** The height of the ball's center: on the ground unless the show has a height. */
export function ballCenterHeight(ball: BallState, radius: number): number {
  return Math.max(0, ball.z ?? 0) + radius;
}

/**
 * The shadow's opacity: darkest on the ground, fading with the height so
 * that a high ball still shows where it is above the field.
 */
export function shadowOpacity(ball: BallState): number {
  const h = Math.max(0, ball.z ?? 0);
  return 0.45 / (1 + h / 4);
}

/** Sizes of a player figure in meters. */
export interface PlayerSize {
  /** Body radius: the player type's size. */
  readonly body: number;
  /** The circle on the ground: the kickable area, or the Player Size option. */
  readonly ground: number;
}

export function playerSize(options: ViewOptions, sp: ServerParam, type: PlayerType): PlayerSize {
  const kickable = type.player_size + type.kickable_margin + sp.ball_size;
  return {
    body: type.player_size,
    ground: options.playerSize >= 0.01 ? options.playerSize : kickable,
  };
}

/**
 * How tall a player of the type is, against the default type: its reach
 * (player_size + kickable_margin) over the default's, 0.9 to 1.1 with the
 * default parameters, or 1 without a reach (rcssmonitor
 * src/view3d/scene_builder.cpp heightRatio;
 * docs/plan/2026-12-02-00_desktop-port.md §A, W25).
 */
export function heightRatio(type: PlayerType, sp: ServerParam): number {
  const base = sp.player_size + sp.kickable_margin;
  const reach = type.player_size + type.kickable_margin;
  return base <= 0 || reach <= 0 ? 1 : reach / base;
}

/** The cylinder of a player of the default height (m). */
export const BODY_HEIGHT = 1.4;
export const HEAD_RADIUS = 0.22;
/** Between the body and the head (m). */
export const HEAD_GAP = 0.03;
/** A number label's center above the top of the head (m). */
export const LABEL_ABOVE = 0.53;
/** A person's height (m): a human figure's at the scale 1 and the height ratio 1. */
export const PERSON_HEIGHT = 1.85;
/**
 * A human figure is picked as a cylinder this many times as wide as a
 * player (player_size), scaled with the figure from a person's height:
 * the shoulders and the arms swinging.
 */
export const FIGURE_PICK_SCALE = 1.2;
/**
 * The human figures' scale, figure_scale_3d: 1 is life size (rcssmonitor
 * 20's; docs/plan/2026-12-05-00_figure-motion.md D6). The web version drew
 * them 1.2 times life size before.
 */
export const FIGURE_SCALE_3D = Object.freeze({ min: 0.8, max: 1.5, default: 1, step: 0.05 });

/**
 * How tall a player is drawn, against one of the default type: its height
 * ratio (heightRatio()), but toward 1 as far as the player camera's player
 * is not sure who it is (the opacity of its number, 0 to 1), as the height
 * would tell (rcssmonitor's SceneBuilder::addShow()).
 */
export function shownHeightRatio(ratio: number, unumOpacity: number): number {
  return 1 + (ratio - 1) * Math.min(1, Math.max(0, unumOpacity));
}

/** The heights and the width of a player drawn in 3D (m). */
export interface PlayerHeights {
  /** The cylinder of the body (or as high as it, under a figure's head). */
  readonly body: number;
  /** The center of the head. */
  readonly head: number;
  /** The top of the head. */
  readonly top: number;
  /** A human figure's height (0 for a cylinder). */
  readonly figure: number;
  /** The radius of the cylinder that picks it. */
  readonly pickRadius: number;
  /** How wide its simple shadow is. */
  readonly shadowWidth: number;
}

/**
 * The heights of a player (rcssmonitor's SceneBuilder::addShow()): a
 * cylinder as tall as its height ratio; a human figure (`figureScale` not
 * null) a person's height times the ratio times the scale, its head at the
 * top, picked as a cylinder FIGURE_PICK_SCALE times as wide as the player
 * and as much wider as the figure is taller than a person.
 * @param ratio shownHeightRatio()
 * @param bodyRadius the player's player_size (m)
 * @param figureScale figure_scale_3d for a figure; null for a cylinder
 */
export function playerHeights(
  ratio: number,
  bodyRadius: number,
  figureScale: number | null,
): PlayerHeights {
  if (figureScale === null) {
    const body = BODY_HEIGHT * ratio;
    const head = body + HEAD_GAP + HEAD_RADIUS;
    return {
      body,
      head,
      top: head + HEAD_RADIUS,
      figure: 0,
      pickRadius: bodyRadius,
      shadowWidth: 2 * bodyRadius,
    };
  }
  const figure = PERSON_HEIGHT * ratio * figureScale;
  const head = figure - HEAD_RADIUS;
  const pickRadius = (bodyRadius * FIGURE_PICK_SCALE * figure) / PERSON_HEIGHT;
  return {
    body: head - HEAD_RADIUS - HEAD_GAP,
    head,
    top: figure,
    figure,
    pickRadius,
    shadowWidth: (2 * pickRadius) / FIGURE_PICK_SCALE,
  };
}

/** The player's color, as the 2D view fills the body (PlayerPainter::drawBody). */
export function playerColor(colors: Palette, p: PlayerState): string {
  if (!isAlive(p)) {
    return '#000000';
  }
  if (p.side === Side.Left) {
    return isGoalie(p) ? colors.leftGoalie : colors.leftTeam;
  }
  if (p.side === Side.Right) {
    return isGoalie(p) ? colors.rightGoalie : colors.rightTeam;
  }
  return '#000000';
}

/** Degrees above the ground of the broadcast-like default camera. */
export const CAMERA_ELEVATION = 32;

/**
 * The default camera: on the near side (+Z), looking at the center at
 * CAMERA_ELEVATION degrees, as close as it can be with the pitch (and 2 m
 * around it) inside the canvas of `aspect` (width / height). Vertically it
 * keeps 15% free for the team logos and the score board.
 *
 * With the camera at distance D, a ground point (X, Z) projects to
 *   ndcX = X / ((D - Z cos e) tan(h)),  ndcY = -Z sin e / ((D - Z cos e) tan(v))
 * (h, v: half the horizontal and vertical fields of view, e: the elevation).
 * The near corners (Z = +b) are the widest and the lowest.
 */
export function fitCameraPosition(
  verticalFovDeg: number,
  aspect: number,
): { position: World; target: World } {
  const tanV = Math.tan((verticalFovDeg * DEG2RAD) / 2);
  const tanH = tanV * aspect;
  const e = CAMERA_ELEVATION * DEG2RAD;
  const a = PITCH.length / 2 + 2;
  const b = PITCH.width / 2 + 2;
  const across = a / (0.97 * tanH) + b * Math.cos(e);
  const down = (b * Math.sin(e)) / (0.85 * tanV) + b * Math.cos(e);
  const distance = Math.max(across, down);
  return {
    position: { x: 0, y: distance * Math.sin(e), z: distance * Math.cos(e) },
    target: { x: 0, y: 0, z: 0 },
  };
}

/**
 * A camera looking at the pitch's center from `azimuth` degrees (the field
 * direction from the center to the camera; 90 is the near touch line, +y)
 * and `elevation` degrees above the ground, as close as it can be with the
 * pitch and 2 m around it inside the canvas of `aspect`, keeping 15% of the
 * height free as fitCameraPosition does (which is this one from 90 and
 * CAMERA_ELEVATION degrees).
 *
 * With f the camera's forward, r its right and u its up, a ground corner c
 * is at depth c·f + D from a camera at distance D, and at c·r across and
 * c·u up, which do not change with D: D is the largest of
 * |c·r| / (0.97 tan h) - c·f and |c·u| / (0.85 tan v) over the corners.
 */
export function fitView(
  azimuth: number,
  elevation: number,
  verticalFovDeg: number,
  aspect: number,
): { position: World; target: World } {
  const tanV = Math.tan((verticalFovDeg * DEG2RAD) / 2);
  const tanH = tanV * aspect;
  const a = azimuth * DEG2RAD;
  const e = elevation * DEG2RAD;
  // From the center toward the camera; the camera looks the other way.
  const back = { x: Math.cos(e) * Math.cos(a), y: Math.sin(e), z: Math.cos(e) * Math.sin(a) };
  const f = { x: -back.x, y: -back.y, z: -back.z };
  // Right: forward × up, level; up: right × forward.
  const r = { x: -f.z / Math.cos(e), y: 0, z: f.x / Math.cos(e) };
  const u = {
    x: r.y * f.z - r.z * f.y,
    y: r.z * f.x - r.x * f.z,
    z: r.x * f.y - r.y * f.x,
  };
  const hx = PITCH.length / 2 + 2;
  const hz = PITCH.width / 2 + 2;
  let distance = 0;
  for (const x of [-hx, hx]) {
    for (const z of [-hz, hz]) {
      const across = x * r.x + z * r.z;
      const up = x * u.x + z * u.z;
      const depth = x * f.x + z * f.z;
      distance = Math.max(
        distance,
        Math.abs(across) / (0.97 * tanH) - depth,
        Math.abs(up) / (0.85 * tanV) - depth,
      );
    }
  }
  return {
    position: { x: back.x * distance, y: back.y * distance, z: back.z * distance },
    target: { x: 0, y: 0, z: 0 },
  };
}

/** The area the field texture covers: the pitch and its margin, centered on the origin. */
export const TEXTURE_AREA = {
  length: PITCH.length + 2 * PITCH.margin,
  width: PITCH.width + 2 * PITCH.margin,
} as const;

/** Pixels per meter of the field texture. */
export const TEXTURE_SCALE = 24;

/**
 * Pens on the texture are this many pixels per 2D pixel: 3 / 24 m = 12.5 cm,
 * about the real width of the lines.
 */
export const TEXTURE_PEN_SCALE = 3;

/**
 * The boards around the pitch: just outside the margin (where the players
 * can go), as high as real ones. Along the touch lines they change color at
 * the halfway line, so that either side shows which half it is, wherever a
 * camera looks. They are a dark shade of the team color with the team name
 * in the team color (BOARD_SHADE), so that the players, in the team colors,
 * stand out against them.
 */
export const BOARDS = Object.freeze({
  /** From the touch lines and the goal lines, in meters. */
  offset: PITCH.margin + 0.5,
  height: 1,
  /** The team name is written once in every this many meters. */
  tile: 10,
});

/** How bright the boards and the banners are, of the team color. */
export const BOARD_SHADE = 0.32;

/**
 * The banner behind each goal, with the team name and logo, to be seen from
 * the other end. It floats high above the goal, so that the goal stands out
 * against the sky and the ground beyond it, not against the banner; and it
 * is behind the goal camera (cameras.ts: 18 m behind the goal line), so that
 * it does not hide the pitch from it.
 */
export const BANNER = Object.freeze({ behind: 22, width: 50, height: 8, bottom: 12 });

/**
 * How the grass of the pitch looks: the field color plain, mowed in
 * stripes, or realistic (grass.ts). The setting grass_3d
 * (docs/plan/2026-12-02-00_desktop-port.md §C, W21).
 */
export const GRASS_MODES = ['plain', 'stripes', 'realistic'] as const;
export type GrassMode = (typeof GRASS_MODES)[number];

// ---- the sun and its shadows (rcssmonitor src/view3d/sun_3d.cpp)

/**
 * The sun's shadows: none, simple ones (a soft ellipse on the ground under
 * each player, away from the sun: almost no cost), or detailed ones (a
 * shadow map: the shapes of the players and the goal frames). The setting
 * shadows_3d (docs/plan/2026-12-02-00_desktop-port.md §C, W16).
 */
export const SHADOW_MODES = ['off', 'simple', 'detailed'] as const;
export type ShadowMode = (typeof SHADOW_MODES)[number];

/**
 * Toward the sun (not of length 1): beyond the far touch line on the left,
 * 44 degrees up, so that from the near side (the broadcast and close-up
 * cameras) the shadows fall to the right and toward the camera, about as
 * long as a player is high.
 */
export const SUN = Object.freeze({ x: -60, y: 65, z: -30 });

/** How dark a full shadow is: the opacity of black over the ground. */
export const SHADOW_OPACITY = 0.4;

/** The smooth step of GLSL. */
export function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * A simple shadow's opacity at `r` of the way from its middle to its edge
 * (times SHADOW_OPACITY): full out to 0.35, then fading to nothing at the
 * edge, so that the ellipse has no hard outline (rcssmonitor's blob.frag).
 */
export function blobAlpha(r: number): number {
  return 1 - smoothstep(0.35, 1, r);
}

/** A simple shadow on the ground: its middle (world X, Z), its turn about +Y, and its two radii. */
export interface BlobShadow {
  readonly x: number;
  readonly z: number;
  /** About the world +Y, taking +X along the shadow (away from the sun). */
  readonly yaw: number;
  /** Along the shadow, and across it (m). */
  readonly length: number;
  readonly width: number;
}

/**
 * The simple shadow of a standing player (rcssmonitor Sun3D::blobShadow()):
 * an ellipse from half the width behind the feet, away from the sun, to as
 * far as the sun's ray over the top of the head reaches the ground and half
 * the width beyond; as wide as the body.
 * @param x, z where the feet are (world, m)
 * @param height the top of the head (m)
 * @param width how wide the body is (m)
 */
export function blobShadow(x: number, z: number, height: number, width: number): BlobShadow {
  const level = Math.hypot(SUN.x, SUN.z);
  const away = { x: -SUN.x / level, z: -SUN.z / level };
  const reach = (height * level) / SUN.y;
  return {
    x: x + away.x * reach * 0.5,
    z: z + away.z * reach * 0.5,
    // Turning by a about +Y takes +X to (cos a, 0, -sin a).
    yaw: Math.atan2(-away.z, away.x),
    length: (reach + width) * 0.5,
    width: width * 0.5,
  };
}

/** `color` (#rgb, #rrggbb or rgb(r, g, b)) times `k`, as #rrggbb; `color` itself if it cannot read it. */
export function shade(color: string, k: number): string {
  const c = parseRgb(color);
  if (!c) {
    return color;
  }
  const hex = (v: number) =>
    Math.round(Math.min(255, Math.max(0, v * k)))
      .toString(16)
      .padStart(2, '0');
  return `#${c.map(hex).join('')}`;
}

/**
 * Black or white, whichever reads better on a color (#rgb, #rrggbb or
 * rgb(r, g, b)): black above the relative luminance where both contrast
 * equally (WCAG), and for colors it cannot read.
 */
export function textColorOn(color: string): '#000000' | '#ffffff' {
  const c = parseRgb(color);
  if (!c) {
    return '#000000';
  }
  const linear = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * linear(c[0]) + 0.7152 * linear(c[1]) + 0.0722 * linear(c[2]);
  return l > 0.179 ? '#000000' : '#ffffff';
}

/** A color (#rgb, #rrggbb or rgb(r, g, b)) as its red, green and blue (0-255), or null. */
export function parseRgb(color: string): [number, number, number] | null {
  const s = color.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((h) => h + h).join('') : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
  }
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(s);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** The stamina left, of stamina_max (0-1): the length of the stamina bar. */
export function staminaRate(player: PlayerState, sp: ServerParam): number {
  return sp.stamina_max > 0 ? clamp01(player.stamina / sp.stamina_max) : 0;
}

/** The stamina capacity left, of stamina_capacity (0-1); null without one (text v4 logs). */
export function capacityRate(player: PlayerState, sp: ServerParam): number | null {
  return player.capacity === undefined || sp.stamina_capacity <= 0
    ? null
    : clamp01(player.capacity / sp.stamina_capacity);
}

/**
 * The hue of the stamina bar (degrees): red at or below the stamina where
 * the recovery or the effort starts to fall (recover_dec_thr,
 * effort_dec_thr of stamina_max), to green when full.
 */
export function staminaHue(rate: number, sp: ServerParam): number {
  const threshold = Math.max(sp.recover_dec_thr, sp.effort_dec_thr);
  return threshold >= 1 ? 0 : 120 * clamp01((rate - threshold) / (1 - threshold));
}
