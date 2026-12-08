import { table, type TemplateRow } from "@/lib/storage";

const templates = table<TemplateRow>("templates");
type Context = { params: Promise<{ id: string }> };

/** GET /api/templates/{id}: adapters.templates.get */
export async function GET(_request: Request, context: Context) {
  const row = await templates.get((await context.params).id);
  return row ? Response.json({ content: row.content }) : Response.json({ error: "Design not found." }, { status: 404 });
}

/** DELETE /api/templates/{id}: adapters.templates.remove */
export async function DELETE(_request: Request, context: Context) {
  const row = await templates.remove((await context.params).id);
  return row ? new Response(null, { status: 204 }) : Response.json({ error: "Design not found." }, { status: 404 });
}
