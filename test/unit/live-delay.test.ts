// The delayed live view (Live Delay): the scenes and values of rcssmonitor's
// test/test_log_player.cpp and test_interpolate.cpp (positionOfLive)
// (docs/plan/2026-12-03-01_ball-flight-live-delay.md 4.2, 6, W8).
import { describe, expect, it } from 'vitest';
import type { GameStore } from '../../src/core/game-store';
import {
  applySettings,
  DEFAULT_APP_SETTINGS,
  defaultTargets,
  settingsFromUrl,
} from '../../src/options/settings';
import {
  LIVE_DELAY,
  LIVE_DELAY_SECONDS,
  liveDelayFrames,
  liveDelaySeconds,
  liveIndex,
  liveTime,
  waitingLive,
} from '../../src/playback/live-delay';
import { Playback } from '../../src/playback/playback';
import { LiveClock } from '../../src/view/render3d/interpolate';

/** A live game's frames as they come: only their number matters here. */
class Frames {
  frameCount = 0;
  readonly store = this as unknown as GameStore;
}

/** A player following a live game of `count` frames, `delay` frames behind. */
function live(count: number, delay: number): { player: Playback; frames: Frames } {
  const frames = new Frames();
  const player = new Playback();
  player.setStore(frames.store);
  frames.frameCount = count;
  player.liveDelay = delay;
  return { player, frames };
}

describe('the seconds of Live Delay (options)', () => {
  it('are off and 3 s by default, within 1 to 7 s, to a step of 0.5', () => {
    expect(LIVE_DELAY_SECONDS).toMatchObject({ default: 3, min: 1, max: 7, step: 0.5 });
    expect(DEFAULT_APP_SETTINGS.liveDelay).toBe(false);
    expect(DEFAULT_APP_SETTINGS.liveDelaySeconds).toBe(3);
    expect(liveDelaySeconds(3.2, 3)).toBe(3);
    expect(liveDelaySeconds(3.3, 3)).toBe(3.5);
    expect(liveDelaySeconds(0.3, 3)).toBe(1);
    expect(liveDelaySeconds(10, 3)).toBe(7);
    expect(liveDelaySeconds(Number.NaN, 7)).toBe(7); // kept
  });

  it('are kept by the same rule from the saved settings and the URL', () => {
    const t = defaultTargets();
    expect(applySettings(t, { live_delay_seconds: 3.3 })).toEqual(['live_delay_seconds']);
    expect(t.app.liveDelaySeconds).toBe(3.5);
    applySettings(t, { live_delay_seconds: 10 });
    expect(t.app.liveDelaySeconds).toBe(7);
    applySettings(t, { live_delay_seconds: 0.3 });
    expect(t.app.liveDelaySeconds).toBe(1);
    expect(applySettings(t, { live_delay_seconds: Number.NaN })).toEqual([]);
    expect(applySettings(t, { live_delay_seconds: 'x' })).toEqual([]);
    expect(t.app.liveDelaySeconds).toBe(1);
    expect(applySettings(t, { live_delay: true })).toEqual(['live_delay']);
    expect(t.app.liveDelay).toBe(true);
  });

  it('come as the seconds of live_delay in the URL, as rcssmonitor’s --live-delay (D6)', () => {
    const url = (q: string) => settingsFromUrl(new URLSearchParams(q));
    expect(url('live_delay=2.5')).toEqual({ live_delay: true, live_delay_seconds: 2.5 });
    expect(url('live-delay=1')).toEqual({ live_delay: true, live_delay_seconds: 1 }); // 1 second
    expect(url('live_delay=0')).toEqual({ live_delay: false });
    expect(url('live_delay=on')).toEqual({ live_delay: true });
    expect(url('live_delay=off')).toEqual({ live_delay: false });
    expect(url('live_delay=')).toEqual({ live_delay: true });
    expect(url('live_delay=-1')).toEqual({});
    expect(url('live_delay_seconds=4')).toEqual({ live_delay_seconds: 4 });
    // Through the rule of the seconds: 2.3 is 2.5, 0.2 is 1.
    const t = defaultTargets();
    applySettings(t, url('live_delay=2.3'));
    expect([t.app.liveDelay, t.app.liveDelaySeconds]).toEqual([true, 2.5]);
    applySettings(t, url('live_delay=0.2'));
    expect([t.app.liveDelay, t.app.liveDelaySeconds]).toEqual([true, 1]);
  });
});

describe('the frame the delayed live view shows (liveIndex)', () => {
  it('is the delay behind the newest, on by the steps since it came, the first while waiting', () => {
    expect(liveIndex(100, 30, 0)).toBe(69);
    expect(liveIndex(100, 30, 0.9)).toBe(69);
    expect(liveIndex(100, 30, 1)).toBe(70);
    expect(liveIndex(100, 30, 12.5)).toBe(81);
    expect(liveIndex(100, 30, 40)).toBe(99);
    expect(liveIndex(100, 30, -1)).toBe(69);
    expect(liveIndex(20, 30, 0.5)).toBe(0);
    expect(liveIndex(30, 30, 5)).toBe(0); // waiting, also when a frame is late
    expect(liveIndex(31, 30, 0)).toBe(0);
    expect(liveIndex(32, 30, 0)).toBe(1);
    expect(liveIndex(0, 30, 0)).toBe(0);
    expect(liveIndex(100, 0, 5)).toBe(99); // not delayed: the newest
  });

  it('counts the frames of the delay by the server’s step (delayFrames)', () => {
    expect(liveDelayFrames(false, 3, 100)).toBe(0);
    expect(liveDelayFrames(true, 3, 100)).toBe(30); // 100 ms by default
    expect(liveDelayFrames(true, 1.5, 100)).toBe(15);
    expect(liveDelayFrames(true, 1.5, 50)).toBe(30);
    expect(liveDelayFrames(false, 1.5, 50)).toBe(0);
  });

  it('is where the 3D view’s time is, to the frame (liveIndex is floor(liveTime))', () => {
    // Delayed: the same frame (rcssmonitor's test checks its two functions
    // so; here liveIndex() is made from liveTime()).
    for (const delay of [30, 2, 1]) {
      for (const count of [1, 5, 30, 31, 32, 100]) {
        for (let since = 0; since <= 45; since += 0.25) {
          const time = liveTime(count, since, Math.max(LIVE_DELAY, delay));
          expect(liveIndex(count, delay, since), `${count} ${since} ${delay}`).toBe(
            Math.floor(time),
          );
        }
      }
    }
    // Not delayed: the 2D view at the newest, the 3D view LIVE_DELAY (2) behind it.
    expect(liveIndex(10, 0, 0.4)).toBe(9);
    expect(liveTime(10, 0.4)).toBeCloseTo(7.4, 12);
    expect(liveIndex(0, 0, 0)).toBe(0);
    // A time that is not a number: as just come.
    expect(liveIndex(100, 30, Number.NaN)).toBe(69);
    expect(liveTime(100, Number.NaN, 30)).toBe(69);
  });
});

describe('the 3D view’s time, delayed (positionOfLive)', () => {
  it('is the delay behind the newest, on up to it, never less than LIVE_DELAY', () => {
    expect(liveTime(100, 0, 30)).toBe(69);
    expect(liveTime(100, 0.5, 30)).toBe(69.5);
    expect(liveTime(100, 12, 30)).toBe(81);
    expect(liveTime(100, 40, 30)).toBe(99);
    // Not delayed, or less than LIVE_DELAY: two cycles behind (rcssmonitor's).
    expect(liveTime(10, 0.4, Math.max(LIVE_DELAY, 0))).toBeCloseTo(7.4, 12);
    expect(liveTime(10, 0.4, Math.max(LIVE_DELAY, 1))).toBeCloseTo(7.4, 12);
  });

  it('waits on the first frame until more frames than the delay have come', () => {
    expect(liveTime(20, 0.5, 30)).toBe(0);
    expect(liveTime(30, 5, 30)).toBe(0);
    expect(waitingLive(30, 30)).toBe(true);
    expect(waitingLive(31, 30)).toBe(false);
    expect(waitingLive(1, 0)).toBe(false);
    expect(waitingLive(1, LIVE_DELAY)).toBe(false);
    expect(liveTime(31, 0.5, 30)).toBe(0.5);
    expect(liveTime(32, 0, 30)).toBe(1);
  });
});

describe('the 3D view’s clock, delayed, when the frames stop and come again (D8)', () => {
  it('stands until the target catches up, instead of jumping back as rcssmonitor', () => {
    // 10 frames behind; the frames stopped at 54 and the view went on to
    // the newest (53). A frame comes: the target falls back to 44.
    const clock = new LiveClock();
    expect(clock.advance(53, 0, 53, false)).toBe(53);
    const jumping = new LiveClock();
    jumping.advance(53, 0, 53);
    expect(jumping.advance(44, 0.16, 54)).toBe(44); // as rcssmonitor: drawn again
    let time = clock.advance(44, 0.16, 54, false);
    expect(time).toBe(53);
    // The frames come again at the server's speed; drawn 6 times a step.
    let target = 44;
    let latest = 54;
    let before = time;
    for (let k = 0; k < 120; ++k) {
      if (k % 6 === 5) {
        ++latest;
        target = latest - 10;
      } else {
        target += 1 / 6;
      }
      time = clock.advance(target, 1 / 6, latest, false);
      expect(time).toBeGreaterThanOrEqual(before); // never back
      before = time;
      if (target < 50) {
        expect(time).toBe(53); // stands while far behind it
      }
    }
    // Caught up, the delay behind the newest again.
    expect(Math.abs(time - target)).toBeLessThan(0.5);
  });

  it('still jumps forward, and back after reset() (the delay changed, Live Mode)', () => {
    const clock = new LiveClock();
    clock.advance(10, 0, 20, false);
    expect(clock.advance(15, 0.1, 20, false)).toBe(15);
    clock.reset();
    expect(clock.advance(5, 0.1, 20, false)).toBe(5);
  });
});

describe('the player, live and delayed', () => {
  it('waits on the first frame until there are more than the delay (following)', () => {
    const { player, frames } = live(0, 30);
    player.setLive();
    expect(player.delayedLive).toBe(true);
    frames.frameCount = 5;
    player.followLive(0);
    expect(player.index).toBe(0);
    frames.frameCount = 31;
    player.followLive(0);
    expect(player.index).toBe(0);
    frames.frameCount = 33;
    player.followLive(0);
    expect(player.index).toBe(2);
  });

  it('follows the frames as they come, the delay behind, never back (following)', () => {
    const { player, frames } = live(100, 30);
    let changes = 0;
    player.onChange(() => ++changes);
    player.setLive(0);
    expect(player.index).toBe(69);
    expect(changes).toBe(1);
    frames.frameCount = 101;
    player.followLive(0);
    expect(player.index).toBe(70);
    expect(changes).toBe(2);
    // Frames in a burst: the delay behind the newest.
    frames.frameCount = 106;
    player.followLive(0);
    expect(player.index).toBe(75);
    // On by the clock while a frame was late...
    player.followLive(8);
    expect(player.index).toBe(83);
    // ...and not back when it comes.
    frames.frameCount = 107;
    player.followLive(0);
    expect(player.index).toBe(83);
    expect(player.live).toBe(true);
  });

  it('jumps when the delay is turned on, changed or off; Live Mode goes back to it (switching)', () => {
    const { player } = live(100, 0);
    player.setLive(0);
    expect(player.index).toBe(99);
    expect(player.delayedLive).toBe(false);
    player.liveDelay = 30; // 3 s
    player.applyLiveDelay(0);
    expect(player.index).toBe(69);
    expect(player.delayedLive).toBe(true);
    player.liveDelay = 50; // 5 s
    player.applyLiveDelay(0);
    expect(player.index).toBe(49);
    player.liveDelay = 20; // 2 s
    player.applyLiveDelay(0);
    expect(player.index).toBe(79);
    player.liveDelay = 0; // off
    player.applyLiveDelay(0);
    expect(player.index).toBe(99);
    expect(player.delayedLive).toBe(false);

    // Back to live from the player's buttons.
    player.liveDelay = 30;
    player.applyLiveDelay(0);
    player.goToFirst();
    expect(player.live).toBe(false);
    expect(player.index).toBe(0);
    player.setLive(0);
    expect(player.index).toBe(69);
  });

  it('goes on to the end when the frames stop (drawnToTheEnd)', () => {
    const { player, frames } = live(200, 100); // 1 s at 10 ms a step
    player.setLive(0);
    expect(player.index).toBe(99);
    // On by the steps while no frame comes.
    player.followLive(10);
    expect(player.index).toBe(109);
    player.followLive(50);
    expect(player.index).toBe(149);
    // A frame coming late does not take it back.
    frames.frameCount = 201;
    player.followLive(0);
    expect(player.index).toBe(149);
    // To the end.
    player.followLive(100);
    expect(player.index).toBe(200);
    player.followLive(500);
    expect(player.index).toBe(200);
  });

  it('is not moved by the delay when not live (notLive)', () => {
    const { player, frames } = live(100, 0);
    player.goToIndex(10);
    player.liveDelay = 30;
    player.applyLiveDelay(0);
    expect(player.index).toBe(10);
    expect(player.delayedLive).toBe(false);
    player.followLive(5);
    expect(player.index).toBe(10);

    // Live, then the buttons: no longer moved by the steps.
    player.setLive(0);
    expect(player.index).toBe(69);
    player.stepBackward();
    expect(player.index).toBe(68);
    frames.frameCount = 101;
    player.framesAdded();
    player.followLive(0);
    player.followLive(30);
    expect(player.index).toBe(68);
  });

  it('follows the newest frame when not delayed, as before', () => {
    const { player, frames } = live(10, 0);
    player.setLive();
    expect(player.index).toBe(9);
    frames.frameCount = 12;
    player.framesAdded();
    expect(player.index).toBe(11);
    // Delayed, new frames do not move it to the newest.
    player.liveDelay = 5;
    player.applyLiveDelay(0);
    expect(player.index).toBe(6);
    frames.frameCount = 13;
    player.framesAdded();
    expect(player.index).toBe(6);
  });
});
