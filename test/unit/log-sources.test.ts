import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_LOG_SOURCES,
  missingDefaultSources,
  sameSource,
} from '../../src/io/log-sources/sources';
import { loadLogSources, saveLogSources } from '../../src/options/log-sources';
import { isMixedSource } from '../../src/ui/dialogs/add-source-dialog';

// The sources of File > Browse Game Logs, kept in localStorage
// (docs/plan/2026-12-03-00_log-browser.md S11; rcssmonitor's [GameLog]
// log_sources).

/** A localStorage stand-in for Node. */
function stubStorage(): Map<string, string> {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  });
  return data;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const ARCHIVE = 'https://archive.robocup.info/Soccer/Simulation/2D/logs/';

describe('the sources kept', () => {
  it('are the defaults of rcssmonitor at first', () => {
    expect(DEFAULT_LOG_SOURCES).toEqual(['rcsoccersim/RoboCup2026', ARCHIVE]);
    stubStorage();
    expect(loadLogSources()).toEqual(DEFAULT_LOG_SOURCES);
  });

  it('are kept under rcssmonitor-web.logSources, none too', () => {
    const data = stubStorage();
    saveLogSources(['o/r', ARCHIVE]);
    expect(data.get('rcssmonitor-web.logSources')).toBe(JSON.stringify(['o/r', ARCHIVE]));
    expect(loadLogSources()).toEqual(['o/r', ARCHIVE]);
    // None: not the defaults again.
    saveLogSources([]);
    expect(loadLogSources()).toEqual([]);
  });

  it('leave out what is not a text, and empty ones', () => {
    const data = stubStorage();
    data.set('rcssmonitor-web.logSources', JSON.stringify([' o/r ', 3, '', null, 'x/y']));
    expect(loadLogSources()).toEqual(['o/r', 'x/y']);
    data.set('rcssmonitor-web.logSources', '{');
    expect(loadLogSources()).toEqual(DEFAULT_LOG_SOURCES);
    data.set('rcssmonitor-web.logSources', '"o/r"');
    expect(loadLogSources()).toEqual(DEFAULT_LOG_SOURCES);
  });

  it('are the defaults without the storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new DOMException('denied', 'SecurityError');
      },
      setItem: () => {
        throw new DOMException('denied', 'SecurityError');
      },
    });
    expect(loadLogSources()).toEqual(DEFAULT_LOG_SOURCES);
    expect(() => saveLogSources(['o/r'])).not.toThrow();
  });
});

describe('a source a page cannot read (S12)', () => {
  it('is an http:// directory on another machine, from a page served over https', () => {
    const pages = 'https://hidehisaakiyama.github.io/rcssmonitor-web/';
    expect(isMixedSource('http://example.org/logs/', pages)).toBe(true);
    expect(isMixedSource('HTTP://example.org/logs', pages)).toBe(true);
    expect(isMixedSource('http://localhost:8000/logs/', pages)).toBe(false);
    expect(isMixedSource('https://example.org/logs/', pages)).toBe(false);
    expect(isMixedSource('o/r', pages)).toBe(false);
    expect(isMixedSource('http://github.com/o/r', pages)).toBe(false);
    expect(
      isMixedSource('http://example.org/logs/', 'file:///home/user/rcssmonitor-web.html'),
    ).toBe(false);
  });
});

describe('the default sources offered', () => {
  it('are those not in the list, compared in any case', () => {
    expect(missingDefaultSources([])).toEqual(DEFAULT_LOG_SOURCES);
    expect(missingDefaultSources(['RCSoccerSim/RoboCup2026'])).toEqual([ARCHIVE]);
    expect(missingDefaultSources(['o/r', ...DEFAULT_LOG_SOURCES])).toEqual([]);
    expect(sameSource('O/R', 'o/r')).toBe(true);
    expect(sameSource('o/r', 'o/r@dev')).toBe(false);
  });
});
