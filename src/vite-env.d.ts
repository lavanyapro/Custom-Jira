/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL, e.g. https://abcd1234.supabase.co. Leave unset for demo mode. */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabase anon (public) key. Safe in the browser; access is enforced by row-level security. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Optional display name shown in the sidebar. */
  readonly VITE_ORG_NAME?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
