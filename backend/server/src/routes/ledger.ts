import { Router, Request, Response } from 'express';
import { db } from '../utils/firebase';
import { authMiddleware, requireRegistered } from '../middleware/auth';
import { createRateLimit } from '../middleware/rateLimit';
import { computeBalance } from '../services/ledger';
import { createPayout, razorpayEnabled } from '../utils/razorpay';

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
    if (!Number.isInteger(amount) || amount < MIN_PAYOUT) {
      return res.status(400).json({ message: `amountInr must be an integer of at least ₹${MIN_PAYOUT}` });
    }

    const idempotencyKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'].slice(0, 100) : null;
    if (idempotencyKey) {
      const existing = await db().collection('ledger').where('idempotencyKey', '==', idempotencyKey).limit(1).get();
      if (!existing.empty) return res.json({ entry: { id: existing.docs[0].id, ...existing.docs[0].data() }, idempotent: true });
    }

    const entries = await entriesFor(uid);
    const balance = computeBalance(entries);
    if (amount > balance.available) {
      return res.status(400).json({ message: `Insufficient available balance. Available: ₹${balance.available}` });
    }

    const id = (await db().collection('ledger').doc().id) as string;
    let razorpayRef = `sim_${id}`;
    if (process.env.PAYOUTS_ENABLED === 'true' && razorpayEnabled()) {
      const payout = await createPayout({ amountInRupees: amount, referenceId: `rava_${id}` });
      razorpayRef = payout.id;
    }

    const entry = {
      uid,
      type: 'payout',
      amountInr: -amount,
      state: 'pending',
      razorpayRef,
      idempotencyKey,
      createdAt: new Date().toISOString(),
    };
    await db().collection('ledger').doc(id).set(entry);
    res.status(201).json({ entry: { id, ...entry }, message: 'Payout request submitted' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ message: message.includes('not configured') ? message : 'Internal server error' });
  }
});
