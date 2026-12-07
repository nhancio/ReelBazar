import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useRole } from '../context/RoleContext';
import { Metric, StatusPill } from '@reelbazaar/ui';
import { ledgerApi } from '@reelbazaar/api';
import type { LedgerEntry } from '@reelbazaar/config';

const MIN_PAYOUT = 100;

export function validatePayoutInput(
  amount: number,
  available: number,
  method: 'upi' | 'bank',
  upiId: string,
): { ok: true } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (!Number.isInteger(amount) || amount < MIN_PAYOUT) {
    errors.push(`Amount must be a whole rupee amount of at least ₹${MIN_PAYOUT}`);
  }
  if (amount > available) {
    errors.push(`Amount exceeds available balance of ₹${available}`);
  }
  if (method === 'upi' && !/^[^@\s]+@[^@\s]+$/.test(upiId.trim())) {
    errors.push('Enter a valid UPI ID (e.g. name@upi)');
  }
  return errors.length ? { ok: false, errors } : { ok: true };
}

export default function PayoutsPage() {
  const { role, theme } = useRole();
  const navigate = useNavigate();
  const [balance, setBalance] = useState({ pending: 0, available: 0, paid: 0 });
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [method, setMethod] = useState<'upi' | 'bank'>('upi');
  const [upiId, setUpiId] = useState('');
  const [amount, setAmount] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const { entries: e, balance: b } = await ledgerApi.get();
      setEntries(e);
      setBalance(b);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load payouts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (role === 'brand') {
    return <Navigate to="/brand" replace />;
  }

  const payouts = entries
    .filter((e) => e.type === 'payout')
    .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));

  function updateForm<T>(setter: (v: T) => void, value: T) {
    setter(value);
    setIdempotencyKey(crypto.randomUUID());
  }

  async function requestPayout() {
    const amt = Number(amount);
    const result = validatePayoutInput(amt, balance.available, method, upiId);
    if (!result.ok) {
      setError(result.errors.join(' · '));
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await ledgerApi.requestPayout(amt, idempotencyKey, {
        method,
        ...(method === 'upi' ? { upiId: upiId.trim() } : {}),
      });
      setSuccess('Payout request submitted');
      setAmount('');
      setUpiId('');
      setIdempotencyKey(crypto.randomUUID());
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Payout request failed');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[var(--app-h,100vh)] flex items-center justify-center" style={{ backgroundColor: theme.bg, color: theme.ink }}>
        Loading…
      </div>
    );
  }

  return (
    <div className="min-h-[var(--app-h,100vh)] pb-28" style={{ backgroundColor: theme.bg, color: theme.ink }}>
      <div className="mx-auto max-w-3xl px-5 py-10">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <button
              onClick={() => navigate('/influencer')}
              className="mb-2 text-xs font-semibold opacity-70 hover:opacity-100"
            >
              ← Back to studio
            </button>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: theme.muted }}>
              Payouts
            </p>
            <h1 className="mt-1 text-3xl leading-tight" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
              Withdraw earnings
            </h1>
          </div>
          <button
            onClick={() => void load()}
            className="rounded-full border px-4 py-2 text-xs font-semibold"
            style={{ borderColor: theme.border }}
          >
            Refresh
          </button>
        </div>

        {error ? (
          <p className="mb-4 rounded-2xl border border-[#C6524A]/40 bg-[#C6524A]/10 px-4 py-3 text-sm text-[#C6524A]">{error}</p>
        ) : null}
        {success ? (
          <p className="mb-4 rounded-2xl border border-[#2E8540]/40 bg-[#2E8540]/10 px-4 py-3 text-sm text-[#2E8540]">{success}</p>
        ) : null}

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Metric label="Available" value={`₹${balance.available.toLocaleString('en-IN')}`} accent={theme.accent} />
          <Metric label="Pending" value={`₹${balance.pending.toLocaleString('en-IN')}`} />
          <Metric label="Paid out" value={`₹${balance.paid.toLocaleString('en-IN')}`} />
          <Metric label="Min payout" value={`₹${MIN_PAYOUT}`} />
        </div>

        <div className="mt-8 rounded-3xl border p-6" style={{ borderColor: theme.border }}>
          <h2 className="text-lg mb-4" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
            Request payout
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void requestPayout();
            }}
            className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] items-end"
          >
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: theme.muted }}>
                Amount (₹)
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => updateForm(setAmount, e.target.value)}
                min={MIN_PAYOUT}
                step={1}
                placeholder="e.g. 2000"
                className="rounded-full border bg-transparent px-4 py-2 text-sm outline-none"
                style={{ borderColor: theme.border, color: theme.ink }}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: theme.muted }}>
                Method
              </label>
              <select
                value={method}
                onChange={(e) => updateForm(setMethod, e.target.value as 'upi' | 'bank')}
                className="rounded-full border bg-transparent px-4 py-2 text-sm outline-none"
                style={{ borderColor: theme.border, color: theme.ink }}
              >
                <option value="upi">UPI</option>
                <option value="bank">Bank</option>
              </select>
            </div>
            {method === 'upi' && (
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: theme.muted }}>
                  UPI ID
                </label>
                <input
                  value={upiId}
                  onChange={(e) => updateForm(setUpiId, e.target.value)}
                  placeholder="you@upi"
                  className="rounded-full border bg-transparent px-4 py-2 text-sm outline-none"
                  style={{ borderColor: theme.border, color: theme.ink }}
                />
              </div>
            )}
            <button
              type="submit"
              disabled={submitting || balance.available <= 0}
              className="rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-40"
              style={{ backgroundColor: theme.accent, color: theme.accentInk }}
            >
              {submitting ? 'Requesting…' : 'Request payout'}
            </button>
          </form>
          {balance.available < MIN_PAYOUT && (
            <p className="mt-3 text-xs" style={{ color: theme.muted }}>
              You need at least ₹{MIN_PAYOUT} available to request a payout.
            </p>
          )}
        </div>

        <div className="mt-8 rounded-3xl border p-6" style={{ borderColor: theme.border }}>
          <h2 className="text-lg mb-3" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
            Payout history
          </h2>
          {payouts.length === 0 ? (
            <p className="text-sm" style={{ color: theme.muted }}>
              No payouts yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {payouts.map((e) => (
                <li
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3"
                  style={{ borderColor: theme.border }}
                >
                  <div>
                    <p className="text-sm font-semibold">
                      Payout{e.method ? ` · ${e.method.toUpperCase()}` : ''}
                      {e.upiId ? ` (${e.upiId})` : ''}
                    </p>
                    <p className="text-xs" style={{ color: theme.muted }}>
                      {new Date(e.createdAt ?? '').toLocaleDateString()} · {e.razorpayRef || 'queued'}
                    </p>
                  </div>
                  <span className="text-sm font-semibold">₹{Math.abs(e.amountInr).toLocaleString('en-IN')}</span>
                  <StatusPill status={e.state} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
