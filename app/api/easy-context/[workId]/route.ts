import type { NextRequest } from "next/server";
import { readEasyContext } from "@/lib/design-product";
import { errorResponse } from "@/lib/printine";

/**
 * GET /api/easy-context/{workId}?revision=
 * The approved semi-custom design: basePlate (product views), its Fabric design
 * data and background rules. `revision` pins an older approved revision (saved designs).
 */
export async function GET(request: NextRequest, context: { params: Promise<{ workId: string }> }) {
  try {
    const { workId } = await context.params;
    const revision = request.nextUrl.searchParams.get("revision");
    const data = await readEasyContext(workId, revision ? Number(revision) : undefined);
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    return errorResponse(cause);
  }
}
