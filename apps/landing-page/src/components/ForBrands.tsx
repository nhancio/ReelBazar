"use client";

import { useEffect, useState } from "react";
import { API_BASE_URL } from "../lib/config";

export default function ForBrands() {
  const [form, setForm] = useState({ name: "", email: "", brand: "", message: "" });
  const [ref, setRef] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const r = new URLSearchParams(window.location.search).get("ref");
    if (r) setRef(r.replace(/^@/, ""));
  }, []);

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus("sending");
    try {
      const message = [
        form.brand && `Brand: ${form.brand}`,
        form.message,
        ref && `Referred by creator: @${ref}`,
        `Source: rava.one/forbrands${ref ? `?ref=${ref}` : ""}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const res = await fetch(`${API_BASE_URL}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.name, email: form.email, message }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Couldn't send that. Try again.");
      setStatus("sent");
    } catch (err) {
      setStatus("idle");
      setError(err instanceof Error ? err.message : "Couldn't send that. Try again.");
    }
  };

  if (status === "sent") {
    return (
      <div className="rounded-[32px] bg-[#0A101C] p-8 text-[#F4F1E8] sm:p-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C8F542]">Request received</p>
        <h2 className="mt-3 text-3xl" style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}>
          We&apos;ll send your shortlist within 48 hours.
        </h2>
        <p className="mt-4 text-sm leading-relaxed text-[#C9D2E0]">
          Check your inbox at <strong>{form.email}</strong>. Five vetted creators, verified stats,
          real rates - you approve before anyone is contacted.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-[32px] bg-[#0A101C] p-8 text-[#F4F1E8] sm:p-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C8F542]">
        Free pilot · 5 brands this month
      </p>
      <h2 className="mt-3 text-3xl" style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}>
        Get your creator shortlist.
      </h2>
      {ref && (
        <p className="mt-2 text-xs text-[#9FB0C8]">Referred by @{ref} - we&apos;ll mention them in your shortlist.</p>
      )}

      <div className="mt-6 grid gap-3">
        <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#9FB0C8]">
          Your name
          <input
            required
            value={form.name}
            onChange={set("name")}
            placeholder="Name"
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-normal normal-case tracking-normal text-[#F4F1E8] outline-none placeholder:text-white/30 focus:border-[#C8F542]"
          />
        </label>
        <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#9FB0C8]">
          Work email
          <input
            required
            type="email"
            value={form.email}
            onChange={set("email")}
            placeholder="you@brand.com"
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-normal normal-case tracking-normal text-[#F4F1E8] outline-none placeholder:text-white/30 focus:border-[#C8F542]"
          />
        </label>
        <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#9FB0C8]">
          Brand
          <input
            value={form.brand}
            onChange={set("brand")}
            placeholder="Brand name"
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-normal normal-case tracking-normal text-[#F4F1E8] outline-none placeholder:text-white/30 focus:border-[#C8F542]"
          />
        </label>
        <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#9FB0C8]">
          What are you launching?
          <textarea
            value={form.message}
            onChange={set("message")}
            rows={3}
            placeholder="Category, budget, launch date, deliverables..."
            className="resize-none rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-normal normal-case tracking-normal text-[#F4F1E8] outline-none placeholder:text-white/30 focus:border-[#C8F542]"
          />
        </label>
      </div>

      {error && <p className="mt-3 text-sm text-[#FF9AAE]">{error}</p>}

      <button
        type="submit"
        disabled={status === "sending"}
        className="mt-5 w-full rounded-full bg-[#C8F542] px-6 py-3.5 font-semibold text-[#101A02] transition-transform hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
      >
        {status === "sending" ? "Sending…" : "Send my brief"}
      </button>
      <p className="mt-3 text-center text-[11px] text-[#7C8AA0]">
        No spam. We reply from Rava, usually within a day.
      </p>
    </form>
  );
}
