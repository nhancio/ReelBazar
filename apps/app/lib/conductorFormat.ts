import type { ConductorAction } from '@reelbazaar/config';

export function formatActionSummary(action: ConductorAction): { title: string; detail: string; approveLabel: string } {
  const p = action.payload ?? {};
  const str = (k: string) => (p[k] !== undefined && p[k] !== null ? String(p[k]) : '');
  const dateStr = (k: string) => {
    const raw = str(k);
    if (!raw) return '';
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? raw : d.toLocaleDateString();
  };

  switch (action.kind) {
    case 'deadline_reminder':
      return {
        title: 'Deal deadline approaching',
        detail: `Due ${dateStr('deadline') || 'soon'}${str('dealId') ? ` · Deal ${str('dealId').slice(0, 8)}` : ''}`,
        approveLabel: 'Acknowledge',
      };
    case 'campaign_match':
      return {
        title: `Campaign match: ${str('title') || 'New campaign'}`,
        detail: p.score !== undefined ? `Fit score ${str('score')}` : 'Matches your profile',
        approveLabel: 'Acknowledge',
      };
    case 'compliance_expiry':
      return {
        title: `Expiring document: ${str('title') || 'Compliance doc'}`,
        detail: `Expires ${dateStr('expiresAt') || 'soon'}`,
        approveLabel: 'Acknowledge',
      };
    case 'send_email':
    case 'draft_outreach_email':
      return {
        title: action.kind === 'send_email' ? 'Send outreach email' : 'Save email draft',
        detail: `To ${str('to')} — ${str('subject')}`,
        approveLabel: 'Approve',
      };
    case 'request_payout':
      return {
        title: 'Request payout',
        detail: `₹${Number(p.amountInr || 0).toLocaleString('en-IN')}`,
        approveLabel: 'Approve',
      };
    case 'create_campaign':
      return {
        title: `Create campaign: ${str('title') || 'Untitled'}`,
        detail: `₹${Number(p.budgetInr || 0).toLocaleString('en-IN')} · ${str('type').replace('_', ' ')}`,
        approveLabel: 'Approve',
      };
    case 'update_deal_stage':
      return {
        title: 'Update deal stage',
        detail: `Move deal ${str('dealId').slice(0, 8)} to ${str('stage').replace('_', ' ')}`,
        approveLabel: 'Approve',
      };
    case 'add_compliance_doc':
      return {
        title: `Add compliance doc: ${str('title')}`,
        detail: str('kind').replace('_', ' '),
        approveLabel: 'Approve',
      };
    case 'link_social_account':
      return {
        title: `Link ${str('platform')} account`,
        detail: `@${str('handle')}`,
        approveLabel: 'Approve',
      };
    default: {
      const pairs = Object.entries(p)
        .filter(([, v]) => v !== null && v !== undefined && v !== '')
        .map(([k, v]) => `${k}: ${String(v)}`);
      return {
        title: action.kind.replace(/_/g, ' '),
        detail: pairs.join(' · ') || 'Review action',
        approveLabel: 'Approve',
      };
    }
  }
}
