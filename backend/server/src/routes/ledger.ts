import { Router, Request, Response } from 'express';
import { db } from '../utils/firebase';
import { authMiddleware, requireRegistered } from '../middleware/auth';
import { createRateLimit } from '../middleware/rateLimit';
import { computeBalance, requestPayout } from '../services/ledger';

export const ledgerRouter = Router();

const MIN_PAYOUT = 100;

const payoutRateLimit = createRateLimit({
  keyPrefix: 'ledger-payout',
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Too many payout requests. Please try again later.',
});

async function entriesFor(uid: string) {
  const snap = await db().collection('ledger').where('uid', '==', uid).get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as { type: string; amountInr: number; state: string }) }))
    .sort((a, b) => String((b as { createdAt?: string }).createdAt ?? '').localeCompare(String((a as { createdAt?: string }).createdAt ?? '')));
}

ledgerRouter.get('/', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const entries = await entriesFor(uid);
    res.json({ entries, balance: computeBalance(entries), currency: 'INR' });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

ledgerRouter.post('/payout-request', payoutRateLimit, authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const amount = Number(req.body?.amountInr);
    const idempotencyKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'].slice(0, 100) : null;

    try {
      const payout = await requestPayout(uid, amount, idempotencyKey, {
        method: req.body?.method,
        upiId: req.body?.upiId,
      });
      res.status(payout.idempotent ? 200 : 201).json({ payout, message: 'Payout request submitted' });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message });
    }
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});
