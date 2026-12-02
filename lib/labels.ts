/** Plain-language labels for verification and dispute states, shared by player and admin screens. */
export const VERIFICATION_LABELS: Record<string, string> = {
  PENDING: "Not checked yet", PASSED: "Automatic checks passed", NEEDS_REVIEW: "Needs a human check", FAILED: "Evidence unreadable", OVERRIDDEN: "Decided by admin",
};
export const DISPUTE_LABELS: Record<string, string> = {
  SUBMITTED: "Reported", UNDER_REVIEW: "Under review", EVIDENCE_REQUESTED: "More evidence requested", RESOLVED: "Resolved", REJECTED: "Report rejected",
};
export const disputeLabel = (status: string | null | undefined) => (status ? DISPUTE_LABELS[status] ?? status : "No report");
