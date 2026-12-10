import { handler, json, readJson, text } from "@/lib/api";
import { createList, getLists } from "@/lib/data";

export const GET = handler(async (_req, _ctx, user) => json({ lists: await getLists(user.id) }));

export const POST = handler(async (req, _ctx, user) => {
  const body = await readJson(req);
  const list = await createList(user.id, text(body.name, "List name", 100));
  return json({ list }, 201);
});
