/** Groups notification types into the filters shown on the notifications page (Milestone 11). Pure. */
export const NOTIFICATION_FILTERS = ["all", "unread", "matches", "results", "reports", "account"] as const;
export type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number];

const CATEGORY_TYPES: Record<Exclude<NotificationFilter, "all" | "unread">, readonly string[]> = {
  matches: ["match_created", "match_joined", "match_left", "match_starting", "match_in_progress", "match_cancelled"],
  results: ["result_submitted", "result_submitted_self", "result_final", "result_rejected"],
  reports: ["result_reported", "dispute_evidence", "dispute_closed", "admin_review"],
  account: ["account_status"],
};

/** The notification types a filter includes, or null for "all" and "unread" (which are not type-based). */
export function typesFor(filter: NotificationFilter): readonly string[] | null {
  if (filter === "all" || filter === "unread") return null;
  return CATEGORY_TYPES[filter];
}

/** Two notifications are duplicates when they go to the same person with the same type, text and link within this window. */
export const DUPLICATE_WINDOW_MS = 30_000;
