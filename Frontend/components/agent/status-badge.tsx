import { Badge } from "@/components/ui/badge";
import type { RunStatus } from "@/lib/agent-data";
import { cn } from "@/lib/utils";

const LABEL: Record<RunStatus, string> = {
  idle: "Ready",
  running: "Running",
  completed: "Completed",
  error: "Failed",
};

const DOT: Record<RunStatus, string> = {
  idle: "bg-muted-foreground",
  running: "bg-primary animate-pulse",
  completed: "bg-success",
  error: "bg-destructive",
};

export function StatusBadge({ status }: { status: RunStatus }) {
  return (
    <Badge role="status">
      <span className={cn("size-[7px] rounded-full", DOT[status])} aria-hidden="true" />
      {LABEL[status]}
    </Badge>
  );
}
