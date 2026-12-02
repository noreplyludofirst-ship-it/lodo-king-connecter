/** Player-management rules (Milestone 8). Pure, so they are tested directly and used by the server before every change. */
import type { AccountStatus, Role } from "./auth/roles.ts";

export type AccountAction = "SUSPEND" | "RESTRICT" | "REACTIVATE";
export const ACCOUNT_ACTIONS: readonly AccountAction[] = ["SUSPEND", "RESTRICT", "REACTIVATE"];

/** Admins act on player accounts only. Admin and super-admin accounts are changed by a super admin through other tools. */
export function canManageAccount(actor: { id: string; role: Role; status: AccountStatus }, target: { id: string; role: Role }): string | null {
  if (actor.status !== "ACTIVE") return "Your admin account is not active";
  if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") return "You are not allowed to manage players";
  if (actor.id === target.id) return "You cannot change your own account here";
  if (target.role !== "PLAYER") return "Admin accounts cannot be changed from the player list";
  return null;
}

/** The resulting status of an action, or an error when the change does not make sense from the current status. */
export function nextAccountStatus(current: AccountStatus, action: AccountAction): { status: AccountStatus } | { error: string } {
  if (action === "SUSPEND") return current === "SUSPENDED" ? { error: "This account is already suspended" } : { status: "SUSPENDED" };
  if (action === "RESTRICT") {
    if (current === "RESTRICTED") return { error: "This account is already restricted" };
    if (current === "SUSPENDED") return { error: "Reactivate the account before restricting it" };
    return { status: "RESTRICTED" };
  }
  return current === "ACTIVE" ? { error: "This account is already active" } : { status: "ACTIVE" };
}

export const reasonError = (reason: string) => (reason.trim().length >= 5 ? null : "Write a reason of at least 5 characters");

export type PlayerActivity = {
  flaggedResults: number; // results the player submitted that the automatic checks flagged or could not read
  voidedResults: number; // results the player submitted that an admin voided
  reportsRaised: number; // reports the player filed against an opponent's result
  reportsReceived: number; // reports filed against results the player submitted
  cancelledMatches: number; // matches the player created that were cancelled
};

/** Plain signals an admin reviews. They prompt a look at the account; they do not decide anything on their own. */
export function suspiciousSignals(activity: PlayerActivity): string[] {
  const signals: string[] = [];
  if (activity.flaggedResults >= 2) signals.push(`${activity.flaggedResults} submitted results were flagged by automatic checks`);
  if (activity.voidedResults >= 1) signals.push(`${activity.voidedResults} submitted result${activity.voidedResults === 1 ? " was" : "s were"} voided by an admin`);
  if (activity.reportsReceived >= 2) signals.push(`${activity.reportsReceived} reports were filed against this player's results`);
  if (activity.reportsRaised >= 3) signals.push(`${activity.reportsRaised} reports were filed by this player`);
  if (activity.cancelledMatches >= 3) signals.push(`${activity.cancelledMatches} matches created by this player were cancelled`);
  return signals;
}
