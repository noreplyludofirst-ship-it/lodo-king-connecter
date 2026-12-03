import "server-only";
import { prisma } from "./prisma";

/** Defaults used when a setting has not been stored yet. Real-money features default to OFF. */
export const SETTING_DEFAULTS = {
  real_money_enabled: false,
  default_entry_fee: 0,
  currency: "INR",
  /** Payee label shown on the demo wallet payment screen. */
  demo_payment_payee_name: "",
  /** Optional public site origin used when forming demo-wallet QR targets; empty uses APP_URL. */
  demo_payment_base_url: "",
  match_duration_minutes: 45,
  result_deadline_minutes: 30,
  dispute_deadline_minutes: 60,
  ready_countdown_seconds: 10,
  max_active_matches_per_player: 0,
  /** Price-pool choices a player can pick when creating a match (in the platform currency). */
  price_pool_tiers: [50, 100, 150, 200, 250, 5000] as number[],
  /** Custom price pool: the smallest amount, the largest amount and the step amounts must move in. */
  price_pool_min: 50,
  price_pool_max: 100000,
  price_pool_step: 50,
  /** Amounts allowed on their own, outside the minimum and step rule. */
  price_pool_extra: [10] as number[],
  /** Shown to players on the rules page. Plain text. */
  cancellation_policy: "A match can be cancelled by its creator until play starts. Once both players are in, cancellation needs the platform's approval.",
  refund_policy: "No money is charged or refunded on this platform while real-money features are switched off.",
  match_rules: [] as string[],
  evidence_max_screenshot_mb: 8,
  evidence_max_video_mb: 60,
  leaderboard_enabled: true,
  maintenance_mode: false,
  auto_finalize_verified_results: false,
  registration_enabled: true,
  /** Days a player must wait between username changes (0 = no limit). */
  username_change_cooldown_days: 30,
  /** Days a player must wait between game-name changes (0 = no limit). */
  game_name_change_cooldown_days: 1,
  /** Whether the host may still cancel after an opponent has joined (before play begins). */
  cancel_after_join_allowed: true,
};
export type Settings = typeof SETTING_DEFAULTS;

/** All platform settings as one typed object; stored values with the wrong type fall back to the default. */
export async function getSettings(): Promise<Settings> {
  const rows = await prisma.platformSetting.findMany({ select: { key: true, value: true } });
  const settings = { ...SETTING_DEFAULTS } as Record<string, unknown>;
  for (const row of rows) {
    const fallback = (SETTING_DEFAULTS as Record<string, unknown>)[row.key];
    if (fallback === undefined) continue;
    const sameShape = Array.isArray(fallback)
      ? Array.isArray(row.value) && row.value.every((item) => (row.key === "price_pool_tiers" ? typeof item === "number" && item > 0 : typeof item === "string"))
      : typeof row.value === typeof fallback;
    if (sameShape) settings[row.key] = row.value;
  }
  return settings as Settings;
}
