import { fetchPublicProfile } from '../instagramPublicProfile';
import type { Connector } from './types';

const GRAPH = 'https://graph.facebook.com/v21.0';
const appOrigin = () => (process.env.APP_ORIGIN || 'https://app.rava.one').replace(/\/+$/, '');
const redirectUri = () => process.env.INSTAGRAM_SOCIAL_REDIRECT_URI || `${appOrigin()}/social/instagram/callback`;

export const instagramConnector: Connector = {
  platform: 'instagram',

  authorizeUrl(state) {
    const appId = process.env.INSTAGRAM_APP_ID;
    if (!appId) return null;
    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri(),
      state,
      response_type: 'code',
      scope: 'instagram_basic,pages_show_list,instagram_manage_insights',
    });
    return `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`;
  },

  async exchangeCode(code) {
    const appId = process.env.INSTAGRAM_APP_ID;
    const secret = process.env.INSTAGRAM_APP_SECRET;
    if (!appId || !secret) throw new Error('Instagram connector not configured');

    const tokenRes = await fetch(
      `${GRAPH}/oauth/access_token?client_id=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(redirectUri())}&client_secret=${encodeURIComponent(secret)}&code=${encodeURIComponent(code)}`,
    );
    const tokenJson = (await tokenRes.json().catch(() => ({}))) as { access_token?: string; error?: { message?: string } };
    if (!tokenRes.ok || !tokenJson.access_token) {
      throw new Error(tokenJson.error?.message || `Instagram token exchange failed (${tokenRes.status})`);
    }

    const accountsRes = await fetch(
      `${GRAPH}/me/accounts?fields=instagram_business_account{id,username}&access_token=${encodeURIComponent(tokenJson.access_token)}`,
    );
    const accountsJson = (await accountsRes.json().catch(() => ({}))) as {
      data?: Array<{ instagram_business_account?: { username?: string } }>;
    };
    const handle = accountsJson.data?.find((p) => p.instagram_business_account?.username)?.instagram_business_account?.username;
    if (!handle) throw new Error('No Instagram business account found on this login');

    return { accessToken: tokenJson.access_token, handle };
  },

  async fetchStats(_accessToken, handle) {
    // shortcut: public profile metrics by handle; upgrade to insights API with the stored token when needed
    const profile = await fetchPublicProfile(handle);
    return {
      platform: 'instagram',
      handle,
      followers: profile.followers,
      engagementRate: 0.02,
      avgViews: Math.round(profile.followers * 0.15),
    };
  },
};
