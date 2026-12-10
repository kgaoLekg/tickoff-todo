// Creates (or tops up) a demo account through the public API, so it works against
// local or deployed instances alike:
//   BASE_URL=http://localhost:3000 SEED_EMAIL=demo@example.com SEED_PASSWORD=... npm run db:seed
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const EMAIL = process.env.SEED_EMAIL ?? "demo@example.com";
const PASSWORD = process.env.SEED_PASSWORD ?? "demo-password-123";

const DATA = {
  "Weekend groceries": [
    ["Oat milk", true],
    ["Eggs (a dozen)", true],
    ["Sourdough loaf", false],
    ["Tomatoes and basil", false],
    ["Coffee beans", false],
  ],
  "Hackathon prep": [
    ["Pick the stack", true],
    ["Deploy a hello-world to production", true],
    ["Write the README", false],
    ["Record a 3-minute demo", false],
  ],
  "Reading list": [["Designing Data-Intensive Applications", false]],
};

let cookie = "";
async function call(path, method = "GET", body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.get("set-cookie");
  if (set) cookie = set.split(";")[0];
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

let r = await call("/api/auth/signup", "POST", { email: EMAIL, password: PASSWORD });
if (r.status === 409) r = await call("/api/auth/login", "POST", { email: EMAIL, password: PASSWORD });
if (r.status >= 300) throw new Error(`Could not sign in as ${EMAIL}: ${r.data.error}`);

const existing = new Set((await call("/api/lists")).data.lists.map((l) => l.name));
for (const [name, items] of Object.entries(DATA)) {
  if (existing.has(name)) continue;
  const { list } = (await call("/api/lists", "POST", { name })).data;
  for (const [text, done] of items) {
    const { item } = (await call(`/api/lists/${list.id}/items`, "POST", { text })).data;
    if (done) await call(`/api/items/${item.id}`, "PATCH", { done: true });
  }
  console.log(`Created "${name}" with ${items.length} items`);
}
console.log(`Seeded ${EMAIL} on ${BASE}`);
