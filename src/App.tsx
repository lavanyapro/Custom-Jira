import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Activity, Columns3, LayoutDashboard, List, ListTodo, LogOut, Plus, Rocket, Search, Settings, X } from 'lucide-react';
import { WorkspaceProvider, useWorkspace } from './store/WorkspaceContext.tsx';
import { useRoute, type Page } from './router.ts';
import { useCurrentProject } from './hooks.ts';
import { Avatar, Button } from './components/ui.tsx';
import { CreateIssueDialog, type CreateDefaults } from './components/CreateIssueDialog.tsx';
import { IssueDetail } from './components/IssueDetail.tsx';
import { BoardPage } from './pages/BoardPage.tsx';
import { BacklogPage } from './pages/BacklogPage.tsx';
import { IssuesPage } from './pages/IssuesPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { ReleasesPage } from './pages/ReleasesPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';

const ORG_NAME = import.meta.env.VITE_ORG_NAME || 'Engineering';

const NAV: { page: Page; label: string; icon: typeof Columns3 }[] = [
  { page: 'board', label: 'Board', icon: Columns3 },
  { page: 'backlog', label: 'Backlog', icon: ListTodo },
  { page: 'issues', label: 'Issues', icon: List },
  { page: 'releases', label: 'Releases', icon: Rocket },
  { page: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { page: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  return (
    <WorkspaceProvider>
      <Root />
    </WorkspaceProvider>
  );
}

function Root() {
  const { phase, error, reload, signOut, user } = useWorkspace();
  if (phase === 'signedOut') return <LoginPage />;
  if (phase === 'error')
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-sm shadow">
          <h1 className="mb-2 text-base font-semibold text-red-700">Could not load the tracker</h1>
          <p className="mb-4 text-slate-700">{error}</p>
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => void reload()}>
              Try again
            </Button>
            {user && (
              <Button variant="ghost" onClick={() => void signOut()}>
                Sign out
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  if (phase !== 'ready')
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500" aria-busy="true">
        Loading tracker…
      </div>
    );
  return <Shell />;
}

function Shell() {
  const { ws, me, user, store, signOut, toasts, dismissToast } = useWorkspace();
  const { page, params, navigate, setParams } = useRoute();
  const { project } = useCurrentProject();
  const [create, setCreate] = useState<CreateDefaults | null>(null);
  const [jump, setJump] = useState('');

  const openIssue = useCallback((key: string) => setParams({ issue: key }), [setParams]);
  const closeIssue = useCallback(() => setParams({ issue: null }), [setParams]);
  const openCreate = useCallback((d: CreateDefaults) => setCreate({ projectId: d.projectId ?? project?.id, ...d }), [project]);
  const selected = params.get('issue');

  // Keyboard: "c" opens the create form, "/" focuses search (as in Jira).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'c') {
        e.preventDefault();
        openCreate({});
      } else if (e.key === '/') {
        e.preventDefault();
        document.getElementById('global-search')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openCreate]);

  const onJump = (e: FormEvent) => {
    e.preventDefault();
    const q = jump.trim();
    if (!q) return;
    const exact = ws.issues.find((i) => i.key.toLowerCase() === q.toLowerCase());
    if (exact) openIssue(exact.key);
    else navigate('issues', { q, status: '' });
    setJump('');
  };

  return (
    <div className="flex min-h-screen">
      {/* sidebar */}
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex items-center gap-2.5 px-4 py-4">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand-700 text-white">
            <Activity className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">Custom Jira</p>
            <p className="truncate text-xs text-slate-500">{ORG_NAME}</p>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 px-2" aria-label="Main">
          {NAV.map(({ page: p, label, icon: Icon }) => (
            <button
              key={p}
              type="button"
              onClick={() => navigate(p)}
              aria-current={page === p ? 'page' : undefined}
              className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium ${page === p ? 'bg-brand-50 text-brand-800' : 'text-slate-700 hover:bg-slate-100'}`}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </nav>
        {store?.kind === 'local' && <p className="mx-3 mb-3 rounded-md bg-violet-50 px-2.5 py-2 text-xs text-violet-800">Demo mode: data is saved in this browser only.</p>}
        <div className="flex items-center gap-2 border-t border-slate-200 px-3 py-3">
          <Avatar member={me} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{me?.name ?? user?.email}</p>
            <p className="truncate text-xs text-slate-500">{me?.email}</p>
          </div>
          <button type="button" onClick={() => void signOut()} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800" title="Sign out" aria-label="Sign out">
            <LogOut className="size-4" />
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* top bar */}
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur sm:px-6">
          <select aria-label="Navigate" className="rounded-md border-slate-300 text-sm md:hidden" value={page} onChange={(e) => navigate(e.target.value as Page)}>
            {NAV.map((n) => (
              <option key={n.page} value={n.page}>
                {n.label}
              </option>
            ))}
          </select>
          <form onSubmit={onJump} className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-slate-400" />
            <input
              id="global-search"
              value={jump}
              onChange={(e) => setJump(e.target.value)}
              placeholder="Search or jump to issue (e.g. FWINC-12)   /"
              className="h-8 w-full rounded-md border border-slate-300 bg-slate-50 pr-3 pl-8 text-sm focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-100 focus:outline-none"
            />
          </form>
          <Button variant="primary" size="sm" onClick={() => openCreate({})} title="Create issue (c)">
            <Plus className="size-4" /> Create
          </Button>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {page === 'board' && <BoardPage onOpen={openIssue} onCreate={openCreate} />}
          {page === 'backlog' && <BacklogPage onOpen={openIssue} onCreate={openCreate} />}
          {page === 'issues' && <IssuesPage onOpen={openIssue} onCreate={openCreate} />}
          {page === 'releases' && <ReleasesPage />}
          {page === 'dashboard' && <DashboardPage onOpen={openIssue} />}
          {page === 'settings' && <SettingsPage />}
        </main>
      </div>

      {selected && <IssueDetail issueKey={selected} onClose={closeIssue} onOpen={openIssue} onCreateChild={openCreate} />}
      <CreateIssueDialog open={create !== null} defaults={create ?? undefined} onClose={() => setCreate(null)} />

      <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-80 flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2 rounded-lg px-3.5 py-2.5 text-sm shadow-lg ring-1 ${
              t.tone === 'error' ? 'bg-red-50 text-red-800 ring-red-200' : t.tone === 'success' ? 'bg-emerald-50 text-emerald-900 ring-emerald-200' : 'bg-white text-slate-800 ring-slate-200'
            }`}
          >
            <span className="flex-1">{t.text}</span>
            <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="opacity-60 hover:opacity-100">
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
