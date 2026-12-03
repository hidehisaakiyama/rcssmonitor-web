// Add... of File > Browse Game Logs (rcssmonitor
// LogBrowserDialog::addSourceByDialog; docs/plan/2026-12-03-00_log-browser.md
// 4.2, D9): asks for a source of game logs, a repository on GitHub or the
// URL of a directory listed by its web server, and offers the default
// sources not in the list. As Open Game Log from URL, the dialog does not
// close while the text is not one to add, and tells why under it; it warns
// of an http:// directory that a page served over https cannot read (S12).
import { isMixedContent } from '../../io/fetch-log';
import { parseDirectoryUrl } from '../../io/log-sources/web-dir-source';
import { el, formDialog, row, runDialog } from './dialog';

export interface AddSourceOptions {
  /** The default sources not in the list, offered in the field. */
  readonly suggestions: readonly string[];
  /** Why the text cannot be added (not a source, there already); empty if it can. */
  readonly check: (text: string) => string;
}

/** Whether a page at `page` may not read the directory of `text` (mixed content). */
export function isMixedSource(text: string, page: string): boolean {
  if (!/^http:\/\//i.test(text.trim())) {
    return false;
  }
  try {
    return isMixedContent(parseDirectoryUrl(text), page);
  } catch {
    return false;
  }
}

/** Shows the dialog; resolves with the text to add, or null if cancelled. */
export function showAddSourceDialog(
  parent: HTMLElement,
  options: AddSourceOptions,
): Promise<string | null> {
  const d = formDialog('add-source-dialog', 'Add a source of game logs', 'Add');

  const input = el('input');
  Object.assign(input, {
    id: 'add-source',
    type: 'text',
    placeholder: 'OWNER/REPO, or https://example.org/logs/',
    autocomplete: 'off',
    spellcheck: false,
    required: true,
  });
  const defaults = el('datalist');
  defaults.id = 'add-source-defaults';
  for (const text of options.suggestions) {
    const option = el('option');
    option.value = text;
    defaults.append(option);
  }
  input.setAttribute('list', defaults.id);

  const error = el('p', 'dialog-warning');
  error.id = 'add-source-error';
  const warning = el('p', 'dialog-warning');
  warning.id = 'add-source-warning';
  const update = () => {
    const text = input.value.trim();
    const why = text === '' ? '' : options.check(text);
    // Add does not close the dialog while the text is not one to add.
    input.setCustomValidity(why);
    error.textContent = why;
    error.hidden = why === '';
    const mixed = why === '' && isMixedSource(text, location.href);
    warning.textContent = mixed
      ? 'This page is served over https, and the browser blocks http:// URLs to other ' +
        'machines: the list of this directory cannot be read here.'
      : '';
    warning.hidden = !mixed;
  };
  input.addEventListener('input', update);
  update();

  d.buttons.before(
    row(
      'Source',
      input,
      'A public repository on GitHub (OWNER/REPO, OWNER/REPO@BRANCH, or its URL), or the URL ' +
        "of a directory listed by its web server (h5ai, or a page of links such as Apache's), " +
        'as archive.robocup.info; the server must let other sites read it (CORS). ' +
        'A default source removed can be added again.',
    ),
    defaults,
    error,
    warning,
  );

  return runDialog(parent, d, () => input.value.trim());
}
