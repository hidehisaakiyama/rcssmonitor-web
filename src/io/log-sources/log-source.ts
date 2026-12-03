// A source of game logs to list in File > Browse Game Logs (rcssmonitor
// src/log_source.h): a repository on GitHub, and later the directories that
// web servers list. docs/plan/2026-12-03-00_log-browser.md 4.1, S1, S2.
//
// rcssmonitor's sources tell what they read by signals (listed, failed,
// noted); here list() gives the entries and the notes together, rejects with
// an Error whose message is for the user, and is stopped by an AbortSignal.

/** A game log file, or a directory, in a source. */
export interface LogEntry {
  /** Under the source's root, separated by '/', without '/' at its ends. */
  readonly path: string;
  readonly directory: boolean;
  /** For a directory: whether its entries are known (if not, list() it when it is opened). */
  readonly listed: boolean;
  /** The bytes of a file; null if not known. */
  readonly size: number | null;
  /** The URL of a file; empty for a directory. */
  readonly url: string;
}

/** What list() read: the entries under a directory, and what to tell besides. */
export interface Listing {
  readonly entries: readonly LogEntry[];
  /** E.g. that the list came from the cache. */
  readonly notes: readonly string[];
}

export interface ListOptions {
  /** Read the list again from the server, not from the cache. */
  readonly reload?: boolean;
  readonly signal?: AbortSignal;
}

export interface LogSource {
  /** The name to show, e.g. "rcsoccersim/RoboCup2026". */
  readonly name: string;
  /** The text that makes this source again, as the user enters it (kept with the sources). */
  readonly text: string;
  /** What it is, for a tip. */
  readonly description: string;
  /**
   * Reads the entries under a directory ("" for the root). Rejects with an
   * Error telling the user why, or with the signal's reason when aborted.
   */
  list(dir: string, options?: ListOptions): Promise<Listing>;
}

/** A list kept in the cache, with when it was read. */
export interface CachedListing {
  /** When it was read (ms since the epoch). */
  readonly time: number;
  readonly entries: readonly LogEntry[];
  /** The server gave only a part of the list. */
  readonly truncated?: boolean;
  /**
   * How a web server listed the directory ("h5ai" or "index"), kept with
   * the list (docs/plan/2026-12-03-00_log-browser.md S19).
   */
  readonly kind?: string;
}

/**
 * Where the sources keep the lists they read (docs/plan/2026-12-03-00_log-browser.md
 * D3, S1): localStorage in the page (src/options/log-list-cache.ts), a Map in the tests.
 */
export interface ListingCache {
  get(key: string): CachedListing | undefined;
  set(key: string, value: CachedListing): void;
  remove(key: string): void;
}

/** A cache that keeps nothing. */
export const NO_CACHE: ListingCache = {
  get: () => undefined,
  set: () => {},
  remove: () => {},
};

/** A cache in memory (for the tests, and where nothing can be stored). */
export class MemoryListingCache implements ListingCache {
  readonly lists = new Map<string, CachedListing>();

  get(key: string): CachedListing | undefined {
    return this.lists.get(key);
  }

  set(key: string, value: CachedListing): void {
    this.lists.set(key, value);
  }

  remove(key: string): void {
    this.lists.delete(key);
  }
}

function isLogEntry(value: unknown): value is LogEntry {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const e = value as Record<string, unknown>;
  return (
    typeof e.path === 'string' &&
    typeof e.directory === 'boolean' &&
    typeof e.listed === 'boolean' &&
    (e.size === null || (typeof e.size === 'number' && Number.isFinite(e.size))) &&
    typeof e.url === 'string'
  );
}

/** Whether a value read back from a cache is a list (it may be of an older form, or broken). */
export function isCachedListing(value: unknown): value is CachedListing {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const c = value as Record<string, unknown>;
  return (
    typeof c.time === 'number' &&
    Number.isFinite(c.time) &&
    Array.isArray(c.entries) &&
    c.entries.every(isLogEntry) &&
    (c.truncated === undefined || typeof c.truncated === 'boolean') &&
    (c.kind === undefined || typeof c.kind === 'string')
  );
}

/**
 * Decodes the %XX of a URL's path as UTF-8, as Qt's
 * QUrl::fromPercentEncoding does: a '%' not followed by two hex digits
 * stays, and bytes that are not UTF-8 become U+FFFD; it never throws, as
 * decodeURIComponent does (docs/plan/2026-12-03-00_log-browser.md S13).
 */
export function percentDecode(text: string): string {
  const utf8 = new TextDecoder();
  return text.replace(/(?:%[0-9A-Fa-f]{2})+/g, (run) =>
    utf8.decode(Uint8Array.from(run.slice(1).split('%'), (hex) => parseInt(hex, 16))),
  );
}

const pad = (n: number) => String(n).padStart(2, '0');

/** A time to tell (the list read, a limit lifted), in the local time: "yyyy-MM-dd HH:mm". */
export function localTimeText(ms: number): string {
  const t = new Date(ms);
  return (
    `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())} ` +
    `${pad(t.getHours())}:${pad(t.getMinutes())}`
  );
}

/**
 * A part of a path in a URL, percent-encoded as Qt's QUrl::toPercentEncoding
 * does (all but A-Z a-z 0-9 - . _ ~), with '/' kept if `keepSlash`.
 * encodeURIComponent leaves ! ' ( ) * as they are; they are encoded too.
 */
export function encodePathPart(part: string, keepSlash = false): string {
  const encoded = encodeURIComponent(part).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return keepSlash ? encoded.replace(/%2F/g, '/') : encoded;
}

/** How long a request may take: 30 s, as rcssmonitor's (docs/plan/2026-12-03-00_log-browser.md S6). */
export const REQUEST_TIMEOUT_MS = 30_000;

/** `signal` (if any) and a time limit together, for fetch(). */
export function requestSignal(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}
