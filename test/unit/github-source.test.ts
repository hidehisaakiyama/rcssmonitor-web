import { readFileSync } from 'node:fs';
import {
  createServer,
  type IncomingHttpHeaders,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import {
  GITHUB_CACHE_SECONDS,
  GitHubSource,
  parseRepository,
  parseTree,
  repositoryText,
} from '../../src/io/log-sources/github-source';
import {
  encodePathPart,
  localTimeText,
  MemoryListingCache,
  type Listing,
} from '../../src/io/log-sources/log-source';
import { createLogSource, DEFAULT_LOG_SOURCES } from '../../src/io/log-sources/sources';
import { fixturePath } from './helpers';

// rcssmonitor test/test_github_log_source.cpp. github_tree.json is a part of
// the tree of rcsoccersim/RoboCup2026 (2026-11-24): 21 logs in logs/Finals,
// logs/GroupA and logs/GroupQ, with their .rcl.gz, .gitattributes and
// README.md.

const TREE = readFileSync(fixturePath('log-sources/github_tree.json'), 'utf8');
const TREE_PATH = '/repos/o/r/git/trees/HEAD?recursive=1';

interface Answer {
  status?: number;
  headers?: Record<string, string>;
  body?: string;
  /** Never answer. */
  hang?: boolean;
}

interface TestServer {
  readonly base: string;
  /** The paths asked, in order. */
  readonly requests: string[];
  /** The headers of the last request. */
  headers: IncomingHttpHeaders;
  route(path: string, answer: Answer): void;
}

let server: Server | null = null;
const held: ServerResponse[] = [];

afterEach(async () => {
  for (const res of held.splice(0)) {
    res.destroy();
  }
  server?.closeAllConnections();
  await new Promise((resolve) => server?.close(resolve) ?? resolve(undefined));
  server = null;
});

/** A server for the API; 404 for the paths without an answer, as GitHub. */
async function startServer(): Promise<TestServer> {
  const routes = new Map<string, Answer>();
  const t: TestServer = {
    base: '',
    requests: [],
    headers: {},
    route: (path, answer) => void routes.set(path, answer),
  };
  server = createServer((req, res) => {
    const path = req.url ?? '/';
    t.requests.push(path);
    t.headers = req.headers;
    const a = routes.get(path) ?? { status: 404, body: '{"message":"Not Found"}' };
    if (a.hang) {
      held.push(res);
      return;
    }
    res.writeHead(a.status ?? 200, { 'Content-Type': 'application/json', ...a.headers });
    res.end(a.body ?? '');
  });
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return Object.assign(t, { base: `http://127.0.0.1:${port}` });
}

function source(
  t: TestServer,
  cache = new MemoryListingCache(),
  options: { now?: () => number; timeoutMs?: number; repo?: string } = {},
): GitHubSource {
  return new GitHubSource(
    { owner: 'o', repo: options.repo ?? 'r', ref: '' },
    { cache, apiBase: t.base, rawBase: `${t.base}/raw`, ...options },
  );
}

const paths = (l: Listing) => l.entries.map((e) => e.path);

describe('GitHub repositories', () => {
  it('has the defaults of rcssmonitor', () => {
    expect(DEFAULT_LOG_SOURCES).toContain('rcsoccersim/RoboCup2026');
    expect(GITHUB_CACHE_SECONDS).toBe(3600);
    const s = new GitHubSource({ owner: 'rcsoccersim', repo: 'RoboCup2026', ref: '' });
    expect(s.name).toBe('rcsoccersim/RoboCup2026');
    expect(s.text).toBe('rcsoccersim/RoboCup2026');
    expect(s.repository.ref).toBe('HEAD');
    expect(s.description).toContain('default branch');
    expect(s.treeUrl).toBe(
      'https://api.github.com/repos/rcsoccersim/RoboCup2026/git/trees/HEAD?recursive=1',
    );
    expect(s.filesBase).toBe('https://raw.githubusercontent.com/rcsoccersim/RoboCup2026/HEAD');

    const branch = new GitHubSource({ owner: 'o', repo: 'r', ref: 'feature/x' });
    expect(branch.name).toBe('o/r@feature/x');
    expect(branch.text).toBe('o/r@feature/x');
    expect(branch.description).toContain('(feature/x)');
    expect(branch.treeUrl).toBe('https://api.github.com/repos/o/r/git/trees/feature/x?recursive=1');
    expect(branch.cacheKey).toBe('github/o/r/feature/x');
  });

  it.each([
    ['rcsoccersim/RoboCup2026', 'rcsoccersim|RoboCup2026|HEAD'],
    ['  rcsoccersim/RoboCup2026 ', 'rcsoccersim|RoboCup2026|HEAD'],
    ['o/r@main', 'o|r|main'],
    ['o/r@feature/x', 'o|r|feature/x'],
    ['https://github.com/rcsoccersim/RoboCup2026', 'rcsoccersim|RoboCup2026|HEAD'],
    ['https://github.com/o/r/tree/logs-2025', 'o|r|logs-2025'],
    ['https://github.com/o/r.git', 'o|r|HEAD'],
    ['github.com/o/my.repo/', 'o|my.repo|HEAD'],
    ['rcsoccersim', ''],
    ['o/r/logs', ''],
    ['o/r@', ''],
    ['https://example.org/o/r', ''],
    ['o r/x', ''],
    ['o/..', ''],
    ['', ''],
  ])('reads the repository %j', (text, parsed) => {
    const r = parseRepository(text);
    expect(r ? `${r.owner}|${r.repo}|${r.ref}` : '').toBe(parsed);
    if (r) {
      expect(repositoryText(r)).toBe(
        r.ref === 'HEAD' ? `${r.owner}/${r.repo}` : `${r.owner}/${r.repo}@${r.ref}`,
      );
    }
  });

  it('makes a source of a repository, and refuses other texts', () => {
    expect(createLogSource('o/r@main').name).toBe('o/r@main');
    expect(() => createLogSource('not a source')).toThrow(
      'Not a source of game logs: not a source',
    );
  });

  it('encodes the parts of a path as Qt does', () => {
    expect(encodePathPart('feature/x')).toBe('feature%2Fx');
    expect(encodePathPart('feature/x', true)).toBe('feature/x');
    expect(encodePathPart("a b!'()*~-._")).toBe('a%20b%21%27%28%29%2A~-._');
    expect(encodePathPart('日本')).toBe('%E6%97%A5%E6%9C%AC');
  });
});

describe('parseTree', () => {
  it('takes the logs of the tree (not .rcl.gz, nor the others), their sizes and URLs', () => {
    const { entries, truncated } = parseTree(TREE, 'https://raw.example.org/o/r/HEAD');
    expect(truncated).toBe(false);
    expect(entries).toHaveLength(21);
    for (const e of entries) {
      expect(e.path.endsWith('.rcg.gz')).toBe(true);
      expect(e.directory).toBe(false);
      expect(e.size).toBeGreaterThan(1000000);
      expect(e.url).toBe(`https://raw.example.org/o/r/HEAD/${e.path}`);
    }
    expect(entries.filter((e) => e.path.startsWith('logs/Finals/'))).toHaveLength(12);
  });

  it('encodes the paths in the URLs', () => {
    const json = JSON.stringify({
      tree: [{ path: 'a b/x(1).rcg', type: 'blob' }],
      truncated: true,
    });
    const { entries, truncated } = parseTree(json, 'https://raw');
    expect(truncated).toBe(true);
    expect(entries).toEqual([
      {
        path: 'a b/x(1).rcg',
        directory: false,
        listed: true,
        size: null,
        url: 'https://raw/a%20b/x%281%29.rcg',
      },
    ]);
  });

  it("refuses what is not a tree (e.g. GitHub's message)", () => {
    for (const json of ['{"message":"Not Found"}', '<html>', '', '[]', 'null', '{"tree":{}}']) {
      expect(() => parseTree(json, 'https://raw')).toThrow(
        'GitHub did not answer with a tree of files.',
      );
    }
  });
});

describe('GitHubSource.list', () => {
  it('reads the tree, keeps it for an hour, and reads it again by Reload or after an hour', async () => {
    const t = await startServer();
    t.route(TREE_PATH, { body: TREE });
    const cache = new MemoryListingCache();
    let now = Date.UTC(2026, 11, 3, 1, 0);

    const first = await source(t, cache, { now: () => now }).list('');
    expect(first.entries).toHaveLength(21);
    expect(first.notes).toEqual([]);
    expect(first.entries[0]?.url).toBe(`${t.base}/raw/o/r/HEAD/${first.entries[0]?.path}`);
    expect(t.requests).toEqual([TREE_PATH]);
    expect(t.headers.accept).toBe('application/vnd.github+json');
    // Not sent by a page: it would need a preflight request (S7).
    expect(t.headers['x-github-api-version']).toBeUndefined();
    expect(cache.lists.get('github/o/r/HEAD')?.time).toBe(now);

    // From the cache, also for another source of the repository.
    now += 59 * 60 * 1000;
    const again = await source(t, cache, { now: () => now }).list('');
    expect(paths(again)).toEqual(paths(first));
    expect(t.requests).toHaveLength(1);
    expect(again.notes).toEqual([
      `The list read at ${localTimeText(Date.UTC(2026, 11, 3, 1, 0))} (read again an hour later, or by Reload).`,
    ]);

    // Reloaded.
    const reloaded = await source(t, cache, { now: () => now }).list('', { reload: true });
    expect(reloaded.notes).toEqual([]);
    expect(t.requests).toHaveLength(2);

    // An hour old.
    now += 60 * 60 * 1000;
    await source(t, cache, { now: () => now }).list('');
    expect(t.requests).toHaveLength(3);
  });

  it('tells when the limit of GitHub is lifted, with the list in the cache however old', async () => {
    const t = await startServer();
    const reset = Math.floor(Date.now() / 1000) + 1800;
    t.route(TREE_PATH, {
      status: 403,
      headers: {
        'x-ratelimit-limit': '60',
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': String(reset),
      },
      body: '{"message":"API rate limit exceeded"}',
    });
    const until = localTimeText(reset * 1000);
    const cache = new MemoryListingCache();

    // No cache.
    await expect(source(t, cache).list('', { reload: true })).rejects.toThrow(
      `GitHub allows 60 requests an hour without an account, and they are used up until ${until}.`,
    );

    // An old cache.
    const read = Date.now() - 3 * 24 * 3600 * 1000;
    const { entries } = parseTree(TREE, `${t.base}/raw/o/r/HEAD`);
    cache.set('github/o/r/HEAD', { time: read, entries });
    const old = await source(t, cache).list('');
    expect(old.entries).toHaveLength(21);
    expect(old.notes).toHaveLength(1);
    expect(old.notes[0]).toContain(`used up until ${until}.`);
    expect(old.notes[0]).toContain(`The list read at ${localTimeText(read)} is shown.`);

    // 429 too.
    t.route(TREE_PATH, {
      status: 429,
      headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reset) },
    });
    await expect(source(t).list('')).rejects.toThrow('used up until');
  });

  it('tells a repository or a branch that is not there', async () => {
    const t = await startServer();
    await expect(source(t, undefined, { repo: 'none' }).list('')).rejects.toThrow(
      'o/none is not found on GitHub: the repository is not public, or the branch is not there.',
    );
  });

  it('tells other errors by their status, and an answer that is not a tree', async () => {
    const t = await startServer();
    t.route(TREE_PATH, { status: 500 });
    await expect(source(t).list('')).rejects.toThrow(/^HTTP 500 Internal Server Error$/);
    // 403 without the limit used up.
    t.route(TREE_PATH, { status: 403, headers: { 'x-ratelimit-remaining': '12' } });
    await expect(source(t).list('')).rejects.toThrow(/^HTTP 403 Forbidden$/);
    t.route(TREE_PATH, { body: '<html>' });
    await expect(source(t).list('')).rejects.toThrow('GitHub did not answer with a tree of files.');
  });

  it('tells a part of the tree', async () => {
    const t = await startServer();
    t.route(TREE_PATH, { body: TREE.replace('"truncated": false', '"truncated": true') });
    const cache = new MemoryListingCache();
    const part = await source(t, cache).list('');
    expect(part.entries).toHaveLength(21);
    expect(part.notes).toEqual([
      'GitHub gave only a part of the list: the repository is too large.',
    ]);
    // From the cache too.
    const cached = await source(t, cache).list('');
    expect(cached.notes).toHaveLength(2);
    expect(cached.notes[1]).toContain('only a part');
  });

  it('gives up after the time limit', async () => {
    const t = await startServer();
    t.route(TREE_PATH, { hang: true });
    await expect(source(t, undefined, { timeoutMs: 200 }).list('')).rejects.toThrow(
      'GitHub did not answer for 0 seconds.',
    );
  });

  it('tells that GitHub cannot be reached, or refuses', async () => {
    const t = await startServer();
    const base = t.base;
    server?.close();
    server = null;
    const s = new GitHubSource({ owner: 'o', repo: 'r', ref: '' }, { apiBase: base });
    await expect(s.list('')).rejects.toThrow(
      'GitHub may not let this page read the list, or it cannot be reached.',
    );
  });

  it('stops when aborted: no list, also from the cache', async () => {
    const t = await startServer();
    t.route(TREE_PATH, { hang: true });
    const controller = new AbortController();
    const listing = source(t).list('', { signal: controller.signal });
    await expect.poll(() => t.requests.length).toBe(1);
    controller.abort();
    await expect(listing).rejects.toMatchObject({ name: 'AbortError' });

    const cache = new MemoryListingCache();
    cache.set('github/o/r/HEAD', { time: Date.now(), entries: [] });
    await expect(source(t, cache).list('', { signal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(t.requests).toHaveLength(1);
  });
});
