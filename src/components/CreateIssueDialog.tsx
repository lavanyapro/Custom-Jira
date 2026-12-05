import { useEffect, useState } from 'react';
import type { IssueInput } from '../types.ts';
import { emptyInput, validateInput } from '../lib/issueLogic.ts';
import { useWorkspace } from '../store/WorkspaceContext.tsx';
import { IssueForm } from './IssueForm.tsx';
import { Button, Modal } from './ui.tsx';

export interface CreateDefaults {
  projectId?: string;
  sprintId?: string | null;
  parentId?: string | null;
  type?: IssueInput['type'];
  status?: IssueInput['status'];
}

export function CreateIssueDialog({ open, onClose, defaults, onCreated }: { open: boolean; onClose: () => void; defaults?: CreateDefaults; onCreated?: (key: string) => void }) {
  const { ws, me, createIssue, notify } = useWorkspace();
  const fresh = (): IssueInput => {
    const projectId = defaults?.projectId ?? ws.projects[0]?.id ?? '';
    const project = ws.projects.find((p) => p.id === projectId);
    return {
      ...emptyInput(projectId, me?.id ?? null, project?.teamId ?? me?.teamId ?? null),
      ...(defaults?.sprintId !== undefined ? { sprintId: defaults.sprintId } : {}),
      ...(defaults?.parentId ? { parentId: defaults.parentId } : {}),
      ...(defaults?.type ? { type: defaults.type } : {}),
      ...(defaults?.status ? { status: defaults.status } : {}),
    };
  };
  const [value, setValue] = useState<IssueInput>(fresh);
  const [showErrors, setShowErrors] = useState(false);
  const [another, setAnother] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setValue(fresh());
      setShowErrors(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const errors = validateInput(value);
  const submit = async () => {
    if (Object.keys(errors).length) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    try {
      const issue = await createIssue(value);
      notify(`${issue.key} created: ${issue.summary}`, 'success');
      onCreated?.(issue.key);
      if (another) {
        setValue({ ...value, summary: '', description: '', environment: '' });
        setShowErrors(false);
      } else {
        onClose();
      }
    } catch {
      /* toast already shown */
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create issue"
      size="lg"
      footer={
        <>
          <label className="mr-auto flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={another} onChange={(e) => setAnother(e.target.checked)} className="size-4 accent-teal-700" />
            Create another
          </label>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? 'Creating…' : 'Create'}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p className="mb-4 text-xs text-slate-500">
          Required fields are marked with an asterisk <span className="text-red-600">*</span>
        </p>
        {ws.projects.length === 0 ? (
          <p className="text-sm text-slate-600">Create a project in Settings first.</p>
        ) : (
          <IssueForm value={value} onChange={setValue} errors={showErrors ? errors : {}} />
        )}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
