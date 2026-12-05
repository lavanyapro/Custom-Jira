import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import { Bookmark, Bug, ChevronDown, ChevronUp, ChevronsDown, ChevronsUp, Equal, ListTree, SquareCheck, X, Zap } from 'lucide-react';
import type { IssueType, Member, Priority, Status } from '../types.ts';
import { STATUS_LABEL } from '../lib/issueLogic.ts';

// ---------------------------------------------------------------- buttons --

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 shadow-sm disabled:bg-brand-700/50',
  secondary: 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 shadow-sm disabled:opacity-50',
  ghost: 'text-slate-700 hover:bg-slate-100 disabled:opacity-40',
  danger: 'bg-red-600 text-white hover:bg-red-700 shadow-sm disabled:opacity-50',
};

export function Button({ variant = 'secondary', size = 'md', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }) {
  const sz = size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3.5 text-sm';
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:cursor-not-allowed ${sz} ${VARIANT[variant]} ${className}`}
    />
  );
}

/** Two-step destructive button: first click asks, second click confirms. */
export function ConfirmButton({ onConfirm, children, confirmText = 'Click again to confirm', size = 'sm' }: { onConfirm: () => void; children: ReactNode; confirmText?: string; size?: 'sm' | 'md' }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 4000);
    return () => window.clearTimeout(t);
  }, [armed]);
  return armed ? (
    <Button variant="danger" size={size} onClick={() => { setArmed(false); onConfirm(); }}>
      {confirmText}
    </Button>
  ) : (
    <Button variant="ghost" size={size} className="text-red-700 hover:bg-red-50" onClick={() => setArmed(true)}>
      {children}
    </Button>
  );
}

// ------------------------------------------------------------- issue bits --

const TYPE_STYLE: Record<IssueType, { icon: typeof Bug; cls: string }> = {
  Story: { icon: Bookmark, cls: 'bg-emerald-500' },
  Task: { icon: SquareCheck, cls: 'bg-sky-500' },
  Bug: { icon: Bug, cls: 'bg-red-500' },
  Epic: { icon: Zap, cls: 'bg-violet-500' },
  'Sub-task': { icon: ListTree, cls: 'bg-sky-400' },
};

export function TypeIcon({ type, className = '' }: { type: IssueType; className?: string }) {
  const { icon: Icon, cls } = TYPE_STYLE[type];
  return (
    <span className={`inline-flex size-4 shrink-0 items-center justify-center rounded-[4px] text-white ${cls} ${className}`} title={type}>
      <Icon className="size-3" strokeWidth={2.5} aria-label={type} />
    </span>
  );
}

const PRIORITY_STYLE: Record<Priority, { icon: typeof Bug; cls: string }> = {
  Highest: { icon: ChevronsUp, cls: 'text-red-600' },
  High: { icon: ChevronUp, cls: 'text-orange-500' },
  Medium: { icon: Equal, cls: 'text-amber-500' },
  Low: { icon: ChevronDown, cls: 'text-sky-500' },
  Lowest: { icon: ChevronsDown, cls: 'text-sky-400' },
};

export function PriorityIcon({ priority, withLabel = false }: { priority: Priority; withLabel?: boolean }) {
  const { icon: Icon, cls } = PRIORITY_STYLE[priority];
  return (
    <span className="inline-flex items-center gap-1" title={`${priority} priority`}>
      <Icon className={`size-4 shrink-0 ${cls}`} strokeWidth={2.5} aria-label={`${priority} priority`} />
      {withLabel && <span className="text-sm text-slate-700">{priority}</span>}
    </span>
  );
}

export const STATUS_PILL: Record<Status, string> = {
  todo: 'bg-slate-200 text-slate-700',
  inprogress: 'bg-sky-100 text-sky-800',
  review: 'bg-indigo-100 text-indigo-800',
  blocked: 'bg-rose-100 text-rose-800',
  done: 'bg-emerald-100 text-emerald-800',
};

export function StatusPill({ status }: { status: Status }) {
  return <span className={`inline-flex whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${STATUS_PILL[status]}`}>{STATUS_LABEL[status]}</span>;
}

const AVATAR_COLORS = ['bg-teal-600', 'bg-sky-600', 'bg-indigo-600', 'bg-violet-600', 'bg-rose-600', 'bg-amber-600', 'bg-emerald-600', 'bg-slate-600'];

export function Avatar({ member, size = 'sm' }: { member: Member | null; size?: 'xs' | 'sm' | 'md' }) {
  const sz = size === 'xs' ? 'size-5 text-[9px]' : size === 'sm' ? 'size-6 text-[10px]' : 'size-8 text-xs';
  if (!member) {
    return (
      <span className={`inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-slate-400 bg-white text-slate-400 ${sz}`} title="Unassigned">
        ?
      </span>
    );
  }
  const initials = member.name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const color = AVATAR_COLORS[[...member.id].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${color} ${sz}`} title={member.name}>
      {initials}
    </span>
  );
}

export function LabelChip({ children, onRemove }: { children: ReactNode; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700 ring-1 ring-slate-200 ring-inset">
      {children}
      {onRemove && (
        <button type="button" onClick={onRemove} className="text-slate-400 hover:text-slate-700" aria-label={`Remove ${String(children)}`}>
          <X className="size-3" />
        </button>
      )}
    </span>
  );
}

// ------------------------------------------------------------------ forms --

export function Field({ label, required, error, hint, children, className = '' }: { label: string; required?: boolean; error?: string; hint?: ReactNode; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-slate-600">
        {label}
        {required && <span className="ml-0.5 text-red-600">*</span>}
      </label>
      {children(id)}
      {error ? <p className="mt-1 text-xs font-medium text-red-600">{error}</p> : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export const inputCls =
  'w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 hover:border-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none disabled:bg-slate-50';

/** Free-text tags with suggestions (labels, components). */
export function TagInput({ id, value, onChange, suggestions = [], placeholder }: { id?: string; value: string[]; onChange: (v: string[]) => void; suggestions?: string[]; placeholder?: string }) {
  const [text, setText] = useState('');
  const listId = useId();
  const add = (raw: string) => {
    const v = raw.trim().replace(/\s+/g, '-');
    if (v && !value.includes(v)) onChange([...value, v]);
    setText('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(text);
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1));
    }
  };
  return (
    <div className={`${inputCls} flex min-h-9 flex-wrap items-center gap-1 py-1`}>
      {value.map((v) => (
        <LabelChip key={v} onRemove={() => onChange(value.filter((x) => x !== v))}>
          {v}
        </LabelChip>
      ))}
      <input
        id={id}
        list={listId}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKey}
        onBlur={() => text && add(text)}
        placeholder={value.length ? '' : placeholder}
        className="min-w-24 flex-1 border-0 bg-transparent p-0.5 text-sm focus:ring-0 focus:outline-none"
      />
      <datalist id={listId}>
        {suggestions.filter((s) => !value.includes(s)).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  );
}

// ------------------------------------------------------------------ modal --

export function Modal({ open, onClose, title, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'md' | 'lg' | 'xl' }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  const width = size === 'xl' ? 'max-w-5xl' : size === 'lg' ? 'max-w-3xl' : 'max-w-lg';
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className={`w-full ${width} rounded-xl bg-white shadow-2xl ring-1 ring-slate-200`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 rounded-b-xl border-t border-slate-200 bg-slate-50 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function EmptyHint({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-slate-300 bg-white/60 px-4 py-8 text-center text-sm text-slate-500">{children}</div>;
}
