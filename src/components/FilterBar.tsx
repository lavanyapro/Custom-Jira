import { CalendarRange, FolderKanban, RotateCcw, Timer, Users } from 'lucide-react';
import type { DashboardSnapshot, DatePreset, Filters } from '../types.ts';
import { DEFAULT_FILTERS, sprintOptions } from '../lib/metrics.ts';

interface FilterBarProps {
  snapshot: DashboardSnapshot;
  filters: Filters;
  onChange: (next: Filters) => void;
}

const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: '14d', label: 'Last 14 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'all', label: 'All time (synced window)' },
  { id: 'custom', label: 'Custom range…' },
];

export function FilterBar({ snapshot, filters, onChange }: FilterBarProps) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const teams = snapshot.teams;
  const projects = snapshot.projects.filter((p) => filters.teamId === 'all' || p.teamId === filters.teamId);
  const sprints = sprintOptions(snapshot, filters);
  const isDefault = JSON.stringify(filters) === JSON.stringify(DEFAULT_FILTERS);

  const teamButton = (id: string, label: string) => {
    const selected = filters.teamId === id;
    return (
      <button
        key={id}
        type="button"
        aria-pressed={selected}
        onClick={() => set({ teamId: id, projectKey: 'all', sprintId: filters.sprintId === 'active' ? 'active' : 'all' })}
        className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
          selected
            ? 'border-brand-700 bg-brand-700 text-white shadow-sm'
            : 'border-slate-300 bg-white text-slate-700 hover:border-brand-600 hover:text-brand-800'
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="panel px-4 py-3.5 sm:px-5">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Team">
        <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <Users className="size-3.5" aria-hidden /> Team
        </span>
        {teamButton('all', 'All Teams (Company Overview)')}
        {teams.map((t) => teamButton(t.id, t.name))}
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
        <label className="block">
          <span className="field-label inline-flex items-center gap-1">
            <FolderKanban className="size-3" aria-hidden /> Project
          </span>
          <select className="field-control" value={filters.projectKey} onChange={(e) => set({ projectKey: e.target.value, sprintId: 'all' })}>
            <option value="all">All projects ({projects.length})</option>
            {projects.map((p) => (
              <option key={p.key} value={p.key}>
                {p.key} — {p.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="field-label inline-flex items-center gap-1">
            <Timer className="size-3" aria-hidden /> Sprint
          </span>
          <select className="field-control" value={filters.sprintId} onChange={(e) => set({ sprintId: e.target.value })}>
            <option value="all">All work (any sprint / backlog)</option>
            <option value="active">Active sprints only</option>
            {sprints.length > 0 && (
              <optgroup label="Sprints">
                {sprints.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.state === 'active' ? '• active' : s.state === 'future' ? '• planned' : ''}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>

        <label className="block">
          <span className="field-label inline-flex items-center gap-1">
            <CalendarRange className="size-3" aria-hidden /> Date range
          </span>
          <select className="field-control" value={filters.datePreset} onChange={(e) => set({ datePreset: e.target.value as DatePreset })}>
            {DATE_PRESETS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>

        {filters.datePreset === 'custom' ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="field-label">From</span>
              <input type="date" className="field-control" value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} />
            </label>
            <label className="block">
              <span className="field-label">To</span>
              <input type="date" className="field-control" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} />
            </label>
          </div>
        ) : (
          <p className="hidden self-end pb-2 text-xs leading-snug text-slate-500 lg:block">
            Open work is always shown; completed work is limited to the selected range.
          </p>
        )}

        <div className="flex items-end">
          <button
            type="button"
            disabled={isDefault}
            onClick={() => onChange(DEFAULT_FILTERS)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
          >
            <RotateCcw className="size-3.5" aria-hidden /> Reset
          </button>
        </div>
      </div>
    </div>
  );
}
