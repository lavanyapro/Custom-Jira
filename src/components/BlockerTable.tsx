import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, OctagonAlert } from 'lucide-react';
import type { DashboardSnapshot, Priority } from '../types.ts';
import { PRIORITY_RANK, STATUS_LABEL, type AttentionReason, type AttentionRow } from '../lib/metrics.ts';
import { issueUrl } from '../services/jiraService.ts';
import { EmptyState, Panel } from './Panel.tsx';

type SortKey = 'key' | 'assignee' | 'team' | 'priority' | 'days';

const PRIORITY_STYLE: Record<Priority, string> = {
  Highest: 'bg-red-50 text-red-700 ring-red-200',
  High: 'bg-amber-50 text-amber-800 ring-amber-200',
  Medium: 'bg-slate-50 text-slate-700 ring-slate-200',
  Low: 'bg-slate-50 text-slate-500 ring-slate-200',
  Lowest: 'bg-slate-50 text-slate-400 ring-slate-200',
};

const REASON_STYLE: Record<AttentionReason, { label: string; cls: string }> = {
  blocked: { label: 'Blocked', cls: 'bg-rose-600 text-white' },
  flagged: { label: 'Flagged', cls: 'bg-amber-100 text-amber-900' },
  aging: { label: 'Aging', cls: 'bg-slate-200 text-slate-700' },
};

const PAGE = 12;

export function BlockerTable({ rows, snapshot, teamName }: { rows: AttentionRow[]; snapshot: DashboardSnapshot; teamName: (id: string) => string }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'priority', dir: 1 });
  const [expanded, setExpanded] = useState(false);

  const sorted = useMemo(() => {
    const val = (r: AttentionRow): string | number => {
      switch (sort.key) {
        case 'key':
          return r.issue.key;
        case 'assignee':
          return r.issue.assignee ?? '~';
        case 'team':
          return teamName(r.issue.teamId);
        case 'days':
          return -r.daysStagnant;
        default:
          return PRIORITY_RANK[r.issue.priority] * 1000 - r.daysStagnant;
      }
    };
    return [...rows].sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), undefined, { numeric: true });
      return cmp * sort.dir;
    });
  }, [rows, sort, teamName]);

  const visible = expanded ? sorted : sorted.slice(0, PAGE);
  const blockedCount = rows.filter((r) => r.reasons.includes('blocked') || r.reasons.includes('flagged')).length;

  const header = (key: SortKey, label: string, className = '') => {
    const active = sort.key === key;
    return (
      <th scope="col" className={`px-3 py-2.5 font-semibold ${className}`} aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
        <button
          type="button"
          className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
          onClick={() => setSort((s) => ({ key, dir: s.key === key ? ((-s.dir) as 1 | -1) : 1 }))}
        >
          {label}
          {active && (sort.dir === 1 ? <ArrowDown className="size-3" aria-hidden /> : <ArrowUp className="size-3" aria-hidden />)}
        </button>
      </th>
    );
  };

  return (
    <Panel
      title="Critical blockers & aging issues"
      subtitle={`${blockedCount} blocked/flagged · ${rows.length - blockedCount} in progress or review with no status change for more than ${snapshot.staleDays} days`}
      icon={<OctagonAlert className="size-4" aria-hidden />}
      bodyClassName="p-0"
    >
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] text-slate-500">
              <tr>
                {header('key', 'Ticket', 'pl-5')}
                <th scope="col" className="px-3 py-2.5 font-semibold uppercase tracking-wider">
                  Summary
                </th>
                {header('assignee', 'Assignee')}
                {header('team', 'Team')}
                {header('priority', 'Priority')}
                {header('days', 'Days stagnant', 'pr-5 text-right')}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map(({ issue, daysStagnant, reasons }) => {
                const url = issueUrl(snapshot, issue.key);
                const daysCls = daysStagnant > 10 ? 'text-red-700' : daysStagnant > snapshot.staleDays ? 'text-amber-700' : 'text-slate-700';
                return (
                  <tr key={issue.key} className="align-top hover:bg-slate-50/70">
                    <td className="whitespace-nowrap py-3 pl-5 pr-3 font-mono text-[13px]">
                      {url ? (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:text-brand-900 hover:underline"
                        >
                          {issue.key}
                          <ExternalLink className="size-3" aria-label="(opens Jira)" />
                        </a>
                      ) : (
                        <span className="font-semibold">{issue.key}</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <p className="line-clamp-2 text-slate-900">{issue.summary}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        {reasons.map((r) => (
                          <span key={r} className={`rounded px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide ${REASON_STYLE[r].cls}`}>
                            {REASON_STYLE[r].label}
                          </span>
                        ))}
                        <span>
                          {issue.type} · {issue.status || STATUS_LABEL[issue.statusCategory]}
                        </span>
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-700">{issue.assignee ?? <span className="italic text-slate-400">Unassigned</span>}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-700">{teamName(issue.teamId)}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${PRIORITY_STYLE[issue.priority]}`}>
                        {issue.priority}
                      </span>
                    </td>
                    <td className={`py-3 pl-3 pr-5 text-right font-semibold tabular-nums ${daysCls}`}>{daysStagnant}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {sorted.length > PAGE && (
            <div className="border-t border-slate-100 px-5 py-2.5 text-center">
              <button type="button" className="text-xs font-semibold text-brand-700 hover:text-brand-900" onClick={() => setExpanded((e) => !e)}>
                {expanded ? 'Show fewer' : `Show all ${sorted.length}`}
              </button>
            </div>
          )}
        </div>
      ) : (
        <EmptyState>Nothing blocked or stuck. 🎉</EmptyState>
      )}
    </Panel>
  );
}
