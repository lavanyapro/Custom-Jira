// Minimal Jira Cloud REST API v3 client. Environment-agnostic: the caller
// supplies `request(path, init)` which performs the HTTP call (with auth in
// Node, or through the Vite dev proxy in the browser) and returns parsed JSON,
// throwing an Error with a numeric `.status` on non-2xx responses.

import { buildJql, buildSnapshot, issueFields, resolveProjectKeys } from './transform.mjs';

const PAGE_SIZE = 100;
const MAX_ISSUES = 20_000;

/**
 * @param {(path: string, init?: { method?: string, body?: any }) => Promise<any>} request
 */
export function createJiraClient(request) {
  /**
   * Search with the enhanced endpoint (POST /rest/api/3/search/jql, token
   * pagination). Falls back to the classic POST /rest/api/3/search (startAt
   * pagination) on sites where the new endpoint is not available.
   */
  async function searchAll({ jql, fields, expand = 'changelog', onPage }) {
    const issues = [];
    try {
      let nextPageToken;
      do {
        const page = await request('/rest/api/3/search/jql', {
          method: 'POST',
          body: { jql, fields, expand, maxResults: PAGE_SIZE, ...(nextPageToken ? { nextPageToken } : {}) },
        });
        issues.push(...(page.issues ?? []));
        onPage?.(issues.length);
        nextPageToken = page.isLast ? undefined : page.nextPageToken;
      } while (nextPageToken && issues.length < MAX_ISSUES);
      return issues;
    } catch (err) {
      if (![404, 405, 410].includes(err?.status)) throw err;
      issues.length = 0;
    }
    // Legacy fallback.
    let startAt = 0;
    let total = Infinity;
    while (startAt < total && issues.length < MAX_ISSUES) {
      const page = await request('/rest/api/3/search', {
        method: 'POST',
        body: { jql, fields, expand: [expand], startAt, maxResults: PAGE_SIZE },
      });
      const batch = page.issues ?? [];
      issues.push(...batch);
      onPage?.(issues.length);
      total = page.total ?? 0;
      if (!batch.length) break;
      startAt += batch.length;
    }
    return issues;
  }

  return {
    searchAll,
    getStatuses: () => request('/rest/api/3/status'),
    getProject: (key) => request(`/rest/api/3/project/${encodeURIComponent(key)}`),
    getVersions: (key) => request(`/rest/api/3/project/${encodeURIComponent(key)}/versions`),
    getVersionCounts: (id) => request(`/rest/api/3/version/${encodeURIComponent(id)}/unresolvedIssueCount`),
  };
}

/** Fetch everything the dashboard needs and return a DashboardSnapshot. */
export async function fetchSnapshot({ request, config, projectKeys: explicitKeys, jiraBaseUrl, now = new Date(), log = () => {} }) {
  const client = createJiraClient(request);
  const projectKeys = resolveProjectKeys(config, explicitKeys);
  if (!projectKeys.length) throw new Error('No Jira project keys configured (set JIRA_PROJECT_KEYS or teams[].projectKeys).');

  log(`Projects: ${projectKeys.join(', ')}`);
  const statuses = await client.getStatuses();

  const projectNames = {};
  const versions = [];
  for (const key of projectKeys) {
    try {
      const p = await client.getProject(key);
      projectNames[key] = p?.name ?? key;
    } catch (err) {
      log(`  ! could not read project ${key}: ${err.message}`);
      continue;
    }
    try {
      const list = (await client.getVersions(key)) ?? [];
      const cutoff = now.getTime() - (config.includeReleasedVersionsDays ?? 21) * 86_400_000;
      const relevant = list.filter((v) => !v.archived && (!v.released || (v.releaseDate && Date.parse(v.releaseDate) >= cutoff)));
      for (const v of relevant) {
        let counts;
        try {
          counts = await client.getVersionCounts(v.id);
        } catch {
          counts = undefined;
        }
        versions.push({ projectKey: key, version: v, counts });
      }
    } catch (err) {
      log(`  ! could not read versions for ${key}: ${err.message}`);
    }
  }

  const jql = buildJql(projectKeys, config.lookbackDays);
  log(`JQL: ${jql}`);
  const rawIssues = await client.searchAll({
    jql,
    fields: issueFields(config),
    onPage: (n) => log(`  fetched ${n} issues…`),
  });

  return buildSnapshot({ rawIssues, statuses, projectNames, versions, config, jiraBaseUrl, now });
}
