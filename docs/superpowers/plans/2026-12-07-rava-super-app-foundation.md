# Rava Super-App Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform Rava into a two-persona influencer/brand management platform with Conductor, a proactive agent with unified memory that runs on web and WhatsApp.

**Architecture:** Keep the Turbo monorepo, Firebase (project `reelbaazar`), and Express. Add a role layer (`influencer` | `brand`), a management data model (brands, campaigns, deals, ledger, compliance, social accounts), and a Conductor service inside the Express backend: one Gemini adapter, one memory layer, one tool registry, one agent loop shared by every channel. The web app grows two persona spaces plus Conductor UI; WhatsApp arrives as a webhook with a local simulator.

**Tech Stack:** TypeScript, Express 4, Firebase Admin (Firestore/Auth/Storage), React 18 + Vite + Tailwind, Next.js landing, Expo mobile, Gemini REST API, Razorpay, Meta WhatsApp Cloud API, `node:test` + tsx for tests.

**Spec:** `docs/superpowers/specs/2026-12-07-rava-super-app-design.md`

## Global Constraints

- No new backend dependency for LLM, cron, or encryption: use `fetch`, `setInterval`, and `node:crypto`.
- All external services (Gemini, X, LinkedIn, WhatsApp, email, Razorpay payouts) behind injectable adapters or env-gated simulators; tests never hit the network.
- Secrets only in `backend/server/.env`; OAuth tokens encrypted with AES-256-GCM before Firestore.
- Every persona route goes through `authMiddleware` + `requireRole`.
- Money routes need validation, role checks, idempotency, and audit entries.
- Tests: `npx tsx --test src/<file>.test.ts` in `backend/server`; UI verified with `tsc` + `vite build`.

---

### Task 1: Shared domain types + test script

**Files:**
- Modify: `packages/config/index.ts` (append new types)
- Modify: `backend/server/package.json` (add `"test": "tsx --test src/**/*.test.ts"`)

**Interfaces:**
- Produces: `Role`, `SocialPlatform`, `Brand`, `Campaign`, `Deal`, `DealStage`, `LedgerEntry`, `ComplianceDoc`, `ConductorAction`, `ConductorChannel` exported from `@reelbazaar/config`.

- [ ] **Step 1: Append the domain model to `packages/config/index.ts`**

```ts
// ---- Super-app domain (Rava 2.0) ----

export type Role = 'influencer' | 'brand';
export type SocialPlatform = 'instagram' | 'x' | 'linkedin';
export type ConductorChannel = 'web' | 'whatsapp';

export interface Brand {
  id: string;
  name: string;
  logoUrl?: string | null;
  industry?: string | null;
  website?: string | null;
  about?: string | null;
  ownerUid: string;
  createdAt: string;
}

export type CampaignStatus = 'draft' | 'live' | 'paused' | 'closed';
export type CampaignType = 'activation' | 'product_launch';

export interface Campaign {
  id: string;
  brandId: string;
  title: string;
  brief: string;
  type: CampaignType;
  budgetInr: number;
  deliverables: string[];
  startDate?: string | null;
  endDate?: string | null;
  niches: string[];
  platforms: SocialPlatform[];
  status: CampaignStatus;
  createdAt: string;
}

export type DealStage =
  | 'invited' | 'negotiating' | 'accepted' | 'in_progress'
  | 'submitted' | 'approved' | 'paid' | 'declined';

export interface Deal {
  id: string;
  campaignId: string;
  brandId: string;
  influencerUid: string;
  stage: DealStage;
  amountInr: number;
  deliverables: string[];
  deadline?: string | null;
  notes?: string | null;
  updatedAt: string;
}

export type LedgerState = 'pending' | 'available' | 'paid';

export interface LedgerEntry {
  id: string;
  uid: string;
  dealId?: string | null;
  type: 'earning' | 'payout' | 'fee';
  amountInr: number;
  state: LedgerState;
  razorpayRef?: string | null;
  createdAt: string;
}

export type ComplianceKind = 'tax_id' | 'contract' | 'disclosure' | 'other';
export type ComplianceStatus = 'missing' | 'submitted' | 'verified';

export interface ComplianceDoc {
  id: string;
  uid: string;
  kind: ComplianceKind;
  title: string;
  fileUrl?: string | null;
  status: ComplianceStatus;
  expiresAt?: string | null;
}

export type ConductorActionStatus = 'proposed' | 'approved' | 'executed' | 'rejected' | 'failed';

export interface ConductorAction {
  id: string;
  uid: string;
  kind: string;
  payload: Record<string, unknown>;
  status: ConductorActionStatus;
  result?: unknown;
  createdAt: string;
}
```

- [ ] **Step 2: Add the test script** to `backend/server/package.json`

```json
"test": "tsx --test src/**/*.test.ts"
```

- [ ] **Step 3: Verify existing tests run**

Run: `cd backend/server && npx tsx --test src/instagramValuation.test.ts src/orderLogic.test.ts`
Expected: all pass.

- [ ] **Step 4: Commit**

```bash
git add packages/config/index.ts backend/server/package.json
git commit -m "feat(config): add super-app domain types and server test script"
```

---

### Task 2: Secret encryption utility

**Files:**
- Create: `backend/server/src/utils/secrets.ts`
- Test: `backend/server/src/secrets.test.ts`

**Interfaces:**
- Produces: `encryptSecret(plain: string): string`, `decryptSecret(enc: string): string`. Format `iv.tag.cipher` base64url. Key from `TOKEN_ENCRYPTION_KEY` (32-byte hex or base64); in non-production a fixed dev key is used with a console warning.

- [ ] **Step 1: Write the failing test**

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { decryptSecret, encryptSecret } from './utils/secrets';

test('roundtrip encrypts and decrypts', () => {
  const enc = encryptSecret('ig-access-token-123');
  assert.notEqual(enc, 'ig-access-token-123');
  assert.equal(decryptSecret(enc), 'ig-access-token-123');
});

test('tampered ciphertext fails closed', () => {
  const enc = encryptSecret('secret');
  const parts = enc.split('.');
  parts[2] = parts[2].slice(0, -2) + 'AA';
  assert.throws(() => decryptSecret(parts.join('.')));
});
```

- [ ] **Step 2: Run to verify it fails** (module missing)

- [ ] **Step 3: Implement `backend/server/src/utils/secrets.ts`**

```ts
import crypto from 'node:crypto';

const ALGO = 'aes-256-gcm';
const DEV_KEY = crypto.createHash('sha256').update('rava-dev-token-key').digest();

function key(): Buffer {
  const raw = (process.env.TOKEN_ENCRYPTION_KEY ?? '').trim();
  if (raw) {
    const buf = /^[0-9a-fA-F]{64}$/.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
    if (buf.length === 32) return buf;
    throw new Error('TOKEN_ENCRYPTION_KEY must decode to 32 bytes');
  }
  if (process.env.NODE_ENV === 'production') throw new Error('TOKEN_ENCRYPTION_KEY required in production');
  console.warn('[secrets] TOKEN_ENCRYPTION_KEY unset; using dev key');
  return DEV_KEY;
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((b) => b.toString('base64url')).join('.');
}

export function decryptSecret(value: string): string {
  const [ivB, tagB, dataB] = value.split('.');
  if (!ivB || !tagB || !dataB) throw new Error('Malformed secret');
  const decipher = crypto.createDecipheriv(ALGO, key(), Buffer.from(ivB, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagB, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(dataB, 'base64url')), decipher.final()]).toString('utf8');
}
```

- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit** `git commit -m "feat(server): add AES-256-GCM secret encryption"`

---

### Task 3: Role middleware + brand org routes

**Files:**
- Modify: `backend/server/src/middleware/auth.ts`
- Create: `backend/server/src/routes/brands.ts`
- Modify: `backend/server/src/app.ts` (mount `/brands`)
- Test: `backend/server/src/roles.test.ts` (pure helpers only)

**Interfaces:**
- Produces: `requireRole(role: Role)` Express middleware; `normalizeRole(userData): Role` (maps legacy `persona: 'Brand'` → `brand`, default `influencer`).
- Endpoints: `POST /api/v1/brands` (create org; role brand), `GET /api/v1/brands/me`, `PATCH /api/v1/brands/:id`.

- [ ] **Step 1: Write failing test for `normalizeRole`**

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeRole } from './middleware/auth';

test('normalizeRole maps legacy persona', () => {
  assert.equal(normalizeRole({ role: 'brand' }), 'brand');
  assert.equal(normalizeRole({ persona: 'Brand' }), 'brand');
  assert.equal(normalizeRole({ persona: 'Creator' }), 'influencer');
  assert.equal(normalizeRole({}), 'influencer');
});
```

- [ ] **Step 2: Run to verify it fails**

- [ ] **Step 3: Implement `normalizeRole` + `requireRole` in `middleware/auth.ts`**

```ts
export function normalizeRole(data: Record<string, unknown> | undefined): 'influencer' | 'brand' {
  if (data?.role === 'brand' || data?.role === 'influencer') return data.role;
  return data?.persona === 'Brand' ? 'brand' : 'influencer';
}

export function requireRole(role: 'influencer' | 'brand') {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user?.id) return res.status(403).json({ message: 'User not registered' });
    const doc = await db().collection('users').doc(req.user.id).get();
    if (normalizeRole(doc.data()) !== role) {
      return res.status(403).json({ message: `Only ${role} accounts can do this` });
    }
    next();
  };
}
```

- [ ] **Step 4: Implement `routes/brands.ts`**

`POST /` (auth + requireRole('brand')): body `{ name, logoUrl?, industry?, website?, about? }`; validate `name` non-empty ≤120 chars; create `brands` doc with `ownerUid`, `createdAt`; write `brandMembers/{brandId}_{uid}` with `orgRole: 'owner'`; return brand.
`GET /me`: return the brand owned by or joined by the caller.
`PATCH /:id`: only members; validate fields; update.

- [ ] **Step 5: Mount in `app.ts`**: `apiRouter.use('/brands', brandsRouter)`.

- [ ] **Step 6: Typecheck + test**

Run: `cd backend/server && npx tsc --noEmit && npx tsx --test src/roles.test.ts`
Expected: pass.

- [ ] **Step 7: Commit** `git commit -m "feat(server): role middleware and brand org routes"`

---

### Task 4: Campaigns routes

**Files:**
- Create: `backend/server/src/routes/campaigns.ts`
- Modify: `backend/server/src/app.ts`
- Create: `backend/server/src/services/campaigns.ts`
- Test: `backend/server/src/campaigns.test.ts`

**Interfaces:**
- Produces: `validateCampaignInput(body): { ok: true; value: CampaignInput } | { ok: false; errors: string[] }`; `matchesInfluencer(campaign, { niches, platforms }): number` (0-100 fit score).
- Endpoints: `POST /api/v1/campaigns` (brand), `GET /api/v1/campaigns` (brand lists own; influencer lists live), `GET /api/v1/campaigns/:id`, `PATCH /api/v1/campaigns/:id` (brand owner, status transitions), `POST /api/v1/campaigns/:id/invite` (brand invites creator → creates deal `invited`).

- [ ] **Step 1: Failing tests for validation + matching**

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { matchesInfluencer, validateCampaignInput } from './services/campaigns';

test('campaign validation', () => {
  assert.equal(validateCampaignInput({}).ok, false);
  const r = validateCampaignInput({ title: 'Launch', brief: 'Post 2 reels', budgetInr: 50000, type: 'activation' });
  assert.equal(r.ok, true);
  assert.equal(validateCampaignInput({ title: 'x', brief: 'y', budgetInr: -1, type: 'activation' }).ok, false);
});

test('fit score rewards niche and platform overlap', () => {
  const c = { niches: ['fashion'], platforms: ['instagram'] } as never;
  assert.ok(matchesInfluencer(c, { niches: ['fashion'], platforms: ['instagram'] }) > matchesInfluencer(c, { niches: ['tech'], platforms: ['linkedin'] }));
});
```

- [ ] **Step 2: Run to verify fail**

- [ ] **Step 3: Implement `services/campaigns.ts`**

Validation: title 1-120, brief 1-2000, budgetInr integer > 0, type in `activation|product_launch`, deliverables array of strings ≤20, niches platforms arrays. Fit score: 50 base + 25 per matching niche (cap 50) + 10 per matching platform.

- [ ] **Step 4: Implement routes** with role checks. Invite: verify campaign belongs to caller's brand, create deal `{ campaignId, brandId, influencerUid, stage: 'invited', amountInr: campaign.budgetInr, deliverables }` (id from `crypto.randomUUID()`), 409 if a deal already exists for that pair.

- [ ] **Step 5: Typecheck + tests + commit** `git commit -m "feat(server): campaigns with validation, matching, invites"`

---

### Task 5: Deals pipeline routes

**Files:**
- Create: `backend/server/src/routes/deals.ts`
- Create: `backend/server/src/services/deals.ts`
- Modify: `backend/server/src/app.ts`
- Test: `backend/server/src/deals.test.ts`

**Interfaces:**
- Produces: `canTransition(stage: DealStage, next: DealStage, actor: 'brand' | 'influencer'): boolean`; `STAGE_ORDER: DealStage[]`.
- Endpoints: `GET /api/v1/deals` (role-scoped), `PATCH /api/v1/deals/:id` `{ stage, notes?, amountInr? }`, `POST /api/v1/deals/:id/deliverable` `{ url }` (influencer submits → `submitted`).

- [ ] **Step 1: Failing transition tests**

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { canTransition } from './services/deals';

test('deal stage transitions respect actor', () => {
  assert.equal(canTransition('invited', 'negotiating', 'influencer'), true);
  assert.equal(canTransition('invited', 'accepted', 'brand'), false);
  assert.equal(canTransition('accepted', 'in_progress', 'influencer'), true);
  assert.equal(canTransition('submitted', 'approved', 'brand'), true);
  assert.equal(canTransition('approved', 'paid', 'brand'), true);
  assert.equal(canTransition('paid', 'negotiating', 'brand'), false);
});
```

- [ ] **Step 2: Run to verify fail**

- [ ] **Step 3: Implement `services/deals.ts`**

Transition table: influencer: invited→negotiating|accepted|declined, negotiating→accepted|declined, accepted→in_progress, in_progress→submitted. Brand: negotiating→accepted|declined, submitted→approved, approved→paid. Everything else false.

- [ ] **Step 4: Implement routes.** On `submitted`: create ledger entry `{ uid: influencerUid, dealId, type: 'earning', amountInr: deal.amountInr, state: 'pending' }`. On `approved`: flip that entry to `available`. On `paid`: flip to `paid` and write audit entry. Reject 403 when actor role is wrong, 409 on invalid transition.

- [ ] **Step 5: Typecheck + tests + commit** `git commit -m "feat(server): deal pipeline with stage guards and ledger hooks"`

---

### Task 6: Ledger, payout requests, Razorpay payout adapter

**Files:**
- Create: `backend/server/src/services/ledger.ts`
- Create: `backend/server/src/routes/ledger.ts`
- Modify: `backend/server/src/utils/razorpay.ts` (add `createPayout` when `PAYOUTS_ENABLED`)
- Modify: `backend/server/src/app.ts`
- Test: `backend/server/src/ledger.test.ts`

**Interfaces:**
- Produces: `computeBalance(entries: Array<{ type: string; amountInr: number; state: string }>): { pending: number; available: number; paid: number }`; endpoints `GET /api/v1/ledger`, `POST /api/v1/ledger/payout-request { amountInr, method: 'upi'|'bank', upiId? }`.

- [ ] **Step 1: Failing balance test**

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { computeBalance } from './services/ledger';

test('balance sums by state and type sign', () => {
  const b = computeBalance([
    { type: 'earning', amountInr: 1000, state: 'available' },
    { type: 'earning', amountInr: 500, state: 'pending' },
    { type: 'payout', amountInr: -400, state: 'paid' },
  ]);
  assert.equal(b.available, 1000);
  assert.equal(b.pending, 500);
  assert.equal(b.paid, 400);
});
```

- [ ] **Step 2: Run to verify fail**

- [ ] **Step 3: Implement** `computeBalance`: available = sum of available earnings; pending = pending earnings; paid = abs(sum of paid payouts).

- [ ] **Step 4: Payout route.** Validate amount integer ≥ ₹100 and ≤ available balance; role influencer; idempotency via `Idempotency-Key` header stored on the created ledger entry; create `payout` entry `state: 'pending'`; if `PAYOUTS_ENABLED === 'true'` and Razorpay configured call `createPayout` and store `razorpayRef`; else store `razorpayRef: 'sim_' + id`. Never allows payout > available.

- [ ] **Step 5: Typecheck + tests + commit** `git commit -m "feat(server): ledger balances and idempotent payout requests"`

---

### Task 7: Compliance vault routes

**Files:**
- Create: `backend/server/src/routes/compliance.ts`
- Modify: `backend/server/src/app.ts`
- Test: `backend/server/src/compliance.test.ts`

**Interfaces:**
- Produces: `validateComplianceInput(body)`; endpoints `GET /api/v1/compliance`, `POST /api/v1/compliance` `{ kind, title, fileUrl?, expiresAt? }`, `PATCH /api/v1/compliance/:id` `{ status }`, `DELETE /api/v1/compliance/:id`.

- [ ] **Step 1: Failing test** for `validateComplianceInput` (kind in enum, title required ≤200, expiresAt ISO date when present).
- [ ] **Step 2: Run to verify fail.**
- [ ] **Step 3: Implement service + routes** (owner-only access to own docs; status transitions missing→submitted→verified only).
- [ ] **Step 4: Typecheck + tests + commit** `git commit -m "feat(server): compliance vault"`

---

### Task 8: Social connectors (Instagram reuse, X, LinkedIn)

**Files:**
- Create: `backend/server/src/connectors/types.ts`
- Create: `backend/server/src/connectors/instagram.ts`
- Create: `backend/server/src/connectors/x.ts`
- Create: `backend/server/src/connectors/linkedin.ts`
- Create: `backend/server/src/routes/social.ts`
- Modify: `backend/server/src/app.ts`
- Test: `backend/server/src/connectors.test.ts`

**Interfaces:**
- Produces:

```ts
export interface SocialStats {
  platform: 'instagram' | 'x' | 'linkedin';
  handle: string;
  followers: number;
  engagementRate: number;
  avgViews: number;
}
export interface Connector {
  platform: 'instagram' | 'x' | 'linkedin';
  authorizeUrl(state: string): string | null;
  exchangeCode(code: string): Promise<{ accessToken: string; refreshToken?: string; handle: string }>;
  fetchStats(accessToken: string, handle: string): Promise<SocialStats>;
}
export function getConnector(platform: string): Connector;
```

- Endpoints: `GET /api/v1/social` (my accounts), `GET /api/v1/social/:platform/authorize` (returns URL or `{ simulator: true }`), `POST /api/v1/social/:platform/callback { code }`, `POST /api/v1/social/:platform/manual { handle }`, `DELETE /api/v1/social/:platform`.

- [ ] **Step 1: Failing test** `getConnector` returns the right platform and unknown throws; simulator stats deterministic for a handle.
- [ ] **Step 2: Run to verify fail.**
- [ ] **Step 3: Implement connectors.**
  - Instagram: authorize via Meta OAuth URL when `INSTAGRAM_APP_ID` set; stats via existing `fetchPublicProfile` + `computeValuation`.
  - X: `https://twitter.com/i/oauth2/authorize` PKCE when `X_CLIENT_ID` set; stats via `https://api.x.com/2/users/by/username/:handle?user.fields=public_metrics` with `X_BEARER_TOKEN`.
  - LinkedIn: `https://www.linkedin.com/oauth/v2/authorization` when `LINKEDIN_CLIENT_ID` set; stats via `/v2/userinfo` when token present.
  - When credentials are absent: `authorizeUrl` returns null, `exchangeCode` throws `Connector not configured`, and a deterministic simulator (`followers = 1000 + hash(handle) % 90000`) powers the manual-link path so UI/tests work. Manual path stores `connectedVia: 'manual'`.
  - Store tokens with `encryptSecret`; never return them.
- [ ] **Step 4: Typecheck + tests + commit** `git commit -m "feat(server): social connectors for Instagram, X, LinkedIn"`

---

### Task 9: Gemini LLM adapter

**Files:**
- Create: `backend/server/src/conductor/llm.ts`
- Test: `backend/server/src/conductor/llm.test.ts`

**Interfaces:**
- Produces:

```ts
export type LlmTool = { name: string; description: string; parameters: Record<string, unknown> };
export type LlmTurn =
  | { role: 'user'; text: string }
  | { role: 'model'; text?: string; functionCalls?: Array<{ name: string; args: Record<string, unknown> }> }
  | { role: 'tool'; name: string; response: unknown };
export type LlmResult = { text: string; functionCalls: Array<{ name: string; args: Record<string, unknown> }> };
export async function generateWithTools(input: { system: string; turns: LlmTurn[]; tools: LlmTool[] }): Promise<LlmResult>;
export function toGeminiRequest(input: { system: string; turns: LlmTurn[]; tools: LlmTool[] }): unknown; // pure, testable
```

- [ ] **Step 1: Failing test** for `toGeminiRequest`: system becomes `systemInstruction`; user/model/tool turns map to `contents` parts; tools map to `functionDeclarations`; empty tools omits the field.
- [ ] **Step 2: Run to verify fail.**
- [ ] **Step 3: Implement.** `toGeminiRequest` pure mapper; `generateWithTools` POSTs to `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL || 'gemini-2.5-flash'}:generateContent?key=${GEMINI_API_KEY}` with 15s AbortController; parse `candidates[0].content.parts` into text + functionCalls; throw `GEMINI_API_KEY not configured` when missing.
- [ ] **Step 4: Typecheck + tests + commit** `git commit -m "feat(conductor): Gemini adapter with pure request mapper"`

---

### Task 10: Conductor memory layer

**Files:**
- Create: `backend/server/src/conductor/memory.ts`
- Test: `backend/server/src/conductor/memory.test.ts`

**Interfaces:**
- Produces: `mergeFact(existing, incoming): { key; value; source; confidence; updatedAt }` (pure); `rememberFact(uid, key, value, source)`; `getMemoryContext(uid, limit=20): Promise<string>`; `forgetFact(uid, key)`.

- [ ] **Step 1: Failing test** for `mergeFact`: same value keeps confidence, different value overwrites and bumps `updatedAt`, confidence capped at 1.
- [ ] **Step 2: Run to verify fail.**
- [ ] **Step 3: Implement** on `conductorMemory/{uid}/facts` docs keyed by normalized `key` (`lowercase.trim`); `getMemoryContext` returns bullet lines `- key: value` for the 20 most recently updated facts.
- [ ] **Step 4: Typecheck + tests + commit** `git commit -m "feat(conductor): unified memory layer"`

---

### Task 11: Tool registry

**Files:**
- Create: `backend/server/src/conductor/tools.ts`
- Test: `backend/server/src/conductor/tools.test.ts`

**Interfaces:**
- Produces:

```ts
export type ToolContext = { uid: string; role: 'influencer' | 'brand'; channel: 'web' | 'whatsapp' };
export type ToolDef = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  consequential: boolean;
  run(ctx: ToolContext, args: Record<string, unknown>): Promise<unknown>;
};
export const tools: ToolDef[];
export function getTool(name: string): ToolDef | undefined;
export function llmTools(): LlmTool[];
```

- [ ] **Step 1: Failing test**: every tool has a unique name, valid description, `parameters.type === 'object'`; `getTool('get_my_deals')` exists; `llmTools()` mirrors registry.
- [ ] **Step 2: Run to verify fail.**
- [ ] **Step 3: Implement the v1 registry.**
  - Read-only: `get_my_profile` (users doc minus secrets), `get_my_deals` (deals where influencerUid or brand via brandMembers), `get_my_payouts` (ledger), `get_my_social_stats` (socialAccounts), `search_brands` (name prefix, limit 10), `find_creators` (users role influencer, filter niche, limit 10), `get_compliance_status`.
  - Consequential: `draft_outreach_email { to, subject, body }`, `send_email { to, subject, body }`, `create_campaign { title, brief, budgetInr, type }`, `update_deal_stage { dealId, stage }`, `add_compliance_doc { kind, title }`, `request_payout { amountInr }`, `link_social_account { platform, handle }`.
  - Consequential tools are never executed by the registry directly in the agent loop; their `run` performs the action only after approval and re-checks role/ownership.
- [ ] **Step 4: Typecheck + tests + commit** `git commit -m "feat(conductor): tool registry"`

---

### Task 12: Agent loop with approval actions

**Files:**
- Create: `backend/server/src/conductor/agent.ts`
- Test: `backend/server/src/conductor/agent.test.ts`

**Interfaces:**
- Produces:

```ts
export type AgentDeps = {
  generate: typeof generateWithTools;
  remember: typeof rememberFact;
  memoryContext: typeof getMemoryContext;
  createAction: (a: Omit<ConductorAction, 'id' | 'createdAt' | 'status'>) => Promise<ConductorAction>;
  saveMessage: (threadId: string, msg: { role: string; content: string }) => Promise<void>;
};
export async function runAgent(input: { uid: string; role: 'influencer' | 'brand'; channel: 'web' | 'whatsapp'; threadId: string; text: string }, deps?: Partial<AgentDeps>): Promise<{ reply: string; proposedActions: ConductorAction[] }>;
```

- [ ] **Step 1: Failing test** with a fake `generate`: first call returns a read-only tool call (`get_my_deals`), second returns final text. Assert reply is the final text and no actions proposed. Second test: generate returns `send_email` call → a proposed action is created, tool not executed, reply mentions approval.
- [ ] **Step 2: Run to verify fail.**
- [ ] **Step 3: Implement the loop.** Max 5 LLM iterations. Assemble system prompt: persona tone, channel brevity rules (WhatsApp ≤ 3 short paragraphs), date, memory context. Execute read-only tools inline, feed `{ role: 'tool', name, response }`. Consequential: create proposed `conductorActions` and feed tool response `{ proposed: true, actionId }`. Persist user + assistant messages. After final text, best-effort `rememberFact` extraction from explicit user statements (regex `my <key> is <value>` / `I prefer <value>`) with source `chat`.
- [ ] **Step 4: Typecheck + tests + commit** `git commit -m "feat(conductor): agent loop with approval-gated actions"`

---

### Task 13: Conductor routes + WhatsApp channel + simulator

**Files:**
- Create: `backend/server/src/routes/conductor.ts`
- Create: `backend/server/src/whatsapp/webhook.ts`
- Create: `backend/server/src/whatsapp/simulator.ts`
- Modify: `backend/server/src/app.ts`
- Test: `backend/server/src/whatsapp/simulator.test.ts`

**Interfaces:**
- Endpoints: `POST /api/v1/conductor/chat { text, threadId? }`, `GET /api/v1/conductor/threads`, `GET /api/v1/conductor/threads/:id/messages`, `GET /api/v1/conductor/actions`, `POST /api/v1/conductor/actions/:id/approve`, `POST /api/v1/conductor/actions/:id/reject`.
- WhatsApp: `GET /webhook/whatsapp?hub.mode&hub.verify_token&hub.challenge` (echo challenge when token matches `WHATSAPP_VERIFY_TOKEN`); `POST /webhook/whatsapp` (parse Meta payload → text messages → link phone → `runAgent` channel whatsapp → reply via Graph API when configured, else log).
- Simulator (dev only): `POST /api/v1/whatsapp/simulate { phone, text }` → runs the same agent path and returns `{ reply }`.

- [ ] **Step 1: Failing test** for `parseWhatsAppMessages(payload)`: extracts `{ from, text }` entries; ignores statuses; handles empty payload.
- [ ] **Step 2: Run to verify fail.**
- [ ] **Step 3: Implement** webhook parsing + simulator + conductor routes. Approve endpoint: load action, verify ownership, run the tool with stored payload, set `executed`/`failed`, return the action. Reject sets `rejected`.
- [ ] **Step 4: Typecheck + tests + commit** `git commit -m "feat(conductor): web chat routes, WhatsApp webhook and simulator"`

---

### Task 14: Proactive triggers + scheduler

**Files:**
- Create: `backend/server/src/conductor/triggers.ts`
- Create: `backend/server/src/conductor/scheduler.ts`
- Modify: `backend/server/src/index.ts` (start scheduler)
- Test: `backend/server/src/conductor/triggers.test.ts`

**Interfaces:**
- Produces: `planTriggers(input: { deals; campaigns; compliance; now: Date }): Array<{ uid; kind; payload; idempotencyKey }>` (pure); `runTriggersOnce(): Promise<number>` (creates proposed actions, skipping existing idempotency keys).

- [ ] **Step 1: Failing test** for `planTriggers`: deal deadline in 48h → `deadline_reminder`; live campaign with no invite for a matching influencer → `campaign_match`; compliance doc expiring in 30 days → `compliance_expiry`; duplicate runs produce the same idempotency keys.
- [ ] **Step 2: Run to verify fail.**
- [ ] **Step 3: Implement.** Idempotency key stored as `conductorActions.doc(idempotencyKey)` (deterministic ID). Scheduler: `setInterval(runTriggersOnce, TRIGGER_INTERVAL_MS || 600000)` started only when `CONDUCTOR_TRIGGERS_ENABLED !== 'false'`; `.unref()`.
- [ ] **Step 4: Typecheck + tests + commit** `git commit -m "feat(conductor): proactive triggers and scheduler"`

---

### Task 15: Design system in `packages/ui`

**Files:**
- Create: `packages/ui/src/tokens.ts`
- Create: `packages/ui/src/ConductorCard.tsx`
- Create: `packages/ui/src/StatusPill.tsx`
- Create: `packages/ui/src/Metric.tsx`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**
- Produces: `tokens` (color/space/radius/type scales for both persona themes), `ConductorCard({ title, detail, tone, actionLabel, onAction })`, `StatusPill({ status })`, `Metric({ label, value, hint })`.

- [ ] **Step 1: Implement tokens** with two themes: `influencer` (warm ink/amber) and `brand` (deep navy/lime), exported as TS objects and CSS-ready strings.
- [ ] **Step 2: Implement components** with accessible focus states (`focus-visible:ring`), semantic status colors.
- [ ] **Step 3: Typecheck** `npx tsc --noEmit -p packages/ui` (create tsconfig if absent) and **commit** `git commit -m "feat(ui): design tokens and core super-app components"`

---

### Task 16: Web app persona shell, onboarding role, Conductor panel

**Files:**
- Modify: `apps/web-app/src/App.tsx` (routes)
- Create: `apps/web-app/src/pages/OnboardingRolePage.tsx`
- Create: `apps/web-app/src/spaces/influencer/InfluencerHome.tsx`
- Create: `apps/web-app/src/spaces/brand/BrandHome.tsx`
- Create: `apps/web-app/src/components/ConductorPanel.tsx`
- Create: `apps/web-app/src/components/ApprovalInbox.tsx`
- Create: `apps/web-app/src/context/RoleContext.tsx`
- Modify: `packages/api/src/index.ts` (export conductor/ledger/campaigns/deals/brands/social/compliance clients)
- Create: `packages/api/src/conductor.ts`, `packages/api/src/superapp.ts`

**Interfaces:**
- Routes: `/` → role redirect, `/onboarding/role`, `/influencer`, `/influencer/*`, `/brand`, `/brand/*`, existing auth page kept.
- `ConductorPanel`: floating chat (thread persistence in state), calls `POST /conductor/chat`; renders assistant messages; shows proposed actions with Approve/Reject.
- `ApprovalInbox`: lists `GET /conductor/actions?status=proposed` with approve/reject.

- [ ] **Step 1: API clients** for the new endpoints (fetch-based, same pattern as `packages/api/src/client.ts`).
- [ ] **Step 2: RoleContext + onboarding page** (two large role cards; calls `PATCH /auth/me { role }`; redirects to space).
- [ ] **Step 3: Persona home dashboards** with `Metric` cards (deals, earnings, pending actions) and Conductor panel mounted.
- [ ] **Step 4: Route wiring** in `App.tsx` with role guards.
- [ ] **Step 5: Verify** `cd apps/web-app && npx tsc --noEmit && npm run build`.
- [ ] **Step 6: Commit** `git commit -m "feat(web): persona spaces, onboarding role, conductor panel"`

---

### Task 17: Landing page repositioning

**Files:**
- Modify: `apps/landing-page` main page content (existing page component)

- [ ] **Step 1: Rewrite hero + sections** for the super-app positioning: "The AI agency for influencers and brands" with two CTAs (I'm a creator / I'm a brand) and a Conductor section (proactive agent, unified memory, WhatsApp).
- [ ] **Step 2: Verify** `cd apps/landing-page && npm run build`.
- [ ] **Step 3: Commit** `git commit -m "feat(landing): reposition for influencer/brand super-app"`

---

### Task 18: Firestore rules, env docs, README

**Files:**
- Modify: `firestore.rules`
- Modify: `backend/server/.env.example`
- Modify: `README.md`

- [ ] **Step 1: Rules**: users read own; brands/campaigns readable when signed in; deals/ledger/compliance/conductorMemory readable only by owner uid; writes denied client-side for money collections (server-only via Admin SDK).
- [ ] **Step 2: Env example** adds `GEMINI_API_KEY`, `GEMINI_MODEL`, `TOKEN_ENCRYPTION_KEY`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `X_CLIENT_ID`, `LINKEDIN_CLIENT_ID`, `PAYOUTS_ENABLED`, `CONDUCTOR_TRIGGERS_ENABLED`.
- [ ] **Step 3: README**: new product description, two personas, Conductor, run/test commands.
- [ ] **Step 4: Full verification**: `cd backend/server && npx tsc --noEmit && npm test`, `cd apps/web-app && npm run build`.
- [ ] **Step 5: Commit** `git commit -m "chore: rules, env docs, README for Rava super-app"`

---

## Self-Review Notes

- Spec coverage: roles/auth (T3), data model (T1), Conductor core (T9-T14), channels (T13), connectors (T8), payouts/compliance (T6-T7), design system/UI (T15-T17), security/rules (T18), testing (every task).
- Mobile (Expo) parity is slice 4 per the spec; the foundation puts the shared UI in `packages/ui` so it carries over.
