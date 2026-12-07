import { Router, Request, Response } from 'express';
import { db } from '../utils/firebase';
import { authMiddleware, requireRegistered } from '../middleware/auth';
import { getConnector, simulateStats } from '../connectors';
import { encryptSecret } from '../utils/secrets';
import type { SocialStats } from '../connectors';

export const socialRouter = Router();

const docId = (uid: string, platform: string) => `${uid}_${platform}`;

function publicAccount(id: string, data: Record<string, unknown>) {
  const { accessTokenEnc, refreshTokenEnc, ...rest } = data;
  void accessTokenEnc;
  void refreshTokenEnc;
  return { id, ...rest, hasToken: Boolean(accessTokenEnc) };
}

async function upsertAccount(
  uid: string,
  platform: string,
  stats: SocialStats,
  extra: { accessToken?: string; refreshToken?: string; connectedVia: 'oauth' | 'manual' },
) {
  const doc = {
    uid,
    platform,
    handle: stats.handle,
    followers: stats.followers,
    engagementRate: stats.engagementRate,
    avgViews: stats.avgViews,
    connectedVia: extra.connectedVia,
    accessTokenEnc: extra.accessToken ? encryptSecret(extra.accessToken) : null,
    refreshTokenEnc: extra.refreshToken ? encryptSecret(extra.refreshToken) : null,
    statsUpdatedAt: new Date().toISOString(),
  };
  await db().collection('socialAccounts').doc(docId(uid, platform)).set(doc, { merge: true });
  return doc;
}

socialRouter.get('/', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const snap = await db().collection('socialAccounts').where('uid', '==', req.user!.id).get();
    res.json({ accounts: snap.docs.map((d) => publicAccount(d.id, d.data())) });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

socialRouter.get('/:platform/authorize', authMiddleware, requireRegistered, (req: Request, res: Response) => {
  try {
    const connector = getConnector(req.params.platform);
    const state = `${req.user!.id}.${Date.now()}`;
    const url = connector.authorizeUrl(state);
    res.json(url ? { url, state } : { simulator: true, state });
  } catch (error: unknown) {
    res.status(400).json({ message: error instanceof Error ? error.message : 'Unsupported platform' });
  }
});

socialRouter.post('/:platform/callback', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const connector = getConnector(req.params.platform);
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const state = typeof req.body?.state === 'string' ? req.body.state : '';
    if (!code || !state) return res.status(400).json({ message: 'code and state are required' });
    if (!state.startsWith(`${req.user!.id}.`)) {
      return res.status(400).json({ message: 'OAuth state does not match your session' });
    }

    const { accessToken, refreshToken, handle } = await connector.exchangeCode(code, state);
    const stats = await connector.fetchStats(accessToken, handle);
    const doc = await upsertAccount(req.user!.id, connector.platform, stats, {
      accessToken,
      refreshToken,
      connectedVia: 'oauth',
    });
    res.status(201).json({ account: publicAccount(docId(req.user!.id, connector.platform), doc) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(message.includes('not configured') ? 400 : 500).json({
      message: message.includes('not configured') ? message : 'Internal server error',
    });
  }
});

socialRouter.post('/:platform/manual', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const connector = getConnector(req.params.platform);
    const handle = typeof req.body?.handle === 'string' ? req.body.handle.trim().replace(/^@/, '').slice(0, 60) : '';
    if (!handle) return res.status(400).json({ message: 'handle is required' });

    const stats = simulateStats(connector.platform, handle);
    const doc = await upsertAccount(req.user!.id, connector.platform, stats, { connectedVia: 'manual' });
    res.status(201).json({ account: publicAccount(docId(req.user!.id, connector.platform), doc) });
  } catch (error: unknown) {
    res.status(400).json({ message: error instanceof Error ? error.message : 'Unsupported platform' });
  }
});

socialRouter.delete('/:platform', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    getConnector(req.params.platform);
    await db().collection('socialAccounts').doc(docId(req.user!.id, req.params.platform)).delete();
    res.status(204).end();
  } catch (error: unknown) {
    res.status(400).json({ message: error instanceof Error ? error.message : 'Unsupported platform' });
  }
});
