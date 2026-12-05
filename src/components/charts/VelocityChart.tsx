import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TrendingUp } from 'lucide-react';
import type { VelocityRow } from '../../lib/metrics.ts';
import { EmptyState, Panel } from '../Panel.tsx';
import { CHART } from './chartTheme.ts';

interface TooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: VelocityRow }>;
}

function VelocityTooltip({ active, payload }: TooltipProps) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  const total = row.completed + row.remaining;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">{row.name}</p>
      <p className="mb-1.5 text-slate-500">{row.sprintLabel}</p>
      <p className="flex justify-between gap-6">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm" style={{ background: CHART.completed }} /> Completed
        </span>
        <strong className="tabular-nums">{row.completed} pts</strong>
      </p>
      <p className="flex justify-between gap-6">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm" style={{ background: CHART.remaining }} /> Remaining
        </span>
        <strong className="tabular-nums">{row.remaining} pts</strong>
      </p>
      <p className="mt-1.5 border-t border-slate-100 pt-1.5 text-slate-600">
        {total > 0 ? `${Math.round((row.completed / total) * 100)}% done` : 'No pointed work'}
        {row.avgVelocity !== null && ` · avg velocity ${row.avgVelocity} pts/sprint`}
      </p>
    </div>
  );
}

export function VelocityChart({ rows, mode }: { rows: VelocityRow[]; mode: 'teams' | 'sprints' }) {
  const hasData = rows.some((r) => r.completed + r.remaining > 0);
  return (
    <Panel
      title={mode === 'teams' ? 'Team velocity & workload' : 'Sprint velocity trend'}
      subtitle={
        mode === 'teams'
          ? 'Story points completed vs. remaining in each team’s current sprint'
          : 'Story points completed vs. remaining, last sprints for this team'
      }
      icon={<TrendingUp className="size-4" aria-hidden />}
    >
      {hasData ? (
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke={CHART.grid} />
              <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: CHART.grid }} tick={{ fill: CHART.axis, fontSize: CHART.font }} interval={0} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: CHART.axis, fontSize: CHART.font }} allowDecimals={false} />
              <Tooltip content={<VelocityTooltip />} cursor={{ fill: '#f1f5f9' }} />
              <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: CHART.axis }} />
              <Bar dataKey="completed" name="Completed" stackId="pts" fill={CHART.completed} maxBarSize={56} />
              <Bar dataKey="remaining" name="Remaining" stackId="pts" fill={CHART.remaining} radius={[4, 4, 0, 0]} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState>No story-pointed sprint work for this selection.</EmptyState>
      )}
    </Panel>
  );
}
