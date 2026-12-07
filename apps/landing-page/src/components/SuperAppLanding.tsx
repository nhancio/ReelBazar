import { LANDING_ORIGIN } from '../lib/config';

const APP_URL = LANDING_ORIGIN.replace(/^https?:\/\/(www\.)?/, 'https://app.');

const creatorPoints = [
  'Connect Instagram, X and LinkedIn in one place',
  'Discover brand deals and get paid faster',
  'Compliance, contracts and #ad disclosures handled',
  'Conductor automates the busywork for you',
];

const brandPoints = [
  'Launch activations and product drops in minutes',
  'Find creators by niche, platform and fit',
  'Brief, review deliverables and approve in one flow',
  'Pay creators and track every campaign',
];

const conductorPoints = [
  { title: 'Proactive, not chatty', body: 'Conductor watches deadlines, new campaigns, payouts and compliance, then proposes the next move before you ask.' },
  { title: 'One memory, every surface', body: 'Web, WhatsApp and LinkedIn share the same memory layer, so context follows you across channels.' },
  { title: 'Human approval on actions', body: 'Emails, campaigns and payouts are drafted by Conductor and executed only after you approve.' },
];

export default function SuperAppLanding() {
  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#211B14]">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <span className="text-xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-bodoni), Georgia, serif' }}>
          Rava
        </span>
        <div className="flex items-center gap-6 text-sm">
          <a href="#conductor" className="opacity-70 transition-opacity hover:opacity-100">Conductor</a>
          <a href="/myvalue" className="opacity-70 transition-opacity hover:opacity-100">Creator worth</a>
          <a href="/forbrands" className="opacity-70 transition-opacity hover:opacity-100">For brands</a>
          <a
            href={APP_URL}
            className="rounded-full bg-[#211B14] px-5 py-2.5 font-semibold text-[#F3EFE7] transition-transform hover:-translate-y-0.5"
          >
            Open app
          </a>
        </div>
      </nav>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 pb-20 pt-12 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8A7A63]">The AI agency for creators & brands</p>
          <h1 className="mt-4 text-5xl leading-[1.05] sm:text-6xl lg:text-7xl" style={{ fontFamily: 'var(--font-bodoni), Georgia, serif' }}>
            Brand deals,
            <br />
            <em>handled</em> by an agent.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#5C5145]">
            Rava is the super app for influencers and brands: discover deals, launch campaigns, get paid faster and stay
            compliant, with Conductor doing the running around.
          </p>
          <div className="mt-9 flex flex-wrap gap-4">
            <a
              href="/myvalue"
              className="rounded-full bg-[#E8A33D] px-7 py-3.5 font-semibold text-[#2B1D0A] transition-transform hover:-translate-y-0.5"
            >
              I&apos;m a creator
            </a>
            <a
              href="/forbrands"
              className="rounded-full border border-[#211B14]/20 px-7 py-3.5 font-semibold transition-colors hover:bg-[#211B14] hover:text-[#F3EFE7]"
            >
              I&apos;m a brand
            </a>
          </div>
        </div>

        <div className="relative">
          <div className="rotate-2 rounded-[32px] bg-[#0A101C] p-7 text-[#F4F1E8] shadow-[0_30px_60px_rgba(10,16,28,0.25)]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C8F542]">Conductor</p>
            <p className="mt-4 text-lg leading-snug" style={{ fontFamily: 'var(--font-bodoni), Georgia, serif' }}>
              3 brand campaigns match your niche. I drafted pitches for the two with the best rates.
            </p>
            <div className="mt-5 space-y-2 text-sm">
              <div className="rounded-xl bg-white/5 px-3.5 py-2.5">Approve pitch → House of Masaba</div>
              <div className="rounded-xl bg-white/5 px-3.5 py-2.5">Approve pitch → Nykaa Fashion</div>
              <div className="rounded-xl bg-[#C8F542] px-3.5 py-2.5 font-semibold text-[#101A02]">Review 1 payout ready</div>
            </div>
          </div>
          <div className="absolute -bottom-6 -left-6 -rotate-3 rounded-3xl bg-[#FBF6EE] p-5 shadow-[0_18px_40px_rgba(33,27,20,0.12)]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8A7A63]">This month</p>
            <p className="mt-1 text-3xl" style={{ fontFamily: 'var(--font-bodoni), Georgia, serif' }}>₹1,84,500</p>
            <p className="text-xs text-[#7A6C5D]">earned across 6 deals</p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-6 pb-20 md:grid-cols-2">
        <article className="rounded-[32px] bg-[#FBF6EE] p-8 ring-1 ring-[#EADDC9]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8A7A63]">For creators</p>
          <h2 className="mt-3 text-3xl" style={{ fontFamily: 'var(--font-bodoni), Georgia, serif' }}>
            Your one-stop creator business
          </h2>
          <ul className="mt-6 space-y-3">
            {creatorPoints.map((p) => (
              <li key={p} className="flex gap-3 text-[15px] leading-relaxed text-[#5C5145]">
                <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E8A33D]" />
                {p}
              </li>
            ))}
          </ul>
        </article>

        <article className="rounded-[32px] bg-[#0A101C] p-8 text-[#F4F1E8]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C8F542]">For brands</p>
          <h2 className="mt-3 text-3xl" style={{ fontFamily: 'var(--font-bodoni), Georgia, serif' }}>
            Launch room for every activation
          </h2>
          <ul className="mt-6 space-y-3">
            {brandPoints.map((p) => (
              <li key={p} className="flex gap-3 text-[15px] leading-relaxed text-[#C9D2E0]">
                <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C8F542]" />
                {p}
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section id="conductor" className="border-y border-[#211B14]/10 bg-[#EDE6D8]">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8A7A63]">Meet Conductor</p>
          <h2 className="mt-3 max-w-2xl text-4xl leading-tight sm:text-5xl" style={{ fontFamily: 'var(--font-bodoni), Georgia, serif' }}>
            An agent that works the deal while you create.
          </h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {conductorPoints.map((c) => (
              <article key={c.title} className="rounded-3xl bg-[#FBF6EE] p-6 ring-1 ring-[#EADDC9]">
                <h3 className="text-lg font-semibold">{c.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5C5145]">{c.body}</p>
              </article>
            ))}
          </div>
          <p className="mt-8 text-sm text-[#7A6C5D]">
            Same agent on web, WhatsApp and LinkedIn. Same memory everywhere.
          </p>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-10 text-sm text-[#7A6C5D]">
        <span>© {new Date().getFullYear()} Rava. Built for creators and brands.</span>
        <div className="flex gap-5">
          <a href="/terms" className="hover:text-[#211B14]">Terms</a>
          <a href="/privacy" className="hover:text-[#211B14]">Privacy</a>
          <a href="/delete-account" className="hover:text-[#211B14]">Delete account</a>
        </div>
      </footer>
    </main>
  );
}
