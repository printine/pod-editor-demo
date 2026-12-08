import type { NextRequest } from "next/server";
import { readManifest, readModel, toBasePlate } from "@/lib/model";
import { errorResponse, PrintineError } from "@/lib/printine";

/**
 * GET /api/base-plate/{modelId}?variant=
 * Everything PrintineDesigner needs to start: basePlate of the published version,
 * the variant ID (its `productId` prop) and display info.
 */
export async function GET(request: NextRequest, context: { params: Promise<{ modelId: string }> }) {
  try {
    const { modelId } = await context.params;
    const query = request.nextUrl.searchParams;
    const model = await readModel(modelId);
    const version = model.publishedVersion;
    const manifest = await readManifest(modelId, version);

    const requested = query.get("variant");
    if (requested && !manifest.variants.some(item => item.id === requested)) throw new PrintineError("This variant is not part of the Model.", 404);
    // A Model without variants is edited under its own ID.
    const variantId = requested || manifest.variants[0]?.id || modelId;

    return Response.json({
      modelId, version, variantId,
      basePlate: toBasePlate(manifest),
      productInfo: { title: model.name || model.title || modelId, variantTitle: variantId },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    return errorResponse(cause);
  }
}
