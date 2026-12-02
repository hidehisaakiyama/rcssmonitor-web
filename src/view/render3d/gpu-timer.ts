// How long the GPU takes to draw a frame of the 3D view, for the setting
// fps_3d (rcssmonitor src/view3d/gl/gpu_timer.cpp), by WebGL 2's timer
// queries (EXT_disjoint_timer_query_webgl2): begin() and end() around the
// drawing ask the GPU to note the time it spends between them. The GPU draws
// after the script has asked, and WebGL gives a query's result only after
// the script has returned to the browser, so the times are read a few
// frames later (a ring of queries), without waiting for the GPU.
//
// Browsers may withhold the extension (Firefox has it only behind a
// preference): then there is no timer, and the HUD writes the rate alone.

/** The parts of WebGL 2 that the timer uses (a fake one in the unit tests). */
export type TimerGl = Pick<
  WebGL2RenderingContext,
  | 'getExtension'
  | 'createQuery'
  | 'deleteQuery'
  | 'beginQuery'
  | 'endQuery'
  | 'getQueryParameter'
  | 'getParameter'
  | 'QUERY_RESULT'
  | 'QUERY_RESULT_AVAILABLE'
>;

/** EXT_disjoint_timer_query_webgl2 (not in TypeScript's DOM types). */
interface TimerQueryExt {
  readonly TIME_ELAPSED_EXT: number;
  readonly GPU_DISJOINT_EXT: number;
}

export class GpuTimer {
  /** Frames a query has to be done before it is used again. */
  static readonly RING = 4;

  private readonly queries: (WebGLQuery | null)[] = [];
  /** Asked, not read yet. */
  private readonly pending: boolean[] = [];
  /** The query of the next frame. */
  private next = 0;
  /** Between begin() and end(). */
  private running = false;
  /** Read, not taken yet: ms, and how many frames. */
  private total = 0;
  private count = 0;

  private constructor(
    private readonly gl: TimerGl,
    private readonly ext: TimerQueryExt,
  ) {
    for (let i = 0; i < GpuTimer.RING; ++i) {
      this.queries.push(gl.createQuery());
      this.pending.push(false);
    }
  }

  /** A timer for a context, or null: not WebGL 2, or the browser does not give the extension. */
  static create(gl: WebGLRenderingContext | WebGL2RenderingContext | TimerGl): GpuTimer | null {
    if (!('createQuery' in gl)) {
      return null;
    }
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerQueryExt | null;
    return ext ? new GpuTimer(gl, ext) : null;
  }

  /** Starts timing a frame's drawing, after reading the queries the GPU is done with. */
  begin(): void {
    if (this.running) {
      return;
    }
    const gl = this.gl;
    // A disjoint operation (e.g. the GPU's clock changed) spoils the results pending.
    const disjoint = Boolean(gl.getParameter(this.ext.GPU_DISJOINT_EXT));
    this.queries.forEach((q, i) => {
      if (!this.pending[i] || !q || !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
        return;
      }
      this.pending[i] = false;
      if (!disjoint) {
        this.total += Number(gl.getQueryParameter(q, gl.QUERY_RESULT)) / 1e6; // ns to ms
        ++this.count;
      }
    });
    const q = this.queries[this.next];
    // A query still pending (the GPU far behind): this frame is not timed.
    if (!q || this.pending[this.next]) {
      return;
    }
    gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.running = true;
  }

  /** Stops timing it. */
  end(): void {
    if (!this.running) {
      return;
    }
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.pending[this.next] = true;
    this.next = (this.next + 1) % GpuTimer.RING;
    this.running = false;
  }

  /** The times read since the last call: their sum (ms) and how many. */
  take(): { total: number; count: number } {
    const t = { total: this.total, count: this.count };
    this.total = 0;
    this.count = 0;
    return t;
  }

  dispose(): void {
    if (this.running) {
      this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
      this.running = false;
    }
    for (const q of this.queries) {
      this.gl.deleteQuery(q);
    }
    this.queries.length = 0;
  }
}
