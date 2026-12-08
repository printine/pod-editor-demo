import { readManifest } from "@/lib/model";
import { errorResponse, printineFetch, PrintineError } from "@/lib/printine";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

/**
 * GET /api/model-assets/{modelId}/{version}/{assetId}/{filename}
 * Streams a Model image (print-area SVG, mockup layers) that needs the App key.
 * Only files listed in that version's manifest are served, so this is not an open proxy.
 */
export async function GET(request: Request, context: { params: Promise<{ modelId: string; version: string; assetId: string; filename: string }> }) {
  try {
    const { modelId, version, assetId, filename } = await context.params;
    const manifest = await readManifest(modelId, Number(version));
    if (manifest.assetFiles?.[assetId]?.fileName !== filename) throw new PrintineError("Unknown Model asset.", 404);
    const upstream = await printineFetch(
      `/v1/models/${modelId}/assets/${encodeURIComponent(assetId)}/${encodeURIComponent(filename)}?version=${manifest.version}`,
      request.signal,
    );
    const type = upstream.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    if (!IMAGE_TYPES.includes(type)) { await upstream.body?.cancel(); throw new PrintineError("Unexpected Model asset type.", 502); }
    return new Response(upstream.body, {
      headers: {
        "Content-Type": type,
        // Published versions are immutable; the URL includes the version.
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch (cause) {
    return errorResponse(cause);
  }
}
