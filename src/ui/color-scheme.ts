// The color scheme of the menus, the tool bar, the dialogs and the status
// bar (rcssmonitor's ui_color_scheme, View > UI Color Scheme): the system's
// or one chosen. The field (2D and 3D) keeps its own colors.
// (docs/plan/2026-12-02-00_desktop-port.md §E, W3)
//
// index.html gives each color as light-dark(light, dark), so the page
// follows the CSS color-scheme of the root: "light dark" (the system's),
// or the one chosen through its data-theme attribute. The tool bar's icons
// are SVG with fixed colors, so it is told the scheme in use (icons.ts).
import type { Scheme } from './icons';

export const UI_COLOR_SCHEMES = ['system', 'light', 'dark'] as const;
export type UiColorScheme = (typeof UI_COLOR_SCHEMES)[number];

export const UI_COLOR_SCHEME_LABELS: Readonly<Record<UiColorScheme, string>> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

/** rcssmonitor's status tips. */
export const UI_COLOR_SCHEME_TIPS: Readonly<Record<UiColorScheme, string>> = {
  system:
    'Use the color scheme of the system for the menus, the tool bar, the dialogs and the status bar.',
  light: 'Use the light color scheme for the menus, the tool bar, the dialogs and the status bar.',
  dark: 'Use the dark color scheme for the menus, the tool bar, the dialogs and the status bar.',
};

/** The scheme shown for a setting, when the system's is dark or not. */
export function effectiveScheme(setting: UiColorScheme, systemDark: boolean): Scheme {
  return setting === 'system' ? (systemDark ? 'dark' : 'light') : setting;
}

/**
 * Applies the setting to the page and tells when the scheme shown changes,
 * also when the system's changes while it is followed.
 */
export class ColorScheme {
  private setting: UiColorScheme = 'system';
  private shown: Scheme;
  private readonly media: MediaQueryList | null;

  /** Called when the scheme shown changes. */
  onChange: ((scheme: Scheme) => void) | null = null;

  constructor(private readonly root: HTMLElement = document.documentElement) {
    this.media = window.matchMedia?.('(prefers-color-scheme: dark)') ?? null;
    this.shown = this.compute();
    this.media?.addEventListener('change', () => this.update());
  }

  /** The scheme shown now. */
  get scheme(): Scheme {
    return this.shown;
  }

  set(setting: UiColorScheme): void {
    this.setting = setting;
    if (setting === 'system') {
      delete this.root.dataset['theme'];
    } else {
      this.root.dataset['theme'] = setting;
    }
    this.update();
  }

  private compute(): Scheme {
    return effectiveScheme(this.setting, this.media?.matches ?? false);
  }

  private update(): void {
    const scheme = this.compute();
    if (scheme !== this.shown) {
      this.shown = scheme;
      this.onChange?.(scheme);
    }
  }
}
