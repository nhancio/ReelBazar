import React from 'react';

export function Metric({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string | number;
  hint?: string;
  accent?: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-current/10 bg-current/5 px-4 py-3 backdrop-blur-sm">
      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] opacity-55">{label}</span>
      <span className="text-2xl font-semibold leading-none tracking-tight" style={accent ? { color: accent } : undefined}>
        {value}
      </span>
      {hint ? <span className="text-xs opacity-55">{hint}</span> : null}
    </div>
  );
}
