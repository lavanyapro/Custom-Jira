import { useState } from 'react';
import { Pencil, Plus, RotateCcw } from 'lucide-react';
import type { Member, Project, Team } from '../types.ts';
import { uid } from '../lib/issueLogic.ts';
import { useLookups, useWorkspace } from '../store/WorkspaceContext.tsx';
import { Avatar, Button, ConfirmButton, Field, inputCls, Modal, TagInput } from '../components/ui.tsx';
import { Panel } from '../components/Panel.tsx';

export function SettingsPage() {
  const { ws, store, resetDemo, bootstrapDefaults } = useWorkspace();
  const look = useLookups();
  const [project, setProject] = useState<Project | 'new' | null>(null);
  const [team, setTeam] = useState<Team | 'new' | null>(null);
  const [member, setMember] = useState<Member | null>(null);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">Teams, projects and people. Changes apply for everyone.</p>
      </div>

      {store?.kind === 'local' && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900">
          <span className="flex-1">
            <strong>Demo mode.</strong> Data is saved only in this browser. Connect Supabase (see README) so the whole team shares one tracker.
          </span>
          <ConfirmButton onConfirm={() => void resetDemo()} confirmText="Reset all demo data?">
            <RotateCcw className="size-4" /> Reset demo data
          </ConfirmButton>
        </div>
      )}

      {store?.kind === 'supabase' && ws.teams.length === 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          <span className="flex-1">This tracker is empty. Start with the five default teams (Firmware, Hardware, Clinical Software, QA / Regulatory, Mobile App) and their projects?</span>
          <Button variant="primary" size="sm" onClick={() => void bootstrapDefaults().catch(() => {})}>
            Create default teams & projects
          </Button>
        </div>
      )}

      <Panel
        title="Projects"
        subtitle="Each project has a key used in issue numbers (e.g. FWINC-42)."
        bodyClassName="p-0"
        actions={
          <Button size="sm" onClick={() => setProject('new')}>
            <Plus className="size-4" /> Project
          </Button>
        }
      >
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="py-2 pr-3 pl-5 font-semibold">Key</th>
              <th className="px-3 py-2 font-semibold">Name</th>
              <th className="px-3 py-2 font-semibold">Team</th>
              <th className="px-3 py-2 font-semibold">Lead</th>
              <th className="px-3 py-2 font-semibold">Issues</th>
              <th className="py-2 pr-5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ws.projects.map((p) => (
              <tr key={p.id}>
                <td className="py-2 pr-3 pl-5 font-mono text-xs font-semibold">{p.key}</td>
                <td className="px-3 py-2">{p.name}</td>
                <td className="px-3 py-2">{look.teamName(p.teamId)}</td>
                <td className="px-3 py-2">{look.member(p.leadId)?.name ?? '—'}</td>
                <td className="px-3 py-2 tabular-nums">{ws.issues.filter((i) => i.projectId === p.id).length}</td>
                <td className="py-2 pr-5 text-right">
                  <Button size="sm" variant="ghost" onClick={() => setProject(p)} aria-label={`Edit ${p.key}`}>
                    <Pencil className="size-3.5" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel
          title="Teams"
          bodyClassName="p-0"
          actions={
            <Button size="sm" onClick={() => setTeam('new')}>
              <Plus className="size-4" /> Team
            </Button>
          }
        >
          <ul className="divide-y divide-slate-100">
            {ws.teams.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                <span className="size-3 rounded-full" style={{ background: t.color }} />
                <span className="flex-1 font-medium">{t.name}</span>
                <span className="text-xs text-slate-500">{ws.members.filter((m) => m.teamId === t.id).length} people</span>
                <Button size="sm" variant="ghost" onClick={() => setTeam(t)} aria-label={`Edit ${t.name}`}>
                  <Pencil className="size-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="People" subtitle={store?.kind === 'supabase' ? 'People appear here after they sign in for the first time.' : 'Demo people.'} bodyClassName="max-h-[480px] overflow-y-auto p-0">
          <ul className="divide-y divide-slate-100">
            {[...ws.members]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-5 py-2 text-sm">
                  <Avatar member={m} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{m.name}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {m.title ?? '—'} · {look.teamName(m.teamId)}
                    </span>
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => setMember(m)} aria-label={`Edit ${m.name}`}>
                    <Pencil className="size-3.5" />
                  </Button>
                </li>
              ))}
          </ul>
        </Panel>
      </div>

      {project && <ProjectDialog project={project === 'new' ? null : project} onClose={() => setProject(null)} />}
      {team && <TeamDialog team={team === 'new' ? null : team} onClose={() => setTeam(null)} />}
      {member && <MemberDialog member={member} onClose={() => setMember(null)} />}
    </div>
  );
}

function ProjectDialog({ project, onClose }: { project: Project | null; onClose: () => void }) {
  const { ws, saveProject } = useWorkspace();
  const [p, setP] = useState<Project>(project ?? { id: uid(), key: '', name: '', teamId: ws.teams[0]?.id ?? null, leadId: null, description: '', components: [], nextNumber: 1 });
  const [error, setError] = useState('');
  const set = <K extends keyof Project>(k: K, v: Project[K]) => setP((x) => ({ ...x, [k]: v }));
  const submit = async () => {
    const key = p.key.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9]{1,9}$/.test(key)) return setError('Key: 2–10 capital letters/digits, starting with a letter.');
    if (ws.projects.some((x) => x.key === key && x.id !== p.id)) return setError('That key is already used.');
    if (!p.name.trim()) return setError('Name is required.');
    try {
      await saveProject({ ...p, key, name: p.name.trim() });
      onClose();
    } catch {
      /* toast */
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={project ? `Edit ${project.key}` : 'Create project'}
      footer={
        <>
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
          {(id) => <input id={id} className={inputCls} value={p.name} onChange={(e) => set('name', e.target.value)} />}
        </Field>
        <Field label="Key" required hint={project ? 'The key cannot change once issues exist.' : 'Used in issue numbers, e.g. FWINC-42.'}>
          {(id) => <input id={id} className={`${inputCls} font-mono uppercase`} value={p.key} disabled={!!project} maxLength={10} onChange={(e) => set('key', e.target.value.toUpperCase())} />}
        </Field>
        <Field label="Team">
          {(id) => (
            <select id={id} className={inputCls} value={p.teamId ?? ''} onChange={(e) => set('teamId', e.target.value || null)}>
              <option value="">No team</option>
              {ws.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Project lead" className="col-span-2">
          {(id) => (
            <select id={id} className={inputCls} value={p.leadId ?? ''} onChange={(e) => set('leadId', e.target.value || null)}>
              <option value="">None</option>
              {ws.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Components" className="col-span-2" hint="Offered as suggestions in the issue form.">
          {(id) => <TagInput id={id} value={p.components} onChange={(v) => set('components', v)} placeholder="e.g. Thermal control" />}
        </Field>
        <Field label="Description" className="col-span-2">
          {(id) => <textarea id={id} rows={2} className={inputCls} value={p.description} onChange={(e) => set('description', e.target.value)} />}
        </Field>
        {error && <p className="col-span-2 text-sm font-medium text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}

function TeamDialog({ team, onClose }: { team: Team | null; onClose: () => void }) {
  const { saveTeam } = useWorkspace();
  const [t, setT] = useState<Team>(team ?? { id: uid(), name: '', color: '#0d9488' });
  return (
    <Modal
      open
      onClose={onClose}
      title={team ? 'Edit team' : 'Create team'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!t.name.trim()} onClick={() => void saveTeam({ ...t, name: t.name.trim() }).then(onClose).catch(() => {})}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-[1fr_auto] gap-4">
        <Field label="Team name" required>
          {(id) => <input id={id} className={inputCls} value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} />}
        </Field>
        <Field label="Colour">
          {(id) => <input id={id} type="color" className="h-9 w-14 rounded border border-slate-300" value={t.color} onChange={(e) => setT({ ...t, color: e.target.value })} />}
        </Field>
      </div>
    </Modal>
  );
}

function MemberDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const { ws, saveMember } = useWorkspace();
  const [m, setM] = useState<Member>(member);
  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit ${member.name}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!m.name.trim()} onClick={() => void saveMember({ ...m, name: m.name.trim() }).then(onClose).catch(() => {})}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name" required>
          {(id) => <input id={id} className={inputCls} value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} />}
        </Field>
        <Field label="Job title">
          {(id) => <input id={id} className={inputCls} value={m.title ?? ''} onChange={(e) => setM({ ...m, title: e.target.value || null })} />}
        </Field>
        <Field label="Team">
          {(id) => (
            <select id={id} className={inputCls} value={m.teamId ?? ''} onChange={(e) => setM({ ...m, teamId: e.target.value || null })}>
              <option value="">No team</option>
              {ws.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <p className="text-xs text-slate-500">E-mail: {m.email}</p>
      </div>
    </Modal>
  );
}
