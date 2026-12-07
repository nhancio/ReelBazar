import { Router, Request, Response } from 'express';
import { db } from '../utils/firebase';
import { authMiddleware, requireRole, requireRegistered } from '../middleware/auth';
import { ValidationError, normalizeString } from '../utils/validation';

export const brandsRouter = Router();

function normalizeOptionalString(value: unknown, max: number, field: string): string | null {
  if (value === undefined || value === null || value === '') return null;
  return normalizeString(value, { maxLength: max, allowEmpty: true }) ?? null;
}

brandsRouter.post('/', authMiddleware, requireRegistered, requireRole('brand'), async (req: Request, res: Response) => {
  try {
    const name = normalizeString(req.body?.name, { minLength: 1, maxLength: 120 })!;
    const uid = req.user!.id;

    const existing = await db().collection('brands').where('ownerUid', '==', uid).limit(1).get();
    if (!existing.empty) {
      return res.status(409).json({ message: 'You already own a brand', brand: { id: existing.docs[0].id, ...existing.docs[0].data() } });
    }

    const brandId = db().collection('brands').doc().id;
    const brand = {
      name,
      logoUrl: normalizeOptionalString(req.body?.logoUrl, 500, 'logoUrl'),
      industry: normalizeOptionalString(req.body?.industry, 80, 'industry'),
      website: normalizeOptionalString(req.body?.website, 200, 'website'),
      about: normalizeOptionalString(req.body?.about, 1000, 'about'),
      ownerUid: uid,
      createdAt: new Date().toISOString(),
    };

    await db().collection('brands').doc(brandId).set(brand);
    await db().collection('brandMembers').doc(`${brandId}_${uid}`).set({
      brandId,
      uid,
      orgRole: 'owner',
      createdAt: brand.createdAt,
    });

    res.status(201).json({ brand: { id: brandId, ...brand } });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(error instanceof ValidationError ? 400 : 500).json({
      message: error instanceof ValidationError ? message : 'Internal server error',
    });
  }
});

brandsRouter.get('/me', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const memberSnap = await db().collection('brandMembers').where('uid', '==', uid).limit(1).get();
    if (memberSnap.empty) return res.json({ brand: null });

    const brandId = memberSnap.docs[0].data().brandId as string;
    const doc = await db().collection('brands').doc(brandId).get();
    if (!doc.exists) return res.json({ brand: null });
    res.json({ brand: { id: doc.id, ...doc.data() } });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

brandsRouter.patch('/:id', authMiddleware, requireRegistered, requireRole('brand'), async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const brandId = req.params.id;
    const member = await db().collection('brandMembers').doc(`${brandId}_${uid}`).get();
    if (!member.exists) return res.status(403).json({ message: 'Not a member of this brand' });

    const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (req.body?.name !== undefined) updates.name = normalizeString(req.body.name, { minLength: 1, maxLength: 120 });
    if (req.body?.logoUrl !== undefined) updates.logoUrl = normalizeOptionalString(req.body.logoUrl, 500, 'logoUrl');
    if (req.body?.industry !== undefined) updates.industry = normalizeOptionalString(req.body.industry, 80, 'industry');
    if (req.body?.website !== undefined) updates.website = normalizeOptionalString(req.body.website, 200, 'website');
    if (req.body?.about !== undefined) updates.about = normalizeOptionalString(req.body.about, 1000, 'about');

    await db().collection('brands').doc(brandId).update(updates);
    const doc = await db().collection('brands').doc(brandId).get();
    res.json({ brand: { id: doc.id, ...doc.data() } });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(error instanceof ValidationError ? 400 : 500).json({
      message: error instanceof ValidationError ? message : 'Internal server error',
    });
  }
});
