import crypto from 'node:crypto';
import { simulateStats, type Connector } from './types';

const appOrigin = () => (process.env.APP_ORIGIN || 'https://app.rava.one').replace(/\/+$/, '');
const redirectUri = () => process.env.X_REDIRECT_URI || `${appOrigin()}/social/x/callback`;

export const xConnector: Connector = {
  platform: 'x',

  authorizeUrl(state) {
    const clientId = process.env.X_CLIENT_ID;
    if (!clientId) return null;
    const challenge = crypto.createHash('sha256').update(state).digest('base64url');
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri(),
      scope: 'tweet.read users.read offline.access',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });
    return `https://twitter.com/i/oauth2/authorize?${params.toString()}`;
  },

  async exchangeCode(code, state) {
    const clientId = process.env.X_CLIENT_ID;
    if (!clientId) throw new Error('X connector not configured');
    const secret = process.env.X_CLIENT_SECRET;

    const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' };
    if (secret) headers.Authorization = `Basic ${Buffer.from(`${clientId}:${secret}`).toString('base64')}`;

    const res = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers,
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri(),
        code_verifier: state,
        client_id: clientId,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; error_description?: string };
    if (!res.ok || !json.access_token) throw new Error(json.error_description || `X token exchange failed (${res.status})`);

    const me = await fetch('https://api.x.com/2/users/me', { headers: { Authorization: `Bearer ${json.access_token}` } });
    const meJson = (await me.json().catch(() => ({}))) as { data?: { username?: string } };

    return { accessToken: json.access_token, refreshToken: json.refresh_token, handle: meJson.data?.username ?? 'unknown' };
  },

  async fetchStats(accessToken, handle) {
    const token = accessToken || process.env.X_BEARER_TOKEN;
    if (!token) return simulateStats('x', handle);
    const res = await fetch(
      `https://api.x.com/2/users/by/username/${encodeURIComponent(handle)}?user.fields=public_metrics`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!res.ok) return simulateStats('x', handle);
    const json = (await res.json().catch(() => ({}))) as { data?: { public_metrics?: { followers_count?: number } } };
    const followers = json.data?.public_metrics?.followers_count ?? 0;
    return { platform: 'x', handle, followers, engagementRate: 0.02, avgViews: Math.round(followers * 0.1) };
  },
};
