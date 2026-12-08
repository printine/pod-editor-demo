import { randomUUID } from "node:crypto";
import { fileUrl, saveFile, table, type DesignRow } from "@/lib/storage";

const MAX_DESIGN_BYTES = 32 * 1024 * 1024;
const MAX_PREVIEW_BYTES = 5 * 1024 * 1024;
const designs = table<DesignRow>("designs");
const isInt = (value: unknown) => Number.isSafeInteger(value) && Number(value) > 0;

/**
 * POST /api/designs: save a final design.
 * FormData:
 *   design  JSON. Full Custom: DesignerSaveInput without previewBlob + model_id / model_version.
 *                 Semi-custom: { kind: "easy", work_id, work_revision, model_id, model_version, design_data, background_customized }
 *   preview image (optional)
 * Store design_data exactly as received: it is what reopens the design later.
 */
export async function POST(request: Request) {
  const form = await request.formData();
  const raw = form.get("design"), preview = form.get("preview");
  if (typeof raw !== "string" || raw.length > MAX_DESIGN_BYTES) return Response.json({ error: "Send the design JSON (max 32 MB)." }, { status: 400 });
  let design: Record<string, unknown>;
  try { design = JSON.parse(raw); } catch { return Response.json({ error: "Invalid design JSON." }, { status: 400 }); }

  const kind = design.kind === "easy" ? "easy" : "full";
  const data = design.design_data;
  const valid = typeof design.model_id === "string" && isInt(design.model_version) && data && typeof data === "object" && !Array.isArray(data) &&
    (kind === "full" ? typeof design.variant_id === "string" : typeof design.work_id === "string" && isInt(design.work_revision));
  if (!valid) return Response.json({ error: "The design is missing its source or design_data." }, { status: 400 });

  let previewFile: string | null = null;
  if (preview instanceof Blob && preview.size > 0) {
    if (preview.size > MAX_PREVIEW_BYTES || !["image/png", "image/webp", "image/jpeg"].includes(preview.type)) {
      return Response.json({ error: "The preview must be a PNG, WebP or JPEG up to 5 MB." }, { status: 400 });
    }
    previewFile = await saveFile(preview);
  }
  const row = await designs.insert({
    id: randomUUID(), kind,
    modelId: design.model_id as string, modelVersion: design.model_version as number,
    ...(kind === "full" ? { variantId: design.variant_id as string }
      : { workId: design.work_id as string, workRevision: design.work_revision as number }),
    designData: data as DesignRow["designData"],
    backgroundCustomized: design.background_customized,
    isPartiallyCustomized: design.is_partially_customized === 1 ? 1 : undefined,
    preview: previewFile && fileUrl(previewFile), createdAt: new Date().toISOString(),
  });
  return Response.json({ id: row.id, preview: row.preview }, { status: 201 });
}
