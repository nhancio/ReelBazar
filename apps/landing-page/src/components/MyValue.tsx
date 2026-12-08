"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { API_BASE_URL, LANDING_ORIGIN } from "../lib/config";

interface CreatorStats {
  username: string;
  name?: string;
  profilePictureUrl?: string;
  followers: number;
  following?: number;
  mediaCount?: number;
  avgViews: number;
  avgLikes: number;
  avgComments: number;
  engagementRate: number;
  sampleSize: number;
  viewsEstimated: boolean;
  source: "instagram_login" | "business_discovery" | "public_profile";
}

interface Valuation {
  currency: "INR";
  perReel: number;
  perPost: number;
  perStory: number;
  packageTotal: number;
  monthlyPotential: number;
  monthlyAssumption: string;
  annualPotential: number;
  saleMultiplier: number;
  accountWorth: number;
  engagementModifier: number;
  estimated: boolean;
  formula: string;
}

interface CardData {
  stats: CreatorStats;
  valuation: Valuation;
  sample?: boolean;
}

const inr = (v: number) =>
  "₹" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(v);

const compactInr = (v: number) =>
  v >= 1e7
    ? `₹${(v / 1e7).toFixed(2).replace(/\.?0+$/, "")} Cr`
    : v >= 1e5
      ? `₹${(v / 1e5).toFixed(1).replace(/\.0$/, "")}L`
      : inr(v);

const compact = (v: number) =>
  new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(v);

const pct = (v: number) => `${(v * 100).toFixed(2)}%`;

function getCreatorTier(followers: number): { label: string; percentile: string } {
  if (followers >= 1_000_000) return { label: "Mega Creator", percentile: "Top 1%" };
  if (followers >= 500_000) return { label: "Macro Creator", percentile: "Top 4%" };
  if (followers >= 100_000) return { label: "Mid-Tier Creator", percentile: "Top 12%" };
  if (followers >= 25_000) return { label: "Micro Creator", percentile: "Top 25%" };
  return { label: "Rising Creator", percentile: "Nano Tier" };
}

function getEngagementHealth(rate: number): { label: string; fillPct: number; accent: string } {
  const pctVal = rate * 100;
  if (pctVal >= 5) return { label: "Elite", fillPct: 94, accent: "#C8F542" };
  if (pctVal >= 3) return { label: "Strong", fillPct: 74, accent: "#C8F542" };
  if (pctVal >= 1.5) return { label: "Healthy", fillPct: 50, accent: "#E8A33D" };
  return { label: "Developing", fillPct: 26, accent: "#E8A33D" };
}

/** Clearly-labelled benchmark presets so visitors can explore the valuation engine immediately. */
const SAMPLES: Record<"micro" | "fashion" | "macro", { label: string; sub: string; data: CardData }> = {
  micro: {
    label: "Micro · 48K",
    sub: "Lifestyle & skincare",
    data: {
      sample: true,
      stats: {
        username: "sample.micro.creator",
        name: "Sample Micro Creator",
        followers: 48200,
        following: 615,
        mediaCount: 214,
        avgViews: 11200,
        avgLikes: 2350,
        avgComments: 165,
        engagementRate: 0.052,
        sampleSize: 25,
        viewsEstimated: false,
        source: "instagram_login",
      },
      valuation: {
        currency: "INR",
        perReel: 9500,
        perPost: 5700,
        perStory: 3200,
        packageTotal: 18400,
        monthlyPotential: 86400,
        monthlyAssumption: "4 reels · 4 posts · 8 stories a month",
        annualPotential: 1036800,
        saleMultiplier: 1.5,
        accountWorth: 1555200,
        engagementModifier: 1.18,
        estimated: false,
        formula: "Account worth ≈ (monthly brand-deal potential × 12) × 1.5",
      },
    },
  },
  fashion: {
    label: "Fashion · 248K",
    sub: "Editorial & styling",
    data: {
      sample: true,
      stats: {
        username: "sample.fashion.creator",
        name: "Sample Fashion Creator",
        followers: 248000,
        following: 412,
        mediaCount: 386,
        avgViews: 18500,
        avgLikes: 7200,
        avgComments: 480,
        engagementRate: 0.031,
        sampleSize: 25,
        viewsEstimated: false,
        source: "instagram_login",
      },
      valuation: {
        currency: "INR",
        perReel: 22500,
        perPost: 13500,
        perStory: 7500,
        packageTotal: 43500,
        monthlyPotential: 204000,
        monthlyAssumption: "4 reels · 4 posts · 8 stories a month",
        annualPotential: 2448000,
        saleMultiplier: 1.5,
        accountWorth: 3672000,
        engagementModifier: 0.94,
        estimated: false,
        formula: "Account worth ≈ (monthly brand-deal potential × 12) × 1.5",
      },
    },
  },
  macro: {
    label: "Macro · 1.1M",
    sub: "Luxury & culture",
    data: {
      sample: true,
      stats: {
        username: "sample.macro.creator",
        name: "Sample Macro Creator",
        followers: 1120000,
        following: 308,
        mediaCount: 642,
        avgViews: 145000,
        avgLikes: 38400,
        avgComments: 1920,
        engagementRate: 0.036,
        sampleSize: 25,
        viewsEstimated: false,
        source: "instagram_login",
      },
      valuation: {
        currency: "INR",
        perReel: 95000,
        perPost: 57000,
        perStory: 31000,
        packageTotal: 183000,
        monthlyPotential: 856000,
        monthlyAssumption: "4 reels · 4 posts · 8 stories a month",
        annualPotential: 10272000,
        saleMultiplier: 1.5,
        accountWorth: 15408000,
        engagementModifier: 1.12,
        estimated: false,
        formula: "Account worth ≈ (monthly brand-deal potential × 12) × 1.5",
      },
    },
  },
};

const SAMPLE = SAMPLES.fashion.data;

const SERIF = "Didot, 'Bodoni 72', 'Bodoni MT', Georgia, serif";
const SANS = "'DM Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif";
const APP_URL = LANDING_ORIGIN.replace(/^https?:\/\/(www\.)?/, "https://app.");

function barcodeBars(username: string, x: number, y: number, h: number): string {
  const bars: string[] = [];
  let cx = x;
  for (let i = 0; i < 42; i++) {
    const code = username.charCodeAt(i % Math.max(username.length, 1)) + i * 7;
    const w = 2 + (code % 4);
    if (i % 3 !== 1) {
      bars.push(`<rect x="${cx}" y="${y}" width="${w}" height="${h}" fill="rgba(245,241,232,0.45)" rx="1"/>`);
    }
    cx += w + 3 + (code % 4);
  }
  return bars.join("");
}

/** Luxury Obsidian Story-format (1080x1920) creator valuation card, rendered to PNG for sharing. */
export function cardSvg(card: CardData): string {
  const { stats: s, valuation: v } = card;
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const W = 1080;
  const H = 1920;
  const M = 76;
  const bg = "#0B0F17";
  const surface = "#131A26";
  const ivory = "#F6F2EA";
  const muted = "#9CA3AF";
  const gold = "#E8A33D";
  const lime = "#C8F542";
  const handle = `@${s.username}`;
  const tier = getCreatorTier(s.followers);
  const handleSize = Math.max(40, Math.min(68, (W - 2 * M - 120) / (handle.length * 0.56)));
  const worthText = compactInr(v.accountWorth);
  const worthSize = Math.min(184, (W - 2 * M - 120) / (worthText.length * 0.55));

  const rateCards: Array<[string, number, string]> = [
    ["1 REEL", v.perReel, lime],
    ["1 POST", v.perPost, gold],
    ["1 STORY", v.perStory, ivory],
  ];

  const cardW = (W - 2 * M - 88 - 40) / 3;
  const rateSvg = rateCards
    .map(([label, price, accent], i) => {
      const rx = M + 44 + i * (cardW + 20);
      const ry = 1015;
      return `<rect x="${rx}" y="${ry}" width="${cardW}" height="196" rx="24" fill="${surface}" stroke="rgba(255,255,255,0.1)" stroke-width="1.5"/>
<circle cx="${rx + 28}" cy="${ry + 44}" r="6" fill="${accent}"/>
<text x="${rx + 46}" y="${ry + 51}" font-family="${SANS}" font-size="22" font-weight="600" letter-spacing="4" fill="${muted}">${label}</text>
<text x="${rx + 28}" y="${ry + 148}" font-family="${SERIF}" font-size="48" fill="${ivory}">${esc(inr(price))}</text>`;
    })
    .join("");

  const statItems: Array<[string, string]> = [
    ["FOLLOWERS", compact(s.followers)],
    ["ENGAGEMENT", pct(s.engagementRate)],
    ["AVG VIEWS", compact(s.avgViews)],
    ["MONTHLY", compactInr(v.monthlyPotential)],
  ];
  const statW = (W - 2 * M - 88) / 4;
  const statSvg = statItems
    .map(([k, val], i) => {
      const sx = M + 44 + i * statW;
      return `<text x="${sx}" y="1330" font-family="${SANS}" font-size="20" font-weight="600" letter-spacing="3" fill="${muted}">${k}</text>
<text x="${sx}" y="1392" font-family="${SERIF}" font-size="44" fill="${ivory}">${esc(val)}</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <radialGradient id="glow" cx="85%" cy="10%" r="60%">
    <stop offset="0%" stop-color="#E8A33D" stop-opacity="0.22"/>
    <stop offset="55%" stop-color="#C8F542" stop-opacity="0.06"/>
    <stop offset="100%" stop-color="#0B0F17" stop-opacity="0"/>
  </radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="${bg}"/>
<rect width="${W}" height="${H}" fill="url(#glow)"/>
<rect x="${M}" y="${M}" width="${W - 2 * M}" height="${H - 2 * M}" rx="44" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.12)" stroke-width="1.5"/>
<text x="${M + 44}" y="${M + 92}" font-family="${SERIF}" font-size="48" font-weight="700" fill="${ivory}">Rava</text>
<rect x="${W - M - 310}" y="${M + 48}" width="266" height="52" rx="26" fill="rgba(200,245,66,0.12)" stroke="rgba(200,245,66,0.35)" stroke-width="1"/>
<text x="${W - M - 177}" y="${M + 82}" text-anchor="middle" font-family="${SANS}" font-size="20" font-weight="600" letter-spacing="3" fill="${lime}">${esc(tier.label.toUpperCase())}</text>
<line x1="${M + 44}" y1="${M + 144}" x2="${W - M - 44}" y2="${M + 144}" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
<text x="${M + 44}" y="${M + 266}" font-family="${SANS}" font-size="${handleSize}" font-weight="600" fill="${ivory}">${esc(handle)}</text>
<text x="${M + 44}" y="${M + 320}" font-family="${SANS}" font-size="24" letter-spacing="2" fill="${muted}">${tier.percentile.toUpperCase()} · ${s.source === "instagram_login" ? "VERIFIED INSTAGRAM INSIGHTS" : "PUBLIC PROFILE ESTIMATE"}</text>
<text x="${M + 44}" y="${M + 490}" font-family="${SANS}" font-size="24" font-weight="700" letter-spacing="6" fill="${gold}">ESTIMATED ACCOUNT WORTH</text>
<text x="${M + 44}" y="${M + 675}" font-family="${SERIF}" font-size="${worthSize}" fill="${ivory}">${esc(worthText)}</text>
<text x="${M + 44}" y="${M + 742}" font-family="${SANS}" font-size="26" fill="${muted}">Monthly potential ${esc(inr(v.monthlyPotential))} · ${esc(v.monthlyAssumption)}</text>
<text x="${M + 44}" y="975" font-family="${SANS}" font-size="22" font-weight="600" letter-spacing="5" fill="${muted}">RECOMMENDED BRAND RATES</text>
<g>${rateSvg}</g>
<line x1="${M + 44}" y1="1266" x2="${W - M - 44}" y2="1266" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
<g>${statSvg}</g>
<line x1="${M + 44}" y1="1450" x2="${W - M - 44}" y2="1450" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
${barcodeBars(s.username, M + 44, 1545, 76)}
<text x="${M + 44}" y="1690" font-family="${SANS}" font-size="30" font-weight="700" letter-spacing="2" fill="${ivory}">rava.one/myvalue</text>
<text x="${W - M - 44}" y="1690" text-anchor="end" font-family="${SANS}" font-size="22" letter-spacing="2" fill="${gold}">GET YOUR CARD →</text>
<text x="${M + 44}" y="1748" font-family="${SANS}" font-size="19" letter-spacing="1.5" fill="${muted}">INDIA CREATOR-RATE BENCHMARKS · ESTIMATE ONLY</text>
</svg>`;
}

function downloadPng(card: CardData) {
  const svg = cardSvg(card);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1920;
    c.getContext("2d")?.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    c.toBlob((b) => {
      if (!b) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = `rava-${card.stats.username}-value.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, "image/png");
  };
  img.src = url;
}

export default function MyValue() {
  const [handle, setHandle] = useState("");
  const [card, setCard] = useState<CardData>(SAMPLE);
  const [activePreset, setActivePreset] = useState<"micro" | "fashion" | "macro" | null>("fashion");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "error" | "success" } | null>(null);
  const [copiedPitch, setCopiedPitch] = useState(false);
  const [loginConfigured, setLoginConfigured] = useState<boolean | null>(null);
  const [discoveryConfigured, setDiscoveryConfigured] = useState<boolean | null>(null);
  const exchanging = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const showError = (e: unknown) =>
    setNotice({
      text: e instanceof Error ? e.message : "Something went wrong. Please try again.",
      tone: "error",
    });

  const fetchCard = useCallback(async (path: string, init?: RequestInit) => {
    const res = await fetch(`${API_BASE_URL}${path}`, init);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if ((data as { code?: string }).code === "META_NOT_CONFIGURED") {
        const serverMsg = (data as { error?: string }).error;
        throw new Error(
          path.startsWith("/instagram/lookup")
            ? serverMsg ||
                "Couldn’t read that public profile right now. It may be private or rate-limited — try again shortly or connect Instagram."
            : serverMsg ||
                "Live Instagram login is being activated on the server. Explore the interactive creator benchmarks in the meantime."
        );
      }
      throw new Error(
        (data as { error?: string }).error ||
          "Instagram didn't return that account. It may be private, age-gated, or temporarily rate-limited."
      );
    }
    return data as CardData;
  }, []);

  useEffect(() => {
    fetch(`${API_BASE_URL}/instagram/config`)
      .then((r) => r.json())
      .then((d) => {
        setLoginConfigured(Boolean(d.loginConfigured));
        setDiscoveryConfigured(Boolean(d.discoveryConfigured));
      })
      .catch(() => {
        setLoginConfigured(false);
        setDiscoveryConfigured(false);
      });

    const q = new URLSearchParams(window.location.search);
    if (q.get("sample")) {
      setCard(SAMPLE);
      setActivePreset("fashion");
      return;
    }
    const code = q.get("code");
    if (q.get("error")) {
      setNotice({
        text: "Instagram login was cancelled. You can still run an instant @handle lookup.",
        tone: "error",
      });
      return;
    }
    if (!code || exchanging.current) {
      const prefill = q.get("handle")?.trim().replace(/^@/, "");
      if (prefill && !exchanging.current) {
        exchanging.current = true;
        setHandle(prefill);
        setBusy("Reading @handle…");
        fetchCard(`/instagram/lookup?username=${encodeURIComponent(prefill)}`)
          .then((data) => {
            setCard(data);
            setActivePreset(null);
          })
          .catch(showError)
          .finally(() => setBusy(null));
      }
      return;
    }
    exchanging.current = true;
    window.history.replaceState({}, "", window.location.pathname);
    setBusy("Connecting Instagram…");
    fetchCard("/instagram/auth/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    })
      .then((data) => {
        setCard(data);
        setActivePreset(null);
      })
      .catch(showError)
      .finally(() => setBusy(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const username = handle.trim().replace(/^@/, "");
    if (!username) return;
    setBusy("Analyzing profile…");
    setNotice(null);
    try {
      const result = await fetchCard(`/instagram/lookup?username=${encodeURIComponent(username)}`);
      setCard(result);
      setActivePreset(null);
      if (window.innerWidth < 1024) {
        cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } catch (err) {
      showError(err);
    } finally {
      setBusy(null);
    }
  };

  const connect = async () => {
    setBusy("Opening Instagram…");
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/instagram/auth/url`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        throw new Error(
          data.error ||
            "Instagram OAuth is not configured yet (Meta app keys pending). Explore the live benchmark presets on the right."
        );
      }
      window.location.href = data.url as string;
    } catch (err) {
      showError(err);
      setBusy(null);
    }
  };

  const selectPreset = (key: "micro" | "fashion" | "macro") => {
    setCard(SAMPLES[key].data);
    setActivePreset(key);
    setNotice(null);
  };

  const track = (type: "share" | "download") => {
    if (!card || card.sample) return;
    fetch(`${API_BASE_URL}/instagram/event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, username: card.stats.username }),
    }).catch(() => {});
  };

  const share = async () => {
    track("share");
    const text = `My Instagram is worth an estimated ${compactInr(card.valuation.accountWorth)} — 1 reel ≈ ${inr(card.valuation.perReel)} · 1 post ≈ ${inr(card.valuation.perPost)} · 1 story ≈ ${inr(card.valuation.perStory)}. Check yours:`;
    const url = `${LANDING_ORIGIN}/myvalue?utm_source=share&utm_medium=value_card&ref=${encodeURIComponent(card.stats.username)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "My Rava Creator Valuation", text, url });
        return;
      }
      throw new Error("no-share");
    } catch {
      try {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setNotice({ text: "Share link & summary copied to clipboard.", tone: "success" });
      } catch {
        setNotice({ text: "Copy this link: https://rava.one/myvalue", tone: "success" });
      }
    }
  };

  const copyPitch = async () => {
    const s = card.stats;
    const v = card.valuation;
    const pitch = `Hi [Brand] team,

I'm @${s.username} — I create content for ${compact(s.followers)} followers (${pct(s.engagementRate)} engagement, ~${compact(s.avgViews)} avg views).

I'd love to collaborate on your next drop:
- 1 reel (15–30s) + 3 stories + link in bio for 7 days
- Package rate: ${inr(v.packageTotal)} (reel ${inr(v.perReel)} / post ${inr(v.perPost)} / story ${inr(v.perStory)})

My rate card: ${LANDING_ORIGIN}/myvalue?handle=${encodeURIComponent(s.username)}

If it's a fit, reply with the brief and I'll start this week.

@${s.username}`;
    try {
      await navigator.clipboard.writeText(pitch);
      setCopiedPitch(true);
      setNotice({ text: "Brand pitch copied — ready to paste into your next email or DM.", tone: "success" });
      setTimeout(() => setCopiedPitch(false), 2600);
    } catch {
      setNotice({ text: `Couldn't copy automatically. Your package rate is ${inr(v.packageTotal)}.`, tone: "error" });
    }
  };

  const s = card.stats;
  const v = card.valuation;
  const tier = getCreatorTier(s.followers);
  const health = getEngagementHealth(s.engagementRate);

  return (
    <main className="mv-page min-h-screen bg-[#F3EFE7] text-[#211B14] selection:bg-[#E8A33D]/30">
      {/* Top Navigation */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-3.5">
          <a
            href="/"
            className="text-2xl font-semibold tracking-tight text-[#211B14] transition-opacity hover:opacity-80"
            style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}
          >
            Rava
          </a>
          <span className="h-4 w-px bg-[#211B14]/15" aria-hidden="true" />
          <span className="hidden text-xs font-medium tracking-wide text-[#7A6C5D] sm:inline">
            Creator Valuation
          </span>
        </div>

        <nav className="flex items-center gap-5 text-sm">
          <a
            href="/forbrands"
            className="hidden text-[#5C5145] transition-colors hover:text-[#211B14] sm:inline"
          >
            For brands
          </a>
          <a
            href={APP_URL}
            className="rounded-full bg-[#211B14] px-5 py-2.5 text-xs font-semibold tracking-wide text-[#F3EFE7] transition-all hover:-translate-y-0.5 hover:bg-[#0B0F17]"
          >
            Open app
          </a>
        </nav>
      </header>

      {/* Main Split Studio */}
      <section className="mx-auto grid max-w-6xl items-start gap-12 px-6 pb-20 pt-6 lg:grid-cols-12 lg:gap-10 lg:pt-10">
        {/* Left Column — Input & Controls */}
        <div className="lg:col-span-5 lg:pt-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#211B14]/10 bg-[#FBF7F0] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7A6C5D]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E8A33D]" />
            Free · No Signup · India Benchmarks
          </div>

          <h1
            className="mt-6 text-[2.75rem] font-medium leading-[1.02] tracking-[-0.02em] text-[#1A1510] sm:text-[3.4rem]"
            style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}
          >
            Know what your Instagram <em className="italic text-[#B97A1B]">is worth.</em>
          </h1>

          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#5C5145]">
            Drop any public <span className="font-medium text-[#211B14]">@handle</span> for an instant
            creator valuation and brand rate card. Connect Instagram for verified views and engagement.
          </p>

          {/* Elevated Handle Input */}
          <form onSubmit={lookup} className="mt-8">
            <div className="group flex items-center gap-2 rounded-2xl border border-[#211B14]/15 bg-white p-2 pl-4 shadow-[0_10px_30px_-12px_rgba(33,27,20,0.12)] transition-all focus-within:border-[#211B14]/45 focus-within:shadow-[0_14px_36px_-12px_rgba(33,27,20,0.18)]">
              <span className="text-lg font-medium text-[#9A8B7A]" aria-hidden="true">
                @
              </span>
              <input
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="yourhandle"
                aria-label="Instagram handle"
                autoCapitalize="none"
                autoCorrect="off"
                className="min-w-0 flex-1 bg-transparent text-[15px] font-medium text-[#211B14] placeholder:text-[#A39686] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!!busy}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#0B0F17] px-5 py-3 text-xs font-semibold tracking-wide text-[#F5F1E8] transition-all hover:bg-[#211B14] disabled:cursor-wait disabled:opacity-60"
              >
                {busy === "Analyzing profile…" || busy === "Reading @handle…" ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#F5F1E8]/30 border-t-[#F5F1E8]" />
                    Reading
                  </>
                ) : (
                  <>
                    Calculate
                    <span aria-hidden="true">→</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3 text-xs text-[#8E8070]">
            <span className="h-px flex-1 bg-[#211B14]/10" />
            <span>or connect directly</span>
            <span className="h-px flex-1 bg-[#211B14]/10" />
          </div>

          {/* Instagram OAuth Button */}
          <button
            type="button"
            onClick={connect}
            disabled={!!busy}
            className="flex w-full items-center justify-between rounded-2xl border border-[#211B14]/15 bg-[#FBF7F0] px-4 py-3.5 text-left transition-all hover:border-[#211B14]/35 hover:bg-white disabled:cursor-wait disabled:opacity-60"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#211B14]/5 text-[#211B14]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </span>
              <span>
                <span className="block text-sm font-semibold text-[#211B14]">
                  {busy && busy !== "Analyzing profile…" && busy !== "Reading @handle…"
                    ? busy
                    : "Connect Instagram"}
                </span>
                <span className="block text-[11px] text-[#7A6C5D]">
                  Read-only private insights · Never stores password
                </span>
              </span>
            </span>
            <span className="rounded-full bg-[#211B14]/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#5C5145]">
              {loginConfigured === false ? "Soon" : "Exact"}
            </span>
          </button>

          {/* Notice / Error Banner */}
          {notice && (
            <div
              role="status"
              className={`mt-5 flex items-start gap-3 rounded-2xl border p-4 text-xs leading-relaxed ${
                notice.tone === "success"
                  ? "border-[#211B14]/15 bg-white text-[#211B14]"
                  : "border-[#E8A33D]/45 bg-[#FDF7EC] text-[#5C3D12]"
              }`}
            >
              <span className="mt-0.5 shrink-0 text-sm" aria-hidden="true">
                {notice.tone === "success" ? "✓" : "!"}
              </span>
              <div className="flex-1">
                <p>{notice.text}</p>
                {notice.tone === "error" && !card.sample && (
                  <button
                    type="button"
                    onClick={() => selectPreset("fashion")}
                    className="mt-2 font-semibold text-[#211B14] underline underline-offset-4 hover:opacity-75"
                  >
                    View sample benchmark card →
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss notice"
                className="text-[#8E8070] hover:text-[#211B14]"
              >
                ✕
              </button>
            </div>
          )}

          {/* Interactive Benchmark Presets */}
          <div className="mt-8 border-t border-[#211B14]/10 pt-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A7A63]">
              Explore India Creator Benchmarks
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(["micro", "fashion", "macro"] as const).map((key) => {
                const active = activePreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectPreset(key)}
                    className={`rounded-full px-3.5 py-2 text-xs font-medium transition-all ${
                      active
                        ? "bg-[#211B14] text-[#F3EFE7] shadow-sm"
                        : "border border-[#211B14]/15 bg-[#FBF7F0] text-[#5C5145] hover:border-[#211B14]/35 hover:text-[#211B14]"
                    }`}
                  >
                    {SAMPLES[key].label}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-[#8A7A63]">
              Public @handle lookups estimate views from follower &amp; post velocity.
              {discoveryConfigured ? " Meta Business Discovery active." : ""}
            </p>
          </div>
        </div>

        {/* Right Column — Obsidian Valuation Pass */}
        <div ref={cardRef} className="lg:col-span-7" aria-live="polite">
          <div className="mv-pass relative overflow-hidden rounded-[30px] bg-[#0B0F17] p-6 text-[#F5F1E8] ring-1 ring-white/10 shadow-[0_36px_90px_-20px_rgba(11,15,23,0.48)] sm:p-8">
            {/* Subtle ambient lighting */}
            <div
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
              style={{ background: "radial-gradient(circle, #E8A33D 0%, transparent 70%)" }}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full opacity-10 blur-3xl"
              style={{ background: "radial-gradient(circle, #C8F542 0%, transparent 70%)" }}
              aria-hidden="true"
            />

            {/* Card Top Status Strip */}
            <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
              <div className="flex items-center gap-3.5">
                {s.profilePictureUrl ? (
                  <img
                    src={s.profilePictureUrl}
                    alt=""
                    width={48}
                    height={48}
                    className="h-12 w-12 rounded-full object-cover ring-2 ring-[#E8A33D]/50"
                  />
                ) : (
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#232C3D] to-[#131926] text-lg font-semibold text-[#E8A33D] ring-1 ring-white/15"
                    style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}
                  >
                    {(s.username[0] || "R").toUpperCase()}
                  </span>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <strong className="text-base font-semibold tracking-tight text-[#FAF6EE] sm:text-lg">
                      @{s.username}
                    </strong>
                    {s.source === "instagram_login" && !card.sample && (
                      <span
                        title="Verified via Instagram login"
                        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#C8F542] text-[10px] font-bold text-[#0B0F17]"
                      >
                        ✓
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] tracking-wide text-[#9CA3AF]">
                    {card.sample
                      ? "Interactive sample benchmark"
                      : s.source === "instagram_login"
                        ? "Verified via Instagram insights"
                        : "Public profile estimate"}
                    {s.viewsEstimated ? " · views estimated" : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {card.sample && (
                  <span className="rounded-full border border-[#E8A33D]/35 bg-[#E8A33D]/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E8A33D]">
                    Sample
                  </span>
                )}
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C8F542]">
                  {tier.label} · {tier.percentile}
                </span>
              </div>
            </div>

            {/* Hero Valuation Figure */}
            <div className="relative pt-7">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#E8A33D]">
                    Estimated Account Worth
                  </p>
                  <p
                    key={s.username}
                    className="mv-number mt-2 text-[3.4rem] font-medium leading-[0.94] tracking-[-0.02em] text-[#FAF6EE] tabular-nums sm:text-[4.5rem]"
                    style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}
                  >
                    {compactInr(v.accountWorth)}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9CA3AF]">
                    Monthly Potential
                  </p>
                  <p className="mt-0.5 text-xl font-semibold text-[#FAF6EE] tabular-nums">
                    {inr(v.monthlyPotential)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                    {v.saleMultiplier}× annual asset multiple
                  </p>
                </div>
              </div>

              <p className="mt-3 text-xs text-[#9CA3AF]">
                Based on {v.monthlyAssumption} · Annualized {compactInr(v.annualPotential)}
              </p>
            </div>

            {/* Recommended Brand Rates — 3 Bento Tiles */}
            <div className="relative mt-7">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9CA3AF]">
                  Recommended Brand Rates
                </p>
                <span className="text-xs text-[#9CA3AF]">
                  Full drop bundle:{" "}
                  <strong className="font-semibold text-[#FAF6EE] tabular-nums">
                    {inr(v.packageTotal)}
                  </strong>
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-3">
                <div className="rounded-2xl border border-[#C8F542]/25 bg-white/[0.04] p-4 transition-colors hover:bg-white/[0.07]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9CA3AF]">
                      1 Reel
                    </span>
                    <span className="h-2 w-2 rounded-full bg-[#C8F542]" />
                  </div>
                  <p
                    className="mt-3 text-xl font-medium text-[#FAF6EE] tabular-nums sm:text-2xl"
                    style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}
                  >
                    {inr(v.perReel)}
                  </p>
                  <p className="mt-1 text-[10px] text-[#C8F542]/90">Highest ROI</p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:bg-white/[0.06]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9CA3AF]">
                      1 Post
                    </span>
                    <span className="h-2 w-2 rounded-full bg-[#E8A33D]" />
                  </div>
                  <p
                    className="mt-3 text-xl font-medium text-[#FAF6EE] tabular-nums sm:text-2xl"
                    style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}
                  >
                    {inr(v.perPost)}
                  </p>
                  <p className="mt-1 text-[10px] text-[#9CA3AF]">Carousel / Static</p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:bg-white/[0.06]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9CA3AF]">
                      1 Story
                    </span>
                    <span className="h-2 w-2 rounded-full bg-white/40" />
                  </div>
                  <p
                    className="mt-3 text-xl font-medium text-[#FAF6EE] tabular-nums sm:text-2xl"
                    style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}
                  >
                    {inr(v.perStory)}
                  </p>
                  <p className="mt-1 text-[10px] text-[#9CA3AF]">With link sticker</p>
                </div>
              </div>
            </div>

            {/* Audience Metrics Grid + Engagement Health Meter */}
            <div className="relative mt-6 rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
              <div className="grid grid-cols-3 gap-x-4 gap-y-4 sm:grid-cols-6">
                {[
                  ["Followers", compact(s.followers)],
                  ["Engagement", pct(s.engagementRate)],
                  ["Avg Views", compact(s.avgViews)],
                  ["Avg Likes", compact(s.avgLikes)],
                  ["Comments", compact(s.avgComments)],
                  ["Posts", s.mediaCount ? compact(s.mediaCount) : "—"],
                ].map(([label, val]) => (
                  <div key={label}>
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A94A6]">
                      {label}
                    </span>
                    <strong className="mt-1 block text-base font-semibold text-[#FAF6EE] tabular-nums">
                      {val}
                    </strong>
                  </div>
                ))}
              </div>

              {/* Engagement Benchmark Bar */}
              <div className="mt-4 border-t border-white/10 pt-3.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#9CA3AF]">Engagement benchmark</span>
                  <span className="font-semibold" style={{ color: health.accent }}>
                    {pct(s.engagementRate)} · {health.label}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${health.fillPct}%`, backgroundColor: health.accent }}
                  />
                </div>
              </div>
            </div>

            {/* Action Dock */}
            <div className="relative mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  track("download");
                  downloadPng(card);
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#C8F542] px-5 py-3 text-xs font-semibold tracking-wide text-[#0B0F17] transition-transform hover:-translate-y-0.5 sm:flex-none"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Download Story PNG
              </button>

              <button
                type="button"
                onClick={share}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-3 text-xs font-semibold text-[#FAF6EE] transition-colors hover:bg-white/10"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="18" cy="5" r="3" />
                  <circle cx="6" cy="12" r="3" />
                  <circle cx="18" cy="19" r="3" />
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                </svg>
                Share
              </button>

              <button
                type="button"
                onClick={copyPitch}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-3 text-xs font-semibold text-[#FAF6EE] transition-colors hover:bg-white/10"
              >
                {copiedPitch ? "✓ Pitch copied" : "Copy brand pitch"}
              </button>

              {(s.source === "business_discovery" || s.source === "public_profile") && !card.sample && (
                <button
                  type="button"
                  onClick={connect}
                  className="inline-flex items-center justify-center rounded-full border border-[#E8A33D]/40 bg-[#E8A33D]/10 px-4 py-3 text-xs font-semibold text-[#E8A33D] transition-colors hover:bg-[#E8A33D]/20"
                >
                  Verify exact insights
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Conversion Banner — Turn Rate Card into Paid Deals */}
      <section className="mx-auto max-w-6xl px-6 pb-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[28px] border border-[#E3D7C3] bg-[#FBF7F0] p-7 sm:p-9 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8A7A63]">
              Turn your card into revenue
            </p>
            <h2
              className="mt-2 text-2xl font-medium text-[#1A1510] sm:text-3xl"
              style={{ fontFamily: "var(--font-bodoni), Georgia, serif" }}
            >
              Get matched with brands that pay your actual rate.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5C5145]">
              Free for creators. Brands discover you by niche &amp; engagement, briefs arrive in one
              place, and every payout is escrowed before you shoot.
            </p>
          </div>
          <a
            href={`${APP_URL}/?utm_source=myvalue&utm_medium=cta&ref=${encodeURIComponent(s.username)}&intent=creator`}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#211B14] px-7 py-3.5 text-sm font-semibold text-[#F3EFE7] transition-transform hover:-translate-y-0.5 hover:bg-[#0B0F17]"
          >
            Get brand matches
            <span aria-hidden="true">→</span>
          </a>
        </div>
      </section>

      {/* Transparent Methodology Strip */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="border-t border-[#211B14]/10 pt-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8A7A63]">
            How Rava calculates your worth
          </p>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            <div>
              <p className="text-xs font-semibold text-[#B97A1B]">01 · View-Weighted Slabs</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5C5145]">
                Reel pricing is anchored to median per-view campaign rates across Indian fashion,
                beauty, and lifestyle brands—not vanity follower counts alone.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#B97A1B]">02 · Engagement Multiplier</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5C5145]">
                Creators whose likes, comments, and save velocity outperform peers in their follower
                tier earn an upward rate modifier automatically.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#B97A1B]">03 · Creator Asset Valuation</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5C5145]">
                Estimated account worth reflects 12 months of sustainable brand-deal capacity (4
                reels, 4 posts, 8 stories/mo) valued at a 1.5× media multiple.
              </p>
            </div>
          </div>
          <p className="mt-8 text-xs leading-relaxed text-[#8A7A63]">
            Estimate only, based on India creator-rate benchmarks. Actual brand deal pricing varies by
            category exclusivity, usage rights, and seasonal demand.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#211B14]/10 bg-[#EDE7DC]/50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-7 text-xs text-[#7A6C5D]">
          <div className="flex items-center gap-5">
            <a href="/privacy" className="font-medium text-[#211B14] hover:underline">
              Privacy
            </a>
            <a href="/terms" className="font-medium text-[#211B14] hover:underline">
              Terms
            </a>
            <a href="/forbrands" className="font-medium text-[#211B14] hover:underline">
              For brands
            </a>
          </div>
          <span>Estimates by Rava · rava.one/myvalue</span>
        </div>
      </footer>
    </main>
  );
}
