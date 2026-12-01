import { makeEvents, type AgentEvent, type ArticleOutput } from "@/lib/agent-data";

type StreamEvent = AgentEvent & (
  | { type?: undefined }
  | { type: "final"; markdown: string; download_url: string }
  | { type: "error" }
);

export interface RunHandlers {
  onEvent: (event: AgentEvent) => void;
  signal: AbortSignal;
}

function abortError() {
  return new DOMException("Aborted", "AbortError");
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(abortError());
      },
      { once: true },
    );
  });
}

/** Plays back sample events, one per second. Used when no backend URL is set. */
async function simulate(prompt: string, { onEvent, signal }: RunHandlers): Promise<undefined> {
  const events = makeEvents(prompt);
  for (let i = 0; i < events.length; i++) {
    if (i > 0) await sleep(1000, signal);
    onEvent(events[i]);
  }
  return undefined;
}

/**
 * Reads a Server-Sent Events stream from your FastAPI app.
 *
 * Expected request:  POST {base}/run  with JSON { "prompt": string }
 * Expected response: text/event-stream where each message looks like
 *   data: {"step": 1, "message": "...", "progress": 42, "plan": [...]}
 * `time` and `plan` are optional. See AgentEvent in lib/agent-data.ts.
 */
async function streamFromBackend(
  base: string,
  prompt: string,
  { onEvent, signal }: RunHandlers,
) {
  const res = await fetch(`${base}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
    signal,
  });
  if (!res.ok || !res.body) {
    throw new Error(`The backend responded with status ${res.status}.`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const messages = buffer.split("\n\n");
      buffer = messages.pop() ?? "";
      for (const message of messages) {
        const line = message.split("\n").find((l) => l.startsWith("data:"));
        if (!line) continue;
        const event = JSON.parse(line.slice(5)) as StreamEvent;
        if (event.type === "error") throw new Error(event.message);
        if (event.type === "final") {
          return {
            markdown: event.markdown,
            downloadUrl: new URL(event.download_url, res.url).href,
          } satisfies ArticleOutput;
        }
        onEvent(event);
      }
    }
    throw new Error("The connection closed before the article was ready.");
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export function runAgent(prompt: string, handlers: RunHandlers) {
  const base = process.env.NEXT_PUBLIC_API_URL;
  return base ? streamFromBackend(base, prompt, handlers) : simulate(prompt, handlers);
}
