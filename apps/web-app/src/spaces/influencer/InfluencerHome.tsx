import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { campaignsApi, complianceApi, dealsApi, ledgerApi, socialApi } from '@reelbazaar/api';
import { useAuth } from '../../context/AuthContext';
import PortalShell from '../../components/PortalShell';
import ApprovalInbox from '../../components/ApprovalInbox';
import type { Campaign, ComplianceDoc, Deal } from '@reelbazaar/config';

const PLATFORMS = ['instagram', 'x', 'linkedin'] as const;
const COMPLIANCE_KINDS = ['tax_id', 'contract', 'disclosure', 'other'] as const;

const compactInr = (v: number) =>
  v >= 1e7
    ? `₹${(v / 1e7).toFixed(2).replace(/\.?0+$/, '')} Cr`
    : v >= 1e5
      ? `₹${(v / 1e5).toFixed(2).replace(/\.?0+$/, '')}L`
      : `₹${Number(v || 0).toLocaleString('en-IN')}`;

function stageChipClass(stage: string) {
  if (stage === 'paid' || stage === 'approved') return 'rava-status-chip is-emerald';
  if (stage === 'declined' || stage === 'disputed') return 'rava-status-chip is-coral';
  return 'rava-status-chip';
}

function PlatformIcon({ platform }: { platform: string }) {
  if (platform === 'instagram') {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-[#8b5cf6]/10 text-[#8b5cf6]">
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      </span>
    );
  }
  if (platform === 'x') {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-[#2563eb]/10 text-[#2563eb]">
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      </span>
    );
  }
  return (
    <span className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-[#0ea5e9]/10 text-[#0ea5e9]">
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect x="2" y="9" width="4" height="12" />
        <circle cx="4" cy="4" r="2" />
      </svg>
    </span>
  );
}

export default function InfluencerHome() {
  const { user } = useAuth();
  const location = useLocation();
  const initialSection = (location.state as { section?: string } | null)?.section || 'overview';
  const [section, setSection] = useState<string>(initialSection);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [pendingApprovals, setPendingApprovals] = useState(0);

  const [deals, setDeals] = useState<Deal[]>([]);
  const [balance, setBalance] = useState({ pending: 0, available: 0, paid: 0 });
  const [accounts, setAccounts] = useState<Array<Record<string, unknown>>>([]);
  const [docs, setDocs] = useState<ComplianceDoc[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [handles, setHandles] = useState<Record<string, string>>({});
  const [oauthBusy, setOauthBusy] = useState<string | null>(null);
  const [deliverableUrls, setDeliverableUrls] = useState<Record<string, string>>({});
  const [docForm, setDocForm] = useState<{ kind: string; title: string; fileUrl: string }>({
    kind: 'tax_id',
    title: '',
    fileUrl: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const nextSec = (location.state as { section?: string } | null)?.section;
    if (nextSec) setSection(nextSec);
  }, [location.state]);

  const load = useCallback(async () => {
    setLoading(true);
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
    } finally {
      setLoading(false);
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
      setError(`OAuth for ${platform} is not configured yet — enter your handle to link manually.`);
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
  const query = search.trim().toLowerCase();

  const filteredDeals = deals.filter((d) => {
    if (stageFilter !== 'all' && d.stage !== stageFilter) return false;
    if (!query) return true;
    return (
      d.id.toLowerCase().includes(query) ||
      d.stage.toLowerCase().includes(query) ||
      String(d.campaignId || '').toLowerCase().includes(query)
    );
  });

  const filteredCampaigns = campaigns.filter((c) => {
    if (!query) return true;
    return (
      c.title.toLowerCase().includes(query) ||
      c.brief.toLowerCase().includes(query) ||
      (c.niches || []).some((n) => n.toLowerCase().includes(query))
    );
  });

  const firstName = user?.name?.split(' ')[0] || user?.username || 'Creator';

  return (
    <PortalShell
      activeSection={section}
      onSelectSection={setSection}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search deals, campaigns, niches…"
      pendingCount={pendingApprovals}
    >
      <div className="flex flex-col gap-7">
        {/* Greeting / Page Header */}
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="rava-reveal text-[28px] font-medium leading-[34px] tracking-[-0.7px] text-[#171717]">
              {section === 'overview' && `Welcome back, ${firstName}`}
              {section === 'deals' && 'Deals & Pipeline'}
              {section === 'campaigns' && 'Brand Campaigns'}
              {section === 'compliance' && 'Compliance Vault'}
              {section === 'accounts' && 'Connected Accounts'}
            </h1>
            <p className="mt-1.5 text-[13.5px] text-[#666666]">
              {section === 'overview' &&
                `${activeDeals.length} active ${activeDeals.length === 1 ? 'deal' : 'deals'} · ${pendingApprovals} Conductor proposals pending · ${accounts.length}/3 socials connected`}
              {section === 'deals' && 'Track brand invitations, submit reel deliverables, and monitor escrow releases.'}
              {section === 'campaigns' && 'Live brand activations and product drops matching your creator profile.'}
              {section === 'compliance' && 'Keep GST, PAN, brand contracts, and #ad disclosures audit-ready.'}
              {section === 'accounts' && 'Sync your Instagram, X, and LinkedIn handles for live brand matching.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button type="button" onClick={() => void load()} className="rava-btn-light !h-[36px] !px-3.5">
              {loading ? 'Syncing…' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={() => setSection('campaigns')}
              className="rava-btn-dark !h-[36px] !px-4"
            >
              Browse Campaigns
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-[10px] border border-[#f45c44]/30 bg-[#f45c44]/10 px-4 py-3 text-[13px] text-[#f45c44]">
            {error}
          </div>
        )}

        {/* OVERVIEW KPI STRIP */}
        {section === 'overview' && (
          <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4" aria-label="Key metrics">
            <article className="rava-card rava-reveal flex min-h-[124px] flex-col justify-between p-[18px_20px]">
              <div>
                <div className="text-[12px] text-[#888888]">Available Balance</div>
                <div className="mt-2.5 text-[22px] font-semibold tracking-[-0.4px] text-[#171717] tabular-nums">
                  {compactInr(balance.available)}
                </div>
              </div>
              <div className="mt-3.5 flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#16b882]/10 px-2 py-0.5 text-[11.5px] font-semibold text-[#16b882]">
                  Ready
                </span>
                <span className="text-[11.5px] text-[#888888]">for instant payout</span>
              </div>
            </article>

            <article className="rava-card rava-reveal flex min-h-[124px] flex-col justify-between p-[18px_20px]">
              <div>
                <div className="text-[12px] text-[#888888]">Pending Escrow</div>
                <div className="mt-2.5 text-[22px] font-semibold tracking-[-0.4px] text-[#171717] tabular-nums">
                  {compactInr(balance.pending)}
                </div>
              </div>
              <div className="mt-3.5 flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#f4f4f4] px-2 py-0.5 text-[11.5px] font-semibold text-[#555555]">
                  Escrowed
                </span>
                <span className="text-[11.5px] text-[#888888]">releases on approval</span>
              </div>
            </article>

            <article className="rava-card rava-reveal flex min-h-[124px] flex-col justify-between p-[18px_20px]">
              <div>
                <div className="text-[12px] text-[#888888]">Paid Out</div>
                <div className="mt-2.5 text-[22px] font-semibold tracking-[-0.4px] text-[#171717] tabular-nums">
                  {compactInr(balance.paid)}
                </div>
              </div>
              <div className="mt-3.5 flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#16b882]/10 px-2 py-0.5 text-[11.5px] font-semibold text-[#16b882]">
                  Settled
                </span>
                <span className="text-[11.5px] text-[#888888]">all time</span>
              </div>
            </article>

            <article className="rava-card rava-reveal flex min-h-[124px] flex-col justify-between p-[18px_20px]">
              <div>
                <div className="text-[12px] text-[#888888]">Active Deals</div>
                <div className="mt-2.5 text-[22px] font-semibold tracking-[-0.4px] text-[#171717] tabular-nums">
                  {activeDeals.length}
                </div>
              </div>
              <div className="mt-3.5 flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#f4f4f4] px-2 py-0.5 text-[11.5px] font-semibold text-[#555555]">
                  {campaigns.length} live
                </span>
                <span className="text-[11.5px] text-[#888888]">campaigns open</span>
              </div>
            </article>
          </section>
        )}

        {/* MIDDLE SPLIT: Active Deals Table + Right Rail (Quick Payouts & Connected Accounts) */}
        {(section === 'overview' || section === 'deals') && (
          <section className={`grid gap-3.5 ${section === 'overview' ? 'xl:grid-cols-[minmax(0,2.15fr)_minmax(0,1fr)] items-start' : 'grid-cols-1'}`}>
            {/* Deals & Deliverables Table Card */}
            <article className="rava-card p-[18px_20px]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[13.5px] font-medium text-[#171717]">
                  Active Deals &amp; Deliverables
                </h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  {section === 'deals' ? (
                    ['all', 'invited', 'accepted', 'in_progress', 'submitted', 'paid'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStageFilter(st)}
                        className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium capitalize transition-colors ${
                          stageFilter === st
                            ? 'bg-[#171717] text-white'
                            : 'border border-[#eeeeee] bg-[#fafafa] text-[#666666] hover:text-[#171717]'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ))
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSection('deals')}
                      className="rava-btn-light"
                    >
                      View pipeline
                    </button>
                  )}
                </div>
              </div>

              {filteredDeals.length === 0 ? (
                <div className="mt-5 rounded-[10px] border border-dashed border-[#dddddd] bg-[#fafafa] px-5 py-8 text-center">
                  <p className="text-[13px] font-medium text-[#171717]">No deals in this view yet</p>
                  <p className="mt-1 text-[12px] text-[#777777]">
                    Conductor automatically surfaces matching brand campaigns as brands launch activations.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection('campaigns')}
                    className="rava-btn-dark mt-4 !h-[32px] !text-[12px]"
                  >
                    Browse live campaigns →
                  </button>
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="text-[12px] font-medium text-[#888888]">
                        <th className="pb-2.5 pr-3">Deal</th>
                        <th className="px-3 pb-2.5">Deliverables</th>
                        <th className="px-3 pb-2.5">Deadline</th>
                        <th className="px-3 pb-2.5">Status</th>
                        <th className="pb-2.5 pl-3 text-right">Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDeals.map((deal) => (
                        <tr key={deal.id} className="border-t border-[#eeeeee] transition-colors hover:bg-[#fafafa]">
                          <td className="py-3.5 pr-3 align-top">
                            <div className="font-medium text-[#171717]">
                              Campaign #{String(deal.campaignId || deal.id).slice(0, 8)}
                            </div>
                            {/* Inline Deal Actions */}
                            {deal.stage === 'invited' && (
                              <div className="mt-2 flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void dealsApi
                                      .update(deal.id, { stage: 'accepted' })
                                      .then(load)
                                      .catch((e: Error) => setError(e.message))
                                  }
                                  className="rava-btn-dark !h-[26px] !px-2.5 !text-[11.5px] !shadow-none"
                                >
                                  Accept
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void dealsApi
                                      .update(deal.id, { stage: 'declined' })
                                      .then(load)
                                      .catch((e: Error) => setError(e.message))
                                  }
                                  className="rava-btn-light !h-[26px] !px-2.5 !text-[11.5px]"
                                >
                                  Decline
                                </button>
                              </div>
                            )}
                            {deal.stage === 'accepted' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void dealsApi
                                    .update(deal.id, { stage: 'in_progress' })
                                    .then(load)
                                    .catch((e: Error) => setError(e.message))
                                }
                                className="rava-btn-dark mt-2 !h-[26px] !px-2.5 !text-[11.5px] !shadow-none"
                              >
                                Start work
                              </button>
                            )}
                            {deal.stage === 'in_progress' && (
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
                                className="mt-2 flex max-w-[300px] items-center gap-1.5"
                              >
                                <input
                                  type="url"
                                  value={deliverableUrls[deal.id] ?? ''}
                                  onChange={(e) =>
                                    setDeliverableUrls((u) => ({ ...u, [deal.id]: e.target.value }))
                                  }
                                  placeholder="https://… reel link"
                                  className="rava-input !h-[28px] !text-[12px]"
                                />
                                <button
                                  type="submit"
                                  className="rava-btn-dark !h-[28px] shrink-0 !px-2.5 !text-[11.5px] !shadow-none"
                                >
                                  Submit
                                </button>
                              </form>
                            )}
                          </td>
                          <td className="px-3 py-3.5 align-top text-[#666666] tabular-nums">
                            {deal.deliverables?.length ?? 0} items
                          </td>
                          <td className="px-3 py-3.5 align-top text-[#666666]">
                            {deal.deadline ? new Date(deal.deadline).toLocaleDateString('en-IN') : 'Flexible'}
                          </td>
                          <td className="px-3 py-3.5 align-top">
                            <span className={stageChipClass(deal.stage)}>
                              {deal.stage.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3.5 pl-3 text-right align-top font-medium text-[#171717] tabular-nums">
                            ₹{Number(deal.amountInr || 0).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>

            {/* Right Rail: Quick Payouts + Connected Accounts (only on Overview) */}
            {section === 'overview' && (
              <div className="flex flex-col gap-3.5">
                {/* Quick Payouts Card */}
                <article className="rava-card flex flex-col gap-3.5 p-[18px_20px]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[13px] font-medium text-[#171717]">Quick Payouts</h2>
                    <span className="rava-status-chip is-emerald">RazorpayX</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[22px] font-semibold tracking-[-0.4px] text-[#171717] tabular-nums">
                      ₹{balance.available.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[12px] text-[#888888]">available now</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#eeeeee] pt-3 text-[12px] text-[#666666]">
                    <span>Pending escrow</span>
                    <span className="font-medium text-[#171717] tabular-nums">
                      ₹{balance.pending.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <Link to="/payouts" className="rava-btn-dark w-full !h-[36px]">
                    Manage &amp; Withdraw Payouts
                  </Link>
                </article>

                {/* Connected Social Accounts Card */}
                <article className="rava-card flex flex-col gap-3.5 p-[18px_20px]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[13px] font-medium text-[#171717]">Connected Accounts</h2>
                    <button
                      type="button"
                      onClick={() => setSection('accounts')}
                      className="text-[12px] font-medium text-[#666666] hover:text-[#171717]"
                    >
                      Manage
                    </button>
                  </div>

                  <div className="flex flex-col gap-3">
                    {PLATFORMS.map((platform) => {
                      const account = accounts.find((a) => a.platform === platform);
                      return (
                        <div key={platform} className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <PlatformIcon platform={platform} />
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-medium capitalize text-[#171717]">
                                {account ? `@${String(account.handle)}` : platform}
                              </div>
                              {account && (
                                <div className="text-[11px] text-[#888888]">
                                  {Number(account.followers || 0).toLocaleString('en-IN')} followers
                                </div>
                              )}
                            </div>
                          </div>
                          {account ? (
                            <span className="inline-flex items-center gap-1.5 text-[12px] text-[#666666]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#16b882]" />
                              Live
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSection('accounts')}
                              className="rava-btn-light !h-[26px] !px-2.5 !text-[11.5px]"
                            >
                              Connect
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </article>
              </div>
            )}
          </section>
        )}

        {/* CONNECTED ACCOUNTS FULL MANAGER */}
        {section === 'accounts' && (
          <section className="rava-card p-5">
            <h2 className="text-[14px] font-medium text-[#171717]">Link Social Channels</h2>
            <p className="mt-1 text-[12.5px] text-[#666666]">
              Connect via OAuth for verified insights or link your public handle so brands can discover you.
            </p>
            <div className="mt-5 space-y-3">
              {PLATFORMS.map((platform) => {
                const account = accounts.find((a) => a.platform === platform);
                return (
                  <div
                    key={platform}
                    className="flex flex-wrap items-center gap-3 rounded-[10px] border border-[#eeeeee] bg-[#fafafa] p-3.5"
                  >
                    <PlatformIcon platform={platform} />
                    <span className="w-24 text-[13px] font-medium capitalize text-[#171717]">{platform}</span>
                    {account ? (
                      <>
                        <span className="text-[13px] text-[#555555]">
                          @{String(account.handle)} · {Number(account.followers || 0).toLocaleString('en-IN')} followers
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16b882]/10 px-2.5 py-0.5 text-[11.5px] font-medium text-[#16b882]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#16b882]" />
                          Connected
                        </span>
                        <button
                          type="button"
                          onClick={() => void disconnect(platform)}
                          className="rava-btn-light ml-auto"
                        >
                          Disconnect
                        </button>
                      </>
                    ) : (
                      <>
                        <input
                          value={handles[platform] ?? ''}
                          onChange={(e) => setHandles((h) => ({ ...h, [platform]: e.target.value }))}
                          placeholder={`Enter ${platform} @handle`}
                          aria-label={`${platform} handle`}
                          className="rava-input !h-[34px] max-w-[260px] !bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => void connectOAuth(platform)}
                          disabled={oauthBusy === platform}
                          className="rava-btn-light !h-[34px]"
                        >
                          {oauthBusy === platform ? 'Opening…' : 'Connect OAuth'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void connect(platform)}
                          className="rava-btn-dark !h-[34px]"
                        >
                          Link Handle
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* LIVE CAMPAIGNS MARKETPLACE */}
        {(section === 'overview' || section === 'campaigns') && (
          <section className="rava-card p-[18px_20px]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[13.5px] font-medium text-[#171717]">Discover Brand Campaigns</h2>
                <p className="mt-0.5 text-[12px] text-[#888888]">
                  Active brand activations open for Indian creators
                </p>
              </div>
              {section === 'overview' && campaigns.length > 3 && (
                <button type="button" onClick={() => setSection('campaigns')} className="rava-btn-light">
                  All {campaigns.length} campaigns
                </button>
              )}
            </div>

            {filteredCampaigns.length === 0 ? (
              <p className="mt-4 text-[13px] text-[#777777]">
                No live campaigns match right now. Brands launch new activations regularly.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                {(section === 'overview' ? filteredCampaigns.slice(0, 3) : filteredCampaigns).map((c) => (
                  <article
                    key={c.id}
                    className="flex flex-col justify-between rounded-[10px] border border-[#eeeeee] bg-[#fafafa] p-4 transition-colors hover:border-[#cccccc] hover:bg-white"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[13.5px] font-medium text-[#171717]">{c.title}</h3>
                        <span className="shrink-0 font-semibold text-[#171717] tabular-nums">
                          ₹{Number(c.budgetInr || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[12px] leading-[18px] text-[#666666]">
                        {c.brief}
                      </p>
                    </div>
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#eeeeee] pt-3">
                      <div className="flex flex-wrap gap-1">
                        {(c.niches || []).slice(0, 3).map((n) => (
                          <span
                            key={n}
                            className="rounded-full border border-[#eeeeee] bg-white px-2 py-0.5 text-[10.5px] capitalize text-[#666666]"
                          >
                            {n}
                          </span>
                        ))}
                      </div>
                      <span className="rava-status-chip is-emerald">{c.status}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* COMPLIANCE VAULT */}
        {section === 'compliance' && (
          <section className="rava-card p-5">
            <h2 className="text-[14px] font-medium text-[#171717]">Tax IDs, Contracts &amp; Disclosures</h2>
            <p className="mt-1 text-[12.5px] text-[#666666]">
              Upload GST certificates, PAN, brand agreements, and ASCI #ad compliance records.
            </p>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-[160px_1fr_1fr_auto]">
              <select
                value={docForm.kind}
                onChange={(e) => setDocForm((f) => ({ ...f, kind: e.target.value }))}
                aria-label="Document kind"
                className="rava-input !bg-white capitalize"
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
                placeholder="Document title (e.g. GST Certificate)"
                aria-label="Document title"
                className="rava-input !bg-white"
              />
              <input
                value={docForm.fileUrl}
                onChange={(e) => setDocForm((f) => ({ ...f, fileUrl: e.target.value }))}
                placeholder="File URL (optional)"
                aria-label="Document file URL"
                className="rava-input !bg-white"
              />
              <button
                type="button"
                onClick={() => void addComplianceDoc()}
                disabled={!docForm.title.trim()}
                className="rava-btn-dark !h-[36px]"
              >
                Add Document
              </button>
            </div>

            {docs.length === 0 ? (
              <p className="mt-5 text-[13px] text-[#777777]">
                No documents stored yet. Add your first tax ID or contract above.
              </p>
            ) : (
              <div className="mt-5 divide-y divide-[#eeeeee] rounded-[10px] border border-[#eeeeee]">
                {docs.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <span className="text-[13px] font-medium text-[#171717]">{doc.title}</span>
                      <span className="ml-2 text-[11px] uppercase tracking-wider text-[#888888]">
                        {doc.kind.replace('_', ' ')}
                      </span>
                    </div>
                    <span className={stageChipClass(doc.status)}>{doc.status}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* APPROVAL INBOX (Full-Width Horizontal Grid) */}
        {section === 'overview' && <ApprovalInbox onCountChange={setPendingApprovals} />}

        {/* BOTTOM STATUS STRIP */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eeeeee] pt-3.5 text-[11.5px] text-[#888888]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#16b882]" />
              Escrow protection active
            </span>
            <span>RazorpayX payouts enabled</span>
            <span>Compliance vault: {docs.length} docs</span>
          </div>
          <span>Rava Creator Studio · app.rava.one</span>
        </footer>
      </div>
    </PortalShell>
  );
}
