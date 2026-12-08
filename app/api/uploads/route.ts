import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { fileUrl, IMAGE_TYPES, saveFile, table, type AssetRow } from "@/lib/storage";

const MAX_BYTES = 20 * 1024 * 1024;
const PURPOSES = ["asset", "design-data", "template-preview"];
const assets = table<AssetRow>("assets");
const toAsset = (row: AssetRow) => ({ id: row.id, name: row.name, url: fileUrl(row.file), width: row.width, height: row.height });

/**
 * POST /api/uploads: adapters.uploadImage
 * FormData: file, purpose, metadata (JSON, only for purpose=asset)
 * purpose=asset also records the image in "My images".
 */
export async function POST(request: NextRequest) {
  const form = await request.formData();
  const file = form.get("file"), purpose = String(form.get("purpose"));
  if (!(file instanceof File) || !PURPOSES.includes(purpose)) return Response.json({ error: "Send a file and a valid purpose." }, { status: 400 });
  if (!IMAGE_TYPES[file.type]) return Response.json({ error: "Use a PNG, JPEG, WebP, GIF or SVG image." }, { status: 415 });
  if (file.size > MAX_BYTES) return Response.json({ error: "Images must be 20 MB or smaller." }, { status: 413 });

  const name = await saveFile(file);
  if (purpose !== "asset") return Response.json({ url: fileUrl(name) });

  let metadata: { name?: string; width?: number; height?: number } = {};
  try { metadata = JSON.parse(String(form.get("metadata") ?? "{}")); } catch { /* optional */ }
  const row = await assets.insert({
    id: randomUUID(), file: name, name: metadata.name || file.name || "image",
    width: metadata.width, height: metadata.height, createdAt: new Date().toISOString(),
  });
  // A thumbnail service would also return thumbnailUrl / canvasThumbnailUrl / thumbnailScale here.
  return Response.json(toAsset(row));
}

/** GET /api/uploads?page=&pageSize=: adapters.assets.list ("My images"). */
export async function GET(request: NextRequest) {
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(request.nextUrl.searchParams.get("pageSize")) || 20));
  const rows = await assets.all();
  return Response.json({ items: rows.slice((page - 1) * pageSize, page * pageSize).map(toAsset), page, pageSize, total: rows.length });
}
