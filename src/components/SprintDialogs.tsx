import { useEffect, useState } from 'react';
import type { Sprint } from '../types.ts';
import { uid } from '../lib/issueLogic.ts';
import { useWorkspace } from '../store/WorkspaceContext.tsx';
import { Button, Field, inputCls, Modal } from './ui.tsx';

const DAY = 86_400_000;
const toLocalInput = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');

/** Create, edit or start a sprint. */
export function SprintDialog({ open, onClose, sprint, projectId, start = false }: { open: boolean; onClose: () => void; sprint: Sprint | null; projectId: string; start?: boolean }) {
  const { ws, saveSprint, notify } = useWorkspace();
  const project = ws.projects.find((p) => p.id === projectId);
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const count = ws.sprints.filter((s) => s.projectId === projectId).length;
    const today = new Date();
    setName(sprint?.name ?? `${project?.key ?? ''} Sprint ${count + 1}`);
    setGoal(sprint?.goal ?? '');
    setFrom(toLocalInput(sprint?.startDate ?? (start ? today.toISOString() : null)));
    setTo(toLocalInput(sprint?.endDate ?? (start ? new Date(today.getTime() + 14 * DAY).toISOString() : null)));
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const otherActive = ws.sprints.find((s) => s.projectId === projectId && s.state === 'active' && s.id !== sprint?.id);

  const submit = async () => {
    if (!name.trim()) return setError('Give the sprint a name.');
    if (start && (!from || !to)) return setError('Start and end dates are required to start a sprint.');
    if (from && to && from > to) return setError('The end date is before the start date.');
    if (start && otherActive) return setError(`${otherActive.name} is still active. Complete it first.`);
    const next: Sprint = {
      id: sprint?.id ?? uid(),
      projectId,
      name: name.trim(),
      goal: goal.trim(),
      state: start ? 'active' : sprint?.state ?? 'future',
      startDate: from ? new Date(from + 'T09:00:00').toISOString() : null,
      endDate: to ? new Date(to + 'T17:00:00').toISOString() : null,
      completedAt: sprint?.completedAt ?? null,
    };
    try {
      await saveSprint(next);
      if (start) notify(`${next.name} started.`, 'success');
      onClose();
    } catch {
      /* toast shown */
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={start ? `Start sprint` : sprint ? 'Edit sprint' : 'Create sprint'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()}>
            {start ? 'Start' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {start && sprint && (
          <p className="text-sm text-slate-600">
            {ws.issues.filter((i) => i.sprintId === sprint.id).length} issues will be included in this sprint.
          </p>
        )}
        <Field label="Sprint name" required>
          {(id) => <input id={id} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date" required={start}>
            {(id) => <input id={id} type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} />}
          </Field>
          <Field label="End date" required={start}>
            {(id) => <input id={id} type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} />}
          </Field>
        </div>
        <Field label="Sprint goal">
          {(id) => <textarea id={id} rows={3} className={inputCls} value={goal} onChange={(e) => setGoal(e.target.value)} />}
        </Field>
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}

/** Complete the active sprint and decide where unfinished work goes. */
export function CompleteSprintDialog({ open, onClose, sprint }: { open: boolean; onClose: () => void; sprint: Sprint }) {
  const { ws, completeSprint, saveSprint, notify } = useWorkspace();
  const items = ws.issues.filter((i) => i.sprintId === sprint.id && i.type !== 'Epic');
  const done = items.filter((i) => i.status === 'done');
  const open_ = items.filter((i) => i.status !== 'done');
  const future = ws.sprints.filter((s) => s.projectId === sprint.projectId && s.state === 'future');
  const [target, setTarget] = useState<string>('');

  useEffect(() => {
    if (open) setTarget(future[0]?.id ?? 'backlog');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = async () => {
    try {
      let moveTo: string | null = null;
      if (target === 'new') {
        const n = ws.sprints.filter((s) => s.projectId === sprint.projectId).length + 1;
        const project = ws.projects.find((p) => p.id === sprint.projectId);
        const created: Sprint = { id: uid(), projectId: sprint.projectId, name: `${project?.key ?? ''} Sprint ${n}`, goal: '', state: 'future', startDate: null, endDate: null, completedAt: null };
        await saveSprint(created);
        moveTo = created.id;
      } else if (target !== 'backlog') {
        moveTo = target;
      }
      await completeSprint(sprint.id, moveTo);
      notify(`${sprint.name} completed: ${done.length} done, ${open_.length} moved.`, 'success');
      onClose();
    } catch {
      /* toast shown */
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Complete ${sprint.name}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()}>
            Complete sprint
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm text-slate-700">
        <ul className="space-y-1">
          <li>
            <strong>{done.length}</strong> completed issues ({done.reduce((s, i) => s + (i.storyPoints ?? 0), 0)} points)
          </li>
          <li>
            <strong>{open_.length}</strong> open issues ({open_.reduce((s, i) => s + (i.storyPoints ?? 0), 0)} points)
          </li>
        </ul>
        {open_.length > 0 && (
          <Field label="Move open issues to">
            {(id) => (
              <select id={id} className={inputCls} value={target} onChange={(e) => setTarget(e.target.value)}>
                {future.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
                <option value="new">New sprint</option>
                <option value="backlog">Backlog</option>
              </select>
            )}
          </Field>
        )}
      </div>
    </Modal>
  );
}
