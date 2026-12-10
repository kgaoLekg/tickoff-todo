import { ApiError, handler, id, json, readJson, text } from "@/lib/api";
import { addItem, clearDone, getList } from "@/lib/data";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handler<Ctx>(async (req, ctx, user) => {
  const listId = id((await ctx.params).id);
  const body = await readJson(req);
  const item = await addItem(user.id, listId, text(body.text, "Item", 500));
  if (!item) throw new ApiError(404, "List not found.");
  return json({ item }, 201);
});

/** DELETE /api/lists/:id/items?done=true clears completed items. */
export const DELETE = handler<Ctx>(async (req, ctx, user) => {
  const listId = id((await ctx.params).id);
  if (req.nextUrl.searchParams.get("done") !== "true") throw new ApiError(400, "Only ?done=true is supported.");
  if (!(await getList(user.id, listId))) throw new ApiError(404, "List not found.");
  return json({ deleted: await clearDone(user.id, listId) });
});
