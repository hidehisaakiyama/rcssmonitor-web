// The ball flying in the air in log replay, virtually: the scenes and values
// of rcssmonitor's test/test_ball_flight_3d.cpp
// (docs/plan/2026-12-03-01_ball-flight-live-delay.md 4.1, 6, W7).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PlayerStateBit, PlayMode } from '../../src/core/constants';
import { disabledPlayer, type Frame, type PlayerState } from '../../src/core/frame';
import type { GameStore } from '../../src/core/game-store';
import { DEFAULT_SERVER_PARAM, type ServerParam } from '../../src/core/params';
import {
  applySettings,
  defaultTargets,
  PLAYERS_AND_BALL_3D_KEYS,
  resetPlayersAndBall3d,
  settingsFromUrl,
} from '../../src/options/settings';
import { ballTrailPoints } from '../../src/view/render3d/ball-aids';
import { liveDelayFrames, liveIndex } from '../../src/playback/live-delay';
import { BallFlight, ballFlightOf, type FlightSegment } from '../../src/view/render3d/ball-flight';
import { fixturePath, loadBytes, loadFixture } from './helpers';

const f32 = Math.fround;
const RADIUS = f32(0.11);
const G = 9.8 * 0.01; // m/cycle^2 at 100 ms a cycle

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type LogPlayer = Mutable<PlayerState>;
type LogBall = Mutable<Frame['ball']>;
interface LogFrame extends Mutable<Omit<Frame, 'ball' | 'players'>> {
  ball: LogBall;
  players: LogPlayer[];
}

/**
 * Frames made one by one, as rcssmonitor's test makes them: the ball's place
 * (in floats), the play mode, and the players with their bits.
 */
class Log {
  readonly frames: LogFrame[] = [];
  /** The game's time of the first frame (the variety of the kicks). */
  start = 0;

  /** A frame with the ball at (x, y) and every player standing far away. */
  add(x: number, y: number, mode: number = PlayMode.PlayOn): LogFrame {
    const players = Array.from({ length: 22 }, (_, i): LogPlayer => {
      const left = i < 11;
      return {
        ...disabledPlayer(i),
        state: PlayerStateBit.Stand,
        x: left ? -60 : 60, // off the pitch, away from the ball
        y: f32(-30 + 2 * (i % 11)),
      };
    });
    const frame: LogFrame = {
      time: this.start + this.frames.length,
      stime: 0,
      mode: mode as Frame['mode'],
      teams: [
        { name: 'L', score: 0, penScore: 0, penMiss: 0 },
        { name: 'R', score: 0, penScore: 0, penMiss: 0 },
      ],
      ball: { x: f32(x), y: f32(y), vx: 0, vy: 0 },
      players,
    };
    this.frames.push(frame);
    return frame;
  }

  at(i: number): LogFrame {
    const f = this.frames[i];
    if (!f) {
      throw new Error(`no frame ${i}`);
    }
    return f;
  }

  player(i: number, p: number): LogPlayer {
    const pl = this.at(i).players[p];
    if (!pl) {
      throw new Error(`no player ${p}`);
    }
    return pl;
  }

  /** The ball kicked from (x, y) toward (dx, dy) (a unit way) at speed, decaying 0.94 a cycle, for cycles. */
  roll(
    x: number,
    y: number,
    dx: number,
    dy: number,
    speed: number,
    cycles: number,
    mode: number = PlayMode.PlayOn,
  ): void {
    let px = f32(x);
    let py = f32(y);
    let v = f32(speed);
    for (let c = 0; c < cycles; ++c) {
      px = f32(px + f32(f32(dx) * v));
      py = f32(py + f32(f32(dy) * v));
      v = f32(v * f32(0.94));
      this.add(px, py, mode);
    }
  }

  /** Player p touches the ball at frame k: its bit at frame k + 1, standing by the ball at both. */
  touch(k: number, p: number, bit: number = PlayerStateBit.Kick): void {
    // The frame of the bit, the ball still there, if there is none yet.
    if (this.frames.length <= k + 1) {
      const back = this.at(this.last());
      this.add(back.ball.x, back.ball.y, back.mode);
    }
    for (const f of [k, k + 1]) {
      const pl = this.player(f, p);
      pl.x = f32(this.at(k).ball.x - 0.5);
      pl.y = this.at(k).ball.y;
    }
    this.player(k + 1, p).state |= bit;
  }

  last(): number {
    return this.frames.length - 1;
  }

  ballX(i: number): number {
    return this.at(i).ball.x;
  }
}

/** The server parameters of the tests. */
const params: ServerParam = {
  ...DEFAULT_SERVER_PARAM,
  simulator_step: 100,
  ball_decay: 0.94,
  goal_width: 14.02,
};

const update = (flight: BallFlight, log: Log) => flight.update(log.frames, params, RADIUS);

function segmentFrom(flight: BallFlight, first: number): FlightSegment {
  const s = flight.segments.find((q) => q.first === first);
  if (!s) {
    throw new Error(`no segment from ${first}`);
  }
  return s;
}

/** A long ball: the left 5 kicks at frame 0 from (-10, 0) along +x, 2.5 m a cycle, the left 9 kicks it at frame 15 (about 24 m away). */
function longBall(receiverBit: number = PlayerStateBit.Kick, receiver = 8, start = 0): Log {
  const log = new Log();
  log.start = start;
  log.add(-10, 0);
  log.roll(-10, 0, 1, 0, 2.5, 15);
  log.roll(log.ballX(log.last()), 0, -1, 0, 1, 5); // and away again
  log.touch(0, 4);
  log.touch(15, receiver, receiverBit);
  return log;
}

describe('the ball flying in log replay (rcssmonitor test_ball_flight_3d)', () => {
  it('flies up and down under gravity, bounces, then rolls, never under the ground (height)', () => {
    const s = { h0: 0, v: 0 };
    expect(BallFlight.height(s, 3, G)).toBe(0);
    s.v = f32(0.49); // the top after 5 cycles, 1.225 m up, down after 10
    expect(Math.abs(BallFlight.height(s, 5, G) - 1.225)).toBeLessThan(1e-4);
    expect(Math.abs(BallFlight.height(s, 2, G) - f32(0.49 * 2 - 0.5 * G * 4))).toBeLessThan(1e-5);
    expect(BallFlight.height(s, 10, G)).toBeLessThan(1e-4);
    // The first bounce: 0.6 times as fast up, 0.36 times as high, 6 cycles long.
    expect(Math.abs(BallFlight.height(s, 13, G) - f32(1.225 * 0.36))).toBeLessThan(1e-3);
    expect(BallFlight.height(s, 16, G)).toBeLessThan(1e-4);
    // Then rolling.
    expect(BallFlight.height(s, 60, G)).toBe(0);
    for (let t = 0; t < 40; t += 0.25) {
      expect(BallFlight.height(s, t, G)).toBeGreaterThanOrEqual(0);
    }
    // From a height, dropped.
    s.v = 0;
    s.h0 = f32(0.441); // down after 3 cycles
    expect(BallFlight.height(s, 0, G)).toBe(f32(0.441));
    expect(BallFlight.height(s, 3, G)).toBeLessThan(1e-4);
    expect(BallFlight.height(s, 1.5, G)).toBeGreaterThan(0);
  });

  it('lofts a long ball from the ground, low enough for the next foot, on its arc between the frames (longBall)', () => {
    const log = longBall();
    const flight = new BallFlight();
    update(flight, log);
    expect(flight.active).toBe(true);
    const s = segmentFrom(flight, 0);
    expect([s.last, s.start, s.end, s.loft, s.h0]).toEqual([15, 'kick', 'kick', 'longBall', 0]);
    expect(f32(Math.abs(log.ballX(15) - log.ballX(0)))).toBeGreaterThanOrEqual(
      BallFlight.LONG_BALL,
    );
    expect(flight.heightAtFrame(0)).toBe(0);
    let top = 0;
    for (let k = 1; k < 15; ++k) {
      top = Math.max(top, flight.heightAtFrame(k));
    }
    expect(top).toBeGreaterThan(0.5);
    expect(flight.heightAtFrame(15)).toBeLessThanOrEqual(BallFlight.FOOT_REACH + 1e-4);
    // The next segment from the height it arrived at.
    const next = segmentFrom(flight, 15);
    expect(next.h0).toBe(BallFlight.height(s, 15, G));
    expect(next.loft).toBe('none'); // slow
    // Between two frames, on the arc: continuous.
    for (let k = 0; k < 15; ++k) {
      expect(Math.abs(flight.heightAt(k, 1) - flight.heightAt(k + 1, 0))).toBeLessThan(1e-4);
      expect(flight.heightAt(k, 0.5)).toBe(BallFlight.height(s, k + 0.5, G));
    }
    // A catch at the end: as high as the hands reach.
    update(flight, longBall(PlayerStateBit.Catch, 11));
    expect(segmentFrom(flight, 0).end).toBe('catch');
    expect(flight.heightAtFrame(15)).toBeLessThanOrEqual(BallFlight.CATCH_REACH + 1e-4);
  });

  it('varies the long ones from kick to kick: some bounce halfway, the others fly to the receiver (bounces)', () => {
    expect(BallFlight.variety(120, 0, 4, 0)).toBe(BallFlight.variety(120, 0, 4, 0));
    expect(BallFlight.variety(120, 0, 4, 0)).not.toBe(BallFlight.variety(121, 0, 4, 0));
    expect(BallFlight.variety(120, 0, 4, 0)).not.toBe(BallFlight.variety(120, 0, 5, 0));
    expect(BallFlight.variety(120, 0, 4, 0)).not.toBe(BallFlight.variety(120, 0, 4, 1));
    let bounced = 0;
    let flew = 0;
    let n = 0;
    for (let start = 0; start < 200; start += 7) {
      const log = longBall(PlayerStateBit.Kick, 8, start);
      const flight = new BallFlight();
      update(flight, log);
      const s = segmentFrom(flight, 0);
      expect(s.loft).toBe('longBall');
      expect(s.bounce).toBe(BallFlight.variety(start, 0, 4, 0) < BallFlight.BOUNCE_SHARE);
      expect(flight.heightAtFrame(15)).toBeLessThanOrEqual(BallFlight.FOOT_REACH + 1e-4);
      const land = (2 * s.v) / G;
      if (s.bounce) {
        ++bounced;
        // Landed where preferred, or as near as the next touch's reach
        // allows (a later landing bounces higher there), and up again
        // before the next touch.
        const share =
          BallFlight.MIN_LANDING +
          (BallFlight.MAX_LANDING - BallFlight.MIN_LANDING) * BallFlight.variety(start, 0, 4, 1);
        expect(land).toBeLessThanOrEqual(15 * share + 0.1);
        expect(land).toBeGreaterThanOrEqual(15 * BallFlight.MIN_LANDING - 1.5);
        if (Math.abs(land - 15 * share) > 0.1) {
          // A little later would be too high at the next touch.
          expect(BallFlight.height({ ...s, v: f32(s.v + f32(0.01)) }, 15, G)).toBeGreaterThan(
            BallFlight.FOOT_REACH,
          );
        }
        expect(BallFlight.height(s, land + 1, G)).toBeGreaterThan(0);
      } else {
        ++flew;
        const far = f32(log.ballX(15) - log.ballX(0));
        const apex = f32(f32(s.v * s.v) / f32(2 * G));
        expect(apex).toBeLessThanOrEqual(f32(BallFlight.APEX_PER_DISTANCE * far) + 0.05);
      }
      ++n;
    }
    expect(bounced).toBeGreaterThan(n / 3);
    expect(flew).toBeGreaterThan(n / 6);
  });

  it('gives the values of rcssmonitor: the same kick looks the same in both (variety)', () => {
    // From rcssmonitor's BallFlight::variety() (S6): the 24-bit numbers.
    const cases: [number, number, number, number, number][] = [
      [0, 0, 0, 0, 12568519],
      [0, 0, 0, 1, 15052311],
      [120, 0, 4, 0, 10066008],
      [120, 0, 4, 1, 2272153],
      [121, 0, 4, 0, 6796409],
      [3000, 7, 21, 1, 14016025],
      [4000000000, 1, 11, 0, 16219175],
    ];
    for (const [time, stime, kicker, which, bits] of cases) {
      expect(BallFlight.variety(time, stime, kicker, which)).toBe(bits / 16777216);
    }
  });

  it('lifts a fast kick without a reason to loft a little, by the kick (lift)', () => {
    for (let start = 0; start < 50; start += 5) {
      const pass = new Log();
      pass.start = start;
      pass.add(0, 0);
      pass.roll(0, 0, 1, 0, 1.6, 7); // about 9.6 m
      pass.touch(0, 4);
      pass.touch(7, 8);
      const flight = new BallFlight();
      update(flight, pass);
      const s = segmentFrom(flight, 0);
      expect(s.loft).toBe('lift');
      expect(s.bounce).toBe(false);
      const apex = f32(f32(s.v * s.v) / f32(2 * G));
      const preferred = f32(
        BallFlight.MIN_LIFT +
          (BallFlight.MAX_LIFT - BallFlight.MIN_LIFT) * BallFlight.variety(start, 0, 4, 0),
      );
      expect(Math.abs(apex - preferred)).toBeLessThan(0.02);
      expect(apex).toBeGreaterThanOrEqual(BallFlight.MIN_LIFT - 0.02);
      expect(apex).toBeLessThanOrEqual(BallFlight.MAX_LIFT + 0.02);
      expect(flight.heightAtFrame(7)).toBeLessThanOrEqual(BallFlight.FOOT_REACH + 1e-4);
    }
  });

  it('keeps on the ground a short pass, a slow kick, a tackle, and a kick that cannot meet its constraints (ground)', () => {
    // A short slow pass, about 5 m.
    const shortPass = new Log();
    shortPass.add(0, 0);
    shortPass.roll(0, 0, 1, 0, 1, 6);
    shortPass.touch(0, 4);
    shortPass.touch(6, 8);
    const flight = new BallFlight();
    update(flight, shortPass);
    expect(segmentFrom(flight, 0).loft).toBe('none');
    for (let k = 0; k <= shortPass.last(); ++k) {
      expect(flight.heightAtFrame(k)).toBe(0);
    }

    // Slow and far: rolled.
    const slow = new Log();
    slow.add(0, 0);
    slow.roll(0, 0, 1, 0, 1.1, 40);
    slow.touch(0, 4);
    update(flight, slow);
    expect(segmentFrom(flight, 0).loft).toBe('none');

    // A tackle's touch is not a kick.
    const tackle = longBall();
    tackle.player(1, 4).state = PlayerStateBit.Stand | PlayerStateBit.Tackle;
    update(flight, tackle);
    expect(segmentFrom(flight, 0).start).toBe('tackle');
    expect(segmentFrom(flight, 0).loft).toBe('none');

    // Over an opponent 3 cycles after the kick, and at the next kick 3 later
    // low: it cannot go up and down so fast, stays on the ground.
    const tight = new Log();
    tight.add(0, 0);
    tight.roll(0, 0, 1, 0, 2, 6);
    tight.touch(0, 4);
    tight.touch(6, 8);
    tight.player(3, 15).x = tight.ballX(3);
    tight.player(3, 15).y = 1;
    update(flight, tight);
    expect(segmentFrom(flight, 0).loft).toBe('none');
    expect(flight.heightAtFrame(3)).toBe(0);
  });

  it('goes over an opponent near its way that did not touch it (lane)', () => {
    const log = new Log();
    log.add(0, 0);
    log.roll(0, 0, 1, 0, 2, 12); // about 17 m
    log.touch(0, 4);
    log.touch(12, 8);
    const past = 6;
    log.player(past, 15).x = f32(log.ballX(past) + f32(0.3));
    log.player(past, 15).y = 1.5;
    const flight = new BallFlight();
    update(flight, log);
    expect(segmentFrom(flight, 0).loft).toBe('lane');
    expect(flight.heightAtFrame(past)).toBeGreaterThanOrEqual(BallFlight.HEAD_CLEAR);
    expect(flight.heightAtFrame(12)).toBeLessThanOrEqual(BallFlight.FOOT_REACH + 1e-4);
    // A teammate there: no reason.
    log.player(past, 15).x = 50;
    log.player(past, 6).x = f32(log.ballX(past) + f32(0.3));
    log.player(past, 6).y = 1.5;
    flight.clear(); // the same frames, changed
    update(flight, log);
    expect(segmentFrom(flight, 0).loft).toBe('lift'); // only a little up
    expect(flight.heightAtFrame(past)).toBeLessThan(1);
  });

  it('lofts a corner kick (not cut at its play mode change) and a cross into the area (setPieces)', () => {
    const corner = new Log();
    corner.add(51.5, -33, PlayMode.CornerKickLeft);
    corner.roll(51.5, -33, -0.4, 0.9165, 2.2, 10); // about 16 m toward the goal
    corner.touch(0, 4);
    corner.touch(10, 8);
    const flight = new BallFlight();
    update(flight, corner);
    const s = segmentFrom(flight, 0);
    expect(s.last).toBe(10); // not cut at the play mode change
    expect(s.loft).toBe('setPiece');
    let top = 0;
    for (let k = 1; k < 10; ++k) {
      top = Math.max(top, flight.heightAtFrame(k));
    }
    expect(top).toBeGreaterThan(0.2);

    const cross = (kicker: number, receiver: number) => {
      const log = new Log();
      log.add(40, 28);
      log.roll(40, 28, 0.12, -0.9928, 2.2, 10); // into the area
      log.touch(0, kicker);
      log.touch(10, receiver);
      return log;
    };
    update(flight, cross(4, 8));
    expect(segmentFrom(flight, 0).loft).toBe('cross');
    // The right team crossing from there: away from the goal it attacks.
    update(flight, cross(15, 19));
    expect(segmentFrom(flight, 0).loft).not.toBe('cross');
  });

  it('keeps a shot under the crossbar where it crosses the goal line (shots)', () => {
    // A shot by the left team; a long one into its own goal by the right
    // team, which wants to go higher than the crossbar (a long ball).
    const cases = [
      { kicker: 4, from: 36, speed: 2.2, loft: 'shot' },
      { kicker: 15, from: 25, speed: 3, loft: 'longBall' },
    ];
    for (const c of cases) {
      const shot = new Log();
      shot.add(c.from, 0);
      shot.roll(c.from, 0, 1, 0.02, c.speed, 14); // over the goal line
      shot.touch(0, c.kicker);
      for (let k = 1; k <= shot.last(); ++k) {
        if (shot.ballX(k) > 52.5) {
          shot.at(k).mode = PlayMode.AfterGoalLeft;
        }
      }
      shot.add(0, 0, PlayMode.AfterGoalLeft); // placed at the center
      const flight = new BallFlight();
      update(flight, shot);
      const s = segmentFrom(flight, 0);
      expect(s.loft).toBe(c.loft);
      // Where it crosses the line.
      let k = 0;
      while (shot.ballX(k + 1) < 52.5) {
        ++k;
      }
      const a = shot.ballX(k);
      const b = shot.ballX(k + 1);
      const crossing = k + (52.5 - a) / (b - a);
      expect(BallFlight.height(s, crossing, G)).toBeLessThanOrEqual(
        BallFlight.CROSSBAR - 2 * RADIUS,
      );
      expect(flight.heightAtFrame(k)).toBeGreaterThan(0);
      // Placed: the next from the ground.
      expect(flight.heightAtFrame(shot.last())).toBe(0);
    }

    // A shot from near the goal over a defender 3 cycles after the kick: it
    // cannot go over it and still under the crossbar at the line a few
    // cycles later; on the ground.
    const close = new Log();
    close.add(40, 0);
    close.roll(40, 0, 1, 0, 2.5, 9);
    close.touch(0, 4);
    for (let k = 1; k <= close.last(); ++k) {
      if (close.ballX(k) > 52.5) {
        close.at(k).mode = PlayMode.AfterGoalLeft;
      }
    }
    close.player(3, 12).x = close.ballX(3);
    close.player(3, 12).y = 1;
    const flight = new BallFlight();
    update(flight, close);
    const s = segmentFrom(flight, 0);
    expect(s.end).toBe('playMode');
    expect(s.loft).toBe('none');
    expect(flight.heightAtFrame(3)).toBe(0);
  });

  it('measures a long ball ending at a placement by the way it went, not the jump (placedAtEnd)', () => {
    // A kick that flies to the end (not bouncing: its variety).
    let start = 0;
    while (BallFlight.variety(start, 0, 4, 0) < BallFlight.BOUNCE_SHARE) {
      ++start;
    }
    const log = new Log();
    log.start = start;
    log.add(-10, 0);
    log.roll(-10, 0, 1, 0, 3, 16); // about 31 m
    log.touch(0, 4);
    log.add(-30, 0); // placed back, 50 m
    const flight = new BallFlight();
    update(flight, log);
    const s = segmentFrom(flight, 0);
    expect([s.end, s.loft, s.bounce]).toEqual(['playMode', 'longBall', false]);
    const far = f32(log.ballX(16) - log.ballX(0));
    const apex = f32(f32(s.v * s.v) / f32(2 * G));
    expect(Math.abs(apex - f32(BallFlight.APEX_PER_DISTANCE * far))).toBeLessThan(0.1);
  });

  it('cuts at a play mode change, a jump, a tackle, a collision and a rebound (cuts)', () => {
    let log = longBall();
    // A free kick placed at frame 8, taken at once.
    for (let k = 8; k <= log.last(); ++k) {
      log.at(k).mode = PlayMode.FreeKickRight;
    }
    const flight = new BallFlight();
    update(flight, log);
    expect(segmentFrom(flight, 0).last).toBe(8);
    expect(segmentFrom(flight, 0).end).toBe('playMode');
    expect(flight.heightAtFrame(8)).toBe(0);

    // A jump.
    log = longBall();
    log.at(9).ball.x = f32(log.ballX(9) + 10);
    update(flight, log);
    expect(segmentFrom(flight, 0).last).toBe(9);

    // A tackle's bit stays for its cycles: one touch at its start.
    const slide = new Log();
    slide.add(0, 0);
    slide.roll(0, 0, 1, 0, 2.5, 15);
    slide.touch(0, 4, PlayerStateBit.Tackle);
    for (let k = 2; k <= 10; ++k) {
      slide.player(k, 4).state |= PlayerStateBit.Tackle;
    }
    update(flight, slide);
    expect(segmentFrom(flight, 0).start).toBe('tackle');
    expect(segmentFrom(flight, 0).last).toBe(slide.last());

    // The ball hit a player: its bit at the frame of the collision, which is
    // the moment (the ball's move need not show it).
    let body = longBall();
    body.player(9, 15).x = f32(body.ballX(9) + f32(0.4));
    body.player(9, 15).y = 0;
    body.player(9, 15).state |= PlayerStateBit.BallCollide;
    update(flight, body);
    expect(segmentFrom(flight, 0).last).toBe(9);
    expect(segmentFrom(flight, 0).end).toBe('collision');
    expect(segmentFrom(flight, 0).reach).toBe(BallFlight.BODY_REACH);
    expect(flight.heightAtFrame(9)).toBeLessThanOrEqual(BallFlight.BODY_REACH + 1e-4);
    expect(segmentFrom(flight, 9).start).toBe('collision');
    // A trap: the collision followed by a kick of the same player 2 cycles
    // later; the ball low enough for a foot at the collision.
    body = longBall();
    body.player(13, 8).state |= PlayerStateBit.BallCollide;
    update(flight, body);
    expect(segmentFrom(flight, 0).last).toBe(13);
    expect(segmentFrom(flight, 0).end).toBe('collision');
    expect(segmentFrom(flight, 0).reach).toBe(BallFlight.FOOT_REACH);
    expect(flight.heightAtFrame(13)).toBeLessThanOrEqual(BallFlight.FOOT_REACH + 1e-4);
    // A kick long after the collision: the body's reach.
    body = longBall();
    body.player(10, 8).state |= PlayerStateBit.BallCollide;
    update(flight, body);
    expect(segmentFrom(flight, 0).reach).toBe(BallFlight.BODY_REACH);

    // A kick after the collision: a kick.
    body = longBall();
    body.player(15, 8).state |= PlayerStateBit.BallCollide;
    update(flight, body);
    expect(segmentFrom(flight, 0).end).toBe('kick');
    expect(segmentFrom(flight, 15).start).toBe('kick');

    // The ball back from a body, without a bit (a post; an old log).
    const hit = new Log();
    hit.add(0, 0);
    hit.roll(0, 0, 1, 0, 2.5, 8);
    hit.roll(hit.ballX(hit.last()), 0, -1, 0, 0.3, 6);
    hit.touch(0, 4);
    update(flight, hit);
    expect(segmentFrom(flight, 0).end).toBe('collision');
    expect(segmentFrom(flight, 0).last).toBe(8);
  });

  it('ends a kick where the ball almost stops, on the ground (stopCut)', () => {
    // The cycles: 59 from 2.5 m a cycle, 62 from the top speed 3.0.
    expect(BallFlight.kickableDistance(params)).toBe(0.3 + 0.7 + 0.085);
    expect(BallFlight.stopCycles(2.5, 0.94, 1.085)).toBe(59);
    expect(BallFlight.stopCycles(3, 0.94, 1.085)).toBe(62);
    expect(BallFlight.stopCycles(0.05, 0.94, 1.085)).toBe(0);
    expect(BallFlight.stopCycles(2.5, 1, 1.085)).toBe(0);
    for (const speed of [0.5, 1.5, 2.5, 3]) {
      const m = BallFlight.stopCycles(speed, 0.94, 1.085);
      expect((speed * 0.94 ** m) / 0.06).toBeLessThanOrEqual(1.085 + 1e-9); // rolls no farther then
      expect((speed * 0.94 ** (m - 1)) / 0.06).toBeGreaterThan(1.085); // but before
    }

    // Kicked at 2.5 m a cycle, touched at frame 75: the kick's segment ends
    // at 59, on the ground, and the rest is not lofted.
    const log = new Log();
    log.add(-30, 0);
    log.roll(-30, 0, 1, 0, 2.5, 80);
    log.touch(0, 4);
    log.touch(75, 8);
    const flight = new BallFlight();
    update(flight, log);
    const kick = segmentFrom(flight, 0);
    expect([kick.last, kick.end, kick.reach]).toEqual([59, 'stop', 0]);
    expect(kick.loft).not.toBe('none'); // about 40 m: lofted
    expect(flight.heightAtFrame(59)).toBe(0);
    const rest = segmentFrom(flight, 59);
    expect([rest.start, rest.last, rest.loft]).toEqual(['stop', 75, 'none']);
    for (let f = 59; f <= 75; ++f) {
      expect(flight.heightAtFrame(f)).toBe(0);
    }

    // Touched before it stops: the touch ends it (longBall).
    update(flight, longBall());
    expect(segmentFrom(flight, 0).end).toBe('kick');

    // Not stopped within the frames yet.
    const coming = new Log();
    coming.add(-30, 0);
    coming.roll(-30, 0, 1, 0, 2.5, 40);
    coming.touch(0, 4);
    update(flight, coming);
    expect(segmentFrom(flight, 0).last).toBe(coming.last());
    expect(segmentFrom(flight, 0).end).toBe('none');
    expect(flight.decided(0)).toBe(false);
  });

  it('grounds a kick that the delayed live view enters before its end is known (liveGrounded)', () => {
    const full = longBall(); // kicked at 0, touched at 15
    const coming = full.frames.slice(0, 11); // up to 10: the touch not yet
    const live = (flight: BallFlight, frames: LogFrame[], drawn: number | null) =>
      flight.update(frames, params, RADIUS, drawn);
    const replay = new BallFlight();
    update(replay, full);
    expect(replay.heightAtFrame(6)).toBeGreaterThan(0.5);

    // Entered while open: grounded.
    const flight = new BallFlight();
    live(flight, coming, 5);
    expect(segmentFrom(flight, 0).grounded).toBe(true);
    expect(segmentFrom(flight, 0).loft).toBe('none');
    expect(flight.heightAtFrame(5)).toBe(0);
    // The touch came: still on the ground.
    live(flight, full.frames, 6);
    expect(flight.decided(0)).toBe(true);
    expect(segmentFrom(flight, 0).grounded).toBe(true);
    for (let f = 0; f <= 15; ++f) {
      expect(flight.heightAtFrame(f)).toBe(0);
    }
    // And when the view is no longer live (looked back at).
    update(flight, full);
    expect(flight.heightAtFrame(6)).toBe(0);

    // The same frames, the view drawn on into the open segment.
    const later = new BallFlight();
    live(later, coming, null);
    expect(segmentFrom(later, 0).grounded).toBe(false);
    live(later, coming, 2);
    expect(segmentFrom(later, 0).grounded).toBe(true);
    expect(later.heightAtFrame(6)).toBe(0);

    // Ended before it is drawn: as in log replay.
    const ahead = new BallFlight();
    live(ahead, full.frames, 3);
    expect(segmentFrom(ahead, 0).grounded).toBe(false);
    for (let f = 0; f <= full.last(); ++f) {
      expect(ahead.heightAtFrame(f)).toBe(replay.heightAtFrame(f));
    }

    // Forgotten with the frames.
    flight.clear();
    live(flight, full.frames, 6);
    expect(segmentFrom(flight, 0).grounded).toBe(false);
    live(flight, coming, 5); // the same game: grounded again
    expect(segmentFrom(flight, 0).grounded).toBe(true);
    const other = longBall();
    live(flight, other.frames, 6); // another game
    expect(segmentFrom(flight, 0).grounded).toBe(false);
    expect(flight.heightAtFrame(6)).toBe(replay.heightAtFrame(6));
  });

  it('knows a segment’s end when the trap after a collision is known (decidedEnds)', () => {
    const body = longBall();
    body.player(10, 8).state |= PlayerStateBit.BallCollide; // the kick at 15: no trap
    const flight = new BallFlight();
    flight.update(body.frames.slice(0, 13), params, RADIUS); // 2 frames after the collision
    expect(segmentFrom(flight, 0).end).toBe('collision');
    expect(flight.decided(0)).toBe(false); // a kick may come soon
    expect(flight.decided(1)).toBe(false);
    flight.update(body.frames.slice(0, 15), params, RADIUS); // 4 after: too long for a trap
    expect(flight.decided(0)).toBe(true);
    expect(flight.decided(1)).toBe(false);
    update(flight, body);
    expect(flight.decided(0)).toBe(true);
    expect(flight.decided(1)).toBe(true);
    expect(flight.decided(flight.segments.length - 1)).toBe(false);
  });

  it('finds the same with the frames one by one as with them all (D9)', async () => {
    const { store } = await loadFixture('json-sample.rcg.gz');
    const frames = store.frames;
    const all = new BallFlight();
    all.update(frames, store.serverParam, RADIUS);
    const oneByOne = new BallFlight();
    for (let n = 1; n <= frames.length; ++n) {
      oneByOne.update(frames.slice(0, n), store.serverParam, RADIUS);
    }
    expect(oneByOne.segments).toEqual(all.segments);
    for (let i = 0; i < frames.length; ++i) {
      expect(oneByOne.heightAt(i, 0.5)).toBe(all.heightAt(i, 0.5));
    }
    expect(all.segments.filter((s) => s.loft !== 'none')).toHaveLength(12);
  });

  it('is found again only for other or more frames, and not for a log with heights (frames)', () => {
    const log = longBall();
    const flight = new BallFlight();
    update(flight, log);
    expect(flight.active).toBe(true);
    const first = flight.segments;
    update(flight, log);
    expect(flight.segments).toBe(first); // not found again
    // More frames.
    log.add(0, 0);
    update(flight, log);
    expect(flight.segments).not.toBe(first);
    expect(segmentFrom(flight, 0).v).toBe(first[0]?.v);
    expect(flight.heightAtFrame(5)).toBeGreaterThan(0);

    const real = longBall();
    real.at(5).ball.z = 1;
    update(flight, real);
    expect(flight.active).toBe(false);
    expect(flight.heightAtFrame(5)).toBe(0);
    flight.update([], params, RADIUS);
    expect(flight.active).toBe(false);
    expect(flight.heightAt(0, 0.5)).toBe(0);
  });

  it('gives the height of a catch, and the trail through the centers in the air (readers)', () => {
    const log = longBall(PlayerStateBit.Catch, 11);
    const flight = new BallFlight();
    update(flight, log);
    // The ball where the goalie catches it (the frame before the bit), for
    // the high and low catch of W29 (D5).
    expect(flight.heightAtFrame(15)).toBeGreaterThan(0);
    expect(flight.heightAtFrame(15)).toBeLessThanOrEqual(BallFlight.CATCH_REACH + 1e-4);

    const store = {
      frameCount: log.frames.length,
      frame: (i: number) => log.frames[i],
    } as unknown as GameStore;
    const points = ballTrailPoints(store, 8, 0.5, 5, RADIUS, flight);
    expect(points.length).toBeGreaterThan(3);
    expect(points[0]?.y).toBeCloseTo(flight.heightAt(8, 0.5) + RADIUS, 5);
    expect(points[1]?.y).toBeCloseTo(flight.heightAtFrame(8) + RADIUS, 5);
    expect(points[2]?.y).toBeCloseTo(flight.heightAtFrame(7) + RADIUS, 5);
    expect(Math.max(...points.map((p) => p.y))).toBeGreaterThan(RADIUS + 0.2); // in the air
    const flat = ballTrailPoints(store, 8, 0.5, 5, RADIUS);
    expect(flat[1]?.y).toBe(RADIUS);
    // The tail between two frames, on the arc too.
    const tail = points[points.length - 1];
    expect(tail?.age).toBe(5);
    expect(tail?.y).toBeCloseTo(flight.heightAt(3, 0.5) + RADIUS, 5);
  });
});

// Full-length game logs (not in the repository; test/fixtures/full/, as
// full-logs.test.ts): how many kicks fly, and how long it takes.
for (const name of ['1-json.rcg.gz', '202207160432-HELIOS2022_1-vs-CYRUS_0.rcg.gz']) {
  const path = fixturePath(`full/${name}`);
  describe.skipIf(!existsSync(path))(`the ball flying in the full log ${name}`, () => {
    it('lofts the long ones and many lifts, in a moment', { timeout: 60_000 }, async () => {
      const { store } = await loadBytes(new Uint8Array(readFileSync(path)));
      const flight = new BallFlight();
      const started = performance.now();
      flight.update(store.frames, store.serverParam, 0.085);
      const ms = performance.now() - started;
      const count = (l: string) => flight.segments.filter((s) => s.loft === l).length;
      const long = count('longBall') + count('setPiece') + count('cross');
      // rcssmonitor's 4 games: 37-61 long ones, 182-430 lifts a game.
      expect(flight.active).toBe(true);
      expect(long).toBeGreaterThan(20);
      expect(long).toBeLessThan(80);
      expect(count('lift')).toBeGreaterThan(100);
      expect(ms).toBeLessThan(1000);
      console.log(
        `${name}: ${flight.segments.length} segments, ${long} long ones, ` +
          `${count('lift')} lifts, ${count('shot')} shots, ${count('lane')} over opponents, ` +
          `in ${ms.toFixed(1)} ms`,
      );
    });

    it(
      'flies the ball in the delayed live view nearly as in log replay, a frame in a moment',
      { timeout: 120_000 },
      async () => {
        // docs/plan/2026-12-03-01_ball-flight-live-delay.md 4.3.1: the frames
        // one by one, the frame drawn the delay behind the newest.
        const { store } = await loadBytes(new Uint8Array(readFileSync(path)));
        const frames = store.frames;
        const sp = store.serverParam;
        const inAir = (f: BallFlight) =>
          frames.reduce((c, _, i) => c + (f.heightAtFrame(i) > 0 ? 1 : 0), 0);
        const replay = new BallFlight();
        replay.update(frames, sp, 0.085);
        const shares: number[] = [];
        let slowest = 0;
        for (const seconds of [1, 2, 3]) {
          const delay = liveDelayFrames(true, seconds, sp.simulator_step);
          const live = new BallFlight();
          for (let n = 1; n <= frames.length; ++n) {
            const part = frames.slice(0, n);
            const started = performance.now();
            live.update(part, sp, 0.085, liveIndex(n, delay, 0));
            slowest = n > 1000 ? Math.max(slowest, performance.now() - started) : slowest;
          }
          live.update(frames, sp, 0.085);
          shares.push(inAir(live) / inAir(replay));
        }
        // rcssmonitor's 4 games: 62-82 % at 1 s, 90-98 % at 2 s, 99.3-100 % at 3 s.
        const [one = 0, two = 0, three = 0] = shares;
        expect(one).toBeGreaterThan(0.55);
        expect(two).toBeGreaterThan(0.9);
        expect(three).toBeGreaterThan(0.99);
        expect(one).toBeLessThanOrEqual(two);
        expect(two).toBeLessThanOrEqual(three);
        // Looked at again only near the frames added (D9): far less than a frame's time.
        expect(slowest).toBeLessThan(10);
        console.log(
          `${name}: in the air in the delayed live view, of log replay: ` +
            shares.map((s, k) => `${k + 1} s ${(100 * s).toFixed(1)}%`).join(', ') +
            `; the slowest update ${slowest.toFixed(2)} ms`,
        );
      },
    );
  });
}

describe('the setting ball_flight_3d', () => {
  it('is off by default, set by its name (and in the URL), back to off by the tab’s Default', () => {
    const t = defaultTargets();
    const a = t.app;
    expect(a.ballFlight3d).toBe(false);
    expect(PLAYERS_AND_BALL_3D_KEYS).toContain('ballFlight3d');
    expect(applySettings(t, { ball_flight_3d: true })).toEqual(['ball_flight_3d']);
    expect(a.ballFlight3d).toBe(true);
    expect(settingsFromUrl(new URLSearchParams('ball-flight-3d=off'))).toEqual({
      ball_flight_3d: false,
    });
    resetPlayersAndBall3d(a);
    expect(a.ballFlight3d).toBe(false);
  });
});

describe('the ball flying for a store', () => {
  it('is kept with the store, found again for its radius', () => {
    const log = longBall();
    const store = {
      frames: log.frames,
      serverParam: params,
    } as unknown as GameStore;
    const a = ballFlightOf(store, RADIUS);
    expect(ballFlightOf(store, RADIUS)).toBe(a);
    const s = a.segments;
    expect(ballFlightOf(store, RADIUS).segments).toBe(s);
    ballFlightOf(store, 1);
    expect(a.segments).not.toBe(s); // under the crossbar for a larger ball
  });
});
