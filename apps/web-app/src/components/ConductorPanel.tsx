import { useEffect, useState } from 'react';
import { conductorApi } from '@reelbazaar/api';
import { useRole } from '../context/RoleContext';
import { formatActionSummary } from './ApprovalInbox';
import type { ConductorAction } from '@reelbazaar/config';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export default function ConductorPanel() {
  const { theme } = useRole();
  const [open, setOpen] = useState(false);
  const [loadedHistory, setLoadedHistory] = useState(false);
  const [threadId, setThreadId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [actions, setActions] = useState<ConductorAction[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || loadedHistory) return;
    setLoadedHistory(true);
    void (async () => {
      try {
        const { threads } = await conductorApi.threads();
        const latest = threads[0];
        if (!latest) return;
        const { messages: saved } = await conductorApi.messages(latest.id);
        setThreadId(latest.id);
        setMessages(
          saved.map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content,
          })),
        );
      } catch {
        // Fresh chat if thread history is unavailable
      }
    })();
  }, [open, loadedHistory]);

  function startNewChat() {
    setThreadId(undefined);
    setMessages([]);
    setActions([]);
    setError(null);
  }

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setBusy(true);
    setError(null);
    setMessages((m) => [...m, { role: 'user', content: text }]);
    try {
      const res = await conductorApi.chat(text, threadId);
      setThreadId(res.threadId);
      setMessages((m) => [...m, { role: 'assistant', content: res.reply }]);
      if (res.proposedActions.length) setActions((a) => [...res.proposedActions, ...a]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Conductor failed');
    } finally {
      setBusy(false);
    }
  }

  async function resolve(action: ConductorAction, approve: boolean) {
    try {
      if (approve) await conductorApi.approve(action.id);
      else await conductorApi.reject(action.id);
      setActions((a) => a.filter((x) => x.id !== action.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed');
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold shadow-[0_18px_40px_rgba(0,0,0,0.25)] transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{ backgroundColor: theme.accent, color: theme.accentInk }}
      >
        <span aria-hidden className="inline-block h-2 w-2 animate-pulse rounded-full" style={{ backgroundColor: theme.accentInk }} />
        Conductor
      </button>

      {open ? (
        <section
          aria-label="Conductor"
          className="fixed bottom-24 right-6 z-40 flex max-h-[70vh] w-[min(420px,calc(100vw-3rem))] flex-col overflow-hidden rounded-3xl border shadow-2xl"
          style={{ backgroundColor: theme.surface, borderColor: theme.border, color: theme.ink }}
        >
          <header className="flex items-center justify-between border-b px-5 py-3" style={{ borderColor: theme.border }}>
            <div>
              <p className="text-sm font-semibold">Conductor</p>
              <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: theme.muted }}>
                Your agent across web & WhatsApp
              </p>
            </div>
            <div className="flex items-center gap-2">
              {messages.length > 0 ? (
                <button
                  onClick={startNewChat}
                  className="rounded-full border px-2.5 py-1 text-[11px] font-semibold opacity-75 hover:opacity-100"
                  style={{ borderColor: theme.border }}
                >
                  New
                </button>
              ) : null}
              <button
                onClick={() => setOpen(false)}
                aria-label="Close Conductor"
                className="rounded-full px-2 py-1 text-lg leading-none opacity-60 hover:opacity-100"
              >
                ×
              </button>
            </div>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {messages.length === 0 ? (
              <p className="text-sm leading-relaxed" style={{ color: theme.muted }}>
                Ask me about deals, payouts, campaigns, compliance or social accounts. I can also draft outreach and
                propose actions for your approval.
              </p>
            ) : null}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  m.role === 'user' ? 'ml-auto' : ''
                }`}
                style={
                  m.role === 'user'
                    ? { backgroundColor: theme.accent, color: theme.accentInk }
                    : { backgroundColor: `${theme.ink}0D` }
                }
              >
                {m.content}
              </div>
            ))}
            {busy ? (
              <p className="text-xs" style={{ color: theme.muted }}>
                Conductor is thinking…
              </p>
            ) : null}
            {actions.map((a) => {
              const view = formatActionSummary(a);
              return (
                <div key={a.id} className="rounded-2xl border p-3" style={{ borderColor: theme.border }}>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: theme.muted }}>
                    Needs approval · {view.title}
                  </p>
                  <p className="mt-1 line-clamp-3 text-xs opacity-75">{view.detail}</p>
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => resolve(a, true)}
                      className="rounded-full px-3 py-1 text-xs font-semibold"
                      style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                    >
                      {view.approveLabel}
                    </button>
                    <button
                      onClick={() => resolve(a, false)}
                      className="rounded-full border px-3 py-1 text-xs font-semibold"
                      style={{ borderColor: theme.border }}
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              );
            })}
            {error ? <p className="text-xs text-[#C6524A]">{error}</p> : null}
          </div>

          <div className="flex items-end gap-2 border-t px-4 py-3" style={{ borderColor: theme.border }}>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              placeholder="Ask Conductor…"
              aria-label="Message Conductor"
              className="max-h-28 flex-1 resize-none rounded-2xl border bg-transparent px-3 py-2 text-sm outline-none"
              style={{ borderColor: theme.border, color: theme.ink }}
            />
            <button
              onClick={() => void send()}
              disabled={busy || !input.trim()}
              className="rounded-2xl px-4 py-2 text-sm font-semibold disabled:opacity-50"
              style={{ backgroundColor: theme.accent, color: theme.accentInk }}
            >
              Send
            </button>
          </div>
        </section>
      ) : null}
    </>
  );
}
