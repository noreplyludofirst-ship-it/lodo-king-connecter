/**
 * Automatic checks on submitted evidence (Milestone 6).
 * OCR is only an assistant: these checks look for names and flag problems for a human. They never prove a screenshot is genuine.
 */

export type VerificationStatus = "PASSED" | "NEEDS_REVIEW" | "FAILED";
export type Flag =
  | "no_readable_text" | "low_ocr_confidence" | "ocr_unavailable"
  | "missing_player_name" | "identity_mismatch" | "winner_mismatch" | "winner_not_detected"
  | "reused_screenshot" | "file_too_small";

export type PlayerNames = { slot: 1 | 2; platformName: string; gameName: string | null };

const normalise = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const WIN_WORDS = /\b(win|wins|won|winner|victory|victorious)\b/i;

/** Does a game name appear in the OCR text? Spaces, case and punctuation are ignored, as OCR often adds or drops them. */
export function nameAppears(text: string, gameName: string): boolean {
  const needle = normalise(gameName);
  return needle.length > 0 && normalise(text).includes(needle);
}

/** Which player the text seems to name as the winner: the game name on the same line as a win word. */
export function detectWinnerSlot(text: string, players: PlayerNames[]): 1 | 2 | null {
  const lines = text.split(/\r?\n/).filter((line) => WIN_WORDS.test(line));
  const found = new Set<1 | 2>();
  for (const line of lines) {
    for (const player of players) {
      if (player.gameName && nameAppears(line, player.gameName)) found.add(player.slot);
    }
  }
  return found.size === 1 ? [...found][0] : null;
}

export type VerificationInput = {
  text: string;
  ocrConfidence: number | null;
  sizeBytes: number;
  players: PlayerNames[];
  declaredWinnerSlot: 1 | 2 | null; // null = draw
  reusedElsewhere: boolean;
};

export type VerificationResult = {
  status: VerificationStatus;
  flags: Flag[];
  details: {
    namesFound: Record<string, boolean>;
    detectedWinnerSlot: 1 | 2 | null;
    declaredWinnerSlot: 1 | 2 | null;
    ocrConfidence: number | null;
    textLength: number;
    note: string;
  };
};

export const VERIFICATION_NOTE = "Automatic checks help reviewers. They do not prove the screenshot is genuine.";

/** Turns OCR output and the declared result into a status and flags. Any flag other than 'no readable text' sends the result to review. */
export function verifyEvidence(input: VerificationInput): VerificationResult {
  const flags: Flag[] = [];
  const text = input.text ?? "";
  const confidence = input.ocrConfidence;
  const namesFound: Record<string, boolean> = {};
  for (const player of input.players) {
    const found = player.gameName ? nameAppears(text, player.gameName) : false;
    namesFound[`player${player.slot}`] = found;
  }
  const detectedWinnerSlot = detectWinnerSlot(text, input.players);

  if (input.sizeBytes < 5000) flags.push("file_too_small");
  if (text.trim().length < 5) flags.push("no_readable_text");
  if (confidence !== null && confidence < 50) flags.push("low_ocr_confidence");
  if (confidence === null) flags.push("ocr_unavailable");
  const found = input.players.filter((player) => player.gameName && namesFound[`player${player.slot}`]).length;
  if (found === 0 && text.trim().length >= 5) flags.push("identity_mismatch");
  else if (found < input.players.length) flags.push("missing_player_name");
  if (input.declaredWinnerSlot !== null) {
    if (detectedWinnerSlot === null) flags.push("winner_not_detected");
    else if (detectedWinnerSlot !== input.declaredWinnerSlot) flags.push("winner_mismatch");
  }
  if (input.reusedElsewhere) flags.push("reused_screenshot");

  // Empty text is only a hard failure when OCR actually ran; if OCR is unavailable the result simply goes to review.
  const hardFail = flags.includes("file_too_small") || (confidence !== null && flags.includes("no_readable_text"));
  const status: VerificationStatus = hardFail ? "FAILED" : flags.length === 0 ? "PASSED" : "NEEDS_REVIEW";
  return {
    status, flags,
    details: { namesFound, detectedWinnerSlot, declaredWinnerSlot: input.declaredWinnerSlot, ocrConfidence: confidence, textLength: text.length, note: VERIFICATION_NOTE },
  };
}

export const FLAG_LABELS: Record<Flag, string> = {
  no_readable_text: "No readable text",
  low_ocr_confidence: "Text is hard to read",
  ocr_unavailable: "Text reading was unavailable",
  missing_player_name: "A player's game name was not found",
  identity_mismatch: "Neither game name was found",
  winner_mismatch: "The screenshot names a different winner",
  winner_not_detected: "Winner could not be read",
  reused_screenshot: "Same screenshot used in another match",
  file_too_small: "File is too small to be a result screen",
};
