/**
 * Loads the default platform settings and creates the first super admin.
 * Safe to run more than once: existing settings and existing accounts are left untouched.
 *
 *   npm run db:seed
 *
 * The super admin's email and password come from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in .env.
 * If no password is set, a random one is generated and printed once.
 */
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { newPlayerCode } from "../lib/ids.ts";

const prisma = new PrismaClient();

const SETTINGS: Array<{ key: string; value: unknown; description: string; isPublic: boolean }> = [
  { key: "real_money_enabled", value: false, description: "Entry fees, prizes and payouts. Keep off until legal, age and payment-provider compliance is confirmed.", isPublic: true },
  { key: "default_entry_fee", value: 0, description: "Entry fee shown on new matches when real-money features are enabled.", isPublic: true },
  { key: "currency", value: "INR", description: "Three-letter currency code for prices.", isPublic: true },
  { key: "demo_payment_payee_name", value: "", description: "Payee name displayed on the demo-wallet payment page.", isPublic: false },
  { key: "demo_payment_base_url", value: "", description: "Site origin used by the demo-wallet QR and link. Blank uses APP_URL.", isPublic: false },
  { key: "match_duration_minutes", value: 45, description: "Expected length of a match; used for the result deadline.", isPublic: true },
  { key: "result_deadline_minutes", value: 30, description: "Time after the expected end of a match in which a result can be submitted.", isPublic: true },
  { key: "dispute_deadline_minutes", value: 60, description: "Time after a result is submitted in which the opponent can report it.", isPublic: true },
  { key: "ready_countdown_seconds", value: 10, description: "Countdown shown once both players are ready.", isPublic: true },
  { key: "max_active_matches_per_player", value: 0, description: "How many unfinished matches a player may have at once. 0 = no limit.", isPublic: true },
  { key: "price_pool_tiers", value: [50, 100, 150, 200, 250, 5000], description: "Quick-pick price-pool amounts shown when creating a match.", isPublic: true },
  { key: "price_pool_min", value: 50, description: "Smallest custom price pool a player may enter.", isPublic: true },
  { key: "price_pool_max", value: 100000, description: "Largest custom price pool a player may enter.", isPublic: true },
  { key: "cancellation_policy", value: "A match can be cancelled by its creator until play starts. Once both players are in, cancellation needs the platform's approval.", description: "Cancellation rules shown on the rules page.", isPublic: true },
  { key: "refund_policy", value: "No money is charged or refunded on this platform while real-money features are switched off.", description: "Refund rules shown on the rules page.", isPublic: true },
  { key: "price_pool_extra", value: [10], description: "Amounts allowed on their own, outside the minimum and step rule.", isPublic: true },
  { key: "price_pool_step", value: 50, description: "Custom price pools must be a multiple of this amount.", isPublic: true },
  { key: "match_rules", value: ["Play a 2-player classic game in the official app.", "Use the game name shown on your profile.", "Take a screenshot of the final result screen showing both player names.", "Submit the result within the deadline.", "Leaving the game early counts as a loss."], description: "Rules shown in the lobby and on the rules page.", isPublic: true },
  { key: "evidence_max_screenshot_mb", value: 8, description: "Largest screenshot upload, in megabytes.", isPublic: true },
  { key: "evidence_max_video_mb", value: 60, description: "Largest video upload, in megabytes.", isPublic: true },
  { key: "leaderboard_enabled", value: true, description: "Show the leaderboard to players.", isPublic: true },
  { key: "maintenance_mode", value: false, description: "When on, players cannot create or join matches.", isPublic: true },
  { key: "registration_enabled", value: true, description: "Allow new players to create accounts.", isPublic: true },
  { key: "username_change_cooldown_days", value: 30, description: "Days a player must wait between username changes (0 = no limit).", isPublic: true },
  { key: "game_name_change_cooldown_days", value: 1, description: "Days a player must wait between game-name changes (0 = no limit).", isPublic: true },
  { key: "cancel_after_join_allowed", value: true, description: "Whether the host may still cancel a match after an opponent has joined (before play begins).", isPublic: true },
  { key: "auto_finalize_verified_results", value: false, description: "Whether a result that passes automatic checks completes without admin review.", isPublic: false },
];

async function main() {
  let added = 0;
  for (const setting of SETTINGS) {
    const existing = await prisma.platformSetting.findUnique({ where: { key: setting.key }, select: { key: true } });
    if (existing) continue;
    await prisma.platformSetting.create({ data: { key: setting.key, value: setting.value as never, description: setting.description, isPublic: setting.isPublic } });
    added++;
  }
  console.log(`Settings: ${added} added, ${SETTINGS.length - added} already present.`);

  if (await prisma.user.count({ where: { role: "SUPER_ADMIN" } })) {
    console.log("Super admin: already exists, nothing changed.");
    return;
  }
  const email = (process.env.SEED_ADMIN_EMAIL || "admin@example.com").trim().toLowerCase();
  const generated = !process.env.SEED_ADMIN_PASSWORD;
  const password = process.env.SEED_ADMIN_PASSWORD || `${randomBytes(9).toString("base64url")}7a`;
  if (password.length < 8) throw new Error("SEED_ADMIN_PASSWORD must be at least 8 characters");
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) throw new Error(`An account with ${email} already exists but is not a super admin`);
  await prisma.user.create({
    data: {
      email, passwordHash: await bcrypt.hash(password, 12), role: "SUPER_ADMIN",
      profile: { create: { username: "superadmin", displayName: "Super Admin", playerCode: newPlayerCode() } },
      statistics: { create: {} },
    },
  });
  console.log(`Super admin created: ${email}`);
  if (generated) console.log(`Generated password (shown once, change it after signing in): ${password}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
