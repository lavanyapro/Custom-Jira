import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Comment, HistoryEntry, Issue, IssueInput, IssuePatch, Member, Project, Release, Sprint, Team, Workspace } from '../types.ts';
import { applyPatch, createIssue as buildIssue, uid } from '../lib/issueLogic.ts';
import { generateSeed } from '../data/seed.ts';
import { createStore } from './index.ts';
import { resetLocalDemo } from './localStore.ts';
import type { AuthUser, DataStore } from './types.ts';

type Phase = 'starting' | 'signedOut' | 'loading' | 'ready' | 'error';

export interface Toast {
  id: string;
  tone: 'info' | 'error' | 'success';
  text: string;
}

interface Ctx {
  phase: Phase;
  error: string | null;
  store: DataStore | null;
  ws: Workspace;
  user: AuthUser | null;
  me: Member | null;
  toasts: Toast[];
  notify: (text: string, tone?: Toast['tone']) => void;
  dismissToast: (id: string) => void;
  reload: () => Promise<void>;

  createIssue: (input: IssueInput) => Promise<Issue>;
  updateIssue: (id: string, patch: IssuePatch) => Promise<void>;
  deleteIssue: (id: string) => Promise<void>;
  addComment: (issueId: string, body: string) => Promise<void>;
  deleteComment: (id: string) => Promise<void>;

  saveSprint: (sprint: Sprint) => Promise<void>;
  completeSprint: (sprintId: string, moveOpenTo: string | null) => Promise<void>;
  deleteSprint: (sprintId: string) => Promise<void>;
  saveRelease: (release: Release) => Promise<void>;
  deleteRelease: (id: string) => Promise<void>;
  saveProject: (project: Project) => Promise<void>;
  saveTeam: (team: Team) => Promise<void>;
  saveMember: (member: Member) => Promise<void>;
  bootstrapDefaults: () => Promise<void>;
  resetDemo: () => Promise<void>;
  signOut: () => Promise<void>;
}

const EMPTY: Workspace = { teams: [], members: [], projects: [], sprints: [], releases: [], issues: [], comments: [], history: [] };

const WorkspaceContext = createContext<Ctx | null>(null);

function upsertIn<T extends { id: string }>(list: T[], rows: T[]): T[] {
  const map = new Map(list.map((x) => [x.id, x]));
  for (const r of rows) map.set(r.id, r);
  return [...map.values()];
}

function displayNameFromEmail(email: string) {
  return email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join(' ');
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<DataStore | null>(null);
  const [phase, setPhase] = useState<Phase>('starting');
  const [error, setError] = useState<string | null>(null);
  const [ws, setWs] = useState<Workspace>(EMPTY);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const wsRef = useRef(ws);
  wsRef.current = ws;

  const notify = useCallback((text: string, tone: Toast['tone'] = 'info') => {
    const id = uid();
    setToasts((t) => [...t.slice(-3), { id, tone, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 8000 : 4000);
  }, []);
  const dismissToast = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const loadFor = useCallback(
    async (s: DataStore, u: AuthUser | null) => {
      if (!u) {
        setPhase('signedOut');
        setWs(EMPTY);
        return;
      }
      setPhase((p) => (p === 'ready' ? p : 'loading'));
      try {
        let data = await s.load();
        if (s.kind === 'supabase' && !data.members.some((m) => m.id === u.id)) {
          const me: Member = { id: u.id, name: displayNameFromEmail(u.email), email: u.email, teamId: null, title: null };
          await s.upsert('members', [me]);
          data = { ...data, members: [...data.members, me] };
        }
        setWs(data);
        setError(null);
        setPhase('ready');
      } catch (e) {
        const msg = (e as Error).message;
        setError(
          /row-level security|permission denied/i.test(msg)
            ? `Your account (${u.email}) is not allowed to use this tracker. Sign in with your company e-mail, or ask an admin to add your domain in supabase/schema.sql.`
            : msg,
        );
        setPhase('error');
      }
    },
    [],
  );

  // Boot: pick the backend, restore the session, subscribe to changes.
  useEffect(() => {
    let cancelled = false;
    let unsubAuth = () => {};
    let unsubData = () => {};
    (async () => {
      try {
        const s = await createStore();
        if (cancelled) return;
        setStore(s);
        let currentId: string | null = null;
        const u = await s.currentUser();
        currentId = u?.id ?? null;
        setUser(u);
        await loadFor(s, u);
        unsubAuth = s.onAuthChange((nu) => {
          if ((nu?.id ?? null) === currentId) return;
          currentId = nu?.id ?? null;
          setUser(nu);
          void loadFor(s, nu);
        });
        unsubData = s.subscribe(() => {
          void s.load().then(setWs).catch(() => {});
        });
      } catch (e) {
        setError((e as Error).message);
        setPhase('error');
      }
    })();
    return () => {
      cancelled = true;
      unsubAuth();
      unsubData();
    };
  }, [loadFor]);

  const reload = useCallback(async () => {
    if (store) await loadFor(store, user);
  }, [store, user, loadFor]);

  /** Optimistic update + save; on failure tell the user and reload the truth. */
  const run = useCallback(
    async (optimistic: (w: Workspace) => Workspace, persist: (s: DataStore) => Promise<void>, failText: string) => {
      if (!store) return;
      setWs((w) => optimistic(w));
      try {
        await persist(store);
      } catch (e) {
        notify(`${failText}: ${(e as Error).message}`, 'error');
        await loadFor(store, user);
        throw e;
      }
    },
    [store, user, loadFor, notify],
  );

  const meId = user?.id ?? null;

  const createIssue = useCallback(
    async (input: IssueInput) => {
      if (!store) throw new Error('Not ready');
      const project = wsRef.current.projects.find((p) => p.id === input.projectId);
      if (!project) throw new Error('Choose a project');
      const n = await store.nextIssueNumber(project.id);
      const maxRank = wsRef.current.issues.reduce((m, i) => Math.max(m, i.rank), 0);
      const issue = buildIssue(input, `${project.key}-${n}`, uid(), maxRank + 1);
      const created: HistoryEntry = { id: uid(), issueId: issue.id, actorId: meId, field: 'created', fromValue: null, toValue: issue.key, createdAt: issue.createdAt };
      await run(
        (w) => ({
          ...w,
          projects: w.projects.map((p) => (p.id === project.id ? { ...p, nextNumber: Math.max(p.nextNumber, n + 1) } : p)),
          issues: [...w.issues, issue],
          history: [...w.history, created],
        }),
        async (s) => {
          await s.upsert('issues', [issue]);
          await s.upsert('history', [created]);
        },
        'Could not create the issue',
      );
      return issue;
    },
    [store, run, meId],
  );

  const updateIssue = useCallback(
    async (id: string, patch: IssuePatch) => {
      const current = wsRef.current.issues.find((i) => i.id === id);
      if (!current) return;
      const { issue, history } = applyPatch(current, patch, meId);
      await run(
        (w) => ({ ...w, issues: w.issues.map((i) => (i.id === id ? issue : i)), history: [...w.history, ...history] }),
        async (s) => {
          await s.upsert('issues', [issue]);
          if (history.length) await s.upsert('history', history);
        },
        `Could not update ${current.key}`,
      );
    },
    [run, meId],
  );

  const deleteIssue = useCallback(
    async (id: string) => {
      const children = wsRef.current.issues.filter((i) => i.parentId === id).map((i) => ({ ...i, parentId: null }));
      await run(
        (w) => ({
          ...w,
          issues: upsertIn(w.issues.filter((i) => i.id !== id), children),
          comments: w.comments.filter((c) => c.issueId !== id),
          history: w.history.filter((h) => h.issueId !== id),
        }),
        async (s) => {
          if (children.length) await s.upsert('issues', children);
          await s.remove('comments', wsRef.current.comments.filter((c) => c.issueId === id).map((c) => c.id));
          await s.remove('history', wsRef.current.history.filter((h) => h.issueId === id).map((h) => h.id));
          await s.remove('issues', [id]);
        },
        'Could not delete the issue',
      );
    },
    [run],
  );

  const addComment = useCallback(
    async (issueId: string, body: string) => {
      const c: Comment = { id: uid(), issueId, authorId: meId, body: body.trim(), createdAt: new Date().toISOString() };
      await run((w) => ({ ...w, comments: [...w.comments, c] }), (s) => s.upsert('comments', [c]), 'Could not add the comment');
    },
    [run, meId],
  );

  const deleteComment = useCallback(
    (id: string) => run((w) => ({ ...w, comments: w.comments.filter((c) => c.id !== id) }), (s) => s.remove('comments', [id]), 'Could not delete the comment'),
    [run],
  );

  const saveSprint = useCallback(
    (sprint: Sprint) => run((w) => ({ ...w, sprints: upsertIn(w.sprints, [sprint]) }), (s) => s.upsert('sprints', [sprint]), 'Could not save the sprint'),
    [run],
  );

  const completeSprint = useCallback(
    async (sprintId: string, moveOpenTo: string | null) => {
      const sprint = wsRef.current.sprints.find((s) => s.id === sprintId);
      if (!sprint) return;
      const now = new Date().toISOString();
      const closed: Sprint = { ...sprint, state: 'closed', completedAt: now, endDate: sprint.endDate ?? now };
      const moved = wsRef.current.issues
        .filter((i) => i.sprintId === sprintId && i.status !== 'done')
        .map((i) => ({ ...i, sprintId: moveOpenTo, pastSprintIds: [...i.pastSprintIds, sprintId], updatedAt: now }));
      await run(
        (w) => ({ ...w, sprints: upsertIn(w.sprints, [closed]), issues: upsertIn(w.issues, moved) }),
        async (s) => {
          await s.upsert('sprints', [closed]);
          if (moved.length) await s.upsert('issues', moved);
        },
        'Could not complete the sprint',
      );
    },
    [run],
  );

  const deleteSprint = useCallback(
    async (sprintId: string) => {
      const freed = wsRef.current.issues.filter((i) => i.sprintId === sprintId).map((i) => ({ ...i, sprintId: null }));
      await run(
        (w) => ({ ...w, sprints: w.sprints.filter((s) => s.id !== sprintId), issues: upsertIn(w.issues, freed) }),
        async (s) => {
          if (freed.length) await s.upsert('issues', freed);
          await s.remove('sprints', [sprintId]);
        },
        'Could not delete the sprint',
      );
    },
    [run],
  );

  const saveRelease = useCallback(
    (r: Release) => run((w) => ({ ...w, releases: upsertIn(w.releases, [r]) }), (s) => s.upsert('releases', [r]), 'Could not save the release'),
    [run],
  );
  const deleteRelease = useCallback(
    async (id: string) => {
      const freed = wsRef.current.issues.filter((i) => i.fixVersionId === id).map((i) => ({ ...i, fixVersionId: null }));
      await run(
        (w) => ({ ...w, releases: w.releases.filter((r) => r.id !== id), issues: upsertIn(w.issues, freed) }),
        async (s) => {
          if (freed.length) await s.upsert('issues', freed);
          await s.remove('releases', [id]);
        },
        'Could not delete the release',
      );
    },
    [run],
  );
  const saveProject = useCallback(
    (p: Project) => run((w) => ({ ...w, projects: upsertIn(w.projects, [p]) }), (s) => s.upsert('projects', [p]), 'Could not save the project'),
    [run],
  );
  const saveTeam = useCallback(
    (t: Team) => run((w) => ({ ...w, teams: upsertIn(w.teams, [t]) }), (s) => s.upsert('teams', [t]), 'Could not save the team'),
    [run],
  );
  const saveMember = useCallback(
    (m: Member) => run((w) => ({ ...w, members: upsertIn(w.members, [m]) }), (s) => s.upsert('members', [m]), 'Could not save the person'),
    [run],
  );

  /** First-run helper for an empty Supabase database: the 5 teams and 7 projects. */
  const bootstrapDefaults = useCallback(async () => {
    const seed = generateSeed(new Date());
    const teams = seed.teams.filter((t) => !wsRef.current.teams.some((x) => x.id === t.id));
    const projects = seed.projects
      .filter((p) => !wsRef.current.projects.some((x) => x.key === p.key))
      .map((p) => ({ ...p, leadId: null, nextNumber: 1 }));
    await run(
      (w) => ({ ...w, teams: upsertIn(w.teams, teams), projects: upsertIn(w.projects, projects) }),
      async (s) => {
        await s.upsert('teams', teams);
        await s.upsert('projects', projects);
      },
      'Could not create the default teams',
    );
    notify(`Added ${teams.length} teams and ${projects.length} projects.`, 'success');
  }, [run, notify]);

  const resetDemo = useCallback(async () => {
    resetLocalDemo();
    if (store) await loadFor(store, user);
    notify('Demo data reset.', 'success');
  }, [store, user, loadFor, notify]);

  const signOut = useCallback(async () => {
    await store?.signOut();
  }, [store]);

  const me = useMemo(() => ws.members.find((m) => m.id === user?.id) ?? null, [ws.members, user]);

  const value: Ctx = {
    phase,
    error,
    store,
    ws,
    user,
    me,
    toasts,
    notify,
    dismissToast,
    reload,
    createIssue,
    updateIssue,
    deleteIssue,
    addComment,
    deleteComment,
    saveSprint,
    completeSprint,
    deleteSprint,
    saveRelease,
    deleteRelease,
    saveProject,
    saveTeam,
    saveMember,
    bootstrapDefaults,
    resetDemo,
    signOut,
  };
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): Ctx {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside <WorkspaceProvider>');
  return ctx;
}

/** Lookup helpers used across screens. */
export function useLookups() {
  const { ws } = useWorkspace();
  return useMemo(() => {
    const member = new Map(ws.members.map((m) => [m.id, m]));
    const team = new Map(ws.teams.map((t) => [t.id, t]));
    const project = new Map(ws.projects.map((p) => [p.id, p]));
    const sprint = new Map(ws.sprints.map((s) => [s.id, s]));
    const release = new Map(ws.releases.map((r) => [r.id, r]));
    const issue = new Map(ws.issues.map((i) => [i.id, i]));
    return {
      member: (id: string | null) => (id ? member.get(id) ?? null : null),
      team: (id: string | null) => (id ? team.get(id) ?? null : null),
      project: (id: string | null) => (id ? project.get(id) ?? null : null),
      sprint: (id: string | null) => (id ? sprint.get(id) ?? null : null),
      release: (id: string | null) => (id ? release.get(id) ?? null : null),
      issue: (id: string | null) => (id ? issue.get(id) ?? null : null),
      teamName: (id: string | null) => (id ? team.get(id)?.name ?? '—' : '—'),
    };
  }, [ws]);
}
