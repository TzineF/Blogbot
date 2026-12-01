"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { runAgent } from "@/lib/agent-client";
import { EMPTY_STATE, INITIAL_STATE, STEPS, type RunState } from "@/lib/agent-data";

function elapsed(startedAt: number) {
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function useAgentRun() {
  const [state, setState] = useState<RunState>(INITIAL_STATE);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const run = useCallback(async (prompt: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const startedAt = Date.now();

    setState({ ...EMPTY_STATE, status: "running" });

    try {
      const article = await runAgent(prompt, {
        signal: controller.signal,
        onEvent: (event) => {
          const entry = { ...event, time: event.time ?? elapsed(startedAt) };
          setState((s) => ({
            ...s,
            step: entry.step,
            progress: entry.progress,
            logs: [...s.logs, entry],
            plan: entry.plan ?? s.plan,
          }));
        },
      });
      if (controller.signal.aborted) return;
      setState((s) => ({ ...s, status: "completed", step: STEPS.length, progress: 100, article }));
    } catch (err) {
      if (controller.signal.aborted) return;
      setState((s) => ({
        ...s,
        status: "error",
        error: err instanceof Error ? err.message : "Something went wrong.",
      }));
    }
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setState(EMPTY_STATE);
  }, []);

  return { state, run, reset };
}
