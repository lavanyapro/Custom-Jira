import { useMemo, useState } from 'react';
import { Rocket } from 'lucide-react';
import type { Filters } from '../types.ts';
import { applyFilters, attentionRows, computeKpis, DEFAULT_FILTERS, recentCompletions, releaseViews, statusDistribution, statusTotals, velocityData } from '../lib/metrics.ts';
import { useWorkspace } from '../store/WorkspaceContext.tsx';
import { useNow } from '../hooks.ts';
import { FilterBar } from '../components/dashboard/FilterBar.tsx';
import { KPICards } from '../components/dashboard/KPICards.tsx';
import { BlockerTable } from '../components/dashboard/BlockerTable.tsx';
import { RecentCompletions } from '../components/dashboard/RecentCompletions.tsx';
import { ReleaseList } from '../components/dashboard/ReleaseList.tsx';
import { VelocityChart } from '../components/charts/VelocityChart.tsx';
import { StatusDistributionChart } from '../components/charts/StatusDistributionChart.tsx';
import { EmptyState, Panel } from '../components/Panel.tsx';

const KEY = 'custom-jira:dashboard-filters';

function loadFilters(): Filters {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT_FILTERS, ...(JSON.parse(raw) as Partial<Filters>) };
  } catch {
    /* ignore */
  }
  return DEFAULT_FILTERS;
}

export function DashboardPage({ onOpen }: { onOpen: (key: string) => void }) {
  const { ws } = useWorkspace();
  const now = useNow();
  const [raw, setRaw] = useState<Filters>(loadFilters);

  const filters = useMemo<Filters>(() => {
    const f = { ...raw };
    if (f.teamId !== 'all' && !ws.teams.some((t) => t.id === f.teamId)) f.teamId = 'all';
    if (f.projectId !== 'all' && !ws.projects.some((p) => p.id === f.projectId)) f.projectId = 'all';
    if (!['all', 'active'].includes(f.sprintId) && !ws.sprints.some((s) => s.id === f.sprintId)) f.sprintId = 'all';
    return f;
  }, [raw, ws]);

  const setFilters = (f: Filters) => {
    setRaw(f);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(f));
    } catch {
      /* ignore */
    }
  };

  const view = useMemo(() => {
    const filtered = applyFilters(ws, filters, now);
    return {
      kpis: computeKpis(ws, filters, filtered, now),
      velocity: velocityData(ws, filters),
      status: statusDistribution(ws, filtered),
      totals: statusTotals(filtered),
      releases: releaseViews(ws, filters, now),
      attention: attentionRows(filtered, now),
      completions: recentCompletions(filtered),
    };
  }, [ws, filters, now]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Executive dashboard</h1>
        <p className="text-sm text-slate-500">Delivery across all teams and projects, live from the tracker.</p>
      </div>
      <FilterBar ws={ws} filters={filters} onChange={setFilters} />
      <KPICards kpis={view.kpis} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <VelocityChart rows={view.velocity.rows} mode={view.velocity.mode} />
        <StatusDistributionChart rows={view.status} totals={view.totals} />
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <BlockerTable rows={view.attention} onOpen={onOpen} />
        </div>
        <RecentCompletions issues={view.completions} onOpen={onOpen} now={now} />
      </div>
      <Panel title="Releases & milestones" subtitle="Progress = done / total issues with this fix version. Marker = where it should be by today." icon={<Rocket className="size-4" aria-hidden />} bodyClassName="p-0">
        {view.releases.length ? <ReleaseList releases={view.releases} /> : <EmptyState>No releases for this selection.</EmptyState>}
      </Panel>
    </div>
  );
}
