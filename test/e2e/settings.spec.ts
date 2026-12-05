import { expect, test, type Page } from '@playwright/test';
import type { AppSettings } from '../../src/options/settings';
import type { ViewState } from '../../src/view/view-state';
import { loadLog, openApp, requireBuild } from './helpers';

// Phase 5: the menu bar, the preference, player type, shortcut and about
// dialogs, the window toggles and the saved settings.
requireBuild();

const app = (page: Page) =>
  page.evaluate(() => {
    const a = (window.rcssmonitorWeb as { app: { view: ViewState; settings: AppSettings } }).app;
    return {
      options: a.view.options,
      colors: a.view.colors,
      fonts: a.view.fonts,
      selectType: a.view.selectType,
      selected: a.view.selected,
      settings: a.settings,
    };
  });

test('opens the menus with the mouse and the keyboard', async ({ page }) => {
  await openApp(page);
  await page.locator('#menu-file').click();
  await expect(page.locator('#menu-file-list')).toBeVisible();
  await expect(page.locator('#file-open')).toContainText('Ctrl+O');
  // With a menu open, the mouse over another title opens that one.
  await page.locator('#menu-monitor').hover();
  await expect(page.locator('#menu-monitor-list')).toBeVisible();
  await expect(page.locator('#menu-file-list')).toHaveCount(0);
  await expect(page.locator('#monitor-disconnect')).toBeDisabled();
  await expect(page.locator('#monitor-live')).toBeDisabled();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#monitor-connect')).toBeFocused();
  // Right and Left move along the menu bar, also through a menu without enabled items.
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#menu-referee-list')).toBeVisible();
  await expect(page.locator('#referee-kick-off')).toBeDisabled();
  await expect(page.locator('#referee-change-playmode')).toBeDisabled();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#view-menu-bar')).toBeFocused();
  await expect(page.locator('#view-menu-bar')).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#menu-monitor-list')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu-monitor-list')).toHaveCount(0);
  // A second click on the title closes its menu.
  await page.locator('#menu-help').click();
  await page.locator('#menu-help').click();
  await expect(page.locator('#menu-help-list')).toHaveCount(0);
});

test('shows and hides the bars, and keeps that', async ({ page }) => {
  await openApp(page);
  await page.locator('#menu-view').click();
  await page.locator('#view-tool-bar').click();
  await expect(page.locator('.toolbar')).toBeHidden();
  await page.locator('#menu-view').click();
  await page.locator('#view-status-bar').click();
  await expect(page.locator('.statusbar')).toBeHidden();
  await page.keyboard.press('Control+m');
  await expect(page.locator('.menubar')).toBeHidden();

  await page.reload();
  await expect(page.locator('.menubar')).toBeHidden();
  await expect(page.locator('.toolbar')).toBeHidden();
  await page.keyboard.press('Control+m');
  await expect(page.locator('.menubar')).toBeVisible();
  await page.locator('#menu-view').click();
  await expect(page.locator('#view-tool-bar')).toHaveAttribute('aria-checked', 'false');
  await page.locator('#view-tool-bar').click();
  await expect(page.locator('.toolbar')).toBeVisible();
});

test('changes the view in the preference dialog and keeps it', async ({ page }) => {
  await openApp(page);
  await loadLog(page, 'json-sample.rcg.gz');
  await page.keyboard.press('Control+v');
  const dialog = page.locator('#config-dialog');
  await expect(dialog).toBeVisible();

  await page.locator('#config-showFlag').check();
  expect((await app(page)).options.showFlag).toBe(true);
  // Keys still work on the field, and the dialog follows them.
  await page.mouse.click(200, 400);
  await page.keyboard.press('n');
  await expect(page.locator('#config-showPlayerNumber')).not.toBeChecked();
  await page.keyboard.press('a');
  await expect(page.locator('#config-select-autoAll')).toBeChecked();
  // Fix keeps the player chosen automatically (rcssmonitor sets Auto right).
  await page.locator('#config-select-fix').check();
  let s = await app(page);
  expect(s.selectType).toBe('fix');
  expect(s.selected).not.toBeNull();
  await page.locator('#config-selected-player').selectOption('Right number: 5');
  expect((await app(page)).selected).toEqual({ side: -1, unum: 5 });

  await page.locator('#config-tab-canvas').click();
  await page.locator('#config-canvas-width').fill('640');
  await page.locator('#config-canvas-height').fill('480');
  await page.locator('#config-canvas-apply').click();
  await expect
    .poll(async () => {
      const box = await page.locator('.field-view').boundingBox();
      return [Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)];
    })
    .toEqual([640, 480]);
  await page.locator('#config-grid-step').fill('10');
  await page.locator('#config-grid-step').press('Enter');

  await page.locator('#config-tab-color').click();
  await page.locator('#config-color-field').fill('#ff0000');
  await page.locator('#config-tab-font').click();
  await page.locator('#config-font-player-size').fill('12');
  await page.locator('#config-font-player-size').press('Enter');
  s = await app(page);
  expect(s.colors.field).toBe('#ff0000');
  expect(s.fonts.player.size).toBe(16); // 12 pt
  expect(s.options.gridStep).toBe(10);

  // The settings are kept.
  await page.reload();
  s = await app(page);
  expect(s.options.showFlag).toBe(true);
  expect(s.options.showPlayerNumber).toBe(false);
  expect(s.options.gridStep).toBe(10);
  expect(s.colors.field).toBe('#ff0000');
  expect(s.fonts.player.size).toBe(16);
  expect(s.settings.canvasWidth).toBe(640);

  // Default and Cancel in the color tab.
  await page.keyboard.press('Control+v');
  await page.locator('#config-tab-color').click();
  await page.locator('#config-color-ball').fill('#00ff00');
  await page.locator('#config-color-cancel').click();
  s = await app(page);
  expect(s.colors.ball).toBe('#ffffff');
  expect(s.colors.field).toBe('#ff0000');
  await page.locator('#config-color-default').click();
  expect((await app(page)).colors.field).toBe('#1fa01f');
  await page.locator('#config-dialog-close').click();
  await expect(dialog).toBeHidden();
});

test("has the 3D view's tabs of rcssmonitor, the details in tooltips", async ({ page }) => {
  await openApp(page);
  await page.keyboard.press('Control+v');
  // All the tab names in sight (rcssmonitor too), in one row.
  const tabs = page.locator('#config-dialog .tab');
  await expect(tabs).toHaveText([
    'Show',
    'Canvas',
    'Color',
    'Font',
    '3D',
    'Players & Ball',
    'Camera',
  ]);
  const bar = await page
    .locator('#config-dialog .tab-bar')
    .evaluate((e) => ({ scroll: e.scrollWidth, client: e.clientWidth }));
  expect(bar.scroll).toBeLessThanOrEqual(bar.client);
  const tops = await tabs.evaluateAll((list) => list.map((e) => e.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(1);

  // The groups of each tab, as rcssmonitor's.
  const legends = (tab: string) => page.locator(`#config-tab-${tab}-page legend`).allTextContents();
  expect(await legends('3d')).toEqual(['Guides', 'Rendering', 'Stadium']);
  expect(await legends('players-ball')).toEqual(['Players', 'Ball']);
  expect(await legends('camera')).toEqual(['Close-up Camera', 'Player Camera', 'Player Sight']);
  await page.locator('#config-tab-3d').click();
  for (const id of [
    'fps-3d',
    'antialias-3d',
    'shadows-3d-detailed',
    'sky-3d',
    'grass-3d-realistic',
  ]) {
    await expect(page.locator(`#config-${id}`)).toBeVisible();
  }
  await expect(page.locator('#config-fps-3d')).not.toBeChecked();
  await expect(page.locator('#config-antialias-3d')).toBeChecked();
  await expect(page.locator('#config-3d-default')).toHaveAttribute(
    'title',
    'Set the defaults: Compass Off, Minimap Off, FPS Off, Smooth Edges On, Shadows Simple, ' +
      'Boards On, Banners On, Stands On, Grass Stripes, Sky On',
  );
  await page.locator('#config-tab-players-ball').click();
  await expect(page.locator('#config-players-ball-default')).toHaveAttribute(
    'title',
    'Set the defaults: Model Simple, Bodies Mixed, Figure Scale 1, Ball Pattern On, Flight Off, ' +
      'Size Real, Ring On (0.7 m), Trail On (5 cycles)',
  );
  // The figures' scale and their credits (docs/plan/2026-12-05-00_figure-motion.md D6, D8):
  // only for the figures.
  const scale = page.locator('#config-figure-scale-3d');
  const credits = page.locator('#config-figure-credits-3d');
  // The bodies: only for the Human (docs/plan/2026-12-05-00_figure-motion.md 4.5).
  const mixed = page.locator('#config-figure-bodies-3d-mixed');
  await expect(scale).toBeDisabled();
  await expect(credits).toBeHidden();
  await expect(mixed).toBeChecked();
  await expect(mixed).toBeDisabled();
  await page.locator('#config-player-model-3d-human').check();
  await expect(mixed).toBeEnabled();
  await expect(credits).toHaveText('Credits: Quaternius (CC0 1.0); Ian Mason (CC BY 4.0)');
  await expect(credits).toHaveAttribute(
    'title',
    /^Universal Base Characters \[Standard\] by Quaternius/,
  );
  await page.locator('#config-figure-bodies-3d-female').check();
  await page.locator('#config-player-model-3d-mannequin').check();
  await expect(mixed).toBeDisabled();
  await expect(scale).toBeEnabled();
  await expect(scale).toHaveValue('1');
  await expect(credits).toHaveText('Credits: Quaternius (CC0 1.0); Ian Mason (CC BY 4.0)');
  await expect(credits).toHaveAttribute(
    'title',
    /Universal Animation Library \[Standard\] by Quaternius.*\n.*\nThe 100STYLE Dataset .* by Ian Mason \(CC BY 4\.0\)\n {2}https:\/\/www\.ianxmason\.com\/100style\/\nUniversal Animation Library 2 \[Standard\] \(the slide and getting up\) by Quaternius \(CC0 1\.0\)\n {2}https:\/\/quaternius\.com\/packs\/universalanimationlibrary2\.html/,
  );
  await expect(page.locator('label[for="config-figure-scale-3d"]')).toHaveAttribute(
    'title',
    /a person's height \(1\.85 m\).*Range: 0\.8–1\.5;/,
  );
  await scale.fill('1.2');
  await scale.press('Enter');
  await expect(scale).toHaveValue('1.2');
  await page.locator('#config-players-ball-default').click();
  await expect(scale).toHaveValue('1');
  await expect(credits).toBeHidden();
  await expect(mixed).toBeChecked();

  // No line below a row (W17): the details are in the tooltips, and a dotted
  // line marks the texts that have one, the check boxes, the radio buttons
  // and the headings too.
  const dialog = page.locator('#config-dialog');
  await page.locator('#config-tab-3d').click();
  await expect(dialog.locator('.panel-note')).toHaveCount(0);
  const dotted = (selector: string) =>
    page.locator(selector).evaluate((e) => getComputedStyle(e).textDecorationStyle);
  expect(await dotted('label:has(#config-fps-3d)')).toBe('dotted');
  expect(await dotted('label:has(#config-compass-3d-all)')).toBe('dotted');
  expect(await dotted('#config-tab-3d-page legend >> nth=0')).toBe('dotted');
  expect(await dotted('label:has(#config-showFlag)')).not.toBe('dotted'); // no tooltip
  await expect(page.locator('label:has(#config-antialias-3d)')).toHaveAttribute(
    'title',
    /Smooth the edges/,
  );
  await expect(page.locator('#config-tab-3d-page legend >> nth=0')).toHaveAttribute(
    'title',
    /whatever the Player Sight/,
  );

  // Descriptions: off with a mouse; on, the tooltips' texts under the items.
  const toggle = page.locator('#config-descriptions');
  await expect(toggle).not.toBeChecked();
  const descriptions = page.locator('#config-tab-3d-page .config-desc');
  await expect(descriptions.first()).toBeHidden();
  await toggle.check();
  await expect(descriptions.first()).toBeVisible();
  await expect(page.locator('#config-tab-3d-page')).toContainText(
    'Smooth Edges: Smooth the edges of the lines and the solids',
  );
  await expect(page.locator('#config-tab-3d-page')).toContainText(
    'All Cameras: Shown with every camera but Top',
  );
  await page.locator('#config-tab-camera').click();
  await expect(page.locator('#config-tab-camera-page')).toContainText(
    'Distance (m): How far the close-up cameras are',
  );
  await toggle.uncheck();
  await expect(page.locator('#config-tab-camera-page .config-desc').first()).toBeHidden();
});

test('shows the descriptions from the start on a touch screen', async ({ page }) => {
  // Nothing can point at an item: CSS hover none.
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window);
    window.matchMedia = (query: string) =>
      query === '(hover: none)'
        ? (Object.defineProperty(Object.create(matchMedia(query)), 'matches', {
            value: true,
          }) as MediaQueryList)
        : matchMedia(query);
  });
  await openApp(page);
  await page.keyboard.press('Control+v');
  await expect(page.locator('#config-descriptions')).toBeChecked();
  await page.locator('#config-tab-players-ball').click();
  await expect(page.locator('#config-tab-players-ball-page')).toContainText(
    'Ring Radius (m): The ring',
  );
});

test('takes settings from the URL without saving them', async ({ page }) => {
  await openApp(page, '?show_flag=on&field_brush=0000ff&show-tool-bar=off&timer_interval=50');
  let s = await app(page);
  expect(s.options.showFlag).toBe(true);
  expect(s.colors.field).toBe('#0000ff');
  await expect(page.locator('.toolbar')).toBeHidden();
  await loadLog(page, 'json-sample.rcg.gz');
  await page.keyboard.press('Space');
  await expect(page.locator('#speed-label')).toHaveText('50 ms');

  await openApp(page);
  s = await app(page);
  expect(s.options.showFlag).toBe(false);
  expect(s.colors.field).toBe('#1fa01f');
  await expect(page.locator('.toolbar')).toBeVisible();
});

test("chooses the page's color scheme, with the icons' colors, and keeps it", async ({ page }) => {
  // The colors shown: the page's background, and the play icon's.
  const colors = () =>
    page.evaluate(() => ({
      theme: document.documentElement.dataset['theme'] ?? null,
      background: getComputedStyle(document.body).backgroundColor,
      icon: document.querySelector('#play-button path')?.getAttribute('fill') ?? null,
    }));
  const light = { background: 'rgb(255, 255, 255)', icon: '#303030' };
  const dark = { background: 'rgb(22, 22, 24)', icon: '#e0e0e0' };
  // The system's by default, also when it changes.
  await page.emulateMedia({ colorScheme: 'dark' });
  await openApp(page);
  await expect.poll(colors).toEqual({ theme: null, ...dark });
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(colors).toEqual({ theme: null, ...light });

  // View > UI Color Scheme: chosen, the system's no longer counts.
  const choose = async (scheme: string) => {
    await page.locator('#menu-view').click();
    await page.locator('#view-color-scheme').hover();
    await page.locator(`#view-color-scheme-${scheme}`).click();
  };
  await choose('dark');
  await expect.poll(colors).toEqual({ theme: 'dark', ...dark });
  // The play button keeps its icon of the scheme when it plays and stops.
  await loadLog(page, 'json-sample.rcg.gz');
  await page.keyboard.press('Space');
  await expect(page.locator('#play-button rect')).toHaveAttribute('fill', '#e0e0e0');
  await page.keyboard.press('Space');
  await expect.poll(colors).toEqual({ theme: 'dark', ...dark });
  // Saved at once (as rcssmonitor), and checked in the menu.
  await page.reload();
  await expect.poll(colors).toEqual({ theme: 'dark', ...dark });
  await page.locator('#menu-view').click();
  await page.locator('#view-color-scheme').hover();
  await expect(page.locator('#view-color-scheme-dark')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#view-color-scheme-dark')).toHaveAttribute(
    'title',
    /dark color scheme/,
  );
  await page.keyboard.press('Escape');
  await choose('light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(colors).toEqual({ theme: 'light', ...light });
  // From the URL, for the session only.
  await openApp(page, '?ui_color_scheme=dark');
  await expect.poll(colors).toEqual({ theme: 'dark', ...dark });
  await openApp(page);
  await expect.poll(colors).toEqual({ theme: 'light', ...light });
});

test('has its own icon in the page, without another file', async ({ page }) => {
  await openApp(page);
  const icon = page.locator('link[rel="icon"]');
  await expect(icon).toHaveAttribute('type', 'image/svg+xml');
  await expect(icon).toHaveAttribute('href', /^data:image\/svg\+xml/);
  // It draws.
  const width = await page.evaluate(async () => {
    const img = new Image();
    img.src = document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href ?? '';
    await img.decode();
    return img.naturalWidth;
  });
  expect(width).toBe(32);
});

test('lists the player types and sorts them', async ({ page }) => {
  await openApp(page);
  await page.keyboard.press('Control+h');
  await expect(page.locator('#player-types-empty')).toBeVisible();
  await loadLog(page, 'json-sample.rcg.gz');
  const rows = page.locator('#player-types tbody tr');
  await expect(rows).toHaveCount(18);
  await expect(page.locator('#player-types-empty')).toBeHidden();
  await expect(rows.first().locator('td').nth(2)).toHaveText('1.000 / 1.050');

  const decay = page.locator('#player-types th').nth(5);
  await decay.locator('button').click();
  await expect(decay).toHaveAttribute('aria-sort', 'ascending');
  await expect(rows.first().locator('td').nth(5)).toHaveText('0.302831');
  await decay.locator('button').click();
  await expect(decay).toHaveAttribute('aria-sort', 'descending');
  await expect(rows.first().locator('td').nth(5)).toHaveText('0.499465');
  await page.locator('#player-types').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#player-type-dialog')).toBeHidden();
});

test('shows the shortcut keys and the version', async ({ page }) => {
  await openApp(page);
  await page.locator('#menu-help').click();
  await page.locator('#help-shortcuts').click();
  const table = page.locator('#shortcut-table');
  await expect(table).toBeVisible();
  await expect(table).toContainText('Ctrl+K');
  await expect(table).toContainText('Send the kick-off command');
  await page.locator('#shortcut-dialog-close').click();

  await page.locator('#menu-help').click();
  await page.locator('#help-about').click();
  await expect(page.locator('#about-version')).toHaveText(/^rcssmonitor-web \d+\.\d+\.\d+/);
  // The credits of the human figures' assets (docs/plan/2026-12-05-00_figure-motion.md D8).
  const credits = page.locator('#about-figure-credits');
  await expect(credits).toContainText(
    'Universal Base Characters [Standard] by Quaternius (CC0 1.0)',
  );
  await expect(credits).toContainText(
    'Universal Animation Library [Standard] by Quaternius (CC0 1.0)',
  );
  await expect(credits).toContainText(
    'The 100STYLE Dataset (Neutral: a cycle each of walking and jogging backward and sideways, ' +
      'cut, looped and thinned to 30 fps) by Ian Mason (CC BY 4.0)',
  );
  await expect(credits).toContainText(
    'Universal Animation Library 2 [Standard] (the slide and getting up) by Quaternius (CC0 1.0)',
  );
  await expect(credits.locator('a')).toHaveCount(4);
  await expect(credits.locator('a').first()).toHaveAttribute(
    'href',
    'https://quaternius.com/packs/universalbasecharacters.html',
  );
  await expect(credits.locator('a').nth(1)).toHaveAttribute(
    'href',
    'https://quaternius.com/packs/universalanimationlibrary.html',
  );
  await expect(credits.locator('a').nth(2)).toHaveAttribute(
    'href',
    'https://www.ianxmason.com/100style/',
  );
  await expect(credits.locator('a').nth(3)).toHaveAttribute(
    'href',
    'https://quaternius.com/packs/universalanimationlibrary2.html',
  );
  await page.locator('#about-dialog-ok').click();
  await expect(page.locator('#about-dialog')).toHaveCount(0);
});

test('goes full screen', async ({ page, browserName }) => {
  await openApp(page);
  test.skip(
    !(await page.evaluate(() => document.fullscreenEnabled)),
    `no Fullscreen API in headless ${browserName}`,
  );
  await page.keyboard.press('F11');
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
  await page.locator('#menu-view').click();
  await expect(page.locator('#view-full-screen')).toHaveAttribute('aria-checked', 'true');
  await page.locator('#view-full-screen').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(false);
});
