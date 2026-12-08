import { useEffect, useState } from 'react';
import { conductorApi } from '@reelbazaar/api';
import { formatActionSummary } from './ApprovalInbox';
import type { ConductorAction } from '@reelbazaar/config';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ConductorPanelProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function ConductorPanel({ open: controlledOpen, onOpenChange }: ConductorPanelProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;
  const setOpen = (v: boolean) => {
    if (onOpenChange) onOpenChange(v);
    else setUncontrolledOpen(v);
  };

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

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[1px]" onClick={() => setOpen(false)}>
      <aside
        aria-label="Conductor AI"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[420px] flex-col border-l border-[#eeeeee] bg-white text-[#171717] shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-[#eeeeee] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#171717] text-white">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12 3 3 8 12 13 21 8 12 3" />
                <polyline points="3 13 12 18 21 13" />
                <polyline points="3 18 12 23 21 18" />
              </svg>
            </span>
            <div>
              <p className="text-[13px] font-semibold leading-tight text-[#171717]">Conductor AI</p>
              <p className="text-[11px] text-[#888888]">Shared memory across web &amp; WhatsApp</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {messages.length > 0 && (
              <button type="button" onClick={startNewChat} className="rava-btn-light !h-7 !px-2.5 !text-[11.5px]">
                New chat
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Conductor"
              className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[#666666] hover:bg-[#f4f4f4] hover:text-[#171717]"
            >
              ✕
            </button>
          </div>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {messages.length === 0 && (
            <div className="rounded-[12px] border border-[#eeeeee] bg-[#fafafa] p-4">
              <p className="text-[13px] font-medium text-[#171717]">How can Conductor help today?</p>
              <p className="mt-1 text-[12px] leading-relaxed text-[#666666]">
                Ask about active deals, escrow payouts, matching campaigns, compliance deadlines, or ask me to draft brand pitches for your approval.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[
                  'Summarize my active deals',
                  'Draft a brand pitch for my rate card',
                  'Check compliance expiries',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setInput(prompt)}
                    className="rounded-full border border-[#eeeeee] bg-white px-2.5 py-1 text-[11.5px] text-[#555555] hover:border-[#cccccc] hover:text-[#171717]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div
              key={i}
              className={`max-w-[88%] whitespace-pre-wrap rounded-[12px] px-3.5 py-2.5 text-[13px] leading-[19px] ${
                m.role === 'user'
                  ? 'ml-auto bg-[#171717] text-white'
                  : 'border border-[#eeeeee] bg-[#fafafa] text-[#171717]'
              }`}
            >
              {m.content}
            </div>
          ))}

          {busy && <p className="text-[12px] text-[#888888]">Conductor is thinking…</p>}

          {actions.map((a) => {
            const view = formatActionSummary(a);
            return (
              <div key={a.id} className="rava-card p-3.5">
                <p className="text-[11px] font-medium text-[#888888]">Needs approval · {view.title}</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[#171717]">{view.detail}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void resolve(a, true)}
                    className="rava-btn-dark !h-[30px] !px-3 !text-[12px]"
                  >
                    {view.approveLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => void resolve(a, false)}
                    className="rava-btn-light !h-[30px] !px-3 !text-[12px]"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            );
          })}

          {error && <p className="text-[12px] text-[#f45c44]">{error}</p>}
        </div>

        <div className="flex items-end gap-2 border-t border-[#eeeeee] bg-[#fafafa] px-4 py-3">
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
            className="rava-textarea max-h-28 flex-1 resize-none !bg-white !py-2"
          />
          <button
            type="button"
            onClick={() => void send()}
            disabled={busy || !input.trim()}
            className="rava-btn-dark !h-[36px] shrink-0"
          >
            Send
          </button>
        </div>
      </aside>
    </div>
  );
}
