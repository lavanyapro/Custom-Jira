# Custom Jira

Our own Jira-style issue tracker for the five engineering teams (Firmware, Hardware, Clinical Software, QA / Regulatory, Mobile App). It doesn't need a Jira account. The app is hosted on **GitHub Pages**, and the tickets are stored in a shared **Supabase** database, so everyone works from the same board.

## What's in it

| Screen | What you can do |
|---|---|
| **Create issue form** | All the standard Jira fields: Project, Issue type (Story, Task, Bug, Epic, Sub-task), Summary, Description, Environment (bugs), Status, Priority, Assignee ("Assign to me"), Reporter, Team, Components, Labels, Epic / Parent, Sprint, Fix version, Story point estimate, Original estimate, Start and Due date, and a Flag. Required fields are checked. There's also a "Create another" option. Press **c** anywhere to open it. |
| **Issue detail** | Edit every field, change status, set a resolution, flag the issue, add sub-tasks or epic children, comment, see the full change history, copy a link, delete. |
| **Board** | A Kanban board of the active sprint (To Do · In Progress · In Review · Blocked · Done). Drag cards between columns. Filter with search, assignee avatars and "Only my issues". Cards show how many days work has sat in a status. |
| **Backlog** | Plan sprints: create, edit, start and complete them, and drag issues (or use "Move to") between sprints and the backlog. Point totals are shown per sprint. When you complete a sprint, unfinished work moves to the next sprint, a new one, or the backlog. |
| **Issues** | Search and filter every ticket across projects (type, status, priority, assignee, team). Sort columns, bookmark a filtered view by its URL, and **export to CSV**. |
| **Releases** | Fix versions, releases and regulatory milestones (510(k), IEC 62304 audit…) with progress bars, an "expected by today" marker and *At risk* / *Overdue* flags. |
| **Dashboard** | An executive view: active issues, sprint completion %, critical blockers, cycle time, team velocity, status by project, a blockers and aging table, and recent completions. Filter by team, project, sprint and date range. |
| **Settings** | Teams, projects (key, lead, components) and people. |

The data updates live. When someone moves a card, everyone else's screen changes within a second.

---

## Try it now (demo mode)

Until Supabase is connected, the site runs in **demo mode**. You pick a sample person, and realistic sample data is saved **in your own browser only**. Nothing is shared, and other people can't see your changes. Use this to try the app out, then connect Supabase for real use.

---

## Set up for the team (about 15 minutes, one time)

### 1. Create the Supabase project (free tier is enough for 60 people)
1. Sign up at <https://supabase.com> and click **New project**. For healthcare-adjacent data, pick a region close to you (for example EU or US).
2. Open **SQL Editor → New query** and paste in [`supabase/schema.sql`](supabase/schema.sql).
3. **Before you click Run**, find `array['your-company.com']` near the top and change it to your company's e-mail domain(s). Only signed-in people with those e-mail domains can read or write anything.
4. Click **Run**.

### 2. Configure sign-in
In Supabase, go to **Authentication**:
- **URL Configuration → Site URL**: your Pages address, e.g. `https://lavanyapro.github.io/Custom-Jira/`. Add the same address under **Redirect URLs**.
- **Providers → Email**: keep it enabled. Leave "Confirm email" on, so people must prove they own the address.
- Optional: under **Sign In / Providers**, turn off "Allow new users to sign up" once everyone has an account.

### 3. Connect the website to Supabase
In Supabase, go to **Project Settings → API** and copy the **Project URL** and the **anon public** key. Then in GitHub, go to **Settings → Secrets and variables → Actions → Variables** and add:

| Variable | Value |
|---|---|
| `SUPABASE_URL` | `https://xxxxxxxx.supabase.co` |
| `SUPABASE_ANON_KEY` | `eyJhbGciOi…` (the *anon public* key, **not** the service-role key) |
| `ORG_NAME` | optional, e.g. `Product & Engineering` |

The anon key is designed to be public. Security comes from the rules in `schema.sql`. **Never** put the `service_role` key in GitHub or in the app.

### 4. Turn on GitHub Pages
**Settings → Pages → Source: GitHub Actions.** Then go to **Actions → Deploy to GitHub Pages → Run workflow**. The site will be at `https://<user>.github.io/<repo>/`.

### 5. First sign-in
1. Open the site, choose **Create account**, confirm the e-mail and sign in.
2. Go to **Settings** and click **Create default teams & projects**. This adds the 5 teams and 7 projects (FWINC, FWMON, HWSEN, CSW, EHR, QREG, MOB). Rename or add more as needed.
3. Ask colleagues to sign up. Each person appears under **Settings → People** after their first sign-in, where you can set their team and job title.

---

## Local development

```bash
npm install
npm run dev        # http://localhost:5173 (demo mode unless .env.local is set)
npm run build      # type-check + production build into dist/
```

To use your Supabase database locally, copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

## Notes and limits

- **No patient data.** Don't put PHI in summaries, descriptions or comments. This is an engineering tracker, not a clinical system.
- **Attachments** aren't supported yet. Link to documents (SharePoint, Drive, DHF) in the description instead.
- **Workflow:** every project uses the same five statuses. Moving an issue to another project isn't supported; create a new one instead.
- **Permissions:** every allowed team member can edit everything, as in a default Jira setup. Each change is recorded in the issue's history with who made it.
- **Backups:** Supabase's free tier keeps daily backups for a limited time. The **Issues → Export CSV** button gives you a spreadsheet copy whenever you want one.

## Project layout

```
supabase/schema.sql              tables, issue-key counter, row-level security, realtime
src/types.ts                     data model (issues, sprints, releases, teams, people…)
src/lib/issueLogic.ts            field rules: validation, status timestamps, change history
src/lib/metrics.ts               dashboard calculations
src/store/                       data layer: Supabase store, in-browser demo store, React context
src/components/IssueForm.tsx     the Jira-style issue form (create + edit)
src/components/IssueDetail.tsx   issue panel: fields, sub-tasks, comments, history
src/pages/                       Board, Backlog, Issues, Releases, Dashboard, Settings, Login
src/data/seed.ts                 demo data for the 5 teams
.github/workflows/deploy.yml     build + deploy to GitHub Pages on every push to main
```
