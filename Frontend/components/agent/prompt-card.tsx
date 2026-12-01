"use client";

import { ArrowRight, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { CHIPS } from "@/lib/agent-data";

interface PromptCardProps {
  value: string;
  onChange: (value: string) => void;
  onRun: (prompt: string) => void;
  running: boolean;
  textareaRef?: React.Ref<HTMLTextAreaElement>;
}

export function PromptCard({ value, onChange, onRun, running, textareaRef }: PromptCardProps) {
  function submit() {
    const prompt = value.trim();
    if (!prompt || running) return;
    onRun(prompt);
  }

  return (
    <Card>
      <CardHeader className="items-center justify-start gap-3.5">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
          <Sparkles className="size-[18px]" fill="currentColor" aria-hidden="true" />
        </div>
        <div>
          <CardTitle className="text-[19px]">What should the agent write?</CardTitle>
          <CardDescription className="mt-0.5">
            Follow the research, plan, writing progress and final output in real time.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <label htmlFor="prompt" className="sr-only">
          Article topic
        </label>
        <Textarea
          id="prompt"
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
          }}
          placeholder="Describe the technical article you want, for example: Design a production-ready RAG system with PostgreSQL and LangGraph"
        />
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap gap-2">
            {CHIPS.map((chip) => (
              <Button
                key={chip.label}
                type="button"
                variant="chip"
                size="chip"
                onClick={() => onChange(chip.prompt)}
              >
                {chip.label}
              </Button>
            ))}
          </div>
          <Button
            type="button"
            onClick={submit}
            disabled={running}
            className="max-sm:w-full"
          >
            {running ? "Running" : "Run agent"}
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
