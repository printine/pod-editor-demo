import { requestOrigin } from "./printine";

const COOKIE = "visitor";
const ID = /^[a-f0-9-]{36}$/;

export type Visitor = { id: string; cookie?: string };

/**
 * An anonymous visitor ID from a cookie, so each browser only sees and deletes
 * its own "My images". A new ID is issued when the cookie is missing; pass the
 * result to `withVisitor` so the response sets it.
 *
 * A store with accounts would use the signed-in user's ID here instead.
 */
export function visitor(request: Request): Visitor {
  const existing = request.headers.get("cookie")?.split(";")
    .map(part => part.trim().split("="))
    .find(([name]) => name === COOKIE)?.[1];
  if (existing && ID.test(existing)) return { id: existing };

  const id = crypto.randomUUID();
  const secure = requestOrigin(request).startsWith("https:") ? "; Secure" : "";
  return { id, cookie: `${COOKIE}=${id}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}` };
}

/** Adds the visitor cookie to the response when it was just issued. */
export function withVisitor(response: Response, who: Visitor) {
  if (who.cookie) response.headers.append("Set-Cookie", who.cookie);
  return response;
}
