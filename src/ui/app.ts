// The application window: menu bar, tool bar, field view and status bar,
// the dialogs, and the wiring between the log loader, the live connection,
// the log player, the view and the settings (rcssmonitor src/main_window.cpp).
import type { GameStore } from '../core/game-store';
import { formatBytes } from '../core/number-format';
import { fetchLog, HttpError, isMixedContent, logNameFromUrl, parseLogUrl } from '../io/fetch-log';
import { describeFormat } from '../io/format';
import { LiveClient, type LiveState } from '../io/live/client';
import { createLogSource } from '../io/log-sources/sources';
import { loadLogFile, type LoadedLog } from '../io/log-loader';
import {
  connectionFromUrl,
  loadConnection,
  saveConnection,
  type ConnectionSettings,
} from '../options/connection';
import { LocalListingCache } from '../options/log-list-cache';
import { loadLogSources, saveLogSources } from '../options/log-sources';
import {
  DEFAULT_APP_SETTINGS,
  closeupOptions,
  playerCameraOptions,
  SettingsStore,
  type AppSettings,
} from '../options/settings';
import { LIVE_DELAY, liveDelayFrames, liveTime, waitingLive } from '../playback/live-delay';
import { Playback } from '../playback/playback';
import {
  CAMERA_LABELS,
  CAMERA_MODES,
  nextCameraMode,
  nextViewpoint,
  VIEWPOINT_LABELS,
  VIEWPOINTS,
  type CameraMode,
  type Viewpoint,
} from '../view/render3d/cameras';
import { LiveClock, positionAt, type FramePosition } from '../view/render3d/interpolate';
import type { Render3D } from '../view/render3d/render3d';
import { ViewState, ZOOM_RATIO } from '../view/view-state';
import {
  ColorScheme,
  UI_COLOR_SCHEME_LABELS,
  UI_COLOR_SCHEME_TIPS,
  UI_COLOR_SCHEMES,
  type UiColorScheme,
} from './color-scheme';
import { ContextMenu, type MenuItem } from './context-menu';
import { ConfigDialog } from './dialogs/config-dialog';
import { showConnectDialog } from './dialogs/connect-dialog';
import { showErrorDialog } from './dialogs/error-dialog';
import { createShortcutDialog, showAboutDialog } from './dialogs/help-dialogs';
import { LogBrowserDialog } from './dialogs/log-browser-dialog';
import { showOpenUrlDialog } from './dialogs/open-url-dialog';
import type { Panel } from './dialogs/panel';
import { PlayerTypeDialog } from './dialogs/player-type-dialog';
import { FieldView } from './field-view';
import { MenuBar } from './menubar';
import { Referee } from './referee';
import {
  CTRL_LABEL,
  handleMonitorKey,
  handlePlayerKey,
  handleViewKey,
  handleWindowKey,
} from './shortcuts';
import { StatusBar, type StatusLink } from './statusbar';
import { Toolbar } from './toolbar';

const TITLE = 'rcssmonitor-web';
/** The title of rcssmonitor's message box of a URL that cannot be opened. */
const URL_ERROR_TITLE = 'Open Game Log from URL';

export class App {
  readonly view = new ViewState();
  readonly playback = new Playback();
  readonly field: FieldView;
  readonly live: LiveClient;
  readonly referee: Referee;
  readonly status = new StatusBar();
  /** Window and log player settings; the view settings are in `view`. */
  readonly settings: AppSettings = { ...DEFAULT_APP_SETTINGS };
  readonly config: ConfigDialog;
  readonly playerTypes: PlayerTypeDialog;
  /** File > Browse Game Logs, made when it is shown first (as rcssmonitor's). */
  private logBrowser: LogBrowserDialog | null = null;
  private readonly shortcuts: Panel;
  private readonly settingsStore: SettingsStore;
  private readonly root: HTMLElement;
  private readonly menubar: MenuBar;
  private readonly toolbar: Toolbar;
  private readonly fileInput: HTMLInputElement;
  private readonly menu = new ContextMenu();
  /** The color scheme of the page (View > UI Color Scheme). */
  private readonly colorScheme = new ColorScheme();
  private connection: ConnectionSettings = loadConnection();
  private dialogOpen = false;
  /** A log is being read or parsed. */
  private loading = false;
  /** The download of a log from a URL, until its parsing starts. */
  private download: AbortController | null = null;
  /** The log URL opened last, offered again by Open Game Log from URL. */
  private logUrl = '';
  private storeRevision = -1;
  private playerTypeCount = 0;
  private wheelDelta = 0;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  /** The 3D renderer, loaded the first time it is shown. */
  private render3d: Promise<Render3D> | null = null;
  /**
   * The smooth edges of the settings when the 3D renderer last took them
   * (null before it is made), to tell a change in the status bar.
   */
  private smoothEdgesSeen: boolean | null = null;
  /** When the newest frame arrived (performance.now()), for the live 3D view. */
  private lastFrameAt = 0;
  private lastFrameCount = 0;
  /** The time the live 3D view is drawn at, and when it was drawn last (null: not live). */
  private readonly liveClock = new LiveClock();
  private lastLiveDraw: number | null = null;
  /** The time of the screen frame being drawn (requestAnimationFrame's), null before the first. */
  private tickAt: number | null = null;
  /**
   * The connection ended while live and delayed: the frames behind are
   * drawn to the end, then live mode ends
   * (docs/plan/2026-12-03-01_ball-flight-live-delay.md S11).
   */
  private drainingLive = false;

  constructor(root: HTMLElement) {
    this.root = root;
    this.field = new FieldView(this.view);
    this.live = new LiveClient({
      state: (s) => this.liveStateChanged(s),
      game: (store) => this.liveGame(store),
      message: (text, timeout) => this.status.showMessage(text, timeout),
    });
    this.referee = new Referee(
      this.live,
      this.status,
      root,
      () => this.store?.frame(this.playback.index),
      () =>
        this.playback.delayedLive
          ? { seconds: this.settings.liveDelaySeconds, newest: this.store?.lastFrame }
          : null,
    );

    const p = this.playback;
    this.toolbar = new Toolbar({
      open: () => this.fileInput.click(),
      connect: () => void this.connectTo(),
      disconnect: () => this.disconnect(),
      kickOff: () => this.referee.kickOff(),
      live: () => this.goLive(),
      toggleLiveDelay: () => this.toggleLiveDelay(),
      togglePlay: () => p.togglePlay(),
      stepBackward: () => p.stepBackward(),
      stepForward: () => p.stepForward(),
      decelerate: () => p.decelerate(),
      accelerate: () => p.accelerate(),
      previousScore: () => p.goToPreviousScore(),
      nextScore: () => p.goToNextScore(),
      toggleLoop: () => {
        p.loop = !p.loop;
        this.settings.autoLoop = p.loop;
        this.settingsChanged();
        this.updateToolbar();
      },
      toggle3d: () => void this.toggle3d(),
      setCamera: (mode) => this.setCamera(mode),
      showViewpoints: (anchor) => {
        const r = anchor.getBoundingClientRect();
        this.menu.show(this.viewpointItems('toolbar'), r.left, r.bottom);
      },
      seek: (i) => p.goToIndex(i),
      goToCycle: (c) => p.goToCycle(c),
    });
    // The tool bar's icons have the colors of the scheme shown.
    this.toolbar.setScheme(this.colorScheme.scheme);
    this.colorScheme.onChange = (scheme) => this.toolbar.setScheme(scheme);

    this.fileInput = document.createElement('input');
    Object.assign(this.fileInput, {
      type: 'file',
      id: 'rcg-file',
      accept: '.rcg,.gz',
      hidden: true,
    });
    this.fileInput.addEventListener('change', () => {
      const file = this.fileInput.files?.[0];
      this.fileInput.value = '';
      if (file) {
        void this.open(file);
      }
    });

    this.menubar = new MenuBar([
      { id: 'file', label: 'File', items: () => this.fileMenu() },
      { id: 'monitor', label: 'Monitor', items: () => this.monitorMenu() },
      { id: 'referee', label: 'Referee', items: () => this.referee.menuBarItems() },
      { id: 'view', label: 'View', items: () => this.viewMenu() },
      { id: 'help', label: 'Help', items: () => this.helpMenu() },
    ]);

    root.append(
      this.menubar.element,
      this.toolbar.element,
      this.fileInput,
      this.field.element,
      this.status.element,
    );
    this.config = new ConfigDialog(root, {
      view: this.view,
      app: this.settings,
      applyCanvasSize: () => {
        this.applyCanvasSize();
        this.settingsChanged();
      },
      applyView3d: () => {
        this.applyView3d();
        this.settingsChanged();
      },
      applyLiveDelay: () => {
        this.applyLiveDelay();
        this.settingsChanged();
      },
    });
    this.playerTypes = new PlayerTypeDialog(root, () => this.store);
    this.shortcuts = createShortcutDialog(root);
    this.settingsStore = new SettingsStore({
      options: this.view.options,
      colors: this.view.colors,
      fonts: this.view.fonts,
      app: this.settings,
    });
    this.view.onChange(() => this.settingsChanged());

    this.status.setText(
      'Open a game log (.rcg / .rcg.gz) with the open button, Ctrl+O or by dropping it here, ' +
        'or connect to rcssserver (server::ws_port).',
    );

    p.onChange(() => {
      this.field.setFrameIndex(p.index);
      this.updateToolbar();
    });
    this.field.onTick = (now) => this.tick(now);
    this.field.position = () => this.scenePosition();
    this.field.animate = () => this.playback.playing || this.playback.live;
    this.field.live = () => this.playback.live;
    this.field.delayedLive = () => this.playback.delayedLive;
    this.field.onPointerField = (pos) => {
      this.status.setMousePos(pos ? `(${pos.x.toFixed(2)}, ${pos.y.toFixed(2)})` : '');
    };
    this.field.element.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const target = this.field.targetAt(e.clientX, e.clientY);
      this.menu.show(this.referee.menuItems(target.point, target.player), e.clientX, e.clientY);
    });

    window.addEventListener('keydown', (e) => this.keydown(e));
    window.addEventListener('pagehide', () => {
      // Say (dispbye), and keep the settings.
      this.live.disconnect();
      this.saveSettings();
    });
    this.field.element.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    this.attachDrop(root);
    this.updateToolbar();
  }

  get store(): GameStore | null {
    return this.playback.store;
  }

  /**
   * Applies the saved settings and the URL parameters (rcssmonitor's
   * command line options), e.g. ?show_view_area=on&connect=1&port=6080, and
   * opens the log (?log=URL) or connects if asked to.
   */
  start(params: URLSearchParams = new URLSearchParams()): void {
    this.settingsStore.load(params);
    this.applyAppSettings();
    this.view.changed();
    const { settings, connect } = connectionFromUrl(this.connection, params);
    this.connection = settings;
    // A log comes first, as a log file on rcssmonitor's command line does.
    const log = params.get('log')?.trim() ?? '';
    if (log !== '') {
      void this.openUrl(log);
    } else if (connect) {
      this.connect(settings, false);
    }
  }

  // ---- settings and the window

  /** Shows the bars, sizes the field and sets up the player from `settings`. */
  private applyAppSettings(): void {
    const s = this.settings;
    this.colorScheme.set(s.uiColorScheme);
    this.menubar.element.hidden = !s.showMenuBar;
    this.toolbar.element.hidden = !s.showToolBar;
    this.status.element.hidden = !s.showStatusBar;
    this.playback.defaultInterval = s.timerInterval;
    this.playback.loop = s.autoLoop;
    this.applyCanvasSize();
    if (s.view3d !== this.is3d) {
      void this.set3d(s.view3d);
    }
    this.applyView3d();
    this.updateToolbar();
  }

  /** Gives the 3D view the settings of the preference dialog's 3D, Players & Ball and Camera tabs. */
  private applyView3d(): void {
    void this.render3d?.then((r) => this.configure3d(r));
  }

  /** The settings of the 3D view's tabs, to the 3D renderer. */
  private configure3d(r: Render3D): void {
    const s = this.settings;
    // The smooth edges stay as the renderer was made with them; a change
    // takes effect the next time the page is opened, told in the status bar
    // (docs/plan/2026-12-06-00_smooth-edges.md D1, D2, S3).
    if (this.smoothEdgesSeen !== null && s.antialias3d !== this.smoothEdgesSeen) {
      const state = `Smooth Edges ${s.antialias3d ? 'On' : 'Off'}`;
      this.status.showMessage(
        s.antialias3d === r.antialias
          ? `${state}: as drawn now`
          : `${state}: from the next time the page is opened`,
        5000,
      );
    }
    this.smoothEdgesSeen = s.antialias3d;
    r.setFps(s.fps3d);
    r.setCloseup(closeupOptions(s));
    r.setPlayerCamera(playerCameraOptions(s));
    r.setGuides({ compass: s.compass3d, minimap: s.minimap3d });
    r.setStadium({ boards: s.boards3d, banners: s.banners3d });
    r.setPlayerModel(s.playerModel3d);
    r.setFigureScale(s.figureScale3d);
    r.setFigureBodies(s.figureBodies3d);
    r.setShadows(s.shadows3d);
    r.setBallSize(s.ballSize3d);
    r.setBallFlight(s.ballFlight3d);
    r.setScenery({
      grass: s.grass3d,
      sky: s.sky3d,
      stands: s.stands3d,
      ballPattern: s.ballPattern3d,
    });
    r.setBallAids({
      ring: s.ballRing3d,
      ringRadius: s.ballRingRadius3d,
      trail: s.ballTrail3d,
      trailCycles: s.ballTrailCycles3d,
    });
  }

  // ---- 2D / 3D

  get is3d(): boolean {
    return this.field.renderer.kind === '3d';
  }

  /** Switches between the 2D and 3D views (D). */
  async toggle3d(): Promise<void> {
    await this.set3d(!this.is3d);
    this.settings.view3d = this.is3d;
    this.settingsChanged();
  }

  /**
   * Shows the 3D view or the 2D view. The 3D renderer and three.js are
   * loaded the first time; without WebGL the view stays 2D.
   */
  async set3d(on: boolean): Promise<void> {
    if (!on) {
      this.field.setRenderer(this.field.render2d);
      this.updateToolbar();
      return;
    }
    this.render3d ??= import('../view/render3d/render3d').then((m) => {
      const r = new m.Render3D({ antialias: this.settings.antialias3d });
      r.setCameraMode(this.settings.camera3d);
      this.configure3d(r);
      // A drag makes the broadcast or goal camera free.
      r.onCameraModeChange = (mode) => {
        this.settings.camera3d = mode;
        this.settingsChanged();
        this.updateToolbar();
      };
      // Z or X with a close-up camera: kept as the setting of the Camera tab.
      r.onCloseupDistanceChange = (distance) => {
        this.settings.closeupDistance3d = distance;
        this.settingsChanged();
        if (this.config.panel.isOpen) {
          this.config.refresh();
        }
        this.status.showMessage(`Close-up distance: ${distance.toFixed(1)} m`, 1500);
      };
      return r;
    });
    try {
      this.field.setRenderer(await this.render3d);
    } catch (e) {
      this.render3d = null;
      this.settings.view3d = false;
      this.status.showMessage(
        `The 3D view is not available: ${e instanceof Error ? e.message : String(e)}`,
        5000,
      );
    }
    this.updateToolbar();
  }

  /** A fixed field size (Canvas Size of the configuration), or the window's. */
  private applyCanvasSize(): void {
    const { canvasWidth: w, canvasHeight: h } = this.settings;
    const fixed = w > 0 && h > 0;
    Object.assign(this.field.element.style, {
      flex: fixed ? 'none' : '',
      width: fixed ? `${w}px` : '',
      height: fixed ? `${h}px` : '',
    });
  }

  private toggleBar(name: 'showMenuBar' | 'showToolBar' | 'showStatusBar'): void {
    this.settings[name] = !this.settings[name];
    this.applyAppSettings();
    this.settingsChanged();
  }

  /** Full screen (F11, Alt+Enter), with the Fullscreen API. */
  toggleFullScreen(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen().catch((e: unknown) => {
        this.status.showMessage(
          `Full screen is not available: ${e instanceof Error ? e.message : String(e)}`,
          5000,
        );
      });
    }
  }

  /** Chooses the color scheme of the page (View > UI Color Scheme), saved at once as rcssmonitor does. */
  setColorScheme(scheme: UiColorScheme): void {
    this.settings.uiColorScheme = scheme;
    this.colorScheme.set(scheme);
    this.saveSettings();
  }

  /** Saves the settings shortly after the last change. */
  private settingsChanged(): void {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveSettings(), 500);
  }

  private saveSettings(): void {
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    this.settingsStore.save();
  }

  /** Chooses the 3D camera (View > 3D Camera, the tool bar, E). */
  setCamera(mode: CameraMode): void {
    this.settings.camera3d = mode;
    this.settingsChanged();
    void this.render3d?.then((r) => r.setCameraMode(mode));
    if (mode === 'player' && !this.view.selected) {
      this.status.showMessage(
        'Select a player (1-9, 0, - for the left team, with Ctrl for the right) to see with its eyes.',
        5000,
      );
    } else if (mode === 'closeup-player' && !this.view.selected) {
      this.status.showMessage(
        'Select a player (1-9, 0, - for the left team, with Ctrl for the right) to follow; ' +
          'until then, the ball.',
        5000,
      );
    }
    this.updateToolbar();
  }

  /** The last viewpoint chosen, for Ctrl+I. */
  private viewpointShown: Viewpoint | null = null;

  /**
   * Puts the free camera at a viewpoint of the whole pitch (View > 3D
   * Camera, the tool bar, I, Ctrl+I): the camera mode becomes free.
   */
  viewFrom(viewpoint: Viewpoint): void {
    if (!this.is3d) {
      this.status.showMessage('The viewpoints are for the 3D view (D).', 3000);
      return;
    }
    this.viewpointShown = viewpoint;
    this.settings.camera3d = 'free';
    this.settingsChanged();
    void this.render3d?.then((r) => r.viewFrom(viewpoint));
    this.status.showMessage(`Viewpoint: ${VIEWPOINT_LABELS[viewpoint]}`, 2000);
    this.updateToolbar();
  }

  /** I (the whole pitch from the side) and Ctrl+I (the next viewpoint) in 3D; 2D fits with I. */
  private keyViewpoint(next: boolean): boolean {
    if (!this.is3d && !next) {
      return false; // I fits the field (handleViewKey)
    }
    // Ctrl+I in 2D only says it is for 3D, rather than leave it to the browser (Firefox's page info).
    this.viewFrom(next ? nextViewpoint(this.viewpointShown) : 'side');
    return true;
  }

  /**
   * Z, X and Ctrl+Z in 3D: the camera nearer or farther by ZOOM_RATIO, as
   * rcssmonitor 20 (docs/plan/2026-12-02-00_desktop-port.md §D, W14); in 2D
   * they zoom the field (handleViewKey).
   */
  private keyZoom(out: boolean): boolean {
    if (!this.is3d) {
      return false;
    }
    void this.render3d?.then((r) => r.zoom(out ? ZOOM_RATIO : 1 / ZOOM_RATIO));
    return true;
  }

  /** The viewpoints as menu items. */
  private viewpointItems(prefix: string): MenuItem[] {
    return VIEWPOINTS.map((vp) => ({
      id: `${prefix}-viewpoint-${vp}`,
      label: VIEWPOINT_LABELS[vp],
      ...(vp === 'side' ? { shortcut: 'I' } : {}),
      disabled: !this.is3d,
      action: () => this.viewFrom(vp),
    }));
  }

  private nextCamera(): void {
    if (this.is3d) {
      this.setCamera(nextCameraMode(this.settings.camera3d));
      this.status.showMessage(`Camera: ${CAMERA_LABELS[this.settings.camera3d]}`, 2000);
    } else {
      this.status.showMessage('The cameras are for the 3D view (D).', 3000);
    }
  }

  /**
   * The frame the 3D view shows and the fraction of the way to the next one.
   * Live, the frame before the newest, moving toward the newest over one
   * simulation step from when it came: one cycle late, but smooth (§4.3).
   * The time drawn goes on by a clock that only leans toward that, so that
   * it does not jump when a frame is seen early or late
   * (docs/plan/2026-12-02-00_desktop-port.md §F, W24). Delayed (Live Delay),
   * the clock's target is the delay behind the newest instead, and the
   * first frame waits until more frames than the delay have come
   * (docs/plan/2026-12-03-01_ball-flight-live-delay.md 4.2, S8, S9).
   */
  private scenePosition(): FramePosition {
    const p = this.playback;
    const store = p.store;
    // The screen frame's time, as the newest frame's: when the frame drawn
    // is shown, not when its drawing (slow in software) gets here.
    const now = this.tickAt ?? performance.now();
    const elapsed = this.lastLiveDraw === null ? 0 : this.stepsSince(this.lastLiveDraw, now);
    if (!store) {
      this.stopLiveClock();
      return { index: 0, alpha: 0 };
    }
    const delay = p.delayedLive ? p.liveDelay : 0;
    if (p.live && waitingLive(store.frameCount, delay)) {
      // Not on toward a target that does not move (rcssmonitor's FieldView3D).
      this.liveClock.reset();
      this.lastLiveDraw = now;
      return positionAt(store.frameCount, 0);
    }
    if (p.live && store.frameCount >= 2) {
      this.lastLiveDraw = now;
      const latest = store.frameCount - 1;
      const target = liveTime(
        store.frameCount,
        this.stepsSince(this.lastFrameAt, now),
        Math.max(LIVE_DELAY, delay),
      );
      // Delayed, not back when the frames come again after a stop (D8).
      return positionAt(
        store.frameCount,
        this.liveClock.advance(target, elapsed, latest, delay === 0),
      );
    }
    this.stopLiveClock();
    return p.position();
  }

  /** Not live: the clock starts again where the frames put it. */
  private stopLiveClock(): void {
    this.liveClock.reset();
    this.lastLiveDraw = null;
  }

  /** The simulation steps (server's simulator_step) from `from` to `now` (ms). */
  private stepsSince(from: number, now: number = this.tickAt ?? performance.now()): number {
    const step = this.store?.serverParam.simulator_step || 100;
    return (now - from) / step;
  }

  /** The frames a live game is drawn behind its newest (Live Delay; 0: off). */
  private liveDelayFrames(): number {
    const s = this.settings;
    return liveDelayFrames(
      s.liveDelay,
      s.liveDelaySeconds,
      this.store?.serverParam.simulator_step ?? 100,
    );
  }

  /**
   * The settings of Live Delay changed: live, the view jumps to where they
   * put it (back by the delay, or on to the newest; rcssmonitor's
   * MainWindow::applyLiveDelay()).
   */
  private applyLiveDelay(): void {
    const p = this.playback;
    p.liveDelay = this.liveDelayFrames();
    p.applyLiveDelay(this.stepsSince(this.lastFrameAt));
    // The 3D view jumps with it, back too (D8).
    this.liveClock.reset();
    this.updateToolbar();
  }

  /** Live Delay on or off from the tool bar or the Monitor menu (MainWindow::toggleLiveDelay). */
  private toggleLiveDelay(): void {
    const s = this.settings;
    s.liveDelay = !s.liveDelay;
    this.applyLiveDelay();
    this.settingsChanged();
    if (this.config.panel.isOpen) {
      this.config.refresh();
    }
    this.status.showMessage(
      s.liveDelay ? `Live delay: ${s.liveDelaySeconds.toFixed(1)} s` : 'Live delay: off',
      3000,
    );
  }

  // ---- menus (MainWindow::createMenus)

  private fileMenu(): MenuItem[] {
    return [
      {
        id: 'file-open',
        label: 'Open Game Log...',
        shortcut: `${CTRL_LABEL}O`,
        action: () => this.fileInput.click(),
      },
      {
        id: 'file-open-url',
        label: 'Open Game Log from URL...',
        action: () => void this.openUrlDialog(),
      },
      {
        id: 'file-browse-logs',
        label: 'Browse Game Logs...',
        shortcut: `${CTRL_LABEL}Shift+B`,
        title:
          'Browse the game logs on GitHub (e.g. those of RoboCup 2026) and on web servers ' +
          '(e.g. archive.robocup.info), and open them.',
        action: () => this.browseLogs(),
      },
    ];
  }

  private monitorMenu(): MenuItem[] {
    const idle = this.live.state === 'idle';
    return [
      {
        id: 'monitor-connect',
        label: 'Connect',
        shortcut: `${CTRL_LABEL}C`,
        title: `Connect to ${this.connection.host}:${this.connection.port}${this.connection.path}`,
        disabled: !idle,
        action: () => this.connect(this.connection),
      },
      {
        id: 'monitor-connect-to',
        label: 'Connect to ...',
        disabled: !idle,
        action: () => void this.connectTo(),
      },
      {
        id: 'monitor-disconnect',
        label: 'Disconnect',
        disabled: idle,
        action: () => this.disconnect(),
      },
      { kind: 'separator' },
      {
        id: 'monitor-live',
        label: 'Live Mode',
        shortcut: `${CTRL_LABEL}L`,
        disabled: this.live.state !== 'connected',
        action: () => this.goLive(),
      },
      {
        // Set at any time, used when live (rcssmonitor's status tip as the tooltip).
        id: 'monitor-live-delay',
        label: 'Live Delay',
        checked: this.settings.liveDelay,
        title:
          `Draw a live game ${this.settings.liveDelaySeconds.toFixed(1)} s behind its newest ` +
          'frame, so that the 3D view knows the touches ahead (the seconds in the settings). ' +
          "The referee's operations reach the server at once.",
        action: () => this.toggleLiveDelay(),
      },
    ];
  }

  private viewMenu(): MenuItem[] {
    const s = this.settings;
    return [
      {
        id: 'view-menu-bar',
        label: 'Menu Bar',
        shortcut: `${CTRL_LABEL}M`,
        checked: s.showMenuBar,
        action: () => this.toggleBar('showMenuBar'),
      },
      {
        id: 'view-tool-bar',
        label: 'Tool Bar',
        checked: s.showToolBar,
        action: () => this.toggleBar('showToolBar'),
      },
      {
        id: 'view-status-bar',
        label: 'Status Bar',
        checked: s.showStatusBar,
        action: () => this.toggleBar('showStatusBar'),
      },
      { kind: 'separator' },
      {
        id: 'view-player-types',
        label: 'Player Type List',
        shortcut: `${CTRL_LABEL}H`,
        checked: this.playerTypes.panel.isOpen,
        action: () => this.playerTypes.panel.toggle(),
      },
      {
        id: 'view-3d',
        label: '3D View',
        shortcut: 'D',
        checked: this.is3d,
        action: () => void this.toggle3d(),
      },
      {
        kind: 'submenu',
        id: 'view-camera',
        label: '3D Camera',
        disabled: !this.is3d,
        title: this.is3d
          ? `E: the next camera; I: the whole pitch; ${CTRL_LABEL}I: the next viewpoint`
          : 'For the 3D view (D)',
        items: [
          ...CAMERA_MODES.map((mode) => ({
            id: `view-camera-${mode}`,
            label: CAMERA_LABELS[mode],
            checked: this.settings.camera3d === mode,
            action: () => this.setCamera(mode),
          })),
          { kind: 'separator' as const },
          ...this.viewpointItems('view'),
        ],
      },
      { kind: 'separator' },
      {
        id: 'view-full-screen',
        label: 'Full Screen',
        shortcut: 'F11',
        checked: document.fullscreenElement !== null,
        action: () => this.toggleFullScreen(),
      },
      {
        kind: 'submenu',
        id: 'view-color-scheme',
        label: 'UI Color Scheme',
        items: UI_COLOR_SCHEMES.map((scheme) => ({
          id: `view-color-scheme-${scheme}`,
          label: UI_COLOR_SCHEME_LABELS[scheme],
          title: UI_COLOR_SCHEME_TIPS[scheme],
          checked: s.uiColorScheme === scheme,
          action: () => this.setColorScheme(scheme),
        })),
      },
      {
        id: 'view-preference',
        label: 'Preference',
        shortcut: `${CTRL_LABEL}V`,
        checked: this.config.panel.isOpen,
        action: () => this.config.panel.toggle(),
      },
    ];
  }

  private helpMenu(): MenuItem[] {
    return [
      { id: 'help-about', label: 'About', action: () => void showAboutDialog(this.root) },
      {
        id: 'help-shortcuts',
        label: 'Shortcut Keys',
        checked: this.shortcuts.isOpen,
        action: () => this.shortcuts.toggle(),
      },
    ];
  }

  /** Opens a log file: Open Game Log, the open button, or a drop. */
  async open(file: File): Promise<void> {
    if (this.loading) {
      return;
    }
    this.cancelDownload();
    await this.parse(file.name, file.arrayBuffer());
  }

  /**
   * Opens the log at a URL, relative to the page: Open Game Log from URL, or
   * ?log= at start-up. A download gives way to the next log or connection.
   */
  async openUrl(text: string): Promise<void> {
    if (this.loading) {
      return;
    }
    this.cancelDownload();
    this.logUrl = text.trim();
    let url: URL;
    try {
      url = parseLogUrl(text, location.href);
    } catch (error) {
      this.status.clearMessage();
      this.loadFailed(URL_ERROR_TITLE, `Cannot open the log: ${errorMessage(error)}`);
      return;
    }
    const name = logNameFromUrl(url);
    const download = new AbortController();
    this.download = download;
    this.showProgress(`Downloading ${name}…`);
    let buffer: ArrayBuffer;
    try {
      buffer = await fetchLog(url, {
        signal: download.signal,
        progress: (received, total) => {
          if (download.signal.aborted) {
            // A piece read before the abort: the status bar is the next one's.
            return;
          }
          const p = this.status.progress;
          if (total !== undefined && received <= total) {
            p.value = received / total;
            this.status.setText(`Downloading ${name}… ${Math.round(p.value * 100)}%`);
          } else {
            p.removeAttribute('value');
            this.status.setText(`Downloading ${name}… ${formatBytes(received)}`);
          }
        },
      });
    } catch (error) {
      if (!download.signal.aborted) {
        this.download = null;
        this.status.progress.hidden = true;
        this.downloadFailed(name, url, error);
      }
      return;
    }
    if (download.signal.aborted) {
      return;
    }
    this.download = null;
    await this.parse(name, buffer);
  }

  /** File > Open Game Log from URL: asks for the URL. */
  async openUrlDialog(): Promise<void> {
    if (this.dialogOpen) {
      return;
    }
    this.dialogOpen = true;
    try {
      const url = await showOpenUrlDialog(this.root, this.logUrl);
      if (url) {
        void this.openUrl(url);
      }
    } finally {
      this.dialogOpen = false;
    }
  }

  /**
   * File > Browse Game Logs (Ctrl+Shift+B): the dialog of the sources kept
   * (the defaults at first), made once; a log chosen in it opens from its
   * URL, and the sources added and removed are kept.
   */
  browseLogs(): void {
    if (!this.logBrowser) {
      const cache = new LocalListingCache();
      const dialog = new LogBrowserDialog(this.root, {
        open: (url) => void this.openUrl(url),
        createSource: (text) => createLogSource(text, { cache }),
        sourcesChanged: (texts) => saveLogSources(texts),
      });
      dialog.setSources(loadLogSources());
      this.logBrowser = dialog;
    }
    this.logBrowser.panel.show();
  }

  /** Stops a download: another log or a connection takes over. */
  private cancelDownload(): void {
    if (this.download) {
      this.download.abort();
      this.download = null;
      this.status.progress.hidden = true;
      this.status.setText('');
    }
  }

  /**
   * Tells why a download failed. When the page may not read the URL, it
   * offers the URL in a new tab, to save the file and open it from disk.
   */
  private downloadFailed(name: string, url: URL, error: unknown): void {
    if (error instanceof HttpError) {
      this.loadFailed(URL_ERROR_TITLE, `${name}: ${error.message}`, url.href);
      return;
    }
    // The browser does not tell a refusal (CORS) from a network failure.
    const reason = isMixedContent(url, location.href)
      ? 'a page served over https may not read http:// URLs'
      : 'the server may not let other sites read it, or it cannot be reached';
    this.loadFailed(
      URL_ERROR_TITLE,
      `Cannot read ${name}: ${reason}. Download it and open the file.`,
      url.href,
      { text: 'Download', href: url.href, title: `Open ${url.href} in a new tab` },
      errorMessage(error),
    );
  }

  /**
   * Tells that a log cannot be opened (docs/plan/2026-12-02-00_desktop-port.md
   * §G): in the status bar, which keeps it (U36), and in an error dialog,
   * as rcssmonitor's message box (U35, S23). `url` (the log's) and
   * `reason` go to the status bar's tip; the dialog shows the URL under
   * the text, and the link too (U37).
   */
  private loadFailed(title: string, text: string, url = '', link?: StatusLink, reason = ''): void {
    this.status.setText(text, [url, reason].filter((s) => s !== '').join('\n'), link);
    void showErrorDialog(this.root, title, text, {
      ...(url ? { detail: url } : {}),
      ...(link ? { link } : {}),
    });
  }

  /** Shows the progress bar from 0 with a text. */
  private showProgress(text: string): void {
    this.status.progress.hidden = false;
    this.status.progress.value = 0;
    this.status.clearMessage();
    this.status.setText(text);
  }

  /** Parses a log in the Worker and shows it. */
  private async parse(name: string, data: ArrayBuffer | Promise<ArrayBuffer>): Promise<void> {
    // rcssmonitor disconnects before opening a log.
    this.disconnect();
    this.loading = true;
    this.showProgress(`Reading ${name}…`);
    try {
      const log = await loadLogFile(await data, {
        progress: (phase, fraction, store) => {
          this.status.progress.value = fraction;
          this.status.setText(
            phase === 'decompress'
              ? `Decompressing ${name}… ${Math.round(fraction * 100)}%`
              : `Parsing ${name}… cycle ${store.lastFrame?.time ?? 0}`,
          );
        },
      });
      this.setStore(log.store);
      document.title = `${name} - ${TITLE}`;
      this.status.setText(
        `${name}: ${summaryLine(log)}`,
        log.warnings.map((w) => `line ${w.line}: ${w.message}`).join('\n'),
      );
    } catch (error) {
      // rcssmonitor's title of the message box ("Failed to read ...").
      this.loadFailed('Error', `${name}: ${errorMessage(error)}`);
    } finally {
      this.loading = false;
      this.status.progress.hidden = true;
    }
  }

  /** Shows a game from its first frame with the whole field (MainWindow::openGameLogFile). */
  setStore(store: GameStore | null): void {
    this.view.fitToScreen();
    this.field.setStore(store);
    this.storeRevision = store?.revision ?? -1;
    this.playback.setStore(store);
    this.updatePlayerTypes();
  }

  /** Updates the player type list if it is open and the types changed. */
  private updatePlayerTypes(): void {
    const count = this.store?.playerTypes.length ?? 0;
    if (this.playerTypes.panel.isOpen && count !== this.playerTypeCount) {
      this.playerTypes.update();
    }
    this.playerTypeCount = count;
  }

  /** Connects with the settings; saves them if asked to. */
  connect(settings: ConnectionSettings, save = true): void {
    this.cancelDownload();
    this.connection = settings;
    if (save) {
      saveConnection(settings);
    }
    this.live.autoReconnect = settings.autoReconnect;
    this.live.reconnectWait = settings.reconnectWait;
    this.live.connect(settings);
  }

  /** Connect to ...: asks where (MainWindow::connectMonitorTo). */
  async connectTo(): Promise<void> {
    if (this.dialogOpen) {
      return;
    }
    this.dialogOpen = true;
    try {
      const settings = await showConnectDialog(this.root, this.connection);
      if (settings) {
        this.connect(settings);
      }
    } finally {
      this.dialogOpen = false;
    }
  }

  disconnect(): void {
    if (this.live.state !== 'idle') {
      this.live.disconnect();
      this.status.showMessage('Disconnected.', 3000);
    }
  }

  /**
   * Live mode (Ctrl+L): only while connected, as in rcssmonitor. To the
   * newest frame, or, with Live Delay, the delay behind it.
   */
  private goLive(): void {
    if (this.live.state === 'connected') {
      this.drainingLive = false;
      this.playback.liveDelay = this.liveDelayFrames();
      this.playback.setLive(this.stepsSince(this.lastFrameAt));
      // The 3D view jumps with it, back too (D8).
      this.liveClock.reset();
    }
  }

  /** A connection was accepted: show its game, following the newest frame. */
  private liveGame(store: GameStore): void {
    this.status.setText(`Live game from ${this.live.url}`);
    document.title = `${this.live.url} - ${TITLE}`;
    this.setStore(store);
    this.drainingLive = false;
    this.playback.liveDelay = this.liveDelayFrames();
    this.playback.setLive();
  }

  private liveStateChanged(state: LiveState): void {
    this.status.setConnection(state, this.live.url);
    if (state !== 'connected' && this.playback.live) {
      if (this.playback.delayedLive) {
        // The frames behind drawn to the end first (S11, as rcssmonitor).
        this.drainingLive = true;
      } else {
        // No more frames: the game stays to look at, like a log.
        this.playback.stop();
      }
    }
    this.updateToolbar();
  }

  private tick(now: number): void {
    this.tickAt = now;
    const p = this.playback;
    const store = p.store;
    if (store && store.frameCount !== this.lastFrameCount) {
      this.lastFrameCount = store.frameCount;
      this.lastFrameAt = now;
    }
    if (store && store.revision !== this.storeRevision) {
      this.storeRevision = store.revision;
      p.framesAdded();
      this.updateToolbar();
      this.updatePlayerTypes();
    }
    // Live and delayed: on toward the delay behind the newest frame, at the
    // screen's frames (rcssmonitor's 25 ms timer; S7).
    p.liveDelay = this.liveDelayFrames();
    p.followLive(this.stepsSince(this.lastFrameAt, now));
    if (this.drainingLive && (!p.live || p.index >= p.frameCount - 1)) {
      // Drawn to the end after the connection ended: the game stays to look at.
      this.drainingLive = false;
      if (p.live) {
        p.stop();
      }
    }
    p.tick(now);
  }

  private updateToolbar(): void {
    const p = this.playback;
    this.toolbar.update({
      frameCount: p.frameCount,
      index: p.index,
      frame: p.store?.frame(p.index),
      playing: p.playing,
      interval: p.interval,
      loop: p.loop,
      live: p.live,
      liveDelay: this.settings.liveDelay,
      liveDelaySeconds: this.settings.liveDelaySeconds,
      delayedLive: p.delayedLive,
      connection: this.live.state,
      view3d: this.is3d,
      camera: this.settings.camera3d,
    });
  }

  private keydown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (target instanceof HTMLInputElement && target.type !== 'range') {
      return;
    }
    // Keys in an open dialog or a menu belong to them.
    if (target?.closest('dialog[open], .context-menu') || this.menu.isOpen || this.menubar.isOpen) {
      return;
    }
    // Let a focused button take Space and Enter.
    if (target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) {
      return;
    }
    const windowKeys = {
      open: () => this.fileInput.click(),
      browseLogs: () => this.browseLogs(),
      toggle3d: () => void this.toggle3d(),
      nextCamera: () => this.nextCamera(),
      viewpoint: (next: boolean) => this.keyViewpoint(next),
      zoom: (out: boolean) => this.keyZoom(out),
      toggleMenuBar: () => this.toggleBar('showMenuBar'),
      playerTypes: () => this.playerTypes.panel.toggle(),
      preference: () => this.config.panel.toggle(),
      fullScreen: () => this.toggleFullScreen(),
    };
    const monitor = {
      // Connect (Ctrl+C): to the last server, without asking. Like the
      // action in rcssmonitor, it does nothing while connected.
      connect: () => {
        if (this.live.state === 'idle') {
          this.connect(this.connection);
        }
      },
      live: () => this.goLive(),
      kickOff: () => this.referee.kickOff(),
    };
    if (
      handleWindowKey(windowKeys, e) ||
      handleMonitorKey(monitor, e) ||
      handlePlayerKey(this.playback, e) ||
      handleViewKey(this.view, e)
    ) {
      e.preventDefault();
    }
  }

  /**
   * The wheel steps frames: down is forward (MainWindow::wheelEvent); in 3D
   * too, as rcssmonitor 20 (Z, X and the middle button zoom the camera).
   */
  private wheel(e: WheelEvent): void {
    if (!this.store) {
      return;
    }
    e.preventDefault();
    if (e.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) {
      this.step(e.deltaY);
      return;
    }
    // Touch pads send many small pixel deltas: step once per 50 pixels.
    this.wheelDelta += e.deltaY;
    while (Math.abs(this.wheelDelta) >= 50) {
      this.step(this.wheelDelta);
      this.wheelDelta -= Math.sign(this.wheelDelta) * 50;
    }
  }

  private step(delta: number): void {
    if (delta > 0) {
      this.playback.stepForward();
    } else if (delta < 0) {
      this.playback.stepBackward();
    }
  }

  private attachDrop(root: HTMLElement): void {
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files') ?? false;
    let depth = 0;
    root.addEventListener('dragenter', (e) => {
      if (hasFiles(e)) {
        ++depth;
        root.classList.add('drop-target');
      }
    });
    root.addEventListener('dragleave', () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        root.classList.remove('drop-target');
      }
    });
    root.addEventListener('dragover', (e) => {
      if (hasFiles(e)) {
        e.preventDefault();
        if (e.dataTransfer) {
          e.dataTransfer.dropEffect = 'copy';
        }
      }
    });
    root.addEventListener('drop', (e) => {
      depth = 0;
      root.classList.remove('drop-target');
      const file = e.dataTransfer?.files[0];
      if (file) {
        e.preventDefault();
        void this.open(file);
      }
    });
  }
}

function summaryLine({ store, result: r }: LoadedLog): string {
  const first = store.frame(0);
  const last = store.lastFrame;
  const [l, rt] = last?.teams ?? [];
  const warnings = r.warnings > 0 ? `, ${r.warnings} warnings` : '';
  return (
    `${describeFormat(r.info.format)}${r.info.gzip ? ' (gzip)' : ''}, ` +
    `${store.frameCount.toLocaleString('en')} frames, ` +
    `cycles ${first?.time ?? 0}-${last?.time ?? 0}, ` +
    `${l?.name || '(no name)'} ${l?.score ?? 0}-${rt?.score ?? 0} ${rt?.name || '(no name)'}` +
    warnings
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
