import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Status } from "@/lib/types";

const MAP: Record<Status, { label: string; cls: string; dot: string }> = {
  pending: { label: "Oczekująca", cls: "text-amber-700 dark:text-amber-400", dot: "bg-amber-500" },
  confirmed: { label: "Potwierdzona", cls: "text-emerald-700 dark:text-emerald-400", dot: "bg-emerald-500" },
  cancelled: { label: "Anulowana", cls: "text-muted-foreground", dot: "bg-zinc-400" },
};

export default function StatusBadge({ status }: { status: Status }) {
  const m = MAP[status];
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-normal", m.cls)}>
      <span className={cn("size-1.5 rounded-full", m.dot)} />
      {m.label}
    </Badge>
  );
}
