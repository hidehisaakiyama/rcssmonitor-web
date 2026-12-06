// The human figures on full-length game logs (docs/plan/2026-12-05-00_figure-motion.md
// 6): how long the gait table takes to walk a whole game and 22 figures to
// pose, and the steps taken on the spot. The logs are not in the
// repository: put them (or links to them) in test/fixtures/full/ to run this.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readActions } from '../../src/view/render3d/figures/figure-actions';
import { type FigureInstance, localPose } from '../../src/view/render3d/figures/figure-motion';
import { GaitTable, TURN_STEPS_MAX } from '../../src/view/render3d/figures/gait-table';
import { loadBundledMotion } from './figure-assets';
import { fixturePath, loadBytes } from './helpers';

const LOGS = ['1-json.rcg.gz', '202207160432-HELIOS2022_1-vs-CYRUS_0.rcg.gz'];

for (const name of LOGS) {
  const path = fixturePath(`full/${name}`);
  describe.skipIf(!existsSync(path))(`the figures on the full log ${name}`, () => {
    it(
      'walks the game, the steps on the spot going on at most TURN_STEPS_MAX a cycle, and poses 22 figures',
      { timeout: 120_000 },
      async () => {
        const m = await loadBundledMotion();
        const { store } = await loadBytes(new Uint8Array(readFileSync(path)));
        const step = store.serverParam.simulator_step / 1000;
        const started = performance.now();
        const table = new GaitTable(m.strides, step);
        table.update(store);
        const tableMs = performance.now() - started;
        expect(table.frameCount).toBe(store.frameCount);

        // the steps never go back, at most TURN_STEPS_MAX a cycle (the lag may
        // pass half a turn spinning, as rcssmonitor's: the pose takes up to
        // TURN_TWIST_MAX of it)
        let steps = 0;
        let turning = 0;
        for (let k = 0; k < 22; ++k) {
          let before = table.motion(k, 0, true, 0);
          for (let i = 1; i < store.frameCount; ++i) {
            const now = table.motion(k, i, i + 1 < store.frameCount, 0);
            const d = (now.steps ?? 0) - (before.steps ?? 0);
            if (d < 0 || d > TURN_STEPS_MAX + 1e-9) {
              expect.fail(`player ${k} frame ${i}: ${d} steps`);
            }
            if (![now.gait, now.lag, now.turnRate].every((v) => Number.isFinite(v))) {
              expect.fail(`player ${k} frame ${i}: ${JSON.stringify(now)}`);
            }
            if (d > 0) ++turning;
            before = now;
          }
          steps += before.steps ?? 0;
        }
        expect(steps).toBeGreaterThan(0);

        // 22 figures posed (the actions read too), at frames across the game
        const context = {
          catchBanCycle: store.serverParam.catch_ban_cycle,
          goalWidth: 14.02,
          ballRadius: 0.11,
        };
        const frames = 300;
        const poseStarted = performance.now();
        let posed = 0;
        for (let s = 0; s < frames; ++s) {
          const i = Math.floor((s * (store.frameCount - 1)) / frames);
          const frame = store.frame(i);
          if (!frame) continue;
          for (let k = 0; k < 22; ++k) {
            const p = frame.players[k];
            if (!p || p.state === 0) continue;
            const figure: FigureInstance = {
              index: k,
              x: p.x,
              y: p.y,
              body: p.body,
              height: 1.85,
              motion: table.motion(k, i, true, 0.5),
              actions: readActions(store, k, i, true, 0.5, p, context),
            };
            localPose(m, figure, (i + 0.5) * step);
            ++posed;
          }
        }
        const poseMs = (performance.now() - poseStarted) / frames;
        console.log(
          `${name}: the gait table of ${store.frameCount} frames in ${Math.round(tableMs)} ms; ` +
            `${posed} figures posed, ${poseMs.toFixed(2)} ms a frame; ` +
            `${steps.toFixed(1)} steps on the spot by the 22 players (${turning} cycles stepping)`,
        );
        // (generous: a slow machine, the coverage's instrumentation)
        expect(tableMs).toBeLessThan(20_000);
        expect(poseMs).toBeLessThan(50);
      },
    );
  });
}
