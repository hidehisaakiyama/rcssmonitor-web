import { readFileSync } from 'node:fs';
import {
  createServer,
  type IncomingHttpHeaders,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  localTimeText,
  MemoryListingCache,
  percentDecode,
  type LogEntry,
} from '../../src/io/log-sources/log-source';
import { createLogSource, missingDefaultSources } from '../../src/io/log-sources/sources';
import {
  decodeHtml,
  h5aiRequestBody,
  parseDirectoryUrl,
  parseH5aiItems,
  parseIndexPage,
  parseSize,
  WEB_CACHE_SECONDS,
  WebDirSource,
} from '../../src/io/log-sources/web-dir-source';
import { fixturePath } from './helpers';

// rcssmonitor test/test_archive_log_source.cpp. h5ai_2023.json and
// h5ai_finals.json are the answers of archive.robocup.info (2026-11-24) for
// /Soccer/Simulation/2D/logs/RoboCup/2023/ and its Finals/ (4 games of its
// 25 kept); h5ai_finals.html is the page of the same Finals/.
// index_apache_2025.html and index_apache_finals.html are pages of the
// autoindex of Apache 2.4 (4 games of 9 kept), the host and the paths
// changed: /logs/RoboCup2025/ and its Finals/.

const ARCHIVE = 'https://archive.robocup.info/Soccer/Simulation/2D/logs/';
const data = (name: string) => readFileSync(fixturePath(`log-sources/${name}`), 'utf8');

/** An answer of h5ai with these hrefs (and the root). */
function answer(hrefs: string[]): string {
  const items = [{ href: '/', time: 0, size: 1, managed: true, fetched: true }].concat(
    hrefs.map((href) => ({
      href,
      time: 1688889143000,
      size: href.endsWith('/') ? 100 : 5123351,
      managed: true,
      fetched: false,
    })),
  );
  return JSON.stringify({ items });
}

/** The paths of entries, a directory with '/' at its end. */
const pathsOf = (entries: readonly LogEntry[]) =>
  entries.map((e) => e.path + (e.directory ? '/' : ''));

interface Answer {
  status?: number;
  statusText?: string;
  type?: string;
  body?: string;
  hang?: boolean;
}

interface Asked {
  readonly method: string;
  readonly path: string;
  readonly body: string;
  readonly headers: IncomingHttpHeaders;
}

interface TestServer {
  readonly base: string;
  readonly asked: Asked[];
  /** Answers "METHOD /path" or "/path" (any method); 404 otherwise. */
  route(key: string, a: Answer): void;
  count(method: string, path: string): number;
}

let server: Server | null = null;
const held: ServerResponse[] = [];

afterEach(async () => {
  vi.unstubAllGlobals();
  for (const res of held.splice(0)) {
    res.destroy();
  }
  server?.closeAllConnections();
  await new Promise((resolve) => server?.close(resolve) ?? resolve(undefined));
  server = null;
});

async function startServer(): Promise<TestServer> {
  const routes = new Map<string, Answer>();
  const asked: Asked[] = [];
  server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk: Buffer) => (body += chunk.toString()));
    req.on('end', () => {
      const method = req.method ?? 'GET';
      const path = req.url ?? '/';
      asked.push({ method, path, body, headers: req.headers });
      const a = routes.get(`${method} ${path}`) ??
        routes.get(path) ?? { status: 404, statusText: 'Not Found', body: 'no' };
      if (a.hang) {
        held.push(res);
        return;
      }
      res.writeHead(a.status ?? 200, a.statusText, {
        'Content-Type': a.type ?? (a.body?.startsWith('{') ? 'application/json' : 'text/html'),
      });
      res.end(a.body ?? '');
    });
  });
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    base: `http://127.0.0.1:${port}`,
    asked,
    route: (key, a) => void routes.set(key, a),
    count: (method, path) => asked.filter((r) => r.method === method && r.path === path).length,
  };
}

function source(
  t: TestServer,
  path: string,
  cache = new MemoryListingCache(),
  options: { now?: () => number; timeoutMs?: number } = {},
): WebDirSource {
  return new WebDirSource(new URL(t.base + path), { cache, ...options });
}

describe('the directories of web servers', () => {
  it('has the defaults of rcssmonitor', () => {
    expect(WEB_CACHE_SECONDS).toBe(24 * 3600);
    expect(missingDefaultSources([])).toContain(ARCHIVE);
    const s = new WebDirSource(parseDirectoryUrl(ARCHIVE));
    expect(s.text).toBe(ARCHIVE);
    expect(s.name).toBe('archive.robocup.info/Soccer/Simulation/2D/logs');
    expect(s.description).toContain(ARCHIVE);
    expect(s.dirUrl('').href).toBe(ARCHIVE);
    expect(s.dirUrl('RoboCup/2023').href).toBe(`${ARCHIVE}RoboCup/2023/`);
    expect(s.dirUrl('a b/c%').href).toBe(`${ARCHIVE}a%20b/c%25/`);
    expect(s.listing).toBeNull();
    expect(s.cacheKey('')).toBe(`web/${ARCHIVE}`);
    expect(s.cacheKey('RoboCup')).not.toBe(s.cacheKey(''));
    expect(new WebDirSource(new URL('http://127.0.0.1:8000/logs/')).name).toBe(
      '127.0.0.1:8000/logs',
    );
  });

  it.each([
    [ARCHIVE, ARCHIVE],
    [` ${ARCHIVE}RoboCup/2023 `, `${ARCHIVE}RoboCup/2023/`],
    ['http://example.org', 'http://example.org/'],
    ['http://127.0.0.1:8080/logs', 'http://127.0.0.1:8080/logs/'],
    ['https://example.org/a%20b', 'https://example.org/a%20b/'],
    ['https://example.org/logs/?x=1#y', 'https://example.org/logs/'],
    ['HTTPS://Example.org/Logs', 'https://example.org/Logs/'],
    ['ftp://example.org/logs/', ''],
    ['archive.robocup.info/Soccer/', ''],
    ['https://user:pass@example.org/logs/', ''],
    ['https://github.com/rcsoccersim/RoboCup2026', ''],
    // WHATWG's URL takes "logs" as the host; Qt's QUrl finds none (S13).
    ['https:///logs/', ''],
    ['', ''],
  ])('reads the URL of a directory %j', (text, url) => {
    if (url === '') {
      expect(() => parseDirectoryUrl(text)).toThrow(text.trim());
    } else {
      expect(parseDirectoryUrl(text).href).toBe(url);
    }
  });

  it('makes a source of a directory, and tells why some are not', () => {
    expect(createLogSource(` ${ARCHIVE}`)).toBeInstanceOf(WebDirSource);
    expect(createLogSource('http://127.0.0.1:8000/logs').text).toBe('http://127.0.0.1:8000/logs/');
    expect(() => createLogSource('https://github.com/o/r/blob/main/game.rcg')).toThrow(
      'is on GitHub',
    );
    expect(() => createLogSource('ftp://example.org/logs/')).toThrow('Not a source of game logs');
    expect(() => createLogSource('rcsoccersim')).toThrow('Not a source of game logs: rcsoccersim');
  });

  it('asks h5ai for a directory as rcssmonitor does', () => {
    expect(h5aiRequestBody(new URL('http://example.org/logs/'))).toBe(
      'action=get&items[href]=%2Flogs%2F&items[what]=1',
    );
    expect(h5aiRequestBody(new URL('http://example.org/a%20b/'))).toBe(
      'action=get&items[href]=%2Fa%2520b%2F&items[what]=1',
    );
  });

  it('decodes the %XX of a path without throwing on a broken one', () => {
    expect(percentDecode('/a%20b/g%C3%A9.rcg')).toBe('/a b/gé.rcg');
    expect(percentDecode('/100%/x%2')).toBe('/100%/x%2');
    expect(percentDecode('/%FF.rcg')).toBe('/�.rcg');
  });
});

describe('the answers of h5ai', () => {
  it('takes the directories right under a directory: not those up to the root, nor beside it', () => {
    const entries = parseH5aiItems(
      data('h5ai_2023.json'),
      new URL(`${ARCHIVE}RoboCup/2023/`),
      'RoboCup/2023',
    );
    expect(pathsOf(entries)).toEqual([
      'RoboCup/2023/Finals/',
      'RoboCup/2023/MainRound/',
      'RoboCup/2023/Round1/',
      'RoboCup/2023/Round2/',
      'RoboCup/2023/Round3/',
      'RoboCup/2023/SeedingRound/',
    ]);
    for (const e of entries) {
      expect(e).toMatchObject({ directory: true, listed: false, size: null, url: '' });
    }
    // The root of the 2D logs, from the same answer.
    expect(pathsOf(parseH5aiItems(data('h5ai_2023.json'), new URL(ARCHIVE), ''))).toEqual([
      'RCAP/',
      'RoboCup/',
    ]);
  });

  it('takes the game logs (not .rcl.gz), their sizes and URLs', () => {
    const entries = parseH5aiItems(
      data('h5ai_finals.json'),
      new URL(`${ARCHIVE}RoboCup/2023/Finals/`),
      'RoboCup/2023/Finals',
    );
    expect(entries).toHaveLength(4);
    expect(entries[0]).toEqual({
      path: 'RoboCup/2023/Finals/20230709095223-Hermes2D_3-vs-R3CESBU_3.rcg.gz',
      directory: false,
      listed: true,
      size: 5123351,
      url: `${ARCHIVE}RoboCup/2023/Finals/20230709095223-Hermes2D_3-vs-R3CESBU_3.rcg.gz`,
    });
    expect(entries.every((e) => e.path.endsWith('.rcg.gz'))).toBe(true);
  });

  it('reads the names h5ai encodes, and leaves out other files and deeper entries', () => {
    const json = answer([
      '/x/',
      '/x/logs/',
      '/x/logs/a%20b/',
      '/x/logs/g%C3%A9.rcg',
      '/x/logs/readme.txt',
      '/x/logs/game.rcl.gz',
      '/x/logs/old.log.gz',
      '/x/logs/sub/deep.rcg.gz',
      '/x/other.rcg',
    ]);
    const entries = parseH5aiItems(json, new URL('http://example.org/x/logs/'), '');
    expect(pathsOf(entries)).toEqual(['a b/', 'gé.rcg']);
    expect(entries[1]?.url).toBe('http://example.org/x/logs/g%C3%A9.rcg');
    // A directory with a space.
    const sub = parseH5aiItems(
      answer(['/x/logs/a%20b/', '/x/logs/a%20b/1.rcg']),
      new URL('http://example.org/x/logs/a%20b/'),
      'a b',
    );
    expect(pathsOf(sub)).toEqual(['a b/1.rcg']);
    expect(sub[0]?.url).toBe('http://example.org/x/logs/a%20b/1.rcg');
  });

  it('refuses what is not an answer of h5ai', () => {
    for (const json of ['<html><body>Index of /logs</body></html>', '{"items":3}', '', 'null']) {
      expect(() => parseH5aiItems(json, new URL(ARCHIVE), '')).toThrow(
        'The server did not answer with a list of files (h5ai).',
      );
    }
  });
});

describe('the pages of links', () => {
  it('reads the pages of Apache: the directories, then the logs with their (rounded) sizes', () => {
    const dirs = parseIndexPage(
      data('index_apache_2025.html'),
      new URL('https://example.org/logs/RoboCup2025/'),
      'RoboCup2025',
    );
    expect(pathsOf(dirs)).toEqual(
      ['Finals', ...'ABCDEFGHIJKL'.split('').map((g) => `Group${g}`)].map(
        (d) => `RoboCup2025/${d}/`,
      ),
    );
    for (const e of dirs) {
      expect(e).toMatchObject({ directory: true, listed: false, size: null, url: '' });
    }
    const logs = parseIndexPage(
      data('index_apache_finals.html'),
      new URL('https://example.org/logs/RoboCup2025/Finals/'),
      'RoboCup2025/Finals',
    );
    expect(pathsOf(logs)).toEqual([
      'RoboCup2025/Finals/202507201242-SIRLab_5-vs-ITAndroids_0.rcg.gz',
      'RoboCup2025/Finals/202507201255-SIRLab_5-vs-RoboTech_3.rcg.gz',
      'RoboCup2025/Finals/202507201308-SIRLab_0-vs-SRBIAU2D_1.rcg.gz',
      'RoboCup2025/Finals/202507201321-SRBIAU2D_4-vs-YuShan2025_6.rcg.gz',
    ]);
    expect(logs[0]?.size).toBe(5242880); // 5.0M
    expect(logs[3]?.size).toBe(6920602); // 6.6M
    expect(logs[0]?.url).toBe(
      'https://example.org/logs/RoboCup2025/Finals/202507201242-SIRLab_5-vs-ITAndroids_0.rcg.gz',
    );
  });

  const GAME = '202507201242-SIRLab_5-vs-ITAndroids_0.rcg.gz';
  it.each([
    [
      // IndexOptions without HTMLTable: the names cut.
      'Apache, preformatted',
      '<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 3.2 Final//EN">\n' +
        '<html>\n <head>\n  <title>Index of /logs</title>\n </head>\n <body>\n<h1>Index of /logs</h1>\n' +
        '<pre><img src="/icons/blank.gif" alt="Icon "> <a href="?C=N;O=D">Name</a>' +
        '                    <a href="?C=M;O=A">Last modified</a>      <a href="?C=S;O=A">Size</a>' +
        '  <a href="?C=D;O=A">Description</a><hr><img src="/icons/back.gif" alt="[PARENTDIR]">' +
        ' <a href="/">Parent Directory</a>                             -   \n' +
        '<img src="/icons/folder.gif" alt="[DIR]"> <a href="Finals/">Finals/</a>' +
        '                 2025-07-21 07:06    -   \n' +
        '<img src="/icons/compressed.gif" alt="[   ]"> <a href="202507201242-SIRLab_5-vs-ITAndroids_0.rcg.gz">' +
        '202507201242-SIRLab_5-vs-ITAnd..&gt;</a> 2025-07-20 21:55  5.0M  \n' +
        '<img src="/icons/compressed.gif" alt="[   ]"> <a href="202507201242-SIRLab_5-vs-ITAndroids_0.rcl.gz">' +
        '202507201242-SIRLab_5-vs-ITAnd..&gt;</a> 2025-07-20 21:55  1.4M  \n' +
        '<img src="/icons/unknown.gif" alt="[   ]"> <a href="small.rcg">small.rcg</a>' +
        '               2025-07-20 21:55  512   \n' +
        '<hr></pre>\n<address>Apache/2.4.58 (Ubuntu) Server at example.org Port 80</address>\n</body></html>\n',
      'http://example.org/logs/',
      ['Finals/', GAME, 'small.rcg'],
      [null, 5242880, 512],
    ],
    [
      // IndexOptions IconsAreLinks: two links to a file.
      'Apache, icons as links',
      '<html><body><pre>' +
        '<a href="small.rcg"><img src="/icons/unknown.gif" alt="[   ]"></a> <a href="small.rcg">small.rcg</a>' +
        '  2025-07-20 21:55  2.5K  \n</pre></body></html>',
      'http://example.org/logs/',
      ['small.rcg'],
      [2560],
    ],
    [
      // The sizes in bytes (autoindex_exact_size on, the default).
      'nginx',
      '<html>\n<head><title>Index of /logs/</title></head>\n<body>\n<h1>Index of /logs/</h1><hr><pre>' +
        '<a href="../">../</a>\n' +
        '<a href="Finals/">Finals/</a>                                            21-Jul-2025 07:06                   -\n' +
        `<a href="${GAME}">${GAME}</a>` +
        '       20-Jul-2025 21:55             5242880\n' +
        '<a href="a%20b.rcg">a b.rcg</a>                                          20-Jul-2025 21:55                1200\n' +
        '</pre><hr></body>\n</html>\n',
      'http://example.org/logs/',
      ['Finals/', GAME, 'a b.rcg'],
      [null, 5242880, 1200],
    ],
    [
      // autoindex_exact_size off.
      'nginx, rounded',
      '<html><body><pre><a href="../">../</a>\n' +
        `<a href="${GAME}">${GAME}</a>` +
        '       20-Jul-2025 21:55                  5M\n' +
        '<a href="small.rcg">small.rcg</a>      20-Jul-2025 21:55                 12K\n' +
        '</pre></body></html>',
      'http://example.org/logs/',
      [GAME, 'small.rcg'],
      [5242880, 12288],
    ],
    [
      // python3 -m http.server (3.12): no sizes.
      "Python's http.server",
      '<!DOCTYPE HTML>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
        '<title>Directory listing for /logs/</title>\n</head>\n<body>\n' +
        '<h1>Directory listing for /logs/</h1>\n<hr>\n<ul>\n' +
        `<li><a href="${GAME}">${GAME}</a></li>\n` +
        `<li><a href="${GAME.replace('.rcg.gz', '.rcl.gz')}">x</a></li>\n` +
        '<li><a href="a%26b.rcg">a&amp;b.rcg</a></li>\n' +
        '<li><a href="Finals/">Finals/</a></li>\n' +
        '<li><a href="Group%20A/">Group A/</a></li>\n' +
        '</ul>\n<hr>\n</body>\n</html>\n',
      'http://127.0.0.1:8000/logs/',
      [GAME, 'a&b.rcg', 'Finals/', 'Group A/'],
      [null, null, null, null],
    ],
    [
      // The page of h5ai (its links without JavaScript): absolute paths, "KB".
      "h5ai's page",
      data('h5ai_finals.html'),
      `${ARCHIVE}RoboCup/2023/Finals/`,
      [
        '20230709095223-Hermes2D_3-vs-R3CESBU_3.rcg.gz',
        '20230709095303-Hermes2D_2-vs-R3CESBU_6.rcg.gz',
        '20230709100741-Hades2D_2-vs-R3CESBU_2.rcg.gz',
        '20230709100754-Hades2D_2-vs-R3CESBU_3.rcg.gz',
      ],
      [5245952, 5390336, 5327872, 5260288],
    ],
    [
      'an empty directory',
      '<html><body><h1>Index of /logs</h1><table><tr><td><a href="/">Parent Directory</a></td></tr></table></body></html>',
      'http://example.org/logs/',
      [],
      [],
    ],
  ])('reads a page: %s', (_what, html, url, paths, sizes) => {
    const dirUrl = new URL(url);
    const entries = parseIndexPage(html, dirUrl, '');
    expect(pathsOf(entries)).toEqual(paths);
    expect(entries.map((e) => e.size)).toEqual(sizes);
    for (const e of entries.filter((x) => !x.directory)) {
      const u = new URL(e.url);
      expect(u.origin).toBe(dirUrl.origin);
      expect(percentDecode(u.pathname)).toBe(percentDecode(dirUrl.pathname) + e.path);
    }
  });

  it('takes the links right under the directory, on the same server, each once', () => {
    const html =
      '<html><body>\n' +
      '<a href="?C=N;O=D">Name</a> <a href="/x/">Parent</a> <a href="../">up</a> <a href="./">here</a>' +
      ' <a href="#top">top</a> <a href="">empty</a>\n' +
      '<A HREF="1.rcg">upper case</A>\n' +
      '<a class="x" href=\'2.rcg\'>quoted once</a>\n' +
      '<a href=3.rcg>not quoted</a>\n' +
      '<a href="a&amp;b.rcg">a reference</a>\n' +
      '<a href="g%C3%A9.rcg">encoded</a>\n' +
      '<a href="/x/logs/4.rcg">an absolute path</a>\n' +
      '<a href="http://example.org/x/logs/5.rcg">a full URL</a>\n' +
      '<a href="http://EXAMPLE.org:80/x/logs/6.rcg">the default port</a>\n' +
      '<a href="https://example.org/x/logs/7.rcg">another scheme</a>\n' +
      '<a href="http://other.org/x/logs/8.rcg">another host</a>\n' +
      '<a href="http://example.org:8080/x/logs/9.rcg">another port</a>\n' +
      '<a href="/x/other/10.rcg">another directory</a>\n' +
      '<a href="sub/deep.rcg">deeper</a>\n' +
      '<a href="11.rcg?x=1">a query</a>\n' +
      '<a href="1.rcg"><img src="icon.gif"></a>\n' +
      '<a href="game.rcl.gz">a command log</a> <a href="readme.txt">readme</a>\n' +
      '<a href="dir/">dir/</a> <a href="./dir/">again</a> <a href="sub/../dir2/">dir2</a>\n' +
      '<a data-href="12.rcg" href="13.rcg">data-href first</a>\n' +
      '</body></html>\n';
    const entries = parseIndexPage(html, new URL('http://example.org/x/logs/'), 'logs');
    expect(pathsOf(entries)).toEqual([
      'logs/1.rcg',
      'logs/2.rcg',
      'logs/3.rcg',
      'logs/a&b.rcg',
      'logs/gé.rcg',
      'logs/4.rcg',
      'logs/5.rcg',
      'logs/6.rcg',
      'logs/dir/',
      'logs/dir2/',
      'logs/13.rcg',
    ]);
    expect(entries[4]?.url).toBe('http://example.org/x/logs/g%C3%A9.rcg');
    expect(entries[5]?.url).toBe('http://example.org/x/logs/4.rcg');
  });

  it('refuses what is not a page', () => {
    for (const page of ['{"items":[{"href":"/logs/1.rcg"}]}', 'Not Found', '']) {
      expect(() => parseIndexPage(page, new URL(ARCHIVE), '')).toThrow(
        'The server did not answer with a list of files.',
      );
    }
  });

  it('decodes the character references', () => {
    expect(decodeHtml('a&amp;b &lt;&gt; &quot;&apos; x&nbsp;y')).toBe('a&b <> "\' x y');
    expect(decodeHtml('&#65;&#x42;&#X43; &#x1F600;')).toBe('ABC 😀');
    expect(decodeHtml('&foo; &#0; &#x110000; & ;')).toBe('&foo; &#0; &#x110000; & ;');
  });

  it.each([
    ['Apache', ' 2025-07-20 21:55  5.0M  ', 5242880],
    ['Apache, K', '2025-07-20 21:55  512K', 524288],
    ['Apache, bytes', '2025-07-20 21:55  512 ', 512],
    ['Apache, a directory', '2025-07-20 21:55    -   ', null],
    ['nginx', '20-Jul-2025 21:55             5242880', 5242880],
    ['h5ai', ' 2023-07-09 07:52 5123 KB ', 5245952],
    ['lighttpd', '2025-Jul-20 21:55:00 5.0M application/x-gzip', 5242880],
    ['MiB', '1.5 MiB', 1572864],
    ['GB', '2GB', 2147483648],
    ['T', '1T', 1099511627776],
    ['lower case', '1.4m', 1468006],
    ['bytes', '100 bytes', 100],
    ['B', '12 B', 12],
    ['a date and a time only', '2025-07-20 21:55', null],
    ['a unit unknown', '5X', null],
    ['a number and a word', '5 X', 5],
    ['a no-break space (not white space to Qt)', '5 KB', null],
    ['nothing', '', null],
  ])('reads the size of %s', (_what, text, size) => {
    expect(parseSize(text)).toBe(size);
  });
});

describe('WebDirSource.list', () => {
  it('reads a directory at a time by a POST, and keeps it for a day', async () => {
    const t = await startServer();
    t.route('/logs/', { body: answer(['/logs/', '/logs/RoboCup/', '/logs/top.rcg.gz']) });
    t.route('/logs/RoboCup/', {
      body: answer(['/logs/', '/logs/RoboCup/', '/logs/RoboCup/2023/']),
    });
    const cache = new MemoryListingCache();
    let now = Date.UTC(2026, 11, 3, 1, 0);
    const s = source(t, '/logs/', cache, { now: () => now });

    const root = await s.list('');
    expect(pathsOf(root.entries)).toEqual(['RoboCup/', 'top.rcg.gz']);
    expect(root.entries[1]?.url).toBe(`${t.base}/logs/top.rcg.gz`);
    expect(root.notes).toEqual([]);
    expect(t.asked).toHaveLength(1);
    expect(t.asked[0]).toMatchObject({
      method: 'POST',
      path: '/logs/',
      body: 'action=get&items[href]=%2Flogs%2F&items[what]=1',
    });
    expect(t.asked[0]?.headers['content-type']).toBe('application/x-www-form-urlencoded');
    expect(t.asked[0]?.headers.accept).toBe('application/json');

    const robocup = await s.list('RoboCup');
    expect(pathsOf(robocup.entries)).toEqual(['RoboCup/2023/']);
    expect(t.asked[1]?.body).toBe('action=get&items[href]=%2Flogs%2FRoboCup%2F&items[what]=1');
    // h5ai: no page asked for.
    expect(s.listing).toBe('h5ai');
    expect(t.count('GET', '/logs/') + t.count('GET', '/logs/RoboCup/')).toBe(0);
    expect(cache.lists.get(s.cacheKey('RoboCup'))).toMatchObject({ time: now, kind: 'h5ai' });

    // From the cache, with a note.
    now += 23 * 3600 * 1000;
    const again = await s.list('RoboCup');
    expect(pathsOf(again.entries)).toEqual(['RoboCup/2023/']);
    expect(t.count('POST', '/logs/RoboCup/')).toBe(1);
    expect(again.notes).toEqual([
      `The list read at ${localTimeText(Date.UTC(2026, 11, 3, 1, 0))} (read again a day later, or by Reload).`,
    ]);

    // A day old: asked again.
    now += 2 * 3600 * 1000;
    await s.list('RoboCup');
    expect(t.count('POST', '/logs/RoboCup/')).toBe(2);
  });

  it('reads the root again by Reload, and the directories opened after it', async () => {
    const t = await startServer();
    t.route('/logs/', { body: answer(['/logs/RoboCup/']) });
    t.route('/logs/RoboCup/', { body: answer(['/logs/RoboCup/2023/']) });
    const s = source(t, '/logs/');
    await s.list('');
    await s.list('RoboCup');
    await s.list('RoboCup');
    expect(t.count('POST', '/logs/RoboCup/')).toBe(1);

    await s.list('', { reload: true });
    expect(t.count('POST', '/logs/')).toBe(2);
    await s.list('RoboCup');
    expect(t.count('POST', '/logs/RoboCup/')).toBe(2);
    // The new list: used.
    await s.list('RoboCup');
    expect(t.count('POST', '/logs/RoboCup/')).toBe(2);

    // A directory reloaded: only it.
    await s.list('RoboCup', { reload: true });
    expect(t.count('POST', '/logs/RoboCup/')).toBe(3);
    await s.list('');
    expect(t.count('POST', '/logs/')).toBe(2);
  });

  it('reads directories at once, and one at a time for a directory', async () => {
    const t = await startServer();
    t.route('/logs/a/', { hang: true });
    t.route('/logs/b/', { body: answer(['/logs/b/2.rcg.gz']) });
    const s = source(t, '/logs/');
    // How the first reading of a/ ends (given way, below).
    const a = s.list('a').then(
      () => 'listed',
      (e: unknown) => (e instanceof Error ? e.name : String(e)),
    );
    const b = await s.list('b');
    expect(pathsOf(b.entries)).toEqual(['b/2.rcg.gz']);

    // The same directory again: the first gives way.
    t.route('/logs/a/', { body: answer(['/logs/a/1.rcg.gz']) });
    const a2 = await s.list('a', { reload: true });
    expect(pathsOf(a2.entries)).toEqual(['a/1.rcg.gz']);
    expect(await a).toBe('AbortError');
  });

  it('tells a failure, with the list in the cache however old', async () => {
    const t = await startServer();
    t.route('/logs/', { body: answer(['/logs/page/']) });
    t.route('/logs/page/', { body: '<html><body>Index of /logs/page</body></html>' });
    t.route('/logs/broken/', { status: 500, statusText: 'Internal Server Error', body: 'x' });
    const cache = new MemoryListingCache();
    const s = source(t, '/logs/', cache);

    // Not found out yet: the page asked for too.
    await expect(s.list('none')).rejects.toThrow(
      `${t.base}/logs/none/ is not found on the server.`,
    );
    expect(t.count('POST', '/logs/none/')).toBe(1);
    expect(t.count('GET', '/logs/none/')).toBe(1);
    expect(s.listing).toBeNull();

    // h5ai: an answer of another kind is an error.
    await s.list('');
    expect(s.listing).toBe('h5ai');
    await expect(s.list('page')).rejects.toThrow(
      'The server did not answer with a list of files (h5ai).',
    );
    expect(t.count('GET', '/logs/page/')).toBe(0);
    expect(cache.lists.has(s.cacheKey('page'))).toBe(false);

    await expect(s.list('broken')).rejects.toThrow(/^HTTP 500 Internal Server Error$/);

    // An old cache.
    const read = Date.now() - 30 * 24 * 3600 * 1000;
    cache.set(s.cacheKey('broken'), {
      time: read,
      entries: parseH5aiItems(
        answer(['/logs/broken/kept.rcg']),
        new URL(`${t.base}/logs/broken/`),
        'broken',
      ),
      kind: 'h5ai',
    });
    const old = await s.list('broken');
    expect(pathsOf(old.entries)).toEqual(['broken/kept.rcg']);
    expect(old.notes).toEqual([
      `HTTP 500 Internal Server Error The list read at ${localTimeText(read)} is shown.`,
    ]);
  });

  it('stops when aborted: no list, also from the cache', async () => {
    const t = await startServer();
    t.route('/logs/', { hang: true });
    const cache = new MemoryListingCache();
    const s = source(t, '/logs/', cache);
    const controller = new AbortController();
    const listing = s.list('', { signal: controller.signal });
    await expect.poll(() => t.asked.length).toBe(1);
    controller.abort();
    await expect(listing).rejects.toMatchObject({ name: 'AbortError' });

    cache.set(s.cacheKey('a'), { time: Date.now(), entries: [], kind: 'h5ai' });
    await expect(s.list('a', { signal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(t.asked).toHaveLength(1);
  });

  it('reads the pages of a server of links (a POST answered with 404), and keeps how', async () => {
    const t = await startServer();
    t.route('POST /logs/RoboCup2025/', { status: 404, statusText: 'Not Found', body: 'x' });
    t.route('GET /logs/RoboCup2025/', { body: data('index_apache_2025.html') });
    t.route('GET /logs/RoboCup2025/Finals/', { body: data('index_apache_finals.html') });
    const cache = new MemoryListingCache();
    const s = source(t, '/logs/RoboCup2025/', cache);

    const root = await s.list('');
    expect(root.entries).toHaveLength(13);
    expect(pathsOf(root.entries)[0]).toBe('Finals/');
    expect(s.listing).toBe('index');
    expect(t.count('POST', '/logs/RoboCup2025/')).toBe(1);
    expect(t.count('GET', '/logs/RoboCup2025/')).toBe(1);
    expect(t.asked[1]?.headers.accept).toBe('text/html');
    expect(cache.lists.get(s.cacheKey(''))?.kind).toBe('index');

    const finals = await s.list('Finals');
    expect(finals.entries).toHaveLength(4);
    expect(finals.entries[0]).toMatchObject({
      path: 'Finals/202507201242-SIRLab_5-vs-ITAndroids_0.rcg.gz',
      size: 5242880,
      url: `${t.base}/logs/RoboCup2025/Finals/202507201242-SIRLab_5-vs-ITAndroids_0.rcg.gz`,
    });
    expect(t.count('POST', '/logs/RoboCup2025/Finals/')).toBe(0);
    expect(t.count('GET', '/logs/RoboCup2025/Finals/')).toBe(1);

    // From the cache.
    const cached = await s.list('Finals');
    expect(cached.entries).toHaveLength(4);
    expect(cached.notes[0]).toContain('The list read at');
    expect(t.count('GET', '/logs/RoboCup2025/Finals/')).toBe(1);

    // Another source of the same cache: how, from the cache.
    const again = source(t, '/logs/RoboCup2025/', cache);
    expect((await again.list('')).entries).toHaveLength(13);
    expect(again.listing).toBe('index');
    expect(t.asked).toHaveLength(3);

    // Reload: found out again.
    await s.list('', { reload: true });
    expect(t.count('POST', '/logs/RoboCup2025/')).toBe(2);
    expect(t.count('GET', '/logs/RoboCup2025/')).toBe(2);
    expect(s.listing).toBe('index');
    await s.list('Finals');
    expect(t.count('GET', '/logs/RoboCup2025/Finals/')).toBe(2);

    // A directory not on the server: no POST.
    await expect(s.list('none')).rejects.toThrow(
      '/logs/RoboCup2025/none/ is not found on the server.',
    );
    expect(t.count('POST', '/logs/RoboCup2025/none/')).toBe(0);
  });

  it('reads the page after a POST answered with an error, or with a page', async () => {
    const page = '<html><body><a href="1.rcg">1.rcg</a></body></html>';
    const t = await startServer();
    t.route('POST /python/', { status: 501, statusText: "Unsupported method ('POST')", body: 'x' });
    t.route('GET /python/', { body: page });
    t.route('/any/', { body: page }); // a POST answered as a GET
    for (const path of ['/python/', '/any/']) {
      const s = source(t, path);
      const listing = await s.list('');
      expect(pathsOf(listing.entries)).toEqual(['1.rcg']);
      expect(s.listing).toBe('index');
      expect(t.count('POST', path)).toBe(1);
      expect(t.count('GET', path)).toBe(1);
    }
  });

  it('reads the page after a POST the browser did not let the page read (S9)', async () => {
    const t = await startServer();
    t.route('GET /logs/', { body: '<html><body><a href="1.rcg">1.rcg</a></body></html>' });
    // As a browser, when the server lets other sites read its GETs but not
    // its answers to a POST (e.g. the CORS header is not on its errors).
    const realFetch = globalThis.fetch;
    vi.stubGlobal('fetch', (input: URL | RequestInfo, init?: RequestInit) =>
      init?.method === 'POST'
        ? Promise.reject(new TypeError('Failed to fetch'))
        : realFetch(input, init),
    );
    const s = source(t, '/logs/');
    expect(pathsOf((await s.list('')).entries)).toEqual(['1.rcg']);
    expect(s.listing).toBe('index');
    expect(t.count('GET', '/logs/')).toBe(1);
  });

  it('tells a server not reached, or not answering, and finds out nothing', async () => {
    const t = await startServer();
    const base = t.base;
    server?.close();
    server = null;
    const s = new WebDirSource(new URL(`${base}/logs/`));
    await expect(s.list('')).rejects.toThrow(
      `${new URL(base).host} may not let this page read the list, or it cannot be reached.`,
    );
    expect(s.listing).toBeNull();

    // Not answering: no page asked for after the time limit.
    const t2 = await startServer();
    t2.route('/logs/', { hang: true });
    const slow = source(t2, '/logs/', undefined, { timeoutMs: 200 });
    await expect(slow.list('')).rejects.toThrow(
      `${new URL(t2.base).host} did not answer for 0 seconds.`,
    );
    expect(t2.count('GET', '/logs/')).toBe(0);
    expect(slow.listing).toBeNull();
  });
});
