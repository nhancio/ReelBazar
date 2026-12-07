import type { Metadata } from "next";
import ForBrands from "../../components/ForBrands";
import { LANDING_ORIGIN } from "../../lib/config";

const APP_URL = LANDING_ORIGIN.replace(/^https?:\/\/(www\.)?/, "https://app.");

export const metadata: Metadata = {
  title: "Fashion creator marketing for brands",
  description:
    "Launch a fashion activation with 5 vetted creators. Rava matches creators, runs outreach and holds payment in escrow. Free pilot for brands this month.",
  alternates: { canonical: "/forbrands" },
  openGraph: {
    title: "Fashion creator marketing for brands | Rava",
    description:
      "5 vetted fashion creators, matched to your brand, with outreach and escrowed payouts handled. Claim a free pilot.",
    url: "/forbrands",
    type: "website",
  },
};

const steps = [
  {
    n: "01",
    title: "Send one brief",
    body: "Category, budget, deliverables, launch date. Two minutes on the form above.",
  },
  {
    n: "02",
    title: "Approve a shortlist",
    body: "We match 5 vetted creators with verified stats and real rates. You approve before anyone is contacted.",
  },
  {
    n: "03",
    title: "Creators ship, you approve, escrow pays",
    body: "Conductor runs outreach and deadline reminders. Payment releases only after you approve the deliverables.",
  },
];

const faqs = [
  {
    q: "What does the free pilot include?",
    a: "Five matched fashion creators for one activation, outreach handled by Rava, and a shortlist you approve before anyone is contacted. You pay the creators' agreed fees only - no platform fee on the pilot.",
  },
  {
    q: "How are creators vetted?",
    a: "Every creator connects their own social accounts, so follower, engagement and view numbers come from the platform rather than a screenshot. We also check niche and audience fit before shortlisting.",
  },
  {
    q: "How do payouts work?",
    a: "The brand funds the agreed amount into escrow. Creators submit deliverables, the brand approves, and payment releases to the creator. Rava keeps a record of every stage.",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Service",
      name: "Rava creator marketing for brands",
      serviceType: "Fashion influencer marketing and creator campaign management",
      description:
        "Creator matching, outreach, deliverable review and escrowed payouts for fashion brand activations.",
      provider: {
        "@type": "Organization",
        name: "Rava",
        url: LANDING_ORIGIN,
      },
      areaServed: "IN",
      url: `${LANDING_ORIGIN}/forbrands`,
    },
    {
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ],
};

export default function ForBrandsPage() {
  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#211B14]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <a
          href="/"
          className="text-xl font-semibold tracking-tight"
          style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}
        >
          Rava
        </a>
        <div className="flex items-center gap-6 text-sm">
          <a href="/myvalue" className="opacity-70 transition-opacity hover:opacity-100">
            Creator worth
          </a>
          <a href="/forbrands" className="hidden opacity-70 transition-opacity hover:opacity-100 sm:inline">
            For brands
          </a>
          <a
            href={APP_URL}
            className="rounded-full bg-[#211B14] px-5 py-2.5 font-semibold text-[#F3EFE7] transition-transform hover:-translate-y-0.5"
          >
            Open app
          </a>
        </div>
      </nav>

      <section className="mx-auto grid max-w-6xl items-start gap-12 px-6 pb-16 pt-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8A7A63]">
            For fashion brands
          </p>
          <h1
            className="mt-4 text-5xl leading-[1.05] sm:text-6xl"
            style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}
          >
            Five vetted creators.
            <br />
            <em>Zero outreach.</em> One brief.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#5C5145]">
            Rava matches your brand with micro-creators who actually move fashion, runs the
            outreach, reviews the deliverables and holds payment in escrow until you approve.
            The first pilot is free.
          </p>
          <ul className="mt-8 flex flex-wrap gap-3 text-sm">
            {["Verified stats, not screenshots", "You approve the shortlist", "Escrowed payouts"].map((p) => (
              <li key={p} className="rounded-full bg-[#FBF6EE] px-4 py-2 ring-1 ring-[#EADDC9]">
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {steps.map((s) => (
              <div key={s.n}>
                <p className="text-[11px] font-semibold tracking-[0.24em] text-[#E8A33D]">{s.n}</p>
                <h2 className="mt-2 text-base font-semibold">{s.title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-[#5C5145]">{s.body}</p>
              </div>
            ))}
          </div>
        </div>

        <ForBrands />
      </section>

      <section className="border-y border-[#211B14]/10 bg-[#EDE6D8]">
        <div className="mx-auto max-w-3xl px-6 py-16">
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8A7A63]">
            Questions
          </p>
          <h2
            className="mt-3 text-3xl sm:text-4xl"
            style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}
          >
            Before you send the brief.
          </h2>
          <dl className="mt-8 divide-y divide-[#211B14]/10 border-y border-[#211B14]/10">
            {faqs.map((f) => (
              <div key={f.q} className="py-5">
                <dt className="font-semibold">{f.q}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-[#5C5145]">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-10 text-sm text-[#7A6C5D]">
        <span>© {new Date().getFullYear()} Rava. Built for creators and brands.</span>
        <div className="flex gap-5">
          <a href="/forbrands" className="hover:text-[#211B14]">
            For brands
          </a>
          <a href="/myvalue" className="hover:text-[#211B14]">
            Creator worth
          </a>
          <a href="/terms" className="hover:text-[#211B14]">
            Terms
          </a>
          <a href="/privacy" className="hover:text-[#211B14]">
            Privacy
          </a>
        </div>
      </footer>
    </main>
  );
}
