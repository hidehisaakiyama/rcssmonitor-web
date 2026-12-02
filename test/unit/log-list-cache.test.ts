import { describe, expect, it } from 'vitest';
import type { CachedListing, LogEntry } from '../../src/io/log-sources/log-source';
import { LocalListingCache, LOG_LIST_CACHE_LIMIT } from '../../src/options/log-list-cache';

/** A localStorage stand-in for Node; `quota` characters at most, as browsers refuse more. */
class TestStorage implements Storage {
  readonly data = new Map<string, string>();

  constructor(private readonly quota = Number.POSITIVE_INFINITY) {}

  get length(): number {
    return this.data.size;
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    let used = key.length + value.length;
    for (const [k, v] of this.data) {
      if (k !== key) {
        used += k.length + v.length;
      }
    }
    if (used > this.quota) {
      throw new DOMException('full', 'QuotaExceededError');
    }
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  clear(): void {
    this.data.clear();
  }
}

const entry = (path: string, size: number | null = 100): LogEntry => ({
  path,
  directory: false,
  listed: true,
  size,
  url: `https://raw.example.org/${path}`,
});

const list = (time: number, n = 1): CachedListing => ({
  time,
  entries: Array.from({ length: n }, (_, i) => entry(`logs/${String(i).padStart(4, '0')}.rcg.gz`)),
});

const KEY = 'rcssmonitor-web.logList.';

describe('LocalListingCache', () => {
  it('keeps a list, and gives it back', () => {
    const storage = new TestStorage();
    const cache = new LocalListingCache(storage);
    const l: CachedListing = {
      time: 1000,
      entries: [entry('a.rcg'), entry('b.rcg', null)],
      truncated: true,
    };
    cache.set('github/o/r/HEAD', l);
    expect([...storage.data.keys()]).toEqual([`${KEY}github/o/r/HEAD`]);
    expect(cache.get('github/o/r/HEAD')).toEqual(l);
    expect(cache.get('github/o/r/main')).toBeUndefined();
    cache.remove('github/o/r/HEAD');
    expect(storage.data.size).toBe(0);
  });

  it('leaves out a list of another form, or broken', () => {
    const storage = new TestStorage();
    const cache = new LocalListingCache(storage);
    const set = (v: string) => storage.setItem(`${KEY}x`, v);
    set(JSON.stringify({ v: 2, list: list(1) }));
    expect(cache.get('x')).toBeUndefined();
    set('{');
    expect(cache.get('x')).toBeUndefined();
    set(JSON.stringify({ v: 1, list: { time: 'now', entries: [] } }));
    expect(cache.get('x')).toBeUndefined();
    set(JSON.stringify({ v: 1, list: { time: 1, entries: [{ path: 'a' }] } }));
    expect(cache.get('x')).toBeUndefined();
    set(JSON.stringify({ v: 1, list: list(1) }));
    expect(cache.get('x')).toEqual(list(1));
  });

  it('removes the lists read longest ago to stay within its limit', () => {
    const storage = new TestStorage();
    storage.setItem('rcssmonitor-web.settings', '{}');
    // An item of 10 entries (and a time of 4 digits, as all here).
    const one = JSON.stringify({ v: 1, list: list(1000, 10) }).length + KEY.length + 1;
    const cache = new LocalListingCache(storage, one * 3);
    cache.set('b', list(2000, 10));
    cache.set('a', list(1000, 10));
    cache.set('c', list(3000, 10));
    expect(cache.get('a')).toBeDefined();
    // A fourth: the oldest (a) goes.
    cache.set('d', list(4000, 10));
    expect(cache.get('a')).toBeUndefined();
    expect(['b', 'c', 'd'].every((k) => cache.get(k))).toBe(true);
    // One kept again takes its place, not another's.
    cache.set('b', list(5000, 10));
    expect(['b', 'c', 'd'].every((k) => cache.get(k))).toBe(true);
    // The settings are not the cache's.
    expect(storage.getItem('rcssmonitor-web.settings')).toBe('{}');
    // A list larger than the limit is not kept (nor an older one of it).
    cache.set('c', list(6000, 50));
    expect(cache.get('c')).toBeUndefined();
    expect(cache.get('b')).toBeDefined();
  });

  it('removes the other lists once when the storage is full, else keeps nothing', () => {
    const one = JSON.stringify({ v: 1, list: list(1000, 10) }).length + KEY.length + 1;
    const storage = new TestStorage(one * 2 + 100);
    storage.setItem('rcssmonitor-web.settings', 'x'.repeat(50));
    const cache = new LocalListingCache(storage);
    cache.set('a', list(1000, 10));
    cache.set('b', list(2000, 10));
    expect(cache.get('a')).toBeDefined();
    cache.set('c', list(3000, 10));
    expect(cache.get('c')).toBeDefined();
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBeUndefined();
    expect(storage.getItem('rcssmonitor-web.settings')).toHaveLength(50);
    // Not even alone: not kept, and no error.
    expect(() => cache.set('d', list(4000, 30))).not.toThrow();
    expect(cache.get('d')).toBeUndefined();
  });

  it('works without the storage', () => {
    const none = new LocalListingCache(null);
    none.set('a', list(1));
    expect(none.get('a')).toBeUndefined();
    const refusing = {
      get length(): number {
        throw new DOMException('denied', 'SecurityError');
      },
      key: () => null,
      getItem: () => {
        throw new DOMException('denied', 'SecurityError');
      },
      setItem: () => {
        throw new DOMException('denied', 'SecurityError');
      },
      removeItem: () => {
        throw new DOMException('denied', 'SecurityError');
      },
      clear: () => {},
    } as Storage;
    const cache = new LocalListingCache(refusing);
    expect(() => cache.set('a', list(1))).not.toThrow();
    expect(cache.get('a')).toBeUndefined();
    expect(() => cache.remove('a')).not.toThrow();
  });

  it('has a limit of 1 MB (D3)', () => {
    expect(LOG_LIST_CACHE_LIMIT).toBe(1024 * 1024);
  });
});
