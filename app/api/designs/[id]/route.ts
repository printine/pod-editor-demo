import { table, type DesignRow } from "@/lib/storage";

/** GET /api/designs/{id}: a saved design, used to reopen the editor (initialDesignData). */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const row = await table<DesignRow>("designs").get((await context.params).id);
  return row ? Response.json(row, { headers: { "Cache-Control": "no-store" } }) : Response.json({ error: "Design not found." }, { status: 404 });
}
