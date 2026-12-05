import { useState } from 'react';
import { OctagonAlert } from 'lucide-react';
import type { AttentionReason, AttentionRow } from '../../lib/metrics.ts';
import { STALE_DAYS } from '../../lib/metrics.ts';
import { STATUS_LABEL } from '../../lib/issueLogic.ts';
import { useLookups } from '../../store/WorkspaceContext.tsx';
import { EmptyState, Panel } from '../Panel.tsx';
import { Avatar, PriorityIcon, TypeIcon } from '../ui.tsx';

const REASON: Record<AttentionReason, { label: string; cls: string }> = {
  blocked: { label: 'Blocked', cls: 'bg-rose-600 text-white' },
  flagged: { label: 'Flagged', cls: 'bg-amber-100 text-amber-900' },
  aging: { label: 'Aging', cls: 'bg-slate-200 text-slate-700' },
};
const PAGE = 10;

export function BlockerTable({ rows, onOpen }: { rows: AttentionRow[]; onOpen: (key: string) => void }) {
  const look = useLookups();
  const [all, setAll] = useState(false);
  const visible = all ? rows : rows.slice(0, PAGE);
  const blocked = rows.filter((r) => r.reasons.includes('blocked') || r.reasons.includes('flagged')).length;
  return (
    <Panel
      title="Critical blockers & aging issues"
      subtitle={`${blocked} blocked/flagged · ${rows.length - blocked} in progress or review with no status change for more than ${STALE_DAYS} days`}
      icon={<OctagonAlert className="size-4" aria-hidden />}
      bodyClassName="p-0"
    >
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="py-2.5 pr-3 pl-5 font-semibold">Ticket</th>
                <th className="px-3 py-2.5 font-semibold">Summary</th>
                <th className="px-3 py-2.5 font-semibold">Assignee</th>
                <th className="px-3 py-2.5 font-semibold">Team</th>
                <th className="px-3 py-2.5 font-semibold">Priority</th>
                <th className="py-2.5 pr-5 pl-3 text-right font-semibold">Days stagnant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map(({ issue, daysStagnant, reasons }) => (
                <tr key={issue.id} className="cursor-pointer align-top hover:bg-slate-50" onClick={() => onOpen(issue.key)}>
                  <td className="py-3 pr-3 pl-5 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[13px] font-semibold text-brand-700">
                      <TypeIcon type={issue.type} /> {issue.key}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <p className="line-clamp-2 text-slate-900">{issue.summary}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      {reasons.map((r) => (
                        <span key={r} className={`rounded px-1.5 py-px text-[10px] font-semibold tracking-wide uppercase ${REASON[r].cls}`}>
                          {REASON[r].label}
                        </span>
                      ))}
                      {STATUS_LABEL[issue.status]}
                    </p>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap text-slate-700">
                    <span className="inline-flex items-center gap-1.5">
                      <Avatar member={look.member(issue.assigneeId)} size="xs" />
                      {look.member(issue.assigneeId)?.name ?? <em className="text-slate-400">Unassigned</em>}
                    </span>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap text-slate-700">{look.teamName(issue.teamId)}</td>
                  <td className="px-3 py-3">
                    <PriorityIcon priority={issue.priority} withLabel />
                  </td>
                  <td className={`py-3 pr-5 pl-3 text-right font-semibold tabular-nums ${daysStagnant > 10 ? 'text-red-700' : daysStagnant > STALE_DAYS ? 'text-amber-700' : 'text-slate-700'}`}>{daysStagnant}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > PAGE && (
            <div className="border-t border-slate-100 px-5 py-2.5 text-center">
              <button type="button" className="text-xs font-semibold text-brand-700 hover:text-brand-900" onClick={() => setAll((v) => !v)}>
                {all ? 'Show fewer' : `Show all ${rows.length}`}
              </button>
            </div>
          )}
        </div>
      ) : (
        <EmptyState>Nothing blocked or stuck.</EmptyState>
      )}
    </Panel>
  );
}
