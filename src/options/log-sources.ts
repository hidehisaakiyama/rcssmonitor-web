// The sources of File > Browse Game Logs, kept in localStorage under
// rcssmonitor-web.logSources (rcssmonitor's [GameLog] log_sources;
// docs/plan/2026-12-03-00_log-browser.md S11): the texts of the sources,
// as LogSource.text gives them. Not taken from the URL parameters.
//
// Nothing kept: the defaults. None kept (all removed): none, not the
// defaults again, as rcssmonitor keeps an empty text for none.
import { DEFAULT_LOG_SOURCES } from '../io/log-sources/sources';
import { readSetting, writeSetting } from './storage';

const KEY = 'logSources';

export function loadLogSources(): string[] {
  const saved = readSetting(KEY);
  if (!Array.isArray(saved)) {
    return [...DEFAULT_LOG_SOURCES];
  }
  return saved
    .filter((t): t is string => typeof t === 'string')
    .map((t) => t.trim())
    .filter((t) => t !== '');
}

export function saveLogSources(texts: readonly string[]): void {
  writeSetting(KEY, texts);
}
