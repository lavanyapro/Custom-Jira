import type { DashboardSnapshot, Filters, Issue, Priority, Release, Sprint, StatusCategory } from '../types.ts';

export const DAY_MS = 86_400_000;

export const STATUS_ORDER: StatusCategory[] = ['todo', 'inprogress', 'review', 'blocked', 'done'];

export const STATUS_LABEL: Record<StatusCategory, string> = {
  todo: 'To Do',
  inprogress: 'In Progress',
  review: 'In Review / QA',
  blocked: 'Blocked',
  done: 'Done',
};

export const PRIORITY_RANK: Record<Priority, number> = { Highest: 0, High: 1, Medium: 2, Low: 3, Lowest: 4 };

export const DEFAULT_FILTERS: Filters = {
  teamId: 'all',
  projectKey: 'all',
  sprintId: 'all',
  datePreset: '30d',
  from: '',
  to: '',
};

const ts = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);
export const isOpen = (i: Issue) => i.statusCategory !== 'done';
export const isHighPriority = (i: Issue) => i.priority === 'Highest' || i.priority === 'High';

export function daysSince(iso: string, now: number): number {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / DAY_MS));
}

/** [from, to] in epoch ms for the selected date preset, or null for "all time". */
export function dateWindow(filters: Filters, now: number): [number, number] | null {
  switch (filters.datePreset) {
    case '14d':
      return [now - 14 * DAY_MS, now];
    case '30d':
      return [now - 30 * DAY_MS, now];
    case '90d':
      return [now - 90 * DAY_MS, now];
    case 'custom': {
      const from = filters.from ? Date.parse(filters.from + 'T00:00:00') : -Infinity;
      const to = filters.to ? Date.parse(filters.to + 'T23:59:59') : now;
      return [from, to];
    }
    default:
      return null;
  }
}

/** Issues matching team / project / sprint (no date filter). */
export function scopeIssues(snapshot: DashboardSnapshot, filters: Filters): Issue[] {
  const activeSprintIds = new Set(snapshot.sprints.filter((s) => s.state === 'active').map((s) => s.id));
  return snapshot.issues.filter((i) => {
    if (filters.teamId !== 'all' && i.teamId !== filters.teamId) return false;
    if (filters.projectKey !== 'all' && i.projectKey !== filters.projectKey) return false;
    if (filters.sprintId === 'active') return i.sprintIds.some((id) => activeSprintIds.has(id));
    if (filters.sprintId !== 'all') return i.sprintIds.includes(filters.sprintId);
    return true;
  });
}

/**
 * Full filter: scope + date range. An issue is "in range" if it existed during
 * the window and was not already resolved before it started. Open work is
 * therefore always included; completed work only if it finished in the window.
 */
export function applyFilters(snapshot: DashboardSnapshot, filters: Filters, now: number): Issue[] {
  const scoped = scopeIssues(snapshot, filters);
  const win = dateWindow(filters, now);
  if (!win) return scoped;
  const [from, to] = win;
  return scoped.filter((i) => {
    if (ts(i.created) > to) return false;
    const resolved = ts(i.resolvedAt);
    return Number.isNaN(resolved) || resolved >= from;
  });
}

/** Sprints that make sense for the current team / project selection. */
export function sprintOptions(snapshot: DashboardSnapshot, filters: Filters): Sprint[] {
  const teamOfProject = snapshot.projects.find((p) => p.key === filters.projectKey)?.teamId;
  const teamId = filters.teamId !== 'all' ? filters.teamId : teamOfProject;
  const order = { active: 0, future: 1, closed: 2 } as const;
  return snapshot.sprints
    .filter((s) => !teamId || s.teamId === teamId)
    .sort((a, b) => order[a.state] - order[b.state] || ts(b.startDate) - ts(a.startDate));
}

// ------------------------------------------------------------------ KPIs ---

export interface Kpis {
  active: { total: number; story: number; bug: number; task: number; other: number };
  sprint: { committed: number; completed: number; rate: number | null; label: string; sprintCount: number };
  blockers: { critical: number; totalBlocked: number };
  cycle: { avgDays: number | null; medianDays: number | null; sample: number };
}

function sprintScopeIds(snapshot: DashboardSnapshot, filters: Filters): { ids: Set<string>; label: string } {
  if (filters.sprintId !== 'all' && filters.sprintId !== 'active') {
    const s = snapshot.sprints.find((x) => x.id === filters.sprintId);
    return { ids: new Set([filters.sprintId]), label: s?.name ?? 'Selected sprint' };
  }
  const visible = sprintOptions(snapshot, filters).filter((s) => s.state === 'active');
  return { ids: new Set(visible.map((s) => s.id)), label: visible.length === 1 ? visible[0].name : `${visible.length} active sprints` };
}

export function computeKpis(snapshot: DashboardSnapshot, filters: Filters, filtered: Issue[], now: number): Kpis {
  const open = filtered.filter(isOpen);
  const active = { total: open.length, story: 0, bug: 0, task: 0, other: 0 };
  for (const i of open) {
    if (i.type === 'Story') active.story++;
    else if (i.type === 'Bug') active.bug++;
    else if (i.type === 'Task' || i.type === 'Sub-task') active.task++;
    else active.other++;
  }

  // Sprint completion ignores the date range: a sprint is its own time box.
  const { ids, label } = sprintScopeIds(snapshot, filters);
  const sprintIssues = scopeIssues(snapshot, { ...filters, sprintId: 'all' }).filter((i) => i.sprintIds.some((id) => ids.has(id)));
  let committed = 0;
  let completed = 0;
  for (const i of sprintIssues) {
    const pts = i.storyPoints ?? 0;
    committed += pts;
    if (i.statusCategory === 'done') completed += pts;
  }

  const blockedOpen = open.filter((i) => i.statusCategory === 'blocked' || i.flagged);
  const critical = blockedOpen.filter(isHighPriority).length;

  const win = dateWindow(filters, now);
  const cycles = filtered
    .filter((i) => i.statusCategory === 'done' && i.inProgressAt && i.resolvedAt)
    .filter((i) => !win || (ts(i.resolvedAt) >= win[0] && ts(i.resolvedAt) <= win[1]))
    .map((i) => (ts(i.resolvedAt) - ts(i.inProgressAt)) / DAY_MS)
    .filter((d) => d >= 0)
    .sort((a, b) => a - b);
  const avg = cycles.length ? cycles.reduce((s, d) => s + d, 0) / cycles.length : null;
  const median = cycles.length ? cycles[Math.floor(cycles.length / 2)] : null;

  return {
    active,
    sprint: { committed, completed, rate: committed > 0 ? completed / committed : null, label, sprintCount: ids.size },
    blockers: { critical, totalBlocked: blockedOpen.length },
    cycle: { avgDays: avg, medianDays: median, sample: cycles.length },
  };
}

// --------------------------------------------------------------- charts ---

export interface VelocityRow {
  name: string;
  completed: number;
  remaining: number;
  avgVelocity: number | null;
  sprintLabel: string;
}

/**
 * Company view: one bar per team for its current sprint scope.
 * Single-team view: one bar per sprint (velocity trend).
 */
export function velocityData(snapshot: DashboardSnapshot, filters: Filters): { mode: 'teams' | 'sprints'; rows: VelocityRow[] } {
  const base = scopeIssues(snapshot, { ...filters, sprintId: 'all' });
  const pointsFor = (sprintId: string) => {
    let completed = 0;
    let remaining = 0;
    for (const i of base) {
      if (!i.sprintIds.includes(sprintId)) continue;
      const pts = i.storyPoints ?? 0;
      if (i.statusCategory === 'done') completed += pts;
      else remaining += pts;
    }
    return { completed, remaining };
  };
  const closedAvg = (teamId: string) => {
    const closed = snapshot.sprints
      .filter((s) => s.teamId === teamId && s.state === 'closed')
      .sort((a, b) => ts(b.startDate) - ts(a.startDate))
      .slice(0, 3);
    if (!closed.length) return null;
    return Math.round(closed.reduce((s, sp) => s + pointsFor(sp.id).completed, 0) / closed.length);
  };

  if (filters.teamId === 'all' && filters.projectKey === 'all') {
    const rows = snapshot.teams
      .filter((t) => t.id !== 'unassigned')
      .map((team) => {
        const sprintsForTeam = snapshot.sprints.filter((s) => s.teamId === team.id);
        const chosen =
          filters.sprintId !== 'all' && filters.sprintId !== 'active'
            ? sprintsForTeam.filter((s) => s.id === filters.sprintId)
            : sprintsForTeam.filter((s) => s.state === 'active');
        const totals = chosen.reduce(
          (acc, s) => {
            const p = pointsFor(s.id);
            return { completed: acc.completed + p.completed, remaining: acc.remaining + p.remaining };
          },
          { completed: 0, remaining: 0 },
        );
        return {
          name: team.name,
          ...totals,
          avgVelocity: closedAvg(team.id),
          sprintLabel: chosen.map((s) => s.name).join(', ') || 'No active sprint',
        };
      });
    return { mode: 'teams', rows };
  }

  const teamId = filters.teamId !== 'all' ? filters.teamId : snapshot.projects.find((p) => p.key === filters.projectKey)?.teamId;
  const rows = snapshot.sprints
    .filter((s) => s.teamId === teamId && s.state !== 'future')
    .sort((a, b) => ts(a.startDate) - ts(b.startDate))
    .slice(-6)
    .map((s) => ({ name: s.name, ...pointsFor(s.id), avgVelocity: teamId ? closedAvg(teamId) : null, sprintLabel: s.state === 'active' ? 'Active' : 'Closed' }));
  return { mode: 'sprints', rows };
}

export type StatusRow = { project: string; projectName: string; total: number } & Record<StatusCategory, number>;

export function statusDistribution(snapshot: DashboardSnapshot, filtered: Issue[]): StatusRow[] {
  const rows = new Map<string, StatusRow>();
  for (const i of filtered) {
    let row = rows.get(i.projectKey);
    if (!row) {
      row = {
        project: i.projectKey,
        projectName: snapshot.projects.find((p) => p.key === i.projectKey)?.name ?? i.projectKey,
        total: 0,
        todo: 0,
        inprogress: 0,
        review: 0,
        blocked: 0,
        done: 0,
      };
      rows.set(i.projectKey, row);
    }
    row[i.statusCategory]++;
    row.total++;
  }
  return [...rows.values()].sort((a, b) => b.total - a.total);
}

export function statusTotals(filtered: Issue[]): Record<StatusCategory, number> {
  const totals: Record<StatusCategory, number> = { todo: 0, inprogress: 0, review: 0, blocked: 0, done: 0 };
  for (const i of filtered) totals[i.statusCategory]++;
  return totals;
}

// ------------------------------------------------------------- releases ---

export interface ReleaseView extends Release {
  progress: number;
  expected: number | null;
  daysLeft: number | null;
  health: 'done' | 'on-track' | 'at-risk' | 'overdue';
}

export function releaseViews(snapshot: DashboardSnapshot, filters: Filters, now: number): ReleaseView[] {
  return snapshot.releases
    .filter((r) => filters.teamId === 'all' || r.teamId === filters.teamId)
    .filter((r) => filters.projectKey === 'all' || r.projectKey === filters.projectKey)
    .map((r) => {
      const progress = r.totalIssues > 0 ? r.doneIssues / r.totalIssues : r.released ? 1 : 0;
      const due = ts(r.releaseDate);
      const start = ts(r.startDate);
      const daysLeft = Number.isNaN(due) ? null : Math.ceil((due - now) / DAY_MS);
      const expected = !Number.isNaN(due) && !Number.isNaN(start) && due > start ? Math.min(1, Math.max(0, (now - start) / (due - start))) : null;
      let health: ReleaseView['health'] = 'on-track';
      if (r.released || progress >= 1) health = 'done';
      else if (daysLeft !== null && daysLeft < 0) health = 'overdue';
      else if (expected !== null && progress < expected - 0.15) health = 'at-risk';
      return { ...r, progress, expected, daysLeft, health };
    })
    .sort((a, b) => Number(a.health === 'done') - Number(b.health === 'done') || (ts(a.releaseDate) || Infinity) - (ts(b.releaseDate) || Infinity));
}

// --------------------------------------------------------------- tables ---

export type AttentionReason = 'blocked' | 'flagged' | 'aging';

export interface AttentionRow {
  issue: Issue;
  daysStagnant: number;
  reasons: AttentionReason[];
}

/** Open issues that are blocked, flagged, or in-flight and unchanged for > staleDays. */
export function attentionRows(filtered: Issue[], staleDays: number, now: number): AttentionRow[] {
  const rows: AttentionRow[] = [];
  for (const issue of filtered) {
    if (!isOpen(issue)) continue;
    const daysStagnant = daysSince(issue.statusChangedAt, now);
    const reasons: AttentionReason[] = [];
    if (issue.statusCategory === 'blocked') reasons.push('blocked');
    if (issue.flagged) reasons.push('flagged');
    if ((issue.statusCategory === 'inprogress' || issue.statusCategory === 'review') && daysStagnant > staleDays) reasons.push('aging');
    if (reasons.length) rows.push({ issue, daysStagnant, reasons });
  }
  return rows.sort((a, b) => PRIORITY_RANK[a.issue.priority] - PRIORITY_RANK[b.issue.priority] || b.daysStagnant - a.daysStagnant);
}

/** Recently resolved, high-impact first (High/Highest priority or ≥ 5 points). */
export function recentCompletions(filtered: Issue[], limit = 8): Issue[] {
  const done = filtered.filter((i) => i.statusCategory === 'done' && i.resolvedAt).sort((a, b) => ts(b.resolvedAt) - ts(a.resolvedAt));
  const impactful = done.filter((i) => isHighPriority(i) || (i.storyPoints ?? 0) >= 5);
  return (impactful.length >= Math.min(limit, 3) ? impactful : done).slice(0, limit);
}
