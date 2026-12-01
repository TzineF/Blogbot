# Draftr

![Python 3.14+](https://img.shields.io/badge/Python-3.14%2B-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-API-009688?style=flat-square&logo=fastapi&logoColor=white)
![Next.js 15](https://img.shields.io/badge/Next.js-15-111111?style=flat-square&logo=nextdotjs&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-workflow-27644F?style=flat-square)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-checkpoints-4169E1?style=flat-square&logo=postgresql&logoColor=white)

Draftr turns a technical topic into a Markdown article. Enter a prompt and follow the workflow as it decides whether to research the topic, builds an outline, and drafts sections in parallel. When the run finishes, you can read the article in a scrollable preview or download it as a `.md` file.

![Draftr poster showing a sample technical article prompt and the Run agent button](docs/draftr-poster.jpg)

## Features

- **Conditional web research.** The workflow can answer evergreen prompts directly or collect sources from Tavily for topics that need current information.
- **Structured outlines.** The planner defines the audience, tone, section goals, key points, and target word counts.
- **Parallel drafting.** LangGraph assigns one worker per section and assembles the drafts in the planned order.
- **Live progress.** FastAPI streams progress, the outline, and the final result to the Next.js workspace using Server-Sent Events (SSE).
- **Markdown export.** The workspace displays the full Markdown and offers a download. Each successful API run also saves a copy on disk.

## Architecture

```mermaid
flowchart LR
    UI["Next.js workspace"] -->|"POST /run"| API["FastAPI"]
    API --> Router["Route the prompt"]
    Router -->|"Fresh information needed"| Research["Search Tavily"]
    Router -->|"Proceed directly"| Plan["Build the outline"]
    Research --> Plan
    Plan --> Workers["Draft sections in parallel"]
    Workers --> Assemble["Assemble Markdown"]
    Assemble --> API
    API -->|"Progress, outline, and article via SSE"| UI
```

[main.py](main.py) defines the LangGraph workflow and uses Google Gemini for routing, planning, evidence extraction, and drafting. PostgreSQL stores graph checkpoints using the run ID as the thread ID. [app.py](app.py) exposes the workflow over HTTP and stores downloadable articles under `outputs/<run_id>/blog.md`.

## Getting started

### Prerequisites

- Python 3.14 or newer, as specified in [pyproject.toml](pyproject.toml)
- Node.js 20 or newer and npm
- A reachable PostgreSQL database with a user that can initialize the LangGraph checkpoint tables
- A Google Gemini API key and a Tavily API key for runs that use web research

### 1. Configure the backend

Create a `.env` file in the project root. Use your own credentials in place of the example values.

```dotenv
GOOGLE_API_KEY=your-google-api-key
TAVILY_API_KEY=your-tavily-api-key
DATABASE_URL=postgresql://username:password@database-host:5432/database_name?sslmode=require
FRONTEND_ORIGIN=http://localhost:3000
```

| Variable | Purpose |
| --- | --- |
| `GOOGLE_API_KEY` | Authenticates the Gemini model used by the workflow. The model ID is configured in `main.py`. |
| `TAVILY_API_KEY` | Authenticates web research when the router selects it. |
| `DATABASE_URL` | Connects to PostgreSQL for checkpoints. The backend adds `sslmode=require` if omitted. Set the SSL mode explicitly if your database requires a different configuration. |
| `FRONTEND_ORIGIN` | Sets the frontend redirect target and allows that origin through CORS. It defaults to `http://localhost:3000`. |

Keep API keys and database credentials in the backend environment. Variables prefixed with `NEXT_PUBLIC_` are visible to the browser.

### 2. Start FastAPI

From the project root on Windows PowerShell, run the following commands.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app:app --reload --host 127.0.0.1 --port 8000
```

On macOS or Linux, use `.venv/bin/python` in place of `.\.venv\Scripts\python.exe`. Once the backend starts, open [the health endpoint](http://127.0.0.1:8000/api/health) or [the interactive API docs](http://127.0.0.1:8000/docs).

### 3. Start Next.js

Create `Frontend/.env.local` with the backend base URL.

```dotenv
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

In a second terminal, run these commands from the project root.

```bash
cd Frontend
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000), enter a topic such as “Design a production-ready RAG system with PostgreSQL and LangGraph,” and select **Run agent**. When the run finishes, scroll to **Generated article** and select **Download Markdown** to save the file.

To try the interface in demo mode, leave `NEXT_PUBLIC_API_URL` empty and restart Next.js. Demo mode simulates the progress and outline. The article preview and download appear after a successful backend run.

## API

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Confirms the API started and loaded the workflow. |
| `POST` | `/run` | Accepts `{"prompt":"…"}` and streams frontend progress, outline, final output, or an error. |
| `POST` | `/api/run` | Accepts `{"topic":"…"}` and streams more detailed workflow events. |
| `GET` | `/api/runs/{run_id}/download` | Downloads the Markdown saved for a successful run. |

Send a request directly from PowerShell with `curl.exe` to inspect the stream.

```powershell
'{"prompt":"Explain how RAG uses PostgreSQL and pgvector"}' |
  curl.exe -N -H "Content-Type: application/json" --data-binary '@-' http://127.0.0.1:8000/run
```

Progress events include `step`, `message`, and `progress`. The outline event also includes a `plan` array. A successful run ends with a `type: "final"` event containing the Markdown and a backend-relative download URL. A failed run emits a `type: "error"` event.

## Repository layout

| Path | Contents |
| --- | --- |
| [`main.py`](main.py) | LangGraph nodes, Pydantic schemas, and PostgreSQL checkpoint setup |
| [`app.py`](app.py) | FastAPI endpoints, SSE formatting, and Markdown downloads |
| [`Frontend/`](Frontend/) | Next.js workspace, UI components, and streaming client |
| [`Agents/`](Agents/) | Workflow experiments and example notebooks |
| [`docs/`](docs/) | README artwork |
| `outputs/` | Generated Markdown files, created at runtime |

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The frontend shows sample progress | Set `NEXT_PUBLIC_API_URL` in `Frontend/.env.local` and restart Next.js. |
| The browser reports a connection or CORS error | Confirm the backend is running, the base URL is reachable, and `FRONTEND_ORIGIN` matches the frontend origin if using a custom host or port. |
| FastAPI fails during startup | Check `DATABASE_URL`, database connectivity, SSL settings, and permission to create checkpoint tables. |
| Generation fails after the run starts | Check the FastAPI terminal for the failing workflow node. Verify Gemini access and, for research runs, Tavily credentials. |
