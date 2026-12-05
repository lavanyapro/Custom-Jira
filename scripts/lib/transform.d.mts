import type { DashboardSnapshot, StatusCategory } from '../../src/types.ts';

export interface DashboardConfig {
  teamMapping: { mode: 'project' | 'field'; teamField: string | null };
  teams: { id: string; name: string; projectKeys: string[]; fieldValues: string[] }[];
  fields: { storyPoints: string; sprint: string; flagged: string };
  statusMap: { review: Set<string>; blocked: Set<string> };
  regulatoryPattern: RegExp;
  milestones: unknown[];
  lookbackDays: number;
  staleDays: number;
  redactAssignees: boolean;
  includeReleasedVersionsDays: number;
}

export const SCHEMA_VERSION: 1;
export function normalizeConfig(raw?: unknown): DashboardConfig;
export function resolveProjectKeys(config: DashboardConfig, explicit?: string): string[];
export function buildJql(projectKeys: string[], lookbackDays: number): string;
export function issueFields(config: DashboardConfig): string[];
export function categorizeStatus(name: string, jiraCategoryKey: string | null, config: DashboardConfig): StatusCategory;
export function buildSnapshot(input: {
  rawIssues: unknown[];
  statuses: unknown[];
  projectNames?: Record<string, string>;
  versions?: unknown[];
  config: DashboardConfig;
  jiraBaseUrl: string;
  now?: Date;
}): DashboardSnapshot;
export function snapshotFingerprint(snapshot: DashboardSnapshot): string;
