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
