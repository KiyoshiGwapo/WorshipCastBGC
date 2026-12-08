import type { ReactNode } from 'react';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

/** Title strip used at the top of every module page. */
export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-surface-950/80 px-5 py-3.5 backdrop-blur">
      <div className="min-w-0">
        <h1 className="truncate text-[17px] font-semibold leading-tight tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-0.5 truncate text-xs text-content-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}
