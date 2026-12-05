import { useCallback, useEffect, useState } from 'react';
import type { DashboardSnapshot, DataSourceMode } from '../types.ts';
import { loadData, loadMock, SnapshotUnavailableError } from '../services/jiraService.ts';

const AUTO_REFRESH_MS = 5 * 60_000;

export interface DashboardDataState {
  snapshot: DashboardSnapshot | null;
  loading: boolean;
  error: string | null;
  /** True when the requested source failed and demo data is shown instead. */
  fellBackToMock: boolean;
  reload: () => void;
}

export function useDashboardData(mode: DataSourceMode): DashboardDataState {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fellBackToMock, setFellBack] = useState(false);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    loadData(mode, ctrl.signal)
      .then((data) => {
        setSnapshot(data);
        setError(null);
        setFellBack(false);
      })
      .catch(async (err: Error) => {
        if (err.name === 'AbortError') return;
        setError(err instanceof SnapshotUnavailableError ? err.message : `Could not load data: ${err.message}`);
        // Keep the dashboard usable: show demo data rather than an empty page.
        setSnapshot(await loadMock());
        setFellBack(true);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [mode, tick]);

  // The snapshot changes at most every 30 min; poll quietly so wall displays stay fresh.
  useEffect(() => {
    if (mode !== 'snapshot') return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') reload();
    }, AUTO_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [mode, reload]);

  return { snapshot, loading, error, fellBackToMock, reload };
}
