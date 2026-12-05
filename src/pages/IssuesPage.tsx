import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Flag, Plus, Search } from 'lucide-react';
import type { Issue, IssueType, Priority, Status } from '../types.ts';
import { ISSUE_TYPES, PRIORITIES, priorityRank, STATUS_LABEL, STATUSES } from '../lib/issueLogic.ts';
import { formatDate, relativeTime } from '../lib/format.ts';
import { useLookups, useWorkspace } from '../store/WorkspaceContext.tsx';
import { useRoute } from '../router.ts';
import { Avatar, Button, PriorityIcon, StatusPill, TypeIcon } from '../components/ui.tsx';
import type { CreateDefaults } from '../components/CreateIssueDialog.tsx';

type SortKey = 'key' | 'summary' | 'status' | 'priority' | 'assignee' | 'updated' | 'created' | 'due';
const PAGE = 50;

const selCls = 'h-8 rounded-md border border-slate-300 bg-white py-0 pr-7 pl-2 text-sm';

export function IssuesPage({ onOpen, onCreate }: { onOpen: (key: string) => void; onCreate: (d: CreateDefaults) => void }) {
  const { ws, me } = useWorkspace();
  const look = useLookups();
  const { params, setParams } = useRoute();
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'updated', dir: -1 });

  // Filters live in the URL so a search can be bookmarked or shared.
  const f = {
    q: params.get('q') ?? '',
    project: params.get('project') ?? '',
    type: params.get('type') ?? '',
    status: params.get('status') ?? 'open',
    priority: params.get('priority') ?? '',
    assignee: params.get('assignee') ?? '',
    team: params.get('team') ?? '',
  };
  const setF = (k: keyof typeof f, v: string) => {
    setPage(0);
    setParams({ [k]: v || null }, true);
  };

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const list = ws.issues.filter((i) => {
      const p = look.project(i.projectId);
      if (f.project && p?.key !== f.project) return false;
      if (f.type && i.type !== f.type) return false;
      if (f.status === 'open' && i.status === 'done') return false;
      if (f.status && f.status !== 'open' && i.status !== f.status) return false;
      if (f.priority && i.priority !== f.priority) return false;
      if (f.assignee === 'me' && i.assigneeId !== me?.id) return false;
      if (f.assignee === 'none' && i.assigneeId) return false;
      if (f.assignee && !['me', 'none'].includes(f.assignee) && i.assigneeId !== f.assignee) return false;
      if (f.team && i.teamId !== f.team) return false;
      if (q && !(i.key.toLowerCase().includes(q) || i.summary.toLowerCase().includes(q) || i.description.toLowerCase().includes(q) || i.labels.some((l) => l.toLowerCase().includes(q)))) return false;
      return true;
    });
    const val = (i: Issue): string | number => {
      switch (sort.key) {
        case 'key': {
          const [k, n] = i.key.split('-');
          return `${k}-${n.padStart(6, '0')}`;
        }
        case 'summary':
          return i.summary.toLowerCase();
        case 'status':
          return STATUSES.indexOf(i.status);
        case 'priority':
          return priorityRank(i.priority);
        case 'assignee':
          return look.member(i.assigneeId)?.name ?? '~';
        case 'created':
          return i.createdAt;
        case 'due':
          return i.dueDate ?? '9999';
        default:
          return i.updatedAt;
      }
    };
    return list.sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      return (typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb))) * sort.dir;
    });
  }, [ws.issues, f.q, f.project, f.type, f.status, f.priority, f.assignee, f.team, sort, look, me]);

  const pageRows = rows.slice(page * PAGE, (page + 1) * PAGE);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));

  const exportCsv = () => {
    const head = ['Key', 'Type', 'Summary', 'Status', 'Resolution', 'Priority', 'Assignee', 'Reporter', 'Team', 'Project', 'Sprint', 'Fix version', 'Story points', 'Labels', 'Components', 'Due date', 'Created', 'Updated', 'Resolved'];
    const esc = (v: unknown) => {
      const s = v === null || v === undefined ? '' : String(v);
      // Neutralise spreadsheet formulas and quote everything.
      return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
    };
    const lines = rows.map((i) =>
      [
        i.key,
        i.type,
        i.summary,
        STATUS_LABEL[i.status],
        i.resolution,
        i.priority,
        look.member(i.assigneeId)?.name,
        look.member(i.reporterId)?.name,
        look.team(i.teamId)?.name,
        look.project(i.projectId)?.key,
        look.sprint(i.sprintId)?.name,
        look.release(i.fixVersionId)?.name,
        i.storyPoints,
        i.labels.join(' '),
        i.components.join('; '),
        i.dueDate,
        i.createdAt,
        i.updatedAt,
        i.resolvedAt,
      ]
        .map(esc)
        .join(','),
    );
    const blob = new Blob(['﻿' + [head.map(esc).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `issues-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const th = (key: SortKey, label: string, cls = '') => (
    <th scope="col" className={`px-3 py-2 font-semibold ${cls}`} aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="inline-flex items-center gap-1 hover:text-slate-900" onClick={() => setSort((s) => ({ key, dir: s.key === key ? ((-s.dir) as 1 | -1) : key === 'updated' || key === 'created' ? -1 : 1 }))}>
        {label}
        {sort.key === key && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
      </button>
    </th>
  );

  const anyFilter = Object.entries(f).some(([k, v]) => (k === 'status' ? v !== 'open' : v !== ''));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Issues</h1>
          <p className="text-sm text-slate-500">Search and filter every ticket across all projects.</p>
        </div>
        <Button size="sm" onClick={exportCsv} disabled={!rows.length}>
          <Download className="size-4" /> Export CSV
        </Button>
        <Button size="sm" variant="primary" onClick={() => onCreate({})}>
          <Plus className="size-4" /> Create issue
        </Button>
      </div>

      <div className="panel mb-3 flex flex-wrap items-center gap-2 p-3">
        <label className="relative">
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-slate-400" />
          <input value={f.q} onChange={(e) => setF('q', e.target.value)} placeholder="Search key, summary, description, label" aria-label="Search issues" className="h-8 w-72 rounded-md border border-slate-300 bg-white pr-2 pl-8 text-sm focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none" />
        </label>
        <select aria-label="Project" className={selCls} value={f.project} onChange={(e) => setF('project', e.target.value)}>
          <option value="">All projects</option>
          {ws.projects.map((p) => (
            <option key={p.id} value={p.key}>
              {p.key}
            </option>
          ))}
        </select>
        <select aria-label="Type" className={selCls} value={f.type} onChange={(e) => setF('type', e.target.value as IssueType | '')}>
          <option value="">All types</option>
          {ISSUE_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select aria-label="Status" className={selCls} value={f.status} onChange={(e) => setF('status', e.target.value as Status | '')}>
          <option value="open">Open (not done)</option>
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <select aria-label="Priority" className={selCls} value={f.priority} onChange={(e) => setF('priority', e.target.value as Priority | '')}>
          <option value="">Any priority</option>
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select aria-label="Assignee" className={selCls} value={f.assignee} onChange={(e) => setF('assignee', e.target.value)}>
          <option value="">Any assignee</option>
          <option value="me">Me</option>
          <option value="none">Unassigned</option>
          {[...ws.members]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
        </select>
        <select aria-label="Team" className={selCls} value={f.team} onChange={(e) => setF('team', e.target.value)}>
          <option value="">Any team</option>
          {ws.teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        {anyFilter && (
          <button type="button" className="text-sm text-slate-500 hover:text-slate-800" onClick={() => setParams({ q: null, project: null, type: null, status: null, priority: null, assignee: null, team: null }, true)}>
            Clear
          </button>
        )}
        <span className="ml-auto text-sm text-slate-500">{rows.length.toLocaleString()} issues</span>
      </div>

      <div className="panel overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
            <tr>
              <th scope="col" className="w-8 py-2 pl-4" aria-label="Type" />
              {th('key', 'Key')}
              {th('summary', 'Summary')}
              {th('status', 'Status')}
              {th('priority', 'P')}
              {th('assignee', 'Assignee')}
              <th scope="col" className="px-3 py-2 font-semibold">
                Sprint
              </th>
              {th('due', 'Due')}
              {th('updated', 'Updated', 'pr-4')}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pageRows.map((i) => {
              const overdue = i.dueDate && i.status !== 'done' && i.dueDate < new Date().toISOString().slice(0, 10);
              return (
                <tr key={i.id} className="cursor-pointer hover:bg-slate-50" onClick={() => onOpen(i.key)}>
                  <td className="py-2 pl-4">
                    <TypeIcon type={i.type} />
                  </td>
                  <td className="px-3 py-2 font-mono text-xs font-semibold whitespace-nowrap text-brand-700">
                    <button type="button" className="hover:underline" onClick={(e) => (e.stopPropagation(), onOpen(i.key))}>
                      {i.key}
                    </button>
                  </td>
                  <td className="max-w-md px-3 py-2">
                    <span className="flex items-center gap-1.5">
                      {i.flagged && <Flag className="size-3.5 shrink-0 text-amber-600" fill="currentColor" aria-label="Flagged" />}
                      <span className="truncate text-slate-900">{i.summary}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <StatusPill status={i.status} />
                  </td>
                  <td className="px-3 py-2">
                    <PriorityIcon priority={i.priority} />
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <Avatar member={look.member(i.assigneeId)} size="xs" />
                      <span className="text-slate-700">{look.member(i.assigneeId)?.name ?? 'Unassigned'}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-slate-600">{look.sprint(i.sprintId)?.name ?? '—'}</td>
                  <td className={`px-3 py-2 whitespace-nowrap ${overdue ? 'font-semibold text-red-700' : 'text-slate-600'}`}>{i.dueDate ? formatDate(i.dueDate) : '—'}</td>
                  <td className="py-2 pr-4 pl-3 whitespace-nowrap text-slate-500">{relativeTime(i.updatedAt)}</td>
                </tr>
              );
            })}
            {!pageRows.length && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">
                  No issues match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-sm text-slate-600">
            <span>
              {page * PAGE + 1}–{Math.min(rows.length, (page + 1) * PAGE)} of {rows.length}
            </span>
            <span className="flex gap-2">
              <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button size="sm" variant="ghost" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
