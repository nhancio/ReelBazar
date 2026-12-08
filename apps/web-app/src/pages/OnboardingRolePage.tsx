import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi, brandsApi } from '@reelbazaar/api';
import type { Role } from '@reelbazaar/config';

const ROLE_CARDS: Array<{
  role: Role;
  badge: string;
  title: string;
  subtitle: string;
  features: string[];
  cta: string;
  dark?: boolean;
}> = [
  {
    role: 'influencer',
    badge: 'Creator Studio',
    title: 'I am a Creator / Influencer',
    subtitle: 'Manage brand deals, deliverables, compliance, and escrowed payouts from one studio.',
    features: [
      'Connect Instagram, X & LinkedIn with live metrics',
      'Track brand deals, submit deliverables & get paid via escrow',
      'Store GST, PAN, contracts & #ad disclosures in Compliance Vault',
      'Let Conductor AI draft pitches and chase follow-ups for approval',
    ],
    cta: 'Enter Creator Studio',
  },
  {
    role: 'brand',
    badge: 'Brand Workspace',
    title: 'I represent a Brand / Agency',
    subtitle: 'Launch creator campaigns, discover vetted influencers, approve content, and disburse payouts.',
    features: [
      'Launch activations and product drops with structured briefs',
      'Discover & invite high-fit Indian creators by niche & engagement',
      'Review reel deliverables, approve & release escrowed payments',
      'Track campaign ROI and let Conductor automate creator outreach',
    ],
    cta: 'Enter Brand Workspace',
    dark: true,
  },
];

export default function OnboardingRolePage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState<Role | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(role: Role) {
    setSaving(role);
    setError(null);
    try {
      await authApi.updateProfile({ role, persona: role === 'brand' ? 'Brand' : 'Creator' });
      if (role === 'brand') {
        const { brand } = await brandsApi.me().catch(() => ({ brand: null }));
        if (!brand) {
          await brandsApi.create({ name: user?.brandName || user?.name || 'My Brand' });
        }
      }
      await refreshUser();
      navigate(role === 'brand' ? '/brand' : '/influencer', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong while setting up your workspace.');
      setSaving(null);
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#fafafa] text-[#171717]">
      {/* Minimal Top Bar */}
      <header className="flex h-[68px] items-center justify-between border-b border-[#f0f0f0] bg-white px-6">
        <div className="flex items-center gap-2.5">
          <svg className="h-[22px] w-[22px]" viewBox="0 0 22 22" fill="none" aria-hidden="true">
            <circle cx="11" cy="11" r="11" fill="#111111" />
            <path d="M7.5 8.5L11 12L14.5 8.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="8" y1="14.5" x2="14" y2="14.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="text-[17px] font-medium tracking-[-0.3px] text-[#171717]">Rava</span>
        </div>
        <span className="text-[12px] text-[#888888]">
          Signed in as <strong className="font-medium text-[#171717]">{user?.email || user?.name || 'Member'}</strong>
        </span>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-[920px] flex-1 flex-col justify-center px-6 py-12">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#16b882]/10 px-3 py-1 text-[11.5px] font-semibold text-[#16b882]">
            Step 1 of 1 · Workspace Setup
          </span>
          <h1 className="mt-4 text-[30px] font-medium leading-[36px] tracking-[-0.7px] text-[#171717]">
            Choose how you&apos;ll use Rava
          </h1>
          <p className="mt-2 text-[14px] leading-[21px] text-[#666666]">
            Your dashboard, navigation, and Conductor AI agent adapt to your role. You can switch between Creator Studio and Brand Workspace anytime from the sidebar.
          </p>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {ROLE_CARDS.map((card) => (
            <button
              key={card.role}
              type="button"
              onClick={() => void choose(card.role)}
              disabled={saving !== null}
              className={`group flex flex-col justify-between rounded-[16px] border p-7 text-left transition-all duration-150 hover:-translate-y-0.5 disabled:opacity-60 ${
                card.dark
                  ? 'border-[#242424] bg-[#111111] text-white shadow-[0_10px_30px_rgba(0,0,0,0.12)] hover:border-[#333333]'
                  : 'border-[#eeeeee] bg-white text-[#171717] shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:border-[#cccccc]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      card.dark
                        ? 'bg-[#17ba85]/15 text-[#17ba85]'
                        : 'bg-[#f4f4f4] text-[#555555]'
                    }`}
                  >
                    {card.badge}
                  </span>
                  <span className={`text-[12px] ${card.dark ? 'text-[#888888]' : 'text-[#888888]'}`}>
                    Role
                  </span>
                </div>

                <h2 className="mt-4 text-[20px] font-medium tracking-[-0.4px]">
                  {card.title}
                </h2>
                <p className={`mt-1.5 text-[13px] leading-[19px] ${card.dark ? 'text-[#aaaaaa]' : 'text-[#666666]'}`}>
                  {card.subtitle}
                </p>

                <ul className="mt-5 space-y-2.5">
                  {card.features.map((f) => (
                    <li
                      key={f}
                      className={`flex items-start gap-2.5 text-[12.5px] leading-[18px] ${
                        card.dark ? 'text-[#d4d4d4]' : 'text-[#444444]'
                      }`}
                    >
                      <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#17ba85]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7 pt-5 border-t border-current/10 flex items-center justify-between">
                <span
                  className={`inline-flex h-9 items-center gap-2 rounded-[8px] px-4 text-[13px] font-medium transition-colors ${
                    card.dark
                      ? 'bg-[#17ba85] text-white group-hover:bg-[#14a374]'
                      : 'bg-[#171717] text-white group-hover:bg-[#2b2b2b]'
                  }`}
                >
                  {saving === card.role ? 'Setting up workspace…' : card.cta}
                  <span aria-hidden="true">→</span>
                </span>
              </div>
            </button>
          ))}
        </div>

        {error && (
          <p className="mt-5 rounded-[10px] border border-[#f45c44]/30 bg-[#f45c44]/10 px-4 py-3 text-[13px] text-[#f45c44]">
            {error}
          </p>
        )}
      </main>
    </div>
  );
}
