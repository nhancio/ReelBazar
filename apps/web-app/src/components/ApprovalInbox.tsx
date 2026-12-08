import { useCallback, useEffect, useState } from 'react';
import { conductorApi } from '@reelbazaar/api';
import type { ConductorAction } from '@reelbazaar/config';

export function formatActionSummary(action: ConductorAction): {
  title: string;
  detail: string;
  approveLabel: string;
  dotColor: string;
  tag: string;
} {
  const p = action.payload ?? {};
  const str = (k: string) => (p[k] !== undefined && p[k] !== null ? String(p[k]) : '');
  const dateStr = (k: string) => {
    const raw = str(k);
    if (!raw) return '';
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? raw : d.toLocaleDateString('en-IN');
  };

  switch (action.kind) {
    case 'deadline_reminder':
      return {
        title: 'Deal deadline approaching',
        detail: `Due ${dateStr('deadline') || 'soon'}${str('dealId') ? ` · Deal ${str('dealId').slice(0, 8)}` : ''}`,
        approveLabel: 'Acknowledge',
        dotColor: '#f45c44',
        tag: 'Timeline',
      };
    case 'campaign_match':
      return {
        title: `Campaign match: ${str('title') || 'New campaign'}`,
        detail: p.score !== undefined ? `Fit score ${str('score')}% — matches your audience` : 'Matches your profile',
        approveLabel: 'Approve',
        dotColor: '#8b5cf6',
        tag: 'Match',
      };
    case 'compliance_expiry':
      return {
        title: `Expiring document: ${str('title') || 'Compliance doc'}`,
        detail: `Expires ${dateStr('expiresAt') || 'soon'}`,
        approveLabel: 'Acknowledge',
        dotColor: '#0ea5e9',
        tag: 'Compliance',
      };
    case 'send_email':
    case 'draft_outreach_email':
      return {
        title: action.kind === 'send_email' ? 'Send outreach email' : 'Draft outreach pitch',
        detail: `To ${str('to')} — ${str('subject')}`,
        approveLabel: 'Approve',
        dotColor: '#ec4890',
        tag: 'Outreach',
      };
    case 'request_payout':
      return {
        title: 'Request escrow payout',
        detail: `₹${Number(p.amountInr || 0).toLocaleString('en-IN')} to linked bank`,
        approveLabel: 'Approve',
        dotColor: '#16b882',
        tag: 'Payout',
      };
    case 'create_campaign':
      return {
        title: `Launch campaign: ${str('title') || 'Untitled'}`,
        detail: `₹${Number(p.budgetInr || 0).toLocaleString('en-IN')} · ${str('type').replace('_', ' ')}`,
        approveLabel: 'Approve',
        dotColor: '#2563eb',
        tag: 'Campaign',
      };
    case 'update_deal_stage':
      return {
        title: 'Advance deal stage',
        detail: `Move deal ${str('dealId').slice(0, 8)} to ${str('stage').replace('_', ' ')}`,
        approveLabel: 'Approve',
        dotColor: '#16b882',
        tag: 'Pipeline',
      };
    case 'add_compliance_doc':
      return {
        title: `Add compliance doc: ${str('title')}`,
        detail: str('kind').replace('_', ' '),
        approveLabel: 'Approve',
        dotColor: '#0ea5e9',
        tag: 'Compliance',
      };
    case 'link_social_account':
      return {
        title: `Link ${str('platform')} account`,
        detail: `@${str('handle')}`,
        approveLabel: 'Approve',
        dotColor: '#8b5cf6',
        tag: 'Social',
      };
    default: {
      const pairs = Object.entries(p)
        .filter(([, v]) => v !== null && v !== undefined && v !== '')
        .map(([k, v]) => `${k}: ${String(v)}`);
      return {
        title: action.kind.replace(/_/g, ' '),
        detail: pairs.join(' · ') || 'Review proposed action',
        approveLabel: 'Approve',
        dotColor: '#8b5cf6',
        tag: 'Conductor',
      };
    }
  }
}

interface ApprovalInboxProps {
  onCountChange?: (count: number) => void;
}

export default function ApprovalInbox({ onCountChange }: ApprovalInboxProps) {
  const [actions, setActions] = useState<ConductorAction[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [proactive, setProactive] = useState(true);
  const [prefBusy, setPrefBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await conductorApi.actions('proposed');
      setActions(res.actions);
      onCountChange?.(res.actions.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load actions');
    }
  }, [onCountChange]);

  useEffect(() => {
    void load();
    conductorApi
      .preferences()
      .then((r) => setProactive(r.preferences.proactiveEnabled))
      .catch(() => {});
  }, [load]);

  async function toggleProactive() {
    setPrefBusy(true);
    const next = !proactive;
    try {
      await conductorApi.updatePreferences({ proactiveEnabled: next });
      setProactive(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update preferences');
    } finally {
      setPrefBusy(false);
    }
  }

  async function resolve(action: ConductorAction, approve: boolean) {
    setBusyId(action.id);
    setError(null);
    try {
      if (approve) await conductorApi.approve(action.id);
      else await conductorApi.reject(action.id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section id="approval-inbox" aria-labelledby="inbox-title" className="rava-inbox-wrap">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h2 id="inbox-title" className="text-[20px] font-medium tracking-[-0.5px] text-[#171717]">
            Approval Inbox
          </h2>
          <span className="text-[12px] text-[#888888]">
            {actions.length} {actions.length === 1 ? 'proposal' : 'proposals'} waiting
          </span>
        </div>

        <div className="flex items-center gap-2.5 rounded-full border border-[#eeeeee] bg-white px-3 py-1.5">
          <span className="text-[12px] text-[#666666]">Conductor proactive checks</span>
          <button
            type="button"
            onClick={() => void toggleProactive()}
            disabled={prefBusy}
            role="switch"
            aria-checked={proactive}
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
              proactive
                ? 'bg-[#16b882]/15 text-[#16b882]'
                : 'bg-[#f4f4f4] text-[#888888]'
            }`}
          >
            {proactive ? 'Active' : 'Paused'}
          </button>
        </div>
      </div>

      {actions.length === 0 ? (
        <div className="rava-card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-[#16b882]" />
            <p className="text-[13px] text-[#555555]">
              All clear — Conductor has no pending proposals. Proactive checks for brand matches, deal deadlines, and compliance expiries run automatically.
            </p>
          </div>
          <span className="text-[11.5px] text-[#888888]">Human-in-the-loop</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {actions.map((a) => {
            const view = formatActionSummary(a);
            return (
              <article
                key={a.id}
                className="rava-card flex min-h-[148px] flex-col justify-between gap-3.5 p-4 transition-colors hover:border-[#333333]"
              >
                <div>
                  <div className="flex items-center gap-2 text-[11.5px] text-[#888888]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border-[1.5px] border-white shadow-sm"
                      style={{ backgroundColor: view.dotColor }}
                    />
                    <span>Conductor · {view.tag}</span>
                  </div>
                  <p className="mt-2.5 text-[14px] font-medium leading-[20px] text-[#171717]">
                    {view.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[12px] leading-[17px] text-[#666666]">
                    {view.detail}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void resolve(a, true)}
                    disabled={busyId === a.id}
                    className="rava-btn-dark !h-[30px] !px-3 !text-[12px] !shadow-none"
                  >
                    {view.approveLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => void resolve(a, false)}
                    disabled={busyId === a.id}
                    className="rava-btn-light !h-[30px] !px-2.5 !text-[12px]"
                  >
                    Dismiss
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {error && <p className="mt-3 text-[12px] text-[#f45c44]">{error}</p>}
    </section>
  );
}
