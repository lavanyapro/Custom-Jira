/**
 * Dashboard snapshot schema.
 *
 * This is the single contract between the data producers
 * (scripts/fetch-jira.mjs, src/data/mockJiraData.ts, the dev-proxy live loader)
 * and the UI. Keep scripts/lib/transform.mjs in step with it.
 */

export type StatusCategory = 'todo' | 'inprogress' | 'review' | 'blocked' | 'done';

export type IssueType = 'Story' | 'Bug' | 'Task' | 'Epic' | 'Sub-task' | 'Other';

export type Priority = 'Highest' | 'High' | 'Medium' | 'Low' | 'Lowest';

export interface Team {
  id: string;
  name: string;
  projectKeys: string[];
}

export interface Project {
  key: string;
  name: string;
  teamId: string;
}

export interface Sprint {
  id: string;
  name: string;
  state: 'active' | 'closed' | 'future';
  startDate: string | null;
  endDate: string | null;
  teamId: string | null;
}

export interface Issue {
  key: string;
  summary: string;
  type: IssueType;
  status: string;
  statusCategory: StatusCategory;
  priority: Priority;
  assignee: string | null;
  teamId: string;
  projectKey: string;
  storyPoints: number | null;
  sprintIds: string[];
  flagged: boolean;
  created: string;
  updated: string;
  /** When the issue last changed status (falls back to `created`). */
  statusChangedAt: string;
  /** First time the issue entered an in-progress / review status. */
  inProgressAt: string | null;
  resolvedAt: string | null;
  labels: string[];
}

export type ReleaseKind = 'release' | 'regulatory' | 'milestone';

export interface Release {
  id: string;
  name: string;
  projectKey: string;
  teamId: string;
  kind: ReleaseKind;
  startDate: string | null;
  releaseDate: string | null;
  released: boolean;
  totalIssues: number;
  doneIssues: number;
  description?: string;
}

export interface DashboardSnapshot {
  schemaVersion: 1;
  source: 'jira' | 'mock';
  generatedAt: string;
  /** Base URL used to build "open in Jira" links, e.g. https://acme.atlassian.net */
  jiraBaseUrl: string;
  staleDays: number;
  teams: Team[];
  projects: Project[];
  sprints: Sprint[];
  issues: Issue[];
  releases: Release[];
}

export type DataSourceMode = 'snapshot' | 'mock' | 'live';

export type DatePreset = '14d' | '30d' | '90d' | 'all' | 'custom';

export interface Filters {
  teamId: string; // 'all' or team id
  projectKey: string; // 'all' or project key
  sprintId: string; // 'all' | 'active' | sprint id
  datePreset: DatePreset;
  from: string; // yyyy-mm-dd (custom)
  to: string; // yyyy-mm-dd (custom)
}
