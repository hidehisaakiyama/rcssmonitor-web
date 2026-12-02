import { readFileSync } from 'node:fs';
import { expect, test, type Page, type Request } from '@playwright/test';
import { fixture, openApp, requireBuild } from './helpers';

// File > Browse Game Logs (docs/plan/2026-12-03-00_log-browser.md 4.1): the
// page is the single-file build on file://; GitHub's API and raw files are
// answered by page.route() from the fixtures, as GitHub answers for the
// public repository rcsoccersim/RoboCup2026.
requireBuild();

const API = 'https://api.github.com/repos/rcsoccersim/RoboCup2026/git/trees/HEAD?recursive=1';
const RAW = 'https://raw.githubusercontent.com/rcsoccersim/RoboCup2026/HEAD/';

const HELIOS = 'logs/Finals/202607050404-HELIOS2026_0-vs-YuShan2026_1.rcg.gz';
const FRA = 'logs/Finals/202607050025-FRA-UNIted_0_4-vs-NexusPrime_0_2.rcg.gz';
const OXSY = 'logs/GroupA/202607031200-HELIOS2026_5-vs-Oxsy_0.rcg.gz';

/** The logs of the repository, by path: the fixture each is. */
const LOGS: Record<string, string> = {
  [HELIOS]: 'json-sample.rcg.gz',
  [FRA]: 'json-pk.rcg.gz',
  [OXSY]: 'text-v5-sample.rcg.gz',
};

const sizeOf = (path: string) => readFileSync(fixture(LOGS[path] ?? '-')).length;

/** The tree the Git Trees API gives: the logs, with a command log and a README not listed. */
const TREE = JSON.stringify({
  sha: 'x',
  tree: [
    { path: 'README.md', type: 'blob', size: 758 },
    { path: 'logs', type: 'tree' },
    { path: 'logs/Finals', type: 'tree' },
    ...Object.keys(LOGS).map((path) => ({ path, type: 'blob', size: sizeOf(path) })),
    { path: HELIOS.replace('.rcg.gz', '.rcl.gz'), type: 'blob', size: 1000 },
  ],
  truncated: false,
});

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Expose-Headers': 'X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset',
};

interface GitHub {
  /** The requests of the API, in order. */
  readonly api: Request[];
  /** The raw files asked. */
  readonly raw: string[];
  /** How the API answers next: the tree, another status, or not at all. */
  answer: { status: number; headers: Record<string, string>; body: string } | 'unreachable';
}

const TREE_ANSWER = {
  status: 200,
  headers: { ...CORS, 'Content-Type': 'application/json' },
  body: TREE,
};

/** Answers for GitHub's hosts; routes are per page, and stay when it is loaded again. */
async function routeGitHub(page: Page): Promise<GitHub> {
  const gh: GitHub = { api: [], raw: [], answer: TREE_ANSWER };
  await page.route(/^https:\/\/([\w-]+\.)?github(usercontent)?\.com\//, async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.startsWith('https://api.github.com/')) {
      gh.api.push(request);
      if (url === API && gh.answer === 'unreachable') {
        await route.abort('failed');
      } else {
        await route.fulfill(
          url === API && gh.answer !== 'unreachable'
            ? gh.answer
            : { status: 404, headers: CORS, body: '{}' },
        );
      }
      return;
    }
    const name = url.startsWith(RAW) ? LOGS[url.slice(RAW.length)] : undefined;
    if (!name) {
      // Not stored with Git LFS: 404 on media.githubusercontent.com.
      await route.fulfill({ status: 404, headers: CORS, body: '' });
      return;
    }
    gh.raw.push(url);
    await route.fulfill({
      headers: { ...CORS, 'Content-Type': 'application/octet-stream' },
      body: readFileSync(fixture(name)),
    });
  });
  return gh;
}

const dialog = (page: Page) => page.locator('#log-browser-dialog');
const status = (page: Page) => page.locator('#log-browser-status');
const rows = (page: Page) => page.locator('#log-tree tbody tr');
const row = (page: Page, path: string) => page.locator(`#log-tree tbody tr[data-path="${path}"]`);
const result = (page: Page) => page.locator('#load-result');

async function browse(page: Page): Promise<void> {
  await page.locator('#menu-file').click();
  await page.locator('#file-browse-logs').click();
  await expect(dialog(page)).toBeVisible();
}

/** The first column of the rows shown. */
const firstCells = (page: Page) => rows(page).locator('td:first-child');

test('lists the game logs of a repository on GitHub, and opens them', async ({ page }) => {
  await openApp(page);
  const gh = await routeGitHub(page);
  await browse(page);
  await expect(page.locator('#log-source-0')).toHaveText('rcsoccersim/RoboCup2026');
  await expect(page.locator('#log-source-0')).toHaveAttribute('aria-selected', 'true');
  await expect(status(page)).toHaveText('3 game logs.');
  await expect(status(page)).not.toHaveClass(/failure/);

  // One request, with no header a page may not send without asking first.
  expect(gh.api).toHaveLength(1);
  const headers = gh.api[0]?.headers() ?? {};
  expect(headers.accept).toBe('application/vnd.github+json');
  expect(headers['x-github-api-version']).toBeUndefined();

  // logs/, alone, is open; the directories come before the logs.
  await expect(firstCells(page)).toHaveText(['▾logs', '▸Finals', '▸GroupA']);
  await expect(row(page, 'logs')).toHaveAttribute('aria-expanded', 'true');
  await expect(row(page, 'logs/Finals')).toHaveAttribute('aria-level', '2');
  await expect(page.locator('#log-browser-open')).toBeDisabled();

  await row(page, 'logs/Finals').locator('.log-toggle').click();
  await expect(row(page, 'logs/Finals')).toHaveAttribute('aria-expanded', 'true');
  await expect(row(page, FRA).locator('td')).toHaveText([
    '2026-07-05 00:25',
    'FRA-UNIted',
    '0 (4) - 0 (2)',
    'NexusPrime',
    `${(sizeOf(FRA) / 1024).toFixed(1)} KB`,
  ]);
  await expect(row(page, FRA)).toHaveAttribute('title', FRA);
  await expect(row(page, FRA)).toHaveAttribute('aria-level', '3');
  await expect(firstCells(page)).toHaveText([
    '▾logs',
    '▾Finals',
    '2026-07-05 00:25',
    '2026-07-05 04:04',
    '▸GroupA',
  ]);

  // Sorted by the date the other way: the directories still first.
  await page.locator('#log-tree th button', { hasText: 'Date' }).click();
  await expect(page.locator('#log-tree th').first()).toHaveAttribute('aria-sort', 'descending');
  await expect(firstCells(page)).toHaveText([
    '▾logs',
    '▸GroupA',
    '▾Finals',
    '2026-07-05 04:04',
    '2026-07-05 00:25',
  ]);

  // A double click opens a log; the dialog stays.
  await row(page, HELIOS).dblclick();
  await expect(result(page)).toHaveText(
    '202607050404-HELIOS2026_0-vs-YuShan2026_1.rcg.gz: JSON (gzip), 267 frames, ' +
      'cycles 1-6000, HELIOS2023 0-0 CYRUS',
  );
  await expect(dialog(page)).toBeVisible();
  expect(gh.raw).toEqual([RAW + HELIOS]);

  // Open opens the log chosen.
  await row(page, FRA).click();
  await expect(row(page, FRA)).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#log-browser-open')).toBeEnabled();
  await page.locator('#log-browser-open').click();
  await expect(result(page)).toContainText(
    '202607050025-FRA-UNIted_0_4-vs-NexusPrime_0_2.rcg.gz: JSON (gzip)',
  );
  await expect(page).toHaveTitle(
    '202607050025-FRA-UNIted_0_4-vs-NexusPrime_0_2.rcg.gz - rcssmonitor-web',
  );
  await expect(dialog(page)).toBeVisible();
  // The list was not read again.
  expect(gh.api).toHaveLength(1);

  // Close; the same dialog again, its list kept.
  await page.locator('#log-browser-close').click();
  await expect(dialog(page)).toBeHidden();
  await browse(page);
  await expect(status(page)).toHaveText('3 game logs.');
  expect(gh.api).toHaveLength(1);
});

test('opens with Ctrl+Shift+B, and goes through the tree with the keys', async ({ page }) => {
  await openApp(page);
  await routeGitHub(page);
  await page.keyboard.press('Control+Shift+B');
  await expect(dialog(page)).toBeVisible();
  await expect(status(page)).toHaveText('3 game logs.');

  const selected = page.locator('#log-tree tbody tr[aria-selected="true"]');
  await row(page, 'logs').click();
  await expect(row(page, 'logs')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(row(page, 'logs/Finals')).toBeFocused();
  await expect(selected).toHaveAttribute('data-path', 'logs/Finals');
  // Right opens a directory, then goes into it.
  await page.keyboard.press('ArrowRight');
  await expect(row(page, 'logs/Finals')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(row(page, FRA)).toBeFocused();
  await expect(page.locator('#log-browser-open')).toBeEnabled();
  // Left goes to the directory, then closes it.
  await page.keyboard.press('ArrowLeft');
  await expect(row(page, 'logs/Finals')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(row(page, 'logs/Finals')).toHaveAttribute('aria-expanded', 'false');
  await expect(rows(page)).toHaveCount(3);
  await page.keyboard.press('End');
  await expect(row(page, 'logs/GroupA')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(row(page, 'logs')).toBeFocused();
  await expect(page.locator('#log-browser-open')).toBeDisabled();

  // Enter opens a directory, and a log.
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(row(page, 'logs/GroupA')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(row(page, OXSY)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(result(page)).toHaveText(
    /^202607031200-HELIOS2026_5-vs-Oxsy_0\.rcg\.gz: text v5 \(gzip\), 312 frames/,
  );
  // The keys stayed in the tree: the log is at its first frame.
  await expect(page.locator('#frame-label')).toHaveText(/^1 \(1 \/ 312\)$/);
  await expect(row(page, OXSY)).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
});

test("keeps the list for an hour in the page's storage, and reads it again by Reload", async ({
  page,
}) => {
  await openApp(page);
  const gh = await routeGitHub(page);
  await browse(page);
  await expect(status(page)).toHaveText('3 game logs.');
  expect(gh.api).toHaveLength(1);

  await page.reload();
  await browse(page);
  await expect(status(page)).toHaveText(
    /^3 game logs\. The list read at \d{4}-\d\d-\d\d \d\d:\d\d \(read again an hour later, or by Reload\)\.$/,
  );
  await expect(rows(page)).toHaveCount(3);
  expect(gh.api).toHaveLength(1);

  await page.locator('#log-browser-reload').click();
  await expect(status(page)).toHaveText('3 game logs.');
  expect(gh.api).toHaveLength(2);
});

test('tells why GitHub cannot be read, with the list read before', async ({ page }) => {
  await openApp(page);
  const gh = await routeGitHub(page);
  const reset = Math.floor(Date.now() / 1000) + 1800;
  gh.answer = {
    status: 403,
    headers: {
      ...CORS,
      'Content-Type': 'application/json',
      'X-RateLimit-Limit': '60',
      'X-RateLimit-Remaining': '0',
      'X-RateLimit-Reset': String(reset),
    },
    body: '{"message":"API rate limit exceeded"}',
  };
  await browse(page);
  await expect(status(page)).toHaveText(
    /^GitHub allows 60 requests an hour without an account, and they are used up until \d{4}-\d\d-\d\d \d\d:\d\d\.$/,
  );
  await expect(status(page)).toHaveClass(/failure/);
  await expect(rows(page)).toHaveCount(0);

  gh.answer = { status: 404, headers: CORS, body: '{"message":"Not Found"}' };
  await page.locator('#log-browser-reload').click();
  await expect(status(page)).toHaveText(
    'rcsoccersim/RoboCup2026 is not found on GitHub: the repository is not public, ' +
      'or the branch is not there.',
  );

  // Not reached; a refusal (CORS) looks the same to the page. (Answers of
  // page.route() are not checked for CORS by Chromium, so it cannot be tried.)
  gh.answer = 'unreachable';
  await page.locator('#log-browser-reload').click();
  await expect(status(page)).toHaveText(
    'GitHub may not let this page read the list, or it cannot be reached.',
  );
  await expect(status(page)).toHaveClass(/failure/);

  gh.answer = TREE_ANSWER;
  await page.locator('#log-browser-reload').click();
  await expect(status(page)).toHaveText('3 game logs.');
  await expect(status(page)).not.toHaveClass(/failure/);

  // A failure after: the list read before, with the reason.
  gh.answer = { status: 500, headers: CORS, body: '' };
  await page.locator('#log-browser-reload').click();
  await expect(status(page)).toHaveText(
    /^3 game logs\. HTTP 500( Internal Server Error)? The list read at \d{4}-\d\d-\d\d \d\d:\d\d is shown\.$/,
  );
  await expect(rows(page)).toHaveCount(3);
});
