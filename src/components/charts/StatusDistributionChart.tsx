import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ListChecks } from 'lucide-react';
import type { Status } from '../../types.ts';
import { STATUS_ORDER, type StatusRow } from '../../lib/metrics.ts';
import { STATUS_LABEL } from '../../lib/issueLogic.ts';
import { EmptyState, Panel } from '../Panel.tsx';
import { CHART, STATUS_COLORS } from './chartTheme.ts';

interface TooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: StatusRow }>;
}

function StatusTooltip({ active, payload }: TooltipProps) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="min-w-52 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">
        {row.project} <span className="font-normal text-slate-500">— {row.projectName}</span>
      </p>
      <div className="mt-1.5 space-y-0.5">
        {STATUS_ORDER.map((s) => (
          <p key={s} className="flex justify-between gap-6">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm" style={{ background: STATUS_COLORS[s] }} />
              {STATUS_LABEL[s]}
            </span>
            <strong className="tabular-nums">{row[s]}</strong>
          </p>
        ))}
      </div>
      <p className="mt-1.5 border-t border-slate-100 pt-1.5 text-slate-600">{row.total} issues</p>
    </div>
  );
}

export function StatusDistributionChart({ rows, totals }: { rows: StatusRow[]; totals: Record<Status, number> }) {
  const height = Math.max(180, rows.length * 44 + 40);
  const grand = STATUS_ORDER.reduce((s, k) => s + totals[k], 0);
  return (
    <Panel
      title="Issue status distribution"
      subtitle="Issues per project by workflow stage"
      icon={<ListChecks className="size-4" aria-hidden />}
    >
      {rows.length ? (
        <>
          <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600" aria-label="Status totals">
            {STATUS_ORDER.map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm" style={{ background: STATUS_COLORS[s] }} aria-hidden />
                {STATUS_LABEL[s]}
                <strong className="tabular-nums text-slate-900">{totals[s]}</strong>
                <span className="text-slate-400">({grand ? Math.round((totals[s] / grand) * 100) : 0}%)</span>
              </li>
            ))}
          </ul>
          <div style={{ height }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 0 }} barCategoryGap="30%">
                <CartesianGrid horizontal={false} stroke={CHART.grid} />
                <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: CHART.axis, fontSize: CHART.font }} allowDecimals={false} />
                <YAxis type="category" dataKey="project" width={64} tickLine={false} axisLine={false} tick={{ fill: '#334155', fontSize: CHART.font, fontWeight: 600 }} />
                <Tooltip content={<StatusTooltip />} cursor={{ fill: '#f1f5f9' }} />
                {STATUS_ORDER.map((s, idx) => (
                  <Bar
                    key={s}
                    dataKey={s}
                    name={STATUS_LABEL[s]}
                    stackId="status"
                    fill={STATUS_COLORS[s]}
                    radius={idx === STATUS_ORDER.length - 1 ? [0, 4, 4, 0] : undefined}
                    maxBarSize={26}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        <EmptyState>No issues match the current filters.</EmptyState>
      )}
    </Panel>
  );
}
