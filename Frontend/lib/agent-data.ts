export type RunStatus = "idle" | "running" | "completed" | "error";

export interface PlanItem {
  title: string;
  description: string;
  words: number;
}

export interface AgentEvent {
  /** Index into STEPS (0 to 3). */
  step: number;
  message: string;
  /** 0 to 100. */
  progress: number;
  /** Elapsed time label such as "0:24". Filled in by the hook when omitted. */
  time?: string;
  /** Sent once the agent has produced its outline. */
  plan?: PlanItem[];
}

export interface ArticleOutput {
  markdown: string;
  downloadUrl: string;
}

export interface RunState {
  status: RunStatus;
  step: number;
  progress: number;
  logs: AgentEvent[];
  plan: PlanItem[];
  article?: ArticleOutput;
  error?: string;
}

export const DEFAULT_PROMPT =
  "Design a production-ready RAG system with PostgreSQL and LangGraph";

export const STEPS = [
  "Understand request",
  "Research sources",
  "Create plan",
  "Write sections",
] as const;

export const CHIPS: { label: string; prompt: string }[] = [
  {
    label: "LangGraph subgraphs",
    prompt: "Explain how to structure LangGraph subgraphs for a multi-agent workflow",
  },
  { label: "Production RAG", prompt: DEFAULT_PROMPT },
  {
    label: "AI agent roundup",
    prompt: "Write a roundup of how the main AI agent frameworks compare",
  },
];

export const PLAN: PlanItem[] = [
  {
    title: "Define architecture and requirements",
    description: "Set goals, system boundaries and the retrieval quality bar.",
    words: 250,
  },
  {
    title: "Set up PostgreSQL with pgvector",
    description: "Schema, embeddings column, HNSW index and hybrid search queries.",
    words: 350,
  },
  {
    title: "Design the LangGraph workflow",
    description: "State, nodes and edges for query rewriting, retrieval and grading.",
    words: 400,
  },
  {
    title: "Implement data ingestion and processing",
    description: "Build a robust pipeline for chunking, embedding and upserting documents.",
    words: 300,
  },
  {
    title: "Add evaluation, observability and deployment",
    description: "Trace runs, score answers and ship behind FastAPI.",
    words: 350,
  },
];

/** Sample events used by the simulated run. */
export function makeEvents(prompt: string): AgentEvent[] {
  const topic = prompt.length > 60 ? `${prompt.slice(0, 57)}…` : prompt;
  return [
    { step: 0, time: "0:01", progress: 8, message: `Parsed topic: ${topic}` },
    { step: 0, time: "0:02", progress: 15, message: "Audience set to developers, format set to explainer" },
    { step: 1, time: "0:05", progress: 28, message: "Searching pgvector, LangGraph and hybrid search docs" },
    { step: 1, time: "0:19", progress: 42, message: "Collected 14 sources, kept 9 after ranking" },
    { step: 2, time: "0:24", progress: 55, message: "Drafted an outline with 5 sections", plan: PLAN },
    { step: 3, time: "0:41", progress: 65, message: "Section 1 of 5 written (250 words)" },
    { step: 3, time: "1:12", progress: 78, message: "Section 3 of 5 written (400 words)" },
    { step: 3, time: "1:49", progress: 90, message: "Section 5 of 5 written (350 words)" },
    { step: 3, time: "2:15", progress: 100, message: "Article ready: 1,650 words" },
  ];
}

/** The page opens on a finished run, like the original screenshot. */
export const INITIAL_STATE: RunState = {
  status: "completed",
  step: STEPS.length,
  progress: 100,
  logs: makeEvents(DEFAULT_PROMPT),
  plan: PLAN,
};

export const EMPTY_STATE: RunState = {
  status: "idle",
  step: 0,
  progress: 0,
  logs: [],
  plan: [],
};
