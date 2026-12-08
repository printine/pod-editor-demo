import { randomUUID } from "node:crypto";
import { table, type TemplateRow } from "@/lib/storage";

const templates = table<TemplateRow>("templates");

/** GET /api/templates: adapters.templates.list ("My designs"). Content is fetched by get(). */
export async function GET() {
  const rows = await templates.all();
  return Response.json(rows.map(({ id, name, preview }) => ({ id, name, preview })));
}

/** POST /api/templates: adapters.templates.create. Body: { name, preview, content } */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { name?: unknown; preview?: unknown; content?: unknown } | null;
  if (!body || typeof body.name !== "string" || typeof body.preview !== "string" || !body.content || typeof body.content !== "object") {
    return Response.json({ error: "Send name, preview and content." }, { status: 400 });
  }
  const row = await templates.insert({
    id: randomUUID(), name: body.name.slice(0, 200) || "Untitled", preview: body.preview,
    content: body.content, createdAt: new Date().toISOString(),
  });
  return Response.json({ id: row.id }, { status: 201 });
}
