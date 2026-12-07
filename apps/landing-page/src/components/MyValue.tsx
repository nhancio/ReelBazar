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
interface CardData { stats: CreatorStats; valuation: Valuation; sample?: boolean }

const inr = (v: number) => "₹" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(v);
const compactInr = (v: number) =>
  v >= 1e7 ? `₹${(v / 1e7).toFixed(2).replace(/\.?0+$/, "")} Cr` : v >= 1e5 ? `₹${(v / 1e5).toFixed(1).replace(/\.0$/, "")}L` : inr(v);
const compact = (v: number) => new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(v);
const pct = (v: number) => `${(v * 100).toFixed(2)}%`;

/** Clearly-labelled demo data so the card can be previewed before Meta keys land. Never a real user. */
const SAMPLE: CardData = {
  sample: true,
  stats: {
    username: "sample.fashion.creator",
    name: "Sample Fashion Creator",
    followers: 248000, following: 412, mediaCount: 386,
    avgViews: 18500, avgLikes: 7200, avgComments: 480,
    engagementRate: 0.031, sampleSize: 25, viewsEstimated: false, source: "instagram_login",
  },
  valuation: {
    currency: "INR", perReel: 22500, perPost: 13500, perStory: 7500, packageTotal: 43500,
    monthlyPotential: 204000, monthlyAssumption: "4 reels · 4 posts · 8 stories a month",
    annualPotential: 2448000, saleMultiplier: 1.5, accountWorth: 3672000,
    engagementModifier: 0.94, estimated: false,
    formula: "Account worth ≈ (monthly brand-deal potential × 12) × 1.5",
  },
};

const SERIF = "Didot, 'Bodoni 72', 'Bodoni MT', Georgia, serif";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const APP_URL = LANDING_ORIGIN.replace(/^https?:\/\/(www\.)?/, "https://app.");

/** Decorative barcode from the handle — editorial print detail for the share card. */
function barcodeBars(username: string, x: number, y: number, h: number): string {
  const bars: string[] = [];
  let cx = x;
  for (let i = 0; i < 46; i++) {
    const code = username.charCodeAt(i % Math.max(username.length, 1)) + i * 7;
    const w = 2 + (code % 5);
    if (i % 3 !== 1) bars.push(`<rect x="${cx}" y="${y}" width="${w}" height="${h}" fill="#1a1114"/>`);
    cx += w + 3 + (code % 4);
  }
  return bars.join("");
}

/** Story-format (1080x1920) editorial cover, rendered to PNG for sharing. */
export function cardSvg(card: CardData): string {
  const { stats: s, valuation: v } = card;
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const W = 1080, H = 1920, M = 84;
  const ink = "#1a1114", pink = "#e11d6f", muted = "#6f6159", paper = "#f6efe6";
  const handle = `@${s.username}`;
  const handleSize = Math.max(44, Math.min(78, (W - 2 * M) / (handle.length * 0.54)));
  const worthSize = Math.min(180, (W - 2 * M) / (compactInr(v.accountWorth).length * 0.56));

  const rows: Array<[string, string, number]> = [
    ["LOOK 01", "Reel", v.perReel],
    ["LOOK 02", "Post", v.perPost],
    ["LOOK 03", "Story", v.perStory],
  ];
  const rowSvg = rows.map(([k, label, price], i) => {
    const y = 940 + i * 120;
    return `<text x="${M}" y="${y}" font-family="${SANS}" font-size="22" letter-spacing="5" fill="${pink}">${k}</text>
<text x="${M}" y="${y + 46}" font-family="${SERIF}" font-size="42" fill="${ink}">${label}</text>
<line x1="${M + 190}" y1="${y + 34}" x2="${W - M - 190}" y2="${y + 34}" stroke="${muted}" stroke-width="1" stroke-dasharray="1 7"/>
<text x="${W - M}" y="${y + 44}" text-anchor="end" font-family="${SERIF}" font-size="46" fill="${ink}">${esc(inr(price))}</text>
<line x1="${M}" y1="${y + 78}" x2="${W - M}" y2="${y + 78}" stroke="rgba(26,17,20,.18)" stroke-width="1"/>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${paper}"/>
<rect x="${M}" y="${M}" width="${W - 2 * M}" height="${H - 2 * M}" fill="none" stroke="rgba(26,17,20,.28)" stroke-width="1"/>
<text x="${M + 44}" y="${M + 82}" font-family="${SANS}" font-size="38" font-weight="700" letter-spacing="10" fill="${ink}">RAVA</text>
<text x="${W - M - 44}" y="${M + 78}" text-anchor="end" font-family="${SANS}" font-size="22" letter-spacing="4" fill="${muted}">THE VALUE ISSUE · N° 01</text>
<line x1="${M + 44}" y1="${M + 122}" x2="${W - M - 44}" y2="${M + 122}" stroke="${ink}" stroke-width="1"/>
<text x="${M + 44}" y="${M + 300}" font-family="${SERIF}" font-style="italic" font-size="${handleSize}" fill="${ink}">${esc(handle)}</text>
<text x="${M + 44}" y="${M + 352}" font-family="${SANS}" font-size="24" letter-spacing="3" fill="${muted}">${compact(s.followers)} FOLLOWERS · ${pct(s.engagementRate)} ENGAGEMENT${s.viewsEstimated ? " · VIEWS ESTIMATED" : ""}</text>
<line x1="${M + 44}" y1="${M + 410}" x2="${W - M - 44}" y2="${M + 410}" stroke="rgba(26,17,20,.18)" stroke-width="1"/>
<text x="${M + 44}" y="${M + 520}" font-family="${SANS}" font-size="24" font-weight="700" letter-spacing="7" fill="${pink}">ESTIMATED ACCOUNT WORTH</text>
<text x="${M + 44}" y="${M + 700}" font-family="${SERIF}" font-size="${worthSize}" fill="${ink}">${esc(compactInr(v.accountWorth))}</text>
<text x="${M + 44}" y="${M + 760}" font-family="${SERIF}" font-style="italic" font-size="26" fill="${muted}">${esc(v.formula)}</text>
<line x1="${M + 44}" y1="${M + 810}" x2="${W - M - 44}" y2="${M + 810}" stroke="${ink}" stroke-width="1"/>
<g>${rowSvg}</g>
<text x="${M}" y="1354" font-family="${SANS}" font-size="22" letter-spacing="5" fill="${pink}">MONTHLY POTENTIAL</text>
<text x="${M}" y="1408" font-family="${SERIF}" font-size="46" fill="${ink}">${esc(inr(v.monthlyPotential))}</text>
<text x="${W - M}" y="1400" text-anchor="end" font-family="${SERIF}" font-style="italic" font-size="26" fill="${muted}">${esc(v.monthlyAssumption)}</text>
<line x1="${M}" y1="1446" x2="${W - M}" y2="1446" stroke="rgba(26,17,20,.18)" stroke-width="1"/>
${barcodeBars(s.username, M, 1620, 88)}
<text x="${M}" y="1782" font-family="${SANS}" font-size="30" font-weight="700" letter-spacing="4" fill="${ink}">rava.one/myvalue</text>
<text x="${W - M}" y="1780" text-anchor="end" font-family="${SANS}" font-size="20" letter-spacing="2" fill="${muted}">ESTIMATE ONLY</text>
<text x="${M}" y="1824" font-family="${SANS}" font-size="20" letter-spacing="2" fill="${muted}">INDIA CREATOR-RATE BENCHMARKS · NOT A GUARANTEE OF EARNINGS OR SALE PRICE</text>
</svg>`;
}

function downloadPng(card: CardData) {
  const svg = cardSvg(card);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1920;
    c.getContext("2d")?.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    c.toBlob((b) => {
      if (!b) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b); a.download = `rava-${card.stats.username}-value.png`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, "image/png");
  };
  img.src = url;
}

export default function MyValue() {
  const [handle, setHandle] = useState("");
  const [card, setCard] = useState<CardData | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loginConfigured, setLoginConfigured] = useState<boolean | null>(null);
  const [discoveryConfigured, setDiscoveryConfigured] = useState<boolean | null>(null);
  const exchanging = useRef(false);

  const showError = (e: unknown) => setNotice(e instanceof Error ? e.message : "Something went wrong. Try again.");

  const fetchCard = useCallback(async (path: string, init?: RequestInit) => {
    const res = await fetch(`${API_BASE_URL}${path}`, init);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if ((data as { code?: string }).code === "META_NOT_CONFIGURED") {
        const serverMsg = (data as { error?: string }).error;
        throw new Error(
          path.startsWith("/instagram/lookup")
            ? (serverMsg || "Couldn’t read that @handle. It may be private, or Instagram blocked the lookup — try again shortly.")
            : (serverMsg || "Live Instagram login isn't switched on yet (Meta app keys pending on the server). Preview the sample card below — your real numbers will never be guessed."),
        );
      }
      throw new Error((data as { error?: string }).error || "Instagram didn't return that account. It may be private or not a Creator/Business account.");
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
    if (q.get("sample") && !card) { setCard(SAMPLE); return; }
    const code = q.get("code");
    if (q.get("error")) { setNotice("Instagram login was cancelled. You can still try a @handle lookup."); return; }
    if (!code || exchanging.current) {
      // Personalized links from DMs: /myvalue?handle=@creator opens their card directly.
      const prefill = q.get("handle")?.trim().replace(/^@/, "");
      if (prefill && !exchanging.current) {
        exchanging.current = true;
        setHandle(prefill);
        setBusy("Reading @handle…");
        fetchCard(`/instagram/lookup?username=${encodeURIComponent(prefill)}`)
          .then(setCard).catch(showError).finally(() => setBusy(null));
      }
      return;
    }
    exchanging.current = true;
    window.history.replaceState({}, "", window.location.pathname);
    setBusy("Connecting your Instagram…");
    fetchCard("/instagram/auth/exchange", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) })
      .then(setCard).catch(showError).finally(() => setBusy(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const username = handle.trim().replace(/^@/, "");
    if (!username) return;
    setBusy("Reading @handle…"); setNotice(null);
    try { setCard(await fetchCard(`/instagram/lookup?username=${encodeURIComponent(username)}`)); }
    catch (err) { showError(err); } finally { setBusy(null); }
  };

  const connect = async () => {
    setBusy("Opening Instagram…"); setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/instagram/auth/url`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || "Instagram login is not configured yet (Meta app keys pending on the server). Preview the sample card below.");
      window.location.href = data.url as string;
    } catch (err) { showError(err); setBusy(null); }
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
    if (!card) return;
    track("share");
    const text = `My Instagram is worth an estimated ${compactInr(card.valuation.accountWorth)} 🖤 1 reel ≈ ${inr(card.valuation.perReel)} · 1 post ≈ ${inr(card.valuation.perPost)} · 1 story ≈ ${inr(card.valuation.perStory)}. Check yours:`;
    const url = `${LANDING_ORIGIN}/myvalue?utm_source=share&utm_medium=value_card&ref=${encodeURIComponent(card.stats.username)}`;
    try {
      if (navigator.share) { await navigator.share({ title: "My Rava value card", text, url }); return; }
      throw new Error("no-share");
    } catch { try { await navigator.clipboard.writeText(`${text} ${url}`); setNotice("Share text copied — paste it anywhere."); } catch { setNotice("Copy this link: https://rava.one/myvalue"); } }
  };

  const copyPitch = async () => {
    if (!card) return;
    const s = card.stats, v = card.valuation;
    const pitch = `Hi [Brand] team,

I'm @${s.username} - I make fashion content for ${compact(s.followers)} followers (${pct(s.engagementRate)} engagement, ~${compact(s.avgViews)} avg views).

I'd love to make one reel for your next drop:
- 1 reel (15-30s) + 3 stories + link in bio for 7 days
- Package rate: ${inr(v.packageTotal)} (reel ${inr(v.perReel)} / post ${inr(v.perPost)} / story ${inr(v.perStory)})

My rate card: ${LANDING_ORIGIN}/myvalue?handle=${encodeURIComponent(s.username)}

If it's a fit, reply with the brief and I'll start this week.

@${s.username}`;
    try {
      await navigator.clipboard.writeText(pitch);
      setNotice("Brand pitch copied — paste it into your next brand email or DM.");
    } catch {
      setNotice(`Couldn't copy automatically. Your package rate is ${inr(v.packageTotal)}.`);
    }
  };

  const s = card?.stats, v = card?.valuation;

  return (
    <main className="myvalue">
      <header className="myvalue-top">
        <span className="myvalue-logo">Rava</span>
        <span className="myvalue-badge">Free · No signup</span>
      </header>

      <section className="myvalue-hero">
        <p className="myvalue-eyebrow">The Value Issue · N° 01</p>
        <h1>What is your Instagram <em>worth?</em></h1>
        <p className="myvalue-sub">Drop your @handle for an instant estimate from your public profile. Connect Instagram for the accurate card — private insights like views and engagement, never your password.</p>

        <form className="myvalue-form" onSubmit={lookup}>
          <span aria-hidden="true">@</span>
          <input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="yourhandle" aria-label="Instagram handle" autoCapitalize="none" autoCorrect="off" />
          <button type="submit" disabled={!!busy}>{busy === "Reading @handle…" ? "Reading…" : "Get my card"}</button>
        </form>

        <div className="myvalue-or"><span />or<span /></div>
        <button className="myvalue-connect" onClick={connect} disabled={!!busy}>
          {busy && busy !== "Reading @handle…" ? busy : "Connect Instagram for accurate numbers"}
        </button>
        <p className="myvalue-fine">
          @handle uses public Instagram profile stats (followers &amp; posts; views estimated). Connect is optional for accurate insights
          {loginConfigured === false ? " · Connect pending server keys" : ""}
          {discoveryConfigured === true ? " · Meta Discovery also available" : ""}
        </p>

        {notice && <p className="myvalue-notice" role="status">{notice} <button onClick={() => { setCard(SAMPLE); setNotice(null); }}>Preview a sample card →</button></p>}
        {!card && !notice && <button className="myvalue-sample" onClick={() => setCard(SAMPLE)}>Just curious? Preview a sample card →</button>}
      </section>

      {s && v && (
        <section className="myvalue-card" aria-live="polite">
          {card.sample && <p className="myvalue-sampletag">Sample card — demo numbers, not a real account</p>}
          <div className="myvalue-cardhead">
            {s.profilePictureUrl ? <img src={s.profilePictureUrl} alt="" width={56} height={56} /> : <span className="myvalue-avatar">{(s.username[0] || "R").toUpperCase()}</span>}
            <div>
              <strong>@{s.username}</strong>
              <span>
                {s.source === "instagram_login"
                  ? "Verified via Instagram login"
                  : s.source === "public_profile"
                    ? "Public profile · limited estimate"
                    : "Public data · limited estimate"}
                {s.viewsEstimated ? " · views estimated" : ""}
              </span>
            </div>
          </div>

          <p className="myvalue-worthlabel">Estimated account worth</p>
          <p className="myvalue-worth">{compactInr(v.accountWorth)}</p>
          <p className="myvalue-formula">{v.formula} · Monthly {inr(v.monthlyPotential)} ({v.monthlyAssumption})</p>

          <div className="myvalue-rates">
            <div><span>Look 01 · Reel</span><strong>{inr(v.perReel)}</strong></div>
            <div><span>Look 02 · Post</span><strong>{inr(v.perPost)}</strong></div>
            <div><span>Look 03 · Story</span><strong>{inr(v.perStory)}</strong></div>
          </div>

          <div className="myvalue-stats">
            <div><span>Followers</span><strong>{compact(s.followers)}</strong></div>
            <div><span>Engagement</span><strong>{pct(s.engagementRate)}</strong></div>
            <div><span>Avg views</span><strong>{compact(s.avgViews)}</strong></div>
            <div><span>Avg likes</span><strong>{compact(s.avgLikes)}</strong></div>
            <div><span>Avg comments</span><strong>{compact(s.avgComments)}</strong></div>
            <div><span>Posts</span><strong>{s.mediaCount ? compact(s.mediaCount) : "—"}</strong></div>
          </div>

          <div className="myvalue-actions">
            <button onClick={share}>Share my card</button>
            <button onClick={() => { if (card) { track("download"); downloadPng(card); } }}>Download story PNG</button>
            <button onClick={copyPitch}>Copy brand pitch</button>
            {(s.source === "business_discovery" || s.source === "public_profile") && (
              <button onClick={connect}>Connect for accurate numbers</button>
            )}
          </div>

          <div className="myvalue-next">
            <a href={`${APP_URL}/?utm_source=myvalue&utm_medium=cta&ref=${encodeURIComponent(s.username)}&intent=creator`}>
              Get brand matches →
            </a>
            <span>Free for creators. Brands come to you, and payouts are escrowed.</span>
          </div>
          <p className="myvalue-disclaimer">Estimate only, from India creator-rate benchmarks (per-view reel slabs, engagement vs similar-sized accounts). Not a guarantee of earnings or sale price.</p>
        </section>
      )}

      <footer className="myvalue-foot">
        <a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/forbrands">For brands</a><span>Estimates by Rava · rava.one/myvalue</span>
      </footer>
    </main>
  );
}
