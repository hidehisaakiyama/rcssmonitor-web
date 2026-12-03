// The error dialog of a game log that cannot be opened (rcssmonitor
// MainWindow::openGameLogFile, openGameLogUrl and showDownloadError, which
// show a message box; docs/plan/2026-12-02-00_desktop-port.md §G): modal,
// with OK only, as About. The status bar keeps its text too (U36).
import type { StatusLink } from '../statusbar';
import { el, formDialog, runDialog } from './dialog';

export interface ErrorDialogOptions {
  /** A line under the message, e.g. the URL. */
  readonly detail?: string;
  /** A link under the message, e.g. Download (U37). */
  readonly link?: StatusLink;
}

/** The dialog shown, if any: one at a time (S24). */
let shown: HTMLDialogElement | null = null;

/**
 * Shows an error; resolves when it is closed. A dialog of an error before
 * it, if still open, is closed first.
 */
export function showErrorDialog(
  parent: HTMLElement,
  title: string,
  message: string,
  options: ErrorDialogOptions = {},
): Promise<void> {
  if (shown) {
    shown.close();
    // Not left with the same id until its close event comes.
    shown.remove();
  }
  const d = formDialog('error-dialog', title, 'OK');
  d.buttons.firstElementChild?.remove(); // no Cancel
  d.dialog.classList.add('error-dialog');
  d.ok.autofocus = true;

  const text = el('p', 'error-message', message);
  text.id = 'error-message';
  const content: HTMLElement[] = [text];
  if (options.detail) {
    const detail = el('p', 'error-detail', options.detail);
    detail.id = 'error-detail';
    content.push(detail);
  }
  if (options.link) {
    const a = el('a', 'error-link', options.link.text);
    Object.assign(a, {
      id: 'error-link',
      href: options.link.href,
      title: options.link.title ?? '',
      target: '_blank',
      rel: 'noopener noreferrer',
    });
    const p = el('p');
    p.append(a);
    content.push(p);
  }
  d.buttons.before(...content);

  const dialog = d.dialog;
  shown = dialog;
  return runDialog(parent, d, () => true).then(() => {
    if (shown === dialog) {
      shown = null;
    }
  });
}
