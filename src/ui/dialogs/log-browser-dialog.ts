// File > Browse Game Logs (rcssmonitor src/log_browser_dialog.cpp;
// docs/plan/2026-12-03-00_log-browser.md 4.1): the sources of game logs on
// the left, and the logs of the one chosen on the right, as a tree of its
// directories with the date, the teams, the score and the size of each log,
// sorted by a column. A log is opened by a double click, Enter or Open, from
// its URL as Open Game Log from URL does (S3); the dialog stays open, to
// open one game after another (S4).
//
// A source is read when it is chosen first, and what it read is kept when
// another is chosen. Reload reads the one shown again from its server. As in
// rcssmonitor, choosing another source or closing the dialog does not stop
// a source reading (S2, as changed in Phase 1). A directory not read yet
// (those of a web server) is read when it is opened; one that fails is
// read again when it is opened next (4.2).
//
// The user adds sources by Add... (D9: a repository on GitHub, or the URL
// of a directory listed by its web server; the default ones removed are
// offered), and removes any of them; the list is kept (sourcesChanged).
//
// The tree is a table (S5) with the keys of Qt's tree (D8): Up and Down
// move, Left closes a directory or goes to its parent, Right opens one or
// goes into it, Home and End go to the first and the last row, Enter opens
// a log; and a directory too (S16).
import type { ListOptions, Listing, LogEntry, LogSource } from '../../io/log-sources/log-source';
import { missingDefaultSources, sameSource } from '../../io/log-sources/sources';
import { showAddSourceDialog } from './add-source-dialog';
import { el } from './dialog';
import {
  applyListing,
  buildLogTree,
  countNodes,
  DATE_COLUMN,
  initiallyExpanded,
  LOG_COLUMNS,
  parentPath,
  statusText,
  visibleRows,
  type LogNode,
  type LogRow,
} from './log-tree';
import { Panel } from './panel';

export interface LogBrowserActions {
  /** Opens the log at a URL (App.openUrl). */
  open(url: string): void;
  /** Makes a source from what the user gives; throws an Error telling why if it is not one. */
  createSource(text: string): LogSource;
  /** The sources were added or removed: their texts, to keep. */
  sourcesChanged(texts: readonly string[]): void;
}

/** A source and what it told. */
interface SourceState {
  readonly source: LogSource;
  /** Its root was asked for. */
  requested: boolean;
  /** What it read, by path. */
  readonly entries: Map<string, LogEntry>;
  /** A note or a failure. */
  note: string;
  failure: boolean;
  /** The reading of its root, to stop when it is read again. */
  controller: AbortController | null;
  /** The directories asked for (once, until it fails), and their readings. */
  readonly directories: Map<string, AbortController>;
}

/** The stop of a reading the dialog gave up, not a failure to tell. */
const isAbort = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';

const READING = 'Reading the list...';

/** Pixels a level of the tree is indented by. */
const INDENT = 16;

export class LogBrowserDialog {
  readonly panel: Panel;
  private readonly sources: SourceState[] = [];
  private current = -1;
  private readonly sourceList: HTMLUListElement;
  private readonly table: HTMLTableElement;
  private readonly body: HTMLTableSectionElement;
  private readonly headers: HTMLButtonElement[] = [];
  private readonly status: HTMLElement;
  private readonly reloadButton: HTMLButtonElement;
  private readonly openButton: HTMLButtonElement;
  private readonly removeButton: HTMLButtonElement;
  /** Add... has its dialog open. */
  private adding = false;
  private root: LogNode = buildLogTree([]);
  private readonly expanded = new Set<string>();
  private rows: LogRow[] = [];
  /** The path of the row chosen; null for none. */
  private selected: string | null = null;
  private sortColumn = DATE_COLUMN;
  private ascending = true;

  constructor(
    parent: HTMLElement,
    private readonly actions: LogBrowserActions,
  ) {
    this.panel = new Panel(parent, 'log-browser-dialog', 'Browse Game Logs');
    this.panel.dialog.classList.add('log-browser-dialog');

    // The sources.
    const sourcesBox = el('div', 'log-sources-box');
    const sourcesLabel = el('div', 'log-browser-label', 'Sources');
    sourcesLabel.id = 'log-sources-label';
    this.sourceList = el('ul', 'log-sources');
    this.sourceList.id = 'log-sources';
    this.sourceList.setAttribute('role', 'listbox');
    this.sourceList.setAttribute('aria-labelledby', sourcesLabel.id);
    this.sourceList.tabIndex = 0;
    this.sourceList.addEventListener('keydown', (e) => this.sourceKey(e));
    const sourceButtons = el('div', 'log-source-buttons');
    const add = this.button(
      'log-source-add',
      'Add...',
      'Add a source: a public repository on GitHub (OWNER/REPO, OWNER/REPO@BRANCH, or its ' +
        "URL), or the URL of a directory listed by its web server (h5ai, or a page of links such as Apache's). " +
        'A default source removed can be added again.',
    );
    add.addEventListener('click', () => void this.addSourceByDialog());
    this.removeButton = this.button(
      'log-source-remove',
      'Remove',
      'Remove the source chosen (a default one can be added again).',
    );
    this.removeButton.addEventListener('click', () => this.removeCurrentSource());
    sourceButtons.append(add, this.removeButton);
    sourcesBox.append(sourcesLabel, this.sourceList, sourceButtons);

    // The logs.
    const logsBox = el('div', 'log-list-box');
    const tools = el('div', 'log-browser-tools');
    this.reloadButton = this.button(
      'log-browser-reload',
      'Reload',
      'Read the list again from the server.',
    );
    this.reloadButton.addEventListener('click', () => this.reload());
    tools.append(this.reloadButton);

    this.table = el('table', 'log-tree');
    this.table.id = 'log-tree';
    this.table.setAttribute('role', 'treegrid');
    this.table.setAttribute('aria-label', 'Game logs');
    const head = el('tr');
    LOG_COLUMNS.forEach((name, i) => {
      const th = el('th');
      th.scope = 'col';
      const b = el('button', 'sort-button', name);
      b.type = 'button';
      b.title = 'Sort by this column';
      b.addEventListener('click', () => {
        this.ascending = this.sortColumn === i ? !this.ascending : true;
        this.sortColumn = i;
        this.renderTree();
      });
      th.append(b);
      head.append(th);
      this.headers.push(b);
    });
    this.table.createTHead().append(head);
    this.body = this.table.createTBody();
    this.body.addEventListener('keydown', (e) => this.treeKey(e));
    this.body.addEventListener('click', (e) => this.treeClick(e));
    this.body.addEventListener('dblclick', (e) => this.treeDoubleClick(e));
    const treeBox = el('div', 'log-tree-box');
    treeBox.append(this.table);

    this.status = el('p', 'log-browser-status');
    this.status.id = 'log-browser-status';
    this.status.setAttribute('role', 'status');
    logsBox.append(tools, treeBox, this.status);

    const main = el('div', 'log-browser');
    main.append(sourcesBox, logsBox);

    const buttons = el('div', 'log-browser-buttons');
    this.openButton = this.button(
      'log-browser-open',
      'Open',
      'Open the game log chosen (a double click opens it too). The dialog stays open.',
    );
    this.openButton.addEventListener('click', () => this.openSelected());
    const close = this.button('log-browser-close', 'Close', 'Close (Escape)');
    close.addEventListener('click', () => this.panel.close());
    buttons.append(this.openButton, close);

    this.panel.body.append(main, buttons);
    this.renderTree();
    this.updateStatus();
  }

  /** Adds a source; the first one is chosen, and read. */
  addSource(source: LogSource): void {
    this.sources.push({
      source,
      requested: false,
      entries: new Map(),
      note: '',
      failure: false,
      controller: null,
      directories: new Map(),
    });
    this.renderSources();
    if (this.current < 0) {
      this.setCurrentSource(0);
    }
  }

  /**
   * Sets the sources (those kept), the first one chosen; the texts that
   * are not sources, and those there already, are left out.
   */
  setSources(texts: readonly string[]): void {
    for (const text of texts) {
      try {
        const source = this.actions.createSource(text);
        if (!this.sourceTexts.some((t) => sameSource(t, source.text))) {
          this.addSource(source);
        }
      } catch {
        // not a source: left out
      }
    }
  }

  /** The texts of the sources, to keep. */
  get sourceTexts(): string[] {
    return this.sources.map((s) => s.source.text);
  }

  get sourceCount(): number {
    return this.sources.length;
  }

  /**
   * Why a text the user gives cannot be added: not a source, or one in the
   * list already; empty if it can.
   */
  checkSource(text: string): string {
    let source: LogSource;
    try {
      source = this.actions.createSource(text);
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
    const there = this.sources.find((s) => sameSource(s.source.text, source.text));
    return there ? `${there.source.name} is in the list already.` : '';
  }

  /** Adds a source the user gives and shows it; tells why if it is not added. */
  addSourceText(text: string): string {
    const why = this.checkSource(text);
    if (why !== '') {
      return why;
    }
    this.addSource(this.actions.createSource(text));
    this.setCurrentSource(this.sources.length - 1);
    this.actions.sourcesChanged(this.sourceTexts);
    return '';
  }

  /** Add...: asks for a source, the default ones removed offered. */
  async addSourceByDialog(): Promise<void> {
    if (this.adding) {
      return;
    }
    this.adding = true;
    try {
      const text = await showAddSourceDialog(this.panel.dialog.parentElement ?? document.body, {
        suggestions: missingDefaultSources(this.sourceTexts),
        check: (t) => this.checkSource(t),
      });
      if (text) {
        this.addSourceText(text);
      }
    } finally {
      this.adding = false;
    }
  }

  /** Remove: the source chosen; the next one (or the one before) is shown. */
  removeCurrentSource(): void {
    const s = this.sources[this.current];
    if (!s) {
      return;
    }
    s.controller?.abort();
    for (const reading of s.directories.values()) {
      reading.abort();
    }
    this.sources.splice(this.current, 1);
    const next = Math.min(this.current, this.sources.length - 1);
    this.current = -1;
    this.actions.sourcesChanged(this.sourceTexts);
    if (next >= 0) {
      this.setCurrentSource(next);
    } else {
      this.renderSources();
      this.root = buildLogTree([]);
      this.expanded.clear();
      this.selected = null;
      this.renderTree();
      this.updateStatus();
    }
  }

  get currentSource(): number {
    return this.current;
  }

  /** Shows a source; it is read the first time. */
  setCurrentSource(index: number): void {
    if (index < 0 || index >= this.sources.length) {
      return;
    }
    this.current = index;
    this.renderSources();
    const s = this.sources[index];
    if (!s) {
      return;
    }
    if (!s.requested) {
      this.request(s, false);
    }
    this.showEntries(s);
    this.updateStatus();
  }

  /** Reads the source shown again from its server. */
  reload(): void {
    const s = this.sources[this.current];
    if (s) {
      this.request(s, true);
      this.updateStatus();
    }
  }

  /** Opens the log chosen. */
  openSelected(): void {
    const url = this.selectedNode()?.entry?.url;
    if (url) {
      this.actions.open(url);
    }
  }

  /** The text of the status (for the tests). */
  get statusText(): string {
    return this.status.textContent ?? '';
  }

  // ---- reading

  /**
   * Reads the root of a source: a reading not finished is given up, and so
   * are those of its directories (the root's list replaces them).
   */
  private request(s: SourceState, reload: boolean): void {
    s.controller?.abort();
    for (const reading of s.directories.values()) {
      reading.abort();
    }
    s.directories.clear();
    const controller = new AbortController();
    s.controller = controller;
    s.requested = true;
    s.note = READING;
    s.failure = false;
    this.read(s, '', { reload, signal: controller.signal }, () => {
      s.controller = null;
    });
  }

  /**
   * Reads a directory not read yet, when it is opened (ArchiveLogSource):
   * once, or again after it failed.
   */
  private readDirectory(s: SourceState, dir: string): void {
    if (s.directories.has(dir)) {
      return;
    }
    const controller = new AbortController();
    s.directories.set(dir, controller);
    s.note = `Reading ${dir}...`;
    s.failure = false;
    this.read(s, dir, { signal: controller.signal }, () => {});
    if (s === this.sources[this.current]) {
      this.updateStatus();
    }
  }

  /** Lists a directory of a source ("" for its root), and shows what it told. */
  private read(s: SourceState, dir: string, options: ListOptions, done: () => void): void {
    const signal = options.signal;
    s.source.list(dir, options).then(
      (listing) => {
        if (!signal?.aborted) {
          done();
          this.listed(s, dir, listing);
        }
      },
      (error: unknown) => {
        if (!signal?.aborted && !isAbort(error)) {
          done();
          this.failed(s, dir, error instanceof Error ? error.message : String(error));
        }
      },
    );
  }

  private listed(s: SourceState, dir: string, listing: Listing): void {
    applyListing(s.entries, dir, listing.entries);
    s.note = listing.notes.join(' ');
    s.failure = false;
    if (s === this.sources[this.current]) {
      this.showEntries(s, dir !== '');
      this.updateStatus();
    }
  }

  private failed(s: SourceState, dir: string, message: string): void {
    s.note = message;
    s.failure = true;
    if (dir !== '') {
      // Asked again when it is opened next.
      s.directories.delete(dir);
      if (s === this.sources[this.current] && this.expanded.delete(dir)) {
        this.renderTree();
      }
    }
    if (s === this.sources[this.current]) {
      this.updateStatus();
    }
  }

  // ---- the tree

  /**
   * Shows the entries of a source: with the directory alone (and one alone
   * in it) open, or (`keep`, after a directory was read) with the
   * directories open as they were.
   */
  private showEntries(s: SourceState, keep = false): void {
    this.root = buildLogTree(s.entries.values());
    if (!keep) {
      this.expanded.clear();
      for (const path of initiallyExpanded(this.root)) {
        this.expanded.add(path);
      }
      this.selected = null;
    }
    this.renderTree();
  }

  private renderTree(): void {
    this.rows = visibleRows(this.root, this.expanded, this.sortColumn, this.ascending);
    const hadFocus = this.body.contains(document.activeElement);
    const chosen = this.rows.findIndex((r) => r.node.path === this.selected);
    if (chosen < 0) {
      this.selected = null;
    }
    this.body.replaceChildren(
      ...this.rows.map((row, i) => this.rowElement(row, i === Math.max(chosen, 0))),
    );
    this.headers.forEach((b, i) => {
      b.parentElement?.setAttribute(
        'aria-sort',
        i === this.sortColumn ? (this.ascending ? 'ascending' : 'descending') : 'none',
      );
    });
    if (hadFocus) {
      this.focusRow();
    }
    this.openButton.disabled = !this.selectedNode()?.entry;
  }

  /** A row: `tabbable` is the one the tree is entered at (the chosen one, else the first). */
  private rowElement({ node, level }: LogRow, tabbable: boolean): HTMLTableRowElement {
    const tr = el('tr', node.directory ? 'log-directory' : 'log-game');
    tr.dataset.path = node.path;
    tr.title = node.path;
    tr.tabIndex = tabbable ? 0 : -1;
    tr.setAttribute('aria-level', String(level));
    tr.setAttribute('aria-selected', String(node.path === this.selected));
    if (node.directory) {
      tr.setAttribute('aria-expanded', String(this.expanded.has(node.path)));
    }
    node.cells.forEach((text, i) => {
      const td = el('td', `log-cell-${LOG_COLUMNS[i]?.toLowerCase() ?? i}`);
      if (i === DATE_COLUMN) {
        td.style.paddingLeft = `${(level - 1) * INDENT + 4}px`;
        const toggle = el(
          'span',
          'log-toggle',
          node.directory ? (this.expanded.has(node.path) ? '▾' : '▸') : '',
        );
        toggle.setAttribute('aria-hidden', 'true');
        td.append(toggle, text);
      } else {
        td.textContent = text;
      }
      tr.append(td);
    });
    return tr;
  }

  private selectedNode(): LogNode | null {
    return this.rows.find((r) => r.node.path === this.selected)?.node ?? null;
  }

  /**
   * Chooses a row, and moves the focus to it. The rows stay (a double
   * click's second click is on the same row).
   */
  private select(path: string | null): void {
    this.selected = path;
    const rows = [...this.body.rows];
    const chosen = Math.max(
      0,
      rows.findIndex((r) => r.dataset.path === path),
    );
    rows.forEach((r, i) => {
      r.setAttribute('aria-selected', String(r.dataset.path === path));
      r.tabIndex = i === chosen ? 0 : -1;
    });
    this.openButton.disabled = !this.selectedNode()?.entry;
    this.focusRow();
  }

  private focusRow(): void {
    const row =
      [...this.body.rows].find((r) => r.dataset.path === this.selected) ?? this.body.rows[0];
    row?.focus();
  }

  private setExpanded(node: LogNode, open: boolean): void {
    if (!node.directory) {
      return;
    }
    if (open) {
      this.expanded.add(node.path);
      const s = this.sources[this.current];
      if (!node.listed && s) {
        this.readDirectory(s, node.path);
      }
    } else {
      this.expanded.delete(node.path);
      // The row chosen in it: the directory instead.
      if (this.selected?.startsWith(`${node.path}/`)) {
        this.selected = node.path;
      }
    }
    this.renderTree();
  }

  private rowOf(e: Event): LogRow | null {
    const tr = (e.target as HTMLElement | null)?.closest('tr');
    const path = tr?.dataset.path;
    return path === undefined ? null : (this.rows.find((r) => r.node.path === path) ?? null);
  }

  private treeClick(e: MouseEvent): void {
    const row = this.rowOf(e);
    if (!row) {
      return;
    }
    if ((e.target as HTMLElement).classList.contains('log-toggle')) {
      this.selected = row.node.path;
      this.setExpanded(row.node, !this.expanded.has(row.node.path));
      this.focusRow();
    } else {
      this.select(row.node.path);
    }
  }

  private treeDoubleClick(e: MouseEvent): void {
    const row = this.rowOf(e);
    if (!row || (e.target as HTMLElement).classList.contains('log-toggle')) {
      return;
    }
    this.activate(row.node);
  }

  /** A double click or Enter: a log opened, a directory opened or closed. */
  private activate(node: LogNode): void {
    if (node.entry) {
      this.actions.open(node.entry.url);
    } else {
      this.setExpanded(node, !this.expanded.has(node.path));
      this.focusRow();
    }
  }

  private treeKey(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || this.rows.length === 0) {
      return;
    }
    const i = this.rows.findIndex((r) => r.node.path === this.selected);
    const row = this.rows[i];
    const at = (k: number) =>
      this.select(this.rows[Math.max(0, Math.min(k, this.rows.length - 1))]?.node.path ?? null);
    switch (e.key) {
      case 'ArrowDown':
        at(i + 1);
        break;
      case 'ArrowUp':
        at(i < 0 ? 0 : i - 1);
        break;
      case 'Home':
        at(0);
        break;
      case 'End':
        at(this.rows.length - 1);
        break;
      case 'ArrowRight':
        if (!row) {
          at(0);
        } else if (row.node.directory && !this.expanded.has(row.node.path)) {
          this.setExpanded(row.node, true);
          this.focusRow();
        } else if (row.node.directory && this.rows[i + 1]?.level === row.level + 1) {
          at(i + 1);
        }
        break;
      case 'ArrowLeft':
        if (!row) {
          at(0);
        } else if (row.node.directory && this.expanded.has(row.node.path)) {
          this.setExpanded(row.node, false);
          this.focusRow();
        } else if (row.level > 1) {
          this.select(parentPath(row.node.path));
        }
        break;
      case 'Enter':
        if (row) {
          this.activate(row.node);
        }
        break;
      default:
        return;
    }
    e.preventDefault();
  }

  // ---- the sources, the status and the buttons

  private renderSources(): void {
    this.sourceList.replaceChildren(
      ...this.sources.map((s, i) => {
        const li = el('li', 'log-source', s.source.name);
        li.id = `log-source-${i}`;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', String(i === this.current));
        li.title = s.source.description;
        li.addEventListener('click', () => this.setCurrentSource(i));
        return li;
      }),
    );
    if (this.current >= 0) {
      this.sourceList.setAttribute('aria-activedescendant', `log-source-${this.current}`);
    } else {
      this.sourceList.removeAttribute('aria-activedescendant');
    }
    this.reloadButton.disabled = this.current < 0;
    this.removeButton.disabled = this.current < 0;
  }

  private sourceKey(e: KeyboardEvent): void {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step === 0 || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) {
      return;
    }
    e.preventDefault();
    const next = this.current + step;
    if (next >= 0 && next < this.sources.length) {
      this.setCurrentSource(next);
    }
  }

  private updateStatus(): void {
    const s = this.sources[this.current];
    if (!s) {
      this.status.textContent = '';
      this.status.classList.remove('failure');
      return;
    }
    const { logs, unread } = countNodes(this.root);
    this.status.textContent = statusText(logs, logs, unread, s.note);
    this.status.classList.toggle('failure', s.failure);
  }

  private button(id: string, label: string, title: string): HTMLButtonElement {
    const b = el('button', 'dialog-button', label);
    b.type = 'button';
    b.id = id;
    b.title = title;
    return b;
  }
}
