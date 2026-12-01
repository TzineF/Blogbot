import type { RunStatus } from "@/lib/agent-data";
import { cn } from "@/lib/utils";

const RADIUS = 20;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const COLOR: Record<RunStatus, string> = {
  idle: "stroke-success",
  running: "stroke-primary",
  completed: "stroke-success",
  error: "stroke-destructive",
};

export function ProgressRing({ value, status }: { value: number; status: RunStatus }) {
  return (
    <div
      className="relative size-12 shrink-0"
      role="img"
      aria-label={`Progress ${value} percent`}
    >
      <svg viewBox="0 0 48 48" className="size-12 -rotate-90">
        <circle
          cx="24"
          cy="24"
          r={RADIUS}
          fill="none"
          strokeWidth={4}
          className="stroke-white/10"
        />
        <circle
          cx="24"
          cy="24"
          r={RADIUS}
          fill="none"
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - value / 100)}
          className={cn("transition-[stroke-dashoffset,stroke] duration-500", COLOR[status])}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono text-[11px]">
        {value}%
      </span>
    </div>
  );
}
