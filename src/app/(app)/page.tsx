import ListsView from "@/components/ListsView";
import { requirePageUser } from "@/lib/auth";
import { getLists } from "@/lib/data";

export const metadata = { title: "My lists · Tickoff" };

export default async function HomePage() {
  const user = await requirePageUser();
  const lists = await getLists(user.id);
  return <ListsView initialLists={lists} />;
}
