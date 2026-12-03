// The sources of File > Browse Game Logs, from the texts the user gives
// (rcssmonitor LogBrowserDialog::createSource, missingDefaultSources and
// Options::DEFAULT_LOG_SOURCES; docs/plan/2026-12-03-00_log-browser.md 4.1,
// 4.2): the repositories on GitHub, and the directories that web servers
// list.
import { GitHubSource, parseRepository } from './github-source';
import type { ListingCache, LogSource } from './log-source';
import { parseDirectoryUrl, WebDirSource } from './web-dir-source';

/** The sources shown at first (rcssmonitor's D11, D13), as their `text` gives them. */
export const DEFAULT_LOG_SOURCES: readonly string[] = [
  'rcsoccersim/RoboCup2026',
  'https://archive.robocup.info/Soccer/Simulation/2D/logs/',
];

export interface SourceOptions {
  readonly cache?: ListingCache;
}

/**
 * Makes a source from what the user gives: a repository on GitHub
 * (OWNER/REPO, OWNER/REPO@REF, or its URL), or the URL of a directory
 * listed by its web server (h5ai, or a page of links such as Apache's).
 * Throws an Error telling why if it is not one.
 */
export function createLogSource(text: string, options: SourceOptions = {}): LogSource {
  const repository = parseRepository(text);
  if (repository) {
    return new GitHubSource(repository, options);
  }
  const t = text.trim();
  if (/^https?:\/\//i.test(t)) {
    return new WebDirSource(parseDirectoryUrl(t), options);
  }
  throw new Error(
    `Not a source of game logs: ${t} (a repository on GitHub: OWNER/REPO, OWNER/REPO@BRANCH, ` +
      'or its URL; or the URL of a directory listed by its web server, as archive.robocup.info)',
  );
}

/** Whether two sources are the same: their texts, in any case (as rcssmonitor compares them). */
export function sameSource(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** The default sources not in a list of texts (offered when a source is added). */
export function missingDefaultSources(texts: readonly string[]): string[] {
  return DEFAULT_LOG_SOURCES.filter((d) => !texts.some((t) => sameSource(t, d)));
}
