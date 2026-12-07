import { db } from '../utils/firebase';
import { simulateStats } from '../connectors';
import { encryptSecret } from '../utils/secrets';

export type Platform = 'instagram' | 'x' | 'linkedin';

export async function linkSocialAccount(
  uid: string,
  platform: Platform,
  handle: string,
  connectedVia: 'oauth' | 'manual',
  extra: { accessToken?: string; refreshToken?: string } = {},
): Promise<Record<string, unknown>> {
  const stats = simulateStats(platform, handle);
  const doc = {
    uid,
    platform,
    handle: stats.handle,
    followers: stats.followers,
    engagementRate: stats.engagementRate,
    avgViews: stats.avgViews,
    connectedVia,
    accessTokenEnc: extra.accessToken ? encryptSecret(extra.accessToken) : null,
    refreshTokenEnc: extra.refreshToken ? encryptSecret(extra.refreshToken) : null,
    statsUpdatedAt: new Date().toISOString(),
  };
  await db().collection('socialAccounts').doc(`${uid}_${platform}`).set(doc, { merge: true });
  return doc;
}
