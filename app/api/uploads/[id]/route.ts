import { storage } from "@/lib/storage";
import { visitor } from "@/lib/visitor";

/** DELETE /api/uploads/{id}: adapters.assets.remove. Only the visitor who uploaded the image can remove it. */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const store = storage();
  const row = await store.removeAsset(visitor(request).id, (await context.params).id);
  if (!row) return Response.json({ error: "Image not found." }, { status: 404 });
  await store.deleteFile(row.file);
  return new Response(null, { status: 204 });
}
