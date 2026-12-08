import { readEasyContext } from "@/lib/design-product";
import { errorResponse, requestOrigin } from "@/lib/printine";

/**
 * GET /api/easy-context/{workId}
 * The approved semi-custom design (latest revision): basePlate (product views),
 * its Fabric design data and background rules.
 */
export async function GET(request: Request, context: { params: Promise<{ workId: string }> }) {
  try {
    const { workId } = await context.params;
    const data = await readEasyContext(workId, requestOrigin(request));
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    return errorResponse(cause);
  }
}
