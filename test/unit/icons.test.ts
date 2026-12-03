// The tool bar's icons and the page's color scheme
// (docs/plan/2026-12-02-00_desktop-port.md §E, W1, W3).
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_APP_SETTINGS,
  defaultTargets,
  SettingsStore,
  settingsFromUrl,
  snapshot,
} from '../../src/options/settings';
import { effectiveScheme, UI_COLOR_SCHEMES } from '../../src/ui/color-scheme';
import { ICON_NAMES, ICON_PALETTE, iconColors, iconSource, iconSvg } from '../../src/ui/icons';

const LIGHT = new Set(ICON_PALETTE.map(([, light]) => light));
const DARK = new Set(ICON_PALETTE.map(([, , dark]) => dark));

describe('the tool bar icons', () => {
  it("have rcssmonitor's, the live delay's for later, and the 3D view's and the viewpoints'", () => {
    expect(ICON_NAMES).toEqual(
      expect.arrayContaining([
        'open',
        'connect',
        'disconnect',
        'kickOff',
        'live',
        'liveDelay',
        'play',
        'stop',
        'stepBackward',
        'stepForward',
        'decelerate',
        'accelerate',
        'previousScore',
        'nextScore',
        'loop',
        'view3d',
        'viewpoints',
      ]),
    );
    expect(ICON_NAMES).toHaveLength(17);
  });

  it("use only the light colors of rcssmonitor's palette, as its SVG files must", () => {
    for (const name of ICON_NAMES) {
      const colors = iconColors(iconSource(name));
      expect(colors.length, name).toBeGreaterThan(0);
      for (const c of colors) {
        expect(LIGHT.has(c), `${name}: ${c}`).toBe(true);
      }
    }
  });

  it('are drawn in the light colors, or with each replaced by its dark one', () => {
    for (const name of ICON_NAMES) {
      const light = iconSvg(name, 'light');
      const dark = iconSvg(name, 'dark');
      expect(light).toContain(iconSource(name));
      expect(light).toMatch(/^<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"/);
      for (const c of iconColors(dark)) {
        expect(DARK.has(c), `${name}: ${c}`).toBe(true);
      }
      // Only the colors differ.
      expect(dark.replace(/#[0-9a-f]{6}/g, '#')).toBe(light.replace(/#[0-9a-f]{6}/g, '#'));
    }
    // palette.txt's pairs, e.g. the lines, the paper and the red of LIVE.
    expect(iconSvg('play', 'dark')).toContain('fill="#e0e0e0"');
    expect(iconSvg('kickOff', 'dark')).toContain('fill="#505050"');
    expect(iconSvg('live', 'dark')).toContain('fill="#ef5345"');
    // The field's lines stay white.
    expect(iconSvg('viewpoints', 'dark')).toContain('fill="#f8f8f8"');
  });

  it('have each light color once in the palette, so that the dark one is certain', () => {
    const lights = ICON_PALETTE.map(([, light]) => light);
    expect(new Set(lights).size).toBe(lights.length);
    for (const [role, light, dark] of ICON_PALETTE) {
      expect(light, role).toMatch(/^#[0-9a-f]{6}$/);
      expect(dark, role).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe("the page's color scheme", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("follows the system's, or the one chosen", () => {
    expect(UI_COLOR_SCHEMES).toEqual(['system', 'light', 'dark']);
    expect(effectiveScheme('system', false)).toBe('light');
    expect(effectiveScheme('system', true)).toBe('dark');
    expect(effectiveScheme('light', true)).toBe('light');
    expect(effectiveScheme('dark', false)).toBe('dark');
  });

  it("is rcssmonitor's ui_color_scheme, the system's by default, saved and loaded", () => {
    expect(DEFAULT_APP_SETTINGS.uiColorScheme).toBe('system');
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    });
    const t = defaultTargets();
    const store = new SettingsStore(t);
    store.load();
    t.app.uiColorScheme = 'dark';
    store.save();
    expect(JSON.parse(data.get('rcssmonitor-web.settings') ?? '{}')).toMatchObject({
      ui_color_scheme: 'dark',
    });
    const u = defaultTargets();
    new SettingsStore(u).load();
    expect(u.app.uiColorScheme).toBe('dark');
    expect(snapshot(u)).toEqual(snapshot(t));
    // From the URL (rcssmonitor's --ui-color-scheme), only the three.
    expect(settingsFromUrl(new URLSearchParams('ui-color-scheme=light'))).toEqual({
      ui_color_scheme: 'light',
    });
    expect(settingsFromUrl(new URLSearchParams('ui_color_scheme=blue'))).toEqual({});
  });
});
