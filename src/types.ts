/** Domain model for the tracker. Mirrors supabase/schema.sql (camelCase here, snake_case in SQL). */

export type IssueType = 'Epic' | 'Story' | 'Task' | 'Bug' | 'Sub-task';
export type Status = 'todo' | 'inprogress' | 'review' | 'blocked' | 'done';
export type Priority = 'Highest' | 'High' | 'Medium' | 'Low' | 'Lowest';
export type Resolution = 'Done' | "Won't Do" | 'Duplicate' | 'Cannot Reproduce';
export type SprintState = 'future' | 'active' | 'closed';
export type ReleaseKind = 'release' | 'regulatory' | 'milestone';

export interface Team {
  id: string;
  name: string;
  color: string;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  teamId: string | null;
  title: string | null;
}

export interface Project {
  id: string;
  key: string;
  name: string;
  teamId: string | null;
  leadId: string | null;
  description: string;
  components: string[];
  nextNumber: number;
}

export interface Sprint {
  id: string;
  projectId: string;
  name: string;
  goal: string;
  state: SprintState;
  startDate: string | null;
  endDate: string | null;
  completedAt: string | null;
}

export interface Release {
  id: string;
  projectId: string;
  name: string;
  kind: ReleaseKind;
  description: string;
  startDate: string | null;
  releaseDate: string | null;
  released: boolean;
}

export interface Issue {
  id: string;
  key: string;
  projectId: string;
  type: IssueType;
  summary: string;
  description: string;
  status: Status;
  resolution: Resolution | null;
  priority: Priority;
  assigneeId: string | null;
  reporterId: string | null;
  teamId: string | null;
  labels: string[];
  components: string[];
  storyPoints: number | null;
  sprintId: string | null;
  /** Earlier sprints the issue was carried over from (Jira keeps these too). */
  pastSprintIds: string[];
  fixVersionId: string | null;
  parentId: string | null;
  dueDate: string | null;
  startDate: string | null;
  originalEstimateHours: number | null;
  environment: string;
  flagged: boolean;
  /** Manual ordering in backlog / board columns (lower first). */
  rank: number;
  createdAt: string;
  updatedAt: string;
  statusChangedAt: string;
  inProgressAt: string | null;
  resolvedAt: string | null;
}

export interface Comment {
  id: string;
  issueId: string;
  authorId: string | null;
  body: string;
  createdAt: string;
}

export interface HistoryEntry {
  id: string;
  issueId: string;
  actorId: string | null;
  field: string;
  fromValue: string | null;
  toValue: string | null;
  createdAt: string;
}

export interface Workspace {
  teams: Team[];
  members: Member[];
  projects: Project[];
  sprints: Sprint[];
  releases: Release[];
  issues: Issue[];
  comments: Comment[];
  history: HistoryEntry[];
}

/** Fields a user can set on create / edit. */
export type IssueInput = Pick<
  Issue,
  | 'projectId'
  | 'type'
  | 'summary'
  | 'description'
  | 'status'
  | 'priority'
  | 'assigneeId'
  | 'reporterId'
  | 'teamId'
  | 'labels'
  | 'components'
  | 'storyPoints'
  | 'sprintId'
  | 'fixVersionId'
  | 'parentId'
  | 'dueDate'
  | 'startDate'
  | 'originalEstimateHours'
  | 'environment'
  | 'flagged'
>;

export type IssuePatch = Partial<IssueInput & Pick<Issue, 'resolution' | 'rank' | 'pastSprintIds'>>;

// ---- dashboard filters ----
export type DatePreset = '14d' | '30d' | '90d' | 'all' | 'custom';

export interface Filters {
  teamId: string;
  projectId: string;
  sprintId: string; // 'all' | 'active' | id
  datePreset: DatePreset;
  from: string;
  to: string;
}
