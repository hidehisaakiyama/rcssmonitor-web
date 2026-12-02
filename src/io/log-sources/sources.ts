// The sources of File > Browse Game Logs, from the texts the user gives
// (rcssmonitor LogBrowserDialog::createSource, Options::DEFAULT_LOG_SOURCES;
// docs/plan/2026-12-03-00_log-browser.md 4.1). Phase 1 has the repositories
// on GitHub; the directories that web servers list come in Phase 2.
import { GitHubSource, parseRepository, type GitHubSourceOptions } from './github-source';
import type { LogSource } from './log-source';

/** The sources shown at first (rcssmonitor's D11). */
export const DEFAULT_LOG_SOURCES: readonly string[] = ['rcsoccersim/RoboCup2026'];

/**
 * Makes a source from what the user gives: a repository on GitHub
 * (OWNER/REPO, OWNER/REPO@REF, or its URL). Throws an Error telling why if
 * it is not one.
 */
export function createLogSource(text: string, options: GitHubSourceOptions = {}): LogSource {
  const repository = parseRepository(text);
  if (repository) {
    return new GitHubSource(repository, options);
  }
  throw new Error(
    `Not a source of game logs: ${text.trim()} ` +
      '(a repository on GitHub: OWNER/REPO, OWNER/REPO@BRANCH, or its URL)',
  );
}
