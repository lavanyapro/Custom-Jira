import type { Workspace } from '../types.ts';
import { generateSeed } from '../data/seed.ts';
import type { AuthUser, DataStore, TableName } from './types.ts';

const KEY = 'custom-jira:workspace:v1';
const USER_KEY = 'custom-jira:demo-user';

/**
 * Demo backend: everything lives in this browser's localStorage, seeded with
 * sample data. "Signing in" just picks one of the demo members.
 */
export function createLocalStore(): DataStore {
  let memory: Workspace | null = null;
  const authListeners = new Set<(u: AuthUser | null) => void>();
  const changeListeners = new Set<() => void>();

  function read(): Workspace {
    if (memory) return memory;
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        memory = JSON.parse(raw) as Workspace;
        return memory;
      }
    } catch {
      /* storage blocked or corrupt — fall through to seed */
    }
    memory = generateSeed(new Date());
    write();
    return memory;
  }

  function write() {
    try {
      if (memory) window.localStorage.setItem(KEY, JSON.stringify(memory));
    } catch {
      /* quota or privacy mode: keep working in memory */
    }
  }

  // Other tabs of the same browser.
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      memory = null;
      changeListeners.forEach((cb) => cb());
    }
  });

  const getUser = (): AuthUser | null => {
    try {
      const id = window.localStorage.getItem(USER_KEY);
      const m = id ? read().members.find((x) => x.id === id) : null;
      return m ? { id: m.id, email: m.email } : null;
    } catch {
      return null;
    }
  };
  const setUser = (id: string | null) => {
    try {
      if (id) window.localStorage.setItem(USER_KEY, id);
      else window.localStorage.removeItem(USER_KEY);
    } catch {
      /* ignore */
    }
    const u = getUser();
    authListeners.forEach((cb) => cb(u));
  };

  return {
    kind: 'local',
    async load() {
      return structuredClone(read());
    },
    async upsert(table, rows) {
      const ws = read();
      const list = ws[table] as { id: string }[];
      for (const row of rows as { id: string }[]) {
        const i = list.findIndex((x) => x.id === row.id);
        if (i >= 0) list[i] = structuredClone(row);
        else list.push(structuredClone(row));
      }
      write();
    },
    async remove(table: TableName, ids: string[]) {
      const ws = read();
      const set = new Set(ids);
      (ws as unknown as Record<string, { id: string }[]>)[table] = (ws[table] as { id: string }[]).filter((x) => !set.has(x.id));
      write();
    },
    async nextIssueNumber(projectId) {
      const ws = read();
      const p = ws.projects.find((x) => x.id === projectId);
      if (!p) throw new Error('Project not found');
      const n = p.nextNumber;
      p.nextNumber += 1;
      write();
      return n;
    },
    subscribe(cb) {
      changeListeners.add(cb);
      return () => changeListeners.delete(cb);
    },
    async currentUser() {
      return getUser();
    },
    onAuthChange(cb) {
      authListeners.add(cb);
      return () => authListeners.delete(cb);
    },
    // Demo sign-in: the "email" field carries the member id chosen in the picker.
    async signIn(memberId) {
      setUser(memberId);
    },
    async signUp() {
      return { needsConfirmation: false };
    },
    async sendMagicLink() {},
    async signOut() {
      setUser(null);
    },
  };
}

/** Wipe the demo data and start again from the seed. */
export function resetLocalDemo() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
