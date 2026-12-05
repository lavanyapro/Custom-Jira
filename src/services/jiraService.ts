/**
 * Data access layer for the dashboard.
 *
 * Three sources, all returning the same DashboardSnapshot:
 *  - 'snapshot' (default, production): the static ./data/jira-snapshot.json that
 *    the sync-jira GitHub Action commits. No CORS, no credentials in the browser.
 *  - 'mock': generated demo data for 5 neonatal-device teams (works offline).
 *  - 'live': Jira Cloud REST API v3 called through the Vite dev-server proxy
 *    (`npm run dev` only). The proxy injects the API token server-side; the
 *    browser never sees it. Not available on GitHub Pages, which is static.
 */
import type { DashboardSnapshot } from '../types.ts';
import { generateMockSnapshot } from '../data/mockJiraData.ts';
import { normalizeConfig } from '../../scripts/lib/transform.mjs';
import { fetchSnapshot } from '../../scripts/lib/jiraClient.mjs';
import rawConfig from '../../config/dashboard.config.json';

export const SNAPSHOT_URL = `${import.meta.env.BASE_URL}data/jira-snapshot.json`;
export const DEV_PROXY_PREFIX = '/jira-api';

export class SnapshotUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotUnavailableError';
  }
}

function isSnapshot(value: unknown): value is DashboardSnapshot {
  const v = value as Partial<DashboardSnapshot> | null;
  return Boolean(v && v.schemaVersion === 1 && Array.isArray(v.issues) && Array.isArray(v.teams));
}

/** Load the static snapshot committed by the GitHub Actions sync. */
export async function loadSnapshot(signal?: AbortSignal): Promise<DashboardSnapshot> {
  let res: Response;
  try {
    // Cache-bust so a fresh deploy shows new data without a hard refresh.
    res = await fetch(`${SNAPSHOT_URL}?t=${Math.floor(Date.now() / 60_000)}`, { signal, cache: 'no-store' });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new SnapshotUnavailableError('Could not reach the data snapshot.');
  }
  if (res.status === 404) {
    throw new SnapshotUnavailableError('No Jira snapshot has been synced yet. Run the “Sync Jira data” workflow, or use Demo mode.');
  }
  if (!res.ok) throw new SnapshotUnavailableError(`Snapshot request failed (${res.status}).`);
  const json: unknown = await res.json().catch(() => null);
  if (!isSnapshot(json)) throw new SnapshotUnavailableError('The snapshot file is not in the expected format.');
  return json;
}

/** Deterministic demo data for the five neonatal teams. */
export async function loadMock(): Promise<DashboardSnapshot> {
  return generateMockSnapshot(new Date());
}

/**
 * Query Jira Cloud live via the dev-server proxy (local development only).
 * Uses POST /rest/api/3/search/jql (falls back to /rest/api/3/search).
 */
export async function loadLiveViaDevProxy(signal?: AbortSignal): Promise<DashboardSnapshot> {
  if (!import.meta.env.DEV) {
    throw new SnapshotUnavailableError('Live mode needs the local dev server (npm run dev). The hosted site reads the synced snapshot.');
  }
  const request = async (path: string, init: { method?: string; body?: unknown } = {}) => {
    const res = await fetch(DEV_PROXY_PREFIX + path, {
      method: init.method ?? 'GET',
      headers: { Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal,
    });
    if (!res.ok) {
      const err = new Error(`${path} -> ${res.status}`) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }
    return res.status === 204 ? null : res.json();
  };
  return fetchSnapshot({
    request,
    config: normalizeConfig(rawConfig),
    projectKeys: import.meta.env.VITE_JIRA_PROJECT_KEYS as string | undefined,
    jiraBaseUrl: (import.meta.env.VITE_JIRA_BROWSE_URL as string | undefined) ?? '',
  });
}

export function loadData(mode: 'snapshot' | 'mock' | 'live', signal?: AbortSignal): Promise<DashboardSnapshot> {
  if (mode === 'mock') return loadMock();
  if (mode === 'live') return loadLiveViaDevProxy(signal);
  return loadSnapshot(signal);
}

/** Link to an issue in Jira. */
export function issueUrl(snapshot: Pick<DashboardSnapshot, 'jiraBaseUrl'>, key: string): string | null {
  return snapshot.jiraBaseUrl ? `${snapshot.jiraBaseUrl}/browse/${encodeURIComponent(key)}` : null;
}
