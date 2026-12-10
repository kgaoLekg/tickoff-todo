import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser, type User } from "./auth";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

/**
 * Wraps a handler: rejects cross-site writes, resolves the signed-in user (401 if none),
 * and turns ApiError / unexpected errors into JSON responses.
 */
export function handler<C>(
  fn: (req: NextRequest, ctx: C, user: User) => Promise<Response>,
  opts: { auth?: boolean } = { auth: true },
) {
  return async (req: NextRequest, ctx: C) => {
    try {
      if (req.method !== "GET" && !sameOrigin(req)) return fail(403, "Cross-site request blocked.");
      let user: User | null = null;
      if (opts.auth !== false) {
        user = await getCurrentUser();
        if (!user) return fail(401, "Please log in.");
      }
      return await fn(req, ctx, user as User);
    } catch (err) {
      if (err instanceof ApiError) return fail(err.status, err.message);
      console.error(err);
      return fail(500, "Something went wrong. Please try again.");
    }
  };
}

function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients (curl) send no Origin; cookies are SameSite=Lax anyway
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function readJson(req: NextRequest): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {}
  throw new ApiError(400, "Invalid request body.");
}

export function text(value: unknown, field: string, max: number): string {
  const s = typeof value === "string" ? value.trim() : "";
  if (!s) throw new ApiError(400, `${field} can't be empty.`);
  if (s.length > max) throw new ApiError(400, `${field} must be at most ${max} characters.`);
  return s;
}

export function id(value: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0 || n > 2_147_483_647) throw new ApiError(404, "Not found.");
  return n;
}
