import { handler, readJson, fail, json } from "@/lib/api";
import { startSession, verifyPassword } from "@/lib/auth";
import { query } from "@/lib/db";

// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
const DUMMY_HASH = "$2b$12$qAt80vbp2KZrQKUlMJURc.2kc7wtRyivHaEwEt8Bdni7g32DBBsbW";

export const POST = handler(
  async (req) => {
    const body = await readJson(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email && !password) return fail(400, "Enter your email and password.");
    if (!email) return fail(400, "Enter your email.");
    if (!password) return fail(400, "Enter your password.");

    const rows = await query<{ id: number; password_hash: string }>(
      "SELECT id, password_hash FROM users WHERE email = $1",
      [email],
    );
    const user = rows[0];
    const ok = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !ok) return fail(401, "Wrong email or password.");

    await startSession(user.id);
    return json({ ok: true });
  },
  { auth: false },
);
