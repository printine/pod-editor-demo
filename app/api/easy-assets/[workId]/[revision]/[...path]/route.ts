import { easyAssetPath } from "@/lib/design-product";
import { errorResponse, printineFetch, PrintineError } from "@/lib/printine";

const TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml", "font/woff", "font/woff2", "font/ttf", "font/otf"];

/**
 * GET /api/easy-assets/{workId}/{revision}/{...path}
 * Streams the images and fonts of an approved semi-custom work, which need the App key.
 */
export async function GET(request: Request, context: { params: Promise<{ workId: string; revision: string; path: string[] }> }) {
  try {
    const { workId, revision, path } = await context.params;
    const target = easyAssetPath(workId, revision, path);
    if (!target) throw new PrintineError("Unknown design resource.", 404);
    const upstream = await printineFetch(target, request.signal);
    const type = upstream.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    if (!TYPES.includes(type)) { await upstream.body?.cancel(); throw new PrintineError("Unexpected design resource type.", 502); }
    return new Response(upstream.body, {
      headers: {
        "Content-Type": type,
        // An approved revision never changes; the URL includes it.
        "Cache-Control": "private, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch (cause) {
    return errorResponse(cause);
  }
}
