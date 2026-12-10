import "server-only";
import { query } from "./db";

// Every function takes the owner's userId and scopes its SQL to it, so one user
// can never read or change another user's lists or items, whatever id is sent.

export type List = { id: number; name: string; openCount: number; totalCount: number };
export type Item = { id: number; listId: number; text: string; done: boolean };

const LIST_SELECT = `
  SELECT l.id, l.name,
         COUNT(i.id) FILTER (WHERE NOT i.done)::int AS "openCount",
         COUNT(i.id)::int AS "totalCount"
  FROM lists l LEFT JOIN items i ON i.list_id = l.id`;

const ITEM_COLS = `items.id, items.list_id AS "listId", items.text, items.done`;

export async function getLists(userId: number): Promise<List[]> {
  return query<List>(`${LIST_SELECT} WHERE l.user_id = $1 GROUP BY l.id ORDER BY l.created_at, l.id`, [userId]);
}

export async function getList(userId: number, listId: number): Promise<List | null> {
  const rows = await query<List>(`${LIST_SELECT} WHERE l.user_id = $1 AND l.id = $2 GROUP BY l.id`, [userId, listId]);
  return rows[0] ?? null;
}

export async function createList(userId: number, name: string): Promise<List> {
  const rows = await query<{ id: number; name: string }>(
    "INSERT INTO lists (user_id, name) VALUES ($1, $2) RETURNING id, name",
    [userId, name],
  );
  return { ...rows[0], openCount: 0, totalCount: 0 };
}

export async function renameList(userId: number, listId: number, name: string): Promise<boolean> {
  const rows = await query("UPDATE lists SET name = $3 WHERE id = $2 AND user_id = $1 RETURNING id", [userId, listId, name]);
  return rows.length > 0;
}

export async function deleteList(userId: number, listId: number): Promise<boolean> {
  const rows = await query("DELETE FROM lists WHERE id = $2 AND user_id = $1 RETURNING id", [userId, listId]);
  return rows.length > 0;
}

export async function getItems(userId: number, listId: number): Promise<Item[]> {
  return query<Item>(
    `SELECT ${ITEM_COLS} FROM items JOIN lists ON lists.id = items.list_id
     WHERE lists.user_id = $1 AND items.list_id = $2
     ORDER BY items.created_at, items.id`,
    [userId, listId],
  );
}

export async function addItem(userId: number, listId: number, text: string): Promise<Item | null> {
  const rows = await query<Item>(
    `INSERT INTO items (list_id, text)
     SELECT id, $3 FROM lists WHERE id = $2 AND user_id = $1
     RETURNING ${ITEM_COLS}`,
    [userId, listId, text],
  );
  return rows[0] ?? null;
}

export async function updateItem(
  userId: number,
  itemId: number,
  patch: { text?: string; done?: boolean },
): Promise<Item | null> {
  const rows = await query<Item>(
    `UPDATE items SET text = COALESCE($3, items.text), done = COALESCE($4, items.done)
     FROM lists WHERE items.id = $2 AND lists.id = items.list_id AND lists.user_id = $1
     RETURNING ${ITEM_COLS}`,
    [userId, itemId, patch.text ?? null, patch.done ?? null],
  );
  return rows[0] ?? null;
}

export async function deleteItem(userId: number, itemId: number): Promise<boolean> {
  const rows = await query(
    `DELETE FROM items USING lists
     WHERE items.id = $2 AND lists.id = items.list_id AND lists.user_id = $1 RETURNING items.id`,
    [userId, itemId],
  );
  return rows.length > 0;
}

export async function clearDone(userId: number, listId: number): Promise<number> {
  const rows = await query(
    `DELETE FROM items USING lists
     WHERE items.list_id = $2 AND items.done AND lists.id = items.list_id AND lists.user_id = $1
     RETURNING items.id`,
    [userId, listId],
  );
  return rows.length;
}
