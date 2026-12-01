from __future__ import annotations

import json
import logging
import os
import uuid
from pathlib import Path
from typing import Any, Generator

from fastapi import FastAPI, HTTPException
from fastapi.encoders import jsonable_encoder
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
import uvicorn
# ---------------------------------------------------------
# Import the existing compiled LangGraph workflow.
#
# main.py remains completely unchanged.
# main.app is the compiled LangGraph workflow.
# ---------------------------------------------------------
from main import app as workflow


# ---------------------------------------------------------
# Paths
# ---------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent

STATIC_DIR = BASE_DIR / "static"
OUTPUTS_DIR = BASE_DIR / "outputs"

STATIC_DIR.mkdir(parents=True, exist_ok=True)
OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------
# Logging
# ---------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)

logger = logging.getLogger("langgraph-fastapi")


# ---------------------------------------------------------
# FastAPI application
# ---------------------------------------------------------
app = FastAPI(
    title="LangGraph Blog Agent",
    description="FastAPI frontend for the existing LangGraph workflow.",
    version="1.0.0",
)

FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000").rstrip("/")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        FRONTEND_ORIGIN,
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_methods=["POST"],
    allow_headers=["Content-Type"],
)


# ---------------------------------------------------------
# Static files
# ---------------------------------------------------------
app.mount(
    "/static",
    StaticFiles(directory=STATIC_DIR),
    name="static",
)

# ---------------------------------------------------------
# Request schema
# ---------------------------------------------------------
class AgentRunRequest(BaseModel):
    topic: str = Field(
        ...,
        min_length=3,
        max_length=1000,
        description="The technical blog topic.",
    )

class FrontendRunRequest(BaseModel):
    prompt: str = Field(min_length=3, max_length=1000)


# ---------------------------------------------------------
# Serialization helpers
# ---------------------------------------------------------
def make_serializable(value: Any) -> Any:
    """
    Recursively convert Pydantic models and other values
    into JSON-compatible Python values.
    """

    if hasattr(value, "model_dump"):
        return make_serializable(value.model_dump())

    if hasattr(value, "dict"):
        return make_serializable(value.dict())

    if isinstance(value, dict):
        return {
            str(key): make_serializable(item)
            for key, item in value.items()
        }

    if isinstance(value, (list, tuple, set)):
        return [
            make_serializable(item)
            for item in value
        ]

    return value


def create_sse_event(
    payload: dict[str, Any],
    event_name: str | None = None,
) -> str:
    """
    Convert a dictionary to a Server-Sent Event message.
    """

    encoded_payload = json.dumps(
        jsonable_encoder(payload),
        ensure_ascii=False,
    )

    lines: list[str] = []

    if event_name:
        lines.append(f"event: {event_name}")

    lines.append(f"data: {encoded_payload}")

    return "\n".join(lines) + "\n\n"


def normalize_stream_chunk(
    chunk: Any,
) -> tuple[tuple[str, ...], dict[str, Any]]:
    """
    Normalize LangGraph streaming chunks.

    With subgraphs=True, LangGraph commonly returns:

        (namespace, update)

    Example:

        (
            (),
            {"reducer": {...}}
        )

    Root graph updates may also be returned directly
    as dictionaries depending on the LangGraph version.
    """

    if (
        isinstance(chunk, tuple)
        and len(chunk) == 2
        and isinstance(chunk[1], dict)
    ):
        raw_namespace = chunk[0] or ()

        namespace = tuple(
            str(item)
            for item in raw_namespace
        )

        return namespace, chunk[1]

    if isinstance(chunk, dict):
        return (), chunk

    return (), {}


def get_plan_task_map(
    plan: dict[str, Any],
) -> dict[int, dict[str, Any]]:
    """
    Create a task lookup using each task ID.
    """

    task_map: dict[int, dict[str, Any]] = {}

    tasks = plan.get("tasks", [])

    if not isinstance(tasks, list):
        return task_map

    for task in tasks:
        if not isinstance(task, dict):
            continue

        try:
            task_id = int(task["id"])
        except (KeyError, TypeError, ValueError):
            continue

        task_map[task_id] = task

    return task_map


def save_final_markdown(
    run_id: str,
    markdown: str,
) -> Path:
    """
    Save a predictable copy of the generated Markdown.

    This does not change main.py. The backend can continue
    saving its original title-based Markdown file.
    """

    run_directory = OUTPUTS_DIR / run_id
    run_directory.mkdir(
        parents=True,
        exist_ok=True,
    )

    output_file = run_directory / "blog.md"

    output_file.write_text(
        markdown,
        encoding="utf-8",
    )

    return output_file


# ---------------------------------------------------------
# LangGraph streaming
# ---------------------------------------------------------
def stream_workflow(
    topic: str,
    run_id: str,
) -> Generator[dict[str, Any], None, None]:
    """
    Run the existing LangGraph workflow and stream
    observable execution updates to the browser.

    This exposes:
    - node status
    - routing decision
    - research queries and source count
    - structured article plan
    - completed sections
    - final Markdown

    It does not expose private model reasoning.
    """

    config = {
        "configurable": {
            "thread_id": run_id,
        }
    }

    workflow_input = {
        "topic": topic,
        "mode": "closed_book",
        "needs_research": False,
        "queries": [],
        "evidence": [],
        "plan": None,
        "sections": [],
        "final": "",
    }

    task_map: dict[int, dict[str, Any]] = {}
    completed_task_ids: set[int] = set()

    final_markdown = ""
    workers_completed_event_sent = False
    reducer_started_event_sent = False

    yield {
        "type": "run_started",
        "run_id": run_id,
        "topic": topic,
    }

    yield {
        "type": "stage",
        "id": "router",
        "label": "Analyze the request",
        "status": "running",
        "detail": (
            "Determining whether the topic requires "
            "current web research."
        ),
    }

    try:
        stream = workflow.stream(
            workflow_input,
            config=config,
            stream_mode="updates",
            subgraphs=True,
        )

        for raw_chunk in stream:
            namespace, updates = normalize_stream_chunk(
                raw_chunk
            )

            if not updates:
                continue

            for node_name, raw_node_update in updates.items():
                node_update = make_serializable(
                    raw_node_update
                )

                if not isinstance(node_update, dict):
                    node_update = {}

                # =================================================
                # Router
                # =================================================
                if node_name == "router":
                    mode = str(
                        node_update.get(
                            "mode",
                            "closed_book",
                        )
                    )

                    needs_research = bool(
                        node_update.get(
                            "needs_research",
                            False,
                        )
                    )

                    queries = node_update.get(
                        "queries",
                        [],
                    )

                    yield {
                        "type": "routing",
                        "mode": mode,
                        "needs_research": needs_research,
                        "queries": queries,
                    }

                    yield {
                        "type": "stage",
                        "id": "router",
                        "label": "Analyze the request",
                        "status": "completed",
                        "detail": (
                            f"Selected {mode.replace('_', ' ')} mode."
                        ),
                    }

                    if needs_research:
                        yield {
                            "type": "stage",
                            "id": "research",
                            "label": "Research authoritative sources",
                            "status": "running",
                            "detail": (
                                "Searching the web and preparing "
                                "a deduplicated evidence pack."
                            ),
                        }

                    else:
                        yield {
                            "type": "stage",
                            "id": "orchestrator",
                            "label": "Create the article plan",
                            "status": "running",
                            "detail": (
                                "Creating the article structure, "
                                "goals and writing tasks."
                            ),
                        }

                # =================================================
                # Research
                # =================================================
                elif node_name == "research":
                    evidence = node_update.get(
                        "evidence",
                        [],
                    )

                    if not isinstance(evidence, list):
                        evidence = []

                    yield {
                        "type": "research_complete",
                        "count": len(evidence),
                        "evidence": evidence[:12],
                    }

                    yield {
                        "type": "stage",
                        "id": "research",
                        "label": "Research authoritative sources",
                        "status": "completed",
                        "detail": (
                            f"Prepared {len(evidence)} "
                            "deduplicated sources."
                        ),
                    }

                    yield {
                        "type": "stage",
                        "id": "orchestrator",
                        "label": "Create the article plan",
                        "status": "running",
                        "detail": (
                            "Creating sections, goals, bullets "
                            "and target word counts."
                        ),
                    }

                # =================================================
                # Orchestrator
                # =================================================
                elif node_name == "orchestrator":
                    plan = node_update.get(
                        "plan",
                        {},
                    )

                    if not isinstance(plan, dict):
                        plan = {}

                    task_map = get_plan_task_map(plan)

                    yield {
                        "type": "plan",
                        "plan": plan,
                    }

                    yield {
                        "type": "stage",
                        "id": "orchestrator",
                        "label": "Create the article plan",
                        "status": "completed",
                        "detail": (
                            f"Created {len(task_map)} "
                            "article sections."
                        ),
                    }

                    yield {
                        "type": "stage",
                        "id": "workers",
                        "label": "Write the planned sections",
                        "status": "running",
                        "detail": (
                            "Section workers are writing "
                            "the article in parallel."
                        ),
                    }

                # =================================================
                # Workers
                # =================================================
                elif node_name == "worker":
                    sections = node_update.get(
                        "sections",
                        [],
                    )

                    if not isinstance(sections, list):
                        sections = []

                    for section in sections:
                        if not isinstance(
                            section,
                            (list, tuple),
                        ):
                            continue

                        if len(section) != 2:
                            continue

                        raw_task_id, section_markdown = section

                        try:
                            task_id = int(raw_task_id)
                        except (TypeError, ValueError):
                            continue

                        # A parallel worker update should be sent once.
                        if task_id in completed_task_ids:
                            continue

                        completed_task_ids.add(task_id)

                        task_information = task_map.get(
                            task_id,
                            {},
                        )

                        title = task_information.get(
                            "title",
                            f"Section {task_id}",
                        )

                        yield {
                            "type": "section_complete",
                            "task_id": task_id,
                            "title": title,
                            "markdown": str(section_markdown),
                            "completed": len(
                                completed_task_ids
                            ),
                            "total": len(task_map),
                        }

                    if (
                        task_map
                        and len(completed_task_ids) >= len(task_map)
                        and not workers_completed_event_sent
                    ):
                        workers_completed_event_sent = True

                        yield {
                            "type": "stage",
                            "id": "workers",
                            "label": "Write the planned sections",
                            "status": "completed",
                            "detail": (
                                f"Completed all "
                                f"{len(task_map)} sections."
                            ),
                        }

                        yield {
                            "type": "stage",
                            "id": "reducer",
                            "label": "Assemble the final article",
                            "status": "running",
                            "detail": (
                                "Merging the written sections "
                                "into the final Markdown article."
                            ),
                        }

                        reducer_started_event_sent = True

                # =================================================
                # Root reducer update
                # =================================================
                elif node_name == "reducer":
                    if not reducer_started_event_sent:
                        yield {
                            "type": "stage",
                            "id": "reducer",
                            "label": "Assemble the final article",
                            "status": "running",
                            "detail": "Merging the written sections.",
                        }
                        reducer_started_event_sent = True

                    generated_final = node_update.get(
                        "final"
                    )

                    if generated_final:
                        final_markdown = str(
                            generated_final
                        )

        # -----------------------------------------------------
        # Retrieve the final checkpoint when the root reducer
        # update did not contain the complete final output.
        # -----------------------------------------------------
        if not final_markdown:
            snapshot = workflow.get_state(config)

            state_values = getattr(
                snapshot,
                "values",
                {},
            )

            if isinstance(state_values, dict):
                final_markdown = str(
                    state_values.get(
                        "final",
                        "",
                    )
                )

        if not final_markdown:
            raise RuntimeError(
                "The workflow completed but did not return final Markdown."
            )

        save_final_markdown(
            run_id=run_id,
            markdown=final_markdown,
        )

        yield {
            "type": "stage",
            "id": "reducer",
            "label": "Assemble the final article",
            "status": "completed",
            "detail": "The final Markdown article is ready.",
        }

        yield {
            "type": "final",
            "run_id": run_id,
            "markdown": final_markdown,
            "download_url": (
                f"/api/runs/{run_id}/download"
            ),
        }

        yield {
            "type": "done",
            "run_id": run_id,
        }

    except GeneratorExit:
        logger.info(
            "Browser disconnected from run %s",
            run_id,
        )
        raise

    except Exception:
        logger.exception(
            "Workflow run %s failed",
            run_id,
        )

        yield {
            "type": "error",
            "run_id": run_id,
            "message": "Blog generation failed. Check the server logs.",
        }


def stream_frontend(events: Generator[dict[str, Any], None, None]) -> Generator[str, None, None]:
    stages = {
        "router": (0, 5, 15),
        "research": (1, 20, 40),
        "orchestrator": (2, 45, 60),
        "workers": (3, 65, 90),
        "reducer": (3, 94, 98),
    }
    step, progress = 0, 0

    for event in events:
        event_type = event["type"]
        payload = {}
        if event_type == "stage":
            step, start, end = stages[event["id"]]
            progress = end if event["status"] == "completed" else start
            message = event["detail"]
        elif event_type == "plan":
            step, progress = 2, 55
            payload["plan"] = [
                {
                    "title": task["title"],
                    "description": task["goal"],
                    "words": task["target_words"],
                }
                for task in get_plan_task_map(event["plan"]).values()
            ]
            message = "Article outline ready."
        elif event_type == "section_complete":
            step = 3
            progress = 65 + 25 * event["completed"] // max(event["total"], event["completed"])
            message = f"Finished section: {event['title']}"
        elif event_type == "final":
            progress = 100
            payload.update(event)
            message = "The final Markdown article is ready."
        elif event_type == "error":
            payload.update(event)
            message = event["message"]
        else:
            continue

        yield create_sse_event(
            {**payload, "step": step, "message": message, "progress": progress}
        )


@app.get("/")
def home():
    return RedirectResponse(FRONTEND_ORIGIN)


# ---------------------------------------------------------
# Health endpoint
# ---------------------------------------------------------
@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "workflow": "loaded",
    }


# ---------------------------------------------------------
# Agent execution endpoint
# ---------------------------------------------------------
@app.post("/api/run")
def run_agent(request_data: AgentRunRequest):
    events = run_events(request_data.topic)
    return streaming_response(create_sse_event(event) for event in events)


@app.post("/run")
def run_from_frontend(request_data: FrontendRunRequest):
    return streaming_response(stream_frontend(run_events(request_data.prompt)))


def run_events(topic: str) -> Generator[dict[str, Any], None, None]:
    topic = topic.strip()
    if len(topic) < 3:
        raise HTTPException(
            status_code=422,
            detail="Please provide a valid topic.",
        )

    return stream_workflow(topic=topic, run_id=uuid.uuid4().hex)


def streaming_response(events: Generator[str, None, None]) -> StreamingResponse:
    return StreamingResponse(
        events,
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# ---------------------------------------------------------
# Markdown download endpoint
# ---------------------------------------------------------
@app.get("/api/runs/{run_id}/download")
def download_markdown(run_id: str):
    # Only allow safe run ID characters.
    safe_run_id = "".join(
        character
        for character in run_id
        if character.isalnum()
        or character in {"-", "_"}
    )

    if safe_run_id != run_id:
        raise HTTPException(
            status_code=400,
            detail="Invalid run ID.",
        )

    output_file = (
        OUTPUTS_DIR
        / safe_run_id
        / "blog.md"
    )

    if not output_file.is_file():
        raise HTTPException(
            status_code=404,
            detail="Generated Markdown file was not found.",
        )

    return FileResponse(
        path=output_file,
        media_type="text/markdown",
        filename=f"generated-blog-{safe_run_id[:8]}.md",
    )




if __name__ == "__main__":
    uvicorn.run(
        "app:app",
        host="127.0.0.1",
        port=8000,
        reload=True
    )
