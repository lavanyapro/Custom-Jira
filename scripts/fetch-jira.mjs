#!/usr/bin/env node
// Pulls Jira Cloud data and writes the sanitized dashboard snapshot to
// public/data/jira-snapshot.json. Runs in GitHub Actions (sync-jira.yml) with
// credentials from GitHub Secrets, or locally with a .env.local file.
//
// Env:
//   JIRA_BASE_URL      https://your-company.atlassian.net          (required)
//   JIRA_EMAIL         Atlassian account email for the API token   (required)
//   JIRA_API_TOKEN     https://id.atlassian.com/manage-profile/security/api-tokens (required)
//   JIRA_PROJECT_KEYS  comma-separated keys; defaults to all keys in config/dashboard.config.json
//   DASHBOARD_CONFIG   path to config (default config/dashboard.config.json)
//   SNAPSHOT_PATH      output path (default public/data/jira-snapshot.json)
//
// Exit codes: 0 = written or unchanged, 1 = error. Writes "changed=true|false"
// to $GITHUB_OUTPUT when running in Actions.

import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeConfig, snapshotFingerprint } from './lib/transform.mjs';
import { fetchSnapshot } from './lib/jiraClient.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function loadDotEnvLocal() {
  // Tiny .env.local reader for local runs; Actions passes real env vars.
  for (const name of ['.env.local', '.env']) {
    const file = resolve(ROOT, name);
    if (!existsSync(file)) continue;
    const text = await readFile(file, 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

function requireEnv(name) {
  const v = process.env[name]?.trim();
  if (!v) throw new Error(`Missing required environment variable ${name}`);
  return v;
}

function makeRequest(baseUrl, email, token) {
  const auth = 'Basic ' + Buffer.from(`${email}:${token}`).toString('base64');
  return async function request(path, init = {}) {
    const url = baseUrl + path;
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(url, {
        method: init.method ?? 'GET',
        headers: {
          Authorization: auth,
          Accept: 'application/json',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: init.body ? JSON.stringify(init.body) : undefined,
      });
      if ((res.status === 429 || res.status >= 500) && attempt < 5) {
        const wait = Number(res.headers.get('retry-after')) * 1000 || 1000 * 2 ** attempt;
        console.log(`  ${res.status} from Jira, retrying in ${Math.round(wait / 1000)}s…`);
        await new Promise((r) => setTimeout(r, wait));
        continue;
      }
      if (!res.ok) {
        const body = (await res.text()).slice(0, 300);
        const err = new Error(`${init.method ?? 'GET'} ${path} -> ${res.status} ${res.statusText}: ${body}`);
        err.status = res.status;
        throw err;
      }
      return res.status === 204 ? null : res.json();
    }
  };
}

async function main() {
  await loadDotEnvLocal();
  const baseUrl = requireEnv('JIRA_BASE_URL').replace(/\/+$/, '');
  if (!/^https:\/\//.test(baseUrl)) throw new Error('JIRA_BASE_URL must start with https://');
  const email = requireEnv('JIRA_EMAIL');
  const token = requireEnv('JIRA_API_TOKEN');

  const configPath = resolve(ROOT, process.env.DASHBOARD_CONFIG || 'config/dashboard.config.json');
  const outPath = resolve(ROOT, process.env.SNAPSHOT_PATH || 'public/data/jira-snapshot.json');
  const config = normalizeConfig(JSON.parse(await readFile(configPath, 'utf8')));

  const started = Date.now();
  const snapshot = await fetchSnapshot({
    request: makeRequest(baseUrl, email, token),
    config,
    projectKeys: process.env.JIRA_PROJECT_KEYS,
    jiraBaseUrl: baseUrl,
    log: (m) => console.log(m),
  });

  let changed = true;
  if (existsSync(outPath)) {
    try {
      const previous = JSON.parse(await readFile(outPath, 'utf8'));
      changed = snapshotFingerprint(previous) !== snapshotFingerprint(snapshot);
    } catch {
      changed = true;
    }
  }

  if (changed) {
    await mkdir(dirname(outPath), { recursive: true });
    await writeFile(outPath, JSON.stringify(snapshot) + '\n', 'utf8');
  }

  const unassigned = snapshot.issues.filter((i) => i.teamId === 'unassigned').length;
  console.log(
    `${changed ? 'Wrote' : 'Unchanged:'} ${snapshot.issues.length} issues, ${snapshot.sprints.length} sprints, ` +
      `${snapshot.releases.length} releases in ${((Date.now() - started) / 1000).toFixed(1)}s` +
      (unassigned ? ` (${unassigned} issues not mapped to a team; check config/dashboard.config.json)` : ''),
  );
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
}

main().catch((err) => {
  // Never print credentials: messages contain only the path and Jira's error text.
  console.error(`Jira sync failed: ${err.message}`);
  process.exit(1);
});
