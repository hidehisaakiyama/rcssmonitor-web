// The frames per second of the 3D view, and the GPU's time of a frame, for
// the setting fps_3d (rcssmonitor src/view3d/fps_meter.cpp), written by the
// HUD at the bottom right.
//
// The frames are counted over the last WINDOW seconds. The 3D view draws
// only while something moves (ui/field-view.ts), and at most at the
// screen's rate: so the rate alone tells neither how much room there is nor
// anything while still. The GPU's time of a frame (render3d/gpu-timer.ts, a
// few frames late, where the browser gives it) tells the room; the rate is
// "-" while the view is still (fewer than two frames in the window).

export class FpsMeter {
  /** The frames are counted over this many seconds. */
  static readonly WINDOW = 1;

  /** The times of the frames in the window (s). */
  private frames: number[] = [];
  private gpuMs = -1;

  /** A frame was drawn at `now` (s, of a steady clock). */
  frame(now: number): void {
    this.frames.push(now);
    const first = this.frames.findIndex((t) => t >= now - FpsMeter.WINDOW);
    if (first > 0) {
      this.frames.splice(0, first);
    }
  }

  /** The GPU's times of `count` frames came, `total` ms in all. */
  gpu(total: number, count: number): void {
    if (count > 0) {
      this.gpuMs = total / count;
    }
  }

  /** The frames per second at `now` (s); negative while still: fewer than two frames in the window. */
  fps(now: number): number {
    const inWindow = this.frames.filter((t) => t >= now - FpsMeter.WINDOW);
    const n = inWindow.length;
    if (n < 2) {
      return -1;
    }
    const span = (inWindow[n - 1] ?? 0) - (inWindow[0] ?? 0);
    return span > 0 ? (n - 1) / span : -1;
  }

  /** The GPU's time of a frame (ms), of the last times that came; negative before any. */
  get gpuTime(): number {
    return this.gpuMs;
  }

  /**
   * "60 fps · GPU 5.6 ms"; "- fps · GPU 5.6 ms" while still (also when told
   * so: the last frame before the view stops drawing, which stays on the
   * screen); without the GPU's time before any came.
   */
  text(now: number, still = false): string {
    const f = still ? -1 : this.fps(now);
    const rate = f < 0 ? '- fps' : `${Math.round(f)} fps`;
    return this.gpuMs >= 0 ? `${rate} · GPU ${this.gpuMs.toFixed(1)} ms` : rate;
  }

  /** Starts again. */
  clear(): void {
    this.frames = [];
    this.gpuMs = -1;
  }
}
