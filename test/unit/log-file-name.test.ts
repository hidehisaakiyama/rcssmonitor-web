import { describe, expect, it } from 'vitest';
import { formatFileSize } from '../../src/core/number-format';
import {
  dateKey,
  dateText,
  isGameLog,
  parseLogFileName,
  scoreText,
} from '../../src/io/log-sources/log-file-name';

// rcssmonitor test/test_log_file_name.cpp: names of the logs of RoboCup 2026
// on GitHub, and of the archive (2004 to 2023).

describe('parseLogFileName', () => {
  const cases: [string, string, string, string, string][] = [
    // name, date, left, right, score
    [
      '202607050404-HELIOS2026_0-vs-YuShan2026_1.rcg.gz',
      '2026-07-05 04:04:00',
      'HELIOS2026',
      'YuShan2026',
      '0 - 1',
    ],
    ['202607042328-KETE_1-vs-FC-AIT_2.rcg.gz', '2026-07-04 23:28:00', 'KETE', 'FC-AIT', '1 - 2'],
    [
      '202607031200-RoboTech_Coach_base_0-vs-Oxsy_5.rcg.gz',
      '2026-07-03 12:00:00',
      'RoboTech_Coach_base',
      'Oxsy',
      '0 - 5',
    ],
    [
      '202607050025-FRA-UNIted_0_4-vs-NexusPrime_0_2.rcg.gz',
      '2026-07-05 00:25:00',
      'FRA-UNIted',
      'NexusPrime',
      '0 (4) - 0 (2)',
    ],
    [
      '20230709095223-Hermes2D_3-vs-R3CESBU_3.rcg.gz',
      '2023-07-09 09:52:23',
      'Hermes2D',
      'R3CESBU',
      '3 - 3',
    ],
    [
      '200407031414-Mersad_3-vs-TsinghuAeolus_2.rcg.gz',
      '2004-07-03 14:14:00',
      'Mersad',
      'TsinghuAeolus',
      '3 - 2',
    ],
    [
      '202207160432-HELIOS2022_1-vs-CYRUS_0.rcg',
      '2022-07-16 04:32:00',
      'HELIOS2022',
      'CYRUS',
      '1 - 0',
    ],
  ];

  it.each(cases)('reads %s', (name, date, left, right, score) => {
    const n = parseLogFileName(name);
    expect(n).not.toBeNull();
    if (!n) {
      return;
    }
    const d = n.date;
    const pad = (v: number) => String(v).padStart(2, '0');
    expect(
      `${d.year}-${pad(d.month)}-${pad(d.day)} ${pad(d.hour)}:${pad(d.minute)}:${pad(d.second)}`,
    ).toBe(date);
    expect(n.leftTeam).toBe(left);
    expect(n.rightTeam).toBe(right);
    expect(scoreText(n)).toBe(score);
  });

  it('keeps the goals of a penalty shootout only when both sides have them', () => {
    const pk = parseLogFileName('202607050025-FRA-UNIted_0_4-vs-NexusPrime_0_2.rcg.gz');
    expect(pk?.leftPenalties).toBe(4);
    expect(pk?.rightPenalties).toBe(2);
    expect(pk?.leftScore).toBe(0);
    // A second number on one side only: a team named so, no shootout.
    const one = parseLogFileName('202607050025-A_1_4-vs-B_0.rcg.gz');
    expect(one?.leftTeam).toBe('A');
    expect(one?.leftPenalties).toBeNull();
    expect(one?.rightPenalties).toBeNull();
    expect(one && scoreText(one)).toBe('1 - 0');
  });

  it.each([
    ['a command log', '202607050404-HELIOS2026_0-vs-YuShan2026_1.rcl.gz'],
    ['an old text log', '200807171200-amoiensis-vs-brainstormers.log.gz'],
    ['no scores', '200807171200-amoiensis-vs-brainstormers.rcg.gz'],
    ['no date', 'HELIOS2026_0-vs-YuShan2026_1.rcg.gz'],
    ['a wrong date', '202613450404-A_0-vs-B_1.rcg.gz'],
    ['no team', '202607050404-_0-vs-B_1.rcg.gz'],
    ['another name', 'game.rcg.gz'],
    ['nothing', ''],
  ])('does not read %s', (_what, name) => {
    expect(parseLogFileName(name)).toBeNull();
  });

  it('checks each part of the date, which Date would carry over (S13)', () => {
    const at = (date: string) => parseLogFileName(`${date}-A_0-vs-B_1.rcg.gz`);
    expect(at('202402291200')).not.toBeNull();
    expect(at('200002291200')).not.toBeNull();
    expect(at('202302291200')).toBeNull();
    expect(at('190002291200')).toBeNull();
    expect(at('202604311200')).toBeNull();
    expect(at('202601001200')).toBeNull();
    expect(at('202600011200')).toBeNull();
    expect(at('202601012400')).toBeNull();
    expect(at('202601011260')).toBeNull();
    expect(at('20260101125960')).toBeNull();
    expect(at('20260101235959')).not.toBeNull();
    // 13 digits: neither form.
    expect(at('2026010112000')).toBeNull();
  });

  it('reads the extension in lower case only, as rcssmonitor', () => {
    expect(parseLogFileName('202607050404-A_0-vs-B_1.RCG.GZ')).toBeNull();
    expect(isGameLog('202607050404-A_0-vs-B_1.RCG.GZ')).toBe(true);
  });

  it('shows and sorts the date', () => {
    const n = parseLogFileName('20230709095223-Hermes2D_3-vs-R3CESBU_3.rcg.gz');
    expect(n && dateText(n.date)).toBe('2023-07-09 09:52');
    expect(n && dateKey(n.date)).toBe('20230709095223');
    const m = parseLogFileName('200407031414-Mersad_3-vs-TsinghuAeolus_2.rcg.gz');
    expect(m && dateKey(m.date)).toBe('20040703141400');
  });
});

describe('isGameLog', () => {
  it('takes .rcg and .rcg.gz in any case', () => {
    expect(isGameLog('a.rcg')).toBe(true);
    expect(isGameLog('a.rcg.gz')).toBe(true);
    expect(isGameLog('a.Rcg.Gz')).toBe(true);
    expect(isGameLog('a.rcl.gz')).toBe(false);
    expect(isGameLog('a.rcg.zip')).toBe(false);
    expect(isGameLog('README.md')).toBe(false);
    expect(isGameLog('rcg')).toBe(false);
  });
});

describe('formatFileSize', () => {
  it('counts in units of 1024, as rcssmonitor (S14)', () => {
    expect(formatFileSize(0)).toBe('0 bytes');
    expect(formatFileSize(10)).toBe('10 bytes');
    expect(formatFileSize(1023)).toBe('1023 bytes');
    expect(formatFileSize(1024)).toBe('1.0 KB');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(900000)).toBe('878.9 KB');
    expect(formatFileSize(1024 * 1024)).toBe('1.0 MB');
    expect(formatFileSize(5000000)).toBe('4.8 MB');
  });
});
