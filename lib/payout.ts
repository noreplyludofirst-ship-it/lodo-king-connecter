/**
 * Preview of how a stake would split between the players (Milestone 10 / pricing).
 * This only calculates and displays numbers. No money is charged, held or paid while real-money features are off.
 */
export const PLATFORM_FEE_PERCENT = 5;

export function payoutPreview(stake: number, feePercent = PLATFORM_FEE_PERCENT) {
  const pool = Math.round(stake * 2 * 100) / 100; // both players stake the same amount
  const fee = Math.round(((pool * feePercent) / 100) * 100) / 100;
  const winner = Math.round((pool - fee) * 100) / 100;
  return { stake, pool, fee, winner };
}
