import { simulateStats, type Connector } from './types';

const appOrigin = () => (process.env.APP_ORIGIN || 'https://app.rava.one').replace(/\/+$/, '');
const redirectUri = () => process.env.LINKEDIN_REDIRECT_URI || `${appOrigin()}/social/linkedin/callback`;

export const linkedinConnector: Connector = {
  platform: 'linkedin',

  authorizeUrl(state) {
    const clientId = process.env.LINKEDIN_CLIENT_ID;
    if (!clientId) return null;
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri(),
      scope: 'openid profile w_member_social',
      state,
    });
    return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
  },

  async exchangeCode(code) {
    const clientId = process.env.LINKEDIN_CLIENT_ID;
    const secret = process.env.LINKEDIN_CLIENT_SECRET;
    if (!clientId || !secret) throw new Error('LinkedIn connector not configured');

    const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri(),
        client_id: clientId,
        client_secret: secret,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; error_description?: string };
    if (!res.ok || !json.access_token) throw new Error(json.error_description || `LinkedIn token exchange failed (${res.status})`);

    const me = await fetch('https://api.linkedin.com/v2/userinfo', { headers: { Authorization: `Bearer ${json.access_token}` } });
    const meJson = (await me.json().catch(() => ({}))) as { name?: string; sub?: string };
    const handle = (meJson.name || meJson.sub || 'member').replace(/\s+/g, '-').toLowerCase();

    return { accessToken: json.access_token, refreshToken: json.refresh_token, handle };
  },

  async fetchStats(_accessToken, handle) {
    // shortcut: LinkedIn's public API exposes no follower count for members; simulated until a marketing API is wired
    return simulateStats('linkedin', handle);
  },
};
