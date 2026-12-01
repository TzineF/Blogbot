# AgentWriter AI (Next.js + Tailwind CSS + shadcn/ui)

A dark AI article-writing workspace: workflow sidebar, prompt card, live agent activity with a progress ring, and an article plan. Orange-red accent on near-black.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. The page opens on a finished run. "Run agent" plays a simulated run; "New article" resets it.

## Connect your FastAPI + LangGraph backend

1. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_API_URL=http://localhost:8000`.
2. Expose `POST /run` that accepts `{ "prompt": "..." }` and answers with a `text/event-stream`.
3. Send one SSE message per graph node update:

```
data: {"step": 1, "message": "Collected 14 sources", "progress": 42}
data: {"step": 2, "message": "Drafted an outline", "progress": 55, "plan": [{"title": "...", "description": "...", "words": 250}]}
```

`step` is an index into the five workflow steps, `progress` is 0 to 100, `time` and `plan` are optional. The client code is in `lib/agent-client.ts`. If your backend is on another origin, enable CORS for your Next.js origin.

## Change the colors

All colors are CSS variables at the top of `app/globals.css`, using shadcn/ui's variable names (`--primary` is the accent, `--background` the base, `--glow` the warm haze at the top of the page). Edit that one block to re-theme everything.

## Structure

```
app/                     layout, page, globals.css (theme tokens)
components/ui/           shadcn/ui components: button, card, badge, textarea, scroll-area
components/agent/        sidebar, prompt card, activity card, plan card, status badge, progress ring
hooks/use-agent-run.ts   run state, cancellation, streaming
lib/agent-client.ts      simulated run, or SSE stream when NEXT_PUBLIC_API_URL is set
lib/agent-data.ts        types, workflow steps, sample plan and events
components.json          shadcn/ui config, so `npx shadcn@latest add <component>` works
```
