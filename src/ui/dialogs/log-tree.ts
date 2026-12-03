// The tree of File > Browse Game Logs, without the DOM (rcssmonitor
// LogBrowserDialog::dirItem, addItem, showEntries, updateStatus and LogItem;
// docs/plan/2026-12-03-00_log-browser.md 4.1, S15): the directories of the
// paths, and the logs with their date, teams, score and size; sorted by a
// column with the directories first; and the text of the status.
import { formatFileSize } from '../../core/number-format';
import {
  dateKey,
  dateText,
  dayText,
  parseLogFileName,
  scoreText,
  type LogFileName,
} from '../../io/log-sources/log-file-name';
import type { LogEntry } from '../../io/log-sources/log-source';

export const LOG_COLUMNS = ['Date', 'Left', 'Score', 'Right', 'Size'] as const;

export const DATE_COLUMN = 0;
export const SIZE_COLUMN = 4;

export interface LogNode {
  /** "" for the root. */
  readonly path: string;
  /** The last part of the path. */
  readonly name: string;
  readonly directory: boolean;
  /** A directory whose entries are known; false: read them when it is opened. */
  listed: boolean;
  /** The directories and logs in a directory, in the order of their paths. */
  readonly children: LogNode[];
  /** The entry of a log; null for a directory. */
  readonly entry: LogEntry | null;
  /** What the name of a log tells; null if it has another form. */
  readonly game: LogFileName | null;
  /** The text of each column. */
  readonly cells: readonly string[];
  /** What a column sorts by: a number, a text, or null (its text). */
  readonly sortKeys: readonly (number | string | null)[];
}

/** The parent directory of a path ("" for the root). */
export function parentPath(path: string): string {
  const slash = path.lastIndexOf('/');
  return slash < 0 ? '' : path.slice(0, slash);
}

const lastPart = (path: string) => path.slice(path.lastIndexOf('/') + 1);

function directoryNode(path: string): LogNode {
  const name = lastPart(path);
  return {
    path,
    name,
    directory: true,
    listed: true,
    children: [],
    entry: null,
    game: null,
    cells: [name, '', '', '', ''],
    sortKeys: [name, null, null, null, null],
  };
}

function logNode(entry: LogEntry): LogNode {
  const name = lastPart(entry.path);
  const game = parseLogFileName(name);
  const size = entry.size === null ? '' : formatFileSize(entry.size);
  return {
    path: entry.path,
    name,
    directory: false,
    listed: true,
    children: [],
    entry,
    game,
    // A name of another form: as it is.
    cells: game
      ? [dateText(game.date), game.leftTeam, scoreText(game), game.rightTeam, size]
      : [name, '', '', '', size],
    sortKeys: [game ? dateKey(game.date) : name, null, null, null, entry.size],
  };
}

/**
 * The tree of a source's entries: a node for each directory of their
 * paths. A directory entry not listed yet is marked so, unless its entries
 * are there.
 */
export function buildLogTree(entries: Iterable<LogEntry>): LogNode {
  const root = directoryNode('');
  const dirs = new Map<string, LogNode>([['', root]]);
  const dir = (path: string): LogNode => {
    let node = dirs.get(path);
    if (!node) {
      node = directoryNode(path);
      dir(parentPath(path)).children.push(node);
      dirs.set(path, node);
    }
    return node;
  };
  // In the order of the paths, as rcssmonitor keeps them (by QString's <).
  const sorted = [...entries].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  for (const entry of sorted) {
    if (entry.directory) {
      const node = dir(entry.path);
      if (!entry.listed && node.children.length === 0) {
        node.listed = false;
      }
    } else {
      dir(parentPath(entry.path)).children.push(logNode(entry));
    }
  }
  return root;
}

/**
 * Puts what a source read for a directory ("" for the root) into its
 * entries, by path (LogBrowserDialog::handleListed): those under the
 * directory are replaced (all of them for the root), and the directory is
 * marked as read.
 */
export function applyListing(
  entries: Map<string, LogEntry>,
  dir: string,
  listed: readonly LogEntry[],
): void {
  const prefix = dir === '' ? '' : `${dir}/`;
  for (const path of [...entries.keys()]) {
    if (prefix === '' || path.startsWith(prefix)) {
      entries.delete(path);
    }
  }
  for (const entry of listed) {
    entries.set(entry.path, entry);
  }
  const self = entries.get(dir);
  if (dir !== '' && self && !self.listed) {
    entries.set(dir, { ...self, listed: true });
  }
}

/** The directories opened at first: a directory alone (e.g. GitHub's "logs"), and one alone in it. */
export function initiallyExpanded(root: LogNode): string[] {
  const paths: string[] = [];
  let node = root;
  for (;;) {
    const only = node.children.length === 1 ? node.children[0] : undefined;
    if (!only?.directory || !only.listed) {
      return paths;
    }
    paths.push(only.path);
    node = only;
  }
}

const collator = new Intl.Collator();

/**
 * Orders two nodes of a directory by a column: the directories first in
 * either order, then by the column's key (a number, or a text as the
 * locale sorts it), else its text.
 */
export function compareNodes(a: LogNode, b: LogNode, column: number, ascending: boolean): number {
  if (a.directory !== b.directory) {
    return a.directory ? -1 : 1;
  }
  const ka = a.sortKeys[column] ?? null;
  const kb = b.sortKeys[column] ?? null;
  let c: number;
  if (typeof ka === 'number' && typeof kb === 'number') {
    c = ka - kb;
  } else if (ka !== null && kb !== null) {
    c = collator.compare(String(ka), String(kb));
  } else {
    c = collator.compare(a.cells[column] ?? '', b.cells[column] ?? '');
  }
  return ascending ? c : -c;
}

export interface LogRow {
  readonly node: LogNode;
  /** 1 for the root's children. */
  readonly level: number;
}

/**
 * The rows shown: the root's children sorted, and those of the open
 * directories under them; not the nodes `hidden` by the filter.
 */
export function visibleRows(
  root: LogNode,
  expanded: ReadonlySet<string>,
  column: number,
  ascending: boolean,
  hidden: ReadonlySet<string> = new Set(),
): LogRow[] {
  const rows: LogRow[] = [];
  const add = (node: LogNode, level: number) => {
    const sorted = [...node.children].sort((a, b) => compareNodes(a, b, column, ascending));
    for (const child of sorted) {
      if (hidden.has(child.path)) {
        continue;
      }
      rows.push({ node: child, level });
      if (child.directory && expanded.has(child.path)) {
        add(child, level + 1);
      }
    }
  };
  add(root, 1);
  return rows;
}

/** What the filter leaves of the tree (filterTree). */
export interface FilteredTree {
  /** The nodes hidden, by path. */
  readonly hidden: Set<string>;
  /** The directories with a log shown, to open (only when something is filtered). */
  readonly expand: string[];
  /** The logs shown. */
  readonly shown: number;
}

/**
 * Applies a filter to the tree (LogBrowserDialog::applyFilter;
 * docs/plan/2026-12-03-00_log-browser.md 4.3): a log is shown if it
 * matches; a directory if it has a log shown, its entries are not read yet
 * (it may have one), or nothing is filtered (`matches` null).
 */
export function filterTree(
  root: LogNode,
  matches: ((node: LogNode) => boolean) | null,
): FilteredTree {
  const hidden = new Set<string>();
  const expand: string[] = [];
  let shown = 0;
  const apply = (node: LogNode): boolean => {
    let visible: boolean;
    if (node.directory) {
      let any = false;
      for (const child of node.children) {
        if (apply(child)) {
          any = true;
        }
      }
      visible = any || matches === null || !node.listed;
      if (any && matches !== null) {
        expand.push(node.path);
      }
    } else {
      visible = matches === null || matches(node);
      if (visible) {
        ++shown;
      }
    }
    if (!visible) {
      hidden.add(node.path);
    }
    return visible;
  };
  for (const child of root.children) {
    apply(child);
  }
  return { hidden, expand, shown };
}

/** The first and the last days of the logs whose names were read ("yyyy-MM-dd"); null if none. */
export function dayRange(root: LogNode): { first: string; last: string } | null {
  let first: string | null = null;
  let last: string | null = null;
  const visit = (node: LogNode) => {
    for (const child of node.children) {
      if (child.directory) {
        visit(child);
      } else if (child.game) {
        const day = dayText(child.game.date);
        if (first === null || day < first) {
          first = day;
        }
        if (last === null || day > last) {
          last = day;
        }
      }
    }
  };
  visit(root);
  return first !== null && last !== null ? { first, last } : null;
}

/** The logs in the tree (also in directories not open), and the directories not read yet. */
export function countNodes(root: LogNode): { logs: number; unread: number } {
  let logs = 0;
  let unread = 0;
  const visit = (node: LogNode) => {
    for (const child of node.children) {
      if (child.directory) {
        if (!child.listed) {
          ++unread;
        }
        visit(child);
      } else {
        ++logs;
      }
    }
  };
  visit(root);
  return { logs, unread };
}

/**
 * The status under the tree: the number of logs (and of those shown), then
 * the source's note or failure. Not "0 game logs." before a note such as
 * "Reading the list..." or a failure.
 */
export function statusText(logs: number, shown: number, unread: number, note: string): string {
  let text = '';
  if (logs === 0 && unread > 0) {
    // E.g. the archive: its logs are in the directories.
    text = 'Open a directory to list its game logs.';
  } else if (logs > 0 || note === '') {
    const count = logs === 1 ? '1 game log' : `${logs} game logs`;
    text = logs === shown ? `${count}.` : `${shown} of ${count}.`;
  }
  if (note !== '') {
    text = text === '' ? note : `${text} ${note}`;
  }
  return text;
}
