import { handler, readJson, fail, json } from "@/lib/api";
import { hashPassword, startSession } from "@/lib/auth";
import { query } from "@/lib/db";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const POST = handler(
  async (req) => {
    const body = await readJson(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email && !password) return fail(400, "Enter an email and a password.");
    if (!email) return fail(400, "Enter your email.");
    if (!password) return fail(400, "Enter a password.");
    if (!EMAIL_RE.test(email) || email.length > 254) return fail(400, "Enter a valid email address.");
    if (password.length < 8) return fail(400, "Password must be at least 8 characters.");
    if (password.length > 72) return fail(400, "Password must be at most 72 characters.");

    const hash = await hashPassword(password);
    const rows = await query<{ id: number }>(
      "INSERT INTO users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id",
      [email, hash],
    );
    if (rows.length === 0) return fail(409, "An account with this email already exists. Log in instead.");

    await startSession(rows[0].id);
    return json({ ok: true }, 201);
  },
  { auth: false },
);
