import { ApiError, handler, id, json, readJson, text } from "@/lib/api";
import { deleteList, getItems, getList, renameList } from "@/lib/data";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler<Ctx>(async (_req, ctx, user) => {
  const listId = id((await ctx.params).id);
  const list = await getList(user.id, listId);
  if (!list) throw new ApiError(404, "List not found.");
  return json({ list, items: await getItems(user.id, listId) });
});

export const PATCH = handler<Ctx>(async (req, ctx, user) => {
  const listId = id((await ctx.params).id);
  const body = await readJson(req);
  const name = text(body.name, "List name", 100);
  if (!(await renameList(user.id, listId, name))) throw new ApiError(404, "List not found.");
  return json({ ok: true, name });
});

export const DELETE = handler<Ctx>(async (_req, ctx, user) => {
  const listId = id((await ctx.params).id);
  if (!(await deleteList(user.id, listId))) throw new ApiError(404, "List not found.");
  return json({ ok: true });
});
