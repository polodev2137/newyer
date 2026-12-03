import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Status } from "@/lib/types";

const MAP: Record<Status, { label: string; cls: string; dot: string }> = {
  pending: { label: "Oczekująca", cls: "text-warning", dot: "bg-primary" },
  confirmed: { label: "Potwierdzona", cls: "text-success", dot: "bg-success" },
  cancelled: { label: "Anulowana", cls: "text-muted-foreground", dot: "bg-muted-foreground/40" },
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
