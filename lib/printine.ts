/** Server-side Printine Gateway client. The App key never leaves this module. */

export class PrintineError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export function apiBaseUrl() {
  const url = new URL(process.env.PRINTINE_API_BASE_URL || "https://api.printine.dev");
  if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
    throw new Error("PRINTINE_API_BASE_URL must use HTTPS (or loopback HTTP).");
  }
  return url.origin;
}

/**
 * Origin the browser opened this app at, taken from the request itself, so the
 * same code works on localhost, workers.dev, a custom domain or behind a proxy.
 * Asset URLs handed to the SDK are rewritten to it. The headers come first
 * because a Node server reports its own hostname in `request.url`. They only
 * shape the response to the same request (never cached), so trusting them is fine.
 */
export function requestOrigin(request: Request) {
  return originFromHeaders(request.headers, new URL(request.url));
}

/**
 * The same, from request headers alone (`headers()` in metadata, robots and sitemap).
 * Without a forwarded protocol, loopback hosts are http and everything else https.
 */
export function originFromHeaders(headers: Headers, url?: URL) {
  const first = (name: string) => headers.get(name)?.split(",")[0].trim() || undefined;
  const host = first("x-forwarded-host") ?? first("host") ?? url?.host ?? "localhost:3000";
  const loopback = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const protocol = first("x-forwarded-proto") ?? url?.protocol.replace(":", "") ?? (loopback ? "http" : "https");
  return new URL(`${protocol}://${host}`).origin;
}

function appKey() {
  const key = process.env.PRINTINE_APP_KEY?.trim();
  if (!key) throw new PrintineError("PRINTINE_APP_KEY is not set: add it to .env locally, or as a Worker secret on Cloudflare.", 503);
  return key;
}

/**
 * GET a Gateway path with the App key. Browser headers and cookies are never forwarded.
 * The timeout covers waiting for the response to start, not downloading it: large
 * design images can take longer than that to stream. `signal` (the browser request)
 * still cancels the whole transfer. A failed connection is retried once: these are
 * read-only GETs, and a dropped connection is common on long-distance links.
 */
export async function printineFetch(path: string, signal?: AbortSignal): Promise<Response> {
  const key = appKey();
  let response: Response | undefined;
  for (let attempt = 1; !response; attempt++) {
    const headersTimeout = new AbortController();
    const timer = setTimeout(() => headersTimeout.abort(), 20_000);
    try {
      response = await fetch(apiBaseUrl() + path, {
        headers: { Authorization: `Bearer ${key}` },
        cache: "no-store",
        redirect: "manual",
        signal: signal ? AbortSignal.any([signal, headersTimeout.signal]) : headersTimeout.signal,
      });
    } catch {
      if (signal?.aborted) throw new PrintineError("The request was cancelled.", 499);
      if (attempt >= 2) throw new PrintineError(headersTimeout.signal.aborted ? "Printine did not respond in time." : "Printine could not be reached.", 502);
    } finally {
      clearTimeout(timer);
    }
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    const hint = response.status === 401 ? " Check PRINTINE_APP_KEY."
      : response.status === 403 ? " The key needs models:read, assets:read and designs:read." : "";
    throw new PrintineError(`Printine returned ${response.status}.${hint}`, response.status);
  }
  return response;
}

export function errorResponse(cause: unknown) {
  const status = cause instanceof PrintineError ? cause.status : 500;
  const message = cause instanceof PrintineError ? cause.message : "Unexpected server error.";
  if (!(cause instanceof PrintineError)) console.error(cause);
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
