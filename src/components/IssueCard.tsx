import type { DragEvent } from 'react';
import { Flag } from 'lucide-react';
import type { Issue } from '../types.ts';
import { useLookups } from '../store/WorkspaceContext.tsx';
import { Avatar, PriorityIcon, TypeIcon } from './ui.tsx';

export const DRAG_MIME = 'application/x-custom-jira-issue';

export function startIssueDrag(e: DragEvent, issue: Issue) {
  e.dataTransfer.setData(DRAG_MIME, issue.id);
  e.dataTransfer.setData('text/plain', issue.key);
  e.dataTransfer.effectAllowed = 'move';
}

export function IssueCard({ issue, onOpen, daysInStatus }: { issue: Issue; onOpen: () => void; daysInStatus: number }) {
  const look = useLookups();
  const epic = issue.parentId ? look.issue(issue.parentId) : null;
  return (
    <div
      draggable
      onDragStart={(e) => startIssueDrag(e, issue)}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen())}
      role="button"
      tabIndex={0}
      aria-label={`${issue.key} ${issue.summary}`}
      data-issue={issue.key}
      className={`group cursor-grab rounded-md border bg-white p-2.5 text-sm shadow-[0_1px_1px_rgba(15,23,42,0.08)] transition hover:bg-slate-50 hover:shadow-sm active:cursor-grabbing ${
        issue.flagged ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200'
      }`}
    >
      <p className={`line-clamp-3 text-slate-900 ${issue.status === 'done' ? 'text-slate-500' : ''}`}>{issue.summary}</p>
      {(epic || issue.labels.length > 0) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {epic && epic.type === 'Epic' && <span className="max-w-full truncate rounded bg-violet-100 px-1.5 py-0.5 text-[11px] font-semibold text-violet-800">{epic.summary}</span>}
          {issue.labels.slice(0, 2).map((l) => (
            <span key={l} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
              {l}
            </span>
          ))}
        </div>
      )}
      <div className="mt-2.5 flex items-center gap-1.5">
        <TypeIcon type={issue.type} />
        <span className={`font-mono text-xs font-semibold ${issue.status === 'done' ? 'text-slate-400 line-through' : 'text-slate-500'}`}>{issue.key}</span>
        {issue.flagged && <Flag className="size-3.5 text-amber-600" fill="currentColor" aria-label="Flagged" />}
        <span className="ml-auto flex items-center gap-1.5">
          {daysInStatus > 5 && issue.status !== 'done' && issue.status !== 'todo' && (
            <span className="rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-800" title="Days in this status">
              {daysInStatus}d
            </span>
          )}
          <PriorityIcon priority={issue.priority} />
          {issue.storyPoints !== null && <span className="min-w-5 rounded-full bg-slate-200 px-1.5 text-center text-[11px] font-semibold text-slate-700">{issue.storyPoints}</span>}
          <Avatar member={look.member(issue.assigneeId)} size="xs" />
        </span>
      </div>
    </div>
  );
}
