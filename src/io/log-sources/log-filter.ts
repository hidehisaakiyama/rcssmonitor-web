// The conditions of the games shown in File > Browse Game Logs (rcssmonitor
// src/log_filter.cpp; docs/plan/2026-12-03-00_log-browser.md 4.3): a team
// on a side (either, left or right), its opponent, its result, and a range
// of days. The names match a part of the teams' names, in any case. An
// empty condition is any.
//
// The result is seen from the team of `team` (any team on its side if
// empty): by the goals, and in a tie with a penalty shootout by its goals.
// The days are compared as "yyyy-MM-dd", as the date fields give them (S21).
import { dayText, type LogFileName } from './log-file-name';

export type FilterSide = 'either' | 'left' | 'right';
export type FilterResult = 'any' | 'win' | 'draw' | 'loss';

export interface LogFilter {
  readonly team: string;
  readonly side: FilterSide;
  readonly opponent: string;
  readonly result: FilterResult;
  /** The first day, "yyyy-MM-dd"; null for no limit. */
  readonly from: string | null;
  /** The last day, "yyyy-MM-dd"; null for no limit. */
  readonly to: string | null;
}

/** No condition: all the logs match. */
export const NO_FILTER: LogFilter = {
  team: '',
  side: 'either',
  opponent: '',
  result: 'any',
  from: null,
  to: null,
};

/** A filter from its fields; the texts are trimmed. */
export function makeFilter(fields: Partial<LogFilter>): LogFilter {
  return {
    ...NO_FILTER,
    ...fields,
    team: (fields.team ?? '').trim(),
    opponent: (fields.opponent ?? '').trim(),
  };
}

/** No condition: all the logs match. */
export function isEmptyFilter(f: LogFilter): boolean {
  return (
    f.team === '' &&
    f.side === 'either' &&
    f.opponent === '' &&
    f.result === 'any' &&
    f.from === null &&
    f.to === null
  );
}

/**
 * The result of a game seen from a team: by the goals, and in a tie by
 * the penalty shootout if any (null without one).
 */
export function resultOf(
  goals: number,
  penalties: number | null,
  otherGoals: number,
  otherPenalties: number | null,
): Exclude<FilterResult, 'any'> {
  if (goals !== otherGoals) {
    return goals > otherGoals ? 'win' : 'loss';
  }
  if (penalties !== null && otherPenalties !== null && penalties !== otherPenalties) {
    return penalties > otherPenalties ? 'win' : 'loss';
  }
  return 'draw';
}

const has = (text: string, part: string) => text.toLowerCase().includes(part.toLowerCase());

/**
 * Whether a game log matches: `name` is its name read (null if it has
 * another form), `fileName` its file name. A name not read matches when it
 * has the text of `team` and no other condition is given.
 */
export function matchesFilter(f: LogFilter, name: LogFileName | null, fileName: string): boolean {
  if (!name) {
    // No teams, no date: only by the text of the team in its name.
    return (
      f.side === 'either' &&
      f.opponent === '' &&
      f.result === 'any' &&
      f.from === null &&
      f.to === null &&
      has(fileName, f.team)
    );
  }

  const day = dayText(name.date);
  if ((f.from !== null && day < f.from) || (f.to !== null && day > f.to)) {
    return false;
  }

  // The team on the left, or on the right.
  const from = (left: boolean) => {
    const team = left ? name.leftTeam : name.rightTeam;
    const other = left ? name.rightTeam : name.leftTeam;
    if (!has(team, f.team) || !has(other, f.opponent)) {
      return false;
    }
    if (f.result === 'any') {
      return true;
    }
    const result = left
      ? resultOf(name.leftScore, name.leftPenalties, name.rightScore, name.rightPenalties)
      : resultOf(name.rightScore, name.rightPenalties, name.leftScore, name.leftPenalties);
    return result === f.result;
  };
  return (f.side !== 'right' && from(true)) || (f.side !== 'left' && from(false));
}
