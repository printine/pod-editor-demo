import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Demo persistence: plain files under ./data. Replace with your own database,
 * object storage and user accounts. There is no per-user ownership here.
 */
const DATA_DIR = path.join(process.cwd(), "data");
const FILES_DIR = path.join(DATA_DIR, "files");

export const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg",
};
export const FILE_NAME = /^[a-f0-9-]{36}\.(png|jpg|webp|gif|svg)$/;
export const UUID = /^[a-f0-9-]{36}$/;

/** Stores an uploaded image and returns its file name, served by /api/files/{name}. */
export async function saveFile(file: Blob): Promise<string> {
  const ext = IMAGE_TYPES[file.type];
  if (!ext) throw new Error("Unsupported image type.");
  const name = `${randomUUID()}.${ext}`;
  await mkdir(FILES_DIR, { recursive: true });
  await writeFile(path.join(FILES_DIR, name), Buffer.from(await file.arrayBuffer()));
  return name;
}

export async function readStoredFile(name: string) {
  if (!FILE_NAME.test(name)) return null;
  return readFile(path.join(FILES_DIR, name)).catch(() => null);
}

export async function removeFile(name: string) {
  if (FILE_NAME.test(name)) await rm(path.join(FILES_DIR, name), { force: true });
}

export const fileUrl = (name: string) => `/api/files/${name}`;

/** A tiny JSON "table": one array per file. Fine for a demo, not for concurrent writers. */
export function table<T extends { id: string }>(name: "assets" | "templates" | "designs") {
  const file = path.join(DATA_DIR, `${name}.json`);
  const all = async (): Promise<T[]> => JSON.parse(await readFile(file, "utf8").catch(() => "[]"));
  const save = async (rows: T[]) => { await mkdir(DATA_DIR, { recursive: true }); await writeFile(file, JSON.stringify(rows)); };
  return {
    all,
    get: async (id: string) => (await all()).find(row => row.id === id) ?? null,
    insert: async (row: T) => { const rows = await all(); rows.unshift(row); await save(rows); return row; },
    remove: async (id: string) => {
      const rows = await all(), row = rows.find(item => item.id === id) ?? null;
      if (row) await save(rows.filter(item => item.id !== id));
      return row;
    },
  };
}

export type AssetRow = { id: string; name: string; file: string; width?: number; height?: number; createdAt: string };
export type TemplateRow = { id: string; name: string; preview: string; content: unknown; createdAt: string };
/** A saved final design. Full Custom keeps the Model version; semi-custom keeps the work revision. */
export type DesignRow = {
  id: string; kind: "full" | "easy";
  modelId: string; modelVersion: number; variantId?: string;
  workId?: string; workRevision?: number;
  designData: Record<string, Record<string, unknown>>;
  backgroundCustomized?: unknown; isPartiallyCustomized?: 1;
  preview: string | null; createdAt: string;
};
