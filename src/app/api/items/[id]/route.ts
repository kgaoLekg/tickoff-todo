import { ApiError, handler, id, json, readJson, text } from "@/lib/api";
import { deleteItem, updateItem } from "@/lib/data";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler<Ctx>(async (req, ctx, user) => {
  const itemId = id((await ctx.params).id);
  const body = await readJson(req);
  const patch: { text?: string; done?: boolean } = {};
  if (body.text !== undefined) patch.text = text(body.text, "Item", 500);
  if (body.done !== undefined) {
    if (typeof body.done !== "boolean") throw new ApiError(400, "done must be true or false.");
    patch.done = body.done;
  }
  if (patch.text === undefined && patch.done === undefined) throw new ApiError(400, "Nothing to update.");
  const item = await updateItem(user.id, itemId, patch);
  if (!item) throw new ApiError(404, "Item not found.");
  return json({ item });
});

export const DELETE = handler<Ctx>(async (_req, ctx, user) => {
  const itemId = id((await ctx.params).id);
  if (!(await deleteItem(user.id, itemId))) throw new ApiError(404, "Item not found.");
  return json({ ok: true });
});
