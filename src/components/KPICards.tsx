import { Clock, Gauge, Layers, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Kpis } from '../lib/metrics.ts';
import { num, pct } from '../lib/format.ts';

type Tone = 'neutral' | 'good' | 'warn' | 'critical';

const TONES: Record<Tone, { ring: string; icon: string; value: string }> = {
  neutral: { ring: 'border-slate-200', icon: 'bg-brand-50 text-brand-700', value: 'text-slate-900' },
  good: { ring: 'border-slate-200', icon: 'bg-emerald-50 text-emerald-700', value: 'text-slate-900' },
  warn: { ring: 'border-amber-300 bg-amber-50/40', icon: 'bg-amber-100 text-amber-700', value: 'text-amber-800' },
  critical: { ring: 'border-red-300 bg-red-50/50', icon: 'bg-red-100 text-red-700', value: 'text-red-700' },
};

function KpiCard({ label, value, unit, tone = 'neutral', icon, children }: { label: string; value: string; unit?: string; tone?: Tone; icon: ReactNode; children?: ReactNode }) {
  const t = TONES[tone];
  return (
    <div className={`panel flex flex-col gap-3 p-5 ${t.ring}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <span className={`flex size-8 items-center justify-center rounded-lg ${t.icon}`} aria-hidden>
          {icon}
        </span>
      </div>
      <p className={`text-3xl font-semibold tracking-tight tabular-nums ${t.value}`}>
        {value}
        {unit && <span className="ml-1 text-base font-medium text-slate-500">{unit}</span>}
      </p>
      <div className="mt-auto text-xs text-slate-600">{children}</div>
    </div>
  );
}

function Breakdown({ items }: { items: { label: string; value: number; color: string }[] }) {
  const total = items.reduce((s, i) => s + i.value, 0) || 1;
  return (
    <div>
      <div className="mb-2 flex h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        {items.map((i) => (
          <div key={i.label} className={i.color} style={{ width: `${(i.value / total) * 100}%` }} />
        ))}
      </div>
      <dl className="flex flex-wrap gap-x-4 gap-y-1">
        {items.map((i) => (
          <div key={i.label} className="flex items-center gap-1.5">
            <span className={`size-2 rounded-sm ${i.color}`} aria-hidden />
            <dt>{i.label}</dt>
            <dd className="font-semibold tabular-nums text-slate-900">{i.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function KPICards({ kpis }: { kpis: Kpis }) {
  const { active, sprint, blockers, cycle } = kpis;
  const rateTone: Tone = sprint.rate === null ? 'neutral' : sprint.rate >= 0.5 ? 'good' : 'neutral';
  const blockerTone: Tone = blockers.critical > 0 ? 'critical' : blockers.totalBlocked > 0 ? 'warn' : 'good';

  const breakdown = [
    { label: 'Stories', value: active.story, color: 'bg-brand-600' },
    { label: 'Bugs', value: active.bug, color: 'bg-rose-500' },
    { label: 'Tasks', value: active.task, color: 'bg-sky-500' },
  ];
  if (active.other > 0) breakdown.push({ label: 'Other', value: active.other, color: 'bg-slate-400' });

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard label="Total active issues" value={active.total.toLocaleString()} icon={<Layers className="size-4" />}>
        <Breakdown items={breakdown} />
      </KpiCard>

      <KpiCard label="Sprint completion" value={pct(sprint.rate)} tone={rateTone} icon={<Gauge className="size-4" />}>
        <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
          <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.min(100, (sprint.rate ?? 0) * 100)}%` }} />
        </div>
        <span className="tabular-nums">
          <strong className="text-slate-900">{sprint.completed}</strong> of {sprint.committed} committed points
        </span>
        <span className="block truncate text-slate-500" title={sprint.label}>
          {sprint.sprintCount === 0 ? 'No sprint in scope' : sprint.label}
        </span>
      </KpiCard>

      <KpiCard label="Critical blockers" value={String(blockers.critical)} tone={blockerTone} icon={<ShieldAlert className="size-4" />}>
        {blockers.critical > 0 ? (
          <span className="font-medium text-red-700">High/Highest-priority issues blocked or flagged — see table below.</span>
        ) : (
          <span>No high-priority work is blocked.</span>
        )}
        <span className="block text-slate-500">
          {blockers.totalBlocked} blocked or flagged in total
        </span>
      </KpiCard>

      <KpiCard label="Avg cycle time" value={num(cycle.avgDays)} unit={cycle.avgDays === null ? undefined : 'days'} icon={<Clock className="size-4" />}>
        <span>In Progress → Done</span>
        <span className="block text-slate-500">
          Median {num(cycle.medianDays)} d · {cycle.sample} issue{cycle.sample === 1 ? '' : 's'} completed in range
        </span>
      </KpiCard>
    </div>
  );
}
