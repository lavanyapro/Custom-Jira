import type { DataStore } from './types.ts';
import { createLocalStore } from './localStore.ts';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key);

/** Supabase when configured (shared team data), otherwise the in-browser demo. */
export async function createStore(): Promise<DataStore> {
  if (isSupabaseConfigured) {
    // Loaded on demand so the demo build stays small.
    const { createSupabaseStore } = await import('./supabaseStore.ts');
    return createSupabaseStore(url!, key!);
  }
  return createLocalStore();
}
