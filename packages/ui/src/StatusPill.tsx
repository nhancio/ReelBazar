import React from 'react';
import { tokens } from './tokens';

const statusColors: Record<string, string> = {
  positive: tokens.status.positive,
  warning: tokens.status.warning,
  danger: tokens.status.danger,
  info: tokens.status.info,
  neutral: tokens.status.neutral,
};

const stageTone: Record<string, keyof typeof statusColors> = {
  invited: 'info',
  negotiating: 'warning',
  accepted: 'positive',
  in_progress: 'positive',
  submitted: 'info',
  approved: 'positive',
  paid: 'positive',
  declined: 'danger',
  draft: 'neutral',
  live: 'positive',
  paused: 'warning',
  closed: 'neutral',
  missing: 'danger',
  verified: 'positive',
  proposed: 'warning',
  executed: 'positive',
  rejected: 'neutral',
  failed: 'danger',
};

export function StatusPill({ status, className = '' }: { status: string; className?: string }) {
  const tone = stageTone[status] ?? 'neutral';
  const color = statusColors[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${className}`}
      style={{ color, backgroundColor: `${color}1A`, border: `1px solid ${color}33` }}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      {status.replace(/_/g, ' ')}
    </span>
  );
}
