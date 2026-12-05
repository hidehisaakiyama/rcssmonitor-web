// The players as human figures in the 3D view
// (docs/plan/2026-11-07-00_development.md, Phase 6), set by player_model_3d:
// the cylinders and spheres of render3d.ts (simple), or Quaternius' rigged
// Mannequin with its animations (figure, gltf.ts). Of the prototypes
// compared, the user chose this one.
//
// What the figures do comes from the log alone, the frame drawn and the
// fraction to the next one, so that a paused, stepped or rewound view shows
// the same pose as when it plays (figure-motion.ts; as rcssmonitor 20's,
// docs/plan/2026-12-05-00_figure-motion.md):
// - walking and running by the cycles of the gait walked up to the frame
//   (gait-table.ts), backward when going back;
// - the head by the neck, and the kick, the tackle, the catch and being
//   fouled from the runs of state bits around the frame, each from its
//   moment (figure-actions.ts).
// So the animations go with the game's time: faster with fast forward,
// still while paused, backward when stepping back.
import type { Color, Object3D } from 'three';
import type { Frame, PlayerState } from '../../../core/frame';
import type { GameStore } from '../../../core/game-store';
import type { BallFlight } from '../ball-flight';

export const PLAYER_MODELS = ['simple', 'figure'] as const;
export type PlayerModel = (typeof PLAYER_MODELS)[number];

/** A player to draw as a figure. */
export interface FigureInput {
  /** Its index in the frame's players (0-21). */
  readonly index: number;
  /** Where and how it is drawn (interpolated). */
  readonly player: PlayerState;
  /** The jersey: the team or state color, grayed by the player camera's sight. */
  readonly color: Color;
  /** From the ground to the top of the head (m): figureHeight(). */
  readonly height: number;
}

/** The game's time line, for the actions and the animations. */
export interface FigureTime {
  readonly store: GameStore | null;
  /** The frame drawn, the next one and the fraction of the way to it. */
  readonly frameIndex: number;
  readonly next: Frame | undefined;
  readonly alpha: number;
  /** Seconds per cycle (simulator_step). */
  readonly step: number;
  /** Cycles a catch holds the ball (catch_ban_cycle): the arms stay up. */
  readonly catchCycles: number;
  /** The goal's width (goal_width): a kick toward it is a shot. */
  readonly goalWidth: number;
  /** The ball's radius as drawn (m): a kicking foot meets its back. */
  readonly ballRadius: number;
  /** The ball flying in the air, virtually, if it does: the height of a catch. */
  readonly flight: BallFlight | null;
}

export interface Figures {
  readonly group: Object3D;
  /** Draws these players, hides the others. */
  update(players: readonly FigureInput[], time: FigureTime): void;
  /** What the end-to-end tests and the comparison read. */
  inspect(): FigureState;
  /**
   * Where the center of a drawn figure's head is now (world X, Y, Z), where
   * the line to its focus point starts; null where the player is not drawn
   * as a figure.
   */
  headCenter(index: number): { readonly x: number; readonly y: number; readonly z: number } | null;
  dispose(): void;
}

export interface FigureState {
  readonly model: PlayerModel;
  /** Whether the model is ready (the glTF loads first). */
  readonly ready: boolean;
  readonly drawn: number;
  /** The actions being played, by kind. */
  readonly kicks: number;
  readonly tackles: number;
  readonly catches: number;
  /** The players down after a foul. */
  readonly fouled: number;
  /** Where each player's left knee is (world, by player index; null: not a figure), to compare poses. */
  readonly knees: readonly ({ x: number; y: number; z: number } | null)[];
  /** How each player's head is turned (world quaternion x, y, z, w; null: not a figure). */
  readonly heads: readonly (readonly number[] | null)[];
}
