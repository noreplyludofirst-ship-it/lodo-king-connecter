/* Match status model (PRD section 7). Pure module: the single source of truth for labels and allowed transitions. */

export const MATCH_STATUSES = [
  "CREATED", "WAITING_FOR_PLAYERS", "READY", "STARTING", "IN_PROGRESS", "AWAITING_RESULT",
  "AWAITING_VERIFICATION", "VERIFIED", "DISPUTED", "UNDER_ADMIN_REVIEW", "COMPLETED", "CANCELLED",
] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  CREATED: "Created", WAITING_FOR_PLAYERS: "Waiting for players", READY: "Ready", STARTING: "Starting", IN_PROGRESS: "In progress",
  AWAITING_RESULT: "Awaiting result", AWAITING_VERIFICATION: "Awaiting verification", VERIFIED: "Verified", DISPUTED: "Disputed",
  UNDER_ADMIN_REVIEW: "Under admin review", COMPLETED: "Completed", CANCELLED: "Cancelled",
};

export type StatusTone = "neutral" | "info" | "progress" | "warning" | "danger" | "success";
export const MATCH_STATUS_TONES: Record<MatchStatus, StatusTone> = {
  CREATED: "neutral", WAITING_FOR_PLAYERS: "info", READY: "info", STARTING: "progress", IN_PROGRESS: "progress",
  AWAITING_RESULT: "warning", AWAITING_VERIFICATION: "warning", VERIFIED: "success", DISPUTED: "danger",
  UNDER_ADMIN_REVIEW: "danger", COMPLETED: "success", CANCELLED: "neutral",
};

/** Allowed next statuses. The same table is enforced in the database by a trigger. */
export const MATCH_TRANSITIONS: Record<MatchStatus, readonly MatchStatus[]> = {
  CREATED: ["WAITING_FOR_PLAYERS", "CANCELLED"],
  WAITING_FOR_PLAYERS: ["READY", "CANCELLED"],
  READY: ["STARTING", "WAITING_FOR_PLAYERS", "CANCELLED"],
  STARTING: ["IN_PROGRESS", "READY", "CANCELLED"],
  IN_PROGRESS: ["AWAITING_RESULT", "UNDER_ADMIN_REVIEW", "CANCELLED"],
  AWAITING_RESULT: ["AWAITING_VERIFICATION", "UNDER_ADMIN_REVIEW", "CANCELLED"],
  AWAITING_VERIFICATION: ["VERIFIED", "DISPUTED", "UNDER_ADMIN_REVIEW"],
  VERIFIED: ["COMPLETED", "DISPUTED"],
  DISPUTED: ["UNDER_ADMIN_REVIEW"],
  UNDER_ADMIN_REVIEW: ["COMPLETED", "CANCELLED", "AWAITING_RESULT"],
  COMPLETED: [],
  CANCELLED: [],
};

export const canTransition = (from: MatchStatus, to: MatchStatus) => MATCH_TRANSITIONS[from].includes(to);
export const isFinalStatus = (status: MatchStatus) => status === "COMPLETED" || status === "CANCELLED";
/** Statuses in which a player may still cancel their own match (before play begins). */
export const PLAYER_CANCELLABLE: readonly MatchStatus[] = ["CREATED", "WAITING_FOR_PLAYERS", "READY"];
