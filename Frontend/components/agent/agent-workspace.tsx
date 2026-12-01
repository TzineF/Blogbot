"use client";

import { useRef, useState } from "react";
import { Download } from "lucide-react";

import { ActivityCard } from "@/components/agent/activity-card";
import { Eyebrow } from "@/components/agent/eyebrow";
import { PlanCard } from "@/components/agent/plan-card";
import { PromptCard } from "@/components/agent/prompt-card";
import { Sidebar } from "@/components/agent/sidebar";
import { StatusBadge } from "@/components/agent/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAgentRun } from "@/hooks/use-agent-run";
import { DEFAULT_PROMPT } from "@/lib/agent-data";

export function AgentWorkspace() {
  const { state, run, reset } = useAgentRun();
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function handleNew() {
    reset();
    setPrompt("");
    textareaRef.current?.focus();
  }

  return (
    <div className="mx-auto grid w-full max-w-[1280px] gap-5 px-4 py-5 lg:grid-cols-[240px_minmax(0,1fr)]">
      <Sidebar status={state.status} step={state.step} onNew={handleNew} />

      <main className="flex min-w-0 flex-col gap-5">
        <header className="flex flex-wrap items-end justify-between gap-4 px-0.5 pt-1.5">
          <div>
            <Eyebrow>AI content workspace</Eyebrow>
            <h1 className="mt-1.5 text-balance font-display text-[clamp(30px,5vw,46px)] font-semibold leading-[1.05] tracking-tight">
              Generate technical articles
            </h1>
          </div>
          <StatusBadge status={state.status} />
        </header>

        <PromptCard
          value={prompt}
          onChange={setPrompt}
          onRun={run}
          running={state.status === "running"}
          textareaRef={textareaRef}
        />

        <div className="grid gap-5 min-[1100px]:grid-cols-2">
          <ActivityCard state={state} />
          <PlanCard plan={state.plan} />
        </div>

        {state.article && (
          <Card className="min-w-0">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle id="article-output-title">Generated article</CardTitle>
              <Button asChild variant="outline">
                <a href={state.article.downloadUrl} download>
                  <Download aria-hidden="true" /> Download Markdown
                </a>
              </Button>
            </CardHeader>
            <CardContent>
              <div
                role="region"
                aria-labelledby="article-output-title"
                tabIndex={0}
                className="max-h-[65vh] overflow-y-auto rounded-xl border border-border bg-background p-4 focus-visible:outline-2 focus-visible:outline-ring sm:p-6"
              >
                <pre className="m-0 whitespace-pre-wrap break-words font-mono text-sm leading-7">
                  {state.article.markdown}
                </pre>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
