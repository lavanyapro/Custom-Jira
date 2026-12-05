import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Workspace } from '../types.ts';
import type { AuthUser, DataStore, TableName } from './types.ts';

const TABLE: Record<TableName, string> = {
  teams: 'teams',
  members: 'members',
  projects: 'projects',
  sprints: 'sprints',
  releases: 'releases',
  issues: 'issues',
  comments: 'comments',
  history: 'issue_history',
};

const toSnake = (k: string) => k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
const toCamel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

function mapKeys<T>(row: Record<string, unknown>, fn: (k: string) => string): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[fn(k)] = v;
  return out as T;
}

const PAGE = 1000;

export function createSupabaseStore(url: string, anonKey: string): DataStore {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });

  async function fetchAll<T>(table: TableName): Promise<T[]> {
    const rows: T[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await sb.from(TABLE[table]).select('*').range(from, from + PAGE - 1);
      if (error) throw new Error(`${TABLE[table]}: ${error.message}`);
      rows.push(...(data ?? []).map((r) => mapKeys<T>(r as Record<string, unknown>, toCamel)));
      if (!data || data.length < PAGE) return rows;
    }
  }

  const toUser = (u: { id: string; email?: string | null } | null | undefined): AuthUser | null => (u ? { id: u.id, email: u.email ?? '' } : null);

  return {
    kind: 'supabase',
    async load() {
      const [teams, members, projects, sprints, releases, issues, comments, history] = await Promise.all([
        fetchAll<Workspace['teams'][number]>('teams'),
        fetchAll<Workspace['members'][number]>('members'),
        fetchAll<Workspace['projects'][number]>('projects'),
        fetchAll<Workspace['sprints'][number]>('sprints'),
        fetchAll<Workspace['releases'][number]>('releases'),
        fetchAll<Workspace['issues'][number]>('issues'),
        fetchAll<Workspace['comments'][number]>('comments'),
        fetchAll<Workspace['history'][number]>('history'),
      ]);
      return { teams, members, projects, sprints, releases, issues, comments, history };
    },
    async upsert(table, rows) {
      if (!rows.length) return;
      const payload = (rows as object[]).map((r) => mapKeys<Record<string, unknown>>(r as Record<string, unknown>, toSnake));
      const { error } = await sb.from(TABLE[table]).upsert(payload);
      if (error) throw new Error(error.message);
    },
    async remove(table, ids) {
      if (!ids.length) return;
      const { error } = await sb.from(TABLE[table]).delete().in('id', ids);
      if (error) throw new Error(error.message);
    },
    async nextIssueNumber(projectId) {
      const { data, error } = await sb.rpc('next_issue_number', { p_project: projectId });
      if (error) throw new Error(error.message);
      return Number(data);
    },
    subscribe(onChange) {
      let timer: number | undefined;
      const fire = () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(onChange, 400);
      };
      const channel = sb.channel('workspace-changes').on('postgres_changes', { event: '*', schema: 'public' }, fire).subscribe();
      return () => {
        window.clearTimeout(timer);
        void sb.removeChannel(channel);
      };
    },
    async currentUser() {
      const { data } = await sb.auth.getSession();
      return toUser(data.session?.user);
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_event, session) => cb(toUser(session?.user)));
      return () => data.subscription.unsubscribe();
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
    },
    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: window.location.href.split('#')[0] } });
      if (error) throw new Error(error.message);
      return { needsConfirmation: !data.session };
    },
    async sendMagicLink(email) {
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.href.split('#')[0] } });
      if (error) throw new Error(error.message);
    },
    async signOut() {
      await sb.auth.signOut();
    },
  };
}
