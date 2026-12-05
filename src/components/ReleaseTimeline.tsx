import { CircleCheck, Flag, Rocket, ShieldCheck } from 'lucide-react';
import type { ReleaseView } from '../lib/metrics.ts';
import { formatDate } from '../lib/format.ts';
import { EmptyState, Panel } from './Panel.tsx';

const HEALTH = {
  done: { label: 'Released', cls: 'bg-emerald-50 text-emerald-800 ring-emerald-200', bar: 'bg-emerald-600' },
  'on-track': { label: 'On track', cls: 'bg-brand-50 text-brand-800 ring-brand-200', bar: 'bg-brand-600' },
  'at-risk': { label: 'At risk', cls: 'bg-amber-50 text-amber-800 ring-amber-300', bar: 'bg-amber-500' },
  overdue: { label: 'Overdue', cls: 'bg-red-50 text-red-700 ring-red-200', bar: 'bg-red-600' },
} as const;

const KIND = {
  release: { label: 'Release', icon: Rocket },
  regulatory: { label: 'Regulatory', icon: ShieldCheck },
  milestone: { label: 'Milestone', icon: Flag },
} as const;

function dueText(r: ReleaseView) {
  if (r.health === 'done') return `Released ${formatDate(r.releaseDate)}`;
  if (r.daysLeft === null) return 'No target date';
  if (r.daysLeft < 0) return `${Math.abs(r.daysLeft)} d overdue · ${formatDate(r.releaseDate)}`;
  if (r.daysLeft === 0) return `Due today`;
  return `${r.daysLeft} d left · ${formatDate(r.releaseDate)}`;
}

export function ReleaseTimeline({ releases, teamName }: { releases: ReleaseView[]; teamName: (id: string) => string }) {
  return (
    <Panel
      title="Releases & milestones"
      subtitle="Progress = resolved / total issues in the Jira fix version. Marker = where it should be by now."
      icon={<Rocket className="size-4" aria-hidden />}
      bodyClassName="p-0"
    >
      {releases.length ? (
        <ul className="divide-y divide-slate-100">
          {releases.map((r) => {
            const h = HEALTH[r.health];
            const K = KIND[r.kind];
            const pctDone = Math.round(r.progress * 100);
            return (
              <li key={r.id} className="px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <K.icon className={`size-4 shrink-0 ${r.kind === 'regulatory' ? 'text-indigo-600' : 'text-slate-500'}`} aria-label={K.label} />
                  <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900" title={r.description ?? r.name}>
                    {r.name}
                  </p>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${h.cls}`}>
                    {r.health === 'done' && <CircleCheck className="size-3" aria-hidden />}
                    {h.label}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <div
                    className="relative h-2 flex-1 overflow-visible rounded-full bg-slate-100"
                    role="progressbar"
                    aria-valuenow={pctDone}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${r.name} progress`}
                  >
                    <div className={`h-full rounded-full ${h.bar}`} style={{ width: `${pctDone}%` }} />
                    {r.expected !== null && r.health !== 'done' && (
                      <span
                        className="absolute -top-1 h-4 w-0.5 rounded bg-slate-500"
                        style={{ left: `calc(${r.expected * 100}% - 1px)` }}
                        title={`Expected ~${Math.round(r.expected * 100)}% by today`}
                      />
                    )}
                  </div>
                  <span className="w-10 text-right text-sm font-semibold tabular-nums text-slate-900">{pctDone}%</span>
                </div>
                <p className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-slate-500">
                  <span>
                    {r.projectKey} · {teamName(r.teamId)}
                  </span>
                  <span className="tabular-nums">
                    {r.doneIssues}/{r.totalIssues} issues
                  </span>
                  <span className={r.health === 'overdue' ? 'font-medium text-red-700' : ''}>{dueText(r)}</span>
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState>No upcoming releases for this selection. Add fix versions in Jira or milestones in config.</EmptyState>
      )}
    </Panel>
  );
}
