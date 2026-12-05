import { expect, test, type Page } from '@playwright/test';
import { Side } from '../../src/core/constants';
import type { Vec2 } from '../../src/core/geometry';
import { dispFoul } from '../../src/io/live/commands';
import { CAMERA_FOV } from '../../src/view/render3d/cameras';
import { fitCameraPosition } from '../../src/view/render3d/scene-math';
import type { FieldTarget } from '../../src/ui/field-view';
import type { ViewState } from '../../src/view/view-state';
import { ReplayServer } from '../../tools/replay-server/replay-server';
import { fixture, loadLog, openApp, requireBuild } from './helpers';

// Phase 6: the 3D view. Headless browsers draw WebGL in software, so these
// tests check the state of the scene, not its pixels.
requireBuild();

interface Renderer {
  kind: '2d' | '3d';
  canvas: HTMLCanvasElement;
  inspect?(): {
    ball: { visible: boolean; x: number; y: number; z: number };
    shadow: { visible: boolean; x: number; y: number; z: number };
    players: number;
    numbers: number;
    fadingNumbers: number;
    facings: number;
    unknownTeams: number;
    rings: number;
    cards: number;
    viewAreas: number;
    camera: {
      mode: string;
      position: { x: number; y: number; z: number };
      target: { x: number; y: number; z: number };
      fov: number;
      zoom: number;
      top: { x: number; z: number; halfHeight: number };
    };
    stadium: {
      sides: { color: string; name: string; logo: boolean }[];
      boards: boolean;
      banners: boolean;
      nets: string[];
    };
    overlays: {
      bodyLines: number;
      neckLines: number;
      focusPoints: number;
      focusNoiseLines: number;
      focusSpots: number;
      catchAreas: number;
      tackleAreas: number;
      kickAccelAreas: number;
      pointtos: number;
      offsideLines: number;
      ballPath: number;
      focusEye: { x: number; y: number; z: number } | null;
      labels: string[];
    };
    labels: string[];
    numberPositions: ({ x: number; y: number; z: number } | null)[];
    numberHeight: number;
    largestNumber: number;
    shadows: {
      mode: string;
      cast: boolean;
      mapSize: number;
      blobs: number;
      firstBlob: { x: number; z: number; length: number; width: number } | null;
    };
    scenery: { grass: string; sky: boolean; stands: boolean; ballPattern: boolean };
    stands: number[];
    ballTurn: number[];
    ballRing: { visible: boolean; radius: number; width: number };
    ballTrail: number;
    ballTrailTop: number;
    ballFlight: { on: boolean; active: boolean; lofted: number; grounded: number };
    shadowOpacity: number;
    cylinders: number;
    figures: {
      model: string;
      ready: boolean;
      drawn: number;
      kicks: number;
      tackles: number;
      catches: number;
      fouled: number;
      knees: ({ x: number; y: number; z: number } | null)[];
      heads: (number[] | null)[];
      bodies: ({ body: number; hair: number } | null)[];
    } | null;
    staminaBars: {
      side: number;
      unum: number;
      stamina: number | null;
      capacity: number | null;
      at: { x: number; y: number; z: number };
    }[];
    rendering: {
      antialias: boolean;
      contextAntialias: boolean;
      renderers: number;
      gpuTimer: boolean;
    };
    frameIndex: number;
    drawCalls: number;
  };
  fieldToScreen?(x: number, y: number): { x: number; y: number } | null;
  guide?(): { x: number; y: number; direction: number; fov: number } | null;
  labels?(): { x: number; y: number; text: string; color: string }[];
}

interface Hook {
  view: ViewState;
  field: {
    renderer: Renderer;
    frameIndex: number;
    hud: {
      guides: {
        compass: { left: number; right: number; ball: number | null } | null;
        minimap: { x: number; y: number; width: number; height: number } | null;
      };
      fps: { text: string; box: { x: number; y: number; width: number; height: number } } | null;
    };
  };
  playback: { index: number };
  renderNow(): void;
  showFrame(index: number): void;
}

const hook = <T>(page: Page, f: (h: Hook) => T) =>
  page.evaluate(`(${f.toString()})(window.rcssmonitorWeb)`) as Promise<T>;

const kind = (page: Page) => hook(page, (h) => h.field.renderer.kind);
const scene = (page: Page) => hook(page, (h) => h.field.renderer.inspect?.());

/** The app's message when the 3D view cannot open (app.ts set3d). */
const NOT_AVAILABLE = 'The 3D view is not available';

/**
 * Waits until the 3D view has drawn. If it does not open, the error says
 * why, as the app tells on the status bar (e.g. no WebGL).
 *
 * Headless Firefox on the CI's software rendering now and then fails to
 * create a WebGL context, and the app stays 2D. Only then, it tries once
 * more with the 3D button (noted in the report); a second failure fails.
 *
 * Opening may take more than the 5 s of expect.poll on the CI, where each
 * browser's tests run 2 at once in software (2 workers, fullyParallel;
 * docs/plan/2026-12-04-00_ci-speedup.md D3).
 */
async function wait3d(page: Page): Promise<void> {
  const status = page.locator('#status-message');
  const timeout = 15_000;
  const open = async (): Promise<string | null> => {
    try {
      await expect
        .poll(
          async () =>
            (await kind(page)) === '3d' || (await status.textContent())?.includes(NOT_AVAILABLE),
          { timeout },
        )
        .toBe(true);
    } catch {
      return (await status.textContent()) ?? '(no message)';
    }
    return (await kind(page)) === '3d' ? null : ((await status.textContent()) ?? '');
  };
  let failed = await open();
  if (failed?.includes('Error creating WebGL context')) {
    test.info().annotations.push({ type: 'warning', description: `3D view, first try: ${failed}` });
    await page.locator('#view-3d-button').click();
    failed = await open();
  }
  if (failed !== null) {
    throw new Error(`the 3D view did not open: ${failed}`);
  }
  await expect
    .poll(async () => (await scene(page))?.drawCalls ?? 0, { timeout })
    .toBeGreaterThan(0);
}

/** A JSON log with the ball 3 m up in frame 1 and on the ground in frame 2. */
const FLYING_BALL = [
  '[',
  '{"show":{"time":1,"ball":{"x":10,"y":-5,"vx":0.5,"vy":0,"z":3,"vz":0.2},"players":[]}},',
  '{"show":{"time":2,"ball":{"x":10.5,"y":-5,"vx":0.5,"vy":0},"players":[]}}',
  ']',
  '',
].join('\n');

/**
 * A JSON log for the player camera's sight: the left 1 at the center looks
 * along +x, 90 degrees wide; the others are near, far, in and out of view.
 */
const SIGHT_PLAYERS: [string, number, number, number][] = [
  ['l', 1, 0, 0], // the one who sees
  ['l', 2, 10, 0], // in view, near: everything
  ['l', 3, 30, 5], // in view, 30 m: the number half known
  ['r', 1, 45, 0], // in view, 45 m: no number, no directions
  ['r', 2, -2, 0], // behind, 2 m: felt
  ['r', 3, -10, 0], // behind, 10 m: not seen
  ['r', 4, 5, 20], // aside: not seen
];
const SIGHT = [
  '[',
  [1, 2]
    .map((time) =>
      JSON.stringify({
        show: {
          time,
          ball: { x: -1, y: 1, vx: 0, vy: 0 }, // behind, near: felt
          players: SIGHT_PLAYERS.map(([side, unum, x, y]) => ({
            side,
            unum,
            type: 0,
            state: 1,
            x,
            y,
            body: 0,
            neck: 0,
            vw: 90,
            stamina: 8000,
            effort: 1,
            recovery: 1,
          })),
        },
      }),
    )
    .join(',\n'), // one record a line, as the server writes
  ']',
  '',
].join('\n');

test('layers the ground by the drawing order, not by depth', async ({ page }) => {
  // Layered by depth, 2 cm apart, the plain green beyond the field came
  // through it on a GPU with less depth precision (an integrated Radeon on
  // Windows). The sky, the green beyond and the field are drawn first, in
  // this order, without writing depth; everything else comes after them.
  await openApp(page, '?view_3d=on&sky_3d=on');
  await loadLog(page, 'json-sample.rcg.gz');
  await wait3d(page);
  const meshes = await hook(page, (h) => {
    type Obj = {
      isMesh?: boolean;
      renderOrder: number;
      material: { depthWrite: boolean; map?: unknown };
      geometry: { parameters?: { width?: number } };
    };
    const r = h.field.renderer as unknown as {
      scene: { traverse(f: (o: Obj) => void): void };
      fieldTexture: unknown;
      sky: { mesh: unknown };
    };
    const out: { role: string; order: number; depthWrite: boolean }[] = [];
    r.scene.traverse((o) => {
      if (!o.isMesh) {
        return;
      }
      const role =
        o === r.sky.mesh
          ? 'sky'
          : o.material.map === r.fieldTexture
            ? 'field'
            : (o.geometry.parameters?.width ?? 0) > 1000
              ? 'beyond'
              : 'other';
      out.push({ role, order: o.renderOrder, depthWrite: o.material.depthWrite });
    });
    return out;
  });
  const ground = (role: string) => meshes.filter((m) => m.role === role);
  expect(ground('sky')).toEqual([{ role: 'sky', order: -3, depthWrite: false }]);
  expect(ground('beyond')).toEqual([{ role: 'beyond', order: -2, depthWrite: false }]);
  expect(ground('field')).toEqual([{ role: 'field', order: -1, depthWrite: false }]);
  const others = ground('other');
  expect(others.length).toBeGreaterThan(10);
  expect(Math.min(...others.map((m) => m.order))).toBeGreaterThanOrEqual(0);
});

test('switches between 2D and 3D, keeping the frame and the selection', async ({ page }) => {
  await openApp(page);
  await loadLog(page, 'json-sample.rcg.gz');
  await hook(page, (h) => {
    h.view.selectPlayer(5);
  });
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowLeft');

  await page.keyboard.press('d');
  await wait3d(page);
  await expect(page.locator('#view-3d-button')).toHaveAttribute('aria-pressed', 'true');
  const s = await scene(page);
  expect(s?.players).toBe(22);
  expect(s?.ball.visible).toBe(true);
  // A WebGL canvas took the 2D canvas' place, under the HUD.
  expect(
    await hook(page, (h) => {
      const c = h.field.renderer.canvas;
      return [c.getContext('webgl2') !== null, c.nextElementSibling?.className];
    }),
  ).toEqual([true, 'hud-layer']);
  await expect(page.locator('#frame-label')).toHaveText('5999 (266 / 267)');

  await page.locator('#menu-view').click();
  await expect(page.locator('#view-3d')).toHaveAttribute('aria-checked', 'true');
  await page.locator('#view-3d').click();
  await expect.poll(() => kind(page)).toBe('2d');
  await expect(page.locator('#view-3d-button')).toHaveAttribute('aria-pressed', 'false');
  expect(await hook(page, (h) => [h.playback.index, h.view.selected])).toEqual([
    265,
    { side: 1, unum: 5 },
  ]);

  // The choice is kept.
  await page.locator('#view-3d-button').click();
  await wait3d(page);
  await page.reload();
  await wait3d(page);
});

test('draws the ball at its height, with its shadow on the ground', async ({ page }) => {
  await openApp(page);
  await page.keyboard.press('d');
  await wait3d(page);
  await page.setInputFiles('#rcg-file', {
    name: 'flying.rcg',
    mimeType: 'application/json',
    buffer: Buffer.from(FLYING_BALL),
  });
  await expect(page.locator('#load-result')).toContainText('2 frames');
  // 3 m + the real radius (ball_size_3d is 0 by default: the server's 0.085 m).
  await expect.poll(async () => (await scene(page))?.ball.y).toBeCloseTo(3.085);
  let s = await scene(page);
  expect([s?.ball.x, s?.ball.z]).toEqual([10, -5]); // field (x, y) is world (X, Z)
  expect(s?.shadow).toEqual({ visible: true, x: 10, y: 0.03, z: -5 });

  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await scene(page))?.ball.y).toBeCloseTo(0.085);
  s = await scene(page);
  expect(s?.shadow.x).toBe(10.5);

  // The 2D view's Ball Size is its own; the 3D one is in the Players & Ball tab.
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-canvas').click();
  await expect(page.locator('label[for="config-ball-size"]')).toHaveAttribute(
    'title',
    /The 3D view has its own/,
  );
  await page.locator('#config-ball-size').fill('1');
  await page.locator('#config-ball-size').press('Enter');
  await expect.poll(() => hook(page, (h) => h.view.options.ballSize)).toBe(1);
  expect((await scene(page))?.ball.y).toBeCloseTo(0.085);
  await page.locator('#config-tab-players-ball').click();
  const size = page.locator('#config-ball-size-3d');
  await expect(size).toHaveValue('0');
  await expect(page.locator('label[for="config-ball-size-3d"]')).toHaveAttribute(
    'title',
    /the real size.*Range: 0–1 m/,
  );
  await size.fill('0.5');
  await size.press('Enter');
  await expect.poll(async () => (await scene(page))?.ball.y).toBeCloseTo(0.5);
  // Below 0.01, the real size again.
  await size.fill('0.005');
  await size.press('Enter');
  await expect.poll(async () => (await scene(page))?.ball.y).toBeCloseTo(0.085);
  await size.fill('0.5');
  await size.press('Enter');
  await page.locator('#config-players-ball-default').click();
  await expect(size).toHaveValue('0');
  await expect.poll(async () => (await scene(page))?.ball.y).toBeCloseTo(0.085);
});

test('keeps the referee menu and the mouse position in 3D', async ({ page }) => {
  await openApp(page);
  await loadLog(page, 'json-sample.rcg.gz');
  await page.keyboard.press('d');
  await wait3d(page);
  const box = await page.locator('.field-view').boundingBox();
  if (!box) {
    throw new Error('no field view');
  }
  // The center of the canvas looks at the center of the field.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('#mouse-pos')).toHaveText(/^\(-?0\.\d\d, -?0\.\d\d\)$/);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
  await expect(page.locator('#context-menu')).toBeVisible();
  await page.keyboard.press('Escape');

  // The wheel steps the frames, as in 2D (a step every 50 pixels), and
  // leaves the camera as it is (W14).
  await page.mouse.wheel(0, 300);
  await expect(page.locator('#frame-label')).toHaveText('7 (7 / 267)');
  expect((await scene(page))?.camera.mode).toBe('broadcast');
});

test('zooms the cameras with Z and X, back with another camera; the middle button too', async ({
  page,
}) => {
  await openApp(page, '?view_3d=on&camera_3d=broadcast');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  const camera = async () => (await scene(page))?.camera;
  const away = async () => {
    const c = await camera();
    return c
      ? Math.hypot(c.position.x - c.target.x, c.position.y - c.target.y, c.position.z - c.target.z)
      : 0;
  };
  await cameraStill(page);
  const start = await away();
  // Z: the broadcast camera 1 / 1.5 as far, still after the ball.
  await page.keyboard.press('z');
  await expect.poll(async () => (await camera())?.zoom).toBeCloseTo(1 / 1.5, 9);
  await cameraStill(page);
  expect(await away()).toBeCloseTo(start / 1.5, 2);
  expect((await camera())?.mode).toBe('broadcast');
  // X and Ctrl+Z: farther.
  await page.keyboard.press('x');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await camera())?.zoom).toBeCloseTo(1.5, 9);
  // Another camera: its own distance again. The top one: half as high around the ball.
  await page.locator('#camera-select').selectOption('top');
  await expect.poll(async () => (await camera())?.zoom).toBe(1);
  const whole = (await camera())?.top.halfHeight ?? 0;
  await page.keyboard.press('z');
  await page.keyboard.press('z');
  await expect.poll(async () => (await camera())?.top.halfHeight).toBeCloseTo(whole / 2.25, 3);
  const ball = (await scene(page))?.ball;
  const top = (await camera())?.top;
  expect(top?.x).toBeCloseTo(ball?.x ?? NaN, 3);
  expect(top?.z).toBeCloseTo(ball?.z ?? NaN, 3);
  // The free camera, toward what it looks at.
  await page.locator('#camera-select').selectOption('free');
  const before = await away();
  await page.keyboard.press('z');
  await expect.poll(away).toBeCloseTo(before / 1.5, 2);
  // In 2D, Z zooms the field as before. Opened in 3D, the 2D view fits the
  // field to the canvas when it first draws: drawn now, before the scale is read.
  await page.keyboard.press('d');
  await expect.poll(() => kind(page)).toBe('2d');
  const scale = await hook(page, (h) => {
    h.renderNow();
    return h.view.fieldScale;
  });
  expect(scale).toBeGreaterThan(1);
  await page.keyboard.press('z');
  expect(await hook(page, (h) => h.view.fieldScale)).toBeCloseTo(scale * 1.5, 9);

  // The middle button's drag still zooms, and makes the camera free (U29).
  await page.keyboard.press('d');
  await wait3d(page);
  await page.locator('#camera-select').selectOption('broadcast');
  await cameraStill(page);
  const box = await page.locator('.field-view').boundingBox();
  if (!box) {
    throw new Error('no field view');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const far = await away();
  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(x, y - 100, { steps: 5 });
  await page.mouse.up({ button: 'middle' });
  await expect.poll(async () => (await camera())?.mode).toBe('free');
  expect(await away()).toBeLessThan(far);
});

test('interpolates between two frames', async ({ page }) => {
  await openApp(page);
  await page.keyboard.press('d');
  await wait3d(page);
  await page.setInputFiles('#rcg-file', {
    name: 'flying.rcg',
    mimeType: 'application/json',
    buffer: Buffer.from(FLYING_BALL),
  });
  await expect(page.locator('#load-result')).toContainText('2 frames');
  // Halfway from frame 1 (x 10, 3 m up) to frame 2 (x 10.5, on the ground).
  await hook(page, (h) => {
    const field = h.field as unknown as {
      position: () => { index: number; alpha: number };
      renderNow(): void;
    };
    field.position = () => ({ index: 0, alpha: 0.5 });
    field.renderNow();
  });
  const s = await scene(page);
  expect(s?.ball.x).toBeCloseTo(10.25);
  expect(s?.ball.y).toBeCloseTo(1.5 + 0.085);
});

test('switches the cameras', async ({ page }) => {
  await openApp(page);
  await loadLog(page, 'json-sample.rcg.gz');
  await page.keyboard.press('d');
  await wait3d(page);
  const camera = async () => (await scene(page))?.camera;
  await expect.poll(async () => (await camera())?.mode).toBe('broadcast');
  await expect(page.locator('#camera-select')).toHaveValue('broadcast');

  await page.locator('#menu-view').click();
  await page.locator('#view-camera').hover();
  await page.locator('#view-camera-top').click();
  await expect.poll(async () => (await camera())?.mode).toBe('top');
  // The whole pitch is in view from above.
  const corners = await hook(page, (h) =>
    [-52.5, 52.5].flatMap((x) => [-34, 34].map((y) => h.field.renderer.fieldToScreen?.(x, y))),
  );
  const box = await page.locator('.field-view').boundingBox();
  for (const c of corners) {
    expect(c?.x).toBeGreaterThan(0);
    expect(c?.x).toBeLessThan(box?.width ?? 0);
    expect(c?.y).toBeGreaterThan(0);
    expect(c?.y).toBeLessThan(box?.height ?? 0);
  }

  await page.keyboard.press('e'); // next: behind the left goal
  await expect(page.locator('#camera-select')).toHaveValue('goal-left');

  // The player camera: a hint without a selected player, then over its
  // shoulder (by default): 6 m behind it, 3 m high.
  await page.locator('#camera-select').selectOption('player');
  await expect(page.locator('#status-message')).toContainText('Select a player');
  await page.keyboard.press('5');
  const at = await hook(page, (h) => {
    const p = (
      h.field as unknown as {
        gameStore: { frame(i: number): { players: { x: number; y: number }[] } };
      }
    ).gameStore.frame(h.field.frameIndex).players[4];
    return { x: p?.x, y: p?.y };
  });
  await expect
    .poll(async () => {
      const c = (await camera())?.position;
      const behind = c && Math.hypot(c.x - (at.x ?? 0), c.z - (at.y ?? 0));
      return c && { y: c.y, behind: Math.round((behind ?? 0) * 1000) / 1000 };
    })
    .toEqual({ y: 3, behind: 6 });

  // Dragging the broadcast camera makes it free.
  await page.locator('#camera-select').selectOption('broadcast');
  const fb = await page.locator('.field-view').boundingBox();
  if (!fb) {
    throw new Error('no field view');
  }
  await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2);
  await page.mouse.down();
  await page.mouse.move(fb.x + fb.width / 2 + 80, fb.y + fb.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('#camera-select')).toHaveValue('free');
  // The choice is kept.
  await page.reload();
  await wait3d(page);
  await expect(page.locator('#camera-select')).toHaveValue('free');
});

test('shows a live game two cycles behind, to move smoothly', async ({ page }) => {
  // Two cycles, as rcssmonitor 20: the figures' actions start up to a cycle
  // before the frame before their bit's (docs/plan/2026-12-05-00_figure-motion.md D5).
  // A frame every 100 ms, the server's step: the clock goes on a cycle in a
  // step, so with slower frames (200 ms, once) it caught up with the newest
  // and waited there, two cycles behind only just after connecting
  // (https://github.com/hidehisaakiyama/rcssmonitor-web/issues/62).
  const server = await ReplayServer.fromFile(fixture('json-sample.rcg.gz'), {
    host: '127.0.0.1',
    interval: 100,
  });
  try {
    const port = await server.listen();
    await openApp(page, `?connect=1&host=127.0.0.1&port=${port}&ball_flight_3d=on`);
    await expect(page.locator('#connection-status')).toContainText('Connected');
    await page.keyboard.press('d');
    await wait3d(page);
    // The frame drawn two cycles behind the newest (three before it), but
    // for a moment before a frame comes, or when frames come late and the
    // clock goes nearer to the newest: counted at 50 frames drawn, in the
    // page, from a second on (just after connecting, the clock catches up).
    // Two or more behind at more than 30% of them: 83-88% here, 56% on a
    // busy CI; one cycle behind, none. How far behind each frame drawn was,
    // to tell if it fails.
    const behind = await hook(
      page,
      (h) =>
        new Promise<{ draws: number; behind: Record<number, number> }>((resolve) => {
          const from = performance.now() + 1000;
          const until = from + 10_000;
          const out = { draws: 0, behind: {} as Record<number, number> };
          const look = () => {
            const drawn = h.field.renderer.inspect?.()?.frameIndex ?? -1;
            const count = (h.playback as unknown as { frameCount: number }).frameCount;
            if (count >= 4 && performance.now() >= from) {
              const by = count - 1 - drawn;
              out.behind[by] = (out.behind[by] ?? 0) + 1;
              ++out.draws;
            }
            if (out.draws >= 50 || performance.now() > until) {
              resolve(out);
            } else {
              requestAnimationFrame(look);
            }
          };
          requestAnimationFrame(look);
        }),
    );
    expect(behind.draws, JSON.stringify(behind)).toBeGreaterThanOrEqual(10);
    const twoOrMore = Object.entries(behind.behind)
      .filter(([by]) => Number(by) >= 2)
      .reduce((sum, [, n]) => sum + n, 0);
    expect(twoOrMore, JSON.stringify(behind)).toBeGreaterThan(0.3 * behind.draws);
    // The ball does not fly in a live game as it comes, the next touches not
    // known yet (docs/plan/2026-12-03-01_ball-flight-live-delay.md 4.1, S14).
    expect((await scene(page))?.ballFlight).toMatchObject({ on: true, active: false });
    // The time drawn goes on by a clock (docs/plan/2026-12-02-00_desktop-port.md
    // §F): never back, between two frames before the newest and the newest
    // (three before, just after a frame came).
    const times = await page.evaluate(
      () =>
        new Promise<number[][]>((resolve) => {
          const app = (
            window.rcssmonitorWeb as {
              app: { liveClock: { time: number }; playback: { frameCount: number } };
            }
          ).app;
          const out: number[][] = [];
          const frame = () => {
            out.push([app.liveClock.time, app.playback.frameCount]);
            if (out.length < 30) {
              requestAnimationFrame(frame);
            } else {
              resolve(out);
            }
          };
          requestAnimationFrame(frame);
        }),
    );
    times.forEach(([time = NaN, count = NaN], i) => {
      expect(time).toBeGreaterThanOrEqual(times[i - 1]?.[0] ?? 0);
      expect(time).toBeGreaterThanOrEqual(count - 4);
      expect(time).toBeLessThanOrEqual(count - 1);
    });
  } finally {
    await server.close();
  }
});

test('shows a delayed live game in 3D the seconds behind, with the 2D view', async ({ page }) => {
  // docs/plan/2026-12-03-01_ball-flight-live-delay.md 4.2, S8, S9: the
  // clock's target the delay behind the newest frame. 1 s: 10 frames, a
  // frame every 100 ms (the server's step).
  const server = await ReplayServer.fromFile(fixture('json-sample.rcg.gz'), {
    host: '127.0.0.1',
    interval: 100,
    loop: true,
  });
  try {
    const port = await server.listen();
    // The 3D view opens first, then connects: the frames come only after it
    // is open, however long it takes on a busy machine.
    await openApp(page, `?host=127.0.0.1&port=${port}&live_delay=1&view_3d=on`);
    await wait3d(page);
    type Live = { index: number; count: number; drawn: number; time: number };
    // Read at a screen frame, after the app has drawn it: the frames counted
    // are those the drawing saw (none come in between), however long the
    // screen takes to the next.
    const live = () =>
      page.evaluate(
        () =>
          new Promise<Live>((resolve) => {
            requestAnimationFrame(() => {
              const hook = window.rcssmonitorWeb as {
                app: { liveClock: { time: number } };
                playback: { index: number; frameCount: number };
                field: { renderer: { inspect?(): { frameIndex: number } | null } };
              };
              resolve({
                index: hook.playback.index,
                count: hook.playback.frameCount,
                drawn: hook.field.renderer.inspect?.()?.frameIndex ?? -1,
                time: hook.app.liveClock.time,
              });
            });
          }),
      );
    // On the first frame while waiting for the frames of the delay, also
    // when they stop coming for a while (the clock does not run on). The
    // server stops 0.35 s after the monitor connected, by its own clock: a
    // few frames, fewer than the delay's 10, however slow the page is to
    // take them (it took 11 and 14 when the server stopped by the page's count).
    await page.locator('#connect-button').click();
    await page.locator('#connect-dialog-ok').click();
    await expect.poll(() => server.monitorCount, { intervals: [10] }).toBeGreaterThan(0);
    await new Promise((resolve) => setTimeout(resolve, 350));
    server.pause();
    await expect.poll(async () => (await live()).count, { intervals: [20] }).toBeGreaterThan(0);
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 400)));
    const waiting = await live();
    expect(waiting.count).toBeLessThanOrEqual(10);
    expect([waiting.index, waiting.drawn]).toEqual([0, 0]);
    server.resume();

    // The 3D view the delay behind the newest, with the 2D one (within a frame).
    await expect
      .poll(
        async () => {
          const l = await live();
          return l.count > 20 && l.drawn >= l.count - 13 && l.drawn <= l.count - 10;
        },
        { intervals: [50] },
      )
      .toBe(true);
    const times: Live[] = [];
    for (let k = 0; k < 20; ++k) {
      times.push(await live());
    }
    // Behind the newest by the delay (10 frames) less the time since the
    // newest came, and at most 2 frames more (LiveClock.SNAP). The frames
    // come every step, but late now and then on a busy machine: the clock
    // then goes on toward the newest (8.4-9.9 frames behind on a quiet
    // machine, 7.5-10.3 with 16 tests at once).
    times.forEach((l, k) => {
      expect(l.time).toBeGreaterThanOrEqual(times[k - 1]?.time ?? 0); // never back
      expect(l.time).toBeGreaterThanOrEqual(l.count - 1 - 12);
      expect(l.time).toBeLessThanOrEqual(l.count - 1 - 6);
      expect(Math.abs(l.drawn - l.index)).toBeLessThanOrEqual(2);
    });

    // The frames stop for 1.5 s and come again: the view goes on to the
    // newest and stands there; then the 3D view does not jump back by the
    // delay to draw the same frames again, but stands with the 2D one
    // until the delay is behind the newest again (D8; rcssmonitor jumps back).
    const recording = page.evaluate(
      () =>
        new Promise<[number, number, number][]>((resolve) => {
          const hook = window.rcssmonitorWeb as {
            app: { liveClock: { time: number } };
            playback: { index: number; frameCount: number };
          };
          const out: [number, number, number][] = [];
          const start = performance.now();
          const frame = (now: number) => {
            out.push([hook.app.liveClock.time, hook.playback.index, hook.playback.frameCount]);
            if (now - start < 4500) {
              requestAnimationFrame(frame);
            } else {
              resolve(out);
            }
          };
          requestAnimationFrame(frame);
        }),
    );
    server.pause();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 1500)));
    server.resume();
    const rows = await recording;
    let reached = false;
    rows.forEach(([time, index, count], k) => {
      expect(time, `${k}`).toBeGreaterThanOrEqual(rows[k - 1]?.[0] ?? 0); // never back
      expect(Math.abs(time - index), `${k}`).toBeLessThan(2.5); // with the 2D view
      reached ||= index === count - 1;
    });
    expect(reached).toBe(true); // on to the newest while the frames stopped
    const [, index = 0, count = 0] = rows.at(-1) ?? [];
    // The delay behind again (less a late frame's time, as above).
    expect(count - 1 - index).toBeGreaterThanOrEqual(6);
  } finally {
    await server.close();
  }
});

test('flies the ball in the delayed live view where the next touch came before it is drawn', async ({
  page,
}) => {
  // docs/plan/2026-12-03-01_ball-flight-live-delay.md 4.3, S3, S14. The
  // sample's long balls: from 98 to 111, and on from 111 to 130 (1.78 m up
  // at 116 in log replay).
  test.slow();
  const r = 0.085;
  type Row = { index: number; y: number; active: boolean; grounded: number };
  const watch = async (seconds: number, interval: number) => {
    const server = await ReplayServer.fromFile(fixture('json-sample.rcg.gz'), {
      host: '127.0.0.1',
      interval,
    });
    const port = await server.listen();
    // The 3D view opens first, then connects: it draws the frames from the
    // first, however long it takes to open.
    await openApp(
      page,
      `?host=127.0.0.1&port=${port}&live_delay=${seconds}&ball_flight_3d=on&view_3d=on`,
    );
    await wait3d(page);
    // The 3D view at every screen frame, until it has drawn the long balls.
    const recording = page.evaluate(
      () =>
        new Promise<Row[]>((resolve) => {
          const hook = window.rcssmonitorWeb as {
            field: {
              renderer: {
                inspect?(): {
                  frameIndex: number;
                  ball: { y: number };
                  ballFlight: { active: boolean; grounded: number };
                } | null;
              };
            };
          };
          const out: Row[] = [];
          const start = performance.now();
          const frame = (now: number) => {
            const s = hook.field.renderer.inspect?.();
            if (s) {
              out.push({
                index: s.frameIndex,
                y: s.ball.y,
                active: s.ballFlight.active,
                grounded: s.ballFlight.grounded,
              });
            }
            if ((s?.frameIndex ?? 0) < 135 && now - start < 15_000) {
              requestAnimationFrame(frame);
            } else {
              resolve(out);
            }
          };
          requestAnimationFrame(frame);
        }),
    );
    await page.locator('#connect-button').click();
    await page.locator('#connect-dialog-ok').click();
    const rows = await recording;
    return { server, rows };
  };
  // Out of live mode, the frame of the peak as the flight has it now: what
  // the live view drew there, or would have drawn, whichever frames it drew.
  const peak = async () => {
    await page.keyboard.press('ArrowLeft');
    await page.evaluate('window.rcssmonitorWeb.showFrame(116)');
    await expect.poll(async () => (await scene(page))?.frameIndex).toBe(116);
    const s = await scene(page);
    expect(s?.ballFlight.active).toBe(true);
    return s;
  };

  // 3 s (30 frames): the long balls have ended before they are drawn: in
  // the air, whichever frames the screen draws.
  let { server, rows } = await watch(3, 20);
  try {
    expect(rows.some((q) => q.active)).toBe(true);
    expect((await peak())?.ball.y).toBeGreaterThan(1 + r);
  } finally {
    await server.close();
  }

  // 1 s (10 frames): drawn before their ends are known: on the ground for
  // good, also looked at again after the live view. Which frames are drawn
  // depends on the screen's frames: a kick whose few frames before its end
  // is known are passed over flies (as in rcssmonitor). The long ball from
  // 111 has 10 of them (its end, at 130, is known when 121 is drawn); the
  // frames come here every 50 ms (half the server's step), so the screen
  // draws into them unless it stops for 0.5 s. At most the volley's drop
  // from 0.38 m and its bounces, not 1.78 m up.
  ({ server, rows } = await watch(1, 50));
  try {
    const drawn = rows.filter((q) => q.index >= 111 && q.index <= 120);
    expect(drawn.length).toBeGreaterThan(0);
    expect(Math.max(...drawn.map((q) => q.y))).toBeLessThan(0.5 + r);
    expect(rows.at(-1)?.grounded ?? 0).toBeGreaterThan(0);
    const s = await peak();
    expect(s?.ballFlight.grounded).toBeGreaterThan(0);
    expect(s?.ball.y).toBeLessThan(0.5 + r);
  } finally {
    await server.close();
  }
});

test('chooses the player camera styles in the preference dialog', async ({ page }) => {
  await openApp(page, '?view_3d=on&camera_3d=player');
  await wait3d(page);
  await page.setInputFiles('#rcg-file', {
    name: 'sight.rcg',
    mimeType: 'application/json',
    buffer: Buffer.from(SIGHT),
  });
  await expect(page.locator('#load-result')).toContainText('2 frames');
  await hook(page, (h) => {
    h.view.selectPlayer(1);
  });
  const camera = async () => (await scene(page))?.camera;
  // The vertical field of view for a horizontal one depends on the shape of the canvas.
  const aspect = await hook(page, (h) => {
    const c = h.field.renderer.canvas;
    return c.clientWidth / c.clientHeight;
  });
  const vertical = (h: number) =>
    2 * Math.atan(Math.tan((h / 2) * (Math.PI / 180)) / aspect) * (180 / Math.PI);

  // The default: over the shoulder, 120 degrees wide, by the server rules.
  await expect.poll(async () => (await camera())?.position.y).toBe(3);
  const p = await camera();
  expect(p?.position.x).toBeCloseTo(-6); // behind
  expect(p?.position.z).toBeCloseTo(0);
  expect(p?.fov).toBeCloseTo(vertical(120), 3);
  // The player itself and the 4 it perceives (not the 15 not connected).
  expect((await scene(page))?.players).toBe(5);

  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-camera').click();
  for (const id of ['position-shoulder', 'direction-head', 'motion-smooth', 'fov-fixed']) {
    await expect(page.locator(`#config-player-camera-${id}`)).toBeChecked();
  }
  await expect(page.locator('#config-player-camera-sight-server')).toBeChecked();
  await expect(page.locator('#config-player-camera-fixed-fov')).toHaveValue('120');
  // Every style has a tooltip (no line below the row: W17).
  await expect(page.locator('label:has(#config-player-camera-position-shoulder)')).toHaveAttribute(
    'title',
    /6 m behind the player/,
  );
  await expect(page.locator('label:has(#config-player-camera-motion-smooth)')).toHaveAttribute(
    'title',
    /at most ω·Δt/,
  );
  await expect(page.locator('label[for="config-player-camera-max-turn"]')).toHaveAttribute(
    'title',
    /fastest/,
  );
  await expect(page.locator('#config-camera-default')).toHaveAttribute(
    'title',
    /Close-up 12 m, 20°, Player camera Over the Shoulder, Head, Smooth, Fixed, Server Rules, τ 0\.5 s, ω 90°\/s, Fixed 120°/,
  );

  // The first, plain camera can still be chosen: at the eyes, as wide as the view (90).
  await page.locator('#config-player-camera-position-eye').check();
  await expect.poll(async () => (await camera())?.position).toEqual({ x: 0, y: 1.65, z: 0 });
  await page.locator('#config-player-camera-fov-view').check();
  await expect.poll(async () => (await camera())?.fov).toBeCloseTo(vertical(90), 3);
  // The numbers the chosen styles do not use are dim.
  await expect(page.locator('#config-player-camera-fixed-fov')).toBeDisabled();
  await page.locator('#config-player-camera-motion-instant').check();
  await expect(page.locator('#config-player-camera-max-turn')).toBeDisabled();
  await expect(page.locator('#config-player-camera-time-constant')).toBeDisabled();
  await expect(page.locator('label[for="config-player-camera-max-turn"]')).toHaveClass(/disabled/);
  await page.locator('#config-player-camera-motion-smooth').check();
  await expect(page.locator('#config-player-camera-max-turn')).toBeEnabled();
  // Or fixed at another width. Out of the range, it shows the error color
  // while typed, then goes to the nearest end; what is not a number goes back.
  await page.locator('#config-player-camera-fov-fixed').check();
  const fixed = page.locator('#config-player-camera-fixed-fov');
  await expect(fixed).toHaveAttribute('title', /Range: 20–120°/);
  await expect(page.locator('#config-player-camera-max-turn')).toHaveAttribute(
    'title',
    /Range: 1–3600°\/s/,
  );
  await fixed.fill('200');
  await expect(fixed).toHaveClass(/invalid/);
  await fixed.press('Enter');
  await expect(fixed).toHaveValue('120');
  await expect(fixed).not.toHaveClass(/invalid/);
  await expect.poll(async () => (await camera())?.fov).toBeCloseTo(vertical(120), 3);
  await fixed.fill('5');
  await fixed.press('Enter');
  await expect(fixed).toHaveValue('20');
  await fixed.fill('');
  await fixed.press('Enter');
  await expect(fixed).toHaveValue('20');
  await page.locator('#config-player-camera-fixed-fov').fill('60');
  await page.locator('#config-player-camera-fixed-fov').press('Enter');
  await expect.poll(async () => (await camera())?.fov).toBeCloseTo(vertical(60), 3);

  // Kept, and Default sets the defaults again.
  await page.reload();
  await wait3d(page);
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-camera').click();
  await expect(page.locator('#config-player-camera-position-eye')).toBeChecked();
  await expect(page.locator('#config-player-camera-fixed-fov')).toHaveValue('60');
  await page.locator('#config-camera-default').click();
  await expect(page.locator('#config-player-camera-position-shoulder')).toBeChecked();
  await expect(page.locator('#config-player-camera-fov-fixed')).toBeChecked();
  await expect(page.locator('#config-player-camera-fixed-fov')).toHaveValue('120');
});

test("draws only what the player camera's player perceives", async ({ page }) => {
  await openApp(page, '?view_3d=on&camera_3d=player&player_camera_position=eye');
  await wait3d(page);
  await page.setInputFiles('#rcg-file', {
    name: 'sight.rcg',
    mimeType: 'application/json',
    buffer: Buffer.from(SIGHT),
  });
  await expect(page.locator('#load-result')).toContainText('2 frames');
  await hook(page, (h) => {
    h.view.selectPlayer(1);
  });
  const seen = async () => {
    const s = await scene(page);
    return (
      s && {
        players: s.players,
        numbers: s.numbers,
        fadingNumbers: s.fadingNumbers,
        facings: s.facings,
        unknownTeams: s.unknownTeams,
        ball: s.ball.visible,
      }
    );
  };
  // Server rules (the default), at the eyes (the player itself is not drawn): the left 2,
  // 3, the right 1 in view, the right 2 felt in gray; the ball felt.
  await expect.poll(seen).toEqual({
    players: 4,
    numbers: 2,
    fadingNumbers: 1,
    facings: 2,
    unknownTeams: 1,
    ball: true,
  });

  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-camera').click();
  await expect(page.locator('#config-player-camera-sight-server')).toBeChecked();
  await page.locator('#config-player-camera-sight-view').check();
  await expect.poll(seen).toEqual({
    players: 3,
    numbers: 3,
    fadingNumbers: 0,
    facings: 3,
    unknownTeams: 0,
    ball: false,
  });

  // Everything, also the 15 not connected (in black); the player itself not.
  await page.locator('#config-player-camera-sight-all').check();
  await expect.poll(seen).toEqual({
    players: 21,
    numbers: 21,
    fadingNumbers: 0,
    facings: 21,
    unknownTeams: 0,
    ball: true,
  });

  // Only for the player camera.
  await page.locator('#config-player-camera-sight-view').check();
  await page.locator('#camera-select').selectOption('broadcast');
  await expect.poll(async () => (await seen())?.players).toBe(22);
});

test('paints the ends in the team colors and shows the compass and the minimap', async ({
  page,
}) => {
  await openApp(page, '?view_3d=on&camera_3d=player&compass_3d=player&minimap_3d=all');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  // The nets, the boards and the banners: the left team keeps the left goal.
  const stadium = async () => (await scene(page))?.stadium;
  await expect.poll(stadium).toEqual({
    sides: [
      { color: '#ffd700', name: 'HELIOS2023', logo: true },
      { color: '#00bfff', name: 'CYRUS', logo: false },
    ],
    boards: true,
    banners: true,
    nets: ['#ffd700', '#00bfff'],
  });
  // They follow the colors and the Team Graphic option.
  await hook(page, (h) => {
    h.view.colors.leftTeam = '#ff0000';
    h.view.set('showTeamGraphic', false);
  });
  await expect.poll(stadium).toEqual({
    sides: [
      { color: '#ff0000', name: 'HELIOS2023', logo: false },
      { color: '#00bfff', name: 'CYRUS', logo: false },
    ],
    boards: true,
    banners: true,
    nets: ['#ff0000', '#00bfff'],
  });

  const guides = () =>
    hook(page, (h) => {
      h.renderNow();
      return h.field.hud.guides;
    });
  // The player camera without a player is the broadcast one, from the near
  // touch line (+y): the left goal on the left of the compass, the right one
  // on the right, the ball between them.
  const g = await guides();
  expect(g.compass).not.toBeNull();
  expect(g.minimap).not.toBeNull();
  const { left, right, ball } = g.compass ?? { left: 0, right: 0, ball: null };
  expect(left).toBeLessThan(ball ?? -1);
  expect(ball).toBeLessThan(right);
  const direction = await hook(page, (h) => h.field.renderer.guide?.()?.direction);
  expect(direction).toBeCloseTo(-90); // up the 2D screen

  // The compass only with the player camera, the minimap with all but the top.
  await page.locator('#camera-select').selectOption('broadcast');
  await expect.poll(async () => (await guides()).compass).toBeNull();
  expect((await guides()).minimap).not.toBeNull();
  await page.locator('#camera-select').selectOption('top');
  await expect.poll(async () => (await guides()).minimap).toBeNull();

  // Set in the 3D tab, kept, and off by default.
  await page.locator('#camera-select').selectOption('free');
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-3d').click();
  await expect(page.locator('#config-compass-3d-player')).toBeChecked();
  await expect(page.locator('label:has(#config-minimap-3d-all)')).toHaveAttribute(
    'title',
    /every camera but Top/,
  );
  await page.locator('#config-compass-3d-all').check();
  await expect.poll(async () => (await guides()).compass).not.toBeNull();
  // The boards and the banners can be hidden; the nets keep the colors.
  await expect(page.locator('#config-boards-3d')).toBeChecked();
  await page.locator('#config-boards-3d').uncheck();
  await page.locator('#config-banners-3d').uncheck();
  await expect
    .poll(async () => {
      const s = await stadium();
      return s && { boards: s.boards, banners: s.banners, nets: s.nets };
    })
    .toEqual({ boards: false, banners: false, nets: ['#ff0000', '#00bfff'] });
  await page.locator('#config-3d-default').click();
  await expect(page.locator('#config-compass-3d-off')).toBeChecked();
  await expect(page.locator('#config-minimap-3d-off')).toBeChecked();
  await expect(page.locator('#config-banners-3d')).toBeChecked();
  await expect.poll(async () => (await stadium())?.boards).toBe(true);
  await expect.poll(async () => await guides()).toEqual({ compass: null, minimap: null });
  // Not over the 2D view.
  await page.locator('#config-compass-3d-all').check();
  await page.locator('#view-3d-button').click();
  await expect.poll(() => kind(page)).toBe('2d');
  await expect.poll(async () => await guides()).toEqual({ compass: null, minimap: null });
});

test('stays 2D when WebGL fails, and can try again', async ({ page }) => {
  // The first WebGL context cannot be created, as now and then on the CI.
  await page.addInitScript(() => {
    const proto = HTMLCanvasElement.prototype as unknown as {
      getContext: (this: HTMLCanvasElement, type: string, ...rest: unknown[]) => unknown;
    };
    const get = proto.getContext;
    let failed = false;
    proto.getContext = function (type, ...rest) {
      if (!failed && type.startsWith('webgl')) {
        failed = true;
        return null;
      }
      return get.call(this, type, ...rest);
    };
  });
  await openApp(page);
  await page.keyboard.press('d');
  await expect(page.locator('#status-message')).toContainText(
    `${NOT_AVAILABLE}: THREE.WebGLRenderer: Error creating WebGL context`,
  );
  expect(await kind(page)).toBe('2d');
  await expect(page.locator('#view-3d-button')).toHaveAttribute('aria-pressed', 'false');
  // wait3d tries again with the 3D button, which opens it this time.
  await wait3d(page);
  await expect(page.locator('#view-3d-button')).toHaveAttribute('aria-pressed', 'true');
  expect(test.info().annotations.some((a) => a.description?.includes('first try'))).toBe(true);
});

/** The app's message when the smooth edges cannot be changed (app.ts configure3d). */
const NOT_CHANGED = 'The smooth edges could not be changed';

/**
 * Turns the smooth edges on or off in the 3D tab, which makes a new WebGL
 * context. As wait3d, once more if the browser could not make it (now and
 * then on the CI), noted in the report.
 */
async function setSmoothEdges(page: Page, on: boolean): Promise<void> {
  const box = page.locator('#config-antialias-3d');
  const status = page.locator('#status-message');
  const done = async () => {
    await expect
      .poll(
        async () =>
          (await scene(page))?.rendering.antialias === on ||
          (await status.textContent())?.includes(NOT_CHANGED),
      )
      .toBe(true);
    return (await scene(page))?.rendering.antialias === on;
  };
  await box.setChecked(on);
  if (!(await done())) {
    const message = (await status.textContent()) ?? '';
    expect(message).toContain('Error creating WebGL context');
    test.info().annotations.push({ type: 'warning', description: `smooth edges: ${message}` });
    await box.setChecked(on);
    expect(await done()).toBe(true);
  }
}

test('shows the frames per second and changes the smooth edges, as set in the 3D tab', async ({
  page,
}) => {
  await openApp(page, '?view_3d=on&camera_3d=free&minimap_3d=all');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  const hud = () =>
    hook(page, (h) => {
      h.renderNow();
      return { fps: h.field.hud.fps, minimap: h.field.hud.guides.minimap };
    });
  expect((await hud()).fps).toBeNull();
  expect((await scene(page))?.rendering).toMatchObject({ antialias: true, renderers: 1 });

  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-3d').click();
  await page.locator('#config-fps-3d').check();
  // Still: "-" for the rate, and the GPU's time where the browser gives it.
  await expect.poll(async () => (await hud()).fps?.text).toMatch(/^- fps( · GPU \d+\.\d ms)?$/);
  // At the bottom right, over the minimap.
  const { fps, minimap } = await hud();
  if (!fps || !minimap) {
    throw new Error('no frames per second or minimap');
  }
  expect(fps.box.y + fps.box.height).toBeLessThanOrEqual(minimap.y);
  expect(fps.box.x + fps.box.width).toBeGreaterThan(minimap.x + minimap.width / 2);
  // Playing, it counts the frames drawn.
  await page.locator('#config-dialog-close').click();
  await page.locator('#play-button').click();
  await expect
    .poll(() => hook(page, (h) => h.field.hud.fps?.text ?? ''))
    .toMatch(/^\d+ fps( · GPU \d+\.\d ms)?$/);
  await page.locator('#play-button').click();

  // Without the smooth edges: a new renderer on a new canvas in the old one's
  // place, which draws on, with the GPU timed as before.
  const timed = (await scene(page))?.rendering.gpuTimer;
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-3d').click();
  await setSmoothEdges(page, false);
  await expect(page.locator('.field-view canvas')).toHaveCount(2); // the 3D view and the HUD
  await hook(page, (h) => {
    h.showFrame(100);
  });
  await expect.poll(async () => (await scene(page))?.frameIndex).toBe(100);
  const s = await scene(page);
  expect(s?.drawCalls).toBeGreaterThan(0);
  expect(s?.rendering).toEqual({
    antialias: false,
    contextAntialias: false,
    renderers: 2,
    gpuTimer: timed,
  });
  expect(await hook(page, (h) => h.field.renderer.canvas.isConnected)).toBe(true);

  // Kept; Default sets the smooth edges on and the frames per second off.
  await page.reload();
  await wait3d(page);
  expect((await scene(page))?.rendering).toMatchObject({ antialias: false, renderers: 1 });
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-3d').click();
  await expect(page.locator('#config-fps-3d')).toBeChecked();
  await expect(page.locator('#config-antialias-3d')).not.toBeChecked();
  await page.locator('#config-3d-default').click();
  await expect.poll(async () => (await scene(page))?.rendering.antialias).toBe(true);
  await expect.poll(async () => (await hud()).fps).toBeNull();
});

test('keeps the renderer when WebGL cannot be had for the smooth edges', async ({ page }) => {
  // The second WebGL context cannot be created.
  await page.addInitScript(() => {
    const proto = HTMLCanvasElement.prototype as unknown as {
      getContext: (this: HTMLCanvasElement, type: string, ...rest: unknown[]) => unknown;
    };
    const get = proto.getContext;
    let contexts = 0;
    proto.getContext = function (type, ...rest) {
      if (type.startsWith('webgl') && ++contexts === 2) {
        return null;
      }
      return get.call(this, type, ...rest);
    };
  });
  await openApp(page, '?view_3d=on');
  await wait3d(page);
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-3d').click();
  await page.locator('#config-antialias-3d').click(); // turned back at once
  await expect(page.locator('#status-message')).toContainText(
    `${NOT_CHANGED}: THREE.WebGLRenderer: Error creating WebGL context`,
  );
  // The old one draws on, and the setting is as it was.
  await expect(page.locator('#config-antialias-3d')).toBeChecked();
  expect((await scene(page))?.rendering).toMatchObject({ antialias: true, renderers: 1 });
  expect(await hook(page, (h) => h.field.renderer.canvas.isConnected)).toBe(true);
  expect(
    await page.evaluate(
      () =>
        (window.rcssmonitorWeb as { app: { settings: { antialias3d: boolean } } }).app.settings
          .antialias3d,
    ),
  ).toBe(true);
});

interface AimHook {
  field: {
    element: HTMLElement;
    renderer: { fieldToScreen(x: number, y: number, height?: number): Vec2 | null };
    targetAt(clientX: number, clientY: number): FieldTarget;
  };
}

/**
 * The window point of a field point at a height, in 3D, in whole pixels: a
 * click arrives in whole pixels, and from afar one pixel is 0.1-0.2 m.
 */
const windowOf = (page: Page, x: number, y: number, height = 0) =>
  page.evaluate(
    ({ x, y, height }) => {
      const field = (window.rcssmonitorWeb as AimHook).field;
      const r = field.element.getBoundingClientRect();
      const s = field.renderer.fieldToScreen(x, y, height);
      return s && { x: Math.round(r.left + s.x), y: Math.round(r.top + s.y) };
    },
    { x, y, height },
  );

/**
 * Waits until the 3D camera stops (the broadcast camera glides after the
 * ball). It moves at most 0.1 s of its glide a frame, so where software
 * draws a few frames a second (CI), that takes several seconds.
 */
const cameraStill = (page: Page) =>
  expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (
              window.rcssmonitorWeb as { field: { renderer: { animating?(): boolean } } }
            ).field.renderer.animating?.() ?? false,
        ),
      { timeout: 15000 },
    )
    .toBe(false);

/**
 * What a right click at a field point at a height aims at, at once: no draw
 * comes between the two, so a camera still moving does not matter (slow
 * software rendering may take long to let it stop).
 */
const aimAtNow = (page: Page, x: number, y: number, height = 0) =>
  page.evaluate(
    ({ x, y, height }) => {
      const field = (window.rcssmonitorWeb as AimHook).field;
      const r = field.element.getBoundingClientRect();
      const s = field.renderer.fieldToScreen(x, y, height);
      return s && field.targetAt(Math.round(r.left + s.x), Math.round(r.top + s.y));
    },
    { x, y, height },
  );

/** What a right click at a field point at a height aims at. */
async function aimAt(page: Page, x: number, y: number, height = 0): Promise<FieldTarget | null> {
  const w = await windowOf(page, x, y, height);
  return (
    w && page.evaluate(({ x, y }) => (window.rcssmonitorWeb as AimHook).field.targetAt(x, y), w)
  );
}

test('aims a right click at the player under it, or at the ground near the pitch', async ({
  page,
}) => {
  await openApp(
    page,
    '?view_3d=on&camera_3d=player&player_camera_position=eye&player_camera_sight=all',
  );
  await wait3d(page);
  await page.setInputFiles('#rcg-file', {
    name: 'sight.rcg',
    mimeType: 'application/json',
    buffer: Buffer.from(SIGHT),
  });
  await expect(page.locator('#load-result')).toContainText('2 frames');
  await hook(page, (h) => {
    h.view.selectPlayer(1);
  });
  // At the eyes of the left 1 at the center, looking along +x.
  await expect
    .poll(async () => (await scene(page))?.camera.position)
    .toEqual({
      x: 0,
      y: 1.65,
      z: 0,
    });
  const l2 = { point: { x: 10, y: 0 }, player: { side: Side.Left, unum: 2 } };
  // The head of the left 2, 10 m ahead, at the height of the eyes: the ray
  // never meets the ground. The body too.
  expect(await aimAt(page, 10, 0, 1.65)).toEqual(l2);
  expect(await aimAt(page, 10, 0, 0.7)).toEqual(l2);
  expect((await aimAt(page, 30, 5, 0.7))?.player).toEqual({ side: Side.Left, unum: 3 });
  // The ground where no player is.
  const ground = await aimAt(page, 8, -3);
  expect(ground?.player).toBeNull();
  expect(ground?.point?.x).toBeCloseTo(8, 0);
  expect(Math.abs((ground?.point?.y ?? 0) + 3)).toBeLessThan(0.3);
  // Nothing: the ground far beyond the pitch, or the sky.
  expect(await aimAt(page, 80, -15)).toEqual({ point: null, player: null });
  expect(await aimAt(page, 20, 0, 30)).toEqual({ point: null, player: null });
});

test('sends the referee commands aimed in 3D', async ({ page }) => {
  // Over and over: without, the server closes the connection at the end of
  // the log (267 frames, 5 s), which a slow run (the CI) may pass.
  const server = await ReplayServer.fromFile(fixture('json-sample.rcg.gz'), {
    host: '127.0.0.1',
    interval: 20,
    coach: true,
    loop: true,
  });
  try {
    const port = await server.listen();
    // Without the shadows, which make each frame slower in software (CI).
    // The 3D view opens first, then connects: opening it while 50 frames
    // a second come took more than 5 s in Firefox on the CI.
    await openApp(
      page,
      `?host=127.0.0.1&port=${port}&view_3d=on&camera_3d=broadcast&shadows_3d=off`,
    );
    await wait3d(page);
    await page.locator('#connect-button').click();
    await page.locator('#connect-dialog-ok').click();
    await expect(page.locator('#connection-status')).toContainText('Connected');
    await expect
      .poll(() =>
        page.evaluate(
          () => (window.rcssmonitorWeb as { playback: { frameCount: number } }).playback.frameCount,
        ),
      )
      .toBeGreaterThan(5);
    await page.keyboard.press('ArrowLeft'); // stay on one frame
    await cameraStill(page);
    const commands = () => server.commands.map((c) => c.text);
    const box = await page.locator('.field-view').boundingBox();
    if (!box) {
      throw new Error('no field view');
    }

    // Far beyond the pitch: no point to put the ball at; Change Playmode
    // starts from the ball.
    await page.mouse.click(box.x + box.width / 2, box.y + 12, { button: 'right' });
    await expect(page.locator('#menu-drop-ball')).toBeDisabled();
    await expect(page.locator('#menu-drop-ball')).toHaveAttribute('title', /pitch or its margin/);
    await expect(page.locator('#menu-free-kick-left')).toBeDisabled();
    await expect(page.locator('#menu-change-playmode')).toBeEnabled();
    await expect(page.locator('#menu-yellow-card')).toBeEnabled();
    await page.keyboard.press('Escape');

    // On the head of the nearest player to the camera of those whose head
    // is on the canvas (nothing in front of it): the card dialog chooses it.
    // Which frame it stays on depends on how many had arrived, and the
    // nearest of all may be below the canvas.
    const nearest = await page.evaluate(() => {
      const h = window.rcssmonitorWeb as {
        field: {
          element: HTMLElement;
          frameIndex: number;
          gameStore: {
            frame(i: number): {
              players: { side: number; unum: number; x: number; y: number; state: number }[];
            };
          } | null;
          renderer: {
            fieldToScreen(x: number, y: number, height: number): { x: number; y: number } | null;
            inspect(): { camera: { position: { x: number; y: number; z: number } } };
          };
        };
      };
      const r = h.field.element.getBoundingClientRect();
      const c = h.field.renderer.inspect().camera.position;
      const players = h.field.gameStore?.frame(h.field.frameIndex).players ?? [];
      const inView = players
        .filter((p) => p.state !== 0)
        .map((p) => ({ p, s: h.field.renderer.fieldToScreen(p.x, p.y, 1.65) }))
        .filter(
          ({ s }) =>
            s !== null && s.x > 20 && s.y > 20 && s.x < r.width - 20 && s.y < r.height - 20,
        );
      inView.sort(
        (a, b) => Math.hypot(a.p.x - c.x, a.p.y - c.z) - Math.hypot(b.p.x - c.x, b.p.y - c.z),
      );
      const p = inView[0]?.p;
      return p && { side: p.side, unum: p.unum, x: p.x, y: p.y };
    });
    if (!nearest) {
      throw new Error('no player in view');
    }
    const head = await windowOf(page, nearest.x, nearest.y, 1.65);
    if (!head) {
      throw new Error('the player is not in view');
    }
    await page.mouse.click(head.x, head.y, { button: 'right' });
    await page.locator('#menu-yellow-card').click();
    await expect(page.locator('#card-player')).toHaveValue(`${nearest.side} ${nearest.unum}`);
    await page.locator('#card-dialog-ok').click();
    await expect
      .poll(() => commands().at(-1))
      .toBe(`(dispcard ${nearest.side} ${nearest.unum} yellow)`);

    // On the ground: the ball there.
    await cameraStill(page);
    const at = await aimAt(page, 10, -5);
    const w = await windowOf(page, 10, -5);
    if (!at?.point || !w) {
      throw new Error('no point on the ground');
    }
    await page.mouse.click(w.x, w.y, { button: 'right' });
    await page.locator('#menu-drop-ball').click();
    await expect.poll(() => commands().at(-1)).toBe(dispFoul(at.point.x, at.point.y, Side.Neutral));
  } finally {
    await server.close();
  }
});

test('draws the overlays of the 2D view in 3D', async ({ page }) => {
  const options = [
    'show_player_type=on',
    'show_focus_point=on',
    'show_catch_area=on',
    'show_tackle_area=on',
    'show_kick_accel_area=on',
    'show_pointto=on',
    'show_offside_line=on',
    'ball_vel_cycle=10',
  ].join('&');
  await openApp(page, `?view_3d=on&camera_3d=broadcast&${options}`);
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  // In cycle 32 the left 7 has the ball at its feet.
  await hook(page, (h) => {
    h.showFrame(31);
    h.view.selectPlayer(7);
  });
  await expect(page.locator('#frame-label')).toHaveText('32 (32 / 267)');
  await expect
    .poll(async () => (await scene(page))?.overlays)
    .toEqual({
      // Every player's body and face directions, as 2D.
      bodyLines: 22,
      neckLines: 22,
      focusPoints: 0, // it does not attentionto
      focusNoiseLines: 0,
      focusSpots: 0,
      catchAreas: 2,
      tackleAreas: 1,
      kickAccelAreas: 1,
      pointtos: 12,
      offsideLines: 2,
      ballPath: 10,
      focusEye: null,
      labels: ['T=0.995,F=1', 'MaxAccel=2.209'],
    });
  // The number labels with the player types; the texts for the HUD, on the canvas.
  expect((await scene(page))?.labels[6]).toBe('7,t9');
  const texts = await hook(page, (h) => h.field.renderer.labels?.().map((l) => l.text));
  expect(texts).toEqual(['T=0.995,F=1', 'MaxAccel=2.209']);

  // The player camera of the left 7, by the view cone: the overlays of the
  // players it sees, and its own.
  await hook(page, (h) => {
    h.view.selectPlayer(7);
  });
  await page.locator('#camera-select').selectOption('player');
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-camera').click();
  await page.locator('#config-player-camera-sight-view').check();
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await scene(page))?.overlays.kickAccelAreas).toBe(1);
  const seen = await scene(page);
  expect(seen?.overlays.pointtos).toBeLessThan(12);
  expect(seen?.overlays.offsideLines).toBe(2);
  // The directions of those whose directions it perceives, and its own.
  expect(seen?.overlays.bodyLines).toBeGreaterThan(0);
  expect(seen?.overlays.bodyLines).toBeLessThan(22);
  expect(seen?.overlays.neckLines).toBe(seen?.overlays.bodyLines);

  // All off as in 2D: the numbers and the directions only.
  await page.locator('#camera-select').selectOption('broadcast');
  await hook(page, (h) => {
    for (const name of [
      'showPlayerType',
      'showCatchArea',
      'showTackleArea',
      'showKickAccelArea',
      'showPointto',
      'showOffsideLine',
    ] as const) {
      h.view.set(name, false);
    }
    h.view.set('ballVelCycle', 0);
  });
  await expect
    .poll(async () => (await scene(page))?.overlays)
    .toEqual({
      bodyLines: 22,
      neckLines: 22,
      focusPoints: 0,
      focusNoiseLines: 0,
      focusSpots: 0,
      catchAreas: 0,
      tackleAreas: 0,
      kickAccelAreas: 0,
      pointtos: 0,
      offsideLines: 0,
      ballPath: 0,
      focusEye: null,
      labels: [],
    });
  // The view areas show the faces' directions instead.
  await hook(page, (h) => {
    h.view.set('showViewArea', true);
  });
  await expect
    .poll(async () => {
      const o = (await scene(page))?.overlays;
      return o && [o.bodyLines, o.neckLines];
    })
    .toEqual([22, 0]);
  expect((await scene(page))?.labels[6]).toBe('7');
});

/**
 * A JSON log of one frame: the left 1 at the center facing +x, its focus
 * point 10 m ahead; the left 2 and the right 1 with focus points of their
 * own; the right 2 without one.
 */
const FOCUS = `${JSON.stringify([
  {
    show: {
      time: 1,
      ball: { x: 0, y: 0, vx: 0, vy: 0 },
      players: [
        ['l', 1, 0, 0, 0, 10, 0],
        ['l', 2, -10, 10, 0, 5, 20],
        ['r', 1, 10, -10, 180, 8, -15],
        ['r', 2, 20, 20, 180, 0, 0],
      ].map(([side, unum, x, y, body, fdist, fdir]) => ({
        side,
        unum,
        type: 0,
        state: 1,
        x,
        y,
        body,
        neck: 0,
        vw: 120,
        fdist,
        fdir,
        stamina: 8000,
        effort: 1,
        recovery: 1,
      })),
    },
  },
])}\n`;

test('draws the focus points with the lines of the same noise, and all with the option', async ({
  page,
}) => {
  await openApp(page, '?view_3d=on&camera_3d=top&show_focus_point=on');
  await wait3d(page);
  await page.setInputFiles('#rcg-file', {
    name: 'focus.rcg',
    mimeType: 'application/json',
    buffer: Buffer.from(FOCUS),
  });
  await expect(page.locator('#load-result')).toContainText('1 frame');
  const focus = async () => {
    const o = (await scene(page))?.overlays;
    return o && { points: o.focusPoints, lines: o.focusNoiseLines, spots: o.focusSpots };
  };
  // None without a selected player.
  await expect.poll(focus).toEqual({ points: 0, lines: 0, spots: 0 });
  // The selected player's: the reticle over three discs, a line of the same
  // noise for each of the three steps, cut to its view.
  await hook(page, (h) => {
    h.view.selectPlayer(1);
  });
  await expect.poll(focus).toEqual({ points: 1, lines: 3, spots: 3 });
  // All players': the others' smaller ones (not the right 2, which has none).
  await page.keyboard.press('Control+v');
  const all = page.locator('#config-showAllFocusPoints');
  await expect(all).toBeEnabled();
  await expect(page.locator('label:has(#config-showAllFocusPoints)')).toHaveAttribute(
    'title',
    /team colors/,
  );
  await all.check();
  await expect.poll(focus).toEqual({ points: 3, lines: 3, spots: 3 });
  // Only with Focus Point.
  await page.locator('#config-showFocusPoint').uncheck();
  await expect(all).toBeDisabled();
  await expect.poll(focus).toEqual({ points: 0, lines: 0, spots: 0 });
  await page.locator('#config-showFocusPoint').check();

  // In 2D the same: the others' reticles in their team colors, around their focus points.
  await page.locator('#config-dialog-close').click();
  await page.keyboard.press('d');
  await expect.poll(() => kind(page)).toBe('2d');
  const colorAt = (x: number, y: number) =>
    page.evaluate(
      ({ x, y }) => {
        const field = (
          window.rcssmonitorWeb as {
            field: {
              renderNow(): void;
              renderer: {
                canvas: HTMLCanvasElement;
                fieldToScreen(x: number, y: number): { x: number; y: number } | null;
              };
            };
          }
        ).field;
        field.renderNow();
        const s = field.renderer.fieldToScreen(x, y);
        const c = field.renderer.canvas;
        const k = c.width / c.clientWidth;
        const ctx = c.getContext('2d');
        if (!s || !ctx) {
          return null;
        }
        // The pixels around the point: the most of the team colors' red and blue.
        const n = 7;
        const d = ctx.getImageData(Math.round(s.x * k) - n, Math.round(s.y * k) - n, 2 * n, 2 * n);
        let red = 0;
        let blue = 0;
        for (let i = 0; i < d.data.length; i += 4) {
          red = Math.max(red, (d.data[i] ?? 0) - (d.data[i + 2] ?? 0));
          blue = Math.max(blue, (d.data[i + 2] ?? 0) - (d.data[i] ?? 0));
        }
        return { red, blue };
      },
      { x, y },
    );
  // The left 2's focus point: 5 m along 20° from (-10, 10); the reticle's
  // circle crosses the points 0.6 × focus point size (2 m) away.
  const at = (px: number, py: number, dist: number, dir: number, r: number) => {
    const a = (dir * Math.PI) / 180;
    return { x: px + dist * Math.cos(a) + r, y: py + dist * Math.sin(a) };
  };
  const left = at(-10, 10, 5, 20, 1.2);
  const right = at(10, -10, 8, 180 - 15, 1.2);
  // The default team colors: the left yellow (more red than blue), the right blue.
  await expect.poll(async () => (await colorAt(left.x, left.y))?.red ?? 0).toBeGreaterThan(100);
  await expect.poll(async () => (await colorAt(right.x, right.y))?.blue ?? 0).toBeGreaterThan(100);
});

test('starts the line to the focus point from the center of the head drawn', async ({ page }) => {
  await openApp(
    page,
    '?view_3d=on&camera_3d=broadcast&player_model_3d=mannequin&figure_scale_3d=1.2&shadows_3d=off&show_focus_point=on',
  );
  await wait3d(page);
  await page.setInputFiles('#rcg-file', {
    name: 'focus.rcg',
    mimeType: 'application/json',
    buffer: Buffer.from(FOCUS),
  });
  await expect(page.locator('#load-result')).toContainText('1 frame');
  await expect.poll(async () => (await scene(page))?.figures?.ready).toBe(true);
  await hook(page, (h) => {
    h.view.selectPlayer(1);
  });
  const eye = async () => (await scene(page))?.overlays.focusEye ?? null;
  // The left 1 stands at the center: the figure's head (1.2 times life
  // size by figure_scale_3d, its top at 2.2 m) is not where a cylinder's
  // would be (1.65 m over the player), but around its own center, as its
  // head bone holds it.
  await expect.poll(eye).not.toBeNull();
  const figure = await eye();
  expect(figure?.y).toBeGreaterThan(1.9);
  expect(figure?.y).toBeLessThan(2.1);
  expect(Math.hypot(figure?.x ?? 0, figure?.z ?? 0)).toBeGreaterThan(0.01);
  expect(Math.hypot(figure?.x ?? 0, figure?.z ?? 0)).toBeLessThan(0.15);
  // From above, the cylinders: from the sphere of the head, over the player.
  await page.locator('#camera-select').selectOption('top');
  await expect.poll(eye).toEqual({ x: 0, y: 1.65, z: 0 });
});

test('draws the stamina and the capacity as bars in 3D', async ({ page }) => {
  await openApp(page, '?view_3d=on&camera_3d=broadcast&show_stamina=on&show_stamina_capacity=on');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  await hook(page, (h) => {
    h.showFrame(31);
    h.view.selectPlayer(7);
  });
  await expect(page.locator('#frame-label')).toHaveText('32 (32 / 267)');
  const bars = async () => (await scene(page))?.staminaBars ?? [];
  // Every player, with both bars, as long as what is left.
  const left7 = await page.evaluate(() => {
    const field = (
      window.rcssmonitorWeb as {
        field: {
          frameIndex: number;
          gameStore: {
            serverParam: { stamina_max: number; stamina_capacity: number };
            frame(i: number): { players: { stamina: number; capacity?: number }[] };
          };
        };
      }
    ).field;
    const p = field.gameStore.frame(field.frameIndex).players[6];
    const sp = field.gameStore.serverParam;
    return {
      stamina: Math.min(1, (p?.stamina ?? 0) / sp.stamina_max),
      capacity: (p?.capacity ?? 0) / sp.stamina_capacity,
    };
  });
  const seven = async () => (await bars()).find((b) => b.side === Side.Left && b.unum === 7);
  // Drawn for cycle 32 (not the frame before, at full stamina).
  await expect.poll(async () => (await seven())?.stamina ?? 0).toBeCloseTo(left7.stamina, 5);
  expect((await seven())?.capacity).toBeCloseTo(left7.capacity, 5);
  expect(await bars()).toHaveLength(22);

  // The server does not tell a player the others' stamina: the player
  // camera (by the server rules) shows only its own, over its shoulder.
  await page.locator('#camera-select').selectOption('player');
  await expect
    .poll(async () => (await bars()).map((b) => [b.side, b.unum]))
    .toEqual([[Side.Left, 7]]);

  // Under the number as the camera sees it, from the side and from above
  // (where a height would put them on the number).
  for (const camera of ['broadcast', 'top']) {
    await page.locator('#camera-select').selectOption(camera);
    await cameraStill(page);
    const measure = () =>
      page.evaluate(() => {
        const field = (
          window.rcssmonitorWeb as {
            field: {
              frameIndex: number;
              gameStore: { frame(i: number): { players: { x: number; y: number }[] } };
              renderer: {
                fieldToScreen(x: number, y: number, h: number): { x: number; y: number } | null;
                inspect(): {
                  numberPositions: ({ x: number; y: number; z: number } | null)[];
                  numberHeight: number;
                  staminaBars: {
                    side: number;
                    unum: number;
                    at: { x: number; y: number; z: number };
                  }[];
                };
              };
            };
          }
        ).field;
        const r = field.renderer;
        const state = r.inspect();
        const b = state.staminaBars.find((q) => q.side === 1 && q.unum === 7);
        const n = state.numberPositions[6];
        const p = field.gameStore.frame(field.frameIndex).players[6];
        if (!b || !n || !p) {
          return null;
        }
        const number = r.fieldToScreen(n.x, n.z, n.y);
        const bar = r.fieldToScreen(b.at.x, b.at.z, b.at.y);
        return (
          number &&
          bar && {
            pixels: bar.y - number.y,
            // From above: the bars below the number on the screen (+Z),
            // the number right of the kickable area (1.085 m) and its foot
            // on the player's center line (the text is 40 / 64 of the label).
            below: b.at.z - n.z,
            right: n.x - p.x,
            up: p.y - n.z,
            textHalf: (state.numberHeight * 20) / 64,
          }
        );
      });
    // As drawn with this camera (the next draw after the switch).
    if (camera === 'top') {
      // As 2D: to the right of the kickable area, the bars under the text.
      await expect.poll(async () => (await measure())?.right ?? 0).toBeGreaterThan(1.085);
      const m = await measure();
      expect(m?.up).toBeCloseTo(m?.textHalf ?? 0, 5);
      expect(m?.below).toBeGreaterThan(m?.textHalf ?? 1);
      expect(m?.pixels).toBeGreaterThan(0);
    } else {
      // Above the head, the bars under the number.
      await expect.poll(async () => (await measure())?.pixels ?? 0).toBeGreaterThan(3);
      expect((await measure())?.right).toBeCloseTo(0, 5);
    }
  }

  // S turns, as in rcssmonitor: from both, neither, the stamina, the capacity, both.
  await page.locator('#camera-select').selectOption('broadcast');
  const shown = async () => {
    const b = await bars();
    return [b.some((q) => q.stamina !== null), b.some((q) => q.capacity !== null)];
  };
  for (const next of [
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ]) {
    await page.keyboard.press('s');
    await expect.poll(shown).toEqual(next);
  }
  // The Show options, as the texts in 2D.
  await hook(page, (h) => {
    h.view.set('showStaminaCapacity', false);
  });
  await expect.poll(async () => (await bars()).every((b) => b.capacity === null)).toBe(true);
  await hook(page, (h) => {
    h.view.set('showStamina', false);
  });
  await expect.poll(bars).toEqual([]);
});

test('writes the numbers from the top camera as large as the 2D player font', async ({ page }) => {
  await openApp(page, '?view_3d=on&camera_3d=top');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  /** The height of the numbers' text on the screen (40 of the label's 64 px), in pixels. */
  const textPixels = () =>
    page.evaluate(() => {
      const r = (
        window.rcssmonitorWeb as {
          field: {
            renderer: {
              fieldToScreen(x: number, y: number): { x: number; y: number } | null;
              inspect(): { numberHeight: number };
            };
          };
        }
      ).field.renderer;
      const a = r.fieldToScreen(0, 0);
      const b = r.fieldToScreen(10, 0);
      const perMeter = a && b ? (b.x - a.x) / 10 : 0;
      return (r.inspect().numberHeight * 40 * perMeter) / 64;
    });
  await expect.poll(textPixels).toBeCloseTo(12, 0); // 9 pt
  // Whatever the size of the window.
  await page.setViewportSize({ width: 900, height: 600 });
  await expect.poll(textPixels).toBeCloseTo(12, 0);
  // As the Font tab's player font.
  await hook(page, (h) => {
    h.view.fonts.player.size = 20;
    h.view.changed();
  });
  await expect.poll(textPixels).toBeCloseTo(20, 0);
  // From the side, the labels keep their size in meters.
  await page.locator('#camera-select').selectOption('broadcast');
  await expect.poll(async () => (await scene(page))?.numberHeight).toBe(1.3);
});

test('draws the players as human figures, but cylinders from above and when unseen', async ({
  page,
}) => {
  // The 22 figures are slow to draw in software (CI).
  test.slow();
  // Without the shadows: in software, the 22 figures drawn twice are slow on CI.
  await openApp(page, '?view_3d=on&camera_3d=broadcast&player_model_3d=mannequin&shadows_3d=off');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  // The model loads when chosen.
  await expect.poll(async () => (await scene(page))?.figures?.ready).toBe(true);
  // In cycle 32 the left 7 kicks the ball; drawn (not still the frame before).
  await hook(page, (h) => {
    h.showFrame(31);
    h.view.selectPlayer(7);
  });
  await expect.poll(async () => (await scene(page))?.frameIndex).toBe(31);
  const counts = async () => {
    const s = await scene(page);
    return s && { players: s.players, cylinders: s.cylinders, figures: s.figures?.drawn };
  };
  await expect.poll(counts).toEqual({ players: 22, cylinders: 0, figures: 22 });
  // The number 0.53 m above the head of the figure, life size by default
  // (figure_scale_3d) and as tall as its type (its reach over the default's;
  // docs/plan/2026-12-05-00_figure-motion.md D6).
  const ratio = await hook(page, (h) => {
    const store = (
      h.field as unknown as {
        gameStore: {
          frame(i: number): { players: { type: number }[] };
          playerType(id: number): { player_size: number; kickable_margin: number };
          serverParam: { player_size: number; kickable_margin: number };
        };
      }
    ).gameStore;
    const type = store.playerType(store.frame(h.field.frameIndex).players[6]?.type ?? 0);
    const sp = store.serverParam;
    return (type.player_size + type.kickable_margin) / (sp.player_size + sp.kickable_margin);
  });
  expect(ratio).not.toBeCloseTo(1, 2); // a heterogeneous type: not as tall as the default
  const number = (await scene(page))?.numberPositions[6];
  expect(number?.y).toBeCloseTo(1.85 * ratio + 0.53, 5);
  // A right click on a figure's head (its center 0.22 m below its top) aims at it.
  const p7 = await hook(page, (h) => {
    const field = h.field as unknown as {
      gameStore: { frame(i: number): { players: { x: number; y: number }[] } };
    };
    const p = field.gameStore.frame(h.field.frameIndex).players[6];
    return { x: p?.x ?? 0, y: p?.y ?? 0 };
  });
  expect((await aimAtNow(page, p7.x, p7.y, 1.85 * ratio - 0.22))?.player).toEqual({
    side: Side.Left,
    unum: 7,
  });

  // From above, cylinders.
  await page.locator('#camera-select').selectOption('top');
  await expect.poll(counts).toEqual({ players: 22, cylinders: 22, figures: 0 });

  // The player camera by the server rules: figures for those it sees the
  // directions of, cylinders for the others (a figure would show them). In
  // cycle 151 the right 5 tackles, with a player near behind it.
  await hook(page, (h) => {
    h.showFrame(150);
    h.view.selectPlayer(16);
  });
  await page.locator('#camera-select').selectOption('player');
  await expect.poll(async () => (await scene(page))?.frameIndex).toBe(150);
  await expect
    .poll(async () => {
      const s = await scene(page);
      const figures = s?.figures?.drawn ?? 0;
      // Drawn from the player (some figures again), not still from above.
      return s && figures > 0 && s.cylinders > 0 && s.players === s.cylinders + figures;
    })
    .toBe(true);
  // The cylinders are those without directions, and the figures have no
  // direction marks: none at all.
  expect((await scene(page))?.facings).toBe(0);

  // Chosen in the Players & Ball tab, and Simple by default.
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-players-ball').click();
  await expect(page.locator('#config-player-model-3d-mannequin')).toBeChecked();
  await page.locator('#config-player-model-3d-simple').check();
  await expect.poll(async () => (await scene(page))?.figures).toBeNull();
  await page.locator('#config-player-model-3d-mannequin').check();
  await page.locator('#config-players-ball-default').click();
  await expect(page.locator('#config-player-model-3d-simple')).toBeChecked();
});

test('draws the players as people of their own looks (Human), men and women or one of them', async ({
  page,
}) => {
  // The 22 figures are slow to draw in software (CI).
  test.slow();
  // The shaders' errors (the uniform's lines in three.js's material).
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text());
    }
  });
  // the figure of earlier versions: the Mannequin (docs/plan/2026-12-05-00_figure-motion.md S8)
  await openApp(page, '?view_3d=on&camera_3d=broadcast&player_model_3d=figure&shadows_3d=off');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  await expect.poll(async () => (await scene(page))?.figures?.model).toBe('mannequin');
  await expect.poll(async () => (await scene(page))?.figures?.ready).toBe(true);

  // the Human, men and women mixed: each player its own body, the same
  // for the same player (its team, side and number), in a hairstyle of it
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-players-ball').click();
  await page.locator('#config-player-model-3d-human').check();
  await expect.poll(async () => (await scene(page))?.figures?.model).toBe('human');
  await expect.poll(async () => (await scene(page))?.figures?.drawn).toBe(22);
  const bodies = async () => (await scene(page))?.figures?.bodies.filter((b) => b !== null) ?? [];
  const mixed = await bodies();
  expect(mixed).toHaveLength(22);
  expect(mixed.some((b) => b.body === 0)).toBe(true); // men
  expect(mixed.some((b) => b.body === 1)).toBe(true); // women
  for (const b of mixed) expect(b.hair).not.toBe(0);
  // women only, then men only
  await page.locator('#config-figure-bodies-3d-female').check();
  await expect.poll(async () => (await bodies()).every((b) => b.body === 1)).toBe(true);
  await page.locator('#config-figure-bodies-3d-male').check();
  await expect.poll(async () => (await bodies()).every((b) => b.body === 0)).toBe(true);
  await page.locator('#config-figure-bodies-3d-mixed').check();
  await expect.poll(bodies).toEqual(mixed);
  expect(errors.filter((e) => e.includes('THREE'))).toEqual([]);
});

test('jumps to the viewpoints of the whole pitch with I, Ctrl+I and the tool bar', async ({
  page,
}) => {
  await openApp(page, '?view_3d=on&camera_3d=broadcast');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  const camera = async () => (await scene(page))?.camera;
  // I: the whole pitch from the side, where the free camera starts; free from now on.
  await page.keyboard.press('i');
  await expect(page.locator('#camera-select')).toHaveValue('free');
  await expect(page.locator('#status-message')).toContainText('Viewpoint: Whole Pitch');
  const aspect = await hook(page, (h) => {
    const c = h.field.renderer.canvas;
    return c.clientWidth / c.clientHeight;
  });
  const fit = fitCameraPosition(CAMERA_FOV, aspect).position;
  await expect.poll(async () => (await camera())?.mode).toBe('free');
  const side = (await camera())?.position;
  expect(side?.x).toBeCloseTo(fit.x, 3);
  expect(side?.y).toBeCloseTo(fit.y, 3);
  expect(side?.z).toBeCloseTo(fit.z, 3);
  // It stays: the free camera does not follow the ball.
  await hook(page, (h) => {
    h.showFrame(120);
  });
  await page.waitForTimeout(300);
  expect((await camera())?.position.z).toBeCloseTo(fit.z, 3);

  // Ctrl+I: the next one, from the far side.
  await page.keyboard.press('Control+I');
  await expect(page.locator('#status-message')).toContainText('Far Side');
  await expect.poll(async () => (await camera())?.position.z ?? 0).toBeLessThan(0);

  // The tool bar's list: behind the left goal.
  await page.locator('#camera-select').selectOption('broadcast');
  await page.locator('#viewpoints-button').click();
  await page.locator('#toolbar-viewpoint-left-end').click();
  await expect(page.locator('#camera-select')).toHaveValue('free');
  await expect.poll(async () => (await camera())?.position.x ?? 0).toBeLessThan(-50);

  // Not in 2D: I fits the field there, Ctrl+I only says it is for 3D, and the button is gone.
  await page.locator('#view-3d-button').click();
  await expect.poll(() => kind(page)).toBe('2d');
  await expect(page.locator('#viewpoints-button')).toBeHidden();
  await page.keyboard.press('Control+I');
  await expect(page.locator('#status-message')).toContainText('for the 3D view');
  expect(await kind(page)).toBe('2d');
});

/**
 * 'ok' once the camera looks at `want` (world coordinates, from the same
 * snapshot) from `distance` m away and `elevation`° above; otherwise what it
 * does.
 */
async function closeUp(
  page: Page,
  want: (s: { ball: { x: number; z: number } }) => { x: number; y: number; z: number },
  distance: number,
  elevation: number,
): Promise<string> {
  const s = await scene(page);
  if (!s) {
    return 'no scene';
  }
  const c = s.camera;
  const w = want(s);
  const d = {
    x: c.position.x - c.target.x,
    y: c.position.y - c.target.y,
    z: c.position.z - c.target.z,
  };
  const got = {
    mode: c.mode,
    at: c.target,
    distance: Math.hypot(d.x, d.y, d.z),
    elevation: (Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180) / Math.PI,
  };
  const ok =
    Math.hypot(c.target.x - w.x, c.target.y - w.y, c.target.z - w.z) < 0.02 &&
    Math.abs(got.distance - distance) < 0.02 &&
    Math.abs(got.elevation - elevation) < 0.05 &&
    d.z > 0;
  return ok ? 'ok' : JSON.stringify({ ...got, want: w });
}

test('follows the ball or the selected player close up, Z and X setting the distance', async ({
  page,
}) => {
  await openApp(page, '?view_3d=on&camera_3d=broadcast');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  const ball = (s: { ball: { x: number; z: number } }) => ({ x: s.ball.x, y: 0, z: s.ball.z });

  // The ball on the ground, 12 m away and 20° above by default, after it.
  await page.locator('#camera-select').selectOption('closeup-ball');
  await expect.poll(() => closeUp(page, ball, 12, 20)).toBe('ok');
  await hook(page, (h) => {
    h.showFrame(120);
  });
  await expect.poll(() => closeUp(page, ball, 12, 20)).toBe('ok');

  // The selected player at 1 m, but the ball until one is selected.
  await page.locator('#camera-select').selectOption('closeup-player');
  await expect(page.locator('#status-message')).toContainText('until then, the ball');
  await expect.poll(() => closeUp(page, ball, 12, 20)).toBe('ok');
  await page.keyboard.press('5');
  const p = await hook(page, (h) => {
    const q = (
      h.field as unknown as {
        gameStore: { frame(i: number): { players: { x: number; y: number }[] } };
      }
    ).gameStore.frame(h.field.frameIndex).players[4];
    return { x: q?.x ?? NaN, y: 1, z: q?.y ?? NaN };
  });
  await expect.poll(() => closeUp(page, () => p, 12, 20)).toBe('ok');
  // The numbers there would be 60 px high and more; at most twice the 2D
  // player font (9 pt: 12 px) on the screen.
  await expect.poll(async () => (await scene(page))?.largestNumber).toBeCloseTo(24, 1);

  // X: 1.5 times as far, kept as the setting, still the close-up camera (W14).
  await page.keyboard.press('x');
  await expect(page.locator('#status-message')).toContainText('Close-up distance: 18.0 m');
  await expect(page.locator('#camera-select')).toHaveValue('closeup-player');
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-camera').click();
  const field = page.locator('#config-closeup-distance-3d');
  await expect(field).toHaveValue('18');
  const farther = 18;
  await expect.poll(() => closeUp(page, () => p, farther, 20)).toBe('ok');
  await expect(page.locator('label[for="config-closeup-distance-3d"]')).toHaveAttribute(
    'title',
    /Range: 3–60 m/,
  );

  // The elevation, brought into its range (5–85°).
  const elevation = page.locator('#config-closeup-elevation-3d');
  await elevation.fill('90');
  await elevation.press('Enter');
  await expect(elevation).toHaveValue('85');
  await expect.poll(() => closeUp(page, () => p, farther, 85)).toBe('ok');

  // Back to the defaults with the Camera tab's Default.
  await page.locator('#config-camera-default').click();
  await expect(field).toHaveValue('12');
  await expect(elevation).toHaveValue('20');
  await expect.poll(() => closeUp(page, () => p, 12, 20)).toBe('ok');
});

test('plays the figures from the log: fouls, and the same pose however a frame is reached', async ({
  page,
}) => {
  // The 22 figures are slow to draw in software (CI): from the free camera,
  // which does not glide after a jump or a step, each is drawn once.
  test.slow();
  await openApp(page, '?view_3d=on&camera_3d=free&player_model_3d=mannequin&shadows_3d=off');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  await expect.poll(async () => (await scene(page))?.figures?.ready).toBe(true);
  const figures = async (frame: number) => {
    await page.evaluate((f) => {
      (window as unknown as { rcssmonitorWeb: Hook }).rcssmonitorWeb.showFrame(f);
    }, frame);
    await expect.poll(async () => (await scene(page))?.frameIndex).toBe(frame);
    // The draw after the frame's.
    await page.waitForTimeout(100);
    return (await scene(page))?.figures;
  };

  // In cycle 151 the right 5 tackles the left 10 with a foul: the tackler
  // slides in from the frame before (the moment) and gets up as it goes on,
  // as rcssserver does not hold it; the fouled player falls after the
  // tackler slid in, a cycle after the moment, and is down while held
  // (foul_cycles, 5). As rcssmonitor 20 (docs/plan/2026-12-05-00_figure-motion.md 4.2).
  expect(await figures(150)).toMatchObject({ tackles: 1, fouled: 0 });
  expect(await figures(151)).toMatchObject({ tackles: 1, fouled: 1 });
  // Drawn again and again (as while a camera glides after a step), the
  // heads, the tackler and the fouled player stay as they are: the turns
  // over the clips are not put on top of the last ones.
  const once = (await scene(page))?.figures;
  await page.evaluate(() => {
    for (let i = 0; i < 5; ++i) {
      (window as unknown as { rcssmonitorWeb: { renderNow(): void } }).rcssmonitorWeb.renderNow();
    }
  });
  const again = (await scene(page))?.figures;
  expect(again?.heads).toEqual(once?.heads);
  expect(again?.knees).toEqual(once?.knees);
  expect(await figures(152)).toMatchObject({ tackles: 0, fouled: 1 });
  expect(await figures(157)).toMatchObject({ tackles: 0, fouled: 0 });

  // Stepping on and back, or jumping away and back, draws the same.
  const knees = (await figures(100))?.knees;
  expect(knees?.filter((k) => k !== null)).toHaveLength(22);
  for (let i = 0; i < 3; ++i) {
    await page.keyboard.press('ArrowRight');
  }
  await expect.poll(async () => (await scene(page))?.frameIndex).toBe(103);
  const on = (await scene(page))?.figures?.knees;
  expect(on).not.toEqual(knees); // they walked on
  for (let i = 0; i < 3; ++i) {
    await page.keyboard.press('ArrowLeft');
  }
  await expect.poll(async () => (await scene(page))?.frameIndex).toBe(100);
  await expect.poll(async () => (await scene(page))?.figures?.knees).toEqual(knees);
  expect((await figures(130))?.knees).not.toEqual(knees);
  expect((await figures(100))?.knees).toEqual(knees);
});

test('draws the shadows of the sun: simple, detailed or none, but not from the top camera', async ({
  page,
}) => {
  // Simple by default (the unit tests); the other tests turn them off (openApp).
  // The on of an earlier version is the simple ones.
  await openApp(page, '?view_3d=on&camera_3d=broadcast&shadows_3d=on');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  const shadows = async () => (await scene(page))?.shadows;
  // Simple: a soft ellipse under each of the 22 players, longer than wide, no map.
  await expect
    .poll(async () => {
      const s = await shadows();
      return s && { mode: s.mode, cast: s.cast, blobs: s.blobs };
    })
    .toEqual({ mode: 'simple', cast: false, blobs: 22 });
  const blob = (await shadows())?.firstBlob;
  expect(blob?.length).toBeGreaterThan(2 * (blob?.width ?? 0));
  // From above, they would crowd the view.
  await page.locator('#camera-select').selectOption('top');
  await expect.poll(async () => (await shadows())?.blobs).toBe(0);
  await page.locator('#camera-select').selectOption('closeup-ball');
  await expect.poll(async () => (await shadows())?.blobs).toBe(22);

  // Detailed in the 3D tab: one map of 4096 (or 2048) pixels square; or none.
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-3d').click();
  await expect(page.locator('#config-shadows-3d-simple')).toBeChecked();
  await expect(page.locator('label:has(#config-shadows-3d-simple)')).toHaveAttribute(
    'title',
    /soft ellipse/,
  );
  await expect(
    page.locator('#config-tab-3d-page label.config-label', { hasText: 'Shadows:' }),
  ).toHaveAttribute('title', /sun/);
  await page.locator('#config-shadows-3d-detailed').check();
  await expect
    .poll(async () => {
      const s = await shadows();
      return s && { cast: s.cast, blobs: s.blobs };
    })
    .toEqual({ cast: true, blobs: 0 });
  expect([2048, 4096]).toContain((await shadows())?.mapSize);
  await page.locator('#camera-select').selectOption('top');
  await expect.poll(async () => (await shadows())?.cast).toBe(false);
  await page.locator('#camera-select').selectOption('closeup-ball');
  await expect.poll(async () => (await shadows())?.cast).toBe(true);
  await page.locator('#config-shadows-3d-off').check();
  await expect
    .poll(async () => {
      const s = await shadows();
      return s && { cast: s.cast, blobs: s.blobs };
    })
    .toEqual({ cast: false, blobs: 0 });
  // The Default: simple again.
  await page.locator('#config-3d-default').click();
  await expect(page.locator('#config-shadows-3d-simple')).toBeChecked();
  await expect.poll(async () => (await shadows())?.blobs).toBe(22);
});

test('draws the cylinders where they are the first time after the figures', async ({ page }) => {
  // With the figures and the shadows, the cylinders were sent to the GPU
  // only in the shadow pass; the first frame from above, without one, drew
  // them as they were made: all at the field's center.
  await openApp(
    page,
    '?view_3d=on&camera_3d=broadcast&player_model_3d=mannequin&shadows_3d=detailed',
  );
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  await expect.poll(async () => (await scene(page))?.figures?.ready).toBe(true);
  await hook(page, (h) => {
    h.showFrame(80); // nobody within 6 m of the center
  });
  await expect.poll(async () => (await scene(page))?.figures?.drawn).toBe(22);
  const changed = await page.evaluate(() => {
    const h = window.rcssmonitorWeb as {
      renderNow(): void;
      field: {
        renderer: {
          setCameraMode(m: string): void;
          fieldToScreen(x: number, y: number): { x: number; y: number } | null;
          renderer: { getContext(): WebGL2RenderingContext; domElement: HTMLCanvasElement };
        };
      };
    };
    const r = h.field.renderer;
    const c = r.renderer.domElement;
    const gl = r.renderer.getContext();
    const around = () => {
      const at = r.fieldToScreen(0, 0) ?? { x: 0, y: 0 };
      const k = c.width / c.clientWidth;
      const n = Math.round(30 * k);
      const px = new Uint8Array(n * n * 4);
      gl.readPixels(
        Math.round(at.x * k - n / 2),
        Math.round(c.height - at.y * k - n / 2),
        n,
        n,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        px,
      );
      return px;
    };
    // Switched and drawn in one go: the first frame from above, then the next.
    r.setCameraMode('top');
    h.renderNow();
    const first = around();
    h.renderNow();
    const next = around();
    let n = 0;
    for (let i = 0; i < first.length; i += 4) {
      const d =
        Math.abs((first[i] ?? 0) - (next[i] ?? 0)) +
        Math.abs((first[i + 1] ?? 0) - (next[i + 1] ?? 0)) +
        Math.abs((first[i + 2] ?? 0) - (next[i + 2] ?? 0));
      n += d > 30 ? 1 : 0;
    }
    return n;
  });
  expect(changed).toBeLessThan(5);
});

test('shows the mowed stripes, the sky, the stands and a rolling ball, each of which can be hidden', async ({
  page,
}) => {
  // The shaders' errors (the realistic grass's lines in three.js's material).
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text());
    }
  });
  await openApp(page, '?view_3d=on&camera_3d=closeup-ball&shadows_3d=off');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  const scenery = async () => (await scene(page))?.scenery;
  await expect
    .poll(scenery)
    .toEqual({ grass: 'stripes', sky: true, stands: true, ballPattern: true });
  // The four stands: along both touch lines and behind both goals.
  expect((await scene(page))?.stands).toEqual([0, 1, 2, 3]);

  // The ball rolls along its path, and is turned the same at a frame however it is reached.
  const turn = async (frame: number) => {
    await page.evaluate((f) => {
      (window as unknown as { rcssmonitorWeb: Hook }).rcssmonitorWeb.showFrame(f);
    }, frame);
    await expect.poll(async () => (await scene(page))?.frameIndex).toBe(frame);
    return (await scene(page))?.ballTurn;
  };
  const at40 = await turn(40);
  expect(await turn(45)).not.toEqual(at40);
  expect(await turn(40)).toEqual(at40);

  // Each in the 3D tab, the ball's pattern in the Players & Ball tab; their
  // Defaults show them again.
  await page.keyboard.press('Control+v');
  const uncheck = async (ids: string[]) => {
    for (const id of ids) {
      const box = page.locator(`#config-${id}-3d`);
      await expect(box).toBeChecked();
      await expect(page.locator(`label:has(#config-${id}-3d)`)).toHaveAttribute('title', /./);
      await box.uncheck();
    }
  };
  await page.locator('#config-tab-3d').click();
  // The grass: realistic, drawn by the ground's shader with its lines; or plain.
  await expect(page.locator('#config-grass-3d-stripes')).toBeChecked();
  await expect(page.locator('label:has(#config-grass-3d-realistic)')).toHaveAttribute(
    'title',
    /worn/,
  );
  await page.locator('#config-grass-3d-realistic').check();
  await expect.poll(async () => (await scenery())?.grass).toBe('realistic');
  await hook(page, (h) => {
    h.renderNow();
  });
  expect((await scene(page))?.drawCalls).toBeGreaterThan(0);
  expect(errors.filter((e) => e.includes('THREE'))).toEqual([]);
  await page.locator('#config-grass-3d-plain').check();
  await uncheck(['sky', 'stands']);
  await page.locator('#config-tab-players-ball').click();
  await uncheck(['ball-pattern']);
  await expect
    .poll(scenery)
    .toEqual({ grass: 'plain', sky: false, stands: false, ballPattern: false });
  expect((await scene(page))?.stands).toEqual([]);
  // Plain, the ball shows no turn.
  await expect.poll(async () => (await scene(page))?.ballTurn).toEqual([0, 0, 0, 1]);
  await page.locator('#config-players-ball-default').click();
  await expect
    .poll(scenery)
    .toEqual({ grass: 'plain', sky: false, stands: false, ballPattern: true });
  await page.locator('#config-tab-3d').click();
  await page.locator('#config-3d-default').click();
  await expect
    .poll(scenery)
    .toEqual({ grass: 'stripes', sky: true, stands: true, ballPattern: true });
});

test('does not draw the stand that the camera is inside', async ({ page }) => {
  // A close-up camera far and low near a touch line: 50 m from the ball at
  // the center, 5 degrees up, is 4.4 m high and 49.8 m out, under the rows
  // of the near stand (from 41.5 m out).
  await openApp(
    page,
    '?view_3d=on&camera_3d=closeup-ball&closeup_distance_3d=50&closeup_elevation_3d=5',
  );
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  await cameraStill(page);
  await hook(page, (h) => {
    h.renderNow();
  });
  expect((await scene(page))?.stands).toEqual([0, 2, 3]);
  // Higher, above the rows: all four.
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-camera').click();
  await page.locator('#config-closeup-elevation-3d').fill('20');
  await page.locator('#config-closeup-elevation-3d').press('Enter');
  await cameraStill(page);
  await expect.poll(async () => (await scene(page))?.stands).toEqual([0, 1, 2, 3]);
});

test('rings the ball on the ground and draws its trail, as set in the Players & Ball tab', async ({
  page,
}) => {
  await openApp(page, '?view_3d=on&camera_3d=broadcast&shadows_3d=off');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  await hook(page, (h) => {
    h.showFrame(45); // the ball on its way
  });
  await expect.poll(async () => (await scene(page))?.frameIndex).toBe(45);
  // By default a ring of 0.7 m, its line at least 2 pixels wide from afar,
  // and a trail through the last 5 cycles (the 6 frames, back to frame 40).
  await expect
    .poll(async () => {
      const s = await scene(page);
      return s && { ring: s.ballRing.visible, radius: s.ballRing.radius, trail: s.ballTrail };
    })
    .toEqual({ ring: true, radius: 0.7, trail: 6 });
  expect((await scene(page))?.ballRing.width).toBeGreaterThan(0.06);

  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-players-ball').click();
  for (const id of ['ring', 'trail']) {
    await expect(page.locator(`label:has(#config-ball-${id}-3d)`)).toHaveAttribute('title', /./);
  }
  const radius = page.locator('#config-ball-ring-radius-3d');
  await expect(page.locator('label[for="config-ball-ring-radius-3d"]')).toHaveAttribute(
    'title',
    /Range: 0.1–5 m/,
  );
  await radius.fill('2');
  await radius.press('Enter');
  await expect.poll(async () => (await scene(page))?.ballRing.radius).toBe(2);
  const cycles = page.locator('#config-ball-trail-cycles-3d');
  await cycles.fill('8');
  await cycles.press('Enter');
  await expect.poll(async () => (await scene(page))?.ballTrail).toBe(9);
  await page.locator('#config-ball-ring-3d').uncheck();
  await page.locator('#config-ball-trail-3d').uncheck();
  await expect
    .poll(async () => {
      const s = await scene(page);
      return s && [s.ballRing.visible, s.ballTrail];
    })
    .toEqual([false, 0]);
  await page.locator('#config-players-ball-default').click();
  await expect(radius).toHaveValue('0.7');
  await expect(cycles).toHaveValue('5');
  await expect.poll(async () => (await scene(page))?.ballTrail).toBe(6);
});

test('flies the ball in the air in log replay, as set in the Players & Ball tab', async ({
  page,
}) => {
  // docs/plan/2026-12-03-01_ball-flight-live-delay.md 4.1, W7.
  await openApp(page, '?view_3d=on&camera_3d=broadcast&ball_flight_3d=on');
  await wait3d(page);
  await loadLog(page, 'json-sample.rcg.gz');
  // A long ball from the ground at frame 98 to a foot at 111, kicked on
  // from there (a volley, 0.38 m up) to 130, near its top at 116 (1.78 m
  // with the real ball; the sample has 12 kicks lofted).
  const r = 0.085;
  const at = async (index: number) => {
    await page.evaluate(`window.rcssmonitorWeb.showFrame(${index})`);
    await expect.poll(async () => (await scene(page))?.frameIndex).toBe(index);
    return scene(page);
  };
  let s = await at(116);
  expect(s?.ballFlight).toEqual({ on: true, active: true, lofted: 12, grounded: 0 });
  expect(s?.ball.y).toBeCloseTo(1.78 + r, 1);
  const top = s?.ball.y ?? 0;
  // The shadow on the ground under it, fainter the higher; the trail through
  // the ball's centers in the air.
  expect([s?.shadow.x, s?.shadow.y, s?.shadow.z]).toEqual([s?.ball.x, 0.03, s?.ball.z]);
  expect(s?.shadowOpacity).toBeCloseTo(0.45 / (1 + (top - r) / 4), 3);
  expect(s?.ballTrailTop).toBeGreaterThan(r + 1.5);
  // On the ground where the first is kicked, in the air at the volley.
  s = await at(98);
  expect(s?.ball.y).toBeCloseTo(r, 5);
  expect(s?.shadowOpacity).toBeCloseTo(0.45, 5);
  s = await at(111);
  expect(s?.ball.y).toBeCloseTo(0.38 + r, 1);
  // The same height however the frame is reached: stepped, or from afar.
  await at(115);
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await scene(page))?.frameIndex).toBe(116);
  expect((await scene(page))?.ball.y).toBe(top);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await scene(page))?.frameIndex).toBe(116);
  expect((await scene(page))?.ball.y).toBe(top);
  await at(10);
  s = await at(116);
  expect(s?.ball.y).toBe(top);

  // The Flight check in the Players & Ball tab, after Pattern as in
  // rcssmonitor: off, the ball on the ground.
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-players-ball').click();
  const flight = page.locator('#config-ball-flight-3d');
  await expect(page.locator('label:has(#config-ball-flight-3d)')).toHaveAttribute(
    'title',
    /In log replay, the ball flies in the air/,
  );
  await expect(flight).toBeChecked();
  await flight.uncheck();
  // The setting at once, the ball drawn on the ground at the next drawing
  // (later in software rendering): wait for what is drawn.
  await expect
    .poll(async () => {
      const q = await scene(page);
      return q && { on: q.ballFlight.on, active: q.ballFlight.active };
    })
    .toEqual({ on: false, active: false });
  s = await scene(page);
  expect(s?.ball.y).toBeCloseTo(r, 5);
  expect(s?.ballTrailTop).toBeCloseTo(r, 5);
  // On again, and off by the tab's Default.
  await flight.check();
  await expect.poll(async () => (await scene(page))?.ball.y).toBe(top);
  await expect(page.locator('#config-players-ball-default')).toHaveAttribute(
    'title',
    /Ball Pattern On, Flight Off, Size/,
  );
  await page.locator('#config-players-ball-default').click();
  await expect(flight).not.toBeChecked();
  await expect.poll(async () => (await scene(page))?.ball.y).toBeCloseTo(r, 5);
});
