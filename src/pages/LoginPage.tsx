import { useState } from 'react';
import { Activity } from 'lucide-react';
import { generateSeed } from '../data/seed.ts';
import { useWorkspace } from '../store/WorkspaceContext.tsx';
import { Avatar, Button, Field, inputCls } from '../components/ui.tsx';

export function LoginPage() {
  const { store } = useWorkspace();
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-50 to-teal-50/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand-700 text-white">
            <Activity className="size-5" />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Custom Jira</h1>
            <p className="text-sm text-slate-500">Issue tracking for our engineering teams</p>
          </div>
        </div>
        {store?.kind === 'local' ? <DemoLogin /> : <EmailLogin />}
      </div>
    </div>
  );
}

function DemoLogin() {
  const { store } = useWorkspace();
  const people = generateSeed(new Date()).members;
  return (
    <div>
      <p className="mb-3 rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-900">
        <strong>Demo mode</strong> — no database connected yet. Pick a sample person to explore. Data stays in this browser.
      </p>
      <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
        {people.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50"
              onClick={() => void store?.signIn(m.id, '')}
            >
              <Avatar member={m} />
              <span className="flex-1">
                <span className="block font-medium text-slate-900">{m.name}</span>
                <span className="block text-xs text-slate-500">{m.title}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmailLogin() {
  const { store } = useWorkspace();
  const [mode, setMode] = useState<'signin' | 'signup' | 'magic'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);

  const submit = async () => {
    if (!store) return;
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'signin') await store.signIn(email.trim(), password);
      else if (mode === 'signup') {
        const r = await store.signUp(email.trim(), password);
        if (r.needsConfirmation) setMessage({ tone: 'info', text: 'Check your inbox to confirm your e-mail, then sign in.' });
      } else {
        await store.sendMagicLink(email.trim());
        setMessage({ tone: 'info', text: 'We sent you a sign-in link. Open it on this device.' });
      }
    } catch (e) {
      setMessage({ tone: 'error', text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="flex rounded-lg bg-slate-100 p-0.5 text-sm" role="tablist">
        {(
          [
            ['signin', 'Sign in'],
            ['signup', 'Create account'],
            ['magic', 'E-mail link'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => setMode(id)} className={`flex-1 rounded-md px-2 py-1.5 font-medium ${mode === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>
            {label}
          </button>
        ))}
      </div>
      <Field label="Work e-mail" required>
        {(id) => <input id={id} type="email" autoComplete="email" required className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      {mode !== 'magic' && (
        <Field label="Password" required hint={mode === 'signup' ? 'At least 8 characters.' : undefined}>
          {(id) => (
            <input id={id} type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={mode === 'signup' ? 8 : undefined} required className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
        </Field>
      )}
      {message && <p className={`rounded-md px-3 py-2 text-sm ${message.tone === 'error' ? 'bg-red-50 text-red-700' : 'bg-sky-50 text-sky-900'}`}>{message.text}</p>}
      <Button type="submit" variant="primary" className="w-full" disabled={busy}>
        {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send sign-in link'}
      </Button>
      <p className="text-center text-xs text-slate-500">Only company e-mail addresses can see tracker data.</p>
    </form>
  );
}
