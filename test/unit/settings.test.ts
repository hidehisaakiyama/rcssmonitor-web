import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applySettings,
  CAMERA_3D_KEYS,
  DEFAULT_APP_SETTINGS,
  defaultTargets,
  PLAYERS_AND_BALL_3D_KEYS,
  resetCamera3d,
  resetPlayersAndBall3d,
  resetView3d,
  SETTINGS,
  SettingsStore,
  settingsFromUrl,
  snapshot,
  VIEW_3D_KEYS,
  type AppSettings,
} from '../../src/options/settings';
import { DEFAULT_PALETTE } from '../../src/view/palette';

/** A localStorage stand-in for Node. */
function fakeStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe('settings', () => {
  it('use the names of rcssmonitor, each once', () => {
    const keys = SETTINGS.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain('show_player_number');
    expect(keys).toContain('field_brush');
    expect(keys).toContain('score_board_font');
    expect(SETTINGS.filter((s) => s.kind === 'color')).toHaveLength(35);
  });

  it('apply only valid values', () => {
    const t = defaultTargets();
    const applied = applySettings(t, {
      show_flag: true,
      ball_size: 0.5,
      grid_step: -1, // out of range
      ball_vel_cycle: 2.5, // not an integer
      field_brush: '#FF0000',
      line_pen: 'white', // not #rrggbb
      player_font: { family: 'serif', size: 15, bold: false },
      measure_font: { family: '', size: 12, bold: false },
      no_such_setting: 1,
    });
    expect(applied).toEqual(['show_flag', 'ball_size', 'field_brush', 'player_font']);
    expect(t.options.showFlag).toBe(true);
    expect(t.colors.field).toBe('#ff0000');
    expect(t.colors.line).toBe(DEFAULT_PALETTE.line);
    expect(t.fonts.player).toEqual({ family: 'serif', size: 15, bold: false });
  });

  it('read URL parameters like rcssmonitor command line options', () => {
    const params = new URLSearchParams(
      'show-view-area=on&show_flag=0&ball-size=0.2&field_brush=1fa01f&' +
        'score_board_font=DejaVu%20Sans,12,bold&timer_interval=50&bogus=1&connect=1',
    );
    expect(settingsFromUrl(params)).toEqual({
      show_view_area: true,
      show_flag: false,
      ball_size: 0.2,
      field_brush: '#1fa01f',
      score_board_font: { family: 'DejaVu Sans', size: 16, bold: true }, // 12 pt
      timer_interval: 50,
    });
  });
});

describe("the settings of the 3D view's tabs", () => {
  const tabs = [
    ['3D', VIEW_3D_KEYS, resetView3d],
    ['Players & Ball', PLAYERS_AND_BALL_3D_KEYS, resetPlayersAndBall3d],
    ['Camera', CAMERA_3D_KEYS, resetCamera3d],
  ] as const;

  /** Every setting changed from its default. */
  const changed = (): AppSettings => {
    const t = defaultTargets();
    expect(
      applySettings(t, {
        compass_3d: 'all',
        minimap_3d: 'player',
        fps_3d: true,
        antialias_3d: false,
        shadows_3d: false,
        boards_3d: false,
        banners_3d: false,
        stands_3d: false,
        grass_stripes_3d: false,
        sky_3d: false,
        player_model_3d: 'human',
        figure_scale_3d: 1.2,
        figure_bodies_3d: 'female',
        ball_pattern_3d: false,
        ball_flight_3d: true,
        ball_size_3d: 0.5,
        ball_ring_3d: false,
        ball_ring_radius_3d: 2,
        ball_trail_3d: false,
        ball_trail_cycles_3d: 12,
        closeup_distance_3d: 30,
        closeup_elevation_3d: 45,
        player_camera_position: 'eye',
        player_camera_direction: 'body',
        player_camera_motion: 'instant',
        player_camera_fov: 'view',
        player_camera_sight: 'all',
        player_camera_time_constant: 1,
        player_camera_max_turn: 180,
        player_camera_fixed_fov: 60,
        camera_3d: 'top',
        view_3d: true,
      }),
    ).toHaveLength(32);
    return t.app;
  };

  it('are split into the three tabs as in rcssmonitor, each setting in one', () => {
    const all = tabs.flatMap(([, keys]) => keys as readonly (keyof AppSettings)[]);
    expect(new Set(all).size).toBe(all.length);
    const app = changed();
    // Every setting changed above that is not the camera or the 3D view itself is in a tab.
    const inTabs = (Object.keys(app) as (keyof AppSettings)[]).filter(
      (k) => app[k] !== DEFAULT_APP_SETTINGS[k] && k !== 'camera3d' && k !== 'view3d',
    );
    expect([...inTabs].sort()).toEqual([...all].sort());
  });

  it("each go back to the defaults by their tab's Default, the others not", () => {
    for (const [name, keys, reset] of tabs) {
      const app = changed();
      reset(app);
      for (const [other, otherKeys] of tabs) {
        for (const k of otherKeys as readonly (keyof AppSettings)[]) {
          const back = app[k] === DEFAULT_APP_SETTINGS[k];
          expect(back, `${name}'s Default, ${other}: ${k}`).toBe(otherKeys === keys);
        }
      }
      expect([app.camera3d, app.view3d]).toEqual(['top', true]);
    }
  });

  it('have the FPS off, the smooth edges on and the real ball size by default', () => {
    const t = defaultTargets();
    expect([t.app.fps3d, t.app.antialias3d, t.app.ballSize3d]).toEqual([false, true, 0]);
    expect(
      settingsFromUrl(new URLSearchParams('fps-3d=on&antialias_3d=off&ball_size_3d=0.3')),
    ).toEqual({ fps_3d: true, antialias_3d: false, ball_size_3d: 0.3 });
    // The ball's radius within 0–1 m.
    expect(applySettings(t, { ball_size_3d: 1.5 })).toEqual([]);
    expect(applySettings(t, { ball_size_3d: -0.1 })).toEqual([]);
    expect(applySettings(t, { ball_size_3d: 1 })).toEqual(['ball_size_3d']);
    // The 2D view's ball size is its own.
    expect(t.options.ballSize).toBe(0.35);
    expect(snapshot(t)).toMatchObject({ ball_size_3d: 1, ball_size: 0.35 });
  });

  it('draw the human figures life size by default, 0.8 to 1.5 times (figure_scale_3d)', () => {
    const t = defaultTargets();
    expect(t.app.figureScale3d).toBe(1);
    expect(PLAYERS_AND_BALL_3D_KEYS).toContain('figureScale3d');
    expect(settingsFromUrl(new URLSearchParams('figure_scale_3d=1.2'))).toEqual({
      figure_scale_3d: 1.2,
    });
    // outside the range, not taken (rcssmonitor's Options)
    expect(applySettings(t, { figure_scale_3d: 2 })).toEqual([]);
    expect(applySettings(t, { figure_scale_3d: 0.5 })).toEqual([]);
    expect(applySettings(t, { figure_scale_3d: 1.25 })).toEqual(['figure_scale_3d']);
    expect(snapshot(t)).toMatchObject({ figure_scale_3d: 1.25 });
  });

  it('draw the players as the Mannequin or the human bodies (player_model_3d), the figure of before as the Mannequin', () => {
    const t = defaultTargets();
    expect(t.app.playerModel3d).toBe('simple');
    expect(t.app.figureBodies3d).toBe('mixed');
    expect(PLAYERS_AND_BALL_3D_KEYS).toContain('figureBodies3d');
    for (const model of ['simple', 'mannequin', 'human']) {
      expect(settingsFromUrl(new URLSearchParams(`player_model_3d=${model}`))).toEqual({
        player_model_3d: model,
      });
    }
    // the figure of 20.0.0-beta.7 and before, saved or in the URL (S8)
    expect(settingsFromUrl(new URLSearchParams('player_model_3d=figure'))).toEqual({
      player_model_3d: 'mannequin',
    });
    expect(applySettings(t, { player_model_3d: 'figure' })).toEqual(['player_model_3d']);
    expect(t.app.playerModel3d).toBe('mannequin');
    expect(snapshot(t)).toMatchObject({ player_model_3d: 'mannequin' });
    expect(applySettings(t, { player_model_3d: 'robot' })).toEqual([]);
    // the bodies: mixed, male or female
    expect(applySettings(t, { figure_bodies_3d: 'male' })).toEqual(['figure_bodies_3d']);
    expect(applySettings(t, { figure_bodies_3d: 'robots' })).toEqual([]);
    expect(snapshot(t)).toMatchObject({ figure_bodies_3d: 'male' });
  });
});

describe('SettingsStore', () => {
  let storage: ReturnType<typeof fakeStorage>;
  beforeEach(() => {
    storage = fakeStorage();
    vi.stubGlobal('localStorage', storage);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('saves the settings and loads them again', () => {
    const t = defaultTargets();
    const store = new SettingsStore(t);
    store.load();
    t.options.showOffsideLine = true;
    t.colors.ball = '#123456';
    store.save();
    expect(JSON.parse(storage.data.get('rcssmonitor-web.settings') ?? '{}')).toMatchObject({
      show_offside_line: true,
      ball_pen: '#123456',
    });

    const u = defaultTargets();
    new SettingsStore(u).load();
    expect(snapshot(u)).toEqual(snapshot(t));
  });

  it('does not save what the URL set, unless it is changed', () => {
    storage.setItem('rcssmonitor-web.settings', JSON.stringify({ show_flag: false, ball_size: 1 }));
    const t = defaultTargets();
    const store = new SettingsStore(t);
    expect(store.load(new URLSearchParams('show_flag=on&ball_size=2'))).toEqual([
      'show_flag',
      'ball_size',
    ]);
    expect([t.options.showFlag, t.options.ballSize]).toEqual([true, 2]);
    // The user changes the ball size, not the flags.
    t.options.ballSize = 3;
    expect(store.toSave()).toMatchObject({ show_flag: false, ball_size: 3 });
  });

  it('uses the defaults when the storage fails', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    });
    const t = defaultTargets();
    const store = new SettingsStore(t);
    expect(() => store.load()).not.toThrow();
    expect(() => store.save()).not.toThrow();
    expect(snapshot(t)).toEqual(snapshot(defaultTargets()));
  });
});
