// Where a live game is drawn: how far behind its newest frame, for the 2D
// view's frame (liveIndex()) and the 3D view's time (liveTime(), which the
// 3D clock, LiveClock of view/render3d/interpolate.ts, leans toward), from
// one formula. With Live Delay, some seconds behind, so that the 3D view
// knows the touches ahead, as in log replay (rcssmonitor's
// src/log_player.cpp LogPlayer::liveDelayFrames(), liveIndex(),
// src/view3d/interpolate.cpp Interpolate::liveTime(), waitingLive(), and
// Options::setLiveDelaySeconds();
// docs/plan/2026-12-03-01_ball-flight-live-delay.md 4.2, S10, W8). No DOM
// here: the unit tests check it with rcssmonitor's scenes.

/**
 * Cycles the 3D view draws a live game behind the newest frame: two, as
 * rcssmonitor's, so that the figures' actions show as in log replay (an
 * action's moment is the frame before its bit's, and the figure starts it up
 * to a cycle before: the two frames after the one drawn must be there), and
 * the clock does not catch up with the newest frame each time one comes late
 * (docs/plan/2026-12-05-00_figure-motion.md D5; W24). The 2D view draws the
 * newest.
 */
export const LIVE_DELAY = 2;

/** The seconds behind the newest frame (rcssmonitor's options). */
export const LIVE_DELAY_SECONDS = Object.freeze({
  /** 3 s by default. */
  default: 3,
  min: 1,
  /** The time the ball takes from its top speed to almost stop (6.2 s), and a little. */
  max: 7,
  step: 0.5,
});

/**
 * The seconds as the setting keeps them: to a step of 0.5, within 1 to 7;
 * not a number: `previous` (rcssmonitor's Options::setLiveDelaySeconds()).
 */
export function liveDelaySeconds(seconds: number, previous: number): number {
  if (!Number.isFinite(seconds)) {
    return previous;
  }
  const { min, max, step } = LIVE_DELAY_SECONDS;
  return Math.min(max, Math.max(min, Math.round(seconds / step) * step));
}

/**
 * The frames a live game is drawn behind its newest: the seconds by the
 * server's simulation step (simulator_step, ms); 0 when off.
 */
export function liveDelayFrames(on: boolean, seconds: number, simulatorStep: number): number {
  return on ? Math.round((seconds * 1000) / Math.max(1, simulatorStep)) : 0;
}

/**
 * The delayed live view waits on the first frame until more frames than its
 * delay have come: the 3D clock does not go on toward a target that does
 * not move (it would run ahead and jump back). Not for a delay of
 * LIVE_DELAY or less (rcssmonitor's Interpolate::waitingLive()).
 * @param delay the frames behind the newest
 */
export function waitingLive(frameCount: number, delay: number): boolean {
  return delay > LIVE_DELAY && frameCount <= delay;
}

/**
 * Live, the time to draw (in frames, with the fraction) by when the newest
 * frame came: `delay` frames before the newest, going on by the simulation
 * steps since it came (up to `delay`: when the next frame is late, or the
 * frames stop, on up to the newest). With fewer frames, from the first;
 * the delayed live view (a `delay` over LIVE_DELAY) waits on the first
 * until more frames than `delay` have come (waitingLive()).
 * @param sinceNewest the simulation steps since the newest frame came
 * @param delay the frames behind the newest: LIVE_DELAY, or Live Delay's
 */
export function liveTime(frameCount: number, sinceNewest: number, delay = LIVE_DELAY): number {
  if (frameCount <= 0 || waitingLive(frameCount, delay)) {
    return 0;
  }
  const latest = frameCount - 1;
  const from = frameCount > delay ? latest - delay : 0;
  const on = Number.isNaN(sinceNewest) ? 0 : Math.max(0, Math.min(delay, sinceNewest));
  return Math.min(latest, from + on);
}

/**
 * The frame the 2D view shows live: not delayed (0), the newest; delayed,
 * the frame of the 3D view's time, liveTime() with the delay (never less
 * than LIVE_DELAY), the first while waiting. So the 2D and the 3D views
 * show the same frame, within its fraction.
 * @param delay the frames of Live Delay (0: off)
 * @param sinceNewest the simulation steps since the newest frame came
 */
export function liveIndex(frameCount: number, delay: number, sinceNewest: number): number {
  if (delay <= 0) {
    return Math.max(0, frameCount - 1);
  }
  return Math.floor(liveTime(frameCount, sinceNewest, Math.max(LIVE_DELAY, delay)));
}
