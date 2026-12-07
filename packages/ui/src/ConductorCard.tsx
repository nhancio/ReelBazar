import React from 'react';

export type ConductorTone = 'info' | 'action' | 'warning';

const toneStyles: Record<ConductorTone, { bar: string; label: string }> = {
  info: { bar: '#4F7FD6', label: 'Conductor' },
  action: { bar: '#E8A33D', label: 'Needs approval' },
  warning: { bar: '#C6524A', label: 'Attention' },
};

export function ConductorCard({
  title,
  detail,
  tone = 'info',
  actionLabel,
  onAction,
}: {
  title: string;
  detail: string;
  tone?: ConductorTone;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const t = toneStyles[tone];
  return (
    <article
      className="relative overflow-hidden rounded-2xl border border-current/10 bg-current/5 p-4 pl-5 backdrop-blur-sm"
      aria-live="polite"
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: t.bar }} />
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] opacity-60">
        <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: t.bar }} />
        {t.label}
      </div>
      <h3 className="mt-2 text-[15px] font-semibold leading-snug">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed opacity-70">{detail}</p>
      {actionLabel && onAction ? (
        <button
          onClick={onAction}
          className="mt-3 rounded-full border border-current/20 px-3.5 py-1.5 text-xs font-semibold transition-colors hover:bg-current/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {actionLabel}
        </button>
      ) : null}
    </article>
  );
}
