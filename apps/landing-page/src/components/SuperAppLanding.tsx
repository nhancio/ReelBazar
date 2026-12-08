import { LANDING_ORIGIN } from '../lib/config';
import RavaLogo from './RavaLogo';

const APP_URL = LANDING_ORIGIN.replace(/^https?:\/\/(www\.)?/, 'https://app.');

const creatorPoints = [
  'Connect Instagram, X & LinkedIn with live audience metrics',
  'Discover brand deals and receive escrowed payouts via RazorpayX',
  'Store GST, PAN, contracts & #ad disclosures in Compliance Vault',
  'Let Conductor AI draft pitches and chase follow-ups for approval',
];

const brandPoints = [
  'Launch creator activations and product drops in minutes',
  'Discover & invite vetted Indian creators by niche and fit score',
  'Review deliverables, approve content, and release escrow in one flow',
  'Track campaign performance and automate outreach with Conductor AI',
];

const conductorPoints = [
  {
    index: '01',
    title: 'Proactive, not chatty',
    body: 'Conductor monitors deal deadlines, matching campaigns, escrow payouts, and compliance expiries — proposing the next move before you ask.',
  },
  {
    index: '02',
    title: 'One memory, every surface',
    body: 'Web portal, WhatsApp, and LinkedIn share one unified memory layer so campaign context follows you everywhere.',
  },
  {
    index: '03',
    title: 'Human approval on every action',
    body: 'Outreach pitches, campaign invites, and payouts are drafted by Conductor and executed only after you click Approve.',
  },
];

export default function SuperAppLanding() {
  return (
    <main className="min-h-screen bg-[#fafafa] text-[#171717]">
      {/* Unified Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#eeeeee] bg-[#fafafa]/90 backdrop-blur-md">
        <nav className="mx-auto flex h-[68px] max-w-6xl items-center justify-between px-6">
          <a href="/" aria-label="Rava Home">
            <RavaLogo />
          </a>

          <div className="flex items-center gap-6 text-[13px] font-medium text-[#555555]">
            <a href="#conductor" className="hidden transition-colors hover:text-[#171717] sm:inline">
              Conductor AI
            </a>
            <a href="/myvalue" className="transition-colors hover:text-[#171717]">
              Creator Worth
            </a>
            <a href="/forbrands" className="hidden transition-colors hover:text-[#171717] sm:inline">
              For Brands
            </a>
            <a
              href={APP_URL}
              className="inline-flex h-[36px] items-center rounded-[8px] bg-[#111111] px-4 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-[#2b2b2b]"
            >
              Open Portal →
            </a>
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-14 lg:grid-cols-12 lg:pt-20">
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#eeeeee] bg-white px-3.5 py-1.5 text-[11.5px] font-medium text-[#555555] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <span className="h-2 w-2 rounded-full bg-[#17ba85]" />
            Influencer &amp; Brand Management Platform · India
          </div>

          <h1 className="mt-6 text-[40px] font-semibold leading-[1.06] tracking-[-0.035em] text-[#171717] sm:text-[56px]">
            Brand deals,
            <br />
            <span className="text-[#17ba85]">handled</span> by an agent.
          </h1>

          <p className="mt-5 max-w-xl text-[16px] leading-[1.65] text-[#666666]">
            Rava is the unified web portal for Indian creators and brands — discover campaigns,
            manage deliverables, settle escrowed payouts, and stay compliant with Conductor AI.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href={APP_URL}
              className="inline-flex h-[44px] items-center gap-2 rounded-[8px] bg-[#111111] px-6 text-[13.5px] font-medium text-white shadow-sm transition-colors hover:bg-[#2b2b2b]"
            >
              Launch Web Portal →
            </a>
            <a
              href="/myvalue"
              className="inline-flex h-[44px] items-center gap-2 rounded-[8px] border border-[#dddddd] bg-white px-5 text-[13.5px] font-medium text-[#171717] transition-colors hover:border-[#bbbbbb] hover:bg-[#f5f5f5]"
            >
              Check Instagram Worth
            </a>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-[#888888]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#17ba85]" />
              Escrowed RazorpayX Payouts
            </span>
            <span>Free for Creators</span>
            <span>Creator Studio &amp; Brand Workspace</span>
          </div>
        </div>

        {/* Right Hero Preview Card (Matches Portal #111111 Obsidian System) */}
        <div className="lg:col-span-5">
          <div className="rounded-[16px] border border-[#242424] bg-[#111111] p-6 text-white shadow-[0_24px_60px_-16px_rgba(17,17,17,0.35)]">
            <div className="flex items-center justify-between border-b border-[#242424] pb-4">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#17ba85]" />
                <span className="text-[12px] font-semibold tracking-wide text-[#e5e5e5]">
                  Conductor AI · Approval Inbox
                </span>
              </div>
              <span className="rounded-full bg-[#17ba85]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#17ba85]">
                3 pending
              </span>
            </div>

            <p className="mt-4 text-[14.5px] leading-[1.55] text-[#e5e5e5]">
              3 brand campaigns match your audience niche. I drafted rate-card pitches and prepared your escrow release.
            </p>

            <div className="mt-5 space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between rounded-[10px] border border-[#242424] bg-[#171717] px-3.5 py-2.5">
                <span className="text-[#e5e5e5]">Approve pitch → House of Masaba</span>
                <span className="text-[11px] font-medium text-[#17ba85]">94% fit</span>
              </div>
              <div className="flex items-center justify-between rounded-[10px] border border-[#242424] bg-[#171717] px-3.5 py-2.5">
                <span className="text-[#e5e5e5]">Approve pitch → Nykaa Fashion</span>
                <span className="text-[11px] font-medium text-[#17ba85]">91% fit</span>
              </div>
              <div className="flex items-center justify-between rounded-[10px] bg-[#17ba85] px-3.5 py-2.5 font-medium text-white">
                <span>Release escrow payout</span>
                <span className="tabular-nums">₹1,84,500</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two Workspaces */}
      <section className="mx-auto grid max-w-6xl gap-5 px-6 pb-20 md:grid-cols-2">
        <article className="flex flex-col justify-between rounded-[16px] border border-[#eeeeee] bg-white p-8 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div>
            <span className="inline-flex rounded-full bg-[#f4f4f4] px-3 py-1 text-[11px] font-semibold text-[#555555]">
              Creator Studio
            </span>
            <h2 className="mt-4 text-[24px] font-semibold tracking-[-0.025em] text-[#171717]">
              Your complete creator business
            </h2>
            <ul className="mt-5 space-y-3 text-[13.5px] text-[#555555]">
              {creatorPoints.map((p) => (
                <li key={p} className="flex items-start gap-2.5">
                  <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#17ba85]" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-7 flex items-center gap-3">
            <a
              href={APP_URL}
              className="inline-flex h-[38px] items-center rounded-[8px] bg-[#111111] px-4 text-[13px] font-medium text-white hover:bg-[#2b2b2b]"
            >
              Open Creator Studio →
            </a>
            <a href="/myvalue" className="text-[13px] font-medium text-[#666666] hover:text-[#171717]">
              Free rate card
            </a>
          </div>
        </article>

        <article className="flex flex-col justify-between rounded-[16px] border border-[#242424] bg-[#111111] p-8 text-white">
          <div>
            <span className="inline-flex rounded-full bg-[#17ba85]/15 px-3 py-1 text-[11px] font-semibold text-[#17ba85]">
              Brand Workspace
            </span>
            <h2 className="mt-4 text-[24px] font-semibold tracking-[-0.025em] text-white">
              Launch &amp; scale creator campaigns
            </h2>
            <ul className="mt-5 space-y-3 text-[13.5px] text-[#cccccc]">
              {brandPoints.map((p) => (
                <li key={p} className="flex items-start gap-2.5">
                  <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#17ba85]" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-7 flex items-center gap-3">
            <a
              href={APP_URL}
              className="inline-flex h-[38px] items-center rounded-[8px] bg-[#17ba85] px-4 text-[13px] font-medium text-white hover:bg-[#14a374]"
            >
              Open Brand Workspace →
            </a>
            <a href="/forbrands" className="text-[13px] font-medium text-[#aaaaaa] hover:text-white">
              Talk to sales
            </a>
          </div>
        </article>
      </section>

      {/* Conductor AI Section */}
      <section id="conductor" className="mx-auto max-w-6xl px-6 pb-20">
        <div className="rounded-[16px] border border-[#eeeeee] bg-white p-8 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-10">
          <div className="max-w-xl">
            <span className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#17ba85]">
              Conductor AI
            </span>
            <h2 className="mt-2 text-[26px] font-semibold tracking-[-0.03em] text-[#171717]">
              An agent that runs operations — with you in control.
            </h2>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {conductorPoints.map((pt) => (
              <div key={pt.title} className="rounded-[12px] border border-[#eeeeee] bg-[#fafafa] p-5">
                <span className="text-[11.5px] font-semibold text-[#17ba85]">{pt.index}</span>
                <h3 className="mt-2 text-[15px] font-semibold text-[#171717]">{pt.title}</h3>
                <p className="mt-1.5 text-[13px] leading-[1.6] text-[#666666]">{pt.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Unified Footer */}
      <footer className="border-t border-[#eeeeee] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-7 text-[12px] text-[#888888]">
          <RavaLogo size="sm" />
          <div className="flex flex-wrap items-center gap-5">
            <a href="/myvalue" className="hover:text-[#171717]">Creator Worth</a>
            <a href="/forbrands" className="hover:text-[#171717]">For Brands</a>
            <a href="/privacy" className="hover:text-[#171717]">Privacy</a>
            <a href="/terms" className="hover:text-[#171717]">Terms</a>
            <a href={APP_URL} className="font-medium text-[#171717]">app.rava.one</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
