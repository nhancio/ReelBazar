"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { API_BASE_URL, LANDING_ORIGIN } from "../lib/config";
import RavaLogo from "./RavaLogo";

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
  if (pctVal >= 5) return { label: "Elite", fillPct: 94, accent: "#17BA85" };
  if (pctVal >= 3) return { label: "Strong", fillPct: 74, accent: "#17BA85" };
  if (pctVal >= 1.5) return { label: "Healthy", fillPct: 52, accent: "#17BA85" };
  return { label: "Developing", fillPct: 28, accent: "#F45C44" };
}

const SAMPLES: Record<"micro" | "fashion" | "macro", { label: string; data: CardData }> = {
  micro: {
    label: "Micro · 48K",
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
const SANS = "'Inter', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";
const APP_URL = LANDING_ORIGIN.replace(/^https?:\/\/(www\.)?/, "https://app.");

function barcodeBars(username: string, x: number, y: number, h: number): string {
  const bars: string[] = [];
  let cx = x;
  for (let i = 0; i < 42; i++) {
    const code = username.charCodeAt(i % Math.max(username.length, 1)) + i * 7;
    const w = 2 + (code % 4);
    if (i % 3 !== 1) {
      bars.push(`<rect x="${cx}" y="${y}" width="${w}" height="${h}" fill="rgba(255,255,255,0.35)" rx="1"/>`);
    }
    cx += w + 3 + (code % 4);
  }
  return bars.join("");
}

/** Unified Rava Obsidian (1080x1920) Story PNG card matching rava.one & app.rava.one. */
export function cardSvg(card: CardData): string {
  const { stats: s, valuation: v } = card;
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const W = 1080;
  const H = 1920;
  const M = 76;
  const bg = "#111111";
  const surface = "#181818";
  const white = "#FFFFFF";
  const muted = "#999999";
  const emerald = "#17BA85";
  const handle = `@${s.username}`;
  const tier = getCreatorTier(s.followers);
  const handleSize = Math.max(40, Math.min(64, (W - 2 * M - 120) / (handle.length * 0.56)));
  const worthText = compactInr(v.accountWorth);
  const worthSize = Math.min(176, (W - 2 * M - 120) / (worthText.length * 0.56));

  const rateCards: Array<[string, number, string]> = [
    ["1 REEL", v.perReel, emerald],
    ["1 POST", v.perPost, white],
    ["1 STORY", v.perStory, muted],
  ];

  const cardW = (W - 2 * M - 88 - 40) / 3;
  const rateSvg = rateCards
    .map(([label, price, accent], i) => {
      const rx = M + 44 + i * (cardW + 20);
      const ry = 1015;
      return `<rect x="${rx}" y="${ry}" width="${cardW}" height="196" rx="20" fill="${surface}" stroke="#262626" stroke-width="1.5"/>
<circle cx="${rx + 28}" cy="${ry + 44}" r="6" fill="${accent}"/>
<text x="${rx + 46}" y="${ry + 51}" font-family="${SANS}" font-size="22" font-weight="600" letter-spacing="3" fill="${muted}">${label}</text>
<text x="${rx + 28}" y="${ry + 148}" font-family="${SANS}" font-size="44" font-weight="600" fill="${white}">${esc(inr(price))}</text>`;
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
      return `<text x="${sx}" y="1330" font-family="${SANS}" font-size="20" font-weight="600" letter-spacing="2.5" fill="${muted}">${k}</text>
<text x="${sx}" y="1392" font-family="${SANS}" font-size="40" font-weight="600" fill="${white}">${esc(val)}</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${bg}"/>
<rect x="${M}" y="${M}" width="${W - 2 * M}" height="${H - 2 * M}" rx="36" fill="#141414" stroke="#242424" stroke-width="1.5"/>
<rect x="${M + 44}" y="${M + 46}" width="54" height="54" rx="14" fill="#FFFFFF"/>
<text x="${M + 71}" y="${M + 86}" text-anchor="middle" font-family="${SANS}" font-size="36" font-weight="700" fill="#111111">R</text>
<circle cx="${M + 88}" cy="${M + 58}" r="5" fill="${emerald}"/>
<text x="${M + 118}" y="${M + 86}" font-family="${SANS}" font-size="40" font-weight="600" letter-spacing="-1" fill="${white}">Rava</text>
<rect x="${W - M - 310}" y="${M + 48}" width="266" height="50" rx="25" fill="rgba(23,186,133,0.14)" stroke="rgba(23,186,133,0.35)" stroke-width="1"/>
<text x="${W - M - 177}" y="${M + 80}" text-anchor="middle" font-family="${SANS}" font-size="19" font-weight="600" letter-spacing="2.5" fill="${emerald}">${esc(tier.label.toUpperCase())}</text>
<line x1="${M + 44}" y1="${M + 144}" x2="${W - M - 44}" y2="${M + 144}" stroke="#242424" stroke-width="1"/>
<text x="${M + 44}" y="${M + 266}" font-family="${SANS}" font-size="${handleSize}" font-weight="600" fill="${white}">${esc(handle)}</text>
<text x="${M + 44}" y="${M + 320}" font-family="${SANS}" font-size="23" letter-spacing="2" fill="${muted}">${tier.percentile.toUpperCase()} · ${s.source === "instagram_login" ? "VERIFIED INSTAGRAM INSIGHTS" : "PUBLIC PROFILE ESTIMATE"}</text>
<text x="${M + 44}" y="${M + 490}" font-family="${SANS}" font-size="23" font-weight="600" letter-spacing="5" fill="${emerald}">ESTIMATED ACCOUNT WORTH</text>
<text x="${M + 44}" y="${M + 670}" font-family="${SANS}" font-size="${worthSize}" font-weight="600" letter-spacing="-4" fill="${white}">${esc(worthText)}</text>
<text x="${M + 44}" y="${M + 740}" font-family="${SANS}" font-size="25" fill="${muted}">Monthly potential ${esc(inr(v.monthlyPotential))} · ${esc(v.monthlyAssumption)}</text>
<text x="${M + 44}" y="975" font-family="${SANS}" font-size="21" font-weight="600" letter-spacing="4" fill="${muted}">RECOMMENDED BRAND RATES</text>
<g>${rateSvg}</g>
<line x1="${M + 44}" y1="1266" x2="${W - M - 44}" y2="1266" stroke="#242424" stroke-width="1"/>
<g>${statSvg}</g>
<line x1="${M + 44}" y1="1450" x2="${W - M - 44}" y2="1450" stroke="#242424" stroke-width="1"/>
${barcodeBars(s.username, M + 44, 1545, 76)}
<text x="${M + 44}" y="1690" font-family="${SANS}" font-size="30" font-weight="600" fill="${white}">rava.one/myvalue</text>
<text x="${W - M - 44}" y="1690" text-anchor="end" font-family="${SANS}" font-size="22" font-weight="600" fill="${emerald}">GET YOUR CARD →</text>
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
                "Live Instagram login is being activated on the server. Explore the interactive creator benchmarks on the right."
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
            "Instagram OAuth is pending Meta app keys on the server. Explore the live benchmark presets on the right."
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
    <main className="min-h-screen bg-[#fafafa] text-[#171717]">
      {/* Unified Top Navigation (identical to rava.one & app.rava.one) */}
      <header className="sticky top-0 z-30 border-b border-[#eeeeee] bg-[#fafafa]/90 backdrop-blur-md">
        <nav className="mx-auto flex h-[68px] max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3.5">
            <a href="/" aria-label="Rava Home">
              <RavaLogo />
            </a>
            <span className="h-4 w-px bg-[#e5e5e5]" aria-hidden="true" />
            <span className="hidden text-[12px] font-medium text-[#777777] sm:inline">
              Creator Valuation
            </span>
          </div>

          <div className="flex items-center gap-5 text-[13px] font-medium text-[#555555]">
            <a href="/forbrands" className="hidden transition-colors hover:text-[#171717] sm:inline">
              For Brands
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

      {/* Main 2-Column Split Studio */}
      <section className="mx-auto grid max-w-6xl items-start gap-10 px-6 pb-16 pt-10 lg:grid-cols-12 lg:pt-12">
        {/* Left Column — Input & Controls */}
        <div className="lg:col-span-5 lg:pt-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#eeeeee] bg-white px-3.5 py-1.5 text-[11.5px] font-medium text-[#555555] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <span className="h-2 w-2 rounded-full bg-[#17ba85]" />
            Free · No Signup · India Benchmarks
          </div>

          <h1 className="mt-5 text-[36px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#171717] sm:text-[44px]">
            Know what your Instagram <span className="text-[#17ba85]">is worth.</span>
          </h1>

          <p className="mt-4 max-w-md text-[14.5px] leading-[1.6] text-[#666666]">
            Enter any public <strong className="font-medium text-[#171717]">@handle</strong> for an instant
            creator valuation and brand rate card, or connect Instagram for exact private insights.
          </p>

          {/* Elevated Handle Input */}
          <form onSubmit={lookup} className="mt-7">
            <div className="flex items-center gap-2 rounded-[12px] border border-[#dddddd] bg-white p-1.5 pl-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-all focus-within:border-[#111111]">
              <span className="text-[16px] font-medium text-[#888888]" aria-hidden="true">
                @
              </span>
              <input
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="yourhandle"
                aria-label="Instagram handle"
                autoCapitalize="none"
                autoCorrect="off"
                className="min-w-0 flex-1 bg-transparent text-[14px] font-medium text-[#171717] placeholder:text-[#999999] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!!busy}
                className="inline-flex h-[38px] shrink-0 items-center gap-2 rounded-[8px] bg-[#111111] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#2b2b2b] disabled:cursor-wait disabled:opacity-60"
              >
                {busy === "Analyzing profile…" || busy === "Reading @handle…" ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Reading
                  </>
                ) : (
                  <>
                    Calculate →
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Divider */}
          <div className="my-4 flex items-center gap-3 text-[12px] text-[#888888]">
            <span className="h-px flex-1 bg-[#eeeeee]" />
            <span>or connect directly</span>
            <span className="h-px flex-1 bg-[#eeeeee]" />
          </div>

          {/* Instagram OAuth Button */}
          <button
            type="button"
            onClick={connect}
            disabled={!!busy}
            className="flex w-full items-center justify-between rounded-[12px] border border-[#eeeeee] bg-white px-4 py-3 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-[#cccccc] disabled:cursor-wait disabled:opacity-60"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#f4f4f4] text-[#171717]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </span>
              <span>
                <span className="block text-[13.5px] font-medium text-[#171717]">
                  {busy && busy !== "Analyzing profile…" && busy !== "Reading @handle…"
                    ? busy
                    : "Connect Instagram"}
                </span>
                <span className="block text-[11.5px] text-[#888888]">
                  Read-only insights · Never stores password
                </span>
              </span>
            </span>
            <span className="rounded-full bg-[#17ba85]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#17ba85]">
              {loginConfigured === false ? "Soon" : "Exact"}
            </span>
          </button>

          {/* Notice Banner */}
          {notice && (
            <div
              role="status"
              className={`mt-4 flex items-start gap-3 rounded-[10px] border p-3.5 text-[12.5px] leading-[18px] ${
                notice.tone === "success"
                  ? "border-[#17ba85]/30 bg-[#17ba85]/5 text-[#171717]"
                  : "border-[#f45c44]/30 bg-[#f45c44]/5 text-[#b93824]"
              }`}
            >
              <span className="mt-0.5 shrink-0 font-semibold" aria-hidden="true">
                {notice.tone === "success" ? "✓" : "!"}
              </span>
              <p className="flex-1">{notice.text}</p>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss notice"
                className="text-[#888888] hover:text-[#171717]"
              >
                ✕
              </button>
            </div>
          )}

          {/* Interactive Benchmark Presets */}
          <div className="mt-7 border-t border-[#eeeeee] pt-5">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#888888]">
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
                    className={`rounded-[8px] px-3 py-1.5 text-[12px] font-medium transition-colors ${
                      active
                        ? "bg-[#111111] text-white"
                        : "border border-[#eeeeee] bg-white text-[#555555] hover:border-[#cccccc] hover:text-[#171717]"
                    }`}
                  >
                    {SAMPLES[key].label}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-[11.5px] text-[#888888]">
              Public @handle lookups estimate views from follower &amp; post velocity.
              {discoveryConfigured ? " Meta Business Discovery active." : ""}
            </p>
          </div>
        </div>

        {/* Right Column — Unified Obsidian Valuation Pass (#111111 + #17BA85) */}
        <div ref={cardRef} className="lg:col-span-7" aria-live="polite">
          <div className="mv-pass relative overflow-hidden rounded-[20px] border border-[#242424] bg-[#111111] p-6 text-white shadow-[0_28px_70px_-20px_rgba(17,17,17,0.45)] sm:p-8">
            {/* Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242424] pb-5">
              <div className="flex items-center gap-3.5">
                {s.profilePictureUrl ? (
                  <img
                    src={s.profilePictureUrl}
                    alt=""
                    width={46}
                    height={46}
                    className="h-11 w-11 rounded-full object-cover ring-1 ring-white/20"
                  />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1e1e1e] text-[15px] font-semibold text-white ring-1 ring-white/10">
                    {(s.username[0] || "R").toUpperCase()}
                  </span>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <strong className="text-[16px] font-semibold tracking-[-0.02em] text-white">
                      @{s.username}
                    </strong>
                    {s.source === "instagram_login" && !card.sample && (
                      <span
                        title="Verified via Instagram login"
                        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#17ba85] text-[10px] font-bold text-white"
                      >
                        ✓
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-[#999999]">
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
                  <span className="rounded-full border border-[#333333] bg-[#1a1a1a] px-2.5 py-1 text-[10.5px] font-medium text-[#aaaaaa]">
                    Sample
                  </span>
                )}
                <span className="rounded-full bg-[#17ba85]/15 px-3 py-1 text-[11px] font-semibold text-[#17ba85]">
                  {tier.label} · {tier.percentile}
                </span>
              </div>
            </div>

            {/* Hero Valuation Figure */}
            <div className="pt-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#17ba85]">
                    Estimated Account Worth
                  </p>
                  <p
                    key={s.username}
                    className="mv-number mt-2 text-[48px] font-semibold leading-none tracking-[-0.04em] text-white tabular-nums sm:text-[60px]"
                  >
                    {compactInr(v.accountWorth)}
                  </p>
                </div>

                <div className="rounded-[12px] border border-[#242424] bg-[#181818] px-4 py-3 text-right">
                  <p className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#888888]">
                    Monthly Potential
                  </p>
                  <p className="mt-0.5 text-[18px] font-semibold text-white tabular-nums">
                    {inr(v.monthlyPotential)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#888888]">
                    {v.saleMultiplier}× annual asset multiple
                  </p>
                </div>
              </div>

              <p className="mt-3 text-[12px] text-[#999999]">
                Based on {v.monthlyAssumption} · Annualized {compactInr(v.annualPotential)}
              </p>
            </div>

            {/* Recommended Brand Rates — 3 Tiles */}
            <div className="mt-6">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="font-semibold uppercase tracking-[0.14em] text-[#888888]">
                  Recommended Brand Rates
                </span>
                <span className="text-[#999999]">
                  Full drop bundle:{" "}
                  <strong className="font-semibold text-white tabular-nums">
                    {inr(v.packageTotal)}
                  </strong>
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-3">
                <div className="rounded-[12px] border border-[#17ba85]/35 bg-[#181818] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#999999]">
                      1 Reel
                    </span>
                    <span className="h-2 w-2 rounded-full bg-[#17ba85]" />
                  </div>
                  <p className="mt-2.5 text-[20px] font-semibold text-white tabular-nums sm:text-[22px]">
                    {inr(v.perReel)}
                  </p>
                  <p className="mt-1 text-[10.5px] text-[#17ba85]">Highest ROI</p>
                </div>

                <div className="rounded-[12px] border border-[#242424] bg-[#181818] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#999999]">
                      1 Post
                    </span>
                    <span className="h-2 w-2 rounded-full bg-white/50" />
                  </div>
                  <p className="mt-2.5 text-[20px] font-semibold text-white tabular-nums sm:text-[22px]">
                    {inr(v.perPost)}
                  </p>
                  <p className="mt-1 text-[10.5px] text-[#888888]">Carousel / Static</p>
                </div>

                <div className="rounded-[12px] border border-[#242424] bg-[#181818] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#999999]">
                      1 Story
                    </span>
                    <span className="h-2 w-2 rounded-full bg-white/25" />
                  </div>
                  <p className="mt-2.5 text-[20px] font-semibold text-white tabular-nums sm:text-[22px]">
                    {inr(v.perStory)}
                  </p>
                  <p className="mt-1 text-[10.5px] text-[#888888]">With link sticker</p>
                </div>
              </div>
            </div>

            {/* Audience Metrics + Engagement Meter */}
            <div className="mt-5 rounded-[12px] border border-[#242424] bg-[#161616] p-4 sm:p-5">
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
                    <span className="block text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#888888]">
                      {label}
                    </span>
                    <strong className="mt-1 block text-[15px] font-semibold text-white tabular-nums">
                      {val}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="mt-4 border-t border-[#242424] pt-3.5">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="text-[#999999]">Engagement benchmark</span>
                  <span className="font-semibold" style={{ color: health.accent }}>
                    {pct(s.engagementRate)} · {health.label}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#242424]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${health.fillPct}%`, backgroundColor: health.accent }}
                  />
                </div>
              </div>
            </div>

            {/* Action Dock */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  track("download");
                  downloadPng(card);
                }}
                className="inline-flex h-[38px] flex-1 items-center justify-center gap-2 rounded-[8px] bg-[#17ba85] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#14a374] sm:flex-none"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Download Story PNG
              </button>

              <button
                type="button"
                onClick={share}
                className="inline-flex h-[38px] items-center justify-center gap-2 rounded-[8px] border border-[#2a2a2a] bg-[#1a1a1a] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#242424]"
              >
                Share
              </button>

              <button
                type="button"
                onClick={copyPitch}
                className="inline-flex h-[38px] items-center justify-center gap-2 rounded-[8px] border border-[#2a2a2a] bg-[#1a1a1a] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#242424]"
              >
                {copiedPitch ? "✓ Pitch copied" : "Copy brand pitch"}
              </button>

              {(s.source === "business_discovery" || s.source === "public_profile") && !card.sample && (
                <button
                  type="button"
                  onClick={connect}
                  className="inline-flex h-[38px] items-center justify-center rounded-[8px] border border-[#17ba85]/40 bg-[#17ba85]/10 px-4 text-[13px] font-medium text-[#17ba85] transition-colors hover:bg-[#17ba85]/20"
                >
                  Verify exact insights
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Conversion Banner */}
      <section className="mx-auto max-w-6xl px-6 pb-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[16px] border border-[#eeeeee] bg-white p-7 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-8 md:flex-row md:items-center">
          <div className="max-w-xl">
            <span className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#17ba85]">
              Turn your card into revenue
            </span>
            <h2 className="mt-1.5 text-[24px] font-semibold tracking-[-0.025em] text-[#171717]">
              Get matched with brands that pay your actual rate.
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[#666666]">
              Free for creators. Manage deals, deliverables, compliance, and escrowed RazorpayX payouts inside Rava.
            </p>
          </div>
          <a
            href={`${APP_URL}/?utm_source=myvalue&utm_medium=cta&ref=${encodeURIComponent(s.username)}&intent=creator`}
            className="inline-flex h-[42px] shrink-0 items-center gap-2 rounded-[8px] bg-[#111111] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#2b2b2b]"
          >
            Get brand matches →
          </a>
        </div>
      </section>

      {/* Methodology */}
      <section className="mx-auto max-w-6xl px-6 pb-16">
        <div className="border-t border-[#eeeeee] pt-10">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#888888]">
            How Rava calculates your worth
          </p>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            <div className="rounded-[12px] border border-[#eeeeee] bg-white p-5">
              <p className="text-[12px] font-semibold text-[#17ba85]">01 · View-Weighted Slabs</p>
              <p className="mt-1.5 text-[13px] leading-[1.6] text-[#666666]">
                Reel pricing is anchored to median per-view campaign rates across Indian fashion, beauty, and lifestyle brands.
              </p>
            </div>
            <div className="rounded-[12px] border border-[#eeeeee] bg-white p-5">
              <p className="text-[12px] font-semibold text-[#17ba85]">02 · Engagement Multiplier</p>
              <p className="mt-1.5 text-[13px] leading-[1.6] text-[#666666]">
                Creators whose likes, comments, and save velocity outperform peers in their tier earn an upward rate modifier.
              </p>
            </div>
            <div className="rounded-[12px] border border-[#eeeeee] bg-white p-5">
              <p className="text-[12px] font-semibold text-[#17ba85]">03 · Creator Asset Valuation</p>
              <p className="mt-1.5 text-[13px] leading-[1.6] text-[#666666]">
                Account worth reflects 12 months of sustainable brand-deal capacity valued at a 1.5× media multiple.
              </p>
            </div>
          </div>
          <p className="mt-6 text-[12px] text-[#888888]">
            Estimate only, based on India creator-rate benchmarks. Actual brand deal pricing varies by exclusivity and usage rights.
          </p>
        </div>
      </section>

      {/* Unified Footer */}
      <footer className="border-t border-[#eeeeee] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-7 text-[12px] text-[#888888]">
          <RavaLogo size="sm" />
          <div className="flex items-center gap-5">
            <a href="/privacy" className="hover:text-[#171717]">Privacy</a>
            <a href="/terms" className="hover:text-[#171717]">Terms</a>
            <a href="/forbrands" className="hover:text-[#171717]">For Brands</a>
            <span className="text-[#aaaaaa]">rava.one/myvalue</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
