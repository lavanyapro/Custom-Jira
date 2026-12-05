import { useMemo, useState, type DragEvent } from 'react';
import { CalendarDays, Plus, Search } from 'lucide-react';
import type { Status } from '../types.ts';
import { STATUS_LABEL, STATUSES } from '../lib/issueLogic.ts';
import { daysSince } from '../lib/metrics.ts';
import { formatDate } from '../lib/format.ts';
import { useLookups, useWorkspace } from '../store/WorkspaceContext.tsx';
import { useCurrentProject, useNow } from '../hooks.ts';
import { useRoute } from '../router.ts';
import { DRAG_MIME, IssueCard } from '../components/IssueCard.tsx';
import { Avatar, Button, EmptyHint } from '../components/ui.tsx';
import { ProjectHeader } from '../components/ProjectHeader.tsx';
import { CompleteSprintDialog } from '../components/SprintDialogs.tsx';
import type { CreateDefaults } from '../components/CreateIssueDialog.tsx';

const COLUMN_TINT: Record<Status, string> = {
  todo: 'border-t-slate-300',
  inprogress: 'border-t-sky-500',
  review: 'border-t-indigo-500',
  blocked: 'border-t-rose-500',
  done: 'border-t-emerald-500',
};

export function BoardPage({ onOpen, onCreate }: { onOpen: (key: string) => void; onCreate: (d: CreateDefaults) => void }) {
  const { ws, me, updateIssue } = useWorkspace();
  const look = useLookups();
  const { project } = useCurrentProject();
  const { navigate } = useRoute();
  const now = useNow();
  const [query, setQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [people, setPeople] = useState<string[]>([]);
  const [over, setOver] = useState<Status | null>(null);
  const [completing, setCompleting] = useState(false);

  const sprint = ws.sprints.find((s) => s.projectId === project?.id && s.state === 'active') ?? null;

  const issues = useMemo(() => {
    if (!sprint) return [];
    const q = query.trim().toLowerCase();
    return ws.issues
      .filter((i) => i.sprintId === sprint.id && i.type !== 'Epic')
      .filter((i) => !onlyMine || i.assigneeId === me?.id)
      .filter((i) => !people.length || people.includes(i.assigneeId ?? '__none'))
      .filter((i) => !q || i.summary.toLowerCase().includes(q) || i.key.toLowerCase().includes(q) || i.labels.some((l) => l.includes(q)))
      .sort((a, b) => a.rank - b.rank);
  }, [ws.issues, sprint, query, onlyMine, people, me]);

  const assignees = useMemo(() => {
    if (!sprint) return [];
    const ids = new Set(ws.issues.filter((i) => i.sprintId === sprint.id).map((i) => i.assigneeId ?? '__none'));
    return [...ids];
  }, [ws.issues, sprint]);

  if (!project) return <EmptyHint>No projects yet. Create one in Settings.</EmptyHint>;

  const onDrop = (e: DragEvent, status: Status) => {
    e.preventDefault();
    setOver(null);
    const id = e.dataTransfer.getData(DRAG_MIME);
    const issue = ws.issues.find((i) => i.id === id);
    if (issue && issue.status !== status) void updateIssue(id, { status }).catch(() => {});
  };

  const daysLeft = sprint?.endDate ? Math.ceil((Date.parse(sprint.endDate) - now) / 86_400_000) : null;

  return (
    <div className="flex h-full flex-col">
      <ProjectHeader
        title={sprint ? sprint.name : 'Board'}
        subtitle={
          sprint ? (
            <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
              {sprint.goal && <span>Goal: {sprint.goal}</span>}
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="size-3.5" />
                {formatDate(sprint.startDate)} – {formatDate(sprint.endDate)}
                {daysLeft !== null && <strong className={daysLeft < 0 ? 'text-red-700' : 'text-slate-700'}>{daysLeft < 0 ? ` · ${-daysLeft} days over` : ` · ${daysLeft} days left`}</strong>}
              </span>
            </span>
          ) : null
        }
        actions={
          sprint && (
            <>
              <Button size="sm" onClick={() => onCreate({ projectId: project.id, sprintId: sprint.id })}>
                <Plus className="size-4" /> Issue
              </Button>
              <Button size="sm" variant="primary" onClick={() => setCompleting(true)}>
                Complete sprint
              </Button>
            </>
          )
        }
      />

      {!sprint ? (
        <EmptyHint>
          {project.key} has no active sprint.{' '}
          <button type="button" className="font-semibold text-brand-700 hover:underline" onClick={() => navigate('backlog')}>
            Plan and start one in the backlog →
          </button>
        </EmptyHint>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <label className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search this board" className="h-8 w-56 rounded-md border border-slate-300 bg-white pr-2 pl-8 text-sm focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none" />
            </label>
            <div className="flex -space-x-1" role="group" aria-label="Filter by assignee">
              {assignees.map((id) => {
                const on = people.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPeople((p) => (on ? p.filter((x) => x !== id) : [...p, id]))}
                    className={`rounded-full ring-2 transition ${on ? 'z-10 ring-brand-600' : 'ring-white hover:z-10 hover:-translate-y-0.5'}`}
                  >
                    <Avatar member={id === '__none' ? null : look.member(id)} size="sm" />
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              aria-pressed={onlyMine}
              onClick={() => setOnlyMine((v) => !v)}
              className={`h-8 rounded-md px-3 text-sm font-medium ${onlyMine ? 'bg-brand-700 text-white' : 'text-slate-700 hover:bg-slate-200/70'}`}
            >
              Only my issues
            </button>
            {(query || onlyMine || people.length > 0) && (
              <button type="button" className="text-sm text-slate-500 hover:text-slate-800" onClick={() => (setQuery(''), setOnlyMine(false), setPeople([]))}>
                Clear filters
              </button>
            )}
          </div>

          <div className="grid min-h-0 flex-1 auto-cols-[minmax(220px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-2">
            {STATUSES.map((status) => {
              const col = issues.filter((i) => i.status === status);
              const pts = col.reduce((s, i) => s + (i.storyPoints ?? 0), 0);
              return (
                <section
                  key={status}
                  aria-label={STATUS_LABEL[status]}
                  data-column={status}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    setOver(status);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
                  }}
                  onDrop={(e) => onDrop(e, status)}
                  className={`flex min-h-64 flex-col rounded-lg border-t-4 bg-slate-100 ${COLUMN_TINT[status]} ${over === status ? 'ring-2 ring-brand-500 ring-inset' : ''}`}
                >
                  <header className="flex items-center justify-between px-3 py-2.5">
                    <h3 className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                      {STATUS_LABEL[status]} <span className="ml-1 font-normal text-slate-500">{col.length}</span>
                    </h3>
                    {pts > 0 && <span className="text-[11px] text-slate-500">{pts} pts</span>}
                  </header>
                  <div className="flex-1 space-y-2 overflow-y-auto px-2 pb-2">
                    {col.map((issue) => (
                      <IssueCard key={issue.id} issue={issue} onOpen={() => onOpen(issue.key)} daysInStatus={daysSince(issue.statusChangedAt, now)} />
                    ))}
                    {status === 'todo' && (
                      <button type="button" onClick={() => onCreate({ projectId: project.id, sprintId: sprint.id })} className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-200">
                        <Plus className="size-4" /> Create issue
                      </button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
          <CompleteSprintDialog open={completing} sprint={sprint} onClose={() => setCompleting(false)} />
        </>
      )}
    </div>
  );
}
