import { removeFile, table, type AssetRow } from "@/lib/storage";

/** DELETE /api/uploads/{id}: adapters.assets.remove */
export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const row = await table<AssetRow>("assets").remove((await context.params).id);
  if (!row) return Response.json({ error: "Image not found." }, { status: 404 });
  await removeFile(row.file);
  return new Response(null, { status: 204 });
}
