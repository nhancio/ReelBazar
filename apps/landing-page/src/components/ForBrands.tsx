"use client";

import { useEffect, useState } from "react";
import { API_BASE_URL, LANDING_ORIGIN } from "../lib/config";
import RavaLogo from "./RavaLogo";

const APP_URL = LANDING_ORIGIN.replace(/^https?:\/\/(www\.)?/, "https://app.");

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
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error((d as { error?: string }).error || "Could not send request. Please try again.");
      }
      setStatus("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send request.");
      setStatus("idle");
    }
  };

  return (
    <main className="min-h-screen bg-[#fafafa] text-[#171717]">
      {/* Unified Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#eeeeee] bg-[#fafafa]/90 backdrop-blur-md">
        <nav className="mx-auto flex h-[68px] max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3.5">
            <a href="/" aria-label="Rava Home">
              <RavaLogo />
            </a>
            <span className="h-4 w-px bg-[#e5e5e5]" aria-hidden="true" />
            <span className="hidden text-[12px] font-medium text-[#777777] sm:inline">
              For Brands
            </span>
          </div>

          <div className="flex items-center gap-5 text-[13px] font-medium text-[#555555]">
            <a href="/myvalue" className="hidden transition-colors hover:text-[#171717] sm:inline">
              Creator Worth
            </a>
            <a
              href={APP_URL}
              className="inline-flex h-[36px] items-center rounded-[8px] bg-[#111111] px-4 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-[#2b2b2b]"
            >
              Open Portal →
            </a>
          </div>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-start gap-12 px-6 py-14 lg:grid-cols-12">
        {/* Left Value Prop */}
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#eeeeee] bg-white px-3.5 py-1.5 text-[11.5px] font-medium text-[#555555]">
            <span className="h-2 w-2 rounded-full bg-[#17ba85]" />
            Brand Workspace · India Creator Network
          </div>

          <h1 className="mt-5 text-[36px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#171717] sm:text-[44px]">
            Launch creator campaigns <span className="text-[#17ba85]">without the agency bloat.</span>
          </h1>

          <p className="mt-4 text-[15px] leading-[1.65] text-[#666666]">
            Discover vetted Indian creators by real engagement, brief them in one workspace, review
            deliverables, and release escrowed payouts via RazorpayX.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {[
              ["Verified Audience Data", "Real engagement rates & India creator-rate benchmarks — zero vanity guesswork."],
              ["Escrowed Payouts", "Funds release only after you approve the submitted deliverable."],
              ["Conductor AI Ops", "Automated creator shortlisting, outreach drafts, and deadline follow-ups."],
              ["Compliance Built-In", "GST invoices, contracts, and ASCI #ad disclosures tracked automatically."],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-[12px] border border-[#eeeeee] bg-white p-4">
                <p className="text-[13.5px] font-semibold text-[#171717]">{title}</p>
                <p className="mt-1 text-[12.5px] leading-[1.55] text-[#666666]">{desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Contact / Pilot Form */}
        <div className="lg:col-span-6">
          <div className="rounded-[16px] border border-[#eeeeee] bg-white p-7 shadow-[0_1px_3px_rgba(0,0,0,0.04)] sm:p-8">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#171717]">
              Book a Brand Workspace demo
            </h2>
            <p className="mt-1 text-[13px] text-[#666666]">
              Tell us about your upcoming drop or activation. Our team responds within 24 hours.
              {ref ? ` (Referred by @${ref})` : ""}
            </p>

            {status === "sent" ? (
              <div className="mt-6 rounded-[12px] border border-[#17ba85]/30 bg-[#17ba85]/5 p-5">
                <p className="text-[14px] font-semibold text-[#171717]">Request received ✓</p>
                <p className="mt-1 text-[13px] text-[#555555]">
                  We&apos;ll reach out shortly. You can also jump straight into the self-serve Brand Workspace now.
                </p>
                <a
                  href={APP_URL}
                  className="mt-4 inline-flex h-[38px] items-center rounded-[8px] bg-[#111111] px-4 text-[13px] font-medium text-white hover:bg-[#2b2b2b]"
                >
                  Open Brand Workspace →
                </a>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[#555555]">Your name</label>
                    <input
                      required
                      value={form.name}
                      onChange={set("name")}
                      placeholder="Aarav Mehta"
                      className="h-[40px] w-full rounded-[8px] border border-[#dddddd] bg-[#fafafa] px-3 text-[13.5px] text-[#171717] focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[#555555]">Work email</label>
                    <input
                      required
                      type="email"
                      value={form.email}
                      onChange={set("email")}
                      placeholder="aarav@brand.in"
                      className="h-[40px] w-full rounded-[8px] border border-[#dddddd] bg-[#fafafa] px-3 text-[13.5px] text-[#171717] focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#555555]">Brand / Agency name</label>
                  <input
                    required
                    value={form.brand}
                    onChange={set("brand")}
                    placeholder="House of Masaba"
                    className="h-[40px] w-full rounded-[8px] border border-[#dddddd] bg-[#fafafa] px-3 text-[13.5px] text-[#171717] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#555555]">Campaign goals &amp; budget</label>
                  <textarea
                    required
                    rows={4}
                    value={form.message}
                    onChange={set("message")}
                    placeholder="Looking for 15 fashion & beauty creators for our festive drop next month..."
                    className="w-full resize-none rounded-[8px] border border-[#dddddd] bg-[#fafafa] p-3 text-[13.5px] text-[#171717] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>

                {error && (
                  <p className="rounded-[8px] border border-[#f45c44]/30 bg-[#f45c44]/5 px-3 py-2 text-[12.5px] text-[#f45c44]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={status === "sending"}
                  className="inline-flex h-[42px] w-full items-center justify-center rounded-[8px] bg-[#111111] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#2b2b2b] disabled:opacity-60"
                >
                  {status === "sending" ? "Sending…" : "Request Brand Demo →"}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#eeeeee] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-7 text-[12px] text-[#888888]">
          <RavaLogo size="sm" />
          <div className="flex items-center gap-5">
            <a href="/myvalue" className="hover:text-[#171717]">Creator Worth</a>
            <a href="/privacy" className="hover:text-[#171717]">Privacy</a>
            <a href="/terms" className="hover:text-[#171717]">Terms</a>
            <a href={APP_URL} className="font-medium text-[#171717]">app.rava.one</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
