# Engineering Delivery Dashboard (Jira, multi-project)

A single page that shows leadership and team leads where delivery stands across all five teams and every Jira project, without clicking through individual boards. It is a static React app on **GitHub Pages**. A scheduled **GitHub Actions** job pulls data from Jira Cloud.

- **Company overview, or one team**: filter by team, Jira project, sprint and date range. Filters are kept in the URL, so you can bookmark or share a filtered view.
- **KPI cards**: active issues (Stories / Bugs / Tasks), sprint completion (% of committed story points), critical blockers (shown amber or red when there are any) and average cycle time (In Progress → Done).
- **Charts**: team velocity and workload (completed vs. remaining points per team; the trend of recent sprints when one team is selected), and issue status distribution per project.
- **Releases and milestones**: progress bars for Jira fix versions and regulatory milestones, with an "expected by today" marker and *At risk* / *Overdue* flags.
- **Action tables**: critical blockers and aging issues (blocked, flagged, or in progress / review with no status change for more than 5 days), with links to Jira. A feed of recent high-impact completions.
- **Demo mode**: realistic data for the Firmware, Hardware, Clinical Software, QA/Regulatory and Mobile App teams. The dashboard works before Jira is connected.

```
┌─────────────── GitHub Actions (every 30 min) ──────────────┐
│ sync-jira.yml                                              │
│   node scripts/fetch-jira.mjs  ── Jira Cloud REST API v3   │
│     (secrets: JIRA_BASE_URL / EMAIL / API_TOKEN)           │
│   → public/data/jira-snapshot.json  (sanitized, committed) │
│   → triggers deploy.yml                                    │
└────────────────────────────────────────────────────────────┘
               │
deploy.yml: npm run build → GitHub Pages
               │
Browser: fetch ./data/jira-snapshot.json  (same origin: no CORS, no tokens)
```

The browser never talks to Jira and never sees a credential. It reads only the static JSON file that the sync job produced.

---

## 1. One-time setup

### a) Turn on GitHub Pages
**Settings → Pages → Build and deployment → Source: _GitHub Actions_.**
The first `deploy.yml` run fails until this is set. Re-run it from the **Actions** tab afterwards.

### b) Create a Jira API token
Use a dedicated service account with **read-only (Browse projects)** access to the projects you want to show. This is better than a personal account.
Create the token at <https://id.atlassian.com/manage-profile/security/api-tokens>.

### c) Add repository secrets
**Settings → Secrets and variables → Actions → New repository secret**

| Secret | Example | Notes |
|---|---|---|
| `JIRA_BASE_URL` | `https://your-company.atlassian.net` | No trailing slash. Also used for "open in Jira" links. |
| `JIRA_EMAIL` | `jira-dashboard@your-company.com` | The account that owns the token. |
| `JIRA_API_TOKEN` | `ATATT3x…` | From step b. |
| `JIRA_PROJECT_KEYS` | `FWINC,FWMON,HWSEN,CSW,EHR,QREG,MOB` | Optional. Defaults to every key in `config/dashboard.config.json`. Can also be a repository *variable*. |

Optional repository **variable**: `DASHBOARD_ORG_NAME` sets the subtitle under the title (default "Product & Engineering").

Until the secrets exist, the sync job skips itself with a warning instead of failing, and the site shows demo data.

### d) Map your teams (`config/dashboard.config.json`)
Edit the file on `main`. Each sync run reads it.

**Option 1: each team owns whole projects** (default, `"mode": "project"`)

```json
"teamMapping": { "mode": "project", "teamField": null },
"teams": [
  { "id": "firmware", "name": "Firmware", "projectKeys": ["FWINC", "FWMON"] },
  { "id": "hardware", "name": "Hardware", "projectKeys": ["HWSEN"] }
]
```

**Option 2: teams share projects and are told apart by a custom field** (Atlassian *Team* field, a select list, a component-style field and so on)

```json
"teamMapping": { "mode": "field", "teamField": "customfield_10001" },
"teams": [
  { "id": "firmware", "name": "Firmware", "projectKeys": ["PLAT"], "fieldValues": ["Firmware", "FW"] }
]
```

`fieldValues` is matched case-insensitively against the field's value, name or title. Issues that match no team fall back to the team that owns their project. If nothing matches, they appear under **Unassigned**, and the sync log reports how many there are.

**Custom field IDs differ on every Jira site.** Check these three:

| Key in `fields` | Default | How to find yours |
|---|---|---|
| `storyPoints` | `customfield_10016` | Open `https://<site>/rest/api/3/field` and search for "Story point estimate" (team-managed) or "Story Points" (company-managed). |
| `sprint` | `customfield_10020` | The field named "Sprint". |
| `flagged` | `customfield_10021` | The field named "Flagged". |

Other settings:

- `statusMap.review` / `statusMap.blocked`: Jira has only 3 status categories. Status names listed here go into the dashboard's *In Review / QA* and *Blocked* buckets.
- `regulatoryReleasePattern`: fix versions whose name or description matches this pattern (510(k), FDA, IEC, ISO, Audit…) are tagged *Regulatory*.
- `milestones`: milestones that are not Jira versions, for example `{ "name": "ISO 13485 recertification", "projectKey": "QREG", "teamId": "qareg", "kind": "regulatory", "startDate": "2026-10-01", "releaseDate": "2027-02-15", "totalIssues": 12, "doneIssues": 5 }`.
- `lookbackDays` (120): how far back completed work is fetched.
- `staleDays` (5): the threshold for "aging".
- `redactAssignees`: `true` publishes initials only (see Security below).

### e) Run the first sync
**Actions → Sync Jira data → Run workflow.** When it finishes, it commits `public/data/jira-snapshot.json` and starts **Deploy to GitHub Pages**. Your dashboard is at `https://<user>.github.io/<repo>/`.

---

## 2. Security and data exposure: read this before connecting real data

- **Anything the sync commits is as visible as this repository, and the Pages site is public by default.** This repository is currently **public**. If you connect Jira as it stands, ticket keys, summaries, assignee names and release names become readable by anyone. For a medical-device company, decide on one of these before the first real sync:
  1. **Make the repository private.** Publishing Pages from a private repo needs a paid GitHub plan. The *site* is still public unless you are on GitHub Enterprise Cloud and set Pages visibility to private (access control).
  2. **Reduce what is published.** Set `redactAssignees: true`, narrow `JIRA_PROJECT_KEYS`, and keep sensitive work in projects the service account cannot browse.
  3. **Host it behind your SSO** (Cloudflare Access, Azure Static Web Apps with Entra ID and similar). Point them at the `dist/` folder this build produces.
- The sync keeps only the fields in `src/types.ts`. Descriptions, comments, attachments, e-mail addresses and account IDs are never written. Summaries are trimmed to 240 characters. **Never put patient data (PHI) in Jira summaries.**
- Tokens exist only in GitHub Secrets and the Actions runner. The browser bundle contains no credentials. `index.html` asks search engines not to index the site.

---

## 3. Local development

```bash
npm install
npm run dev            # http://localhost:5173 — starts in "Jira data" mode, falls back to Demo
npm run build          # type-check + production build into dist/
npm run preview        # serve dist/ locally
npm run test:transform # offline test of the Jira → snapshot transform
```

To pull real data locally, copy `.env.example` to `.env.local`, fill it in, then:

```bash
npm run sync           # writes public/data/jira-snapshot.json (don't commit it from your machine if the repo is public)
```

In `npm run dev` there is a third source, **Live (dev proxy)**. It queries Jira directly through the Vite dev server, which adds your token server-side. This is for local work only. The hosted site is static and always reads the snapshot.

Append `?demo=1` to any URL to open straight into demo mode.

---

## 4. How the numbers are calculated

| Metric | Definition |
|---|---|
| Total active issues | Open issues (status category not Done) matching the team, project and sprint filters. |
| Sprint completion | Done story points ÷ all story points of issues in the selected sprint, or in the active sprints of the selected team(s). Ignores the date filter. |
| Critical blockers | Open issues that are *Blocked* or *Flagged* **and** High / Highest priority (Critical/Blocker/Major are mapped onto these). |
| Average cycle time | Days from the first move into an in-progress / review status to resolution, for issues resolved within the date range. The median is shown alongside. |
| Days stagnant | Days since the issue's last status change. |
| Date range | Open work is always included. Completed work is included only if it was resolved within the range. |
| Release progress | Resolved ÷ total issues in the fix version (from Jira's version counts). *At risk* means more than 15 points behind the straight-line expectation between the version's start and release dates. |

---

## 5. Project layout

```
config/dashboard.config.json      team ↔ project/field mapping, custom field IDs, thresholds
scripts/fetch-jira.mjs            sync entry point (Node 22, no dependencies)
scripts/lib/jiraClient.mjs        Jira REST v3 client: /search/jql with token paging, legacy /search fallback, versions
scripts/lib/transform.mjs         pure Jira → snapshot transform (shared with the browser's dev "Live" mode)
scripts/test-transform.mjs        offline tests with canned API responses
src/services/jiraService.ts       data access: snapshot / demo / live-via-dev-proxy
src/data/mockJiraData.ts          deterministic demo data for 5 teams, 7 projects
src/lib/metrics.ts                filtering + all KPI / chart / table calculations
src/components/…                  Header, FilterBar, KPICards, charts, ReleaseTimeline, BlockerTable, RecentCompletions
.github/workflows/sync-jira.yml   every 30 min + manual
.github/workflows/deploy.yml      build + Pages on push to main / after each sync
```

### Notes
- Atlassian retired `GET/POST /rest/api/3/search` in favour of `/rest/api/3/search/jql`. The client uses the new endpoint and falls back to the old one on sites that still have it.
- GitHub can start scheduled workflows several minutes late. In public repositories it disables them after 60 days without repository activity. The sync's own commits normally keep the repository active, but check the Actions tab if updates stop.
- The sync commits only when the data actually changed, so quiet periods don't flood the history. During working hours that is most runs.
