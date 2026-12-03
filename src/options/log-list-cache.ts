// The lists of game logs read by File > Browse Game Logs, kept in
// localStorage (docs/plan/2026-12-03-00_log-browser.md D3, 4.1): one item
// for each source and directory, under rcssmonitor-web.logList.
//
// rcssmonitor keeps the servers' answers in files; here the lists read from
// them are kept (paths, sizes and URLs), within LOG_LIST_CACHE_LIMIT. When
// they would go over it, or the storage refuses one (it is full, or not
// there at all), the lists read longest ago are removed first. Without the
// storage the lists are read again each time.
import {
  isCachedListing,
  type CachedListing,
  type ListingCache,
} from '../io/log-sources/log-source';

const PREFIX = 'rcssmonitor-web.logList.';

/** The form of the items; an item of another form is not used. */
const VERSION = 1;

/**
 * The most characters of all the lists together: about 1 MB of the 5 MB or
 * so a page has (docs/plan/2026-12-03-00_log-browser.md D6). The list of
 * RoboCup2026 (144 logs) takes about 31,000.
 */
export const LOG_LIST_CACHE_LIMIT = 1024 * 1024;

/** The storage, or null where it cannot be had (blocked, some file:// setups). */
function defaultStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

interface Item {
  readonly key: string;
  readonly time: number;
  readonly length: number;
}

export class LocalListingCache implements ListingCache {
  constructor(
    private readonly storage: Storage | null = defaultStorage(),
    private readonly limit = LOG_LIST_CACHE_LIMIT,
  ) {}

  get(key: string): CachedListing | undefined {
    try {
      const text = this.storage?.getItem(PREFIX + key);
      if (text === null || text === undefined) {
        return undefined;
      }
      const value = JSON.parse(text) as { v?: unknown; list?: unknown };
      return value.v === VERSION && isCachedListing(value.list) ? value.list : undefined;
    } catch {
      return undefined;
    }
  }

  set(key: string, list: CachedListing): void {
    const storage = this.storage;
    if (!storage) {
      return;
    }
    const name = PREFIX + key;
    const text = JSON.stringify({ v: VERSION, list });
    try {
      // The others, the oldest first; this one is replaced.
      const others = this.items().filter((i) => i.key !== name);
      if (name.length + text.length > this.limit) {
        storage.removeItem(name);
        return;
      }
      let total = others.reduce((sum, i) => sum + i.length, name.length + text.length);
      for (const old of others) {
        if (total <= this.limit) {
          break;
        }
        storage.removeItem(old.key);
        total -= old.length;
      }
      try {
        storage.setItem(name, text);
      } catch {
        // Full: without the other lists, once more.
        for (const old of this.items()) {
          if (old.key !== name) {
            storage.removeItem(old.key);
          }
        }
        storage.setItem(name, text);
      }
    } catch {
      // Not kept: read again next time.
    }
  }

  remove(key: string): void {
    try {
      this.storage?.removeItem(PREFIX + key);
    } catch {
      // nothing to do
    }
  }

  /** The lists kept, the oldest first (those not read back first of all). */
  private items(): Item[] {
    const storage = this.storage;
    if (!storage) {
      return [];
    }
    const items: Item[] = [];
    for (let i = 0; i < storage.length; ++i) {
      const key = storage.key(i);
      if (key === null || !key.startsWith(PREFIX)) {
        continue;
      }
      const text = storage.getItem(key) ?? '';
      let time = Number.NEGATIVE_INFINITY;
      try {
        const t = (JSON.parse(text) as { list?: { time?: unknown } }).list?.time;
        if (typeof t === 'number') {
          time = t;
        }
      } catch {
        // broken: removed first
      }
      items.push({ key, time, length: key.length + text.length });
    }
    return items.sort((a, b) => a.time - b.time);
  }
}
