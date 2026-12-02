// The cameras of the 3D view, without three.js (world coordinates as in
// scene-math.ts: X = field x, Z = field y, Y up).
//
// Cameras that follow the ball follow where it is on the ground, so that a
// ball in the air (the planned 2.5D simulator) does not shake the picture.
// The viewpoints are fixed places of the free camera, each with the whole
// pitch in view.
// The selected player's camera is in player-camera.ts.
import { PITCH } from '../../core/constants';
import { DEG2RAD } from '../../core/geometry';
import {
  CAMERA_ELEVATION,
  fitCameraPosition,
  fitView,
  TEXTURE_AREA,
  type World,
} from './scene-math';

export const CAMERA_MODES = [
  'free',
  'broadcast',
  'closeup-ball',
  'closeup-player',
  'top',
  'goal-left',
  'goal-right',
  'player',
] as const;
export type CameraMode = (typeof CAMERA_MODES)[number];

export const CAMERA_LABELS: Readonly<Record<CameraMode, string>> = {
  free: 'Free',
  broadcast: 'Broadcast',
  'closeup-ball': 'Close-up: Ball',
  'closeup-player': 'Close-up: Selected Player',
  top: 'Top',
  'goal-left': 'Behind the Left Goal',
  'goal-right': 'Behind the Right Goal',
  player: 'Selected Player',
};

/**
 * Viewpoints of the whole pitch, fixed (not after the ball): choosing one
 * puts the free camera there (View > 3D Camera, the tool bar, I for the
 * first, Ctrl+I for the next). The first is where the free camera starts.
 */
export const VIEWPOINTS = [
  'side',
  'far-side',
  'left-end',
  'right-end',
  'high',
  'near-left',
  'near-right',
  'far-left',
  'far-right',
] as const;
export type Viewpoint = (typeof VIEWPOINTS)[number];

export const VIEWPOINT_LABELS: Readonly<Record<Viewpoint, string>> = {
  side: 'Whole Pitch',
  'far-side': 'Whole Pitch, Far Side',
  'left-end': 'Whole Pitch, Behind the Left Goal',
  'right-end': 'Whole Pitch, Behind the Right Goal',
  high: 'Whole Pitch, High Above',
  'near-left': 'Whole Pitch, Near Left Corner',
  'near-right': 'Whole Pitch, Near Right Corner',
  'far-left': 'Whole Pitch, Far Left Corner',
  'far-right': 'Whole Pitch, Far Right Corner',
};

/**
 * Where each viewpoint looks from: the field direction from the pitch's
 * center (90: the near touch line, +y, below on the 2D screen; 0: behind
 * the right goal) and the elevation, in degrees.
 */
export const VIEWPOINT_ANGLES: Readonly<
  Record<Viewpoint, { readonly azimuth: number; readonly elevation: number }>
> = {
  side: { azimuth: 90, elevation: CAMERA_ELEVATION },
  'far-side': { azimuth: -90, elevation: CAMERA_ELEVATION },
  'left-end': { azimuth: 180, elevation: 35 },
  'right-end': { azimuth: 0, elevation: 35 },
  high: { azimuth: 90, elevation: 62 },
  'near-left': { azimuth: 135, elevation: 35 },
  'near-right': { azimuth: 45, elevation: 35 },
  'far-left': { azimuth: -135, elevation: 35 },
  'far-right': { azimuth: -45, elevation: 35 },
};

/** The free camera's pose for a viewpoint, the whole pitch in a canvas of `aspect`. */
export function viewpointPose(viewpoint: Viewpoint, aspect: number): CameraPose {
  const { azimuth, elevation } = VIEWPOINT_ANGLES[viewpoint];
  return { ...fitView(azimuth, elevation, CAMERA_FOV, aspect), fov: CAMERA_FOV };
}

/** The viewpoint after `viewpoint` (Ctrl+I), or the first after none. */
export function nextViewpoint(viewpoint: Viewpoint | null): Viewpoint {
  const i = viewpoint === null ? -1 : VIEWPOINTS.indexOf(viewpoint);
  return VIEWPOINTS[(i + 1) % VIEWPOINTS.length] ?? 'side';
}

export interface CameraPose {
  readonly position: World;
  readonly target: World;
  /** Vertical field of view in degrees. */
  readonly fov: number;
}

/** The field of view of the perspective cameras, except the player's. */
export const CAMERA_FOV = 35;

/** How much closer than the whole-pitch view the broadcast camera is. */
const BROADCAST_ZOOM = 0.55;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Broadcast: from beyond the near touch line, looking down at the ball's
 * ground position, which it follows along the touch line.
 */
export function broadcastPose(aspect: number, ball: { x: number; y: number }): CameraPose {
  const full = fitCameraPosition(CAMERA_FOV, aspect).position;
  const distance = Math.hypot(full.y, full.z) * BROADCAST_ZOOM;
  const e = CAMERA_ELEVATION * DEG2RAD;
  const tx = clamp(ball.x, -PITCH.length / 2 + 10, PITCH.length / 2 - 10);
  // At the ball, but not so near a touch line that the pitch leaves the view.
  const tz = clamp(ball.y, -PITCH.width / 2 + 10, PITCH.width / 2 - 10);
  return {
    position: { x: tx, y: distance * Math.sin(e), z: tz + distance * Math.cos(e) },
    target: { x: tx, y: 0, z: tz },
    fov: CAMERA_FOV,
  };
}

/** The close-up cameras: how far from what they follow (m) and how high above it (degrees). */
export interface CloseupOptions {
  readonly distance: number;
  readonly elevation: number;
}

export const DEFAULT_CLOSEUP: CloseupOptions = Object.freeze({ distance: 12, elevation: 20 });

/** The ranges of the close-up settings (Z and X stay within the distance's). */
export const CLOSEUP_RANGE = Object.freeze({
  distance: { min: 3, max: 60 },
  elevation: { min: 5, max: 85 },
});

/** Where the close-up camera of a player looks: the middle of the player (m). */
export const CLOSEUP_PLAYER_HEIGHT = 1;

export function isCloseup(mode: CameraMode): boolean {
  return mode === 'closeup-ball' || mode === 'closeup-player';
}

/**
 * Close-up: as the broadcast camera, from the near touch line's side, but
 * `distance` meters from `at` (a point `height` above the ground) and
 * `elevation` degrees above it. It stays over the ground that is drawn.
 */
export function closeupPose(
  at: { x: number; y: number },
  height: number,
  options: CloseupOptions,
): CameraPose {
  const e = options.elevation * DEG2RAD;
  const d = options.distance;
  const tx = clamp(at.x, -TEXTURE_AREA.length / 2, TEXTURE_AREA.length / 2);
  const tz = clamp(at.y, -TEXTURE_AREA.width / 2, TEXTURE_AREA.width / 2);
  return {
    position: { x: tx, y: height + d * Math.sin(e), z: tz + d * Math.cos(e) },
    target: { x: tx, y: height, z: tz },
    fov: CAMERA_FOV,
  };
}

/**
 * How closely the close-up camera follows (smoothToward's time constant,
 * seconds): the lag behind something at speed v is v·τ, and the view is
 * narrower the nearer the camera. With 0.0089 s/m, a fast ball (25 m/s)
 * stays within 40% of half the width of a 16:9 view behind.
 */
export function closeupTimeConstant(distance: number): number {
  return clamp(0.0089 * distance, 0.05, 0.35);
}

/** Behind a goal (-1 left, +1 right), above the crossbar, looking at the ball. */
export function goalPose(side: -1 | 1, ball: { x: number; y: number }): CameraPose {
  const x = side * (PITCH.length / 2 + 18);
  return {
    position: { x, y: 10, z: 0 },
    // Halfway between the goal and the ball, so that both stay in view.
    target: {
      x: (side * (PITCH.length / 2) + clamp(ball.x, -PITCH.length / 2, PITCH.length / 2)) / 2,
      y: 0,
      z: clamp(ball.y, -PITCH.width / 2, PITCH.width / 2) * 0.6,
    },
    fov: 45,
  };
}

/**
 * Half the width and height of the top camera's view in meters: the pitch
 * and its margin (as the 2D view fits them, key I), with 15% of the height
 * kept for the team logos and the score board.
 */
export function topHalfSize(aspect: number): { halfWidth: number; halfHeight: number } {
  const halfHeight = Math.max(TEXTURE_AREA.width / 2 / 0.85, TEXTURE_AREA.length / 2 / aspect);
  return { halfWidth: halfHeight * aspect, halfHeight };
}

// ---- zoom (Z, X, Ctrl+Z over the 3D view; rcssmonitor src/view3d/cameras_3d.cpp,
// docs/plan/2026-12-02-00_desktop-port.md §D, W14)

export const ZOOM = Object.freeze({
  /** The zoom of the following and the top cameras: 1 / 25 of the distance (or of the top's height) to 4 times. */
  min: 0.04,
  max: 4,
  /** How near and how far the camera may be from what it looks at (m), as the controls' range. */
  minDistance: 3,
  maxDistance: 400,
});

/** The pose `scale` times as far from what it looks at (within ZOOM's distances), the same direction. */
export function dollyPose<P extends { position: World; target: World }>(pose: P, scale: number): P {
  const t = pose.target;
  const p = pose.position;
  const radius = distance(p, t);
  if (radius <= 0) {
    return pose;
  }
  const k = clamp(radius * scale, ZOOM.minDistance, ZOOM.maxDistance) / radius;
  return {
    ...pose,
    position: { x: t.x + (p.x - t.x) * k, y: t.y + (p.y - t.y) * k, z: t.z + (p.z - t.z) * k },
  };
}

/** What the zoom of a camera is: its own (the following and the top cameras), or the close-ups' distance. */
export interface CameraZoom {
  readonly zoom: number;
  readonly closeupDistance: number;
}

/**
 * Zooms by `factor` (below 1 nearer): the close-up cameras change their
 * distance (the setting, within its range); the free one is moved by the
 * caller (dollyPose); the others zoom within ZOOM's range.
 */
export function zoomCamera(mode: CameraMode, z: CameraZoom, factor: number): CameraZoom {
  if (isCloseup(mode)) {
    const { min, max } = CLOSEUP_RANGE.distance;
    return { ...z, closeupDistance: clamp(z.closeupDistance * factor, min, max) };
  }
  if (mode === 'free') {
    return z;
  }
  return { ...z, zoom: clamp(z.zoom * factor, ZOOM.min, ZOOM.max) };
}

/**
 * The top camera's view zoomed: the height `zoom` times the whole pitch's;
 * zoomed in, around the ball, but within the drawn ground (as the 2D view
 * with its focus on the ball). Its center (world X, Z) and half sizes.
 */
export function topView(
  aspect: number,
  zoom: number,
  ball: { x: number; y: number },
): { x: number; z: number; halfWidth: number; halfHeight: number } {
  const whole = topHalfSize(aspect);
  const halfHeight = whole.halfHeight * zoom;
  const halfWidth = halfHeight * aspect;
  if (zoom >= 1) {
    return { x: 0, z: 0, halfWidth, halfHeight };
  }
  const roomX = Math.max(0, TEXTURE_AREA.length / 2 - halfWidth);
  const roomZ = Math.max(0, TEXTURE_AREA.width / 2 - halfHeight);
  return {
    x: clamp(ball.x, -roomX, roomX),
    z: clamp(ball.y, -roomZ, roomZ),
    halfWidth,
    halfHeight,
  };
}

/** Moves `from` toward `to`, a fraction that depends on the time step (seconds). */
export function smoothToward(from: World, to: World, dt: number, timeConstant = 0.35): World {
  const k = 1 - Math.exp(-Math.max(0, dt) / timeConstant);
  return {
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k,
    z: from.z + (to.z - from.z) * k,
  };
}

export function distance(a: World, b: World): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function nextCameraMode(mode: CameraMode): CameraMode {
  const i = CAMERA_MODES.indexOf(mode);
  return CAMERA_MODES[(i + 1) % CAMERA_MODES.length] ?? 'free';
}
