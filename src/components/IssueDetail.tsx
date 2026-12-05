import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronRight, Flag, History, Link2, MessageSquare, Plus, Trash2, X } from 'lucide-react';
import type { Issue, IssueInput, Resolution, Status } from '../types.ts';
import { FIELD_LABEL, RESOLUTIONS, STATUS_LABEL, STATUSES, validateInput } from '../lib/issueLogic.ts';
import { formatDateTime, relativeTime } from '../lib/format.ts';
import { useLookups, useWorkspace } from '../store/WorkspaceContext.tsx';
import { IssueForm } from './IssueForm.tsx';
import { Avatar, Button, ConfirmButton, PriorityIcon, STATUS_PILL, StatusPill, TypeIcon } from './ui.tsx';
import type { CreateDefaults } from './CreateIssueDialog.tsx';

function toInput(i: Issue): IssueInput {
  const { projectId, type, summary, description, status, priority, assigneeId, reporterId, teamId, labels, components, storyPoints, sprintId, fixVersionId, parentId, dueDate, startDate, originalEstimateHours, environment, flagged } = i;
  return { projectId, type, summary, description, status, priority, assigneeId, reporterId, teamId, labels, components, storyPoints, sprintId, fixVersionId, parentId, dueDate, startDate, originalEstimateHours, environment, flagged };
}

export function IssueDetail({ issueKey, onClose, onOpen, onCreateChild }: { issueKey: string; onClose: () => void; onOpen: (key: string) => void; onCreateChild: (d: CreateDefaults) => void }) {
  const { ws, updateIssue, deleteIssue, addComment, deleteComment, me, notify } = useWorkspace();
  const look = useLookups();
  const issue = ws.issues.find((i) => i.key === issueKey) ?? null;
  const [draft, setDraft] = useState<IssueInput | null>(issue ? toInput(issue) : null);
  const [showErrors, setShowErrors] = useState(false);
  const [tab, setTab] = useState<'comments' | 'history'>('comments');
  const [comment, setComment] = useState('');

  // Reset the draft when switching issues or when someone else saved a change.
  const baseline = issue ? JSON.stringify(toInput(issue)) : '';
  const [loadedBaseline, setLoadedBaseline] = useState(baseline);
  useEffect(() => {
    if (!issue) return;
    if (!draft || JSON.stringify(draft) === loadedBaseline) setDraft(toInput(issue));
    setLoadedBaseline(baseline);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issueKey, baseline]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const children = useMemo(() => (issue ? ws.issues.filter((i) => i.parentId === issue.id).sort((a, b) => a.rank - b.rank) : []), [ws.issues, issue]);
  const comments = useMemo(() => (issue ? ws.comments.filter((c) => c.issueId === issue.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : []), [ws.comments, issue]);
  const history = useMemo(() => (issue ? ws.history.filter((h) => h.issueId === issue.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : []), [ws.history, issue]);

  if (!issue || !draft) {
    return (
      <Drawer onClose={onClose}>
        <div className="p-8 text-sm text-slate-600">Issue {issueKey} was not found. It may have been deleted.</div>
      </Drawer>
    );
  }

  const project = look.project(issue.projectId);
  const parent = look.issue(issue.parentId);
  const dirty = JSON.stringify(draft) !== JSON.stringify(toInput(issue));
  const errors = validateInput(draft);

  const save = async () => {
    if (Object.keys(errors).length) {
      setShowErrors(true);
      return;
    }
    const patch: Partial<IssueInput> = {};
    const before = toInput(issue);
    for (const k of Object.keys(draft) as (keyof IssueInput)[]) {
      if (JSON.stringify(draft[k]) !== JSON.stringify(before[k])) (patch as Record<string, unknown>)[k] = draft[k];
    }
    // A project move needs a new key; keep it simple and disallow it here.
    if (patch.projectId) {
      notify('Moving an issue to another project is not supported. Create it in the other project instead.', 'error');
      return;
    }
    await updateIssue(issue.id, patch).catch(() => {});
    setShowErrors(false);
  };

  const quickStatus = (status: Status) => {
    setDraft((d) => (d ? { ...d, status } : d));
    void updateIssue(issue.id, { status }).catch(() => {});
  };

  const issueLink = `${window.location.href.split('#')[0]}#/issues?issue=${issue.key}`;

  const describe = (field: string, v: string | null) => {
    if (v === null) return <em className="text-slate-400">None</em>;
    if (field === 'assigneeId' || field === 'reporterId') return look.member(v)?.name ?? v;
    if (field === 'teamId') return look.teamName(v);
    if (field === 'sprintId') return look.sprint(v)?.name ?? v;
    if (field === 'fixVersionId') return look.release(v)?.name ?? v;
    if (field === 'parentId') return look.issue(v)?.key ?? v;
    if (field === 'status') return STATUS_LABEL[v as Status] ?? v;
    if (field === 'description') return v.length > 80 ? v.slice(0, 80) + '…' : v;
    return v;
  };

  return (
    <Drawer onClose={onClose}>
      {/* header */}
      <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3 text-sm">
        <nav className="flex min-w-0 flex-1 items-center gap-1 text-slate-500" aria-label="Breadcrumb">
          <span className="truncate">{project?.name}</span>
          {parent && (
            <>
              <ChevronRight className="size-3.5 shrink-0" />
              <button type="button" className="inline-flex items-center gap-1 hover:text-brand-700 hover:underline" onClick={() => onOpen(parent.key)}>
                <TypeIcon type={parent.type} /> {parent.key}
              </button>
            </>
          )}
          <ChevronRight className="size-3.5 shrink-0" />
          <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
            <TypeIcon type={issue.type} /> {issue.key}
          </span>
        </nav>
        <Button
          size="sm"
          variant="ghost"
          title="Copy link"
          onClick={() => {
            void navigator.clipboard?.writeText(issueLink).then(() => notify('Link copied.', 'success'), () => notify(issueLink));
          }}
        >
          <Link2 className="size-4" />
        </Button>
        <Button size="sm" variant="ghost" onClick={() => quickFlag()} title={issue.flagged ? 'Remove flag' : 'Add flag'} className={issue.flagged ? 'text-amber-600' : ''}>
          <Flag className="size-4" fill={issue.flagged ? 'currentColor' : 'none'} />
        </Button>
        <ConfirmButton onConfirm={() => void deleteIssue(issue.id).then(() => { notify(`${issue.key} deleted.`); onClose(); }).catch(() => {})} confirmText="Delete issue?">
          <Trash2 className="size-4" />
        </ConfirmButton>
        <button type="button" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Close issue">
          <X className="size-5" />
        </button>
      </div>

      <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[1fr_260px]">
        <div className="min-w-0 space-y-6 p-5">
          <div>
            <h2 className="text-xl font-semibold leading-snug text-slate-900">{issue.summary}</h2>
            {issue.flagged && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
                <Flag className="size-3.5" fill="currentColor" /> Flagged as impediment
              </p>
            )}
          </div>

          <section aria-label="Edit fields" className="rounded-lg border border-slate-200 p-4">
            <IssueForm value={draft} onChange={setDraft} errors={showErrors ? errors : {}} issueId={issue.id} />
            <div className={`mt-4 flex items-center justify-end gap-2 ${dirty ? '' : 'invisible'}`}>
              <span className="mr-auto text-xs text-amber-700">Unsaved changes</span>
              <Button variant="ghost" onClick={() => setDraft(toInput(issue))}>
                Discard
              </Button>
              <Button variant="primary" onClick={() => void save()}>
                Save changes
              </Button>
            </div>
          </section>

          {issue.type !== 'Sub-task' && (
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">{issue.type === 'Epic' ? 'Issues in this epic' : 'Sub-tasks'}</h3>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onCreateChild({ projectId: issue.projectId, parentId: issue.id, type: issue.type === 'Epic' ? 'Story' : 'Sub-task', sprintId: issue.type === 'Epic' ? null : issue.sprintId })}
                >
                  <Plus className="size-4" /> Add {issue.type === 'Epic' ? 'issue' : 'sub-task'}
                </Button>
              </div>
              {children.length ? (
                <>
                  <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full bg-emerald-500" style={{ width: `${(children.filter((c) => c.status === 'done').length / children.length) * 100}%` }} />
                  </div>
                  <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {children.map((c) => (
                      <li key={c.id}>
                        <button type="button" onClick={() => onOpen(c.key)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50">
                          <TypeIcon type={c.type} />
                          <span className="font-mono text-xs text-slate-500">{c.key}</span>
                          <span className={`min-w-0 flex-1 truncate ${c.status === 'done' ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{c.summary}</span>
                          <PriorityIcon priority={c.priority} />
                          <Avatar member={look.member(c.assigneeId)} size="xs" />
                          <StatusPill status={c.status} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-sm text-slate-500">None yet.</p>
              )}
            </section>
          )}

          <section>
            <div className="mb-3 flex gap-1 border-b border-slate-200" role="tablist">
              {(
                [
                  ['comments', `Comments (${comments.length})`, MessageSquare],
                  ['history', `History (${history.length})`, History],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium ${tab === id ? 'border-brand-700 text-brand-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                >
                  <Icon className="size-4" /> {label}
                </button>
              ))}
            </div>

            {tab === 'comments' ? (
              <div className="space-y-4">
                <div className="flex gap-3">
                  <Avatar member={me} size="md" />
                  <div className="flex-1">
                    <textarea
                      rows={2}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Add a comment…"
                      aria-label="Add a comment"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && comment.trim()) {
                          void addComment(issue.id, comment).then(() => setComment('')).catch(() => {});
                        }
                      }}
                    />
                    {comment.trim() && (
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" variant="primary" onClick={() => void addComment(issue.id, comment).then(() => setComment('')).catch(() => {})}>
                          Save
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setComment('')}>
                          Cancel
                        </Button>
                        <span className="self-center text-xs text-slate-400">Ctrl/⌘ + Enter</span>
                      </div>
                    )}
                  </div>
                </div>
                {[...comments].reverse().map((c) => {
                  const author = look.member(c.authorId);
                  return (
                    <div key={c.id} className="group flex gap-3">
                      <Avatar member={author} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm">
                          <span className="font-semibold text-slate-900">{author?.name ?? 'Former member'}</span>{' '}
                          <span className="text-xs text-slate-500" title={formatDateTime(c.createdAt)}>
                            {relativeTime(c.createdAt)}
                          </span>
                        </p>
                        <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-800">{c.body}</p>
                        {c.authorId === me?.id && (
                          <button type="button" className="mt-1 text-xs text-slate-400 opacity-0 hover:text-red-600 group-hover:opacity-100 focus:opacity-100" onClick={() => void deleteComment(c.id).catch(() => {})}>
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <ul className="space-y-3">
                {history.map((h) => (
                  <li key={h.id} className="flex gap-3 text-sm">
                    <Avatar member={look.member(h.actorId)} size="sm" />
                    <div className="min-w-0">
                      <p className="text-slate-700">
                        <span className="font-semibold text-slate-900">{look.member(h.actorId)?.name ?? 'Someone'}</span>{' '}
                        {h.field === 'created' ? (
                          'created the issue'
                        ) : (
                          <>
                            changed <strong>{FIELD_LABEL[h.field] ?? h.field}</strong>
                          </>
                        )}{' '}
                        <span className="text-xs text-slate-500" title={formatDateTime(h.createdAt)}>
                          {relativeTime(h.createdAt)}
                        </span>
                      </p>
                      {h.field !== 'created' && (
                        <p className="mt-0.5 text-xs text-slate-600">
                          <span className="line-through decoration-slate-400">{describe(h.field, h.fromValue)}</span> → <span>{describe(h.field, h.toValue)}</span>
                        </p>
                      )}
                    </div>
                  </li>
                ))}
                {!history.length && <li className="text-sm text-slate-500">No changes recorded yet.</li>}
              </ul>
            )}
          </section>
        </div>

        {/* side panel */}
        <aside className="space-y-4 border-t border-slate-200 bg-slate-50/60 p-5 text-sm lg:border-t-0 lg:border-l">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500" htmlFor="quick-status">
              Status
            </label>
            <select
              id="quick-status"
              value={issue.status}
              onChange={(e) => quickStatus(e.target.value as Status)}
              className={`w-full rounded-md border-0 px-2.5 py-1.5 text-sm font-semibold ring-1 ring-slate-300 ${STATUS_PILL[issue.status]}`}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          {issue.status === 'done' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500" htmlFor="resolution">
                Resolution
              </label>
              <select id="resolution" value={issue.resolution ?? 'Done'} onChange={(e) => void updateIssue(issue.id, { resolution: e.target.value as Resolution }).catch(() => {})} className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm">
                {RESOLUTIONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </div>
          )}
          <dl className="space-y-2.5">
            <Meta label="Assignee">
              <span className="inline-flex items-center gap-1.5">
                <Avatar member={look.member(issue.assigneeId)} size="xs" /> {look.member(issue.assigneeId)?.name ?? 'Unassigned'}
              </span>
            </Meta>
            <Meta label="Reporter">{look.member(issue.reporterId)?.name ?? '—'}</Meta>
            <Meta label="Priority">
              <PriorityIcon priority={issue.priority} withLabel />
            </Meta>
            <Meta label="Team">{look.teamName(issue.teamId)}</Meta>
            <Meta label="Sprint">{look.sprint(issue.sprintId)?.name ?? 'Backlog'}</Meta>
            <Meta label="Story points">{issue.storyPoints ?? '—'}</Meta>
            <Meta label="Created">{formatDateTime(issue.createdAt)}</Meta>
            <Meta label="Updated">{relativeTime(issue.updatedAt)}</Meta>
            {issue.resolvedAt && <Meta label="Resolved">{formatDateTime(issue.resolvedAt)}</Meta>}
            {issue.pastSprintIds.length > 0 && <Meta label="Carried over from">{issue.pastSprintIds.map((id) => look.sprint(id)?.name ?? id).join(', ')}</Meta>}
          </dl>
        </aside>
      </div>
    </Drawer>
  );

  function quickFlag() {
    if (!issue) return;
    setDraft((d) => (d ? { ...d, flagged: !issue.flagged } : d));
    void updateIssue(issue.id, { flagged: !issue.flagged }).catch(() => {});
  }
}

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-2">
      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
      <dd className="min-w-0 text-slate-800">{children}</dd>
    </div>
  );
}

function Drawer({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Issue details" className="flex h-full w-full max-w-5xl flex-col bg-white shadow-2xl">
        {children}
      </div>
    </div>
  );
}
