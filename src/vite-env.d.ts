/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional display name shown under the dashboard title. */
  readonly VITE_ORG_NAME?: string;
  /** Dev "Live" mode only: comma-separated project keys (defaults to config). */
  readonly VITE_JIRA_PROJECT_KEYS?: string;
  /** Dev "Live" mode only: https://your-company.atlassian.net, for issue links. */
  readonly VITE_JIRA_BROWSE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
