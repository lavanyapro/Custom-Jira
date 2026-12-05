#!/usr/bin/env node
// Offline check of the Jira -> snapshot pipeline using canned API responses.
// Exercises pagination, the legacy-endpoint fallback, status mapping, the
// changelog walk, team mapping and release classification. No network needed.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizeConfig, snapshotFingerprint } from './lib/transform.mjs';
import { fetchSnapshot } from './lib/jiraClient.mjs';

const config = normalizeConfig(JSON.parse(await readFile(new URL('../config/dashboard.config.json', import.meta.url), 'utf8')));
const now = new Date('2026-12-05T12:00:00Z');

const statuses = [
  { id: '1', name: 'To Do', statusCategory: { key: 'new' } },
  { id: '3', name: 'In Progress', statusCategory: { key: 'indeterminate' } },
  { id: '4', name: 'In Review', statusCategory: { key: 'indeterminate' } },
  { id: '5', name: 'Blocked', statusCategory: { key: 'indeterminate' } },
  { id: '10', name: 'Done', statusCategory: { key: 'done' } },
];
const st = (id) => {
  const s = statuses.find((x) => x.id === id);
  return { id, name: s.name, statusCategory: s.statusCategory };
};
const sprint = { id: 41, name: 'FW Sprint 41', state: 'active', startDate: '2026-11-30T09:00:00Z', endDate: '2026-12-11T17:00:00Z' };

const issue = (key, statusId, extra = {}, histories = []) => ({
  key,
  fields: {
    summary: `Summary for ${key}\twith  tabs`,
    issuetype: { name: extra.type ?? 'Story' },
    status: st(statusId),
    priority: { name: extra.priority ?? 'Medium' },
    assignee: { displayName: 'Dana Whitfield', emailAddress: 'secret@example.com', accountId: 'abc' },
    project: { key: key.split('-')[0] },
    created: '2026-11-20T09:00:00.000+0000',
    updated: '2026-12-04T09:00:00.000+0000',
    resolutiondate: statusId === '10' ? '2026-12-03T15:00:00.000+0000' : null,
    labels: ['iec-62304'],
    customfield_10016: extra.points ?? 3,
    customfield_10020: [sprint],
    customfield_10021: extra.flagged ? [{ value: 'Impediment' }] : null,
  },
  changelog: { histories },
});

const pages = [
  {
    issues: [
      issue('FWINC-1', '10', { priority: 'Critical', points: 5 }, [
        { created: '2026-11-25T10:00:00.000+0000', items: [{ field: 'status', from: '1', to: '3', toString: 'In Progress' }] },
        { created: '2026-12-03T15:00:00.000+0000', items: [{ field: 'status', from: '3', to: '10', toString: 'Done' }] },
      ]),
      issue('FWINC-2', '5', { priority: 'High', type: 'Bug', flagged: true }, [
        { created: '2026-11-26T10:00:00.000+0000', items: [{ field: 'status', from: '1', to: '5', toString: 'Blocked' }] },
      ]),
    ],
    nextPageToken: 'p2',
    isLast: false,
  },
  { issues: [issue('MOB-7', '4', { type: 'Task' }), issue('ZZZ-1', '1')], isLast: true },
];

let searchCalls = 0;
async function request(path, init = {}) {
  if (path === '/rest/api/3/status') return statuses;
  if (/\/rest\/api\/3\/project\/[^/]+$/.test(path)) return { name: `Project ${path.split('/').pop()}` };
  if (path.endsWith('/versions')) {
    return path.includes('FWINC')
      ? [
          { id: '100', name: 'NeoTherm FW 4.2', released: false, releaseDate: '2027-01-15' },
          { id: '101', name: 'FDA 510(k) Submission', released: false, releaseDate: '2027-03-01' },
          { id: '102', name: 'Old release', released: true, releaseDate: '2025-01-01' },
        ]
      : [];
  }
  if (path.includes('/unresolvedIssueCount')) return { issuesCount: 10, issuesUnresolvedCount: 4 };
  if (path === '/rest/api/3/search/jql') {
    assert.equal(init.method, 'POST');
    assert.ok(init.body.jql.includes('project in ('));
    assert.ok(init.body.fields.includes('customfield_10016'));
    return init.body.nextPageToken === 'p2' ? pages[1] : (searchCalls++, pages[0]);
  }
  const err = new Error(`unexpected ${path}`);
  err.status = 404;
  throw err;
}

const snap = await fetchSnapshot({ request, config, projectKeys: 'FWINC,MOB,ZZZ', jiraBaseUrl: 'https://acme.atlassian.net/', now });

assert.equal(snap.issues.length, 4, 'all pages fetched');
const byKey = Object.fromEntries(snap.issues.map((i) => [i.key, i]));
assert.equal(byKey['FWINC-1'].statusCategory, 'done');
assert.equal(byKey['FWINC-1'].priority, 'Highest');
assert.equal(byKey['FWINC-1'].inProgressAt, '2026-11-25T10:00:00.000+0000');
assert.equal(byKey['FWINC-1'].teamId, 'firmware');
assert.equal(byKey['FWINC-2'].statusCategory, 'blocked');
assert.equal(byKey['FWINC-2'].flagged, true);
assert.equal(byKey['FWINC-2'].statusChangedAt, '2026-11-26T10:00:00.000+0000');
assert.equal(byKey['MOB-7'].statusCategory, 'review');
assert.equal(byKey['MOB-7'].teamId, 'mobile');
assert.equal(byKey['ZZZ-1'].teamId, 'unassigned');
assert.equal(byKey['FWINC-2'].summary, 'Summary for FWINC-2 with tabs', 'control chars stripped');
assert.ok(!JSON.stringify(snap).includes('secret@example.com'), 'emails never leave the sync');
assert.ok(!JSON.stringify(snap).includes('"accountId"'), 'account ids never leave the sync');
assert.equal(snap.jiraBaseUrl, 'https://acme.atlassian.net');
assert.equal(snap.sprints.length, 1);
assert.equal(snap.sprints[0].teamId, 'firmware');
assert.equal(snap.releases.length, 2, 'old released version filtered out');
assert.equal(snap.releases.find((r) => r.name.startsWith('FDA')).kind, 'regulatory');
assert.equal(snap.releases[0].doneIssues, 6);
assert.ok(snap.teams.some((t) => t.id === 'unassigned'));

// Fingerprint ignores generatedAt only.
const later = { ...snap, generatedAt: '2030-01-01T00:00:00Z' };
assert.equal(snapshotFingerprint(snap), snapshotFingerprint(later));
assert.notEqual(snapshotFingerprint(snap), snapshotFingerprint({ ...snap, issues: snap.issues.slice(1) }));

// Legacy fallback when /search/jql is unavailable.
async function legacyRequest(path, init = {}) {
  if (path === '/rest/api/3/search/jql') {
    const err = new Error('gone');
    err.status = 410;
    throw err;
  }
  if (path === '/rest/api/3/search') {
    const all = [...pages[0].issues, ...pages[1].issues];
    return { total: all.length, issues: all.slice(init.body.startAt, init.body.startAt + 3) };
  }
  return request(path, init);
}
const legacy = await fetchSnapshot({ request: legacyRequest, config, projectKeys: 'FWINC,MOB', jiraBaseUrl: 'https://acme.atlassian.net', now });
assert.equal(legacy.issues.length, 4, 'legacy pagination');

// Redaction option.
const redacted = await fetchSnapshot({ request, config: { ...config, redactAssignees: true }, projectKeys: 'FWINC', jiraBaseUrl: 'x', now });
assert.equal(redacted.issues[0].assignee, 'D. W.');

console.log(`transform tests passed (${snap.issues.length} issues, ${snap.releases.length} releases)`);
