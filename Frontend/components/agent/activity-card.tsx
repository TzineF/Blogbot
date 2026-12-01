"use client";

import { useEffect, useRef } from "react";
import { Minus } from "lucide-react";

import { Eyebrow } from "@/components/agent/eyebrow";
import { ProgressRing } from "@/components/agent/progress-ring";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { STEPS, type RunState } from "@/lib/agent-data";

export function ActivityCard({ state }: { state: RunState }) {
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = viewportRef.current;
    if (el && state.status === "running") el.scrollTop = el.scrollHeight;
  }, [state.logs.length, state.status]);

  return (
    <Card>
      <CardHeader>
        <div>
          <Eyebrow>Execution</Eyebrow>
          <CardTitle className="mt-1">Agent activity</CardTitle>
        </div>
        <ProgressRing value={state.progress} status={state.status} />
      </CardHeader>
      <CardContent>
        {state.logs.length === 0 ? (
          <div className="grid justify-items-center gap-3 border-t px-4 py-11 text-center">
            <div className="grid size-11 place-items-center rounded-xl border bg-secondary text-muted-foreground">
              <Minus className="size-5" aria-hidden="true" />
            </div>
            <p className="font-semibold">No active run</p>
            <p className="max-w-[30ch] text-[13px] text-muted-foreground">
              Run the agent to follow research, planning and writing here.
            </p>
          </div>
        ) : (
          <ScrollArea viewportRef={viewportRef} className="max-h-[340px] border-t">
            <ul>
              {state.logs.map((event, i) => (
                <li
                  key={`${event.time}-${i}`}
                  className="grid grid-cols-[44px_minmax(0,1fr)] gap-2.5 border-b py-2.5 last:border-b-0"
                >
                  <time className="pt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                    {event.time}
                  </time>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-primary">
                      {STEPS[event.step]}
                    </p>
                    <p className="break-words">{event.message}</p>
                  </div>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
        {state.status === "error" && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {state.error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
