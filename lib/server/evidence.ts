import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

/**
 * Match evidence lives outside the public folder and is served only by an authorised route (app/api/evidence).
 * The stored path is generated here; file names from the uploader are never used.
 */
const EVIDENCE_DIR = path.join(process.cwd(), "storage", "evidence");

export async function saveEvidenceFile(matchId: string, bytes: Uint8Array, extension: string): Promise<string> {
  const dir = path.join(EVIDENCE_DIR, matchId);
  await mkdir(dir, { recursive: true });
  const storagePath = `${matchId}/${randomBytes(12).toString("hex")}.${extension}`;
  await writeFile(path.join(EVIDENCE_DIR, storagePath), bytes, { mode: 0o600 });
  return storagePath;
}

export async function readEvidenceFile(storagePath: string): Promise<Uint8Array | null> {
  if (!/^[0-9a-f-]{36}\/[0-9a-f]{24}\.(png|jpg|webp|mp4|webm)$/.test(storagePath)) return null;
  try {
    return new Uint8Array(await readFile(path.join(EVIDENCE_DIR, storagePath)));
  } catch {
    return null;
  }
}

/** Removes files written for a submission that failed part-way through. */
export async function deleteEvidenceFiles(storagePaths: string[]) {
  await Promise.all(storagePaths.map((storagePath) => unlink(path.join(EVIDENCE_DIR, storagePath)).catch(() => {})));
}

export const EVIDENCE_CONTENT_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", mp4: "video/mp4", webm: "video/webm" };
