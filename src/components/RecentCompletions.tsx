import { CircleCheck } from 'lucide-react';
import type { DashboardSnapshot, Issue } from '../types.ts';
import { issueUrl } from '../services/jiraService.ts';
import { relativeTime } from '../lib/format.ts';
import { EmptyState, Panel } from './Panel.tsx';

export function RecentCompletions({ issues, snapshot, teamName, now }: { issues: Issue[]; snapshot: DashboardSnapshot; teamName: (id: string) => string; now: number }) {
  return (
    <Panel
      title="Recent completions"
      subtitle="Latest resolved high-impact work (High/Highest priority or ≥ 5 points)"
      icon={<CircleCheck className="size-4" aria-hidden />}
      bodyClassName="p-0"
    >
      {issues.length ? (
        <ul className="divide-y divide-slate-100">
          {issues.map((i) => {
            const url = issueUrl(snapshot, i.key);
            return (
              <li key={i.key} className="flex gap-3 px-5 py-3">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-teal-600" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-slate-900" title={i.summary}>
                    {url ? (
                      <a href={url} target="_blank" rel="noopener noreferrer" className="mr-1.5 font-mono text-[13px] font-semibold text-brand-700 hover:underline">
                        {i.key}
                      </a>
                    ) : (
                      <span className="mr-1.5 font-mono text-[13px] font-semibold">{i.key}</span>
                    )}
                    {i.summary}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {teamName(i.teamId)} · {i.type}
                    {i.storyPoints !== null && ` · ${i.storyPoints} pts`}
                    {(i.priority === 'Highest' || i.priority === 'High') && <span className="font-medium text-amber-700"> · {i.priority}</span>}
                    {i.assignee && ` · ${i.assignee}`}
                  </p>
                </div>
                <time className="shrink-0 whitespace-nowrap pt-0.5 text-xs text-slate-500" dateTime={i.resolvedAt ?? undefined}>
                  {i.resolvedAt ? relativeTime(i.resolvedAt, now) : ''}
                </time>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState>No completions in this range.</EmptyState>
      )}
    </Panel>
  );
}
