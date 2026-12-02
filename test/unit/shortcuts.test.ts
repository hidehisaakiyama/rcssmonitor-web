import { describe, expect, it } from 'vitest';
import { Playback } from '../../src/playback/playback';
import {
  handleMonitorKey,
  handlePlayerKey,
  handleViewKey,
  handleWindowKey,
  keyLabel,
  SHORTCUTS,
  type KeySpec,
} from '../../src/ui/shortcuts';
import { ViewState } from '../../src/view/view-state';

const noop = () => {};

/** True if one of the handlers uses the key. */
function handled(k: KeySpec): boolean {
  const e = {
    key: k.key,
    ctrlKey: k.ctrl ?? false,
    metaKey: false,
    altKey: k.alt ?? false,
    shiftKey: false,
  } as KeyboardEvent;
  const actions = {
    open: noop,
    toggle3d: noop,
    nextCamera: noop,
    // As in 3D: I and Ctrl+I are the viewpoints, Z, X and Ctrl+Z the camera's zoom.
    viewpoint: () => true,
    zoom: () => true,
    toggleMenuBar: noop,
    playerTypes: noop,
    preference: noop,
    fullScreen: noop,
    connect: noop,
    live: noop,
    kickOff: noop,
  };
  return (
    handleWindowKey(actions, e) ||
    handleMonitorKey(actions, e) ||
    handlePlayerKey(new Playback(), e) ||
    handleViewKey(new ViewState(), e)
  );
}

const id = (k: KeySpec) => `${k.ctrl ? 'C-' : ''}${k.alt ? 'A-' : ''}${k.key.toLowerCase()}`;

describe('the shortcut list', () => {
  const listed = new Set(SHORTCUTS.flatMap((s) => s.keys.map(id)));

  it('lists only keys that work', () => {
    for (const s of SHORTCUTS) {
      for (const k of s.keys) {
        expect(handled(k), keyLabel(k)).toBe(true);
      }
    }
  });

  it('lists every key that works', () => {
    const names = [
      ...'abcdefghijklmnopqrstuvwxyz0123456789-',
      ' ',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End',
      'Enter',
      'F11',
      'Escape',
    ];
    for (const key of names) {
      for (const mods of [{}, { ctrl: true }, { alt: true }]) {
        const k: KeySpec = { key, ...mods };
        expect(listed.has(id(k)), keyLabel(k)).toBe(handled(k));
      }
    }
  });

  it('zooms the 3D camera with Z, X and Ctrl+Z, else the field (W14)', () => {
    const zooms: boolean[] = [];
    const key = (k: string, ctrl = false) =>
      ({ key: k, ctrlKey: ctrl, metaKey: false, altKey: false, shiftKey: false }) as KeyboardEvent;
    const actions = (in3d: boolean) => ({
      open: noop,
      toggle3d: noop,
      nextCamera: noop,
      viewpoint: () => in3d,
      zoom: (out: boolean) => {
        if (in3d) {
          zooms.push(out);
        }
        return in3d;
      },
      toggleMenuBar: noop,
      playerTypes: noop,
      preference: noop,
      fullScreen: noop,
    });
    for (const [k, ctrl] of [
      ['z', false],
      ['x', false],
      ['z', true],
      ['Z', false],
    ] as const) {
      expect(handleWindowKey(actions(true), key(k, ctrl))).toBe(true);
    }
    // Nearer with Z, farther with X and Ctrl+Z.
    expect(zooms).toEqual([false, true, true, false]);
    // In 2D, the view's zoom.
    const view = new ViewState();
    const before = view.fieldScale;
    expect(handleWindowKey(actions(false), key('z'))).toBe(false);
    expect(handleViewKey(view, key('z'))).toBe(true);
    expect(view.fieldScale).toBeGreaterThan(before);
  });

  it('names the keys', () => {
    expect(keyLabel({ key: 'o', ctrl: true })).toBe('Ctrl+O');
    expect(keyLabel({ key: 'Enter', alt: true })).toBe('Alt+Enter');
    expect(keyLabel({ key: 'ArrowUp', ctrl: true })).toBe('Ctrl+↑');
    expect(keyLabel({ key: ' ' })).toBe('Space');
  });
});
