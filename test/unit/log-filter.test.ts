import { describe, expect, it } from 'vitest';
import { parseLogFileName } from '../../src/io/log-sources/log-file-name';
import {
  isEmptyFilter,
  makeFilter,
  matchesFilter,
  NO_FILTER,
  resultOf,
  type LogFilter,
} from '../../src/io/log-sources/log-filter';

// rcssmonitor test/test_log_filter.cpp (docs/plan/2026-12-03-00_log-browser.md 4.3).

// Games of RoboCup 2026 (and one of 2023).
const GAMES = [
  '202607050404-HELIOS2026_0-vs-YuShan2026_1.rcg.gz', // 0: HELIOS loses on the left
  '202607050150-TitasDaRobotica_0_2-vs-HELIOS2026_0_3.rcg.gz', // 1: HELIOS wins the shootout on the right
  '202607040043-HELIOS2026_0-vs-ITAndroids_0.rcg.gz', // 2: a draw
  '202607031200-HELIOS2026_5-vs-Oxsy_0.rcg.gz', // 3: HELIOS wins on the left
  '202607050025-FRA-UNIted_0_4-vs-NexusPrime_0_2.rcg.gz', // 4: FRA-UNIted wins the shootout
  '20230709123628-HELIOS2023_1-vs-CYRUS_0.rcg.gz', // 5: 2023
  'game.rcg', // 6: not read
];

/** The indexes of the games that match. */
const matching = (f: LogFilter) =>
  GAMES.flatMap((g, i) => (matchesFilter(f, parseLogFileName(g), g) ? [String(i)] : [])).join(' ');

describe('the filter of the game logs', () => {
  it('has no condition at first, and the texts trimmed', () => {
    expect(isEmptyFilter(NO_FILTER)).toBe(true);
    expect(matching(NO_FILTER)).toBe('0 1 2 3 4 5 6');
    expect(isEmptyFilter(makeFilter({ team: '  ' }))).toBe(true);
    const f = makeFilter({ team: ' helios ' });
    expect(f.team).toBe('helios');
    expect(isEmptyFilter(f)).toBe(false);
    for (const g of [
      makeFilter({ side: 'left' }),
      makeFilter({ opponent: 'x' }),
      makeFilter({ result: 'draw' }),
      makeFilter({ from: '2026-01-01' }),
      makeFilter({ to: '2026-01-01' }),
    ]) {
      expect(isEmptyFilter(g)).toBe(false);
    }
  });

  it('sees a result by the goals; in a tie, by the shootout if any', () => {
    expect(resultOf(2, null, 1, null)).toBe('win');
    expect(resultOf(0, null, 3, null)).toBe('loss');
    expect(resultOf(1, null, 1, null)).toBe('draw');
    expect(resultOf(0, 4, 0, 2)).toBe('win');
    expect(resultOf(1, 2, 1, 3)).toBe('loss');
    expect(resultOf(1, 3, 1, 3)).toBe('draw');
    // The goals first.
    expect(resultOf(2, 0, 1, 5)).toBe('win');
  });

  it.each<[string, Partial<LogFilter>, string]>([
    // a team
    ['a team', { team: 'helios' }, '0 1 2 3 5'],
    ['a part of the name', { team: 'HELIOS2026' }, '0 1 2 3'],
    ['on the left', { team: 'helios', side: 'left' }, '0 2 3 5'],
    ['on the right', { team: 'helios', side: 'right' }, '1'],
    ["a name with '-'", { team: 'fra-united' }, '4'],
    ['the name of a log not read', { team: 'game' }, '6'],
    ['no team', { team: 'nobody' }, ''],
    // both teams
    ['a match', { team: 'helios', opponent: 'yushan' }, '0'],
    ['a match, either way', { team: 'yushan', opponent: 'helios' }, '0'],
    ['a match, the left one given', { team: 'yushan', side: 'left', opponent: 'helios' }, ''],
    ['a match, the right one given', { team: 'yushan', side: 'right', opponent: 'helios' }, '0'],
    ['an opponent only', { opponent: 'oxsy' }, '3'],
    ['an opponent on the right', { side: 'left', opponent: 'helios' }, '1'],
    // the result of the team
    ['wins', { team: 'helios', result: 'win' }, '1 3 5'],
    ['draws', { team: 'helios', result: 'draw' }, '2'],
    ['losses', { team: 'helios', result: 'loss' }, '0'],
    ['wins on the left', { team: 'helios', side: 'left', result: 'win' }, '3 5'],
    ['a shootout lost', { team: 'titas', result: 'loss' }, '1'],
    ['the wins of the left', { side: 'left', result: 'win' }, '3 4 5'],
    ['the wins of the right', { side: 'right', result: 'win' }, '0 1'],
    ['a win against', { team: 'helios', opponent: 'oxsy', result: 'win' }, '3'],
    ['a loss against', { team: 'oxsy', opponent: 'helios', result: 'loss' }, '3'],
    // the days, both ends included
    ['a year', { from: '2023-01-01', to: '2023-12-31' }, '5'],
    ['from a day', { from: '2026-07-05' }, '0 1 4'],
    ['until a day', { to: '2026-07-04' }, '2 3 5'],
    ['a day', { from: '2026-07-04', to: '2026-07-04' }, '2'],
    ['the days and a team', { team: 'helios', result: 'win', from: '2026-01-01' }, '1 3'],
    ['reversed', { from: '2026-07-05', to: '2026-07-04' }, ''],
  ])('matches %s', (_what, fields, games) => {
    expect(matching(makeFilter(fields))).toBe(games);
  });
});
