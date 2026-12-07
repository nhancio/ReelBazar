import { Router, Request, Response } from 'express';
import { db } from '../utils/firebase';
import { authMiddleware, requireRegistered } from '../middleware/auth';
import { validateComplianceInput } from '../services/compliance';
import type { ComplianceStatus } from '@reelbazaar/config';

export const complianceRouter = Router();

const STATUS_FLOW: Record<ComplianceStatus, ComplianceStatus[]> = {
  missing: ['submitted'],
  submitted: ['verified'],
  verified: [],
};

complianceRouter.get('/', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const snap = await db().collection('complianceDocs').where('uid', '==', req.user!.id).get();
    res.json({ docs: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

complianceRouter.post('/', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const parsed = validateComplianceInput(req.body);
    if (!parsed.ok) return res.status(400).json({ message: parsed.errors.join('; '), errors: parsed.errors });

    const doc = { uid: req.user!.id, ...parsed.value, status: 'submitted', createdAt: new Date().toISOString() };
    const ref = await db().collection('complianceDocs').add(doc);
    res.status(201).json({ doc: { id: ref.id, ...doc } });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

complianceRouter.patch('/:id', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const ref = db().collection('complianceDocs').doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists) return res.status(404).json({ message: 'Document not found' });
    if (doc.data()?.uid !== req.user!.id) return res.status(403).json({ message: 'Not your document' });

    const next = req.body?.status as ComplianceStatus;
    const current = (doc.data()?.status ?? 'missing') as ComplianceStatus;
    if (!STATUS_FLOW[current]?.includes(next)) {
      return res.status(409).json({ message: `Cannot move ${current} -> ${next}` });
    }
    await ref.update({ status: next, updatedAt: new Date().toISOString() });
    res.json({ doc: { id: ref.id, ...(await ref.get()).data() } });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

complianceRouter.delete('/:id', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const ref = db().collection('complianceDocs').doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists) return res.status(404).json({ message: 'Document not found' });
    if (doc.data()?.uid !== req.user!.id) return res.status(403).json({ message: 'Not your document' });
    await ref.delete();
    res.status(204).end();
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});
