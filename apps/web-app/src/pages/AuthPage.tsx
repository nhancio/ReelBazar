import { useState } from 'react';
import { auth, authPersistenceReady } from '../firebase';
import { signInWithGoogle } from '../auth/googleSignIn';
import { useAuth } from '../context/AuthContext';
import { APP_NAME } from '@reelbazaar/config';

export default function AuthPage() {
  const { exitGuestMode, authError, clearAuthError } = useAuth();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    clearAuthError();
    setLoading(true);
    try {
      exitGuestMode();
      await authPersistenceReady;
      await signInWithGoogle(auth);
    } catch (err: any) {
      setError(err.message || 'Google sign-in failed');
      setLoading(false);
    }
  };

  const displayError = error || authError;

  return (
    <div className="grid min-h-screen w-full bg-[#fafafa] text-[#171717] lg:grid-cols-12">
      {/* Left Brand Panel (#111111 Obsidian) */}
      <aside className="hidden flex-col justify-between bg-[#111111] p-10 text-white lg:col-span-5 lg:flex">
        <div className="flex items-center gap-2.5">
          <svg className="h-[24px] w-[24px]" viewBox="0 0 22 22" fill="none" aria-hidden="true">
            <circle cx="11" cy="11" r="11" fill="#ffffff" />
            <path d="M7.5 8.5L11 12L14.5 8.5" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="8" y1="14.5" x2="14" y2="14.5" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="text-[18px] font-medium tracking-[-0.3px]">{APP_NAME}</span>
        </div>

        <div className="max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#17ba85]/15 px-3 py-1 text-[11.5px] font-medium text-[#17ba85]">
            Creator Studio &amp; Brand Workspace
          </span>
          <h1 className="mt-5 text-[32px] font-medium leading-[38px] tracking-[-0.8px] text-white">
            The operating system for Indian creators &amp; brands.
          </h1>
          <p className="mt-3.5 text-[14px] leading-[22px] text-[#999999]">
            Discover campaigns, manage deliverables, automate pitches with Conductor AI, and settle escrowed payouts via RazorpayX — all in one web portal.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-3">
            <div className="rounded-[12px] border border-[#242424] bg-[#171717] p-4">
              <div className="text-[11.5px] text-[#999999]">For Creators</div>
              <div className="mt-1 text-[13px] font-medium text-white">Deals, Vault &amp; Payouts</div>
            </div>
            <div className="rounded-[12px] border border-[#242424] bg-[#171717] p-4">
              <div className="text-[11.5px] text-[#999999]">For Brands</div>
              <div className="mt-1 text-[13px] font-medium text-white">Campaigns &amp; Discovery</div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#222222] pt-5 text-[12px] text-[#777777]">
          <span>app.rava.one</span>
          <a href="https://rava.one/myvalue" className="text-[#aaaaaa] hover:text-white">
            Check Instagram worth →
          </a>
        </div>
      </aside>

      {/* Right Sign-in Panel */}
      <main className="flex flex-col items-center justify-center px-6 py-12 lg:col-span-7">
        <div className="w-full max-w-[380px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <svg className="h-[22px] w-[22px]" viewBox="0 0 22 22" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="11" fill="#111111" />
              <path d="M7.5 8.5L11 12L14.5 8.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <line x1="8" y1="14.5" x2="14" y2="14.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="text-[17px] font-medium tracking-[-0.3px]">{APP_NAME}</span>
          </div>

          <div className="rava-card p-7 sm:p-8">
            <h2 className="text-[22px] font-medium tracking-[-0.5px] text-[#171717]">
              Sign in to {APP_NAME}
            </h2>
            <p className="mt-1.5 text-[13px] leading-[19px] text-[#666666]">
              First time here? You&apos;ll choose between <strong>Creator Studio</strong> or <strong>Brand Workspace</strong> right after signing in.
            </p>

            {displayError && (
              <div className="mt-5 rounded-[8px] border border-[#f45c44]/30 bg-[#f45c44]/10 p-3 text-[12.5px] text-[#f45c44]">
                {displayError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="mt-6 flex h-[42px] w-full items-center justify-center gap-2.5 rounded-[8px] bg-[#171717] px-4 text-[13.5px] font-medium text-white shadow-sm transition-colors hover:bg-[#2b2b2b] disabled:opacity-60"
            >
              {loading ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
              )}
              <span>{loading ? 'Signing in…' : 'Continue with Google'}</span>
            </button>

            <p className="mt-5 text-center text-[11.5px] leading-relaxed text-[#888888]">
              By continuing, you agree to Rava&apos;s{' '}
              <a href="https://rava.one/terms" className="text-[#171717] underline underline-offset-2">
                Terms
              </a>{' '}
              and{' '}
              <a href="https://rava.one/privacy" className="text-[#171717] underline underline-offset-2">
                Privacy Policy
              </a>
              .
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
