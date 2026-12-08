import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { brandsApi, campaignsApi, creatorsApi, dealsApi } from '@reelbazaar/api';
import { auth } from '../../firebase';
import PortalShell from '../../components/PortalShell';
import ApprovalInbox from '../../components/ApprovalInbox';
import type { Brand, Campaign, Deal, SocialPlatform } from '@reelbazaar/config';
import type { CreatorMatch } from '@reelbazaar/api';

const PLATFORMS: SocialPlatform[] = ['instagram', 'x', 'linkedin'];

const compactInr = (v: number) =>
  v >= 1e7
    ? `₹${(v / 1e7).toFixed(2).replace(/\.?0+$/, '')} Cr`
    : v >= 1e5
      ? `₹${(v / 1e5).toFixed(2).replace(/\.?0+$/, '')}L`
      : `₹${Number(v || 0).toLocaleString('en-IN')}`;

function statusChipClass(status: string) {
  if (status === 'live' || status === 'paid' || status === 'approved') return 'rava-status-chip is-emerald';
  if (status === 'declined' || status === 'paused') return 'rava-status-chip is-coral';
  return 'rava-status-chip';
}

export default function BrandHome() {
  const location = useLocation();
  const initialSection = (location.state as { section?: string } | null)?.section || 'overview';
  const [section, setSection] = useState<string>(initialSection);
  const [search, setSearch] = useState('');
  const [pendingApprovals, setPendingApprovals] = useState(0);

  const [brand, setBrand] = useState<Brand | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [brandForm, setBrandForm] = useState({ name: '', industry: '' });
  const [savingBrand, setSavingBrand] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [showNewCampaign, setShowNewCampaign] = useState(false);
  const [form, setForm] = useState<{
    title: string;
    brief: string;
    budgetInr: number;
    type: string;
    niches: string;
    platforms: SocialPlatform[];
    endDate: string;
  }>({
    title: '',
    brief: '',
    budgetInr: 25000,
    type: 'activation',
    niches: '',
    platforms: ['instagram'],
    endDate: '',
  });
  const [creating, setCreating] = useState(false);
  const [matches, setMatches] = useState<Record<string, CreatorMatch[]>>({});
  const [matchBusy, setMatchBusy] = useState<string | null>(null);
  const [apiKeys, setApiKeys] = useState<Array<{ id: string; label: string; prefix: string; createdAt: string; lastUsedAt: string | null }>>([]);
  const [newKeyLabel, setNewKeyLabel] = useState('Claude / Codex Agent');
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [keyBusy, setKeyBusy] = useState(false);
  const [copiedMcp, setCopiedMcp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const nextSec = (location.state as { section?: string } | null)?.section;
    if (nextSec) setSection(nextSec);
  }, [location.state]);

  const load = useCallback(async () => {
    try {
      const [b, c, d] = await Promise.all([brandsApi.me(), campaignsApi.list(), dealsApi.list()]);
      setBrand(b.brand);
      setCampaigns(c.campaigns);
      setDeals(d.deals);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load your brand workspace');
    } finally {
      setLoaded(true);
    }
  }, []);

  const loadKeys = useCallback(async () => {
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return;
      const res = await fetch('/api/mcp/keys', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const d = (await res.json()) as { keys: typeof apiKeys };
        setApiKeys(d.keys || []);
      }
    } catch {
      // Optional
    }
  }, []);

  useEffect(() => {
    void load();
    void loadKeys();
  }, [load, loadKeys]);

  async function generateKey() {
    setKeyBusy(true);
    setError(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sign in required');
      const res = await fetch('/api/mcp/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ label: newKeyLabel }),
      });
      const d = (await res.json()) as { apiKey?: string; message?: string };
      if (!res.ok) throw new Error(d.message || 'Could not create API key');
      setCreatedKey(d.apiKey || null);
      await loadKeys();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create API key');
    } finally {
      setKeyBusy(false);
    }
  }

  async function revokeKey(id: string) {
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return;
      await fetch(`/api/mcp/keys/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      await loadKeys();
    } catch {
      // ignore
    }
  }

  async function createBrand() {
    if (!brandForm.name.trim()) return;
    setSavingBrand(true);
    setError(null);
    try {
      await brandsApi.create({
        name: brandForm.name.trim(),
        ...(brandForm.industry.trim() ? { industry: brandForm.industry.trim() } : {}),
      });
      setBrandForm({ name: '', industry: '' });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create brand profile');
    } finally {
      setSavingBrand(false);
    }
  }

  function togglePlatform(p: SocialPlatform) {
    setForm((f) => {
      const exists = f.platforms.includes(p);
      const next = exists ? f.platforms.filter((x) => x !== p) : [...f.platforms, p];
      return { ...f, platforms: next.length ? next : [p] };
    });
  }

  async function createCampaign() {
    if (!form.title.trim() || !form.brief.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const niches = form.niches
        .split(',')
        .map((n) => n.trim().toLowerCase())
        .filter(Boolean);
      await campaignsApi.create({
        title: form.title.trim(),
        brief: form.brief.trim(),
        budgetInr: form.budgetInr,
        type: form.type,
        status: 'live',
        platforms: form.platforms,
        niches,
        ...(form.endDate ? { endDate: new Date(form.endDate).toISOString() } : {}),
      });
      setForm({
        title: '',
        brief: '',
        budgetInr: 25000,
        type: 'activation',
        niches: '',
        platforms: ['instagram'],
        endDate: '',
      });
      setShowNewCampaign(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create campaign');
    } finally {
      setCreating(false);
    }
  }

  async function advance(deal: Deal, stage: string) {
    try {
      await dealsApi.update(deal.id, { stage });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update deal');
    }
  }

  async function findCreators(campaignId: string) {
    setMatchBusy(campaignId);
    setError(null);
    try {
      const res = await creatorsApi.discover({ campaignId });
      setMatches((m) => ({ ...m, [campaignId]: res.creators }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load creator matches');
    } finally {
      setMatchBusy(null);
    }
  }

  async function invite(campaignId: string, creatorId: string) {
    try {
      await campaignsApi.invite(campaignId, creatorId);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not invite creator');
    }
  }

  const live = campaigns.filter((c) => c.status === 'live');
  const totalBudget = campaigns.reduce((sum, c) => sum + (c.budgetInr || 0), 0);
  const pendingReview = deals.filter((d) => d.stage === 'submitted');
  const query = search.trim().toLowerCase();

  const filteredCampaigns = campaigns.filter((c) => {
    if (!query) return true;
    return c.title.toLowerCase().includes(query) || c.brief.toLowerCase().includes(query);
  });

  const filteredDeals = deals.filter((d) => {
    if (!query) return true;
    return d.id.toLowerCase().includes(query) || d.stage.toLowerCase().includes(query);
  });

  return (
    <PortalShell
      activeSection={section}
      onSelectSection={setSection}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search campaigns, creator deals…"
      pendingCount={pendingApprovals + pendingReview.length}
    >
      <div className="flex flex-col gap-7">
        {/* Page Header */}
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="rava-reveal text-[28px] font-medium leading-[34px] tracking-[-0.7px] text-[#171717]">
              {section === 'overview' && (brand?.name || 'Brand Workspace')}
              {section === 'campaigns' && 'Campaigns'}
              {section === 'deals' && 'Creator Deals & Approvals'}
              {section === 'mcp' && 'Agent / MCP Connector'}
            </h1>
            <p className="mt-1.5 text-[13.5px] text-[#666666]">
              {live.length} live {live.length === 1 ? 'campaign' : 'campaigns'} · {pendingReview.length} deliverables awaiting review · {deals.length} total creator deals
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button type="button" onClick={() => void load()} className="rava-btn-light !h-[36px] !px-3.5">
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('campaigns');
                setShowNewCampaign(true);
              }}
              className="rava-btn-dark !h-[36px] !px-4"
            >
              + Launch Campaign
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-[10px] border border-[#f45c44]/30 bg-[#f45c44]/10 px-4 py-3 text-[13px] text-[#f45c44]">
            {error}
          </div>
        )}

        {/* Brand Profile Setup (if not created yet) */}
        {loaded && !brand && (
          <section className="rava-card p-5">
            <h2 className="text-[14px] font-medium text-[#171717]">Complete your Brand Profile</h2>
            <p className="mt-1 text-[12.5px] text-[#666666]">
              Set your brand name once to launch campaigns and invite creators across India.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <input
                value={brandForm.name}
                onChange={(e) => setBrandForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Brand name (e.g. House of Masaba)"
                className="rava-input !bg-white"
              />
              <input
                value={brandForm.industry}
                onChange={(e) => setBrandForm((f) => ({ ...f, industry: e.target.value }))}
                placeholder="Category (e.g. Fashion, Beauty, D2C)"
                className="rava-input !bg-white"
              />
              <button
                type="button"
                onClick={() => void createBrand()}
                disabled={savingBrand || !brandForm.name.trim()}
                className="rava-btn-dark !h-[36px]"
              >
                {savingBrand ? 'Saving…' : 'Create Brand'}
              </button>
            </div>
          </section>
        )}

        {/* KPI Cards */}
        {section === 'overview' && (
          <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4" aria-label="Brand metrics">
            <article className="rava-card rava-reveal flex min-h-[124px] flex-col justify-between p-[18px_20px]">
              <div>
                <div className="text-[12px] text-[#888888]">Live Campaigns</div>
                <div className="mt-2.5 text-[22px] font-semibold tracking-[-0.4px] text-[#171717] tabular-nums">
                  {live.length}
                </div>
              </div>
              <div className="mt-3.5 flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#16b882]/10 px-2 py-0.5 text-[11.5px] font-semibold text-[#16b882]">
                  Active
                </span>
                <span className="text-[11.5px] text-[#888888]">{campaigns.length} total</span>
              </div>
            </article>

            <article className="rava-card rava-reveal flex min-h-[124px] flex-col justify-between p-[18px_20px]">
              <div>
                <div className="text-[12px] text-[#888888]">Allocated Budget</div>
                <div className="mt-2.5 text-[22px] font-semibold tracking-[-0.4px] text-[#171717] tabular-nums">
                  {compactInr(totalBudget)}
                </div>
              </div>
              <div className="mt-3.5 flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#f4f4f4] px-2 py-0.5 text-[11.5px] font-semibold text-[#555555]">
                  INR
                </span>
                <span className="text-[11.5px] text-[#888888]">escrow-backed</span>
              </div>
            </article>

            <article className="rava-card rava-reveal flex min-h-[124px] flex-col justify-between p-[18px_20px]">
              <div>
                <div className="text-[12px] text-[#888888]">Creator Deals</div>
                <div className="mt-2.5 text-[22px] font-semibold tracking-[-0.4px] text-[#171717] tabular-nums">
                  {deals.length}
                </div>
              </div>
              <div className="mt-3.5 flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#f4f4f4] px-2 py-0.5 text-[11.5px] font-semibold text-[#555555]">
                  Pipeline
                </span>
                <span className="text-[11.5px] text-[#888888]">across all drops</span>
              </div>
            </article>

            <article className="rava-card rava-reveal flex min-h-[124px] flex-col justify-between p-[18px_20px]">
              <div>
                <div className="text-[12px] text-[#888888]">Awaiting Review</div>
                <div className="mt-2.5 text-[22px] font-semibold tracking-[-0.4px] text-[#171717] tabular-nums">
                  {pendingReview.length}
                </div>
              </div>
              <div className="mt-3.5 flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${
                    pendingReview.length > 0
                      ? 'bg-[#f45c44]/10 text-[#f45c44]'
                      : 'bg-[#16b882]/10 text-[#16b882]'
                  }`}
                >
                  {pendingReview.length > 0 ? 'Action needed' : 'Clear'}
                </span>
                <span className="text-[11.5px] text-[#888888]">deliverables</span>
              </div>
            </article>
          </section>
        )}

        {/* New Campaign Composer */}
        {(showNewCampaign || (section === 'campaigns' && campaigns.length === 0)) && (
          <section className="rava-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-medium text-[#171717]">Launch New Campaign</h2>
              {showNewCampaign && (
                <button type="button" onClick={() => setShowNewCampaign(false)} className="rava-btn-light !h-7">
                  Cancel
                </button>
              )}
            </div>

            <div className="mt-4 grid gap-3">
              <div className="grid gap-3 md:grid-cols-2">
                <input
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Campaign title (e.g. Festive Resort Drop 2026)"
                  className="rava-input !bg-white"
                />
                <input
                  value={form.niches}
                  onChange={(e) => setForm((f) => ({ ...f, niches: e.target.value }))}
                  placeholder="Target niches (e.g. fashion, skincare, lifestyle)"
                  className="rava-input !bg-white"
                />
              </div>

              <textarea
                value={form.brief}
                onChange={(e) => setForm((f) => ({ ...f, brief: e.target.value }))}
                placeholder="Campaign brief: deliverables, aesthetic direction, key talking points…"
                rows={3}
                className="rava-textarea resize-none !bg-white"
              />

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  {PLATFORMS.map((p) => {
                    const active = form.platforms.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => togglePlatform(p)}
                        className={`rounded-full px-3 py-1 text-[12px] font-medium capitalize transition-colors ${
                          active
                            ? 'bg-[#171717] text-white'
                            : 'border border-[#eeeeee] bg-[#fafafa] text-[#666666] hover:text-[#171717]'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="number"
                  value={form.budgetInr}
                  onChange={(e) => setForm((f) => ({ ...f, budgetInr: Number(e.target.value) }))}
                  aria-label="Budget in INR"
                  className="rava-input !w-36 !bg-white"
                />

                <select
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                  aria-label="Campaign type"
                  className="rava-input !w-40 !bg-white"
                >
                  <option value="activation">Activation</option>
                  <option value="product_launch">Product Launch</option>
                </select>

                <input
                  type="date"
                  value={form.endDate}
                  onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                  aria-label="Deadline"
                  className="rava-input !w-40 !bg-white"
                />

                <button
                  type="button"
                  onClick={() => void createCampaign()}
                  disabled={creating || (loaded && !brand) || !form.title.trim() || !form.brief.trim()}
                  className="rava-btn-dark ml-auto !h-[36px] !px-5"
                >
                  {creating ? 'Launching…' : 'Launch Campaign'}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Workspace Split: Creator Deals Table + Live Campaigns Rail */}
        {(section === 'overview' || section === 'deals') && (
          <section className={`grid gap-3.5 ${section === 'overview' ? 'xl:grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)] items-start' : 'grid-cols-1'}`}>
            {/* Creator Deals & Deliverable Approvals Table */}
            <article className="rava-card p-[18px_20px]">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[13.5px] font-medium text-[#171717]">
                  Creator Deals &amp; Deliverable Approvals
                </h2>
                <Link to="/matches/influencers" className="rava-btn-light">
                  Discover Creators →
                </Link>
              </div>

              {filteredDeals.length === 0 ? (
                <div className="mt-5 rounded-[10px] border border-dashed border-[#dddddd] bg-[#fafafa] px-5 py-8 text-center">
                  <p className="text-[13px] font-medium text-[#171717]">No creator deals yet</p>
                  <p className="mt-1 text-[12px] text-[#777777]">
                    Launch a campaign or discover creators to send your first brief.
                  </p>
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="text-[12px] font-medium text-[#888888]">
                        <th className="pb-2.5 pr-3">Creator / Deal</th>
                        <th className="px-3 pb-2.5">Deliverables</th>
                        <th className="px-3 pb-2.5">Status</th>
                        <th className="pb-2.5 pl-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDeals.map((deal) => (
                        <tr key={deal.id} className="border-t border-[#eeeeee] hover:bg-[#fafafa]">
                          <td className="py-3.5 pr-3 align-top">
                            <div className="font-medium text-[#171717]">
                              Creator #{String(deal.influencerUid || deal.id).slice(0, 8)}
                            </div>
                            {deal.stage === 'submitted' && (
                              <div className="mt-2 flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void advance(deal, 'approved')}
                                  className="rava-btn-dark !h-[26px] !px-2.5 !text-[11.5px] !shadow-none"
                                >
                                  Approve Deliverable
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void advance(deal, 'in_progress')}
                                  className="rava-btn-light !h-[26px] !px-2.5 !text-[11.5px]"
                                >
                                  Request Revision
                                </button>
                              </div>
                            )}
                            {deal.stage === 'approved' && (
                              <button
                                type="button"
                                onClick={() => void advance(deal, 'paid')}
                                className="rava-btn-dark mt-2 !h-[26px] !bg-[#16b882] !px-2.5 !text-[11.5px] !shadow-none hover:!bg-[#139c6e]"
                              >
                                Release Escrow Payout
                              </button>
                            )}
                          </td>
                          <td className="px-3 py-3.5 align-top text-[#666666] tabular-nums">
                            {deal.deliverables?.length ?? 0} submitted
                          </td>
                          <td className="px-3 py-3.5 align-top">
                            <span className={statusChipClass(deal.stage)}>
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

            {/* Right Rail: Active Campaigns & Creator Matching */}
            {section === 'overview' && (
              <article className="rava-card p-[18px_20px]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[13.5px] font-medium text-[#171717]">Active Campaigns</h2>
                  <button type="button" onClick={() => setSection('campaigns')} className="text-[12px] font-medium text-[#666666] hover:text-[#171717]">
                    View all
                  </button>
                </div>

                {filteredCampaigns.length === 0 ? (
                  <p className="mt-4 text-[12.5px] text-[#777777]">
                    No campaigns launched yet. Click &ldquo;+ Launch Campaign&rdquo; to publish your first brief.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {filteredCampaigns.slice(0, 4).map((c) => (
                      <div key={c.id} className="rounded-[10px] border border-[#eeeeee] bg-[#fafafa] p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-medium text-[#171717]">{c.title}</span>
                          <span className={statusChipClass(c.status)}>{c.status}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[12px] text-[#666666]">{c.brief}</p>
                        <div className="mt-2.5 flex items-center justify-between text-[12px] text-[#888888]">
                          <span className="font-medium text-[#171717] tabular-nums">
                            ₹{Number(c.budgetInr || 0).toLocaleString('en-IN')}
                          </span>
                          {c.status === 'live' && (
                            <button
                              type="button"
                              onClick={() => void findCreators(c.id)}
                              disabled={matchBusy === c.id}
                              className="rava-btn-dark !h-[26px] !px-2.5 !text-[11.5px] !shadow-none"
                            >
                              {matchBusy === c.id ? 'Matching…' : 'Find Creators'}
                            </button>
                          )}
                        </div>
                        {matches[c.id]?.length ? (
                          <div className="mt-3 space-y-2 border-t border-[#eeeeee] pt-2.5">
                            {matches[c.id].map((creator) => (
                              <div key={creator.id} className="flex items-center justify-between gap-2 text-[12px]">
                                <span className="truncate font-medium text-[#171717]">
                                  {creator.name || creator.username || creator.id.slice(0, 8)}
                                  <span className="ml-1.5 text-[11px] font-normal text-[#16b882]">
                                    {creator.score}% fit
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void invite(c.id, creator.id)}
                                  className="rava-btn-light !h-[24px] !px-2 !text-[11px]"
                                >
                                  Invite
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            )}
          </section>
        )}

        {/* Full Campaigns Grid View */}
        {section === 'campaigns' && (
          <section className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {filteredCampaigns.map((c) => (
              <article key={c.id} className="rava-card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-[15px] font-medium text-[#171717]">{c.title}</h3>
                    <span className={statusChipClass(c.status)}>{c.status}</span>
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#666666]">{c.brief}</p>
                  <p className="mt-3 text-[12px] text-[#888888]">
                    Budget <strong className="font-semibold text-[#171717]">₹{Number(c.budgetInr || 0).toLocaleString('en-IN')}</strong> · {c.type.replace('_', ' ')}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#eeeeee] pt-3.5">
                  {c.status === 'live' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void findCreators(c.id)}
                        disabled={matchBusy === c.id}
                        className="rava-btn-dark !h-[30px] !px-3 !text-[12px] !shadow-none"
                      >
                        {matchBusy === c.id ? 'Finding…' : 'AI Match Creators'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void campaignsApi.update(c.id, { status: 'paused' }).then(load)}
                        className="rava-btn-light !h-[30px] !px-3 !text-[12px]"
                      >
                        Pause
                      </button>
                    </>
                  )}
                </div>

                {matches[c.id]?.length ? (
                  <div className="mt-3 space-y-2 border-t border-[#eeeeee] pt-3">
                    {matches[c.id].map((creator) => (
                      <div key={creator.id} className="flex items-center justify-between gap-2 text-[12.5px]">
                        <span className="truncate font-medium text-[#171717]">
                          {creator.name || creator.username || creator.id.slice(0, 8)}
                          <span className="ml-2 text-[11px] text-[#16b882]">fit {creator.score}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => void invite(c.id, creator.id)}
                          className="rava-btn-light !h-[26px] !px-2.5 !text-[11.5px]"
                        >
                          Invite
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </article>
            ))}
          </section>
        )}

        {/* Agent / MCP Connector View */}
        {section === 'mcp' && (
          <section className="grid gap-5 lg:grid-cols-12">
            <article className="rava-card p-6 lg:col-span-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#171717]">Brand MCP API Keys</h2>
                  <p className="mt-1 text-[12.5px] text-[#666666]">
                    Connect Claude, Codex, Cursor, or your own apps to launch campaigns, auto-match creators, sync Meta reel insights, and release payouts (10% platform fee).
                  </p>
                </div>
                <span className="rava-status-chip is-emerald">MCP v1.0</span>
              </div>

              <div className="mt-5 flex gap-2">
                <input
                  value={newKeyLabel}
                  onChange={(e) => setNewKeyLabel(e.target.value)}
                  placeholder="Key label (e.g. Claude Desktop)"
                  className="rava-input !bg-white"
                />
                <button
                  type="button"
                  onClick={() => void generateKey()}
                  disabled={keyBusy || (loaded && !brand)}
                  className="rava-btn-dark shrink-0 !h-[36px]"
                >
                  {keyBusy ? 'Creating…' : 'Generate Key'}
                </button>
              </div>

              {createdKey && (
                <div className="mt-4 rounded-[10px] border border-[#17ba85]/35 bg-[#17ba85]/5 p-4">
                  <p className="text-[12px] font-semibold text-[#171717]">
                    Copy your key now — it won&apos;t be shown again:
                  </p>
                  <code className="mt-2 block break-all rounded-[6px] bg-[#111111] px-3 py-2 text-[12px] text-[#17ba85]">
                    {createdKey}
                  </code>
                </div>
              )}

              <div className="mt-5 divide-y divide-[#eeeeee] rounded-[10px] border border-[#eeeeee]">
                {apiKeys.length === 0 ? (
                  <p className="p-4 text-[12.5px] text-[#888888]">No active API keys yet.</p>
                ) : (
                  apiKeys.map((k) => (
                    <div key={k.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <p className="text-[13px] font-medium text-[#171717]">{k.label}</p>
                        <p className="text-[11.5px] text-[#888888]">
                          <code>{k.prefix}…</code> · Created {new Date(k.createdAt).toLocaleDateString('en-IN')}
                        </p>
                      </div>
                      <button type="button" onClick={() => void revokeKey(k.id)} className="rava-btn-light !h-7">
                        Revoke
                      </button>
                    </div>
                  ))
                )}
              </div>
            </article>

            <article className="rounded-[12px] border border-[#242424] bg-[#111111] p-6 text-white lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-white">Connect to Claude / Codex / Cursor</h2>
                <button
                  type="button"
                  onClick={() => {
                    const snippet = JSON.stringify(
                      {
                        mcpServers: {
                          rava: {
                            url: 'https://app.rava.one/api/mcp',
                            headers: { Authorization: `Bearer ${createdKey || 'rava_sk_YOUR_KEY'}` },
                          },
                        },
                      },
                      null,
                      2,
                    );
                    void navigator.clipboard.writeText(snippet).then(() => {
                      setCopiedMcp(true);
                      setTimeout(() => setCopiedMcp(false), 2000);
                    });
                  }}
                  className="rounded-[6px] bg-[#17ba85] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#14a374]"
                >
                  {copiedMcp ? 'Copied ✓' : 'Copy MCP Config'}
                </button>
              </div>

              <pre className="mt-4 overflow-x-auto rounded-[10px] border border-[#242424] bg-[#181818] p-4 text-[12px] leading-[18px] text-[#d4d4d4]">
{JSON.stringify(
  {
    mcpServers: {
      rava: {
        url: 'https://app.rava.one/api/mcp',
        headers: { Authorization: `Bearer ${createdKey || 'rava_sk_YOUR_KEY'}` },
      },
    },
  },
  null,
  2,
)}
              </pre>

              <div className="mt-5 space-y-2 text-[12px] text-[#aaaaaa]">
                <p className="font-semibold text-white">Exposed MCP Tools (6):</p>
                <p><code className="text-[#17ba85]">rava_create_campaign</code> — Launch campaign, auto-match eligible creators &amp; open remaining slots publicly</p>
                <p><code className="text-[#17ba85]">rava_sync_campaign_reels</code> — Pull live Meta Graph API reel views, reach, likes &amp; comments</p>
                <p><code className="text-[#17ba85]">rava_get_campaign_performance</code> — Inspect per-creator metrics across all campaign reels</p>
                <p><code className="text-[#17ba85]">rava_send_creator_feedback</code> — Send feedback, approve deliverables, or request revisions</p>
                <p><code className="text-[#17ba85]">rava_release_payout</code> — Release creator payout (90% net creator / 10% Rava commission)</p>
              </div>
            </article>
          </section>
        )}

        {/* Approval Inbox */}
        {section === 'overview' && <ApprovalInbox onCountChange={setPendingApprovals} />}

        {/* Bottom Status Strip */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eeeeee] pt-3.5 text-[11.5px] text-[#888888]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#16b882]" />
              Escrow payouts enabled
            </span>
            <Link to="/brand/performance" className="hover:text-[#171717]">
              Campaign Performance &amp; ROI →
            </Link>
          </div>
          <span>Rava Brand Workspace · app.rava.one</span>
        </footer>
      </div>
    </PortalShell>
  );
}
