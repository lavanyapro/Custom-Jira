import { useEffect, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import type { Release, ReleaseKind } from '../types.ts';
import { releaseViews } from '../lib/metrics.ts';
import { uid } from '../lib/issueLogic.ts';
import { useWorkspace } from '../store/WorkspaceContext.tsx';
import { useNow } from '../hooks.ts';
import { ReleaseList } from '../components/dashboard/ReleaseList.tsx';
import { Button, ConfirmButton, Field, inputCls, Modal } from '../components/ui.tsx';
import { EmptyState } from '../components/Panel.tsx';

export function ReleasesPage() {
  const { ws, saveRelease } = useWorkspace();
  const now = useNow();
  const [projectId, setProjectId] = useState('all');
  const [editing, setEditing] = useState<Release | 'new' | null>(null);
  const list = releaseViews(ws, { teamId: 'all', projectId }, now);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Releases & milestones</h1>
          <p className="text-sm text-slate-500">Fix versions, product releases and regulatory milestones. Link issues with the “Fix version” field.</p>
        </div>
        <select aria-label="Project" value={projectId} onChange={(e) => setProjectId(e.target.value)} className="h-9 rounded-md border border-slate-300 bg-white text-sm">
          <option value="all">All projects</option>
          {ws.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.key} — {p.name}
            </option>
          ))}
        </select>
        <Button variant="primary" onClick={() => setEditing('new')} disabled={!ws.projects.length}>
          <Plus className="size-4" /> Create release
        </Button>
      </div>
      <div className="panel">
        {list.length ? (
          <ReleaseList
            releases={list}
            actions={(r) => (
              <span className="flex gap-1">
                {!r.released && (
                  <Button size="sm" onClick={() => void saveRelease({ ...stripView(r), released: true, releaseDate: r.releaseDate ?? new Date().toISOString().slice(0, 10) }).catch(() => {})}>
                    Mark released
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setEditing(stripView(r))} aria-label={`Edit ${r.name}`}>
                  <Pencil className="size-3.5" />
                </Button>
              </span>
            )}
          />
        ) : (
          <EmptyState>No releases yet.</EmptyState>
        )}
      </div>
      {editing && <ReleaseDialog release={editing === 'new' ? null : editing} defaultProjectId={projectId !== 'all' ? projectId : ws.projects[0]?.id ?? ''} onClose={() => setEditing(null)} />}
    </div>
  );
}

function stripView(r: Release): Release {
  const { id, projectId, name, kind, description, startDate, releaseDate, released } = r;
  return { id, projectId, name, kind, description, startDate, releaseDate, released };
}

function ReleaseDialog({ release, defaultProjectId, onClose }: { release: Release | null; defaultProjectId: string; onClose: () => void }) {
  const { ws, saveRelease, deleteRelease } = useWorkspace();
  const [r, setR] = useState<Release>(
    release ?? { id: uid(), projectId: defaultProjectId, name: '', kind: 'release', description: '', startDate: new Date().toISOString().slice(0, 10), releaseDate: null, released: false },
  );
  const [error, setError] = useState('');
  useEffect(() => setError(''), [r]);
  const set = <K extends keyof Release>(k: K, v: Release[K]) => setR((x) => ({ ...x, [k]: v }));

  const submit = async () => {
    if (!r.name.trim()) return setError('Name is required.');
    if (r.startDate && r.releaseDate && r.startDate > r.releaseDate) return setError('Release date is before the start date.');
    try {
      await saveRelease({ ...r, name: r.name.trim() });
      onClose();
    } catch {
      /* toast */
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={release ? 'Edit release' : 'Create release'}
      footer={
        <>
          {release && (
            <span className="mr-auto">
              <ConfirmButton onConfirm={() => void deleteRelease(release.id).then(onClose).catch(() => {})} confirmText="Delete release?">
                Delete
              </ConfirmButton>
            </span>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Name" required className="col-span-2">
          {(id) => <input id={id} className={inputCls} value={r.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. NeoTherm FW 4.3 or FDA 510(k) submission" />}
        </Field>
        <Field label="Project" required>
          {(id) => (
            <select id={id} className={inputCls} value={r.projectId} onChange={(e) => set('projectId', e.target.value)}>
              {ws.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.key} — {p.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Kind">
          {(id) => (
            <select id={id} className={inputCls} value={r.kind} onChange={(e) => set('kind', e.target.value as ReleaseKind)}>
              <option value="release">Release</option>
              <option value="regulatory">Regulatory milestone</option>
              <option value="milestone">Other milestone</option>
            </select>
          )}
        </Field>
        <Field label="Start date">
          {(id) => <input id={id} type="date" className={inputCls} value={r.startDate ?? ''} onChange={(e) => set('startDate', e.target.value || null)} />}
        </Field>
        <Field label="Release / due date">
          {(id) => <input id={id} type="date" className={inputCls} value={r.releaseDate ?? ''} onChange={(e) => set('releaseDate', e.target.value || null)} />}
        </Field>
        <Field label="Description" className="col-span-2">
          {(id) => <textarea id={id} rows={3} className={inputCls} value={r.description} onChange={(e) => set('description', e.target.value)} />}
        </Field>
        <label className="col-span-2 flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={r.released} onChange={(e) => set('released', e.target.checked)} className="size-4 accent-teal-700" />
          Released
        </label>
        {error && <p className="col-span-2 text-sm font-medium text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}
