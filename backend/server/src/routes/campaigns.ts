import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import { db } from '../utils/firebase';
import { authMiddleware, normalizeRole, requireRegistered } from '../middleware/auth';
import { validateCampaignInput } from '../services/campaigns';
import { ValidationError } from '../utils/validation';

export const campaignsRouter = Router();

async function myBrandId(uid: string): Promise<string | null> {
  const snap = await db().collection('brandMembers').where('uid', '==', uid).limit(1).get();
  return snap.empty ? null : (snap.docs[0].data().brandId as string);
}

async function callerRole(uid: string): Promise<'influencer' | 'brand'> {
  const doc = await db().collection('users').doc(uid).get();
  return normalizeRole(doc.data());
}

campaignsRouter.post('/', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    if ((await callerRole(uid)) !== 'brand') return res.status(403).json({ message: 'Only brand accounts can create campaigns' });
    const brandId = await myBrandId(uid);
    if (!brandId) return res.status(400).json({ message: 'Create your brand profile first' });

    const parsed = validateCampaignInput(req.body);
    if (!parsed.ok) return res.status(400).json({ message: parsed.errors.join('; '), errors: parsed.errors });

    const status = req.body?.status === 'live' ? 'live' : 'draft';
    const campaign = { brandId, ...parsed.value, status, createdAt: new Date().toISOString() };
    const ref = await db().collection('campaigns').add(campaign);
    res.status(201).json({ campaign: { id: ref.id, ...campaign } });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(error instanceof ValidationError ? 400 : 500).json({
      message: error instanceof ValidationError ? message : 'Internal server error',
    });
  }
});

campaignsRouter.get('/', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const role = await callerRole(uid);

    if (role === 'brand') {
      const brandId = await myBrandId(uid);
      if (!brandId) return res.json({ campaigns: [] });
      const snap = await db().collection('campaigns').where('brandId', '==', brandId).get();
      return res.json({ campaigns: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
    }

    const snap = await db().collection('campaigns').where('status', '==', 'live').limit(100).get();
    const niche = typeof req.query.niche === 'string' ? req.query.niche.toLowerCase() : null;
    const campaigns = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((c) => !niche || ((c as { niches?: string[] }).niches ?? []).map((n) => n.toLowerCase()).includes(niche));
    res.json({ campaigns });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

campaignsRouter.get('/:id', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const doc = await db().collection('campaigns').doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ message: 'Campaign not found' });
    res.json({ campaign: { id: doc.id, ...doc.data() } });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

campaignsRouter.patch('/:id', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const brandId = await myBrandId(uid);
    const ref = db().collection('campaigns').doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists) return res.status(404).json({ message: 'Campaign not found' });
    if (!brandId || doc.data()?.brandId !== brandId) return res.status(403).json({ message: 'Not your campaign' });

    const updates: Record<string, unknown> = {};
    if (req.body?.status !== undefined) {
      const allowed = ['draft', 'live', 'paused', 'closed'];
      if (!allowed.includes(req.body.status)) return res.status(400).json({ message: 'Invalid status' });
      updates.status = req.body.status;
    }
    if (req.body?.title !== undefined || req.body?.brief !== undefined || req.body?.budgetInr !== undefined) {
      const parsed = validateCampaignInput({ ...doc.data(), ...req.body });
      if (!parsed.ok) return res.status(400).json({ message: parsed.errors.join('; '), errors: parsed.errors });
      Object.assign(updates, parsed.value);
    }
    if (!Object.keys(updates).length) return res.status(400).json({ message: 'Nothing to update' });

    await ref.update(updates);
    const updated = await ref.get();
    res.json({ campaign: { id: updated.id, ...updated.data() } });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

campaignsRouter.post('/:id/invite', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const brandId = await myBrandId(uid);
    const campaignDoc = await db().collection('campaigns').doc(req.params.id).get();
    if (!campaignDoc.exists) return res.status(404).json({ message: 'Campaign not found' });
    if (!brandId || campaignDoc.data()?.brandId !== brandId) return res.status(403).json({ message: 'Not your campaign' });

    const influencerUid = typeof req.body?.influencerUid === 'string' ? req.body.influencerUid.trim() : '';
    if (!influencerUid) return res.status(400).json({ message: 'influencerUid is required' });
    const influencer = await db().collection('users').doc(influencerUid).get();
    if (!influencer.exists) return res.status(404).json({ message: 'Influencer not found' });

    const existing = await db()
      .collection('deals')
      .where('campaignId', '==', req.params.id)
      .where('influencerUid', '==', influencerUid)
      .limit(1)
      .get();
    if (!existing.empty) return res.status(409).json({ message: 'Already invited', dealId: existing.docs[0].id });

    const c = campaignDoc.data() as { budgetInr: number; deliverables: string[]; endDate?: string | null };
    const deal = {
      campaignId: req.params.id,
      brandId,
      influencerUid,
      stage: 'invited',
      amountInr: c.budgetInr,
      deliverables: c.deliverables ?? [],
      deadline: c.endDate ?? null,
      notes: null,
      updatedAt: new Date().toISOString(),
    };
    const dealId = crypto.randomUUID();
    await db().collection('deals').doc(dealId).set(deal);
    res.status(201).json({ deal: { id: dealId, ...deal } });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});
