// The names of game log files, as rcssserver gives them (rcssmonitor
// src/log_file_name.cpp): DATE-LEFT_SCORE-vs-RIGHT_SCORE.rcg.gz, the date of
// 12 digits (yyyyMMddHHmm) or 14 (to the second), and a score _GOALS or
// _GOALS_PENALTIES (a penalty shootout). A team's name may have '-' and '_'
// (FC-AIT_2, RoboTech_Coach_base_0).
//
// docs/plan/2026-12-03-00_log-browser.md 4.1, S13: JavaScript's Date takes
// month 13 and day 45 and carries them over, where Qt's QDateTime refuses
// them, so each part of the date is checked here.

/** The date and time of a game, as written in its file name (no time zone). */
export interface LogDate {
  readonly year: number;
  /** 1 to 12. */
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

export interface LogFileName {
  readonly date: LogDate;
  readonly leftTeam: string;
  readonly rightTeam: string;
  readonly leftScore: number;
  readonly rightScore: number;
  /** The goals of the penalty shootout; null without one. */
  readonly leftPenalties: number | null;
  readonly rightPenalties: number | null;
}

/** The file names that are game logs: .rcg and .rcg.gz, in any case (LogSource::isGameLog). */
export function isGameLog(fileName: string): boolean {
  return /\.rcg(\.gz)?$/i.test(fileName);
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** Reads yyyyMMddHHmm[ss]; null if a part is out of its range. */
function parseDate(digits: string): LogDate | null {
  const part = (start: number, length: number) => Number(digits.slice(start, start + length));
  const date: LogDate = {
    year: part(0, 4),
    month: part(4, 2),
    day: part(6, 2),
    hour: part(8, 2),
    minute: part(10, 2),
    second: digits.length === 14 ? part(12, 2) : 0,
  };
  const ok =
    date.month >= 1 &&
    date.month <= 12 &&
    date.day >= 1 &&
    date.day <= daysInMonth(date.year, date.month) &&
    date.hour <= 23 &&
    date.minute <= 59 &&
    date.second <= 59;
  return ok ? date : null;
}

// The team names are the shortest that leave a score after them.
const WHOLE = /^(\d{12}|\d{14})-(.+)-vs-(.+)\.rcg(?:\.gz)?$/;
const SIDE = /^(.*?)_(\d+)(?:_(\d+))?$/;

/**
 * Reads a file name (without its directory); null if it does not have the
 * form. The extension must be in lower case here, as in rcssmonitor.
 */
export function parseLogFileName(fileName: string): LogFileName | null {
  const m = WHOLE.exec(fileName);
  if (!m?.[1] || m[2] === undefined || m[3] === undefined) {
    return null;
  }
  const left = SIDE.exec(m[2]);
  const right = SIDE.exec(m[3]);
  if (!left?.[1] || !right?.[1] || left[2] === undefined || right[2] === undefined) {
    return null;
  }
  const date = parseDate(m[1]);
  if (!date) {
    return null;
  }
  const shootout = left[3] !== undefined && right[3] !== undefined;
  return {
    date,
    leftTeam: left[1],
    rightTeam: right[1],
    leftScore: Number(left[2]),
    rightScore: Number(right[2]),
    leftPenalties: shootout ? Number(left[3]) : null,
    rightPenalties: shootout ? Number(right[3]) : null,
  };
}

/** The score to show: "2 - 1", or "0 (4) - 0 (2)" with a penalty shootout. */
export function scoreText(name: LogFileName): string {
  return name.leftPenalties !== null && name.rightPenalties !== null
    ? `${name.leftScore} (${name.leftPenalties}) - ${name.rightScore} (${name.rightPenalties})`
    : `${name.leftScore} - ${name.rightScore}`;
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** "yyyy-MM-dd": the day of a game, as the date fields of the filter take it; sorts as the days do. */
export function dayText(d: LogDate): string {
  return `${pad(d.year, 4)}-${pad(d.month)}-${pad(d.day)}`;
}

/** "yyyy-MM-dd HH:mm", as the list shows the date of a game. */
export function dateText(d: LogDate): string {
  return `${dayText(d)} ${pad(d.hour)}:${pad(d.minute)}`;
}

/** "yyyyMMddHHmmss": sorts as the dates do. */
export function dateKey(d: LogDate): string {
  return `${pad(d.year, 4)}${pad(d.month)}${pad(d.day)}${pad(d.hour)}${pad(d.minute)}${pad(d.second)}`;
}
