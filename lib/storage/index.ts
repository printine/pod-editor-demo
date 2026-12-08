import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cloudflareStorage } from "./cloudflare";
import { localStorage } from "./local";

/**
 * Where uploaded images live. The API routes only talk to this interface, so
 * swapping the backend (S3, another object store, your own database) means
 * writing one more implementation.
 *
 * - On Cloudflare (`npm run preview`, `npm run deploy`): files in R2, the
 *   "My images" list in D1. See wrangler.jsonc.
 * - In `npm run dev`: files under ./data, no Cloudflare setup needed.
 */
export type Storage = {
  putFile(name: string, file: Blob): Promise<void>;
  getFile(name: string): Promise<ReadableStream | null>;
  deleteFile(name: string): Promise<void>;
  /** One visitor's "My images", newest first. */
  listAssets(owner: string, offset: number, limit: number): Promise<{ rows: AssetRow[]; total: number }>;
  insertAsset(row: AssetRow): Promise<void>;
  /** Removes the visitor's own row and returns it, or null if they have no such row. */
  removeAsset(owner: string, id: string): Promise<AssetRow | null>;
};

/** One entry in "My images". `owner` is the visitor ID, `file` the stored file name. */
export type AssetRow = { id: string; owner: string; name: string; file: string; width?: number; height?: number; createdAt: string };

export const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg",
};
export const FILE_NAME = /^[a-f0-9-]{36}\.(png|jpg|webp|gif|svg)$/;

/** Uses the Cloudflare bindings when they exist, local files otherwise. */
export function storage(): Storage {
  try {
    const { env } = getCloudflareContext();
    if (env.UPLOADS && env.DB) return cloudflareStorage(env.UPLOADS, env.DB);
  } catch {
    // Not running on Cloudflare (plain `next dev`).
  }
  return localStorage();
}

/** Stores an uploaded image under a new random name and returns that name. */
export async function saveFile(file: Blob): Promise<string> {
  const ext = IMAGE_TYPES[file.type];
  if (!ext) throw new Error("Unsupported image type.");
  const name = `${crypto.randomUUID()}.${ext}`;
  await storage().putFile(name, file);
  return name;
}

/** Same-origin URL the browser loads a stored file from. */
export const fileUrl = (name: string) => `/api/files/${name}`;
