import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  subtitle?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

export function Panel({ title, subtitle, icon, actions, className = '', bodyClassName = 'p-5', children }: PanelProps) {
  return (
    <section className={`panel flex flex-col ${className}`} aria-label={title}>
      <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
        <div className="flex min-w-0 items-start gap-2.5">
          {icon && <span className="mt-0.5 text-brand-700">{icon}</span>}
          <div className="min-w-0">
            <h2 className="panel-title">{title}</h2>
            {subtitle && <p className="panel-subtitle mt-0.5">{subtitle}</p>}
          </div>
        </div>
        {actions}
      </header>
      <div className={`flex-1 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="flex h-full min-h-32 items-center justify-center text-sm text-slate-400">{children}</div>;
}
