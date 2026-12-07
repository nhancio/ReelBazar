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

export type PayoutMethod = 'upi' | 'bank';

export interface PayoutDetails {
  method?: PayoutMethod | null;
  upiId?: string | null;
}

export interface PayoutResult {
  id: string;
  uid: string;
  amountInr: number;
  method: PayoutMethod | null;
  upiId: string | null;
  razorpayRef: string;
  idempotent: boolean;
}

export function validatePayoutInput(input: {
  amountInr: number;
  method?: unknown;
  upiId?: unknown;
}): { ok: true; value: { amountInr: number; method: PayoutMethod | null; upiId: string | null } } | { ok: false; error: string } {
  const { amountInr } = input;
  if (!Number.isInteger(amountInr) || amountInr < MIN_PAYOUT) {
    return { ok: false, error: `amountInr must be an integer of at least ₹${MIN_PAYOUT}` };
  }
  let method: PayoutMethod | null = null;
  if (input.method !== undefined && input.method !== null && input.method !== '') {
    if (input.method !== 'upi' && input.method !== 'bank') {
      return { ok: false, error: 'method must be upi or bank' };
    }
    method = input.method;
  }
  const rawUpi = typeof input.upiId === 'string' ? input.upiId.trim().slice(0, 100) : '';
  if (method === 'upi') {
    if (!rawUpi || !/^[^@\s]+@[^@\s]+$/.test(rawUpi)) {
      return { ok: false, error: 'A valid UPI ID (e.g. name@upi) is required for UPI payouts' };
    }
  }
  return { ok: true, value: { amountInr, method, upiId: method === 'upi' ? rawUpi : null } };
}

/** Shared by the ledger route and the Conductor request_payout tool. */
export async function requestPayout(
  uid: string,
  amountInr: number,
  idempotencyKey?: string | null,
  details?: { method?: unknown; upiId?: unknown },
): Promise<PayoutResult> {
  const parsed = validatePayoutInput({ amountInr, method: details?.method, upiId: details?.upiId });
  if (!parsed.ok) throw new Error(parsed.error);
  const { method, upiId } = parsed.value;

  const ledgerCol = db().collection('ledger');
  const livePayout = process.env.PAYOUTS_ENABLED === 'true' && razorpayEnabled();

  const reserved = await db().runTransaction(async (tx) => {
    const snap = await tx.get(ledgerCol.where('uid', '==', uid));

    if (idempotencyKey) {
      const existing = snap.docs.find((d) => d.data().idempotencyKey === idempotencyKey);
      if (existing) {
        const data = existing.data();
        return {
          id: existing.id,
          uid,
          amountInr: Math.abs(data.amountInr),
          method: (data.method as PayoutMethod | null) ?? null,
          upiId: (data.upiId as string | null) ?? null,
          razorpayRef: data.razorpayRef,
          idempotent: true,
        };
      }
    }

    const entries = snap.docs.map((d) => ({ id: d.id, ...(d.data() as LedgerLike) }));
    const balance = computeBalance(entries);
    if (amountInr > balance.available) {
      throw new Error(`Insufficient available balance. Available: ₹${balance.available}`);
    }

    const ref = ledgerCol.doc();
    const razorpayRef = livePayout ? `pending_${ref.id}` : `sim_${ref.id}`;
    tx.set(ref, {
      uid,
      type: 'payout',
      amountInr: -amountInr,
      state: 'pending',
      method,
      upiId,
      razorpayRef,
      idempotencyKey: idempotencyKey ?? null,
      createdAt: new Date().toISOString(),
    });
    return { id: ref.id, uid, amountInr, method, upiId, razorpayRef, idempotent: false };
  });

  if (reserved.idempotent || !livePayout) return reserved;

  try {
    const payout = await createPayout({ amountInRupees: amountInr, upiId, referenceId: `rava_${reserved.id}` });
    await ledgerCol.doc(reserved.id).update({ razorpayRef: payout.id });
    return { ...reserved, razorpayRef: payout.id };
  } catch (err) {
    // Release the reserved balance if the external payout provider rejects the call.
    await ledgerCol.doc(reserved.id).delete().catch(() => {});
    throw err;
  }
}
