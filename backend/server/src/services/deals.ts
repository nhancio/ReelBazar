import crypto from 'node:crypto';
import type { DealStage } from '@reelbazaar/config';
import { db } from '../utils/firebase';

export const STAGE_ORDER: DealStage[] = [
  'invited',
  'negotiating',
  'accepted',
  'in_progress',
  'submitted',
  'approved',
  'paid',
];

type Actor = 'brand' | 'influencer';
type Transition = { from: DealStage; to: DealStage; actor: Actor };

const TRANSITIONS: Transition[] = [
  { from: 'invited', to: 'negotiating', actor: 'influencer' },
  { from: 'invited', to: 'accepted', actor: 'influencer' },
  { from: 'invited', to: 'declined', actor: 'influencer' },
  { from: 'negotiating', to: 'accepted', actor: 'influencer' },
  { from: 'negotiating', to: 'declined', actor: 'influencer' },
  { from: 'negotiating', to: 'accepted', actor: 'brand' },
  { from: 'negotiating', to: 'declined', actor: 'brand' },
  { from: 'accepted', to: 'in_progress', actor: 'influencer' },
  { from: 'in_progress', to: 'submitted', actor: 'influencer' },
  { from: 'submitted', to: 'in_progress', actor: 'brand' },
  { from: 'submitted', to: 'approved', actor: 'brand' },
  { from: 'approved', to: 'paid', actor: 'brand' },
];

export const PLATFORM_COMMISSION_RATE = 0.1;

export interface CommissionSplit {
  grossAmountInr: number;
  platformFeeInr: number;
  creatorNetInr: number;
  commissionRate: number;
}

export function computeCommissionSplit(
  grossAmountInr: number,
  rate = PLATFORM_COMMISSION_RATE,
): CommissionSplit {
  const gross = Math.max(0, Math.round(grossAmountInr));
  const platformFeeInr = Math.round(gross * rate);
  const creatorNetInr = Math.max(0, gross - platformFeeInr);
  return {
    grossAmountInr: gross,
    platformFeeInr,
    creatorNetInr,
    commissionRate: rate,
  };
}

export function canTransition(stage: DealStage, next: DealStage, actor: Actor): boolean {
  return TRANSITIONS.some((t) => t.from === stage && t.to === next && t.actor === actor);
}

/** Keeps the creator's earning ledger entry aligned with deal stage transitions across routes and Conductor. */
export async function syncLedgerForDealStage(
  dealId: string,
  uid: string,
  next: DealStage | undefined,
  amountInr: number,
): Promise<void> {
  if (next !== 'submitted' && next !== 'approved' && next !== 'paid') return;

  const targetState = next === 'submitted' ? 'pending' : next === 'approved' ? 'available' : 'paid';
  const split = computeCommissionSplit(amountInr);
  const existing = await db().collection('ledger').where('dealId', '==', dealId).limit(1).get();
  const now = new Date().toISOString();

  if (existing.empty) {
    await db().collection('ledger').doc(crypto.randomUUID()).set({
      uid,
      dealId,
      type: 'earning',
      amountInr: split.creatorNetInr,
      grossAmountInr: split.grossAmountInr,
      platformFeeInr: split.platformFeeInr,
      commissionRate: split.commissionRate,
      state: targetState,
      createdAt: now,
    });
    return;
  }

  if (next === 'submitted') return;
  await existing.docs[0].ref.update({
    state: targetState,
    amountInr: split.creatorNetInr,
    grossAmountInr: split.grossAmountInr,
    platformFeeInr: split.platformFeeInr,
    commissionRate: split.commissionRate,
    updatedAt: now,
  });
}
