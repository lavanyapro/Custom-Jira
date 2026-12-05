import { useMemo } from 'react';
import { Flag } from 'lucide-react';
import type { IssueInput, IssueType, Priority, Status } from '../types.ts';
import { ISSUE_TYPES, PRIORITIES, STATUS_LABEL, STATUSES, STORY_POINT_SCALE } from '../lib/issueLogic.ts';
import { useWorkspace } from '../store/WorkspaceContext.tsx';
import { Field, inputCls, PriorityIcon, TagInput, TypeIcon } from './ui.tsx';

type Errors = Partial<Record<keyof IssueInput, string>>;

interface Props {
  value: IssueInput;
  onChange: (next: IssueInput) => void;
  errors?: Errors;
  /** Editing an existing issue: its own id is excluded from the parent list. */
  issueId?: string;
}

/**
 * The Jira-style issue form: every standard field, grouped the way Jira's
 * "Create issue" dialog groups them. Used for both create and edit.
 */
export function IssueForm({ value, onChange, errors = {}, issueId }: Props) {
  const { ws, me } = useWorkspace();
  const set = <K extends keyof IssueInput>(k: K, v: IssueInput[K]) => onChange({ ...value, [k]: v });

  const project = ws.projects.find((p) => p.id === value.projectId) ?? null;
  const sprints = ws.sprints.filter((s) => s.projectId === value.projectId && s.state !== 'closed');
  const releases = ws.releases.filter((r) => r.projectId === value.projectId && (!r.released || r.id === value.fixVersionId));
  const parents = ws.issues.filter(
    (i) =>
      i.projectId === value.projectId &&
      i.id !== issueId &&
      (value.type === 'Sub-task' ? i.type !== 'Sub-task' && i.type !== 'Epic' : i.type === 'Epic'),
  );
  const people = [...ws.members].sort((a, b) => a.name.localeCompare(b.name));
  const allLabels = useMemo(() => [...new Set(ws.issues.flatMap((i) => i.labels))].sort(), [ws.issues]);

  const changeProject = (projectId: string) => {
    const p = ws.projects.find((x) => x.id === projectId);
    onChange({ ...value, projectId, teamId: p?.teamId ?? value.teamId, sprintId: null, fixVersionId: null, parentId: null, components: [] });
  };

  const changeType = (type: IssueType) => {
    const keepParent = (type === 'Sub-task') === (value.type === 'Sub-task') && type !== 'Epic';
    onChange({ ...value, type, parentId: keepParent ? value.parentId : null, storyPoints: type === 'Epic' ? null : value.storyPoints });
  };

  const numOrNull = (s: string) => (s.trim() === '' ? null : Number(s));

  return (
    <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
      <Field label="Project" required error={errors.projectId}>
        {(id) => (
          <select id={id} className={inputCls} value={value.projectId} onChange={(e) => changeProject(e.target.value)}>
            <option value="" disabled>
              Select a project…
            </option>
            {ws.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.key})
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Issue type" required>
        {(id) => (
          <div className="flex items-center gap-2">
            <TypeIcon type={value.type} />
            <select id={id} className={inputCls} value={value.type} onChange={(e) => changeType(e.target.value as IssueType)}>
              {ISSUE_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
        )}
      </Field>

      <Field label="Summary" required error={errors.summary} className="sm:col-span-2">
        {(id) => (
          <input
            id={id}
            className={inputCls}
            value={value.summary}
            maxLength={255}
            placeholder="What needs to be done?"
            onChange={(e) => set('summary', e.target.value)}
            autoComplete="off"
          />
        )}
      </Field>

      <Field label="Description" className="sm:col-span-2" hint="Acceptance criteria, steps to reproduce, links to documents. Never include patient data.">
        {(id) => <textarea id={id} rows={6} className={`${inputCls} font-[inherit] leading-relaxed`} value={value.description} onChange={(e) => set('description', e.target.value)} />}
      </Field>

      {value.type === 'Bug' && (
        <Field label="Environment" className="sm:col-span-2" hint="Device / hardware revision, firmware or app version, browser, OS.">
          {(id) => <input id={id} className={inputCls} value={value.environment} onChange={(e) => set('environment', e.target.value)} placeholder="e.g. Bench unit Rev C, FW 4.1.2" />}
        </Field>
      )}

      <Field label="Status">
        {(id) => (
          <select id={id} className={inputCls} value={value.status} onChange={(e) => set('status', e.target.value as Status)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Priority">
        {(id) => (
          <div className="flex items-center gap-2">
            <PriorityIcon priority={value.priority} />
            <select id={id} className={inputCls} value={value.priority} onChange={(e) => set('priority', e.target.value as Priority)}>
              {PRIORITIES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
        )}
      </Field>

      <Field
        label="Assignee"
        hint={
          me && value.assigneeId !== me.id ? (
            <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => set('assigneeId', me.id)}>
              Assign to me
            </button>
          ) : undefined
        }
      >
        {(id) => (
          <select id={id} className={inputCls} value={value.assigneeId ?? ''} onChange={(e) => set('assigneeId', e.target.value || null)}>
            <option value="">Unassigned</option>
            {people.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Reporter">
        {(id) => (
          <select id={id} className={inputCls} value={value.reporterId ?? ''} onChange={(e) => set('reporterId', e.target.value || null)}>
            <option value="">—</option>
            {people.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Team">
        {(id) => (
          <select id={id} className={inputCls} value={value.teamId ?? ''} onChange={(e) => set('teamId', e.target.value || null)}>
            <option value="">No team</option>
            {ws.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Components">
        {(id) => <TagInput id={id} value={value.components} onChange={(v) => set('components', v)} suggestions={project?.components ?? []} placeholder="Type and press Enter" />}
      </Field>

      <Field label="Labels" className="sm:col-span-2">
        {(id) => <TagInput id={id} value={value.labels} onChange={(v) => set('labels', v)} suggestions={allLabels} placeholder="e.g. iec-62304, risk-control" />}
      </Field>

      {value.type !== 'Epic' && (
        <Field label={value.type === 'Sub-task' ? 'Parent issue' : 'Epic (parent)'} required={value.type === 'Sub-task'} error={errors.parentId}>
          {(id) => (
            <select id={id} className={inputCls} value={value.parentId ?? ''} onChange={(e) => set('parentId', e.target.value || null)}>
              <option value="">{value.type === 'Sub-task' ? 'Select parent…' : 'No epic'}</option>
              {parents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.key} — {p.summary}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}

      <Field label="Sprint">
        {(id) => (
          <select id={id} className={inputCls} value={value.sprintId ?? ''} onChange={(e) => set('sprintId', e.target.value || null)}>
            <option value="">Backlog (no sprint)</option>
            {sprints.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.state === 'active' ? ' (active)' : ''}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Fix version / milestone">
        {(id) => (
          <select id={id} className={inputCls} value={value.fixVersionId ?? ''} onChange={(e) => set('fixVersionId', e.target.value || null)}>
            <option value="">None</option>
            {releases.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        )}
      </Field>

      {value.type !== 'Epic' && (
        <Field label="Story point estimate" error={errors.storyPoints}>
          {(id) => (
            <>
              <input
                id={id}
                type="number"
                min={0}
                step={0.5}
                list={`${id}-scale`}
                className={inputCls}
                value={value.storyPoints ?? ''}
                onChange={(e) => set('storyPoints', numOrNull(e.target.value))}
              />
              <datalist id={`${id}-scale`}>
                {STORY_POINT_SCALE.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </>
          )}
        </Field>
      )}

      <Field label="Original estimate (hours)" error={errors.originalEstimateHours}>
        {(id) => (
          <input id={id} type="number" min={0} step={0.5} className={inputCls} value={value.originalEstimateHours ?? ''} onChange={(e) => set('originalEstimateHours', numOrNull(e.target.value))} />
        )}
      </Field>

      <Field label="Start date">
        {(id) => <input id={id} type="date" className={inputCls} value={value.startDate ?? ''} onChange={(e) => set('startDate', e.target.value || null)} />}
      </Field>

      <Field label="Due date" error={errors.dueDate}>
        {(id) => <input id={id} type="date" className={inputCls} value={value.dueDate ?? ''} onChange={(e) => set('dueDate', e.target.value || null)} />}
      </Field>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 sm:col-span-2">
        <input type="checkbox" className="size-4 rounded border-slate-300 accent-amber-500" checked={value.flagged} onChange={(e) => set('flagged', e.target.checked)} />
        <Flag className="size-4 text-amber-500" aria-hidden />
        Flag as impediment
        <span className="text-xs text-slate-500">(shows on the board and in the blockers table)</span>
      </label>
    </div>
  );
}
