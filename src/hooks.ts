import { useEffect, useState } from 'react';
import type { Project } from './types.ts';
import { useWorkspace } from './store/WorkspaceContext.tsx';
import { useRoute } from './router.ts';

/** The project chosen in the URL (?project=KEY), else the user's team project, else the first one. */
export function useCurrentProject(): { project: Project | null; setProject: (key: string) => void } {
  const { ws, me } = useWorkspace();
  const { params, setParams } = useRoute();
  const key = params.get('project');
  const project =
    ws.projects.find((p) => p.key === key) ??
    ws.projects.find((p) => me?.teamId && p.teamId === me.teamId) ??
    [...ws.projects].sort((a, b) => a.key.localeCompare(b.key))[0] ??
    null;
  return { project, setProject: (k) => setParams({ project: k }) };
}

/** Re-render every minute so relative times stay fresh. */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}
