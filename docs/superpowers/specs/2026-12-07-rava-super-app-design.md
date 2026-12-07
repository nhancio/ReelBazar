# Rava Super-App for Influencers & Brands — Design Spec

Date: 2026-12-07
Status: Approved (foundation slice)
Product: **Rava** (platform) + **Conductor** (agent)

## 1. Vision

Rava becomes an influencer-brand management super-app: one platform where

- **Influencers** connect their social accounts, discover brand deals, get paid
  faster, stay compliant, and let Conductor automate the busywork.
- **Brands** launch activations and product launches, discover creators, run
  outreach, review deliverables, pay creators, and measure results.

Conductor is the same agent on every surface: web chat, WhatsApp, and later
LinkedIn. It has a unified memory layer per user, acts proactively (not just
reactively), and always keeps a human approval step before consequential
actions.

The market gap: Instagram agencies are human-driven and inefficient. Rava wins
with a top-class UI plus an agent that actually does the work.

## 2. Personas & Auth

- One Firebase identity, `users.role: "influencer" | "brand"`.
- One login screen; role picked at onboarding, fixed per account (changeable
  only by re-onboarding).
- Brands additionally get an org profile: `brands/{brandId}` plus
  `brandMembers/{uid}` (role within org: owner | manager).
- Separate UI spaces per persona, distinct visual identity.

## 3. Stack (kept)

- Monorepo: npm workspaces + Turborepo.
- `apps/web-app` — React 18 + Vite + Tailwind (persona spaces + Conductor chat).
- `apps/landing-page` — Next.js marketing site.
- `apps/app` — Expo mobile app (the RN CLI app retires).
- `backend/server` — Express + Firebase Admin (Firestore, Storage, Auth).
- `packages/ui`, `packages/config`, `packages/api` shared packages.
- Firebase project: `reelbaazar` (existing, reused).
- Payments: Razorpay (existing keys).
- LLM: Google Gemini via API key.
- WhatsApp: Meta WhatsApp Cloud API + local simulator.

## 4. Data Model (Firestore)

Existing kept collections: `users`.

New:

```
brands/{brandId}                  → { name, logoUrl, industry, website, about, ownerUid, createdAt }
brandMembers/{brandId}_{uid}       → { brandId, uid, orgRole: "owner"|"manager" }
socialAccounts/{uid}_{platform}   → { platform: "instagram"|"x"|"linkedin", handle, displayName,
                                      avatarUrl, followers, engagementRate, avgViews,
                                      valuation (INR), accessTokenEnc, refreshTokenEnc,
                                      connectedVia: "oauth"|"manual", statsUpdatedAt }
campaigns/{campaignId}            → { brandId, title, brief, type: "activation"|"product_launch",
                                      budgetInr, deliverables[], startDate, endDate,
                                      niches[], platforms[], status: "draft"|"live"|"paused"|"closed" }
deals/{dealId}                    → { campaignId, brandId, influencerUid, stage:
                                      "invited"|"negotiating"|"accepted"|"in_progress"|
                                      "submitted"|"approved"|"paid"|"declined",
                                      amountInr, deliverables[], deadline, notes, updatedAt }
ledger/{entryId}                  → { uid, dealId?, type: "earning"|"payout"|"fee",
                                      amountInr, state: "pending"|"available"|"paid",
                                      razorpayRef?, createdAt }
complianceDocs/{docId}            → { uid, kind: "tax_id"|"contract"|"disclosure"|"other",
                                      title, fileUrl?, status: "missing"|"submitted"|"verified",
                                      expiresAt? }
conductorMemory/{uid}/facts/{id}   → { key, value, source: "chat"|"inferred"|"action",
                                      confidence, updatedAt }
conductorThreads/{threadId}       → { uid, channel: "web"|"whatsapp", createdAt, lastMessageAt }
conductorMessages/{threadId}/...  → { role: "user"|"assistant"|"tool", content, toolCalls?, at }
conductorActions/{actionId}       → { uid, kind, payload, status: "proposed"|"approved"|
                                      "executed"|"rejected"|"failed", result?, createdAt }
whatsappLinks/{phoneNumber}       → { uid, verifiedAt }
```

## 5. Conductor

### Core (backend/server/src/conductor/)

- `llm.ts` — single Gemini adapter (model, generate with tools).
- `memory.ts` — read/write `conductorMemory` facts; context assembly injects
  relevant facts into every turn.
- `tools.ts` — tool registry with JSON schemas and handlers.
- `agent.ts` — the agent loop: assemble context (user, role, channel, thread,
  memory, tool results) → call LLM → execute read-only tools directly →
  consequential tools become proposed `conductorActions` awaiting approval.
- `channels/web.ts`, `channels/whatsapp.ts` — thin adapters over the same agent.

### Tools (v1)

Read-only: `get_my_profile`, `get_my_deals`, `get_my_payouts`,
`get_my_social_stats`, `search_brands`, `find_creators`, `get_campaign`,
`get_compliance_status`.
Consequential (approval required): `link_social_account`,
`draft_outreach_email`, `send_email`, `create_campaign`, `update_deal_stage`,
`add_compliance_doc`, `request_payout`.

### Proactivity

- **Triggers layer** (`conductor/triggers.ts` + Express scheduler for v1):
  - New live campaign matching influencer niche → propose deal + draft pitch.
  - Brand campaign launched → propose ranked creator shortlist.
  - Deadline approaching → remind + draft deliverable follow-up.
  - Compliance doc expiring/missing → nudge.
  - Payout available → summary.
  - Unanswered outreach > N days → propose follow-up.
- Every proactive output lands in the **approval inbox** (`conductorActions`
  with `proposed`) surfaced in the UI; the user approves, edits, or rejects.
- Scheduler: `node-cron`-style interval in Express backed by Firestore queries;
  idempotency via action keys so restarts do not duplicate proposals.

### Channels

- Web: chat panel in both persona spaces + approval inbox.
- WhatsApp: `GET /webhook/whatsapp` verification handshake; `POST` message
  handler → Conductor with `channel: "whatsapp"`; identity linked by phone
  number (`whatsappLinks`). Local simulator (`backend/server/src/whatsapp/simulator.ts`
  + dev CLI route) lets tests run without Meta credentials.

## 6. Social Connectors (Instagram, X, LinkedIn)

- `connectors/` interface: `authorizeUrl`, `exchangeCode`, `fetchStats`,
  `refresh`.
- Instagram: reuse the existing Meta plumbing (`routes/instagram.ts`,
  `instagramPublicProfile.ts`, `instagramValuation.ts`). Public fetch works
  now; OAuth via the existing Meta app.
- X: OAuth 2.0 PKCE.
- LinkedIn: OAuth 2.0 3-legged.
- Tokens encrypted at rest (AES-256-GCM with `TOKEN_ENCRYPTION_KEY`), never
  returned to clients.
- Without developer credentials each connector runs in a clearly labeled
  dev-simulator mode.

## 7. Payouts & Compliance

- Ledger is the source of truth (pending → available → paid).
- Razorpay payouts behind `PAYOUTS_ENABLED`; without keys, payout requests are
  recorded as `pending` with a simulator reference.
- Compliance vault: tax ID, contracts, #ad disclosure records with status and
  expiry; Conductor surfaces gaps.
- Money-moving endpoints require role checks, validation, idempotency, and
  audit entries. No escrow in v1.

## 8. UI / Design System

- `packages/ui` becomes the source of tokens (color, type, spacing, motion) and
  components.
- Influencer space: warm, personal, money-and-deals focused.
- Brand space: launch-room energy, campaign dashboards, creator cards.
- Distinct, non-template visual identity; accessible focus states and contrast.
- Conductor surfaces: chat panel, proactive cards, approval inbox.

## 9. Kept / Retired from Old Rava

Kept: Firebase auth + rules, Express structure, Instagram engine + valuation,
uploads/avatar, Razorpay plumbing, shared packages, reels as an optional
influencer content-portfolio view.
Retired: viewer shopping feed as a primary surface, the old
brand-influencer `collaborations` matching (superseded by campaigns/deals),
the RN CLI mobile app (Expo is the mobile surface).

## 10. Security

- Role middleware on every persona-specific route.
- Webhook signature verification for WhatsApp (when real credentials).
- Rate limits on agent, auth, and money routes.
- OAuth tokens encrypted; Firebase rules updated for new collections.
- No secrets in client bundles.

## 11. Testing

- Unit tests (existing `*.test.ts` pattern): valuation, ledger math, memory
  merge, tool schemas, encryption.
- Route tests: auth roles, campaigns, deals, conductor chat with a fake LLM,
  WhatsApp simulator.
- LLM and external platforms always faked in tests.

## 12. Credentials Needed Later (simulators meanwhile)

Gemini API key, X developer app, LinkedIn app, WhatsApp Meta app + phone
number, email-sending provider key. Firebase (`reelbaazar`), Razorpay and the
Meta Instagram app already exist.

## 13. Slices

1. **Foundation** (this spec): roles/auth, data model, Conductor core + memory
   + tools + triggers + approval inbox, WhatsApp channel + simulator, design
   system, persona spaces skeleton, landing refresh.
2. Influencer super app (deep deal discovery, payouts UX, compliance vault,
   automations).
3. Brand super app (activation builder, creator discovery, outreach pipeline,
   analytics).
4. Mobile app parity + LinkedIn channel.
