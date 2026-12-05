import { Activity, Database, FlaskConical, PlugZap, RefreshCw } from 'lucide-react';
import type { DashboardSnapshot, DataSourceMode } from '../types.ts';
import { formatDateTime, relativeTime } from '../lib/format.ts';

interface HeaderProps {
  snapshot: DashboardSnapshot | null;
  mode: DataSourceMode;
  onModeChange: (mode: DataSourceMode) => void;
  onRefresh: () => void;
  loading: boolean;
  fellBackToMock: boolean;
  now: number;
}

const ORG_NAME = (import.meta.env.VITE_ORG_NAME as string | undefined) || 'Product & Engineering';

function SyncBadge({ snapshot, fellBackToMock, now }: { snapshot: DashboardSnapshot | null; fellBackToMock: boolean; now: number }) {
  if (!snapshot) return null;
  if (snapshot.source === 'mock') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700">
        <FlaskConical className="size-3.5" aria-hidden />
        {fellBackToMock ? 'Demo data (no sync yet)' : 'Demo data'}
      </span>
    );
  }
  const ageMin = (now - Date.parse(snapshot.generatedAt)) / 60_000;
  // Sync runs every 30 min; > 90 min means a few runs were missed.
  const tone =
    ageMin <= 45
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : ageMin <= 90
        ? 'border-slate-200 bg-slate-50 text-slate-700'
        : 'border-amber-300 bg-amber-50 text-amber-800';
  const dot = ageMin <= 45 ? 'bg-emerald-500' : ageMin <= 90 ? 'bg-slate-400' : 'bg-amber-500';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${tone}`}
      title={`Snapshot generated ${formatDateTime(snapshot.generatedAt)}`}
    >
      <span className={`size-1.5 rounded-full ${dot}`} aria-hidden />
      Last synced: {formatDateTime(snapshot.generatedAt)}
      <span className="font-normal opacity-75">({relativeTime(snapshot.generatedAt, now)})</span>
    </span>
  );
}

export function Header({ snapshot, mode, onModeChange, onRefresh, loading, fellBackToMock, now }: HeaderProps) {
  const modes: { id: DataSourceMode; label: string; icon: typeof Database; hint: string }[] = [
    { id: 'snapshot', label: 'Jira data', icon: Database, hint: 'Synced snapshot from Jira (refreshed every 30 minutes)' },
    { id: 'mock', label: 'Demo', icon: FlaskConical, hint: 'Realistic sample data for five teams' },
  ];
  if (import.meta.env.DEV) {
    modes.push({ id: 'live', label: 'Live (dev proxy)', icon: PlugZap, hint: 'Query Jira directly through the local dev-server proxy' });
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-brand-700 text-white shadow-sm">
            <Activity className="size-5" aria-hidden />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg">Engineering Delivery Dashboard</h1>
            <p className="text-xs text-slate-500">{ORG_NAME} · Cross-project Jira overview</p>
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-3">
          <SyncBadge snapshot={snapshot} fellBackToMock={fellBackToMock} now={now} />

          <div role="radiogroup" aria-label="Data source" className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            {modes.map(({ id, label, icon: Icon, hint }) => {
              const selected = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  title={hint}
                  onClick={() => onModeChange(id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    selected ? 'bg-white text-brand-800 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="size-3.5" aria-hidden />
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50"
            aria-label="Reload data"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            Refresh
          </button>
        </div>
      </div>
    </header>
  );
}
