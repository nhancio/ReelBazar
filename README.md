# Rava — Influencer & Brand Super App

Rava is a two-sided platform where **influencers** run their creator business and **brands** launch
activations and product campaigns, with **Conductor** — one proactive AI agent that shares a unified
memory across web, WhatsApp and LinkedIn.

## Two personas, one login

- **Influencer space** (`/influencer`): connect Instagram / X / LinkedIn, discover brand deals,
  track earnings and request payouts, keep a compliance vault (tax IDs, contracts, #ad disclosures),
  and let Conductor automate follow-ups.
- **Brand space** (`/brand`): create the brand profile, launch campaigns (activations and product
  launches), invite creators, review deliverables, approve and pay.

Role is stored on the user document (`role: "influencer" | "brand"`); legacy accounts with
`persona: "Brand"` are treated as brands.

## Conductor

One agent core (`backend/server/src/conductor/`) used by every surface:

- `llm.ts` — Gemini adapter (REST, no SDK).
- `memory.ts` — per-user facts in `conductorMemory`, injected into every turn.
- `tools.ts` — tool registry; consequential tools become approval requests, never direct actions.
- `agent.ts` — the loop: context → model → read-only tools inline → propose consequential actions.
- `triggers.ts` + `scheduler.ts` — proactive checks (deadlines, matching campaigns, compliance
  expiry) that file actions into the approval inbox, idempotent across restarts.
- Channels: web chat (`/api/v1/conductor/*`) and WhatsApp (`/api/v1/whatsapp/webhook`), plus a
  dev-only simulator (`POST /api/v1/whatsapp/simulate`).

## Tech Stack

- **Monorepo**: Turborepo + npm workspaces
- **Backend**: Node.js + Express + Firebase Admin (Firestore, Storage, Auth)
- **Web app**: React + Vite + Tailwind (PWA)
- **Landing page**: Next.js
- **Mobile**: Expo (`apps/app`)
- **Database/Storage/Auth**: Firebase (project `reelbaazar`)
- **Payments**: Razorpay (+ RazorpayX payouts)
- **Agent**: Google Gemini

## Project Structure

```
Rava/
├── apps/
│   ├── web-app/          # PWA: persona spaces + Conductor
│   ├── landing-page/     # Marketing site
│   └── app/              # Expo mobile app
├── packages/
│   ├── ui/               # Design tokens + shared components
│   ├── config/           # Shared types (domain model) + Firebase config
│   └── api/              # fetch-based API client
├── backend/
│   └── server/           # Express + Firebase Admin + Conductor
└── docs/superpowers/     # Specs and implementation plans
```

## Setup

```bash
npm install

# Backend env
cp backend/server/.env.example backend/server/.env
# Firebase Admin credentials + GEMINI_API_KEY + TOKEN_ENCRYPTION_KEY

# Web app env
cp apps/web-app/.env.example apps/web-app/.env
```

## Run

| Command | Description |
|---|---|
| `npm run dev` | Start all apps |
| `npm run dev:backend` | Backend on :4000 |
| `npm run dev:web` | Web app on :3000 |
| `npm run dev:landing` | Landing on :3001 |

## Test

```bash
cd backend/server && npm test        # node:test via tsx
cd apps/web-app && npm run build      # typecheck + production build
cd apps/landing-page && npm run build
```

## Key API Surfaces (`/api/v1`)

- `auth`, `users`, `brands`, `campaigns`, `deals`, `ledger`, `compliance`, `social`
- `conductor` (chat, threads, actions approve/reject)
- `whatsapp` (webhook + dev simulator)
- legacy: `reels`, `products`, `orders`, `payouts`, `instagram`

## Env Vars

See `backend/server/.env.example` for the full list: Firebase Admin, Gemini, WhatsApp Cloud API,
X/LinkedIn OAuth apps, Razorpay/RazorpayX, Resend email, token encryption and the Conductor
scheduler. Everything external runs behind a simulator until its credentials exist.
