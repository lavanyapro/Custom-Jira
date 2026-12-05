import { useCallback, useEffect, useMemo, useState } from 'react';
import { Info, TriangleAlert } from 'lucide-react';
import type { DataSourceMode, DatePreset, Filters } from './types.ts';
import { useDashboardData } from './hooks/useDashboardData.ts';
import {
  applyFilters,
  attentionRows,
  computeKpis,
  DEFAULT_FILTERS,
  recentCompletions,
  releaseViews,
  statusDistribution,
  statusTotals,
  velocityData,
} from './lib/metrics.ts';
import { Header } from './components/Header.tsx';
import { FilterBar } from './components/FilterBar.tsx';
import { KPICards } from './components/KPICards.tsx';
import { VelocityChart } from './components/charts/VelocityChart.tsx';
import { StatusDistributionChart } from './components/charts/StatusDistributionChart.tsx';
import { ReleaseTimeline } from './components/ReleaseTimeline.tsx';
import { BlockerTable } from './components/BlockerTable.tsx';
import { RecentCompletions } from './components/RecentCompletions.tsx';

const MODE_KEY = 'jira-dashboard:mode';
const DATE_PRESETS: DatePreset[] = ['14d', '30d', '90d', 'all', 'custom'];

function initialMode(): DataSourceMode {
  const q = new URLSearchParams(window.location.search);
  if (q.get('demo') === '1') return 'mock';
  try {
    const saved = window.localStorage.getItem(MODE_KEY);
    if (saved === 'mock' || saved === 'snapshot' || (saved === 'live' && import.meta.env.DEV)) return saved;
  } catch {
    /* storage unavailable */
  }
  return 'snapshot';
}

/** Filters live in the URL so a filtered view can be bookmarked or shared. */
function filtersFromUrl(): Filters {
  const q = new URLSearchParams(window.location.search);
  const preset = q.get('range') as DatePreset | null;
  return {
    teamId: q.get('team') ?? DEFAULT_FILTERS.teamId,
    projectKey: q.get('project') ?? DEFAULT_FILTERS.projectKey,
    sprintId: q.get('sprint') ?? DEFAULT_FILTERS.sprintId,
    datePreset: preset && DATE_PRESETS.includes(preset) ? preset : DEFAULT_FILTERS.datePreset,
    from: q.get('from') ?? '',
    to: q.get('to') ?? '',
  };
}

function writeFiltersToUrl(f: Filters) {
  const q = new URLSearchParams(window.location.search);
  const setOrDelete = (k: string, v: string, def: string) => (v && v !== def ? q.set(k, v) : q.delete(k));
  setOrDelete('team', f.teamId, DEFAULT_FILTERS.teamId);
  setOrDelete('project', f.projectKey, DEFAULT_FILTERS.projectKey);
  setOrDelete('sprint', f.sprintId, DEFAULT_FILTERS.sprintId);
  setOrDelete('range', f.datePreset, DEFAULT_FILTERS.datePreset);
  setOrDelete('from', f.datePreset === 'custom' ? f.from : '', '');
  setOrDelete('to', f.datePreset === 'custom' ? f.to : '', '');
  const qs = q.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
}

export default function App() {
  const [mode, setMode] = useState<DataSourceMode>(initialMode);
  const [filters, setFilters] = useState<Filters>(filtersFromUrl);
  const [now, setNow] = useState(() => Date.now());
  const { snapshot, loading, error, fellBackToMock, reload } = useDashboardData(mode);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (snapshot) setNow(Date.now());
  }, [snapshot]);

  const changeMode = useCallback((m: DataSourceMode) => {
    setMode(m);
    try {
      window.localStorage.setItem(MODE_KEY, m);
    } catch {
      /* storage unavailable */
    }
    const q = new URLSearchParams(window.location.search);
    if (q.has('demo')) {
      q.delete('demo');
      const qs = q.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
    }
  }, []);

  // Drop filter values that don't exist in the loaded data (e.g. after switching source).
  const effectiveFilters = useMemo<Filters>(() => {
    if (!snapshot) return filters;
    const f = { ...filters };
    if (f.teamId !== 'all' && !snapshot.teams.some((t) => t.id === f.teamId)) f.teamId = 'all';
    if (f.projectKey !== 'all' && !snapshot.projects.some((p) => p.key === f.projectKey)) f.projectKey = 'all';
    if (!['all', 'active'].includes(f.sprintId) && !snapshot.sprints.some((s) => s.id === f.sprintId)) f.sprintId = 'all';
    return f;
  }, [filters, snapshot]);

  useEffect(() => writeFiltersToUrl(effectiveFilters), [effectiveFilters]);

  const view = useMemo(() => {
    if (!snapshot) return null;
    const filtered = applyFilters(snapshot, effectiveFilters, now);
    return {
      kpis: computeKpis(snapshot, effectiveFilters, filtered, now),
      velocity: velocityData(snapshot, effectiveFilters),
      status: statusDistribution(snapshot, filtered),
      totals: statusTotals(filtered),
      releases: releaseViews(snapshot, effectiveFilters, now),
      attention: attentionRows(filtered, snapshot.staleDays, now),
      completions: recentCompletions(filtered),
    };
  }, [snapshot, effectiveFilters, now]);

  const teamName = useCallback((id: string) => snapshot?.teams.find((t) => t.id === id)?.name ?? id, [snapshot]);

  return (
    <div className="min-h-screen">
      <Header snapshot={snapshot} mode={mode} onModeChange={changeMode} onRefresh={reload} loading={loading} fellBackToMock={fellBackToMock} now={now} />

      <main className="mx-auto max-w-[1600px] space-y-5 px-4 py-5 sm:px-6 lg:px-8">
        {error && (
          <div
            role="status"
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
              fellBackToMock ? 'border-sky-200 bg-sky-50 text-sky-900' : 'border-amber-300 bg-amber-50 text-amber-900'
            }`}
          >
            {fellBackToMock ? <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> : <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />}
            <p>
              {error}
              {fellBackToMock && ' Showing demo data in the meantime.'}
            </p>
          </div>
        )}

        {!snapshot || !view ? (
          <LoadingSkeleton />
        ) : (
          <>
            <FilterBar snapshot={snapshot} filters={effectiveFilters} onChange={setFilters} />
            <KPICards kpis={view.kpis} />

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <VelocityChart rows={view.velocity.rows} mode={view.velocity.mode} />
              <StatusDistributionChart rows={view.status} totals={view.totals} />
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
              <div className="xl:col-span-2">
                <BlockerTable rows={view.attention} snapshot={snapshot} teamName={teamName} />
              </div>
              <RecentCompletions issues={view.completions} snapshot={snapshot} teamName={teamName} now={now} />
            </div>

            <ReleaseTimeline releases={view.releases} teamName={teamName} />

            <footer className="pb-6 pt-2 text-center text-xs text-slate-400">
              {snapshot.issues.length.toLocaleString()} issues across {snapshot.projects.length} projects ·{' '}
              {snapshot.source === 'mock' ? 'demo data' : 'synced from Jira Cloud'} · times shown in your local time zone
            </footer>
          </>
        )}
      </main>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading dashboard">
      <div className="panel h-28 animate-pulse bg-slate-100/60" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="panel h-40 animate-pulse bg-slate-100/60" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="panel h-80 animate-pulse bg-slate-100/60" />
        <div className="panel h-80 animate-pulse bg-slate-100/60" />
      </div>
    </div>
  );
}
