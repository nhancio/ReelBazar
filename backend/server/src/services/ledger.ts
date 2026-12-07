import { db } from '../utils/firebase';
import { createPayout, razorpayEnabled } from '../utils/razorpay';

export interface LedgerLike {
  type: string;
  amountInr: number;
  state: string;
}

export interface Balance {
  pending: number;
  available: number;
  paid: number;
}

/** Pending payouts reserve available earnings so the same balance cannot be withdrawn twice. */
export function computeBalance(entries: LedgerLike[]): Balance {
  let pendingEarnings = 0;
  let availableEarnings = 0;
  let reservedPayouts = 0;
  let paidOut = 0;

  for (const e of entries) {
    if (e.type === 'earning') {
      if (e.state === 'pending') pendingEarnings += e.amountInr;
      if (e.state === 'available') availableEarnings += e.amountInr;
    } else if (e.type === 'payout') {
      if (e.state === 'pending') reservedPayouts += Math.abs(e.amountInr);
      if (e.state === 'paid') paidOut += Math.abs(e.amountInr);
    }
  }

  return {
    pending: pendingEarnings,
    available: Math.max(0, availableEarnings - reservedPayouts),
    paid: paidOut,
  };
}

export const MIN_PAYOUT = 100;

export interface PayoutResult {
  id: string;
  uid: string;
  amountInr: number;
  razorpayRef: string;
  idempotent: boolean;
}

/** Shared by the ledger route and the Conductor request_payout tool. */
export async function requestPayout(uid: string, amountInr: number, idempotencyKey?: string | null): Promise<PayoutResult> {
  if (!Number.isInteger(amountInr) || amountInr < MIN_PAYOUT) {
    throw new Error(`amountInr must be an integer of at least ₹${MIN_PAYOUT}`);
  }

  const snapshot = await db().collection('ledger').where('uid', '==', uid).get();
  const entries = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as LedgerLike) }));

  if (idempotencyKey) {
    const existing = await db().collection('ledger').where('idempotencyKey', '==', idempotencyKey).limit(1).get();
    if (!existing.empty) {
      const data = existing.docs[0].data();
      return { id: existing.docs[0].id, uid, amountInr: Math.abs(data.amountInr), razorpayRef: data.razorpayRef, idempotent: true };
    }
  }

  const balance = computeBalance(entries);
  if (amountInr > balance.available) {
    throw new Error(`Insufficient available balance. Available: ₹${balance.available}`);
  }

  const id = db().collection('ledger').doc().id;
  let razorpayRef = `sim_${id}`;
  if (process.env.PAYOUTS_ENABLED === 'true' && razorpayEnabled()) {
    const payout = await createPayout({ amountInRupees: amountInr, referenceId: `rava_${id}` });
    razorpayRef = payout.id;
  }

  await db().collection('ledger').doc(id).set({
    uid,
    type: 'payout',
    amountInr: -amountInr,
    state: 'pending',
    razorpayRef,
    idempotencyKey: idempotencyKey ?? null,
    createdAt: new Date().toISOString(),
  });

  return { id, uid, amountInr, razorpayRef, idempotent: false };
}
