import { Check, Plus, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { STEPS, type RunStatus } from "@/lib/agent-data";
import { cn } from "@/lib/utils";

interface SidebarProps {
  status: RunStatus;
  step: number;
  onNew: () => void;
}

export function Sidebar({ status, step, onNew }: SidebarProps) {
  return (
    <Card role="complementary" aria-label="Workspace" className="flex flex-col gap-5 p-5">
      <div className="flex items-center gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-glow">
          <Sparkles className="size-5" fill="currentColor" aria-hidden="true" />
        </div>
        <div>
          <p className="font-display text-[15px] font-semibold leading-tight">Draftr</p>
          <p className="text-xs text-muted-foreground">LangGraph workspace</p>
        </div>
      </div>

      <Button variant="outline" size="full" onClick={onNew}>
        <Plus aria-hidden="true" /> New article
      </Button>

      <nav aria-label="Workflow">
        <h2 className="mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Workflow
        </h2>
        <ol className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0">
          {STEPS.map((name, i) => {
            const done = i < step;
            const active = status === "running" && i === step;
            return (
              <li
                key={name}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex items-center gap-3 whitespace-nowrap rounded-[10px] px-2.5 py-2 text-muted-foreground transition-colors max-lg:border",
                  done && "text-foreground",
                  active &&
                    "bg-secondary text-foreground shadow-[inset_2px_0_0_var(--primary)]",
                )}
              >
                <span
                  className={cn(
                    "grid w-[18px] place-items-center font-mono text-[11px]",
                    done && "text-success",
                    active && "text-primary",
                  )}
                >
                  {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : `0${i + 1}`}
                </span>
                <span className="text-sm">{name}</span>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="flex items-center gap-2.5 rounded-2xl border bg-secondary p-3 text-xs lg:mt-auto">
        <span
          className="size-2 shrink-0 rounded-full bg-success shadow-[0_0_10px_rgba(34,197,94,0.6)]"
          aria-hidden="true"
        />
        <div>
          <p className="font-semibold">Server online</p>
          <p className="text-muted-foreground">FastAPI + LangGraph</p>
        </div>
      </div>
    </Card>
  );
}
