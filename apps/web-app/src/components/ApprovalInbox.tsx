import { useCallback, useEffect, useState } from 'react';
import { conductorApi } from '@reelbazaar/api';
import { StatusPill } from '@reelbazaar/ui';
import { useRole } from '../context/RoleContext';
import type { ConductorAction } from '@reelbazaar/config';

export default function ApprovalInbox() {
  const { theme } = useRole();
  const [actions, setActions] = useState<ConductorAction[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [proactive, setProactive] = useState(true);
  const [prefBusy, setPrefBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await conductorApi.actions('proposed');
      setActions(res.actions);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load actions');
    }
  }, []);

  useEffect(() => {
    void load();
    conductorApi
      .preferences()
      .then((r) => setProactive(r.preferences.proactiveEnabled))
      .catch(() => {});
  }, [load]);

  async function toggleProactive() {
    setPrefBusy(true);
    const next = !proactive;
    try {
      await conductorApi.updatePreferences({ proactiveEnabled: next });
      setProactive(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update preferences');
    } finally {
      setPrefBusy(false);
    }
  }

  async function resolve(action: ConductorAction, approve: boolean) {
    setBusyId(action.id);
    setError(null);
    try {
      if (approve) await conductorApi.approve(action.id);
      else await conductorApi.reject(action.id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="inbox-title" className="rounded-3xl border p-5" style={{ borderColor: theme.border }}>
      <div className="flex items-center justify-between">
        <h2 id="inbox-title" className="text-lg" style={{ fontFamily: 'ui-serif, Georgia, serif' }}>
          Approval inbox
        </h2>
        <span className="text-xs" style={{ color: theme.muted }}>
          {actions.length} pending
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between rounded-2xl border px-3.5 py-2.5" style={{ borderColor: theme.border }}>
        <span className="text-xs">Proactive suggestions</span>
        <button
          onClick={() => void toggleProactive()}
          disabled={prefBusy}
          role="switch"
          aria-checked={proactive}
          className="rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50"
          style={{
            backgroundColor: proactive ? theme.accent : 'transparent',
            color: proactive ? theme.accentInk : theme.muted,
            border: `1px solid ${theme.border}`,
          }}
        >
          {proactive ? 'On' : 'Off'}
        </button>
      </div>

      {actions.length === 0 ? (
        <p className="mt-3 text-sm" style={{ color: theme.muted }}>
          Conductor has nothing waiting for you. Proactive checks run in the background.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {actions.map((a) => (
            <li key={a.id} className="rounded-2xl border p-3.5" style={{ borderColor: theme.border }}>
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status="proposed" />
                <span className="text-sm font-semibold">{a.kind.replace(/_/g, ' ')}</span>
              </div>
              <p className="mt-1.5 line-clamp-2 text-xs opacity-70">{JSON.stringify(a.payload)}</p>
              <div className="mt-2.5 flex gap-2">
                <button
                  onClick={() => void resolve(a, true)}
                  disabled={busyId === a.id}
                  className="rounded-full px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                  style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                >
                  Approve
                </button>
                <button
                  onClick={() => void resolve(a, false)}
                  disabled={busyId === a.id}
                  className="rounded-full border px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                  style={{ borderColor: theme.border }}
                >
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {error ? <p className="mt-3 text-xs text-[#C6524A]">{error}</p> : null}
    </section>
  );
}
