import type { ReactNode } from 'react';
import { useWorkspace } from '../store/WorkspaceContext.tsx';
import { useCurrentProject } from '../hooks.ts';

/** Page title row with the project switcher used by Board, Backlog and Releases. */
export function ProjectHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  const { ws } = useWorkspace();
  const { project, setProject } = useCurrentProject();
  return (
    <div className="mb-4 flex flex-wrap items-end gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2 text-sm text-slate-500">
          <label htmlFor="project-switch" className="sr-only">
            Project
          </label>
          <select
            id="project-switch"
            value={project?.key ?? ''}
            onChange={(e) => setProject(e.target.value)}
            className="-ml-1 rounded border-0 bg-transparent py-0.5 pr-7 pl-1 text-sm font-medium text-slate-600 hover:bg-slate-200/60 focus:ring-2 focus:ring-brand-100"
          >
            {[...ws.projects]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((p) => (
                <option key={p.id} value={p.key}>
                  {p.name} ({p.key})
                </option>
              ))}
          </select>
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-slate-500">{subtitle}</div>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
