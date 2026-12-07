import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { socialApi } from '@reelbazaar/api';
import { useRole } from '../context/RoleContext';

const SUPPORTED = new Set(['instagram', 'x', 'linkedin']);

export default function SocialCallbackPage() {
  const { platform } = useParams<{ platform: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { theme } = useRole();
  const [status, setStatus] = useState<'working' | 'done' | 'error'>('working');
  const [message, setMessage] = useState('Finishing account connection…');

  useEffect(() => {
    const p = (platform ?? '').toLowerCase();
    if (!SUPPORTED.has(p)) {
      setStatus('error');
      setMessage('Unsupported social platform.');
      return;
    }

    const oauthError = params.get('error_description') || params.get('error');
    if (oauthError) {
      setStatus('error');
      setMessage(`Authorization cancelled: ${oauthError}`);
      return;
    }

    const code = params.get('code') ?? '';
    const state = params.get('state') ?? '';
    if (!code || !state) {
      setStatus('error');
      setMessage('Missing authorization code or state.');
      return;
    }

    const expectedState = sessionStorage.getItem(`rava_oauth_state_${p}`);
    if (expectedState && expectedState !== state) {
      setStatus('error');
      setMessage('OAuth state mismatch. Please start connecting again.');
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        await socialApi.callback(p, code, state);
        sessionStorage.removeItem(`rava_oauth_state_${p}`);
        if (cancelled) return;
        setStatus('done');
        setMessage(`${p.charAt(0).toUpperCase() + p.slice(1)} connected. Returning to your studio…`);
        setTimeout(() => navigate('/influencer', { replace: true }), 900);
      } catch (e) {
        if (cancelled) return;
        setStatus('error');
        setMessage(e instanceof Error ? e.message : 'Could not complete OAuth connection.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [platform, params, navigate]);

  return (
    <div
      className="flex min-h-[var(--app-h,100vh)] items-center justify-center px-6"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <div className="w-full max-w-md rounded-3xl border p-7 text-center" style={{ borderColor: theme.border }}>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: theme.muted }}>
          Social OAuth · {platform}
        </p>
        <h1 className="mt-2 text-2xl" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
          {status === 'working' ? 'Connecting account…' : status === 'done' ? 'Connected' : 'Connection failed'}
        </h1>
        <p className="mt-3 text-sm" style={{ color: status === 'error' ? '#C6524A' : theme.muted }}>
          {message}
        </p>
        {status === 'error' ? (
          <button
            onClick={() => navigate('/influencer', { replace: true })}
            className="mt-5 rounded-full px-5 py-2 text-xs font-semibold"
            style={{ backgroundColor: theme.accent, color: theme.accentInk }}
          >
            Back to studio
          </button>
        ) : null}
      </div>
    </div>
  );
}
