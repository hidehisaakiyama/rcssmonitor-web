import { describe, expect, it } from 'vitest';
import { FpsMeter } from '../../src/view/hud/fps-meter';
import { GpuTimer, type TimerGl } from '../../src/view/render3d/gpu-timer';

describe('the frames per second', () => {
  it('count the frames of the last second', () => {
    const m = new FpsMeter();
    // 60 frames a second for 2 s.
    for (let i = 0; i <= 120; ++i) {
      m.frame(i / 60);
    }
    expect(m.fps(2)).toBeCloseTo(60);
    expect(m.text(2)).toBe('60 fps');
    // 30 a second since.
    for (let i = 1; i <= 30; ++i) {
      m.frame(2 + i / 30);
    }
    expect(m.fps(3)).toBeCloseTo(30);
    expect(m.text(3)).toBe('30 fps');
  });

  it('are "-" while still: fewer than two frames in the window, or told so', () => {
    const m = new FpsMeter();
    expect(m.fps(0)).toBeLessThan(0);
    expect(m.text(0)).toBe('- fps');
    m.frame(1);
    expect(m.text(1)).toBe('- fps');
    m.frame(1.5);
    expect(m.text(1.5)).toBe('2 fps');
    // The last frame before the view stops drawing.
    expect(m.text(1.5, true)).toBe('- fps');
    // A second later, both out of the window.
    expect(m.text(3)).toBe('- fps');
    // Two frames at once: no time between them.
    m.frame(5);
    m.frame(5);
    expect(m.fps(5)).toBeLessThan(0);
  });

  it("write the GPU's time of a frame once it came, and start again when cleared", () => {
    const m = new FpsMeter();
    m.frame(0);
    m.frame(0.5);
    m.gpu(0, 0); // none came
    expect(m.gpuTime).toBeLessThan(0);
    m.gpu(11.2, 2);
    expect(m.gpuTime).toBeCloseTo(5.6);
    expect(m.text(0.5)).toBe('2 fps · GPU 5.6 ms');
    expect(m.text(0.5, true)).toBe('- fps · GPU 5.6 ms');
    m.clear();
    expect(m.text(0.5)).toBe('- fps');
  });
});

/** A WebGL 2 stand-in: queries whose results come when `done()` is called. */
function fakeGl(extension = true) {
  const TIME_ELAPSED_EXT = 0x88bf;
  const GPU_DISJOINT_EXT = 0x8fbb;
  const queries = new Map<WebGLQuery, { ns: number; done: boolean }>();
  const state = { active: null as WebGLQuery | null, disjoint: false, nextNs: 0, deleted: 0 };
  const gl = {
    QUERY_RESULT: 0x8866,
    QUERY_RESULT_AVAILABLE: 0x8867,
    getExtension: (name: string) =>
      extension && name === 'EXT_disjoint_timer_query_webgl2'
        ? { TIME_ELAPSED_EXT, GPU_DISJOINT_EXT }
        : null,
    createQuery: () => {
      const q = {} as WebGLQuery;
      queries.set(q, { ns: 0, done: false });
      return q;
    },
    deleteQuery: (q: WebGLQuery | null) => {
      if (q && queries.delete(q)) {
        ++state.deleted;
      }
    },
    beginQuery: (target: number, q: WebGLQuery) => {
      expect(target).toBe(TIME_ELAPSED_EXT);
      expect(state.active).toBeNull();
      state.active = q;
      queries.set(q, { ns: state.nextNs, done: false });
    },
    endQuery: (target: number) => {
      expect(target).toBe(TIME_ELAPSED_EXT);
      expect(state.active).not.toBeNull();
      state.active = null;
    },
    getQueryParameter: (q: WebGLQuery, pname: number) => {
      const s = queries.get(q);
      return pname === gl.QUERY_RESULT_AVAILABLE ? (s?.done ?? false) : (s?.ns ?? 0);
    },
    getParameter: (pname: number) => (pname === GPU_DISJOINT_EXT ? state.disjoint : null),
  };
  /** The GPU finished the queries asked so far. */
  const done = () => {
    for (const s of queries.values()) {
      s.done = true;
    }
  };
  return { gl: gl as unknown as TimerGl, state, done, queries };
}

describe("the GPU's time of a frame", () => {
  it('needs the timer extension', () => {
    expect(GpuTimer.create(fakeGl(false).gl)).toBeNull();
    // WebGL 1 has no queries.
    expect(GpuTimer.create({} as WebGLRenderingContext)).toBeNull();
    expect(GpuTimer.create(fakeGl().gl)).not.toBeNull();
  });

  it('is read frames later, when the GPU is done, without waiting for it', () => {
    const { gl, state, done } = fakeGl();
    const timer = GpuTimer.create(gl);
    if (!timer) {
      throw new Error('no timer');
    }
    const frame = (ms: number) => {
      state.nextNs = ms * 1e6;
      timer.begin();
      timer.end();
    };
    frame(4);
    frame(6);
    // Not done yet: nothing.
    frame(5);
    expect(timer.take()).toEqual({ total: 0, count: 0 });
    done();
    frame(8); // reads the three done
    expect(timer.take()).toEqual({ total: 15, count: 3 });
    expect(timer.take()).toEqual({ total: 0, count: 0 });
  });

  it('skips a frame while the GPU is a ring behind, and drops the times of a disjoint', () => {
    const { gl, state, done } = fakeGl();
    const timer = GpuTimer.create(gl);
    if (!timer) {
      throw new Error('no timer');
    }
    for (let i = 0; i < GpuTimer.RING; ++i) {
      timer.begin();
      timer.end();
    }
    // All the queries pending: this frame is not timed.
    timer.begin();
    expect(state.active).toBeNull();
    timer.end();
    done();
    state.disjoint = true;
    timer.begin();
    expect(timer.take()).toEqual({ total: 0, count: 0 });
    expect(state.active).not.toBeNull(); // the ring is free again
    timer.end();
    timer.dispose();
    expect(state.deleted).toBe(GpuTimer.RING);
  });
});
