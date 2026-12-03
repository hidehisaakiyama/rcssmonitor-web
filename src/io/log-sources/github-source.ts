// The game logs in a public repository on GitHub (rcssmonitor
// src/github_log_source.cpp; docs/plan/2026-12-03-00_log-browser.md 4.1):
// the whole tree of the repository by one request of the Git Trees API
// (GET /repos/OWNER/REPO/git/trees/REF?recursive=1), and its files whose
// names are game logs, read from raw.githubusercontent.com (a file stored
// with Git LFS is read from media.githubusercontent.com by fetchLog()).
//
// GitHub allows 60 requests an hour without an account. So the list is
// kept in the cache, and read again only after an hour or by Reload. When
// GitHub cannot be read (e.g. the limit is used up), the list in the cache
// is shown, however old, with a note.
//
// From rcssmonitor (S7, S8): no User-Agent (the browser sends its own) and
// no X-GitHub-Api-Version (it is not a header a page may send to another
// site without asking first, which GitHub would have to answer); and the
// browser does not tell a refusal from a network failure.
import { isGameLog } from './log-file-name';
import {
  encodePathPart,
  localTimeText,
  NO_CACHE,
  REQUEST_TIMEOUT_MS,
  requestSignal,
  type ListingCache,
  type ListOptions,
  type Listing,
  type LogEntry,
  type LogSource,
} from './log-source';

/** How long the list in the cache is used without asking GitHub (s). */
export const GITHUB_CACHE_SECONDS = 60 * 60;

export const GITHUB_API_BASE = 'https://api.github.com';
export const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com';

export interface GitHubRepository {
  /** A user or an organization. */
  readonly owner: string;
  readonly repo: string;
  /** The branch, the tag or the commit; "HEAD" for the default branch. */
  readonly ref: string;
}

// A user or an organization: letters, digits and '-'; a repository:
// letters, digits, '.', '_' and '-'.
const PLAIN = /^([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)(?:@(\S+))?$/;
const PAGE =
  /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?(?:\/tree\/(\S+?))?\/?$/;

/**
 * Reads a repository: OWNER/REPO, OWNER/REPO@REF, or the URL of a
 * repository on GitHub (https://github.com/OWNER/REPO, .../tree/REF). Null
 * if it is not one.
 */
export function parseRepository(text: string): GitHubRepository | null {
  const t = text.trim();
  const m = PAGE.exec(t) ?? PLAIN.exec(t);
  if (!m?.[1] || !m[2] || m[2] === '.' || m[2] === '..') {
    return null;
  }
  return { owner: m[1], repo: m[2], ref: m[3] || 'HEAD' };
}

/** A repository as the user gives it: OWNER/REPO, or OWNER/REPO@REF. */
export function repositoryText({ owner, repo, ref }: GitHubRepository): string {
  return ref === '' || ref === 'HEAD' ? `${owner}/${repo}` : `${owner}/${repo}@${ref}`;
}

/** The answer was not a tree. */
const NOT_A_TREE = 'GitHub did not answer with a tree of files.';
const TRUNCATED = 'GitHub gave only a part of the list: the repository is too large.';

/**
 * The game logs in a tree answered by the Git Trees API, with their URLs
 * under `rawBase` (RAW/OWNER/REPO/REF, no '/' at the end). Throws an Error
 * if it is not a tree.
 */
export function parseTree(
  json: string,
  rawBase: string,
): { entries: LogEntry[]; truncated: boolean } {
  let root: unknown;
  try {
    root = JSON.parse(json);
  } catch {
    throw new Error(NOT_A_TREE);
  }
  const tree = (root as { tree?: unknown } | null)?.tree;
  if (typeof root !== 'object' || root === null || Array.isArray(root) || !Array.isArray(tree)) {
    throw new Error(NOT_A_TREE);
  }
  const entries: LogEntry[] = [];
  for (const item of tree as unknown[]) {
    const { path, type, size } = (item ?? {}) as Record<string, unknown>;
    if (type !== 'blob' || typeof path !== 'string' || !isGameLog(path.split('/').pop() ?? '')) {
      continue;
    }
    entries.push({
      path,
      directory: false,
      listed: true,
      size: typeof size === 'number' && Number.isFinite(size) && size >= 0 ? size : null,
      url: `${rawBase}/${encodePathPart(path, true)}`,
    });
  }
  return { entries, truncated: (root as { truncated?: unknown }).truncated === true };
}

export interface GitHubSourceOptions {
  readonly cache?: ListingCache;
  /** The server of the API (the tests give their own). */
  readonly apiBase?: string;
  /** The server of the files (the tests give their own). */
  readonly rawBase?: string;
  /** The clock (ms since the epoch). */
  readonly now?: () => number;
  readonly timeoutMs?: number;
}

export class GitHubSource implements LogSource {
  readonly repository: GitHubRepository;
  private readonly cache: ListingCache;
  private readonly apiBase: string;
  private readonly rawBase: string;
  private readonly now: () => number;
  private readonly timeoutMs: number;

  constructor(repository: GitHubRepository, options: GitHubSourceOptions = {}) {
    this.repository = { ...repository, ref: repository.ref || 'HEAD' };
    this.cache = options.cache ?? NO_CACHE;
    this.apiBase = options.apiBase ?? GITHUB_API_BASE;
    this.rawBase = options.rawBase ?? GITHUB_RAW_BASE;
    this.now = options.now ?? Date.now;
    this.timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  }

  get name(): string {
    return repositoryText(this.repository);
  }

  get text(): string {
    return this.name;
  }

  get description(): string {
    const ref = this.repository.ref;
    return `The game logs in the repository ${this.name} on GitHub (${
      ref === 'HEAD' ? 'its default branch' : ref
    }).`;
  }

  /** Where the list of this repository is kept in the cache (another source of it shares it). */
  get cacheKey(): string {
    const { owner, repo, ref } = this.repository;
    return `github/${owner}/${repo}/${ref}`;
  }

  /** The URL of the tree in the API. */
  get treeUrl(): string {
    const { owner, repo, ref } = this.repository;
    return (
      `${this.apiBase}/repos/${encodePathPart(owner)}/${encodePathPart(repo)}` +
      `/git/trees/${encodePathPart(ref, true)}?recursive=1`
    );
  }

  /** Where the files are: RAW/OWNER/REPO/REF. */
  get filesBase(): string {
    const { owner, repo, ref } = this.repository;
    return `${this.rawBase}/${encodePathPart(owner)}/${encodePathPart(repo)}/${encodePathPart(ref, true)}`;
  }

  /** The whole tree, whatever the directory. */
  async list(_dir: string, options: ListOptions = {}): Promise<Listing> {
    const { reload = false, signal } = options;
    signal?.throwIfAborted();
    if (!reload) {
      const cached = this.fromCache('');
      if (cached && this.now() - cached.time < GITHUB_CACHE_SECONDS * 1000) {
        return cached.listing;
      }
    }

    let json: string;
    try {
      const response = await fetch(this.treeUrl, {
        headers: { Accept: 'application/vnd.github+json' },
        signal: requestSignal(signal, this.timeoutMs),
      });
      if (!response.ok) {
        // The body of the error is not needed; let the connection go.
        void response.body?.cancel().catch(() => {});
        return this.failed(this.describeStatus(response), signal);
      }
      json = await response.text();
    } catch (error) {
      signal?.throwIfAborted();
      return this.failed(this.describeError(error), signal);
    }
    signal?.throwIfAborted();

    let parsed: { entries: LogEntry[]; truncated: boolean };
    try {
      parsed = parseTree(json, this.filesBase);
    } catch (error) {
      return this.failed(error instanceof Error ? error.message : String(error), signal);
    }
    // Kept for an hour.
    this.cache.set(this.cacheKey, {
      time: this.now(),
      entries: parsed.entries,
      ...(parsed.truncated ? { truncated: true } : {}),
    });
    return { entries: parsed.entries, notes: parsed.truncated ? [TRUNCATED] : [] };
  }

  /**
   * The list in the cache, with a note of its time: `failure` is why
   * GitHub could not be read, or empty (the cache is new).
   */
  private fromCache(failure: string): { listing: Listing; time: number } | null {
    const cached = this.cache.get(this.cacheKey);
    if (!cached) {
      return null;
    }
    const time = localTimeText(cached.time);
    const notes = [
      failure === ''
        ? `The list read at ${time} (read again an hour later, or by Reload).`
        : `${failure} The list read at ${time} is shown.`,
    ];
    if (cached.truncated) {
      notes.push(TRUNCATED);
    }
    return { listing: { entries: cached.entries, notes }, time: cached.time };
  }

  /** A failure: the list in the cache, however old, if there is one. */
  private failed(message: string, signal: AbortSignal | undefined): Listing {
    signal?.throwIfAborted();
    const cached = this.fromCache(message);
    if (!cached) {
      throw new Error(message);
    }
    return cached.listing;
  }

  /** Why GitHub answered with an error, for the user. */
  private describeStatus(response: Response): string {
    const { status } = response;
    if (
      (status === 403 || status === 429) &&
      response.headers.get('x-ratelimit-remaining') === '0'
    ) {
      const reset = Number(response.headers.get('x-ratelimit-reset'));
      const until =
        Number.isFinite(reset) && reset > 0 ? ` until ${localTimeText(reset * 1000)}` : '';
      return `GitHub allows 60 requests an hour without an account, and they are used up${until}.`;
    }
    if (status === 404) {
      return `${this.name} is not found on GitHub: the repository is not public, or the branch is not there.`;
    }
    return `HTTP ${status} ${response.statusText}`.trim();
  }

  /** Why the request failed, for the user. */
  private describeError(error: unknown): string {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return `GitHub did not answer for ${Math.round(this.timeoutMs / 1000)} seconds.`;
    }
    if (error instanceof TypeError) {
      // The browser does not tell a refusal (CORS) from a network failure.
      return 'GitHub may not let this page read the list, or it cannot be reached.';
    }
    return error instanceof Error ? error.message : String(error);
  }
}
