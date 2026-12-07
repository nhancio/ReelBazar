import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi, brandsApi } from '@reelbazaar/api';
import type { Role } from '@reelbazaar/config';

const options: Array<{
  role: Role;
  eyebrow: string;
  title: string;
  lines: string[];
  bg: string;
  ink: string;
  accent: string;
  accentInk: string;
}> = [
  {
    role: 'influencer',
    eyebrow: 'For creators',
    title: 'I create content',
    lines: [
      'Connect Instagram, X and LinkedIn',
      'Discover brand deals and get paid faster',
      'Stay compliant with Conductor on autopilot',
    ],
    bg: '#FBF6EE',
    ink: '#211B14',
    accent: '#E8A33D',
    accentInk: '#2B1D0A',
  },
  {
    role: 'brand',
    eyebrow: 'For brands',
    title: 'I launch campaigns',
    lines: [
      'Launch activations and product drops',
      'Find and brief the right creators',
      'Approve deliverables and pay in one place',
    ],
    bg: '#0A101C',
    ink: '#F4F1E8',
    accent: '#C8F542',
    accentInk: '#101A02',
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
        const { brand } = await brandsApi.me();
        if (!brand) await brandsApi.create({ name: user?.brandName || user?.name || 'My Brand' });
      }
      await refreshUser();
      navigate(role === 'brand' ? '/brand' : '/influencer', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      setSaving(null);
    }
  }

  return (
    <div className="flex min-h-[var(--app-h,100vh)] flex-col items-center justify-center gap-8 bg-[#F3EFE7] px-6 py-10">
      <header className="max-w-xl text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8A7A63]">Welcome to Rava</p>
        <h1 className="mt-3 text-4xl leading-tight text-[#211B14]" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
          Which side of the deal are you on?
        </h1>
        <p className="mt-3 text-sm text-[#7A6C5D]">
          One account, one agent. Conductor adapts to how you work.
        </p>
      </header>

      <div className="grid w-full max-w-3xl gap-5 sm:grid-cols-2">
        {options.map((o) => (
          <button
            key={o.role}
            onClick={() => choose(o.role)}
            disabled={saving !== null}
            className="group relative overflow-hidden rounded-[28px] p-7 text-left transition-transform duration-200 hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 disabled:opacity-60"
            style={{ backgroundColor: o.bg, color: o.ink, outlineColor: o.accent }}
          >
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] opacity-55">{o.eyebrow}</span>
            <h2 className="mt-2 text-2xl" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
              {o.title}
            </h2>
            <ul className="mt-4 space-y-2 text-sm leading-relaxed opacity-75">
              {o.lines.map((line) => (
                <li key={line} className="flex gap-2">
                  <span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 rounded-full" style={{ backgroundColor: o.accent }} />
                  {line}
                </li>
              ))}
            </ul>
            <span
              className="mt-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-transform group-hover:translate-x-1"
              style={{ backgroundColor: o.accent, color: o.accentInk }}
            >
              {saving === o.role ? 'Setting up…' : 'Continue'}
              <span aria-hidden>→</span>
            </span>
          </button>
        ))}
      </div>

      {error ? <p className="max-w-md text-center text-sm text-[#C6524A]">{error}</p> : null}
    </div>
  );
}
