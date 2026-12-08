import type { NextRequest } from "next/server";
import { apiBaseUrl, errorResponse, printineFetch, PrintineError, requestOrigin } from "@/lib/printine";

/**
 * GET /api/v1/editor/*: the editor's public asset library (fonts, shapes, clipart).
 *
 * PrintineDesigner requests these paths from its own origin by default
 * (`assetBaseUrl`), so the browser never holds the App key. Lists are relayed
 * with their file URLs rewritten from the Gateway to this app; files are streamed.
 * Requires a key with assets:read.
 *
 * A real store should also check that the caller has an editing session and rate-limit it.
 */

const PREFIX = "/api/v1/editor/";
const SEGMENT = /^[A-Za-z0-9_-]{1,140}$/;

function route(parts: string[], query: URLSearchParams) {
  if (parts.some(part => !/^[A-Za-z0-9_.-]{1,140}$/.test(part) || part === "." || part === "..")) return null;
  const [kind, id, action, filename] = parts;
  const list = parts.length === 1 && ["fonts", "shapes", "clipart-categories", "cliparts"].includes(kind);
  const image = parts.length === 4 && SEGMENT.test(id) && (
    (["shapes", "cliparts"].includes(kind) && ["file", "thumbnail"].includes(action)) ||
    (kind === "clipart-categories" && action === "thumbnail")
  ) && /^(asset|thumbnail)\.(svg|png|jpe?g|webp|gif)$/.test(filename);
  const font = parts.length === 6 && kind === "fonts" && SEGMENT.test(id) && action === "variants" &&
    SEGMENT.test(parts[3]) && parts[4] === "file" && /^font\.(woff2?|ttf|ttc|otf)$/.test(parts[5]);
  if (!list && !image && !font) return null;
  const allowed = list ? ["page", "limit", "search", "category_id"] : ["v"];
  for (const key of query.keys()) if (!allowed.includes(key) || query.getAll(key).length !== 1) return null;
  return { path: PREFIX + parts.join("/") + (query.size ? `?${query}` : ""), list };
}

/** Points every Gateway editor-file URL in a catalog at this app's proxy. */
function rewriteUrls(value: unknown, from: string, to: string): unknown {
  if (typeof value === "string") return value.startsWith(from) ? to + value.slice(from.length) : value;
  if (Array.isArray(value)) return value.map(item => rewriteUrls(item, from, to));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, rewriteUrls(item, from, to)]));
  }
  return value;
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  try {
    const target = route((await context.params).path, request.nextUrl.searchParams);
    if (!target) throw new PrintineError("Unknown editor asset path.", 404);
    const upstream = await printineFetch(target.path, request.signal);

    if (target.list) {
      const catalog = rewriteUrls(await upstream.json(), apiBaseUrl() + PREFIX, requestOrigin(request) + PREFIX);
      return Response.json(catalog, { headers: { "Cache-Control": "no-store" } });
    }
    return new Response(upstream.body, {
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch (cause) {
    return errorResponse(cause);
  }
}
