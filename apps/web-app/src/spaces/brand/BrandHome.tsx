import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { brandsApi, campaignsApi, creatorsApi, dealsApi } from '@reelbazaar/api';
import { Metric, StatusPill } from '@reelbazaar/ui';
import { useRole } from '../../context/RoleContext';
import ConductorPanel from '../../components/ConductorPanel';
import ApprovalInbox from '../../components/ApprovalInbox';
import type { Brand, Campaign, Deal, SocialPlatform } from '@reelbazaar/config';
import type { CreatorMatch } from '@reelbazaar/api';

const PLATFORMS: SocialPlatform[] = ['instagram', 'x', 'linkedin'];

export default function BrandHome() {
  const { theme } = useRole();
  const [brand, setBrand] = useState<Brand | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [brandForm, setBrandForm] = useState({ name: '', industry: '' });
  const [savingBrand, setSavingBrand] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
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
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [b, c, d] = await Promise.all([brandsApi.me(), campaignsApi.list(), dealsApi.list()]);
      setBrand(b.brand);
      setCampaigns(c.campaigns);
      setDeals(d.deals);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load your workspace');
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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
      setForm({ title: '', brief: '', budgetInr: 25000, type: 'activation', niches: '', platforms: ['instagram'], endDate: '' });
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
      setError(e instanceof Error ? e.message : 'Could not load creators');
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
  const pendingApproval = deals.filter((d) => d.stage === 'submitted');

  return (
    <div className="min-h-[var(--app-h,100vh)] pb-28" style={{ backgroundColor: theme.bg, color: theme.ink }}>
      <div className="mx-auto max-w-5xl px-5 py-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: theme.muted }}>
              Brand launch room
            </p>
            <h1 className="mt-1 text-3xl leading-tight" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
              {brand?.name || 'Your brand'}
            </h1>
            <p className="mt-1 text-sm" style={{ color: theme.muted }}>
              Launch activations, brief creators, approve work and pay, all in one place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/reels" className="rounded-full border px-3.5 py-2 text-xs font-semibold" style={{ borderColor: theme.border }}>
              Reels
            </Link>
            <Link to="/discover" className="rounded-full border px-3.5 py-2 text-xs font-semibold" style={{ borderColor: theme.border }}>
              Discover
            </Link>
            <Link to="/brand/performance" className="rounded-full border px-3.5 py-2 text-xs font-semibold" style={{ borderColor: theme.border }}>
              Performance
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
          <Metric label="Live campaigns" value={live.length} accent={theme.accent} />
          <Metric label="Total budget" value={`₹${totalBudget.toLocaleString('en-IN')}`} />
          <Metric label="Deals" value={deals.length} />
          <Metric label="Awaiting review" value={pendingApproval.length} />
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-6">
            {loaded && !brand ? (
              <section className="rounded-3xl border p-5" style={{ borderColor: theme.border }}>
                <h2 className="text-lg" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
                  Set up your brand profile
                </h2>
                <p className="mt-1 text-xs" style={{ color: theme.muted }}>
                  Create your brand workspace once so you can launch campaigns and invite creators.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                  <input
                    value={brandForm.name}
                    onChange={(e) => setBrandForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Brand name"
                    className="rounded-2xl border bg-transparent px-4 py-2.5 text-sm outline-none"
                    style={{ borderColor: theme.border }}
                  />
                  <input
                    value={brandForm.industry}
                    onChange={(e) => setBrandForm((f) => ({ ...f, industry: e.target.value }))}
                    placeholder="Industry (optional)"
                    className="rounded-2xl border bg-transparent px-4 py-2.5 text-sm outline-none"
                    style={{ borderColor: theme.border }}
                  />
                  <button
                    onClick={() => void createBrand()}
                    disabled={savingBrand || !brandForm.name.trim()}
                    className="rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
                    style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                  >
                    {savingBrand ? 'Saving…' : 'Create brand'}
                  </button>
                </div>
              </section>
            ) : null}

            <section className="rounded-3xl border p-5" style={{ borderColor: theme.border }}>
              <h2 className="text-lg" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
                New campaign
              </h2>
              <div className="mt-4 grid gap-3">
                <input
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Campaign title"
                  className="rounded-2xl border bg-transparent px-4 py-2.5 text-sm outline-none"
                  style={{ borderColor: theme.border }}
                />
                <textarea
                  value={form.brief}
                  onChange={(e) => setForm((f) => ({ ...f, brief: e.target.value }))}
                  placeholder="Brief: what should creators make?"
                  rows={3}
                  className="resize-none rounded-2xl border bg-transparent px-4 py-2.5 text-sm outline-none"
                  style={{ borderColor: theme.border }}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={form.niches}
                    onChange={(e) => setForm((f) => ({ ...f, niches: e.target.value }))}
                    placeholder="Niches (e.g. fashion, beauty)"
                    aria-label="Campaign niches"
                    className="rounded-2xl border bg-transparent px-4 py-2.5 text-sm outline-none"
                    style={{ borderColor: theme.border }}
                  />
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                    aria-label="Campaign deadline"
                    className="rounded-2xl border bg-transparent px-4 py-2.5 text-sm outline-none"
                    style={{ borderColor: theme.border, color: theme.ink }}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {PLATFORMS.map((p) => {
                    const active = form.platforms.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => togglePlatform(p)}
                        className="rounded-full border px-3 py-1 text-xs font-semibold capitalize"
                        style={
                          active
                            ? { backgroundColor: theme.accent, color: theme.accentInk, borderColor: theme.accent }
                            : { borderColor: theme.border, color: theme.muted }
                        }
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-3">
                  <input
                    type="number"
                    value={form.budgetInr}
                    onChange={(e) => setForm((f) => ({ ...f, budgetInr: Number(e.target.value) }))}
                    aria-label="Budget in INR"
                    className="w-36 rounded-2xl border bg-transparent px-4 py-2.5 text-sm outline-none"
                    style={{ borderColor: theme.border }}
                  />
                  <select
                    value={form.type}
                    onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                    aria-label="Campaign type"
                    className="rounded-2xl border bg-transparent px-4 py-2.5 text-sm outline-none"
                    style={{ borderColor: theme.border, color: theme.ink }}
                  >
                    <option value="activation">Activation</option>
                    <option value="product_launch">Product launch</option>
                  </select>
                  <button
                    onClick={() => void createCampaign()}
                    disabled={creating || (loaded && !brand)}
                    className="ml-auto rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
                    style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                  >
                    {creating ? 'Launching…' : 'Launch campaign'}
                  </button>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border p-5" style={{ borderColor: theme.border }}>
              <h2 className="text-lg" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
                Campaigns
              </h2>
              {campaigns.length === 0 ? (
                <p className="mt-3 text-sm" style={{ color: theme.muted }}>
                  Nothing launched yet. Your first activation is one brief away.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {campaigns.map((c) => (
                    <li key={c.id} className="rounded-2xl border p-4" style={{ borderColor: theme.border }}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{c.title}</span>
                        <StatusPill status={c.status} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs" style={{ color: theme.muted }}>
                        {c.brief}
                      </p>
                      <p className="mt-2 text-xs" style={{ color: theme.muted }}>
                        ₹{Number(c.budgetInr).toLocaleString('en-IN')} · {c.type.replace('_', ' ')} ·{' '}
                        {c.deliverables?.length ?? 0} deliverables
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {c.status === 'live' ? (
                          <>
                            <button
                              onClick={() => void findCreators(c.id)}
                              disabled={matchBusy === c.id}
                              className="rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50"
                              style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                            >
                              {matchBusy === c.id ? 'Finding…' : 'Find creators'}
                            </button>
                            <button
                              onClick={() => void campaignsApi.update(c.id, { status: 'paused' }).then(load)}
                              className="rounded-full border px-3 py-1 text-xs font-semibold"
                              style={{ borderColor: theme.border }}
                            >
                              Pause
                            </button>
                          </>
                        ) : null}
                      </div>
                      {matches[c.id]?.length ? (
                        <ul className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: theme.border }}>
                          {matches[c.id].map((creator) => (
                            <li key={creator.id} className="flex items-center gap-3">
                              <span className="min-w-0 flex-1 truncate text-xs">
                                {creator.name || creator.username || creator.id.slice(0, 8)}
                                <span className="ml-2 opacity-50">fit {creator.score}</span>
                              </span>
                              <button
                                onClick={() => void invite(c.id, creator.id)}
                                className="rounded-full border px-3 py-1 text-xs font-semibold"
                                style={{ borderColor: theme.border }}
                              >
                                Invite
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-3xl border p-5" style={{ borderColor: theme.border }}>
              <h2 className="text-lg" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
                Creator deals
              </h2>
              {deals.length === 0 ? (
                <p className="mt-3 text-sm" style={{ color: theme.muted }}>
                  No creator deals yet. Conductor can find and draft outreach for matching creators.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {deals.map((deal) => (
                    <li key={deal.id} className="rounded-2xl border p-4" style={{ borderColor: theme.border }}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusPill status={deal.stage} />
                        <span className="text-sm font-semibold">₹{Number(deal.amountInr).toLocaleString('en-IN')}</span>
                      </div>
                      <p className="mt-1 text-xs" style={{ color: theme.muted }}>
                        Creator {deal.influencerUid.slice(0, 8)}… · updated {new Date(deal.updatedAt).toLocaleDateString()}
                      </p>
                      {deal.deliverableUrl ? (
                        <a
                          href={deal.deliverableUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-block text-xs underline opacity-85 hover:opacity-100"
                        >
                          View deliverable →
                        </a>
                      ) : null}
                      {deal.stage === 'submitted' ? (
                        <div className="mt-3 flex gap-2">
                          <button
                            onClick={() => void advance(deal, 'approved')}
                            className="rounded-full px-3.5 py-1.5 text-xs font-semibold"
                            style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => void advance(deal, 'in_progress')}
                            className="rounded-full border px-3.5 py-1.5 text-xs font-semibold"
                            style={{ borderColor: theme.border }}
                          >
                            Request changes
                          </button>
                        </div>
                      ) : null}
                      {deal.stage === 'approved' ? (
                        <button
                          onClick={() => void advance(deal, 'paid')}
                          className="mt-3 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                          style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                        >
                          Mark paid
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="space-y-6">
            <ApprovalInbox />
          </div>
        </div>
      </div>
      <ConductorPanel />
    </div>
  );
}
