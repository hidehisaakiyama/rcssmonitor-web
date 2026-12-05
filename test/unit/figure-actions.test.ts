// What the figures do besides walking (docs/plan/2026-12-05-00_figure-motion.md
// 4.2): the scenes and values of rcssmonitor's test/test_figure_actions.cpp
// (kickMoment, kickRuns, kickKind, runs, caught, drawn).
import { describe, expect, it } from 'vitest';
import { MAX_PLAYER, PlayerStateBit, Side } from '../../src/core/constants';
import { disabledPlayer, type Frame, type PlayerState } from '../../src/core/frame';
import type { GameStore } from '../../src/core/game-store';
import { DEFAULT_SERVER_PARAM } from '../../src/core/params';
import {
  type ActionContext,
  CATCH_TAIL,
  FOULED_START,
  FOULED_TAIL,
  type FigureActions,
  KICK_TAIL,
  KickKind,
  readActions,
  TACKLE_TAIL,
} from '../../src/view/render3d/figures/figure-actions';
import { must } from './figure-assets';

const B = PlayerStateBit;

/** A frame: player 0 (left) at the origin facing +x unless told, the ball where told. */
interface Shot {
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  ballZ: number;
  state: number;
  x: number;
  body: number;
  side: Side;
}
const BASE: Shot = {
  ballX: 0.5,
  ballY: 0.2,
  ballVx: 0,
  ballVy: 0,
  ballZ: 0,
  state: B.Stand,
  x: 0,
  body: 0,
  side: Side.Left,
};

function make(f: Partial<Shot> = {}): Frame {
  const s = { ...BASE, ...f };
  const players: PlayerState[] = Array.from({ length: 2 * MAX_PLAYER }, (_, i) =>
    disabledPlayer(i),
  );
  players[0] = { ...disabledPlayer(0), side: s.side, state: s.state, x: s.x, y: 0, body: s.body };
  return {
    time: 0,
    stime: 0,
    mode: 2,
    ball: { x: s.ballX, y: s.ballY, vx: s.ballVx, vy: s.ballVy, z: s.ballZ },
    players,
  } as unknown as Frame;
}

/** Frames 0 to count - 1, standing, the ball still, then changed by the caller. */
const frames = (count: number, base: Partial<Shot> = {}) =>
  Array.from({ length: count }, () => make(base));

const store = (c: Frame[]) =>
  ({ frame: (i: number) => c[i], frameCount: c.length }) as unknown as GameStore;

const CONTEXT: ActionContext = {
  catchBanCycle: DEFAULT_SERVER_PARAM.catch_ban_cycle,
  goalWidth: DEFAULT_SERVER_PARAM.goal_width,
  ballRadius: 0.2,
};

const playerAt = (c: Frame[], i: number) => must(c[i]?.players[0]);

/** The actions of player 0 at a time (frames with the fraction). */
function at(c: Frame[], time: number): FigureActions {
  const index = Math.floor(time);
  const next = Math.min(index + 1, c.length - 1);
  return readActions(store(c), 0, index, next !== index, time - index, playerAt(c, index), CONTEXT);
}

/** A kick at frame k sending the ball (vx, vy) per cycle from where it was. */
function kickAt(c: Frame[], k: number, vx: number, vy: number, base: Partial<Shot> = {}): void {
  const s = { ...BASE, ...base };
  c[k] = make({
    ...s,
    state: s.state | B.Kick,
    ballX: s.ballX + vx,
    ballY: s.ballY + vy,
    ballVx: vx,
    ballVy: vy,
  });
}

describe('the actions read from the log', () => {
  it('kick from the frame before the bit, begun its lead before, ended its tail after', () => {
    const c = frames(12);
    kickAt(c, 5, 1.5, 0); // a pass: the moment is 4
    expect(at(c, 3.0).kick).toBeNull();
    const before = at(c, 3.2).kick; // 0.8 before: begun (a pass's lead is 0.9)
    expect(before?.phase).toBeCloseTo(-0.8, 5);
    expect(at(c, 4.0).kick?.phase).toBe(0);
    expect(at(c, 4.0).kick?.kind).toBe(KickKind.Pass);
    expect(at(c, 4.0 + KICK_TAIL[1] - 0.01).kick).not.toBeNull();
    expect(at(c, 4.0 + KICK_TAIL[1] + 0.05).kick).toBeNull();
    // not moving toward a next frame: at the frame
    expect(readActions(store(c), 0, 3, false, 0.5, playerAt(c, 3), CONTEXT).kick).toBeNull();
    // where the ball was at the moment, its way, and its radius as drawn
    const place = must(at(c, 4.0).kick);
    expect([place.ballX, place.ballY, place.dirX, place.dirY, place.ballRadius]).toEqual([
      0.5, 0.2, 1, 0, 0.2,
    ]);
    // the ball on the player's right (+y facing +x), going straight on
    expect(place.right).toBe(true);
    expect(Math.abs(place.way)).toBeLessThan(1e-3);
    // on the left, to the right: the left foot, the way +90
    const left = { ballY: -0.2 };
    let d = frames(12, left);
    kickAt(d, 5, 0, 1.5, left);
    expect(at(d, 4.0).kick?.right).toBe(false);
    expect(at(d, 4.0).kick?.way).toBeCloseTo(90, 3);
    expect([at(d, 4.0).kick?.dirX, at(d, 4.0).kick?.dirY]).toEqual([0, 1]);
    // facing +y: the same ball is ahead, on its left
    const up = { ...left, body: 90 };
    d = frames(12, up);
    kickAt(d, 5, 0, 1.5, up);
    expect(Math.abs(must(at(d, 4.0).kick).way)).toBeLessThan(1e-3);
    expect(at(d, 4.0).kick?.right).toBe(false);
  });

  it('take kicks in a row as one, at the fastest, and of two kicks the latest begun', () => {
    const c = frames(14);
    kickAt(c, 5, 0.5, 0);
    kickAt(c, 6, 1.6, 0);
    kickAt(c, 7, 0.3, 0);
    expect(at(c, 5.0).kick?.phase).toBe(0); // the moment of frame 6's kick
    expect(at(c, 5.0).kick?.kind).toBe(KickKind.Pass);
    // two kicks apart: the second one from its lead on
    const d = frames(14);
    kickAt(d, 5, 1.5, 0); // a pass: the moment 4, its tail 1.3
    kickAt(d, 7, 0.5, 0); // a touch: the moment 6, its lead 0.6
    expect(at(d, 5.2).kick?.phase).toBeCloseTo(1.2, 5); // the first one still
    expect(at(d, 5.5).kick?.phase).toBeCloseTo(-0.5, 5); // the second begun
    expect(at(d, 5.5).kick?.kind).toBe(KickKind.Tap);
  });

  it('tell a touch, a pass and a shot toward the opponents goal', () => {
    const kind = (side: Side, vx: number, vy: number, x = 30) => {
      const g = { x, ballX: x + 0.5 * Math.sign(x), ballY: 0, side };
      const c = frames(10, g);
      kickAt(c, 5, vx, vy, g);
      return at(c, 4.0).kick?.kind;
    };
    expect(kind(Side.Left, 0.5, 0)).toBe(KickKind.Tap);
    expect(kind(Side.Left, 1.2, 0)).toBe(KickKind.Pass);
    expect(kind(Side.Left, 2.5, 0)).toBe(KickKind.Shot);
    expect(kind(Side.Left, 2.5, 0.4)).toBe(KickKind.Shot); // within the posts and the margin
    expect(kind(Side.Left, 2.5, 1.5)).toBe(KickKind.Pass); // wide of the goal
    expect(kind(Side.Left, -2.5, 0)).toBe(KickKind.Pass); // toward its own goal
    expect(kind(Side.Right, -2.5, 0)).toBe(KickKind.Pass); // too far (80 m)
    expect(kind(Side.Right, -2.5, 0, -30)).toBe(KickKind.Shot);
  });

  it('read a tackle and a foul from the frame before the bit, as long as it lasts, and their tails', () => {
    for (const bit of [B.Tackle, B.FoulCharged]) {
      const c = frames(16);
      for (let i = 5; i <= 9; ++i) c[i] = make({ state: B.Stand | bit });
      const tackle = bit === B.Tackle;
      const run = (t: number) => (tackle ? at(c, t).tackle : at(c, t).fouled);
      const tail = tackle ? TACKLE_TAIL : FOULED_TAIL;
      if (tackle) {
        expect(run(3.3)).toBeNull();
        expect(run(3.5)).not.toBeNull(); // the lead is 0.6
        expect(run(4.0)?.phase).toBe(0);
      } else {
        // the fouled one from after the tackler slid in
        expect(run(4.0)).toBeNull();
        expect(run(4.9)).toBeNull();
        expect(run(5.0)?.phase).toBe(FOULED_START);
      }
      expect(run(5.0)?.last).toBe(4);
      expect(run(8.0)?.phase).toBe(4);
      expect(run(4.0 + 4.0 + tail - 0.05)).not.toBeNull();
      expect(run(4.0 + 4.0 + tail + 0.05)).toBeNull();
      // one frame (a tackle that is a foul): last 0
      const one = frames(12);
      one[5] = make({ state: B.Stand | bit });
      const a = at(one, 5.5);
      expect((tackle ? a.tackle : a.fouled)?.last).toBe(0);
      expect(a.kick).toBeNull();
    }
  });

  it('read a catch: where the ball was, held for catch_ban_cycle', () => {
    const f = { ballX: 1, ballY: -1.2, ballZ: 0.7 }; // ahead, on the left
    const c = frames(16, f);
    c[5] = make({ ...f, state: B.Stand | B.Catch });
    const ban = CONTEXT.catchBanCycle;
    expect(at(c, 2.9).caught).toBeNull();
    const a = must(at(c, 4.0).caught);
    expect(a.phase).toBe(0);
    expect(a.hold).toBe(ban);
    expect(a.side).toBeCloseTo(-1.2, 5);
    expect(a.way).toBeCloseTo((Math.atan2(-1.2, 1) * 180) / Math.PI, 3);
    expect(a.height).toBeCloseTo(0.7, 6);
    expect(at(c, 4.0 + ban + CATCH_TAIL - 0.05).caught).not.toBeNull();
    expect(at(c, 4.0 + ban + CATCH_TAIL + 0.05).caught).toBeNull();
    // the height of the ball flying in the air, virtually, if it does
    const flight = { active: true, heightAtFrame: (i: number) => (i === 4 ? 1.9 : 0) };
    const flying = readActions(store(c), 0, 4, true, 0, playerAt(c, 4), {
      ...CONTEXT,
      flight: flight as unknown as NonNullable<ActionContext['flight']>,
    });
    expect(flying.caught?.height).toBe(1.9);
  });

  it('take the neck and the arm from the player drawn, and nothing for a player gone', () => {
    const c = frames(3);
    const p = playerAt(c, 1);
    let a = readActions(store(c), 0, 1, true, 0, p, CONTEXT);
    expect(a.neck).toBe(0);
    expect(a.point).toBeNull();
    a = readActions(
      store(c),
      0,
      1,
      true,
      0,
      { ...p, neck: 30, point: { x: 0, y: 10 }, body: 0 },
      CONTEXT,
    );
    expect(a.neck).toBe(30);
    expect(a.point?.way).toBeCloseTo(90, 3); // to the right of facing +x
    expect(a.point?.distance).toBe(10);
    // not connected at the kick's frame (no bits): no kick
    const d = frames(12);
    kickAt(d, 5, 1.5, 0);
    expect(at(d, 4.0).kick).not.toBeNull();
    const gone = must(d[5]);
    d[5] = { ...gone, players: gone.players.map((q, i) => (i === 0 ? { ...q, state: 0 } : q)) };
    expect(at(d, 4.0).kick).toBeNull();
    // out of the frames, another player
    kickAt(d, 5, 1.5, 0);
    expect(readActions(store(d), 0, 20, false, 0, p, CONTEXT).kick).toBeNull();
    expect(readActions(store(d), 22, 4, true, 0, p, CONTEXT).kick).toBeNull();
    expect(readActions(store(d), 1, 4, true, 0, p, CONTEXT).kick).toBeNull();
  });
});
