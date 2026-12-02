import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { AVATAR_MAX_BYTES, detectImageType } from "@/lib/validation";

/** Uploaded files live outside the public folder and are served only through the app (see app/api/avatars). */
const AVATAR_DIR = path.join(process.cwd(), "storage", "avatars");
const NAME_PATTERN = /^[a-f0-9-]{36}-[a-f0-9]{12}\.(png|jpg|webp)$/;
export const AVATAR_CONTENT_TYPES = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" } as const;

/** Validates and stores a profile picture. Returns its in-app URL, or an error message. */
export async function saveAvatar(userId: string, file: File): Promise<{ url: string } | { error: string }> {
  if (file.size === 0) return { error: "Choose an image to upload" };
  if (file.size > AVATAR_MAX_BYTES) return { error: "Image must be 2 MB or smaller" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) return { error: "Upload a PNG, JPG or WebP image" };
  // The stored name is generated here; nothing from the uploaded file's name is used.
  const name = `${userId}-${randomBytes(6).toString("hex")}.${type}`;
  await mkdir(AVATAR_DIR, { recursive: true });
  await writeFile(path.join(AVATAR_DIR, name), bytes, { mode: 0o600 });
  return { url: `/api/avatars/${name}` };
}

export async function readAvatar(name: string) {
  if (!NAME_PATTERN.test(name)) return null;
  try {
    const data = await readFile(path.join(AVATAR_DIR, name));
    return { data, contentType: AVATAR_CONTENT_TYPES[name.split(".").pop() as keyof typeof AVATAR_CONTENT_TYPES] };
  } catch {
    return null;
  }
}

/** Removes a stored picture. Only files that belong to `userId` can be removed. */
export async function deleteAvatar(userId: string, url: string | null) {
  const name = url?.replace("/api/avatars/", "") ?? "";
  if (!NAME_PATTERN.test(name) || !name.startsWith(`${userId}-`)) return;
  await unlink(path.join(AVATAR_DIR, name)).catch(() => {});
}
