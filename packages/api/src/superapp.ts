import { api } from './client';
import type { Brand, Campaign, Deal, LedgerEntry, ComplianceDoc, ConductorAction } from '@reelbazaar/config';

export const brandsApi = {
  create: (data: { name: string; industry?: string; website?: string; about?: string }) =>
    api.post<{ brand: Brand }>('/brands', { body: data }),
  me: () => api.get<{ brand: Brand | null }>('/brands/me'),
  update: (id: string, data: Partial<Brand>) => api.patch<{ brand: Brand }>(`/brands/${id}`, { body: data }),
};

export const campaignsApi = {
  create: (data: Record<string, unknown>) => api.post<{ campaign: Campaign }>('/campaigns', { body: data }),
  list: () => api.get<{ campaigns: Campaign[] }>('/campaigns'),
  get: (id: string) => api.get<{ campaign: Campaign }>(`/campaigns/${id}`),
  update: (id: string, data: Record<string, unknown>) => api.patch<{ campaign: Campaign }>(`/campaigns/${id}`, { body: data }),
  invite: (id: string, influencerUid: string) =>
    api.post<{ deal: Deal }>(`/campaigns/${id}/invite`, { body: { influencerUid } }),
};

export const dealsApi = {
  list: () => api.get<{ deals: Deal[] }>('/deals'),
  update: (id: string, data: { stage?: string; notes?: string; amountInr?: number }) =>
    api.patch<{ deal: Deal }>(`/deals/${id}`, { body: data }),
  submitDeliverable: (id: string, url: string) =>
    api.post<{ deal: Deal }>(`/deals/${id}/deliverable`, { body: { url } }),
};

export const ledgerApi = {
  get: () =>
    api.get<{ entries: LedgerEntry[]; balance: { pending: number; available: number; paid: number }; currency: string }>('/ledger'),
  requestPayout: (
    amountInr: number,
    idempotencyKey: string,
    details?: { method?: 'upi' | 'bank'; upiId?: string },
  ) =>
    api.post('/ledger/payout-request', {
      body: { amountInr, ...(details?.method ? { method: details.method } : {}), ...(details?.upiId ? { upiId: details.upiId } : {}) },
      headers: { 'Idempotency-Key': idempotencyKey },
    }),
};

export const complianceApi = {
  list: () => api.get<{ docs: ComplianceDoc[] }>('/compliance'),
  add: (data: { kind: string; title: string; fileUrl?: string; expiresAt?: string }) =>
    api.post<{ doc: ComplianceDoc }>('/compliance', { body: data }),
  updateStatus: (id: string, status: string) => api.patch<{ doc: ComplianceDoc }>(`/compliance/${id}`, { body: { status } }),
  remove: (id: string) => api.delete(`/compliance/${id}`),
};

export const socialApi = {
  list: () => api.get<{ accounts: Array<Record<string, unknown>> }>('/social'),
  authorize: (platform: string) =>
    api.get<{ url?: string; simulator?: boolean; state: string }>(`/social/${platform}/authorize`),
  callback: (platform: string, code: string, state: string) =>
    api.post(`/social/${platform}/callback`, { body: { code, state } }),
  manual: (platform: string, handle: string) => api.post(`/social/${platform}/manual`, { body: { handle } }),
  disconnect: (platform: string) => api.delete(`/social/${platform}`),
};

export const conductorApi = {
  chat: (text: string, threadId?: string) =>
    api.post<{ threadId: string; reply: string; proposedActions: ConductorAction[] }>('/conductor/chat', {
      body: { text, threadId },
      timeoutMs: 60_000,
    }),
  threads: () => api.get<{ threads: Array<{ id: string }> }>('/conductor/threads'),
  messages: (threadId: string) =>
    api.get<{ messages: Array<{ id: string; role: string; content: string }> }>(`/conductor/threads/${threadId}/messages`),
  actions: (status = 'proposed') => api.get<{ actions: ConductorAction[] }>('/conductor/actions', { params: { status } }),
  approve: (id: string) => api.post<{ action: ConductorAction }>(`/conductor/actions/${id}/approve`),
  reject: (id: string) => api.post<{ action: ConductorAction }>(`/conductor/actions/${id}/reject`),
  preferences: () => api.get<{ preferences: { proactiveEnabled: boolean } }>('/conductor/preferences'),
  updatePreferences: (data: { proactiveEnabled?: boolean }) =>
    api.patch<{ preferences: { proactiveEnabled: boolean } }>('/conductor/preferences', { body: data }),
};

export const whatsappApi = {
  simulate: (phone: string, text: string) => api.post<{ reply: string }>('/whatsapp/simulate', { body: { phone, text } }),
};

export interface CreatorMatch {
  id: string;
  name: string | null;
  username: string | null;
  avatarUrl: string | null;
  niches: string[];
  score: number;
}

export const creatorsApi = {
  discover: (params: { campaignId?: string; niche?: string } = {}) => {
    const query: Record<string, string> = {};
    if (params.campaignId) query.campaignId = params.campaignId;
    if (params.niche) query.niche = params.niche;
    return api.get<{ creators: CreatorMatch[] }>('/creators', { params: query });
  },
};
