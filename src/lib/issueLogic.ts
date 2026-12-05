import type { HistoryEntry, Issue, IssueInput, IssuePatch, IssueType, Priority, Resolution, Status } from '../types.ts';

export const ISSUE_TYPES: IssueType[] = ['Story', 'Task', 'Bug', 'Epic', 'Sub-task'];
export const STATUSES: Status[] = ['todo', 'inprogress', 'review', 'blocked', 'done'];
export const PRIORITIES: Priority[] = ['Highest', 'High', 'Medium', 'Low', 'Lowest'];
export const RESOLUTIONS: Resolution[] = ['Done', "Won't Do", 'Duplicate', 'Cannot Reproduce'];
export const STORY_POINT_SCALE = [0.5, 1, 2, 3, 5, 8, 13, 21];

export const STATUS_LABEL: Record<Status, string> = {
  todo: 'To Do',
  inprogress: 'In Progress',
  review: 'In Review',
  blocked: 'Blocked',
  done: 'Done',
};

export const FIELD_LABEL: Record<string, string> = {
  type: 'Issue type',
  summary: 'Summary',
  description: 'Description',
  status: 'Status',
  resolution: 'Resolution',
  priority: 'Priority',
  assigneeId: 'Assignee',
  reporterId: 'Reporter',
  teamId: 'Team',
  labels: 'Labels',
  components: 'Components',
  storyPoints: 'Story points',
  sprintId: 'Sprint',
  fixVersionId: 'Fix version',
  parentId: 'Parent',
  dueDate: 'Due date',
  startDate: 'Start date',
  originalEstimateHours: 'Original estimate',
  environment: 'Environment',
  flagged: 'Flagged',
  projectId: 'Project',
  created: 'Created',
};

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

const STARTED: Status[] = ['inprogress', 'review', 'blocked'];

export function emptyInput(projectId: string, reporterId: string | null, teamId: string | null): IssueInput {
  return {
    projectId,
    type: 'Story',
    summary: '',
    description: '',
    status: 'todo',
    priority: 'Medium',
    assigneeId: null,
    reporterId,
    teamId,
    labels: [],
    components: [],
    storyPoints: null,
    sprintId: null,
    fixVersionId: null,
    parentId: null,
    dueDate: null,
    startDate: null,
    originalEstimateHours: null,
    environment: '',
    flagged: false,
  };
}

/** Returns a list of problems; empty when the input can be saved. */
export function validateInput(input: IssueInput): Partial<Record<keyof IssueInput, string>> {
  const errors: Partial<Record<keyof IssueInput, string>> = {};
  if (!input.projectId) errors.projectId = 'Choose a project.';
  if (!input.summary.trim()) errors.summary = 'Summary is required.';
  else if (input.summary.length > 255) errors.summary = 'Keep the summary under 255 characters.';
  if (input.storyPoints !== null && (input.storyPoints < 0 || input.storyPoints > 100)) errors.storyPoints = 'Between 0 and 100.';
  if (input.originalEstimateHours !== null && input.originalEstimateHours < 0) errors.originalEstimateHours = 'Cannot be negative.';
  if (input.startDate && input.dueDate && input.startDate > input.dueDate) errors.dueDate = 'Due date is before the start date.';
  if (input.type === 'Sub-task' && !input.parentId) errors.parentId = 'A sub-task needs a parent issue.';
  return errors;
}

export function createIssue(input: IssueInput, key: string, id: string, rank: number, now = new Date().toISOString()): Issue {
  const started = STARTED.includes(input.status) || input.status === 'done';
  return {
    ...input,
    summary: input.summary.trim(),
    id,
    key,
    resolution: input.status === 'done' ? 'Done' : null,
    pastSprintIds: [],
    rank,
    createdAt: now,
    updatedAt: now,
    statusChangedAt: now,
    inProgressAt: started ? now : null,
    resolvedAt: input.status === 'done' ? now : null,
  };
}

const show = (v: unknown): string | null => {
  if (v === null || v === undefined || v === '') return null;
  if (Array.isArray(v)) return v.length ? v.join(', ') : null;
  return String(v);
};

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Apply an edit and derive the workflow timestamps Jira keeps for you
 * (status changed, first started, resolved). Returns the new issue plus
 * history rows for every user-visible change.
 */
export function applyPatch(issue: Issue, patch: IssuePatch, actorId: string | null, now = new Date().toISOString()): { issue: Issue; history: HistoryEntry[] } {
  const next: Issue = { ...issue, ...patch, updatedAt: now };
  const history: HistoryEntry[] = [];
  const silent = new Set(['rank', 'pastSprintIds']);

  for (const [field, value] of Object.entries(patch)) {
    const before = (issue as unknown as Record<string, unknown>)[field];
    if (silent.has(field) || same(before, value)) continue;
    history.push({ id: uid(), issueId: issue.id, actorId, field, fromValue: show(before), toValue: show(value), createdAt: now });
  }

  if (patch.status && patch.status !== issue.status) {
    next.statusChangedAt = now;
    if (STARTED.includes(patch.status) && !issue.inProgressAt) next.inProgressAt = now;
    if (patch.status === 'done') {
      next.resolvedAt = now;
      next.resolution = patch.resolution ?? issue.resolution ?? 'Done';
      if (!next.inProgressAt) next.inProgressAt = now;
    } else {
      next.resolvedAt = null;
      next.resolution = null;
    }
  }
  if (patch.summary !== undefined) next.summary = patch.summary.trim();
  // Sprint carry-over (pastSprintIds) is recorded by completeSprint, not by ordinary re-planning.
  return { issue: next, history };
}

export function priorityRank(p: Priority): number {
  return PRIORITIES.indexOf(p);
}

export function isOpen(i: Pick<Issue, 'status'>) {
  return i.status !== 'done';
}
