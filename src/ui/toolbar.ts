// The log player tool bar (rcssmonitor MainWindow::createToolBars and
// src/log_player_slider.cpp), plus a cycle input that rcssmonitor lacks.
// Until the menu bar comes (Phase 5), it also holds Connect, Disconnect
// and Kick Off from the Monitor and Referee menus.
import type { Frame } from '../core/frame';
import type { LiveState } from '../io/live/client';
import { LIVE_DELAY_SECONDS } from '../playback/live-delay';
import { CAMERA_LABELS, CAMERA_MODES, type CameraMode } from '../view/render3d/cameras';
import { iconSvg, type IconName, type Scheme } from './icons';
import { CTRL_LABEL } from './shortcuts';

export interface ToolbarActions {
  open(): void;
  connect(): void;
  disconnect(): void;
  kickOff(): void;
  live(): void;
  /** Live Delay on or off (the seconds in the settings). */
  toggleLiveDelay(): void;
  togglePlay(): void;
  stepBackward(): void;
  stepForward(): void;
  decelerate(): void;
  accelerate(): void;
  previousScore(): void;
  nextScore(): void;
  toggleLoop(): void;
  toggle3d(): void;
  setCamera(mode: CameraMode): void;
  /** Opens the list of the 3D viewpoints below `anchor`. */
  showViewpoints(anchor: HTMLElement): void;
  seek(index: number): void;
  /** Returns false if the log has no such cycle. */
  goToCycle(cycle: number): boolean;
}

export interface ToolbarState {
  readonly frameCount: number;
  readonly index: number;
  readonly frame: Frame | undefined;
  readonly playing: boolean;
  readonly interval: number;
  readonly loop: boolean;
  readonly live: boolean;
  /** The setting Live Delay, and its seconds. */
  readonly liveDelay: boolean;
  readonly liveDelaySeconds: number;
  /** Live, drawn the seconds behind the newest frame. */
  readonly delayedLive: boolean;
  readonly connection: LiveState;
  readonly view3d: boolean;
  readonly camera: CameraMode;
}

const CTRL = CTRL_LABEL;

/** The Live Delay button's tooltip (rcssmonitor's), e.g. "Live delay (3.0 s)". */
export const liveDelayTitle = (seconds: number) => `Live delay (${seconds.toFixed(1)} s)`;

/** The speed field while live and delayed, e.g. "LIVE -3.0 s". */
export const liveDelayLabel = (seconds: number) => `LIVE -${seconds.toFixed(1)} s`;

/** "1746" or "1746.3" when stopped time advances. */
export function cycleLabel(frame: Frame): string {
  return frame.stime > 0 ? `${frame.time}.${frame.stime}` : String(frame.time);
}

export class Toolbar {
  readonly element: HTMLElement;
  private readonly buttons = new Map<string, HTMLButtonElement>();
  /** Each button's icon (the play button's when not playing). */
  private readonly icons = new Map<string, IconName>();
  /** Whether the play button shows the stop icon. */
  private showsStop = false;
  /** The color scheme the icons are drawn for (color-scheme.ts). */
  private scheme: Scheme = 'light';
  private readonly slider: HTMLInputElement;
  private readonly frameLabel: HTMLSpanElement;
  private readonly cycleInput: HTMLInputElement;
  private readonly speedLabel: HTMLSpanElement;
  private readonly cameraSelect: HTMLSelectElement;

  constructor(private readonly actions: ToolbarActions) {
    const el = (tag: string, cls = '') => {
      const e = document.createElement(tag);
      if (cls) {
        e.className = cls;
      }
      return e;
    };
    this.element = el('header', 'toolbar');
    this.element.setAttribute('role', 'toolbar');
    this.element.setAttribute('aria-label', 'Log player');

    const group = () => {
      const g = el('div', 'toolbar-group');
      this.element.append(g);
      return g;
    };

    let g = group();
    g.append(
      this.button('open', 'open', `Open a game log (${CTRL}O)`, () => actions.open()),
      this.button('connect', 'connect', `Connect to a server... (${CTRL}C: connect again)`, () =>
        actions.connect(),
      ),
      this.button('disconnect', 'disconnect', 'Disconnect', () => actions.disconnect()),
      this.button('kick-off', 'kickOff', `Kick off (${CTRL}K)`, () => actions.kickOff()),
    );

    g = group();
    g.append(
      this.button('live', 'live', `Live mode (${CTRL}L)`, () => actions.live()),
      // Set at any time, used when live (docs/plan/2026-12-03-01_ball-flight-live-delay.md 4.2).
      this.button('live-delay', 'liveDelay', liveDelayTitle(LIVE_DELAY_SECONDS.default), () =>
        actions.toggleLiveDelay(),
      ),
      this.button('play', 'play', 'Play / stop (Space)', () => actions.togglePlay()),
      this.button('step-backward', 'stepBackward', 'One step backward (←)', () =>
        actions.stepBackward(),
      ),
      this.button('step-forward', 'stepForward', 'One step forward (→)', () =>
        actions.stepForward(),
      ),
      this.button('decelerate', 'decelerate', `Slower (${CTRL}↓)`, () => actions.decelerate()),
      this.button('accelerate', 'accelerate', `Faster (${CTRL}↑)`, () => actions.accelerate()),
      this.button('prev-score', 'previousScore', `Previous goal (${CTRL}G)`, () =>
        actions.previousScore(),
      ),
      this.button('next-score', 'nextScore', 'Next goal (G)', () => actions.nextScore()),
      this.button('loop', 'loop', 'Loop playback', () => actions.toggleLoop()),
      this.button('view-3d', 'view3d', '3D view (D)', () => actions.toggle3d()),
    );
    this.cameraSelect = document.createElement('select');
    this.cameraSelect.id = 'camera-select';
    this.cameraSelect.className = 'camera-select';
    this.cameraSelect.title = '3D camera (E: next)';
    this.cameraSelect.setAttribute('aria-label', '3D camera');
    for (const mode of CAMERA_MODES) {
      this.cameraSelect.append(new Option(CAMERA_LABELS[mode], mode));
    }
    this.cameraSelect.addEventListener('change', () => {
      actions.setCamera(this.cameraSelect.value as CameraMode);
      this.cameraSelect.blur(); // the keys go back to the player
    });
    const viewpoints = this.button(
      'viewpoints',
      'viewpoints',
      `Viewpoints of the whole pitch (I: from the side, ${CTRL_LABEL}I: the next)`,
      () => actions.showViewpoints(viewpoints),
    );
    viewpoints.setAttribute('aria-haspopup', 'menu');
    g.append(this.cameraSelect, viewpoints);

    this.slider = document.createElement('input');
    Object.assign(this.slider, {
      type: 'range',
      id: 'frame-slider',
      min: '0',
      max: '0',
      value: '0',
    });
    this.slider.disabled = true;
    this.slider.setAttribute('aria-label', 'Frame');
    this.slider.addEventListener('input', () => actions.seek(Number(this.slider.value)));

    this.frameLabel = el('span', 'frame-label') as HTMLSpanElement;
    this.frameLabel.id = 'frame-label';

    this.cycleInput = document.createElement('input');
    Object.assign(this.cycleInput, {
      type: 'text',
      id: 'cycle-input',
      inputMode: 'numeric',
      placeholder: 'cycle',
      size: 6,
      disabled: true,
    });
    this.cycleInput.setAttribute('aria-label', 'Go to cycle');
    this.cycleInput.title = 'Go to a cycle (Enter)';
    this.cycleInput.addEventListener('keydown', (e) => this.cycleKey(e));

    this.speedLabel = el('span', 'speed-label') as HTMLSpanElement;
    this.speedLabel.id = 'speed-label';
    this.speedLabel.title =
      'Time per frame while playing; live, how far behind the newest frame when delayed';

    const sliderGroup = el('div', 'toolbar-group toolbar-slider');
    sliderGroup.append(this.slider, this.frameLabel);
    this.element.append(sliderGroup);
    g = group();
    g.append(this.cycleInput, this.speedLabel);
  }

  update(s: ToolbarState): void {
    const has = s.frameCount > 0;
    const connected = s.connection === 'connected';
    for (const [name, b] of this.buttons) {
      switch (name) {
        case 'open':
        case 'view-3d':
        case 'live-delay':
          break;
        case 'connect':
          b.disabled = s.connection !== 'idle';
          break;
        case 'disconnect':
          b.disabled = s.connection === 'idle';
          break;
        case 'kick-off':
        case 'live':
          b.disabled = !connected || (name === 'live' && !has);
          break;
        default:
          b.disabled = !has;
      }
    }
    this.slider.disabled = !has;
    this.cycleInput.disabled = !has;
    this.slider.max = String(Math.max(0, s.frameCount - 1));
    this.slider.value = String(s.index);

    const play = this.buttons.get('play');
    play?.setAttribute('aria-pressed', String(s.playing));
    if (play && s.playing !== this.showsStop) {
      // The icon only when it changes: this runs at every frame while
      // playing, and a new icon between the press and the release of the
      // mouse button takes the click away (the press was on the old one).
      this.showsStop = s.playing;
      play.innerHTML = iconSvg(s.playing ? 'stop' : 'play', this.scheme);
    }
    this.buttons.get('loop')?.setAttribute('aria-pressed', String(s.loop));
    this.buttons.get('live')?.setAttribute('aria-pressed', String(s.live));
    const delay = this.buttons.get('live-delay');
    if (delay) {
      delay.setAttribute('aria-pressed', String(s.liveDelay));
      const title = liveDelayTitle(s.liveDelaySeconds);
      if (delay.title !== title) {
        delay.title = title;
        delay.setAttribute('aria-label', title);
      }
    }
    this.buttons.get('view-3d')?.setAttribute('aria-pressed', String(s.view3d));
    this.cameraSelect.hidden = !s.view3d;
    const viewpoints = this.buttons.get('viewpoints');
    if (viewpoints) {
      viewpoints.hidden = !s.view3d;
    }
    this.cameraSelect.value = s.camera;

    this.frameLabel.textContent =
      has && s.frame ? `${cycleLabel(s.frame)} (${s.index + 1} / ${s.frameCount})` : '';
    // Delayed live: how far behind the newest frame (rcssmonitor's interval label).
    this.speedLabel.textContent = !has
      ? ''
      : s.delayedLive
        ? liveDelayLabel(s.liveDelaySeconds)
        : `${s.interval} ms`;
  }

  /** Draws the icons for a color scheme, only when it changes (as the play button's icon). */
  setScheme(scheme: Scheme): void {
    if (scheme === this.scheme) {
      return;
    }
    this.scheme = scheme;
    for (const [id, b] of this.buttons) {
      const icon = id === 'play' && this.showsStop ? 'stop' : this.icons.get(id);
      if (icon) {
        b.innerHTML = iconSvg(icon, scheme);
      }
    }
  }

  private button(
    id: string,
    icon: IconName,
    title: string,
    onClick: () => void,
  ): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = `${id}-button`;
    b.className = 'tool-button';
    b.title = title;
    b.setAttribute('aria-label', title);
    b.innerHTML = iconSvg(icon, this.scheme);
    this.icons.set(id, icon);
    // Keep the keyboard focus where it was, so that Space and the arrow
    // keys keep controlling the player after a click.
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', onClick);
    this.buttons.set(id, b);
    return b;
  }

  private cycleKey(e: KeyboardEvent): void {
    e.stopPropagation();
    if (e.key === 'Escape') {
      this.cycleInput.blur();
      return;
    }
    if (e.key !== 'Enter') {
      return;
    }
    const cycle = Number(this.cycleInput.value.trim());
    if (
      this.cycleInput.value.trim() !== '' &&
      Number.isInteger(cycle) &&
      this.actions.goToCycle(cycle)
    ) {
      this.cycleInput.classList.remove('invalid');
      this.cycleInput.value = '';
      this.cycleInput.blur();
    } else {
      this.cycleInput.classList.add('invalid');
    }
  }
}
