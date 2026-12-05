import { useMemo, useState, type DragEvent, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Pencil, Play, Plus, Search, Trash2 } from 'lucide-react';
import type { Issue, Sprint } from '../types.ts';
import { formatDate } from '../lib/format.ts';
import { useLookups, useWorkspace } from '../store/WorkspaceContext.tsx';
import { useCurrentProject } from '../hooks.ts';
import { startIssueDrag, DRAG_MIME } from '../components/IssueCard.tsx';
import { Avatar, Button, ConfirmButton, EmptyHint, PriorityIcon, StatusPill, TypeIcon } from '../components/ui.tsx';
import { ProjectHeader } from '../components/ProjectHeader.tsx';
import { CompleteSprintDialog, SprintDialog } from '../components/SprintDialogs.tsx';
import type { CreateDefaults } from '../components/CreateIssueDialog.tsx';

type Target = string | null; // sprint id, or null for backlog

export function BacklogPage({ onOpen, onCreate }: { onOpen: (key: string) => void; onCreate: (d: CreateDefaults) => void }) {
  const { ws, updateIssue, deleteSprint } = useWorkspace();
  const look = useLookups();
  const { project } = useCurrentProject();
  const [query, setQuery] = useState('');
  const [epicFilter, setEpicFilter] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [dialog, setDialog] = useState<{ kind: 'edit' | 'start' | 'create'; sprint: Sprint | null } | null>(null);
  const [completing, setCompleting] = useState<Sprint | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const sprints = useMemo(
    () =>
      ws.sprints
        .filter((s) => s.projectId === project?.id && s.state !== 'closed')
        .sort((a, b) => (a.state === 'active' ? -1 : b.state === 'active' ? 1 : (a.startDate ?? a.name).localeCompare(b.startDate ?? b.name))),
    [ws.sprints, project],
  );
  const epics = ws.issues.filter((i) => i.projectId === project?.id && i.type === 'Epic');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ws.issues
      .filter((i) => i.projectId === project?.id && i.type !== 'Epic')
      .filter((i) => !q || i.summary.toLowerCase().includes(q) || i.key.toLowerCase().includes(q))
      .filter((i) => !epicFilter || i.parentId === epicFilter)
      .sort((a, b) => a.rank - b.rank);
  }, [ws.issues, project, query, epicFilter]);

  if (!project) return <EmptyHint>No projects yet. Create one in Settings.</EmptyHint>;

  const hasActive = sprints.some((s) => s.state === 'active');

  const moveTo = (issue: Issue, target: Target) => {
    if (issue.sprintId === target) return;
    void updateIssue(issue.id, { sprintId: target }).catch(() => {});
  };

  const drop = (e: DragEvent, target: Target) => {
    e.preventDefault();
    setOver(null);
    const issue = ws.issues.find((i) => i.id === e.dataTransfer.getData(DRAG_MIME));
    if (issue) moveTo(issue, target);
  };

  const section = (key: string, target: Target, header: ReactNode, items: Issue[], actions?: ReactNode) => {
    const isCollapsed = collapsed[key];
    const pts = items.reduce((s, i) => s + (i.storyPoints ?? 0), 0);
    return (
      <section
        key={key}
        aria-label={typeof header === 'string' ? header : key}
        data-section={key}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(key);
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
        onDrop={(e) => drop(e, target)}
        className={`rounded-lg bg-slate-100 p-2 ${over === key ? 'ring-2 ring-brand-500' : ''}`}
      >
        <header className="flex flex-wrap items-center gap-2 px-1 py-1">
          <button type="button" onClick={() => setCollapsed((c) => ({ ...c, [key]: !c[key] }))} className="rounded p-0.5 text-slate-500 hover:bg-slate-200" aria-label={isCollapsed ? 'Expand' : 'Collapse'}>
            {isCollapsed ? <ChevronRight className="size-4" /> : <ChevronDown className="size-4" />}
          </button>
          <div className="min-w-0 flex-1 text-sm">{header}</div>
          <span className="text-xs text-slate-500">{items.length} issues</span>
          <span className="flex gap-1 text-[11px] font-semibold" title="Story points: to do / in progress / done">
            <span className="rounded-full bg-slate-300 px-1.5 text-slate-700">{items.filter((i) => i.status === 'todo').reduce((s, i) => s + (i.storyPoints ?? 0), 0)}</span>
            <span className="rounded-full bg-sky-200 px-1.5 text-sky-900">{items.filter((i) => i.status !== 'todo' && i.status !== 'done').reduce((s, i) => s + (i.storyPoints ?? 0), 0)}</span>
            <span className="rounded-full bg-emerald-200 px-1.5 text-emerald-900">{items.filter((i) => i.status === 'done').reduce((s, i) => s + (i.storyPoints ?? 0), 0)}</span>
          </span>
          <span className="sr-only">{pts} points</span>
          {actions}
        </header>
        {!isCollapsed && (
          <div className="mt-1">
            {items.length ? (
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-md border border-slate-200 bg-white">
                {items.map((issue) => (
                  <li
                    key={issue.id}
                    draggable
                    onDragStart={(e) => startIssueDrag(e, issue)}
                    data-issue={issue.key}
                    className="flex cursor-grab items-center gap-2 px-3 py-1.5 text-sm hover:bg-slate-50 active:cursor-grabbing"
                  >
                    <TypeIcon type={issue.type} />
                    <button type="button" onClick={() => onOpen(issue.key)} className={`shrink-0 font-mono text-xs font-semibold hover:underline ${issue.status === 'done' ? 'text-slate-400 line-through' : 'text-slate-600'}`}>
                      {issue.key}
                    </button>
                    <button type="button" onClick={() => onOpen(issue.key)} className="min-w-0 flex-1 truncate text-left text-slate-800 hover:text-brand-800">
                      {issue.summary}
                    </button>
                    {issue.parentId && look.issue(issue.parentId)?.type === 'Epic' && (
                      <span className="hidden max-w-40 truncate rounded bg-violet-100 px-1.5 py-0.5 text-[11px] font-semibold text-violet-800 md:inline">{look.issue(issue.parentId)?.summary}</span>
                    )}
                    <StatusPill status={issue.status} />
                    <PriorityIcon priority={issue.priority} />
                    <span className="w-6 text-center text-xs font-semibold text-slate-600">{issue.storyPoints ?? '–'}</span>
                    <Avatar member={look.member(issue.assigneeId)} size="xs" />
                    <label className="sr-only" htmlFor={`mv-${issue.id}`}>
                      Move {issue.key} to
                    </label>
                    <select
                      id={`mv-${issue.id}`}
                      value={issue.sprintId ?? ''}
                      onChange={(e) => moveTo(issue, e.target.value || null)}
                      className="w-28 rounded border-slate-200 py-0.5 pr-6 pl-1.5 text-xs text-slate-600"
                      title="Move to sprint"
                    >
                      {sprints.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                      <option value="">Backlog</option>
                    </select>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-md border-2 border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-500">Drag issues here, or use the “Move to” menu on a row.</p>
            )}
            <button type="button" onClick={() => onCreate({ projectId: project.id, sprintId: target })} className="mt-1 flex items-center gap-1.5 rounded px-2 py-1 text-sm text-slate-600 hover:bg-slate-200">
              <Plus className="size-4" /> Create issue
            </button>
          </div>
        )}
      </section>
    );
  };

  return (
    <div>
      <ProjectHeader
        title="Backlog"
        actions={
          <Button size="sm" onClick={() => setDialog({ kind: 'create', sprint: null })}>
            <Plus className="size-4" /> Create sprint
          </Button>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <label className="relative">
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search backlog" className="h-8 w-56 rounded-md border border-slate-300 bg-white pr-2 pl-8 text-sm focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none" />
        </label>
        <select value={epicFilter} onChange={(e) => setEpicFilter(e.target.value)} className="h-8 rounded-md border border-slate-300 bg-white py-0 text-sm" aria-label="Filter by epic">
          <option value="">All epics</option>
          {epics.map((e) => (
            <option key={e.id} value={e.id}>
              {e.key} — {e.summary}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-3">
        {sprints.map((s) =>
          section(
            s.id,
            s.id,
            <span className="flex flex-wrap items-center gap-x-2">
              <strong className="text-slate-900">{s.name}</strong>
              {s.state === 'active' && <span className="rounded bg-emerald-100 px-1.5 text-[11px] font-bold text-emerald-800 uppercase">Active</span>}
              <span className="text-xs text-slate-500">{s.startDate ? `${formatDate(s.startDate)} – ${formatDate(s.endDate)}` : 'Not started'}</span>
              {s.goal && <span className="truncate text-xs text-slate-500">· {s.goal}</span>}
            </span>,
            visible.filter((i) => i.sprintId === s.id),
            <span className="flex items-center gap-1">
              {s.state === 'active' ? (
                <Button size="sm" onClick={() => setCompleting(s)}>
                  Complete sprint
                </Button>
              ) : (
                <Button size="sm" variant="primary" disabled={hasActive} title={hasActive ? 'Complete the active sprint first' : undefined} onClick={() => setDialog({ kind: 'start', sprint: s })}>
                  <Play className="size-3.5" /> Start sprint
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: 'edit', sprint: s })} aria-label={`Edit ${s.name}`}>
                <Pencil className="size-3.5" />
              </Button>
              {s.state === 'future' && (
                <ConfirmButton onConfirm={() => void deleteSprint(s.id).catch(() => {})} confirmText="Delete sprint?">
                  <Trash2 className="size-3.5" />
                </ConfirmButton>
              )}
            </span>,
          ),
        )}
        {section('backlog', null, <strong className="text-slate-900">Backlog</strong>, visible.filter((i) => i.sprintId === null && i.status !== 'done'))}
      </div>

      {dialog && <SprintDialog open onClose={() => setDialog(null)} sprint={dialog.sprint} projectId={project.id} start={dialog.kind === 'start'} />}
      {completing && <CompleteSprintDialog open sprint={completing} onClose={() => setCompleting(null)} />}
    </div>
  );
}
