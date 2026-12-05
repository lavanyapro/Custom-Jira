import { CircleCheck } from 'lucide-react';
import type { Issue } from '../../types.ts';
import { relativeTime } from '../../lib/format.ts';
import { useLookups } from '../../store/WorkspaceContext.tsx';
import { EmptyState, Panel } from '../Panel.tsx';

export function RecentCompletions({ issues, onOpen, now }: { issues: Issue[]; onOpen: (key: string) => void; now: number }) {
  const look = useLookups();
  return (
    <Panel title="Recent completions" subtitle="Latest resolved high-impact work (High/Highest or ≥ 5 points)" icon={<CircleCheck className="size-4" aria-hidden />} bodyClassName="p-0">
      {issues.length ? (
        <ul className="divide-y divide-slate-100">
          {issues.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => onOpen(i.key)} className="flex w-full gap-3 px-5 py-3 text-left hover:bg-slate-50">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-teal-600" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-slate-900">
                    <span className="mr-1.5 font-mono text-[13px] font-semibold text-brand-700">{i.key}</span>
                    {i.summary}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    {look.teamName(i.teamId)} · {i.type}
                    {i.storyPoints !== null && ` · ${i.storyPoints} pts`}
                    {(i.priority === 'Highest' || i.priority === 'High') && <span className="font-medium text-amber-700"> · {i.priority}</span>}
                    {i.assigneeId && ` · ${look.member(i.assigneeId)?.name ?? ''}`}
                  </span>
                </span>
                <span className="shrink-0 pt-0.5 text-xs whitespace-nowrap text-slate-500">{i.resolvedAt ? relativeTime(i.resolvedAt, now) : ''}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState>No completions in this range.</EmptyState>
      )}
    </Panel>
  );
}
