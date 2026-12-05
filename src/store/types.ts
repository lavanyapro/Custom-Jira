import type { Workspace } from '../types.ts';

export type TableName = keyof Workspace;

export interface AuthUser {
  id: string;
  email: string;
}

/**
 * Persistence backend. The UI computes every row itself (see WorkspaceContext)
 * and the store only saves rows, so local and Supabase behave the same.
 */
export interface DataStore {
  kind: 'local' | 'supabase';
  load(): Promise<Workspace>;
  upsert<T extends TableName>(table: T, rows: Workspace[T]): Promise<void>;
  remove(table: TableName, ids: string[]): Promise<void>;
  /** Reserve the next issue number for a project, atomically on the server. */
  nextIssueNumber(projectId: string): Promise<number>;
  /** Called when someone else changes data. Returns an unsubscribe function. */
  subscribe(onChange: () => void): () => void;

  // --- auth ---
  currentUser(): Promise<AuthUser | null>;
  onAuthChange(cb: (user: AuthUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }>;
  sendMagicLink(email: string): Promise<void>;
  signOut(): Promise<void>;
}
