import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { campaignsApi, complianceApi, dealsApi, ledgerApi, socialApi } from '@reelbazaar/api';
import { Metric, StatusPill } from '@reelbazaar/ui';
import { useRole } from '../../context/RoleContext';
import { useAuth } from '../../context/AuthContext';
import ConductorPanel from '../../components/ConductorPanel';
import ApprovalInbox from '../../components/ApprovalInbox';
import type { Campaign, ComplianceDoc, Deal } from '@reelbazaar/config';

const PLATFORMS = ['instagram', 'x', 'linkedin'] as const;
const COMPLIANCE_KINDS = ['tax_id', 'contract', 'disclosure', 'other'] as const;

export default function InfluencerHome() {
  const { theme } = useRole();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [balance, setBalance] = useState({ pending: 0, available: 0, paid: 0 });
  const [accounts, setAccounts] = useState<Array<Record<string, unknown>>>([]);
  const [docs, setDocs] = useState<ComplianceDoc[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [handles, setHandles] = useState<Record<string, string>>({});
  const [oauthBusy, setOauthBusy] = useState<string | null>(null);
  const [deliverableUrls, setDeliverableUrls] = useState<Record<string, string>>({});
  const [docForm, setDocForm] = useState<{ kind: string; title: string; fileUrl: string }>({ kind: 'tax_id', title: '', fileUrl: '' });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [d, l, s, c, cp] = await Promise.all([
        dealsApi.list(),
        ledgerApi.get(),
        socialApi.list(),
        complianceApi.list(),
        campaignsApi.list(),
      ]);
      setDeals(d.deals);
      setBalance(l.balance);
      setAccounts(s.accounts);
      setDocs(c.docs);
      setCampaigns(cp.campaigns);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load your workspace');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function connectOAuth(platform: string) {
    setOauthBusy(platform);
    setError(null);
    try {
      const res = await socialApi.authorize(platform);
      if (res.url) {
        sessionStorage.setItem(`rava_oauth_state_${platform}`, res.state);
        window.location.href = res.url;
        return;
      }
      setError(`OAuth for ${platform} is not configured on the server yet — enter your handle below to link manually.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start OAuth');
    } finally {
      setOauthBusy(null);
    }
  }

  async function connect(platform: string) {
    const handle = handles[platform]?.trim();
    if (!handle) return;
    try {
      await socialApi.manual(platform, handle);
      setHandles((h) => ({ ...h, [platform]: '' }));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not connect account');
    }
  }

  async function disconnect(platform: string) {
    try {
      await socialApi.disconnect(platform);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not disconnect account');
    }
  }

  async function addComplianceDoc() {
    if (!docForm.title.trim()) return;
    try {
      await complianceApi.add({
        kind: docForm.kind,
        title: docForm.title.trim(),
        ...(docForm.fileUrl.trim() ? { fileUrl: docForm.fileUrl.trim() } : {}),
      });
      setDocForm({ kind: 'tax_id', title: '', fileUrl: '' });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add document');
    }
  }

  const activeDeals = deals.filter((d) => !['paid', 'declined'].includes(d.stage));

  return (
    <div className="min-h-[var(--app-h,100vh)] pb-28" style={{ backgroundColor: theme.bg, color: theme.ink }}>
      <div className="mx-auto max-w-5xl px-5 py-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: theme.muted }}>
              Creator studio
            </p>
            <h1 className="mt-1 text-3xl leading-tight" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
              Hey {user?.name?.split(' ')[0] || 'creator'}.
            </h1>
            <p className="mt-1 text-sm" style={{ color: theme.muted }}>
              Deals, money and compliance, with Conductor keeping watch.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/payouts" className="rounded-full border px-3.5 py-2 text-xs font-semibold" style={{ borderColor: theme.border }}>
              Payouts
            </Link>
            <Link to="/reels" className="rounded-full border px-3.5 py-2 text-xs font-semibold" style={{ borderColor: theme.border }}>
              Reels
            </Link>
            <Link to="/discover" className="rounded-full border px-3.5 py-2 text-xs font-semibold" style={{ borderColor: theme.border }}>
              Discover
            </Link>
            <Link to="/profile" className="rounded-full border px-3.5 py-2 text-xs font-semibold" style={{ borderColor: theme.border }}>
              Profile
            </Link>
            <button
              onClick={() => void load()}
              className="rounded-full border px-3.5 py-2 text-xs font-semibold"
              style={{ borderColor: theme.border }}
            >
              Refresh
            </button>
          </div>
        </header>

        {error ? (
          <p className="mt-4 rounded-2xl border border-[#C6524A]/40 bg-[#C6524A]/10 px-4 py-3 text-sm text-[#C6524A]">{error}</p>
        ) : null}

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Metric label="Available" value={`₹${balance.available.toLocaleString('en-IN')}`} accent={theme.accent} />
          <Metric label="Pending" value={`₹${balance.pending.toLocaleString('en-IN')}`} />
          <Metric label="Paid out" value={`₹${balance.paid.toLocaleString('en-IN')}`} />
          <Metric label="Active deals" value={activeDeals.length} />
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-6">
            <section className="rounded-3xl border p-5" style={{ borderColor: theme.border }}>
              <h2 className="text-lg" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
                Connected accounts
              </h2>
              <ul className="mt-4 space-y-3">
                {PLATFORMS.map((platform) => {
                  const account = accounts.find((a) => a.platform === platform);
                  return (
                    <li key={platform} className="flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3" style={{ borderColor: theme.border }}>
                      <span className="w-24 text-sm font-semibold capitalize">{platform}</span>
                      {account ? (
                        <>
                          <span className="text-sm" style={{ color: theme.muted }}>
                            @{String(account.handle)} · {Number(account.followers).toLocaleString('en-IN')} followers
                          </span>
                          <button
                            onClick={() => void disconnect(platform)}
                            className="ml-auto rounded-full border px-3 py-1 text-xs font-semibold"
                            style={{ borderColor: theme.border }}
                          >
                            Disconnect
                          </button>
                        </>
                      ) : (
                        <>
                          <input
                            value={handles[platform] ?? ''}
                            onChange={(e) => setHandles((h) => ({ ...h, [platform]: e.target.value }))}
                            placeholder="handle"
                            aria-label={`${platform} handle`}
                            className="min-w-0 flex-1 rounded-full border bg-transparent px-3 py-1.5 text-sm outline-none"
                            style={{ borderColor: theme.border }}
                          />
                          <button
                            onClick={() => void connectOAuth(platform)}
                            disabled={oauthBusy === platform}
                            className="rounded-full border px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                            style={{ borderColor: theme.border }}
                          >
                            {oauthBusy === platform ? '…' : 'OAuth'}
                          </button>
                          <button
                            onClick={() => void connect(platform)}
                            className="rounded-full px-3.5 py-1.5 text-xs font-semibold"
                            style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                          >
                            Link
                          </button>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="rounded-3xl border p-5" style={{ borderColor: theme.border }}>
              <h2 className="text-lg" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
                Deals
              </h2>
              {deals.length === 0 ? (
                <p className="mt-3 text-sm" style={{ color: theme.muted }}>
                  No deals yet. Conductor will surface matching campaigns as brands launch them.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {deals.map((deal) => (
                    <li key={deal.id} className="rounded-2xl border p-4" style={{ borderColor: theme.border }}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusPill status={deal.stage} />
                        <span className="text-sm font-semibold">₹{Number(deal.amountInr).toLocaleString('en-IN')}</span>
                      </div>
                      <p className="mt-2 text-xs" style={{ color: theme.muted }}>
                        Deadline: {deal.deadline ? new Date(deal.deadline).toLocaleDateString() : 'flexible'} ·{' '}
                        {deal.deliverables?.length ?? 0} deliverables
                      </p>
                      {deal.stage === 'invited' ? (
                        <div className="mt-3 flex gap-2">
                          <button
                            onClick={() => void dealsApi.update(deal.id, { stage: 'accepted' }).then(load).catch((e: Error) => setError(e.message))}
                            className="rounded-full px-3.5 py-1.5 text-xs font-semibold"
                            style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                          >
                            Accept
                          </button>
                          <button
                            onClick={() => void dealsApi.update(deal.id, { stage: 'declined' }).then(load).catch((e: Error) => setError(e.message))}
                            className="rounded-full border px-3.5 py-1.5 text-xs font-semibold"
                            style={{ borderColor: theme.border }}
                          >
                            Decline
                          </button>
                        </div>
                      ) : null}
                      {deal.stage === 'accepted' ? (
                        <button
                          onClick={() => void dealsApi.update(deal.id, { stage: 'in_progress' }).then(load).catch((e: Error) => setError(e.message))}
                          className="mt-3 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                          style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                        >
                          Start work
                        </button>
                      ) : null}
                      {deal.stage === 'in_progress' ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const url = deliverableUrls[deal.id]?.trim();
                            if (!url) {
                              setError('Enter a deliverable link before submitting');
                              return;
                            }
                            void dealsApi
                              .submitDeliverable(deal.id, url)
                              .then(() => {
                                setDeliverableUrls((u) => ({ ...u, [deal.id]: '' }));
                                return load();
                              })
                              .catch((err: Error) => setError(err.message));
                          }}
                          className="mt-3 flex flex-wrap gap-2"
                        >
                          <input
                            type="url"
                            value={deliverableUrls[deal.id] ?? ''}
                            onChange={(e) => setDeliverableUrls((u) => ({ ...u, [deal.id]: e.target.value }))}
                            placeholder="https://… link to reel or post"
                            aria-label="Deliverable URL"
                            className="min-w-0 flex-1 rounded-full border bg-transparent px-3 py-1.5 text-xs outline-none"
                            style={{ borderColor: theme.border }}
                          />
                          <button
                            type="submit"
                            className="rounded-full px-3.5 py-1.5 text-xs font-semibold"
                            style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                          >
                            Submit deliverable
                          </button>
                        </form>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-3xl border p-5" style={{ borderColor: theme.border }}>
              <h2 className="text-lg" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
                Discover campaigns
              </h2>
              {campaigns.length === 0 ? (
                <p className="mt-3 text-sm" style={{ color: theme.muted }}>
                  No live campaigns right now. Brands launch new activations regularly.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {campaigns.slice(0, 6).map((c) => (
                    <li key={c.id} className="rounded-2xl border p-4" style={{ borderColor: theme.border }}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{c.title}</span>
                        <span className="text-xs font-semibold">₹{Number(c.budgetInr).toLocaleString('en-IN')}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs" style={{ color: theme.muted }}>
                        {c.brief}
                      </p>
                      {c.niches?.length ? (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {c.niches.map((n) => (
                            <span key={n} className="rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wide" style={{ borderColor: theme.border, color: theme.muted }}>
                              {n}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-3xl border p-5" style={{ borderColor: theme.border }}>
              <h2 className="text-lg" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
                Compliance vault
              </h2>
              <div className="mt-4 grid gap-2 sm:grid-cols-[auto_1fr_1fr_auto]">
                <select
                  value={docForm.kind}
                  onChange={(e) => setDocForm((f) => ({ ...f, kind: e.target.value }))}
                  aria-label="Document kind"
                  className="rounded-full border bg-transparent px-3 py-1.5 text-xs outline-none"
                  style={{ borderColor: theme.border, color: theme.ink }}
                >
                  {COMPLIANCE_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {k.replace('_', ' ')}
                    </option>
                  ))}
                </select>
                <input
                  value={docForm.title}
                  onChange={(e) => setDocForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Title (e.g. GST certificate)"
                  aria-label="Document title"
                  className="min-w-0 rounded-full border bg-transparent px-3 py-1.5 text-xs outline-none"
                  style={{ borderColor: theme.border }}
                />
                <input
                  value={docForm.fileUrl}
                  onChange={(e) => setDocForm((f) => ({ ...f, fileUrl: e.target.value }))}
                  placeholder="File URL (optional)"
                  aria-label="Document file URL"
                  className="min-w-0 rounded-full border bg-transparent px-3 py-1.5 text-xs outline-none"
                  style={{ borderColor: theme.border }}
                />
                <button
                  onClick={() => void addComplianceDoc()}
                  disabled={!docForm.title.trim()}
                  className="rounded-full px-4 py-1.5 text-xs font-semibold disabled:opacity-40"
                  style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                >
                  Add
                </button>
              </div>
              {docs.length === 0 ? (
                <p className="mt-3 text-sm" style={{ color: theme.muted }}>
                  No documents. Add tax IDs, contracts and #ad disclosures here.
                </p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {docs.map((doc) => (
                    <li key={doc.id} className="flex items-center justify-between rounded-2xl border px-4 py-2.5" style={{ borderColor: theme.border }}>
                      <span className="text-sm">
                        {doc.title}
                        <span className="ml-2 text-[10px] uppercase tracking-wide opacity-50">{doc.kind.replace('_', ' ')}</span>
                      </span>
                      <StatusPill status={doc.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="space-y-6">
            <ApprovalInbox />
            <section className="rounded-3xl border p-5" style={{ borderColor: theme.border }}>
              <h2 className="text-lg" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
                Payouts
              </h2>
              <p className="mt-2 text-sm" style={{ color: theme.muted }}>
                ₹{balance.available.toLocaleString('en-IN')} available. Requests go through Razorpay when payouts are
                enabled, otherwise they are queued for processing.
              </p>
              <button
                onClick={() => void navigate('/payouts')}
                disabled={balance.available <= 0}
                className="mt-3 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-40"
                style={{ backgroundColor: theme.accent, color: theme.accentInk }}
              >
                Request payout
              </button>
            </section>
          </div>
        </div>
      </div>
      <ConductorPanel />
    </div>
  );
}
