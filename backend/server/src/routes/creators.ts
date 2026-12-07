import { Router, Request, Response } from 'express';
import { db } from '../utils/firebase';
import { authMiddleware, normalizeRole, requireRegistered, requireRole } from '../middleware/auth';
import { matchesInfluencer } from '../services/campaigns';

export const creatorsRouter = Router();

/**
 * Brand-only creator discovery. Ranks influencer profiles by fit against a
 * campaign (niche + platform overlap) when campaignId is provided.
 */
creatorsRouter.get('/', authMiddleware, requireRegistered, requireRole('brand'), async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const campaignId = typeof req.query.campaignId === 'string' ? req.query.campaignId : null;
    const niche = typeof req.query.niche === 'string' ? req.query.niche.toLowerCase() : null;

    let campaign: { niches: string[]; platforms: string[] } | null = null;
    if (campaignId) {
      const campaignDoc = await db().collection('campaigns').doc(campaignId).get();
      if (!campaignDoc.exists) return res.status(404).json({ message: 'Campaign not found' });
      const data = campaignDoc.data() as { brandId: string; niches?: string[]; platforms?: string[] };
      const member = await db().collection('brandMembers').doc(`${data.brandId}_${uid}`).get();
      if (!member.exists) return res.status(403).json({ message: 'Not your campaign' });
      campaign = { niches: data.niches ?? [], platforms: data.platforms ?? [] };
    }

    const snap = await db().collection('users').limit(200).get();
    const creators = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>)
      .filter((u) => normalizeRole(u) === 'influencer')
      .filter((u) => {
        if (!niche) return true;
        const niches = ((u.interests as string[] | undefined) ?? []).map((n) => n.toLowerCase());
        return niches.includes(niche);
      })
      .map((u) => {
        const niches = ((u.interests as string[] | undefined) ?? []).map((n) => n.toLowerCase());
        const score = campaign
          ? matchesInfluencer({ niches: campaign.niches, platforms: campaign.platforms as never }, { niches, platforms: [] })
          : 50;
        return {
          id: u.id,
          name: (u.name as string | undefined) ?? null,
          username: (u.username as string | undefined) ?? null,
          avatarUrl: (u.avatarUrl as string | undefined) ?? null,
          niches,
          score,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);

    res.json({ creators });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});
