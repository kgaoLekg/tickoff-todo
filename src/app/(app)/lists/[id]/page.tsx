import { notFound } from "next/navigation";
import ListView from "@/components/ListView";
import { requirePageUser } from "@/lib/auth";
import { getItems, getList } from "@/lib/data";

export default async function ListPage(props: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const listId = Number((await props.params).id);
  if (!Number.isInteger(listId) || listId <= 0 || listId > 2_147_483_647) notFound();
  const list = await getList(user.id, listId); // null for lists owned by someone else
  if (!list) notFound();
  const items = await getItems(user.id, listId);
  return <ListView list={list} initialItems={items} />;
}
