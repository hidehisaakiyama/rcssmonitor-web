// The game logs under a directory of a web server, as archive.robocup.info
// (rcssmonitor src/archive_log_source.cpp; docs/plan/2026-12-03-00_log-browser.md
// 4.2): a directory at a time, read when its branch is opened. The
// directories under it are told as not read yet, and of the files only the
// game logs.
//
// The list of a directory is read by the JSON API of h5ai (a POST to the
// directory, action=get&items[href]=DIR&items[what]=1), or from the page of
// links the server shows (the autoindex of Apache, nginx and so on; GET).
// Which one is found out by the first directory read: h5ai is tried first,
// and when the server answers but not by h5ai, the page is read. Reload of
// the root finds it out again.
//
// The list of each directory is kept in the cache for a day (the archives
// hardly change). Reload reads the root again, and the directories opened
// after it without the lists from before it. When the server cannot be
// read, the list in the cache is shown, however old, with a note.
//
// From rcssmonitor: a page may read another site only if it allows it
// (CORS), and the browser does not tell a refusal from a network failure;
// so a POST that fails so is followed by a GET too (S9), where rcssmonitor
// does not ask a server it cannot reach again. The pages are read with
// regular expressions, not DOMParser, to keep io/ off the DOM (S10).
import { isGameLog } from './log-file-name';
import {
  encodePathPart,
  localTimeText,
  NO_CACHE,
  percentDecode,
  REQUEST_TIMEOUT_MS,
  requestSignal,
  type CachedListing,
  type ListingCache,
  type ListOptions,
  type Listing,
  type LogEntry,
  type LogSource,
} from './log-source';

/** How long the list of a directory in the cache is used without asking the server (s). */
export const WEB_CACHE_SECONDS = 24 * 60 * 60;

/** How the server lists a directory: the JSON API of h5ai, or a page of links. */
export type WebListing = 'h5ai' | 'index';

const NOT_H5AI = 'The server did not answer with a list of files (h5ai).';
const NOT_INDEX = 'The server did not answer with a list of files.';

/**
 * Reads the URL of a directory: http:// or https:// with a host, no user
 * name nor password, not on GitHub (a repository there is a GitHub
 * source). '/' is added to the end of its path, and the query and the
 * fragment are dropped. Throws an Error telling why if it is not one.
 *
 * WHATWG's URL takes "https:///logs/" as the host "logs", where Qt's QUrl
 * finds no host; such a URL is refused here too (S13).
 */
export function parseDirectoryUrl(text: string): URL {
  const t = text.trim();
  let url: URL | null = null;
  if (/^https?:\/\/[^/\\?#]/i.test(t)) {
    try {
      url = new URL(t);
    } catch {
      url = null;
    }
  }
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:') || url.hostname === '') {
    throw new Error(`Not the URL of a directory: ${t} (http:// or https://)`);
  }
  if (url.username !== '' || url.password !== '') {
    throw new Error(`A URL with a user name or a password is not used: ${t}`);
  }
  if (url.hostname === 'github.com' || url.hostname === 'www.github.com') {
    throw new Error(`${t} is on GitHub: give OWNER/REPO, or the URL of the repository.`);
  }
  url.search = '';
  url.hash = '';
  if (!url.pathname.endsWith('/')) {
    url.pathname = `${url.pathname}/`;
  }
  return url;
}

/** The body of the POST that asks h5ai for the list of a directory. */
export function h5aiRequestBody(dirUrl: URL): string {
  return `action=get&items[href]=${encodePathPart(dirUrl.pathname)}&items[what]=1`;
}

/** An entry under `dir` ("" for the root) named `name`. */
function entry(
  dir: string,
  name: string,
  directory: boolean,
  size: number | null,
  url: string,
): LogEntry {
  const path = dir === '' ? name : `${dir}/${name}`;
  return directory
    ? { path, directory: true, listed: false, size: null, url: '' }
    : { path, directory: false, listed: true, size, url };
}

/**
 * The name of an entry right under a directory, from its path (decoded),
 * with whether it is a directory; null for one not right under it, or a
 * file not a game log.
 */
function nameUnder(path: string, dirPath: string): { name: string; directory: boolean } | null {
  if (!path.startsWith(dirPath) || path.length === dirPath.length) {
    return null;
  }
  let name = path.slice(dirPath.length);
  const directory = name.endsWith('/');
  if (directory) {
    name = name.slice(0, -1);
  }
  if (
    name === '' ||
    name.includes('/') ||
    name === '.' ||
    name === '..' ||
    (!directory && !isGameLog(name))
  ) {
    return null;
  }
  return { name, directory };
}

/**
 * The entries right under a directory, from the answer of h5ai (the items
 * of the directories up to the root and beside them are not taken): the
 * directories (not read yet) and the game logs. `dirUrl` is the URL of the
 * directory, `dir` its path under the root, put before the names. Throws
 * an Error if it is not an answer of h5ai.
 */
export function parseH5aiItems(json: string, dirUrl: URL, dir: string): LogEntry[] {
  let root: unknown;
  try {
    root = JSON.parse(json);
  } catch {
    throw new Error(NOT_H5AI);
  }
  const items = (root as { items?: unknown } | null)?.items;
  if (typeof root !== 'object' || root === null || !Array.isArray(items)) {
    throw new Error(NOT_H5AI);
  }
  const dirPath = percentDecode(dirUrl.pathname);
  const entries: LogEntry[] = [];
  for (const item of items as unknown[]) {
    const { href, size } = (item ?? {}) as Record<string, unknown>;
    if (typeof href !== 'string') {
      continue;
    }
    const found = nameUnder(percentDecode(href), dirPath);
    if (!found) {
      continue;
    }
    let url = '';
    if (!found.directory) {
      try {
        url = new URL(href, dirUrl).href;
      } catch {
        continue;
      }
    }
    const bytes = typeof size === 'number' && Number.isFinite(size) && size >= 0 ? size : null;
    entries.push(entry(dir, found.name, found.directory, bytes, url));
  }
  return entries;
}

/** A text of HTML with its character references decoded (&nbsp; as a space). */
export function decodeHtml(text: string): string {
  if (!text.includes('&')) {
    return text;
  }
  const named: Readonly<Record<string, string>> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
  };
  return text.replace(/&(#[0-9]{1,7}|#[xX][0-9a-fA-F]{1,6}|[a-zA-Z]+);/g, (whole, name: string) => {
    if (name.startsWith('#')) {
      const hex = name[1] === 'x' || name[1] === 'X';
      const code = parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return named[name] ?? whole;
  });
}

// ASCII white space, as Qt's \s (JavaScript's takes U+00A0 and others too).
const SPACE = '[\\t\\n\\v\\f\\r ]';
const SIZE = new RegExp(
  `(?:^|${SPACE})([0-9]+(?:\\.[0-9]+)?)${SPACE}?([KMGT](?:i?B)?|B|bytes)?(?=${SPACE}|$)`,
  'gi',
);

/**
 * The size given in the text after a link of a page of links: the last
 * word of a number with a unit or not ("5.0M", "512K", "5123 KB",
 * "1.2 MiB", "5242880"; a unit is 1024 times the one below). The bytes
 * (rounded values as they are), or null if none.
 */
export function parseSize(text: string): number | null {
  let last: RegExpExecArray | null = null;
  SIZE.lastIndex = 0;
  for (let m = SIZE.exec(text); m; m = SIZE.exec(text)) {
    last = m;
  }
  if (!last?.[1]) {
    return null;
  }
  const unit = (last[2] ?? '').toUpperCase();
  // K: 1, M: 2, G: 3, T: 4; B and bytes: 0
  const power = unit === '' ? 0 : 'KMGT'.indexOf(unit.charAt(0)) + 1;
  return Math.floor(Number(last[1]) * 1024 ** power + 0.5);
}

const HTML_TAG = /<(a|html|body|!doctype)[\s>]/i;
// <a href="...">, href quoted or not
const LINK = /<a\s(?:[^>]*\s)?href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>/gi;
const LINK_END = /<\/a\s*>/gi;
// The text after a link: up to the next link, the end of the line, the row.
const TEXT_END = /<a[\s>]|<\/?tr[\s>]|<\/?li[\s>]|\n/gi;
const TAG = /<[^>]*>/g;

const portOf = (url: URL) => url.port || (url.protocol === 'https:' ? '443' : '80');

/** The first match of a global expression at or after `from`. */
function matchFrom(re: RegExp, text: string, from: number): RegExpExecArray | null {
  re.lastIndex = from;
  return re.exec(text);
}

/**
 * The entries right under a directory, from the page of links of a web
 * server (the autoindex of Apache, nginx, Python's http.server, the page
 * of h5ai): the links to the directories and the game logs right under it,
 * each once, on the same scheme, host and port, without a query or a
 * fragment. The sizes are read from the text after the links. Throws an
 * Error if it is not a page of HTML.
 */
export function parseIndexPage(html: string, dirUrl: URL, dir: string): LogEntry[] {
  if (!HTML_TAG.test(html)) {
    throw new Error(NOT_INDEX);
  }
  const dirPath = percentDecode(dirUrl.pathname);
  const entries: LogEntry[] = [];
  // The index of each entry, by its name (with '/' for a directory).
  const found = new Map<string, number>();

  LINK.lastIndex = 0;
  for (let m = LINK.exec(html); m; m = LINK.exec(html)) {
    const end = LINK.lastIndex;
    const href = decodeHtml((m[1] ?? '') + (m[2] ?? '') + (m[3] ?? '')).trim();
    if (href === '' || href.includes('?') || href.includes('#')) {
      // The links to sort the list, and those within the page.
      continue;
    }
    let url: URL;
    try {
      url = new URL(href, dirUrl);
    } catch {
      continue;
    }
    if (
      url.protocol !== dirUrl.protocol ||
      url.hostname !== dirUrl.hostname ||
      portOf(url) !== portOf(dirUrl)
    ) {
      continue;
    }
    const under = nameUnder(percentDecode(url.pathname), dirPath);
    if (!under) {
      continue;
    }

    // The size in the text after the link.
    let size: number | null = null;
    if (!under.directory) {
      const linkEnd = matchFrom(LINK_END, html, end);
      const start = linkEnd ? linkEnd.index + linkEnd[0].length : end;
      const textEnd = matchFrom(TEXT_END, html, start);
      const text = html.slice(start, textEnd ? textEnd.index : html.length).replace(TAG, ' ');
      size = parseSize(decodeHtml(text));
    }
    LINK.lastIndex = end;

    const key = under.directory ? `${under.name}/` : under.name;
    const index = found.get(key);
    if (index !== undefined) {
      // E.g. an icon linked to the same file.
      const e = entries[index];
      if (e && e.size === null && size !== null) {
        entries[index] = { ...e, size };
      }
      continue;
    }
    found.set(key, entries.length);
    entries.push(entry(dir, under.name, under.directory, size, url.href));
  }
  return entries;
}

export interface WebDirSourceOptions {
  readonly cache?: ListingCache;
  /** The clock (ms since the epoch). */
  readonly now?: () => number;
  readonly timeoutMs?: number;
}

/**
 * What a request found out, or why it failed; `answered`: the server
 * answered, or the browser did not let the page read it (then the page of
 * the directory may still be read), not a time out.
 */
type Answer =
  { readonly entries: LogEntry[] } | { readonly failure: string; readonly answered: boolean };

export class WebDirSource implements LogSource {
  /** The root directory (its path ends with '/'). */
  readonly url: URL;
  /** How the server lists the directories; null until a directory is read. */
  listing: WebListing | null = null;
  private readonly cache: ListingCache;
  private readonly now: () => number;
  private readonly timeoutMs: number;
  /** The reading of each directory: one at a time for a directory. */
  private readonly reading = new Map<string, AbortController>();
  /** The root was reloaded: the lists of the directories not read since are not used. */
  private reloaded = false;
  /** The directories read from the server since the root was reloaded. */
  private readonly read = new Set<string>();

  constructor(url: URL, options: WebDirSourceOptions = {}) {
    this.url = new URL(url.href);
    this.cache = options.cache ?? NO_CACHE;
    this.now = options.now ?? Date.now;
    this.timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  }

  /** The host and the path: archive.robocup.info/Soccer/Simulation/2D/logs. */
  get name(): string {
    return `${this.url.host}${percentDecode(this.url.pathname).replace(/\/$/, '')}`;
  }

  get text(): string {
    return this.url.href;
  }

  get description(): string {
    return (
      `The game logs under ${percentDecode(this.url.href)} (listed by the web server: h5ai, ` +
      "or a page of links such as Apache's). A directory is read when it is opened."
    );
  }

  /** The URL of a directory under the root ("" for the root). */
  dirUrl(dir: string): URL {
    if (dir === '') {
      return new URL(this.url.href);
    }
    const url = new URL(this.url.href);
    url.pathname =
      url.pathname +
      dir
        .split('/')
        .map((part) => `${encodePathPart(part)}/`)
        .join('');
    return url;
  }

  /** Where the list of a directory is kept in the cache (another source of it shares it). */
  cacheKey(dir: string): string {
    return `web/${this.dirUrl(dir).href}`;
  }

  async list(dir: string, options: ListOptions = {}): Promise<Listing> {
    const { reload = false, signal } = options;
    signal?.throwIfAborted();
    if (reload && dir === '') {
      // The directories opened after this too, and how the server lists them.
      this.reloaded = true;
      this.read.clear();
      this.listing = null;
    }

    // One request at a time for a directory: the one before it gives way.
    this.reading.get(dir)?.abort();
    const mine = new AbortController();
    this.reading.set(dir, mine);
    const stop = signal ? AbortSignal.any([signal, mine.signal]) : mine.signal;
    try {
      if (!reload) {
        const cached = this.cache.get(this.cacheKey(dir));
        if (
          cached &&
          this.now() - cached.time < WEB_CACHE_SECONDS * 1000 &&
          (!this.reloaded || this.read.has(dir))
        ) {
          this.useKind(cached);
          return this.fromCache(cached, '');
        }
      }

      // h5ai first, until the server is found to list the directories by pages.
      let kind: WebListing = this.listing === 'index' ? 'index' : 'h5ai';
      let answer = await this.request(dir, kind, stop);
      if ('failure' in answer && answer.answered && kind === 'h5ai' && this.listing === null) {
        // The server answered, but not by h5ai, or the browser did not let
        // the POST be read: the page of the directory.
        kind = 'index';
        answer = await this.request(dir, kind, stop);
      }
      if ('failure' in answer) {
        stop.throwIfAborted();
        const cached = this.cache.get(this.cacheKey(dir));
        if (!cached) {
          throw new Error(answer.failure);
        }
        this.useKind(cached);
        return this.fromCache(cached, answer.failure);
      }

      this.listing ??= kind;
      // Kept for a day.
      this.read.add(dir);
      this.cache.set(this.cacheKey(dir), { time: this.now(), entries: answer.entries, kind });
      return { entries: answer.entries, notes: [] };
    } finally {
      if (this.reading.get(dir) === mine) {
        this.reading.delete(dir);
      }
    }
  }

  /** How the server lists the directories, from a list in the cache, if not found out yet. */
  private useKind(cached: CachedListing): void {
    if (this.listing === null && (cached.kind === 'h5ai' || cached.kind === 'index')) {
      this.listing = cached.kind;
    }
  }

  /**
   * A list in the cache, with a note of its time: `failure` is why the
   * server could not be read, or empty (the list is new).
   */
  private fromCache(cached: CachedListing, failure: string): Listing {
    const time = localTimeText(cached.time);
    return {
      entries: cached.entries,
      notes: [
        failure === ''
          ? `The list read at ${time} (read again a day later, or by Reload).`
          : `${failure} The list read at ${time} is shown.`,
      ],
    };
  }

  /** Asks the server for the list of a directory, by h5ai or by its page. */
  private async request(dir: string, kind: WebListing, stop: AbortSignal): Promise<Answer> {
    const url = this.dirUrl(dir);
    const init: RequestInit =
      kind === 'index'
        ? { headers: { Accept: 'text/html' } }
        : {
            method: 'POST',
            // A form: no request the browser asks the server about first.
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: h5aiRequestBody(url),
          };
    let body: string;
    try {
      const response = await fetch(url, {
        ...init,
        signal: requestSignal(stop, this.timeoutMs),
      });
      if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        return { failure: this.describeStatus(response, url), answered: true };
      }
      body = await response.text();
    } catch (error) {
      stop.throwIfAborted();
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        return {
          failure: `${this.url.host} did not answer for ${Math.round(this.timeoutMs / 1000)} seconds.`,
          answered: false,
        };
      }
      // The browser does not tell a refusal (CORS) from a network failure.
      return {
        failure:
          error instanceof TypeError
            ? `${this.url.host} may not let this page read the list, or it cannot be reached.`
            : error instanceof Error
              ? error.message
              : String(error),
        answered: error instanceof TypeError,
      };
    }
    stop.throwIfAborted();
    try {
      return {
        entries: kind === 'index' ? parseIndexPage(body, url, dir) : parseH5aiItems(body, url, dir),
      };
    } catch (error) {
      return { failure: error instanceof Error ? error.message : String(error), answered: true };
    }
  }

  /** Why the server answered with an error, for the user. */
  private describeStatus(response: Response, url: URL): string {
    if (response.status === 404) {
      return `${percentDecode(url.href)} is not found on the server.`;
    }
    return `HTTP ${response.status} ${response.statusText}`.trim();
  }
}
