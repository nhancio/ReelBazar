export type Platform = 'instagram' | 'x' | 'linkedin';

export interface SocialStats {
  platform: Platform;
  handle: string;
  followers: number;
  engagementRate: number;
  avgViews: number;
}

export interface Connector {
  platform: Platform;
  /** OAuth URL, or null when the platform's developer credentials are not configured. */
  authorizeUrl(state: string): string | null;
  exchangeCode(code: string, state: string): Promise<{ accessToken: string; refreshToken?: string; handle: string }>;
  fetchStats(accessToken: string, handle: string): Promise<SocialStats>;
}

/** Deterministic stand-in stats until a platform's OAuth app is configured. */
export function simulateStats(platform: Platform, handle: string): SocialStats {
  let h = 7;
  for (const c of handle.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const followers = 1000 + (h % 90000);
  return {
    platform,
    handle,
    followers,
    engagementRate: Math.round((1 + (h % 800) / 100) * 100) / 100,
    avgViews: Math.round(followers * (0.1 + (h % 30) / 100)),
  };
}
