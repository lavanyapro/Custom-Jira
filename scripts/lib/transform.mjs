// Pure transformation from raw Jira Cloud REST API v3 payloads into the
// dashboard's DashboardSnapshot schema (see src/types.ts).
//
// No Node- or browser-specific APIs are used here, so the same code runs in
// the GitHub Actions sync (scripts/fetch-jira.mjs) and in the browser
// (src/services/jiraService.ts, "Live (dev proxy)" mode).

export const SCHEMA_VERSION = 1;

const DAY_MS = 86_400_000;

/** @param {any} raw */
export function normalizeConfig(raw = {}) {
  const teams = Array.isArray(raw.teams) ? raw.teams : [];
  return {
    teamMapping: {
      mode: raw.teamMapping?.mode === 'field' ? 'field' : 'project',
      teamField: raw.teamMapping?.teamField || null,
    },
    teams: teams.map((t) => ({
      id: String(t.id),
      name: String(t.name ?? t.id),
      projectKeys: (t.projectKeys ?? []).map((k) => String(k).toUpperCase()),
      fieldValues: (t.fieldValues ?? [t.name]).map((v) => String(v).toLowerCase()),
    })),
    fields: {
      storyPoints: raw.fields?.storyPoints || 'customfield_10016',
      sprint: raw.fields?.sprint || 'customfield_10020',
      flagged: raw.fields?.flagged || 'customfield_10021',
    },
    statusMap: {
      review: lowerSet(raw.statusMap?.review ?? ['In Review', 'Code Review', 'QA', 'In QA', 'Testing', 'Verification']),
      blocked: lowerSet(raw.statusMap?.blocked ?? ['Blocked', 'On Hold']),
    },
    regulatoryPattern: safeRegex(raw.regulatoryReleasePattern ?? '510\\(k\\)|FDA|IEC|ISO|Audit|Submission|Regulatory'),
    milestones: Array.isArray(raw.milestones) ? raw.milestones : [],
    lookbackDays: Number(raw.lookbackDays) > 0 ? Number(raw.lookbackDays) : 120,
    staleDays: Number(raw.staleDays) > 0 ? Number(raw.staleDays) : 5,
    redactAssignees: Boolean(raw.redactAssignees),
    includeReleasedVersionsDays: Number(raw.includeReleasedVersionsDays) >= 0 ? Number(raw.includeReleasedVersionsDays ?? 21) : 21,
  };
}

function lowerSet(list) {
  return new Set((list ?? []).map((s) => String(s).trim().toLowerCase()));
}

function safeRegex(src) {
  try {
    return new RegExp(src, 'i');
  } catch {
    return /regulatory/i;
  }
}

/** Project keys a sync should query: explicit list wins, else every key in the config. */
export function resolveProjectKeys(config, explicit) {
  const fromEnv = String(explicit ?? '')
    .split(/[\s,]+/)
    .map((k) => k.trim().toUpperCase())
    .filter(Boolean);
  if (fromEnv.length) return [...new Set(fromEnv)];
  return [...new Set(config.teams.flatMap((t) => t.projectKeys))];
}

/** Build the JQL used by the sync: everything open + anything resolved within the lookback window. */
export function buildJql(projectKeys, lookbackDays) {
  const keys = projectKeys.map((k) => `"${k.replace(/"/g, '')}"`).join(', ');
  return `project in (${keys}) AND (statusCategory != Done OR resolved >= -${lookbackDays}d) ORDER BY updated DESC`;
}

export function issueFields(config) {
  return [
    'summary',
    'issuetype',
    'status',
    'priority',
    'assignee',
    'project',
    'created',
    'updated',
    'resolutiondate',
    'labels',
    'fixVersions',
    config.fields.storyPoints,
    config.fields.sprint,
    config.fields.flagged,
    ...(config.teamMapping.teamField ? [config.teamMapping.teamField] : []),
  ];
}

/** /rest/api/3/status -> Map<statusId, { name, categoryKey }> */
export function buildStatusIndex(statuses) {
  const index = new Map();
  for (const s of statuses ?? []) {
    index.set(String(s.id), { name: s.name, categoryKey: s.statusCategory?.key ?? null });
  }
  return index;
}

/** Jira status name + Jira category key -> dashboard StatusCategory */
export function categorizeStatus(name, jiraCategoryKey, config) {
  const n = String(name ?? '').trim().toLowerCase();
  if (config.statusMap.blocked.has(n)) return 'blocked';
  if (jiraCategoryKey === 'done') return 'done';
  if (config.statusMap.review.has(n)) return 'review';
  if (jiraCategoryKey === 'indeterminate') return 'inprogress';
  if (jiraCategoryKey === 'new') return 'todo';
  // Unknown category (e.g. status deleted since): fall back on the name.
  if (/done|closed|resolved|released|complete/.test(n)) return 'done';
  if (/progress|develop|doing/.test(n)) return 'inprogress';
  return 'todo';
}

export function mapIssueType(name) {
  const n = String(name ?? '').toLowerCase();
  if (n === 'story' || n === 'user story') return 'Story';
  if (n === 'bug' || n === 'defect') return 'Bug';
  if (n === 'task') return 'Task';
  if (n === 'epic') return 'Epic';
  if (n.includes('sub')) return 'Sub-task';
  return 'Other';
}

export function mapPriority(name) {
  const n = String(name ?? '').toLowerCase();
  if (['highest', 'critical', 'blocker', 'p0', 'p1 - critical', 'urgent'].includes(n)) return 'Highest';
  if (['high', 'major', 'p1', 'p2'].includes(n)) return 'High';
  if (['low', 'minor', 'p4'].includes(n)) return 'Low';
  if (['lowest', 'trivial', 'p5'].includes(n)) return 'Lowest';
  return 'Medium';
}

function fieldTextValues(value) {
  if (value == null) return [];
  const list = Array.isArray(value) ? value : [value];
  return list
    .map((v) => (typeof v === 'object' ? v?.value ?? v?.name ?? v?.title ?? v?.displayName : v))
    .filter((v) => v != null)
    .map((v) => String(v).toLowerCase());
}

export function resolveTeamId(fields, projectKey, config) {
  if (config.teamMapping.mode === 'field' && config.teamMapping.teamField) {
    const values = fieldTextValues(fields?.[config.teamMapping.teamField]);
    const team = config.teams.find((t) => t.fieldValues.some((fv) => values.includes(fv)));
    if (team) return team.id;
  }
  const byProject = config.teams.find((t) => t.projectKeys.includes(projectKey));
  return byProject ? byProject.id : 'unassigned';
}

/** Jira sprint field -> Sprint[] (handles the object form used by Jira Cloud). */
export function parseSprints(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((s) => s && typeof s === 'object' && s.id != null)
    .map((s) => ({
      id: String(s.id),
      name: String(s.name ?? `Sprint ${s.id}`),
      state: ['active', 'closed', 'future'].includes(String(s.state).toLowerCase()) ? String(s.state).toLowerCase() : 'future',
      startDate: s.startDate ?? null,
      endDate: s.completeDate ?? s.endDate ?? null,
    }));
}

function cleanText(text, max = 240) {
  const s = String(text ?? '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function redactName(name) {
  return String(name)
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + '.')
    .join(' ');
}

function toNumberOrNull(v) {
  const n = typeof v === 'number' ? v : Number.parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

/** Walk the changelog for status transitions. */
export function analyseChangelog(changelog, statusIndex, config) {
  const histories = [...(changelog?.histories ?? [])].sort((a, b) => Date.parse(a.created) - Date.parse(b.created));
  let lastStatusChange = null;
  let firstInProgress = null;
  for (const h of histories) {
    for (const item of h.items ?? []) {
      if (item.field !== 'status' && item.fieldId !== 'status') continue;
      lastStatusChange = h.created;
      const cat = categorizeStatus(item.toString, statusIndex.get(String(item.to))?.categoryKey ?? null, config);
      if (!firstInProgress && (cat === 'inprogress' || cat === 'review' || cat === 'blocked')) {
        firstInProgress = h.created;
      }
    }
  }
  return { lastStatusChange, firstInProgress };
}

/** Raw Jira issue -> { issue, sprints } */
export function transformIssue(raw, ctx) {
  const { config, statusIndex } = ctx;
  const f = raw.fields ?? {};
  const projectKey = String(f.project?.key ?? raw.key.split('-')[0]).toUpperCase();
  const statusName = f.status?.name ?? 'Unknown';
  const statusCatKey = f.status?.statusCategory?.key ?? statusIndex.get(String(f.status?.id))?.categoryKey ?? null;
  const statusCategory = categorizeStatus(statusName, statusCatKey, config);
  const { lastStatusChange, firstInProgress } = analyseChangelog(raw.changelog, statusIndex, config);
  const flaggedRaw = f[config.fields.flagged];
  const flagged = Array.isArray(flaggedRaw) ? flaggedRaw.length > 0 : Boolean(flaggedRaw);
  const sprints = parseSprints(f[config.fields.sprint]);
  const assigneeName = f.assignee?.displayName ?? null;

  const issue = {
    key: String(raw.key),
    summary: cleanText(f.summary),
    type: mapIssueType(f.issuetype?.name),
    status: cleanText(statusName, 60),
    statusCategory,
    priority: mapPriority(f.priority?.name),
    assignee: assigneeName ? (config.redactAssignees ? redactName(assigneeName) : cleanText(assigneeName, 80)) : null,
    teamId: resolveTeamId(f, projectKey, config),
    projectKey,
    storyPoints: toNumberOrNull(f[config.fields.storyPoints]),
    sprintIds: sprints.map((s) => s.id),
    flagged,
    created: f.created,
    updated: f.updated ?? f.created,
    statusChangedAt: lastStatusChange ?? f.created,
    inProgressAt: firstInProgress ?? null,
    resolvedAt: statusCategory === 'done' ? (f.resolutiondate ?? lastStatusChange ?? f.updated ?? null) : null,
    labels: (f.labels ?? []).slice(0, 10).map((l) => cleanText(l, 40)),
  };
  return { issue, sprints };
}

export function classifyRelease(name, description, config) {
  return config.regulatoryPattern.test(`${name} ${description ?? ''}`) ? 'regulatory' : 'release';
}

/**
 * Assemble the full snapshot.
 * @param {object} input
 * @param {any[]} input.rawIssues        issues from /rest/api/3/search/jql (with changelog)
 * @param {any[]} input.statuses         /rest/api/3/status
 * @param {Record<string, string>} input.projectNames  key -> display name
 * @param {Array<{projectKey:string, version:any, counts?:{issuesCount:number, issuesUnresolvedCount:number}}>} input.versions
 * @param {ReturnType<typeof normalizeConfig>} input.config
 * @param {string} input.jiraBaseUrl
 * @param {Date} [input.now]
 */
export function buildSnapshot({ rawIssues, statuses, projectNames = {}, versions = [], config, jiraBaseUrl, now = new Date() }) {
  const statusIndex = buildStatusIndex(statuses);
  const ctx = { config, statusIndex };

  const issues = [];
  const sprintMap = new Map();
  const sprintTeamVotes = new Map();

  for (const raw of rawIssues ?? []) {
    if (!raw?.key) continue;
    const { issue, sprints } = transformIssue(raw, ctx);
    issues.push(issue);
    for (const s of sprints) {
      if (!sprintMap.has(s.id)) sprintMap.set(s.id, s);
      const votes = sprintTeamVotes.get(s.id) ?? new Map();
      votes.set(issue.teamId, (votes.get(issue.teamId) ?? 0) + 1);
      sprintTeamVotes.set(s.id, votes);
    }
  }

  const sprints = [...sprintMap.values()].map((s) => {
    const votes = [...(sprintTeamVotes.get(s.id) ?? new Map()).entries()].sort((a, b) => b[1] - a[1]);
    return { ...s, teamId: votes[0]?.[0] ?? null };
  });

  // Projects: every key that appears in config or in data.
  const projectKeys = new Set([...config.teams.flatMap((t) => t.projectKeys), ...issues.map((i) => i.projectKey)]);
  const projects = [...projectKeys].sort().map((key) => ({
    key,
    name: cleanText(projectNames[key] ?? key, 80),
    teamId: config.teams.find((t) => t.projectKeys.includes(key))?.id ?? issues.find((i) => i.projectKey === key)?.teamId ?? 'unassigned',
  }));

  const releasedCutoff = now.getTime() - config.includeReleasedVersionsDays * DAY_MS;
  const releases = [];
  for (const { projectKey, version: v, counts } of versions) {
    if (!v || v.archived) continue;
    if (v.released && (!v.releaseDate || Date.parse(v.releaseDate) < releasedCutoff)) continue;
    const total = counts?.issuesCount ?? 0;
    const unresolved = counts?.issuesUnresolvedCount ?? 0;
    releases.push({
      id: `${projectKey}-${v.id}`,
      name: cleanText(v.name, 80),
      projectKey,
      teamId: projects.find((p) => p.key === projectKey)?.teamId ?? 'unassigned',
      kind: classifyRelease(v.name, v.description, config),
      startDate: v.startDate ?? null,
      releaseDate: v.releaseDate ?? null,
      released: Boolean(v.released),
      totalIssues: total,
      doneIssues: Math.max(0, total - unresolved),
      description: v.description ? cleanText(v.description, 160) : undefined,
    });
  }
  for (const [i, m] of config.milestones.entries()) {
    releases.push({
      id: `milestone-${i}`,
      name: cleanText(m.name, 80),
      projectKey: String(m.projectKey ?? ''),
      teamId: String(m.teamId ?? projects.find((p) => p.key === m.projectKey)?.teamId ?? 'unassigned'),
      kind: m.kind === 'release' ? 'release' : m.kind === 'regulatory' ? 'regulatory' : 'milestone',
      startDate: m.startDate ?? null,
      releaseDate: m.releaseDate ?? null,
      released: Boolean(m.released),
      totalIssues: Number(m.totalIssues ?? 0),
      doneIssues: Number(m.doneIssues ?? 0),
      description: m.description ? cleanText(m.description, 160) : undefined,
    });
  }
  releases.sort((a, b) => (Date.parse(a.releaseDate ?? '') || Infinity) - (Date.parse(b.releaseDate ?? '') || Infinity));

  const teams = config.teams.map((t) => ({ id: t.id, name: t.name, projectKeys: t.projectKeys }));
  if (issues.some((i) => i.teamId === 'unassigned')) {
    teams.push({ id: 'unassigned', name: 'Unassigned', projectKeys: [] });
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    source: 'jira',
    generatedAt: now.toISOString(),
    jiraBaseUrl: String(jiraBaseUrl ?? '').replace(/\/+$/, ''),
    staleDays: config.staleDays,
    teams,
    projects,
    sprints,
    issues,
    releases,
  };
}

/** Stable fingerprint of the data, ignoring generatedAt, so the sync can skip no-op commits. */
export function snapshotFingerprint(snapshot) {
  const { generatedAt: _ignored, ...rest } = snapshot;
  const text = JSON.stringify(rest);
  // FNV-1a 32-bit: small and dependency-free; collisions only cost one skipped commit.
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0') + ':' + text.length;
}
