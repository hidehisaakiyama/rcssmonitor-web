import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test, type Page, type Request } from '@playwright/test';
import { fixture, openApp, requireBuild } from './helpers';

// File > Browse Game Logs (docs/plan/2026-12-03-00_log-browser.md 4.1, 4.2):
// the page is the single-file build on file://; GitHub's API and raw files,
// and archive.robocup.info, are answered by page.route() from the fixtures,
// as they answer; other web servers are HTTP servers in the test, on another
// port, so they are other sites to the page.
requireBuild();

const servers: Server[] = [];
test.afterEach(async () => {
  for (const s of servers.splice(0)) {
    s.closeAllConnections();
    await new Promise((resolve) => s.close(resolve));
  }
});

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

// ---- Phase 2: the directories of web servers, and the sources

const ARCHIVE = 'https://archive.robocup.info/Soccer/Simulation/2D/logs/';
const ARCHIVE_NAME = 'archive.robocup.info/Soccer/Simulation/2D/logs';
const HERMES = 'RoboCup/2023/Finals/20230709095223-Hermes2D_3-vs-R3CESBU_3.rcg.gz';

/** What the archive's h5ai answers for each directory (the answers have the directories up to the root). */
const H5AI: Record<string, string> = {
  '': 'h5ai_2023.json',
  'RoboCup/': 'h5ai_2023.json',
  'RoboCup/2023/': 'h5ai_2023.json',
  'RoboCup/2023/Finals/': 'h5ai_finals.json',
};

/** Answers for archive.robocup.info, as it answers: h5ai's POSTs, and the files; records the POSTs. */
async function routeArchive(page: Page): Promise<string[]> {
  const posts: string[] = [];
  const cors = { 'Access-Control-Allow-Origin': '*' };
  await page.route(/^https:\/\/archive\.robocup\.info\//, async (route) => {
    const request = route.request();
    const url = request.url();
    const rest = url.startsWith(ARCHIVE) ? url.slice(ARCHIVE.length) : '-';
    if (request.method() === 'POST') {
      posts.push(`${rest} ${request.postData() ?? ''}`);
      const name = H5AI[rest];
      await route.fulfill(
        name
          ? {
              headers: { ...cors, 'Content-Type': 'application/json;charset=utf-8' },
              body: readFileSync(fixture(`log-sources/${name}`)),
            }
          : { status: 404, headers: cors, body: '' },
      );
      return;
    }
    await route.fulfill(
      rest === HERMES
        ? { headers: cors, body: readFileSync(fixture('json-sample.rcg.gz')) }
        : { status: 404, headers: cors, body: '' },
    );
  });
  return posts;
}

interface LinkServer {
  readonly host: string;
  url(path: string): string;
  /** "METHOD /path", in order. */
  readonly requests: string[];
}

/**
 * A server that lists its directories by pages of links, as Apache does
 * (the fixtures under /logs/RoboCup2025/), and gives the game logs. With
 * `cors`, it lets other sites read what it answers to a GET, but not its
 * errors (Apache's Header set leaves them out): the POST of h5ai, a 404, is
 * not read by the page.
 */
async function startLinkServer(cors: boolean): Promise<LinkServer> {
  const requests: string[] = [];
  const pages: Record<string, string> = {
    '/logs/RoboCup2025/': 'index_apache_2025.html',
    '/logs/RoboCup2025/Finals/': 'index_apache_finals.html',
  };
  const server = createServer((req, res) => {
    const path = req.url ?? '/';
    requests.push(`${req.method} ${path}`);
    const page = pages[path];
    const game = /^\/logs\/RoboCup2025\/Finals\/[\w-]+\.rcg\.gz$/.test(path);
    if (req.method !== 'GET' || (!page && !game)) {
      res.writeHead(404, 'Not Found');
      res.end('Not Found');
      return;
    }
    res.writeHead(200, {
      ...(cors ? { 'Access-Control-Allow-Origin': '*' } : {}),
      'Content-Type': page ? 'text/html;charset=utf-8' : 'application/gzip',
    });
    res.end(readFileSync(page ? fixture(`log-sources/${page}`) : fixture('json-sample.rcg.gz')));
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { host: `127.0.0.1:${port}`, url: (p) => `http://127.0.0.1:${port}${p}`, requests };
}

const sourceNames = (page: Page) => page.locator('#log-sources li');

async function addSource(page: Page, text: string): Promise<void> {
  await page.locator('#log-source-add').click();
  await expect(page.locator('#add-source-dialog')).toBeVisible();
  await page.locator('#add-source').fill(text);
  await page.locator('#add-source-dialog-ok').click();
  await expect(page.locator('#add-source-dialog')).toHaveCount(0);
}

test('lists the directories of the archive by h5ai, each when it is opened', async ({ page }) => {
  await openApp(page);
  await routeGitHub(page);
  const posts = await routeArchive(page);
  await browse(page);
  await expect(sourceNames(page)).toHaveText(['rcsoccersim/RoboCup2026', ARCHIVE_NAME]);
  await expect(status(page)).toHaveText('3 game logs.');
  // Not read until chosen.
  expect(posts).toEqual([]);

  await page.locator('#log-source-1').click();
  await expect(status(page)).toHaveText('Open a directory to list its game logs.');
  await expect(firstCells(page)).toHaveText(['▸RCAP', '▸RoboCup']);
  expect(posts).toEqual([
    ' action=get&items[href]=%2FSoccer%2FSimulation%2F2D%2Flogs%2F&items[what]=1',
  ]);

  await row(page, 'RoboCup').locator('.log-toggle').click();
  await expect(row(page, 'RoboCup/2023')).toHaveAttribute('aria-level', '2');
  // RCAP, RoboCup and its 19 years (2004 to 2023, but 2020).
  await expect(rows(page)).toHaveCount(21);
  await row(page, 'RoboCup/2023').locator('.log-toggle').click();
  await row(page, 'RoboCup/2023/Finals').locator('.log-toggle').click();
  await expect(status(page)).toHaveText('4 game logs.');
  await expect(row(page, HERMES).locator('td')).toHaveText([
    '2023-07-09 09:52',
    'Hermes2D',
    '3 - 3',
    'R3CESBU',
    '4.9 MB',
  ]);
  expect(posts.map((p) => p.split(' ')[0])).toEqual([
    '',
    'RoboCup/',
    'RoboCup/2023/',
    'RoboCup/2023/Finals/',
  ]);

  // A directory read once: closed and opened again, not asked.
  await row(page, 'RoboCup/2023/Finals').locator('.log-toggle').click();
  await row(page, 'RoboCup/2023/Finals').locator('.log-toggle').click();
  await expect(status(page)).toHaveText('4 game logs.');
  expect(posts).toHaveLength(4);

  await row(page, HERMES).dblclick();
  await expect(result(page)).toHaveText(
    '20230709095223-Hermes2D_3-vs-R3CESBU_3.rcg.gz: JSON (gzip), 267 frames, ' +
      'cycles 1-6000, HELIOS2023 0-0 CYRUS',
  );

  // Reload: the root, and the directories opened after it, read again.
  await page.locator('#log-browser-reload').click();
  await expect.poll(() => posts.length).toBe(5);
  await expect(status(page)).toHaveText('Open a directory to list its game logs.');
  await expect(firstCells(page)).toHaveText(['▸RCAP', '▸RoboCup']);
  await row(page, 'RoboCup').locator('.log-toggle').click();
  await expect(row(page, 'RoboCup/2023')).toBeVisible();
  expect(posts).toHaveLength(6);

  // The other source: its list kept.
  await page.locator('#log-source-0').click();
  await expect(status(page)).toHaveText('3 game logs.');
});

test('reads the pages of a server of links, added by Add...', async ({ page }) => {
  const links = await startLinkServer(true);
  await openApp(page);
  await routeGitHub(page);
  await browse(page);
  await expect(status(page)).toHaveText('3 game logs.');

  await addSource(page, links.url('/logs/RoboCup2025'));
  await expect(sourceNames(page)).toHaveText([
    'rcsoccersim/RoboCup2026',
    ARCHIVE_NAME,
    `${links.host}/logs/RoboCup2025`,
  ]);
  await expect(page.locator('#log-source-2')).toHaveAttribute('aria-selected', 'true');
  await expect(status(page)).toHaveText('Open a directory to list its game logs.');
  await expect(rows(page)).toHaveCount(13);
  // The POST of h5ai, not read by the page, then the page (S9).
  expect(links.requests).toEqual(['POST /logs/RoboCup2025/', 'GET /logs/RoboCup2025/']);

  await row(page, 'Finals').locator('.log-toggle').click();
  await expect(status(page)).toHaveText('4 game logs.');
  const game = 'Finals/202507201242-SIRLab_5-vs-ITAndroids_0.rcg.gz';
  await expect(row(page, game).locator('td')).toHaveText([
    '2025-07-20 12:42',
    'SIRLab',
    '5 - 0',
    'ITAndroids',
    '5.0 MB',
  ]);
  expect(links.requests.slice(2)).toEqual(['GET /logs/RoboCup2025/Finals/']);

  await row(page, game).dblclick();
  await expect(result(page)).toHaveText(
    /^202507201242-SIRLab_5-vs-ITAndroids_0\.rcg\.gz: JSON \(gzip\), 267 frames/,
  );
});

test('tells a server that does not let the page read its lists', async ({ page }) => {
  const closed = await startLinkServer(false);
  await openApp(page);
  await routeGitHub(page);
  await browse(page);
  await addSource(page, closed.url('/logs/RoboCup2025/'));
  await expect(status(page)).toHaveText(
    `${closed.host} may not let this page read the list, or it cannot be reached.`,
  );
  await expect(status(page)).toHaveClass(/failure/);
  await expect(rows(page)).toHaveCount(0);
  // The page was asked for too (S9).
  expect(closed.requests).toEqual(['POST /logs/RoboCup2025/', 'GET /logs/RoboCup2025/']);
});

test('adds and removes sources, kept when the page is opened again', async ({ page }) => {
  await openApp(page);
  await routeGitHub(page);
  await routeArchive(page);
  await browse(page);
  await expect(status(page)).toHaveText('3 game logs.');

  // A default one removed: the next shown.
  await page.locator('#log-source-remove').click();
  await expect(sourceNames(page)).toHaveText([ARCHIVE_NAME]);
  await expect(page.locator('#log-source-0')).toHaveAttribute('aria-selected', 'true');
  await expect(status(page)).toHaveText('Open a directory to list its game logs.');

  // Add...: the default removed offered; not a source; one there already.
  await page.locator('#log-source-add').click();
  const options = page.locator('#add-source-defaults option');
  await expect(options).toHaveCount(1);
  await expect(options).toHaveAttribute('value', 'rcsoccersim/RoboCup2026');
  const input = page.locator('#add-source');
  const error = page.locator('#add-source-error');
  await expect(error).toBeHidden();
  await input.fill('rcsoccersim');
  await expect(error).toContainText('Not a source of game logs: rcsoccersim');
  await page.locator('#add-source-dialog-ok').click();
  await expect(page.locator('#add-source-dialog')).toBeVisible();
  await input.fill('https://archive.robocup.info/Soccer/Simulation/2D/logs');
  await expect(error).toHaveText(`${ARCHIVE_NAME} is in the list already.`);
  await input.fill('o/r');
  await expect(error).toBeHidden();
  await page.locator('#add-source-dialog-ok').click();
  await expect(page.locator('#add-source-dialog')).toHaveCount(0);
  await expect(sourceNames(page)).toHaveText([ARCHIVE_NAME, 'o/r']);
  await expect(page.locator('#log-source-1')).toHaveAttribute('aria-selected', 'true');
  await expect(status(page)).toHaveText(
    'o/r is not found on GitHub: the repository is not public, or the branch is not there.',
  );

  // Kept.
  await page.reload();
  await browse(page);
  await expect(sourceNames(page)).toHaveText([ARCHIVE_NAME, 'o/r']);

  // All removed: none, kept so (not the defaults again).
  await page.locator('#log-source-remove').click();
  await page.locator('#log-source-remove').click();
  await expect(sourceNames(page)).toHaveCount(0);
  await expect(status(page)).toHaveText('');
  await expect(rows(page)).toHaveCount(0);
  await expect(page.locator('#log-source-remove')).toBeDisabled();
  await expect(page.locator('#log-browser-reload')).toBeDisabled();
  await page.reload();
  await browse(page);
  await expect(sourceNames(page)).toHaveCount(0);
});

// ---- Phase 3: the filter

test('filters the games by a team, its side, opponent and result, and the days', async ({
  page,
}) => {
  await openApp(page);
  await routeGitHub(page);
  await browse(page);
  await expect(status(page)).toHaveText('3 game logs.');
  const team = page.locator('#log-filter-team');
  const side = page.locator('#log-filter-side');
  const opponent = page.locator('#log-filter-opponent');
  const resultField = page.locator('#log-filter-result');
  const fromCheck = page.locator('#log-filter-from-check');
  const from = page.locator('#log-filter-from');
  const toCheck = page.locator('#log-filter-to-check');
  const to = page.locator('#log-filter-to');

  // The days not checked: those of the logs listed.
  await expect(from).toBeDisabled();
  await expect(from).toHaveValue('2026-07-03');
  await expect(to).toHaveValue('2026-07-05');

  // A team: the directories with its games opened.
  await team.fill('helios');
  await expect(status(page)).toHaveText('2 of 3 game logs.');
  await expect(firstCells(page)).toHaveText([
    '▾logs',
    '▾Finals',
    '2026-07-05 04:04',
    '▾GroupA',
    '2026-07-03 12:00',
  ]);
  await expect(row(page, FRA)).toHaveCount(0);
  await side.selectOption('right');
  await expect(status(page)).toHaveText('0 of 3 game logs.');
  await expect(rows(page)).toHaveCount(0);
  await side.selectOption('either');
  await resultField.selectOption('loss');
  await expect(status(page)).toHaveText('1 of 3 game logs.');
  await expect(row(page, HELIOS)).toBeVisible();

  // Clear: no filter.
  await page.locator('#log-filter-clear').click();
  await expect(team).toHaveValue('');
  await expect(resultField).toHaveValue('any');
  await expect(status(page)).toHaveText('3 game logs.');

  // The opponent; the winners on the left (FRA-UNIted won the shootout).
  await opponent.fill('nexus');
  await expect(status(page)).toHaveText('1 of 3 game logs.');
  await expect(row(page, FRA)).toBeVisible();
  await opponent.fill('');
  await side.selectOption('left');
  await resultField.selectOption('win');
  await expect(status(page)).toHaveText('2 of 3 game logs.');
  await expect(row(page, HELIOS)).toHaveCount(0);
  await page.locator('#log-filter-clear').click();

  // The days, both ends included.
  await fromCheck.check();
  await expect(from).toBeEnabled();
  // All of them from the first day.
  await expect(status(page)).toHaveText('3 game logs.');
  await from.fill('2026-07-05');
  await expect(status(page)).toHaveText('2 of 3 game logs.');
  await expect(row(page, OXSY)).toHaveCount(0);
  await toCheck.check();
  await to.fill('2026-07-04');
  await expect(status(page)).toHaveText('0 of 3 game logs.');
  await page.locator('#log-filter-clear').click();
  await expect(fromCheck).not.toBeChecked();
  await expect(from).toBeDisabled();
  await expect(from).toHaveValue('2026-07-03');
  await expect(to).toHaveValue('2026-07-05');
  await expect(status(page)).toHaveText('3 game logs.');

  // Keys typed in the fields are not the tree's, nor the player's.
  await team.fill('');
  await team.press('ArrowDown');
  await team.press('Enter');
  await expect(result(page)).toContainText('Open a game log');
});

// ---- RMW-01 §G: a log that cannot be opened from the list

test('tells a log of the list that cannot be opened in an error dialog', async ({ page }) => {
  await openApp(page);
  const gh = await routeGitHub(page);
  // A log the raw host does not have.
  const missing = 'logs/202607010000-A_1-vs-B_0.rcg.gz';
  gh.answer = {
    ...TREE_ANSWER,
    body: JSON.stringify({ tree: [{ path: missing, type: 'blob', size: 10 }], truncated: false }),
  };
  await browse(page);
  await expect(status(page)).toHaveText('1 game log.');
  await row(page, missing).dblclick();

  const text = '202607010000-A_1-vs-B_0.rcg.gz: HTTP 404';
  await expect(page.locator('#error-dialog')).toBeVisible();
  await expect(page.locator('#error-dialog-title')).toHaveText('Open Game Log from URL');
  await expect(page.locator('#error-message')).toHaveText(new RegExp(`^${text}`));
  await expect(page.locator('#error-detail')).toHaveText(RAW + missing);
  await expect(result(page)).toHaveText(new RegExp(`^${text}`));
  await page.locator('#error-dialog-ok').click();
  await expect(page.locator('#error-dialog')).toHaveCount(0);
  // The list stays open, for the next one.
  await expect(dialog(page)).toBeVisible();
});
