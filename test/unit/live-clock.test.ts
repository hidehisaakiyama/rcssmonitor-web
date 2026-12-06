// The time a live game is drawn at in the 3D view
// (docs/plan/2026-12-02-00_desktop-port.md §F, W24), after rcssmonitor's
// test_interpolate (positionOfLive, liveClock), with the Web version's one
// cycle behind the newest frame.
import { describe, expect, it } from 'vitest';
import { LIVE_DELAY, liveTime } from '../../src/playback/live-delay';
import { LiveClock, positionAt } from '../../src/view/render3d/interpolate';

describe('the live time', () => {
  it('is two cycles behind the newest frame, toward the next one (rcssmonitor 20)', () => {
    // docs/plan/2026-12-05-00_figure-motion.md D5: the figures' actions
    // start up to a cycle before the frame before their bit's.
    expect(LIVE_DELAY).toBe(2);
    expect(liveTime(10, 0)).toBe(7);
    expect(liveTime(10, 0.4)).toBeCloseTo(7.4, 12);
    // The next frame is late: on up to the newest, not beyond.
    expect(liveTime(10, 1)).toBe(8);
    expect(liveTime(10, 5)).toBe(9);
    // Not back before the frame behind.
    expect(liveTime(10, -1)).toBe(7);
    // With fewer frames, from the first: 2 and 3 frames from 0 to 1.
    expect(liveTime(3, 0.4)).toBeCloseTo(0.4, 12);
    expect(liveTime(2, 0.4)).toBeCloseTo(0.4, 12);
    expect(liveTime(1, 0.4)).toBe(0);
    expect(liveTime(0, 0.4)).toBe(0);
    // One cycle, as the web version's before.
    expect(liveTime(10, 0.4, 1)).toBeCloseTo(8.4, 12);
    expect(liveTime(10, 5, 1)).toBe(9);
  });

  it('gives the frames to draw at a time, within the frames', () => {
    expect(positionAt(10, 4.25)).toEqual({ index: 4, alpha: 0.25 });
    expect(positionAt(10, 12)).toEqual({ index: 9, alpha: 0 });
    expect(positionAt(10, 9)).toEqual({ index: 9, alpha: 0 });
    expect(positionAt(10, -1)).toEqual({ index: 0, alpha: 0 });
    expect(positionAt(1, 0.5)).toEqual({ index: 0, alpha: 0 });
    expect(positionAt(0, 3)).toEqual({ index: 0, alpha: 0 });
  });
});

describe('the live clock', () => {
  it('starts where the frames put it', () => {
    const clock = new LiveClock();
    expect(clock.advance(8.4, 0, 9)).toBe(8.4);
    expect(clock.time).toBe(8.4);
  });

  it('goes on evenly while the frames come early and late, which makes the live time jump', () => {
    // Drawn 60 times a second; frame k comes about every 0.1 s, early or
    // late by up to 15 ms (a fixed pattern), and is seen at the next drawing.
    const draw = 1 / 60;
    const cycle = 0.1;
    const jitter = [0, 0.015, -0.012, 0.008, -0.015, 0.011, -0.004, 0.014];
    const arrival = (k: number) => k * cycle + (jitter[k % jitter.length] ?? 0);
    const clock = new LiveClock();
    let frames = 10;
    let seen = 0.9;
    let lastTarget = -1;
    let last = -1;
    const raw: number[] = [];
    const drawn: number[] = [];
    for (let k = 0; k < 600; ++k) {
      const now = 1 + k * draw;
      while (arrival(frames) <= now) {
        ++frames;
        seen = now;
      }
      const target = liveTime(frames, (now - seen) / cycle);
      const time = clock.advance(target, draw / cycle, frames - 1);
      if (k > 60) {
        // settled
        raw.push(target - lastTarget);
        drawn.push(time - last);
        // About one frame behind the newest.
        expect(Math.abs(time - (frames - 1 - LIVE_DELAY))).toBeLessThan(1.2);
      }
      lastTarget = target;
      last = time;
    }
    // Where the frames put it stalls and jumps (by 0 to 2 drawings; a
    // drawing is a sixth of a cycle) ...
    const spread = (steps: number[]) => Math.max(...steps) - Math.min(...steps);
    expect(spread(raw)).toBeGreaterThan(0.3);
    // ... the clock goes on by nearly a sixth of a cycle at every drawing.
    expect(Math.min(...drawn)).toBeGreaterThan(0.1);
    expect(Math.max(...drawn)).toBeLessThan(0.2);
    expect(spread(drawn)).toBeLessThan(spread(raw) / 4);
  });

  it('slows down when ahead, but never goes back; hurries when behind, at most twice as fast', () => {
    const clock = new LiveClock();
    clock.advance(20, 0, 30);
    const ahead = clock.advance(19, 0.2, 30);
    expect(ahead).toBeGreaterThan(20);
    expect(ahead).toBeLessThan(20.2);
    // 1.5 cycles ahead: half the speed (TIME_CONSTANT 3).
    clock.reset();
    clock.advance(20, 0, 30);
    expect(clock.advance(18.5, 0.5, 30)).toBeCloseTo(20.25, 12);
    // 1.5 cycles behind: one and a half times.
    clock.reset();
    clock.advance(20, 0, 30);
    expect(clock.advance(21.5, 0.5, 30)).toBeCloseTo(20.75, 12);
  });

  it('jumps when far from where the frames put it (another game, a long pause)', () => {
    const clock = new LiveClock();
    clock.advance(20, 0, 30);
    expect(clock.advance(5, 0.1, 30)).toBe(5);
    clock.reset();
    clock.advance(5, 0, 30);
    expect(clock.advance(5 + LiveClock.SNAP + 0.5, 0.1, 30)).toBe(5 + LiveClock.SNAP + 0.5);
  });

  it('goes neither beyond the newest frame nor more than MAX_ELAPSED at once', () => {
    const clock = new LiveClock();
    clock.advance(8.5, 0, 9);
    expect(clock.advance(8.5, 5, 9)).toBe(9);
    clock.reset();
    clock.advance(5, 0, 30);
    expect(clock.advance(5, 10, 30)).toBe(5 + LiveClock.MAX_ELAPSED);
  });

  it('starts again where the frames put it after a reset (not live)', () => {
    const clock = new LiveClock();
    clock.advance(20, 0, 30);
    clock.reset();
    expect(clock.advance(21.5, 0.1, 30)).toBe(21.5);
  });
});
