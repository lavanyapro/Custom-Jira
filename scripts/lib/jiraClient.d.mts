import type { DashboardSnapshot } from '../../src/types.ts';
import type { DashboardConfig } from './transform.mjs';

export type JiraRequest = (path: string, init?: { method?: string; body?: unknown }) => Promise<any>;

export function createJiraClient(request: JiraRequest): {
  searchAll(args: { jql: string; fields: string[]; expand?: string; onPage?: (n: number) => void }): Promise<unknown[]>;
  getStatuses(): Promise<unknown[]>;
  getProject(key: string): Promise<{ name?: string }>;
  getVersions(key: string): Promise<unknown[]>;
  getVersionCounts(id: string): Promise<{ issuesCount: number; issuesUnresolvedCount: number }>;
};

export function fetchSnapshot(args: {
  request: JiraRequest;
  config: DashboardConfig;
  projectKeys?: string;
  jiraBaseUrl: string;
  now?: Date;
  log?: (msg: string) => void;
}): Promise<DashboardSnapshot>;
