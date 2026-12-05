import type { Filters, Issue, Status, Workspace, Release, Sprint } from '../types.ts';
import { isOpen, priorityRank, STATUSES } from './issueLogic.ts';

export const DAY_MS = 86_400_000;
export const STALE_DAYS = 5;
export const STATUS_ORDER: Status[] = STATUSES;

export const DEFAULT_FILTERS: Filters = { teamId: 'all', projectId: 'all', sprintId: 'all', datePreset: '30d', from: '', to: '' };

const ts = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);
const isHigh = (i: Issue) => i.priority === 'Highest' || i.priority === 'High';
/** Epics are containers; they are not counted as work items in the metrics. */
const isWorkItem = (i: Issue) => i.type !== 'Epic';

export function daysSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / DAY_MS));
}

export function sprintMembers(issue: Issue): string[] {
  return issue.sprintId ? [issue.sprintId, ...issue.pastSprintIds] : issue.pastSprintIds;
}

export function dateWindow(f: Filters, now: number): [number, number] | null {
  switch (f.datePreset) {
    case '14d':
      return [now - 14 * DAY_MS, now];
    case '30d':
      return [now - 30 * DAY_MS, now];
    case '90d':
      return [now - 90 * DAY_MS, now];
    case 'custom':
      return [f.from ? Date.parse(f.from + 'T00:00:00') : -Infinity, f.to ? Date.parse(f.to + 'T23:59:59') : now];
    default:
      return null;
  }
}

function projectTeam(ws: Workspace, projectId: string) {
  return ws.projects.find((p) => p.id === projectId)?.teamId ?? null;
}

export function scopeIssues(ws: Workspace, f: Filters): Issue[] {
  const active = new Set(ws.sprints.filter((s) => s.state === 'active').map((s) => s.id));
  return ws.issues.filter((i) => {
    if (!isWorkItem(i)) return false;
    if (f.teamId !== 'all' && (i.teamId ?? projectTeam(ws, i.projectId)) !== f.teamId) return false;
    if (f.projectId !== 'all' && i.projectId !== f.projectId) return false;
    if (f.sprintId === 'active') return i.sprintId !== null && active.has(i.sprintId);
    if (f.sprintId !== 'all') return sprintMembers(i).includes(f.sprintId);
    return true;
  });
}

/** Open work is always included; completed work only if resolved within the window. */
export function applyFilters(ws: Workspace, f: Filters, now: number): Issue[] {
  const scoped = scopeIssues(ws, f);
  const win = dateWindow(f, now);
  if (!win) return scoped;
  return scoped.filter((i) => ts(i.createdAt) <= win[1] && (i.resolvedAt === null || ts(i.resolvedAt) >= win[0]));
}

export function sprintOptions(ws: Workspace, f: Filters): Sprint[] {
  const order = { active: 0, future: 1, closed: 2 } as const;
  return ws.sprints
    .filter((s) => (f.projectId === 'all' || s.projectId === f.projectId) && (f.teamId === 'all' || projectTeam(ws, s.projectId) === f.teamId))
    .sort((a, b) => order[a.state] - order[b.state] || (ts(b.startDate) || 0) - (ts(a.startDate) || 0));
}

export function sprintPoints(ws: Workspace, sprintId: string) {
  let committed = 0;
  let completed = 0;
  for (const i of ws.issues) {
    if (!isWorkItem(i) || !sprintMembers(i).includes(sprintId)) continue;
    const pts = i.storyPoints ?? 0;
    committed += pts;
    if (i.status === 'done' && i.sprintId === sprintId) completed += pts;
  }
  return { committed, completed };
}

export interface Kpis {
  active: { total: number; story: number; bug: number; task: number };
  sprint: { committed: number; completed: number; rate: number | null; label: string; sprintCount: number };
  blockers: { critical: number; totalBlocked: number };
  cycle: { avgDays: number | null; medianDays: number | null; sample: number };
}

export function computeKpis(ws: Workspace, f: Filters, filtered: Issue[], now: number): Kpis {
  const open = filtered.filter(isOpen);
  const active = {
    total: open.length,
    story: open.filter((i) => i.type === 'Story').length,
    bug: open.filter((i) => i.type === 'Bug').length,
    task: open.filter((i) => i.type === 'Task' || i.type === 'Sub-task').length,
  };

  const scope =
    f.sprintId !== 'all' && f.sprintId !== 'active'
      ? ws.sprints.filter((s) => s.id === f.sprintId)
      : sprintOptions(ws, { ...f, sprintId: 'all' }).filter((s) => s.state === 'active');
  let committed = 0;
  let completed = 0;
  for (const s of scope) {
    const p = sprintPoints(ws, s.id);
    committed += p.committed;
    completed += p.completed;
  }

  const blockedOpen = open.filter((i) => i.status === 'blocked' || i.flagged);
  const win = dateWindow(f, now);
  const cycles = filtered
    .filter((i) => i.status === 'done' && i.inProgressAt && i.resolvedAt && (!win || (ts(i.resolvedAt) >= win[0] && ts(i.resolvedAt) <= win[1])))
    .map((i) => (ts(i.resolvedAt) - ts(i.inProgressAt)) / DAY_MS)
    .filter((d) => d >= 0)
    .sort((a, b) => a - b);

  return {
    active,
    sprint: {
      committed,
      completed,
      rate: committed > 0 ? completed / committed : null,
      label: scope.length === 1 ? scope[0].name : `${scope.length} active sprints`,
      sprintCount: scope.length,
    },
    blockers: { critical: blockedOpen.filter(isHigh).length, totalBlocked: blockedOpen.length },
    cycle: {
      avgDays: cycles.length ? cycles.reduce((s, d) => s + d, 0) / cycles.length : null,
      medianDays: cycles.length ? cycles[Math.floor(cycles.length / 2)] : null,
      sample: cycles.length,
    },
  };
}

export interface VelocityRow {
  name: string;
  completed: number;
  remaining: number;
  avgVelocity: number | null;
  sprintLabel: string;
}

export function velocityData(ws: Workspace, f: Filters): { mode: 'teams' | 'sprints'; rows: VelocityRow[] } {
  const avgFor = (projectIds: string[]) => {
    const closed = ws.sprints.filter((s) => projectIds.includes(s.projectId) && s.state === 'closed');
    if (!closed.length) return null;
    const perProject = projectIds.map((pid) => {
      const last = closed.filter((s) => s.projectId === pid).sort((a, b) => ts(b.startDate) - ts(a.startDate)).slice(0, 3);
      return last.length ? last.reduce((s, sp) => s + sprintPoints(ws, sp.id).completed, 0) / last.length : 0;
    });
    return Math.round(perProject.reduce((a, b) => a + b, 0));
  };

  if (f.teamId === 'all' && f.projectId === 'all') {
    const rows = ws.teams.map((team) => {
      const projectIds = ws.projects.filter((p) => p.teamId === team.id).map((p) => p.id);
      const chosen = ws.sprints.filter(
        (s) => projectIds.includes(s.projectId) && (f.sprintId !== 'all' && f.sprintId !== 'active' ? s.id === f.sprintId : s.state === 'active'),
      );
      let completed = 0;
      let committed = 0;
      for (const s of chosen) {
        const p = sprintPoints(ws, s.id);
        completed += p.completed;
        committed += p.committed;
      }
      return {
        name: team.name,
        completed,
        remaining: committed - completed,
        avgVelocity: avgFor(projectIds),
        sprintLabel: chosen.map((s) => s.name).join(', ') || 'No active sprint',
      };
    });
    return { mode: 'teams', rows };
  }

  const projectIds = f.projectId !== 'all' ? [f.projectId] : ws.projects.filter((p) => p.teamId === f.teamId).map((p) => p.id);
  const avg = avgFor(projectIds);
  const rows = ws.sprints
    .filter((s) => projectIds.includes(s.projectId) && s.state !== 'future')
    .sort((a, b) => ts(a.startDate) - ts(b.startDate))
    .slice(-8)
    .map((s) => {
      const p = sprintPoints(ws, s.id);
      return { name: s.name, completed: p.completed, remaining: p.committed - p.completed, avgVelocity: avg, sprintLabel: s.state === 'active' ? 'Active' : 'Closed' };
    });
  return { mode: 'sprints', rows };
}

export type StatusRow = { project: string; projectName: string; total: number } & Record<Status, number>;

export function statusDistribution(ws: Workspace, filtered: Issue[]): StatusRow[] {
  const rows = new Map<string, StatusRow>();
  for (const i of filtered) {
    let row = rows.get(i.projectId);
    if (!row) {
      const p = ws.projects.find((x) => x.id === i.projectId);
      row = { project: p?.key ?? '?', projectName: p?.name ?? '', total: 0, todo: 0, inprogress: 0, review: 0, blocked: 0, done: 0 };
      rows.set(i.projectId, row);
    }
    row[i.status]++;
    row.total++;
  }
  return [...rows.values()].sort((a, b) => b.total - a.total);
}

export function statusTotals(filtered: Issue[]): Record<Status, number> {
  const t: Record<Status, number> = { todo: 0, inprogress: 0, review: 0, blocked: 0, done: 0 };
  for (const i of filtered) t[i.status]++;
  return t;
}

export interface ReleaseView extends Release {
  projectKey: string;
  teamId: string | null;
  totalIssues: number;
  doneIssues: number;
  progress: number;
  expected: number | null;
  daysLeft: number | null;
  health: 'done' | 'on-track' | 'at-risk' | 'overdue';
}

export function releaseViews(ws: Workspace, f: Pick<Filters, 'teamId' | 'projectId'>, now: number): ReleaseView[] {
  return ws.releases
    .map((r) => {
      const project = ws.projects.find((p) => p.id === r.projectId);
      const items = ws.issues.filter((i) => i.fixVersionId === r.id && isWorkItem(i));
      const done = items.filter((i) => i.status === 'done').length;
      const progress = items.length ? done / items.length : r.released ? 1 : 0;
      const due = ts(r.releaseDate);
      const start = ts(r.startDate);
      const daysLeft = Number.isNaN(due) ? null : Math.ceil((due - now) / DAY_MS);
      const expected = !Number.isNaN(due) && !Number.isNaN(start) && due > start ? Math.min(1, Math.max(0, (now - start) / (due - start))) : null;
      let health: ReleaseView['health'] = 'on-track';
      if (r.released) health = 'done';
      else if (daysLeft !== null && daysLeft < 0) health = 'overdue';
      else if (expected !== null && progress < expected - 0.15) health = 'at-risk';
      return { ...r, projectKey: project?.key ?? '', teamId: project?.teamId ?? null, totalIssues: items.length, doneIssues: done, progress, expected, daysLeft, health };
    })
    .filter((r) => (f.teamId === 'all' || r.teamId === f.teamId) && (f.projectId === 'all' || r.projectId === f.projectId))
    .sort((a, b) => Number(a.health === 'done') - Number(b.health === 'done') || (ts(a.releaseDate) || Infinity) - (ts(b.releaseDate) || Infinity));
}

export type AttentionReason = 'blocked' | 'flagged' | 'aging';
export interface AttentionRow {
  issue: Issue;
  daysStagnant: number;
  reasons: AttentionReason[];
}

export function attentionRows(filtered: Issue[], now: number, staleDays = STALE_DAYS): AttentionRow[] {
  const rows: AttentionRow[] = [];
  for (const issue of filtered) {
    if (!isOpen(issue)) continue;
    const daysStagnant = daysSince(issue.statusChangedAt, now);
    const reasons: AttentionReason[] = [];
    if (issue.status === 'blocked') reasons.push('blocked');
    if (issue.flagged) reasons.push('flagged');
    if ((issue.status === 'inprogress' || issue.status === 'review') && daysStagnant > staleDays) reasons.push('aging');
    if (reasons.length) rows.push({ issue, daysStagnant, reasons });
  }
  return rows.sort((a, b) => priorityRank(a.issue.priority) - priorityRank(b.issue.priority) || b.daysStagnant - a.daysStagnant);
}

export function recentCompletions(filtered: Issue[], limit = 8): Issue[] {
  const done = filtered.filter((i) => i.status === 'done' && i.resolvedAt).sort((a, b) => ts(b.resolvedAt) - ts(a.resolvedAt));
  const impactful = done.filter((i) => isHigh(i) || (i.storyPoints ?? 0) >= 5);
  return (impactful.length >= Math.min(limit, 3) ? impactful : done).slice(0, limit);
}
