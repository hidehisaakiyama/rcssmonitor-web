import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatFileSize } from '../../src/core/number-format';
import { parseTree } from '../../src/io/log-sources/github-source';
import type { LogEntry } from '../../src/io/log-sources/log-source';
import { makeFilter, matchesFilter, type LogFilter } from '../../src/io/log-sources/log-filter';
import {
  applyListing,
  buildLogTree,
  countNodes,
  DATE_COLUMN,
  dayRange,
  filterTree,
  initiallyExpanded,
  parentPath,
  SIZE_COLUMN,
  statusText,
  visibleRows,
  type LogNode,
} from '../../src/ui/dialogs/log-tree';
import { fixturePath } from './helpers';

// rcssmonitor test/test_log_browser_dialog.cpp: the tree of a source with
// logs in directories (as GitHub's), and a directory read later (as the
// archive's). docs/plan/2026-12-03-00_log-browser.md S15.

const LEFT_COLUMN = 1;
const SCORE_COLUMN = 2;
const RIGHT_COLUMN = 3;

const log = (path: string, size: number): LogEntry => ({
  path,
  directory: false,
  listed: true,
  size,
  url: `https://example.org/${path}`,
});
const dir = (path: string, listed: boolean): LogEntry => ({
  path,
  directory: true,
  listed,
  size: null,
  url: '',
});

const HELIOS_YUSHAN = '2026/Finals/202607050404-HELIOS2026_0-vs-YuShan2026_1.rcg.gz';
const FRA_NEXUS = '2026/Finals/202607050025-FRA-UNIted_0_4-vs-NexusPrime_0_2.rcg.gz';
const HELIOS_OXSY = '2026/GroupA/202607031200-HELIOS2026_5-vs-Oxsy_0.rcg.gz';
const A_B = '2026/202607010000-A_1-vs-B_0.rcg.gz';
const OTHER = 'other/game.rcg';

const ENTRIES = [
  log(HELIOS_YUSHAN, 5000000),
  log(FRA_NEXUS, 900000),
  log(HELIOS_OXSY, 4000000),
  log(A_B, 10),
  log(OTHER, 2048),
  dir('2004', false),
];

const names = (nodes: readonly LogNode[]) => nodes.map((n) => n.cells[DATE_COLUMN]);

function find(root: LogNode, path: string): LogNode | undefined {
  for (const child of root.children) {
    if (child.path === path) {
      return child;
    }
    const found = find(child, path);
    if (found) {
      return found;
    }
  }
  return undefined;
}

/** The rows under a directory, with every directory open. */
function sortedChildren(root: LogNode, path: string, column: number, ascending: boolean): string[] {
  const all = new Set<string>();
  const open = (n: LogNode) =>
    n.children.filter((c) => c.directory).forEach((c) => (all.add(c.path), open(c)));
  open(root);
  const level = path === '' ? 1 : path.split('/').length + 1;
  return visibleRows(root, all, column, ascending)
    .filter((r) => r.level === level && parentPath(r.node.path) === path)
    .map((r) => r.node.cells[column === DATE_COLUMN ? DATE_COLUMN : LEFT_COLUMN] ?? '');
}

describe('the tree of the logs', () => {
  it('has the directories of the paths, before the logs', () => {
    const root = buildLogTree(ENTRIES);
    const rows = visibleRows(root, new Set(), DATE_COLUMN, true);
    expect(names(rows.map((r) => r.node))).toEqual(['2004', '2026', 'other']);
    expect(rows.every((r) => r.level === 1)).toBe(true);
    const year = find(root, '2026');
    expect(
      year && names(visibleRows(year, new Set(), DATE_COLUMN, true).map((r) => r.node)),
    ).toEqual(['Finals', 'GroupA', '2026-07-01 00:00']);
  });

  it("shows a log's date, teams, score and size, and a log of another name by its name", () => {
    const root = buildLogTree(ENTRIES);
    const game = find(root, FRA_NEXUS);
    expect(game?.cells).toEqual([
      '2026-07-05 00:25',
      'FRA-UNIted',
      '0 (4) - 0 (2)',
      'NexusPrime',
      formatFileSize(900000),
    ]);
    expect(game?.entry?.url).toBe(`https://example.org/${FRA_NEXUS}`);
    const other = find(root, OTHER);
    expect(other?.cells).toEqual(['game.rcg', '', '', '', '2.0 KB']);
    expect(other?.game).toBeNull();
    expect(find(root, '2026')?.entry).toBeNull();
  });

  it('marks a directory not read yet, and counts the logs', () => {
    const root = buildLogTree(ENTRIES);
    expect(find(root, '2004')?.listed).toBe(false);
    expect(find(root, '2026')?.listed).toBe(true);
    expect(countNodes(root)).toEqual({ logs: 5, unread: 1 });
    // Its entries read (the source marks it listed then): no longer.
    const read = buildLogTree([
      ...ENTRIES.filter((e) => e.path !== '2004'),
      dir('2004', true),
      log('2004/200407031414-Mersad_3-vs-TsinghuAeolus_2.rcg.gz', 800),
      dir('2004/round1', false),
    ]);
    expect(countNodes(read)).toEqual({ logs: 6, unread: 1 });
    expect(
      names(
        visibleRows(find(read, '2004') as LogNode, new Set(), DATE_COLUMN, true).map((r) => r.node),
      ),
    ).toEqual(['round1', '2004-07-03 14:14']);
  });

  it('opens a directory alone, and one alone in it, at first', () => {
    expect(initiallyExpanded(buildLogTree(ENTRIES))).toEqual([]);
    const github = parseTree(
      readFileSync(fixturePath('log-sources/github_tree.json'), 'utf8'),
      'https://raw',
    ).entries;
    // logs/ has Finals, GroupA and GroupQ.
    expect(initiallyExpanded(buildLogTree(github))).toEqual(['logs']);
    expect(initiallyExpanded(buildLogTree([log('a/b/c/x.rcg', 1)]))).toEqual(['a', 'a/b', 'a/b/c']);
    expect(initiallyExpanded(buildLogTree([log('a/b/x.rcg', 1), log('a/y.rcg', 1)]))).toEqual([
      'a',
    ]);
    // Not one to read first.
    expect(initiallyExpanded(buildLogTree([dir('2004', false)]))).toEqual([]);
  });

  it('shows the rows of the open directories, indented', () => {
    const root = buildLogTree(ENTRIES);
    const rows = visibleRows(root, new Set(['2026', '2026/Finals']), DATE_COLUMN, true);
    expect(rows.map((r) => [r.node.cells[DATE_COLUMN], r.level])).toEqual([
      ['2004', 1],
      ['2026', 1],
      ['Finals', 2],
      ['2026-07-05 00:25', 3],
      ['2026-07-05 04:04', 3],
      ['GroupA', 2],
      ['2026-07-01 00:00', 2],
      ['other', 1],
    ]);
    // A directory closed hides what is in it, open or not.
    expect(visibleRows(root, new Set(['2026/Finals']), DATE_COLUMN, true)).toHaveLength(3);
  });
});

describe('the order of the tree', () => {
  const root = buildLogTree(ENTRIES);

  it('sorts by the date, the directories first in either order', () => {
    expect(sortedChildren(root, '2026/Finals', DATE_COLUMN, true)).toEqual([
      '2026-07-05 00:25',
      '2026-07-05 04:04',
    ]);
    expect(sortedChildren(root, '2026/Finals', DATE_COLUMN, false)).toEqual([
      '2026-07-05 04:04',
      '2026-07-05 00:25',
    ]);
    expect(sortedChildren(root, '2026', DATE_COLUMN, false)).toEqual([
      'GroupA',
      'Finals',
      '2026-07-01 00:00',
    ]);
  });

  it('sorts by the size, not by its text ("4.8 MB" < "878.9 KB")', () => {
    expect(sortedChildren(root, '2026/Finals', SIZE_COLUMN, true)).toEqual([
      'FRA-UNIted',
      'HELIOS2026',
    ]);
    expect(sortedChildren(root, '2026', SIZE_COLUMN, true)).toEqual(['', '', 'A']);
    expect(sortedChildren(root, '2026/Finals', SIZE_COLUMN, false)).toEqual([
      'HELIOS2026',
      'FRA-UNIted',
    ]);
    expect(sortedChildren(root, '2026', SIZE_COLUMN, false)).toEqual(['', '', 'A']);
    expect(sortedChildren(root, '', SIZE_COLUMN, true)).toHaveLength(3);
  });

  it('sorts by a team, or the score, by their text', () => {
    const right = visibleRows(find(root, '2026/Finals') as LogNode, new Set(), RIGHT_COLUMN, true);
    expect(right.map((r) => r.node.cells[RIGHT_COLUMN])).toEqual(['NexusPrime', 'YuShan2026']);
    const games = buildLogTree([
      log('202607050404-A_3-vs-B_0.rcg', 1),
      log('202607050405-C_1-vs-D_2.rcg', 1),
      log('202607050406-E_2-vs-F_2.rcg', 1),
    ]);
    const score = (ascending: boolean) =>
      visibleRows(games, new Set(), SCORE_COLUMN, ascending).map((r) => r.node.cells[SCORE_COLUMN]);
    expect(score(true)).toEqual(['1 - 2', '2 - 2', '3 - 0']);
    expect(score(false)).toEqual(['3 - 0', '2 - 2', '1 - 2']);
  });

  it('sorts a log of another name by its name, with the dates', () => {
    const r = buildLogTree([
      log('202607050404-A_0-vs-B_1.rcg', 1),
      log('game.rcg', 1),
      log('19.rcg', 1),
    ]);
    expect(names(visibleRows(r, new Set(), DATE_COLUMN, true).map((x) => x.node))).toEqual([
      '19.rcg',
      '2026-07-05 04:04',
      'game.rcg',
    ]);
  });
});

describe('what a source read', () => {
  const byPath = (entries: LogEntry[]) => new Map(entries.map((e) => [e.path, e]));
  const MERSAD = '2004/200407031414-Mersad_3-vs-TsinghuAeolus_2.rcg.gz';

  it("goes under its directory, which is then read (rcssmonitor's handleListed)", () => {
    const entries = byPath(ENTRIES);
    applyListing(entries, '2004', [log(MERSAD, 800), dir('2004/round1', false)]);
    expect(entries.get('2004')?.listed).toBe(true);
    expect(entries.get(MERSAD)?.size).toBe(800);
    const root = buildLogTree(entries.values());
    expect(countNodes(root)).toEqual({ logs: 6, unread: 1 });
    expect(find(root, '2004')?.listed).toBe(true);

    // Read again: what was under it is replaced, and nothing else.
    applyListing(entries, '2004', [log('2004/other.rcg', 1)]);
    expect([...entries.keys()].filter((p) => p.startsWith('2004/'))).toEqual(['2004/other.rcg']);
    expect(entries.has(HELIOS_YUSHAN)).toBe(true);
    // Not a directory beside it with a name that starts the same.
    entries.set('20045/x.rcg', log('20045/x.rcg', 1));
    applyListing(entries, '2004', []);
    expect(entries.has('20045/x.rcg')).toBe(true);
  });

  it('replaces everything for the root', () => {
    const entries = byPath(ENTRIES);
    applyListing(entries, '', [dir('RCAP', false)]);
    expect([...entries.keys()]).toEqual(['RCAP']);
    expect(entries.get('RCAP')?.listed).toBe(false);
  });
});

describe('the filter of the tree', () => {
  // rcssmonitor's TestLogBrowserDialog::filter.
  const root = buildLogTree(ENTRIES);
  const apply = (fields: Partial<LogFilter> | null) => {
    const f = fields && makeFilter(fields);
    return filterTree(root, f ? (node) => matchesFilter(f, node.game, node.name) : null);
  };
  /** The status the dialog shows for a filter. */
  const status = (fields: Partial<LogFilter>) => {
    const { logs, unread } = countNodes(root);
    return statusText(logs, apply(fields).shown, unread, '');
  };

  it('shows the logs of a team, the directories with them opened, and those not read yet', () => {
    const r = apply({ team: 'helios' });
    expect(r.shown).toBe(2);
    for (const path of [FRA_NEXUS, A_B, OTHER, 'other']) {
      expect(r.hidden.has(path)).toBe(true);
    }
    for (const path of [HELIOS_YUSHAN, HELIOS_OXSY, '2004', '2026', '2026/Finals', '2026/GroupA']) {
      expect(r.hidden.has(path)).toBe(false);
    }
    expect(r.expand.sort()).toEqual(['2026', '2026/Finals', '2026/GroupA']);
    expect(status({ team: 'helios' })).toBe('2 of 5 game logs.');
    // The rows shown, with those directories open.
    const rows = visibleRows(root, new Set(r.expand), DATE_COLUMN, true, r.hidden);
    expect(names(rows.map((x) => x.node))).toEqual([
      '2004',
      '2026',
      'Finals',
      '2026-07-05 04:04',
      'GroupA',
      '2026-07-03 12:00',
    ]);
  });

  it('shows all, and opens nothing, without a filter', () => {
    const r = apply(null);
    expect(r.shown).toBe(5);
    expect(r.hidden.size).toBe(0);
    expect(r.expand).toEqual([]);
    expect(status({})).toBe('5 game logs.');
  });

  it('takes the side, the opponent and the result of the team', () => {
    expect(status({ team: 'Yushan' })).toBe('1 of 5 game logs.');
    expect(status({ team: 'game' })).toBe('1 of 5 game logs.');
    expect(apply({ team: 'game' }).hidden.has(OTHER)).toBe(false);
    expect(status({ team: 'yushan', side: 'left' })).toBe('0 of 5 game logs.');
    expect(status({ team: 'yushan', side: 'right' })).toBe('1 of 5 game logs.');
    expect(status({ team: 'helios', opponent: 'OXSY' })).toBe('1 of 5 game logs.');
    expect(apply({ team: 'helios', result: 'loss' }).hidden.has(HELIOS_YUSHAN)).toBe(false);
    // A winner: not the log of another name.
    expect(status({ result: 'win' })).toBe('4 of 5 game logs.');
    // FRA-UNIted won the shootout.
    expect(apply({ side: 'left', result: 'win' }).hidden.has(FRA_NEXUS)).toBe(false);
    expect(status({ side: 'left', result: 'win' })).toBe('3 of 5 game logs.');
  });

  it('takes the days, both ends included; the days of the logs are the first ones', () => {
    expect(dayRange(root)).toEqual({ first: '2026-07-01', last: '2026-07-05' });
    expect(status({ from: '2026-07-01' })).toBe('4 of 5 game logs.');
    const late = apply({ from: '2026-07-05' });
    expect(late.hidden.has(HELIOS_YUSHAN) || late.hidden.has(FRA_NEXUS)).toBe(false);
    expect(late.hidden.has(HELIOS_OXSY)).toBe(true);
    expect(status({ from: '2026-07-05' })).toBe('2 of 5 game logs.');
    expect(status({ from: '2026-07-02', to: '2026-07-04' })).toBe('1 of 5 game logs.');
    // The logs read later: the days follow them.
    const read = buildLogTree([
      ...ENTRIES.filter((e) => e.path !== '2004'),
      dir('2004', true),
      log('2004/200407031414-Mersad_3-vs-TsinghuAeolus_2.rcg.gz', 800),
    ]);
    expect(dayRange(read)).toEqual({ first: '2004-07-03', last: '2026-07-05' });
    expect(dayRange(buildLogTree([log('game.rcg', 1)]))).toBeNull();
  });

  it('hides a directory read with no log shown', () => {
    const read = buildLogTree([dir('empty', true), log('a/202607010000-A_1-vs-B_0.rcg', 1)]);
    const f = makeFilter({ team: 'nobody' });
    const r = filterTree(read, (node) => matchesFilter(f, node.game, node.name));
    expect([...r.hidden].sort()).toEqual(['a', 'a/202607010000-A_1-vs-B_0.rcg', 'empty']);
    expect(r.expand).toEqual([]);
  });
});

describe('the status of the list', () => {
  it('tells the number of logs, and the note of the source after it', () => {
    expect(statusText(5, 5, 1, '')).toBe('5 game logs.');
    expect(statusText(1, 1, 0, '')).toBe('1 game log.');
    expect(statusText(0, 0, 0, '')).toBe('0 game logs.');
    expect(statusText(5, 5, 0, 'The list read at 2026-11-24 10:00.')).toBe(
      '5 game logs. The list read at 2026-11-24 10:00.',
    );
    expect(statusText(6, 2, 0, '')).toBe('2 of 6 game logs.');
  });

  it('does not tell "0 game logs." before a note, or a failure', () => {
    expect(statusText(0, 0, 0, 'Reading the list...')).toBe('Reading the list...');
    expect(statusText(0, 0, 0, 'The server did not answer.')).toBe('The server did not answer.');
  });

  it('asks to open a directory when its logs are in the directories', () => {
    expect(statusText(0, 0, 3, '')).toBe('Open a directory to list its game logs.');
    expect(statusText(0, 0, 3, 'Reading 2004...')).toBe(
      'Open a directory to list its game logs. Reading 2004...',
    );
  });
});
