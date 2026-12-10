// End-to-end API tests. Run against a running app:
//   BASE_URL=http://localhost:3000 npm test
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const uniq = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** Minimal cookie-keeping client. */
function client() {
  let cookie = "";
  return async function call(path, method = "GET", body, extraHeaders = {}) {
    const res = await fetch(BASE + path, {
      method,
      redirect: "manual",
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...extraHeaders,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0].endsWith("=") ? "" : set.split(";")[0];
    let data = null;
    try {
      data = await res.json();
    } catch {}
    return { status: res.status, data, headers: res.headers };
  };
}

async function signup(call, email = `t-${uniq()}@example.com`, password = "password123") {
  const r = await call("/api/auth/signup", "POST", { email, password });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return { email, password };
}

test("signed-out visitors are blocked", async () => {
  const call = client();
  assert.equal((await call("/api/lists")).status, 401);
  const page = await call("/");
  assert.equal(page.status, 307);
  assert.match(page.headers.get("location"), /\/login$/);
  const listPage = await call("/lists/1");
  assert.match(listPage.headers.get("location"), /\/login$/);
});

test("signup and login validation errors", async () => {
  const call = client();
  assert.equal((await call("/api/auth/signup", "POST", { email: "", password: "" })).status, 400);
  assert.equal((await call("/api/auth/signup", "POST", { email: "not-an-email", password: "password123" })).status, 400);
  assert.equal((await call("/api/auth/signup", "POST", { email: `a-${uniq()}@x.io`, password: "short" })).status, 400);
  const { email } = await signup(call);
  const dup = await client()("/api/auth/signup", "POST", { email: email.toUpperCase(), password: "password123" });
  assert.equal(dup.status, 409);
  assert.match(dup.data.error, /already exists/);
  const wrong = await client()("/api/auth/login", "POST", { email, password: "wrong-password" });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.data.error, "Wrong email or password.");
  const unknown = await client()("/api/auth/login", "POST", { email: `nobody-${uniq()}@x.io`, password: "whatever1" });
  assert.equal(unknown.data.error, "Wrong email or password.");
  assert.equal((await client()("/api/auth/login", "POST", { email, password: "" })).status, 400);
});

test("session persists, logout ends it", async () => {
  const call = client();
  const { email, password } = await signup(call);
  assert.equal((await call("/api/lists")).status, 200);
  assert.equal((await call("/api/auth/logout", "POST")).status, 200);
  assert.equal((await call("/api/lists")).status, 401);
  assert.equal((await call("/api/auth/login", "POST", { email, password })).status, 200);
  assert.equal((await call("/api/lists")).status, 200);
});

test("lists and items full lifecycle", async () => {
  const call = client();
  await signup(call);
  assert.equal((await call("/api/lists", "POST", { name: "   " })).status, 400);
  const { list } = (await call("/api/lists", "POST", { name: "Groceries" })).data;
  assert.equal(list.name, "Groceries");
  assert.equal((await call(`/api/lists/${list.id}`, "PATCH", { name: "Food" })).status, 200);

  const a = (await call(`/api/lists/${list.id}/items`, "POST", { text: "Milk" })).data.item;
  const b = (await call(`/api/lists/${list.id}/items`, "POST", { text: "Eggs" })).data.item;
  assert.equal((await call(`/api/items/${a.id}`, "PATCH", { text: "Oat milk" })).data.item.text, "Oat milk");
  assert.equal((await call(`/api/items/${a.id}`, "PATCH", { done: true })).data.item.done, true);

  let lists = (await call("/api/lists")).data.lists;
  assert.equal(lists[0].name, "Food");
  assert.equal(lists[0].openCount, 1);
  assert.equal(lists[0].totalCount, 2);

  assert.equal((await call(`/api/items/${a.id}`, "PATCH", { done: false })).data.item.done, false);
  assert.equal((await call(`/api/items/${b.id}`, "DELETE")).status, 200);
  await call(`/api/items/${a.id}`, "PATCH", { done: true });
  assert.equal((await call(`/api/lists/${list.id}/items?done=true`, "DELETE")).data.deleted, 1);
  assert.equal((await call(`/api/lists/${list.id}`)).data.items.length, 0);

  assert.equal((await call(`/api/lists/${list.id}`, "DELETE")).status, 200);
  assert.equal((await call(`/api/lists/${list.id}`)).status, 404);
});

test("one user can never read or change another user's data", async () => {
  const alice = client();
  const bob = client();
  await signup(alice);
  await signup(bob);
  const { list } = (await alice("/api/lists", "POST", { name: "Alice private" })).data;
  const { item } = (await alice(`/api/lists/${list.id}/items`, "POST", { text: "secret" })).data;

  assert.deepEqual((await bob("/api/lists")).data.lists, []);
  assert.equal((await bob(`/api/lists/${list.id}`)).status, 404);
  assert.equal((await bob(`/api/lists/${list.id}`, "PATCH", { name: "pwned" })).status, 404);
  assert.equal((await bob(`/api/lists/${list.id}/items`, "POST", { text: "injected" })).status, 404);
  assert.equal((await bob(`/api/lists/${list.id}/items?done=true`, "DELETE")).status, 404);
  assert.equal((await bob(`/api/items/${item.id}`, "PATCH", { text: "pwned", done: true })).status, 404);
  assert.equal((await bob(`/api/items/${item.id}`, "DELETE")).status, 404);
  assert.equal((await bob(`/api/lists/${list.id}`, "DELETE")).status, 404);
  const page = await bob(`/lists/${list.id}`);
  assert.equal(page.status, 404);

  const after = (await alice(`/api/lists/${list.id}`)).data;
  assert.equal(after.list.name, "Alice private");
  assert.equal(after.items[0].text, "secret");
  assert.equal(after.items[0].done, false);
});

test("cross-site writes are rejected", async () => {
  const call = client();
  await signup(call);
  const r = await call("/api/lists", "POST", { name: "x" }, { Origin: "https://evil.example" });
  assert.equal(r.status, 403);
});
