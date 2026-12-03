import LayoutEditor from "@/components/LayoutEditor";
import { loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function EditLayoutPage() {
  const { rooms, items } = await loadAll();
  return <LayoutEditor initialRooms={rooms} initialItems={items} />;
}
