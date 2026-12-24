# SpecForge

**Turn raw customer signals into validated Requirements, PRDs, Software Design Documents (SDDs), and Coding-Agent Tasks—with Human-in-the-Loop gates, Red-Team critique, and deterministic end-to-end traceability.**

Built in strict TypeScript with a headless core engine + tool-calling Q&A agent (`@specforge/core`), a Google Material Design 3 Web Studio (`@specforge/web`), and an interactive CLI (`@specforge/cli`), powered by the [Vercel AI SDK](https://sdk.vercel.ai/) (Google Gemini, OpenAI, Anthropic, Ollama/OpenAI-compatible, plus a zero-API-key Demo provider).

---

## Why SpecForge?

Prompting a generic chat UI to "write a PRD and design doc" usually produces ungrounded fluff, invented scope, and disconnected engineering docs. **SpecForge** combines a **single conversational Q&A agent entry point** with strict engineering rigor under the hood:

| Capability | What It Does |
| :--- | :--- |
| **Single Q&A Agent Entry Point** | Talk to `SpecForgeAgent` via `specforge ui` (Web Chat + Live M3 Canvas) or `specforge chat` (terminal) — it calls structured SpecForge tools autonomously |
| **Grill-Stack Clarification (`grill-me` + `pstack`)** | Playbook router + dependency-ordered Decision Tree (`DEC-001`..`DEC-N`) with Hard PRD Draft Lock, opinionated defaults, and deterministic `/unslop` + Ready-for-Dev linter |
| **Google M3 Agent Studio (`@specforge/web`)** | Light-first Material Design 3 workspace with top-bar **`Agent Q&A` / `Dashboard`** mode switch sharing live state, inline SVG diagrams, and Decision Tree progress |
| **5-Stage Greenfield Pipeline** | `Signals (SIG)` → `Customer Insights (INS)` → `Requirements (REQ)` → `PRD` → `SDD (COMP/ADR/API/MODEL)` → `Tasks (TASK)` |
| **Interactive HITL Gates** | Pauses between stages for clarifying Q&A, approval, revision with PM feedback, or pause & resume (`specforge resume`) |
| **Red-Team Critique Board** | Reviews every draft through **Staff Engineer**, **Security & Privacy**, and **UX Advocate** lenses, auto-revising blockers before human sign-off |
| **Deterministic Traceability** | Pure TypeScript verifier (zero LLM cost) catches broken IDs, orphan requirements, missing PRD/SDD coverage, and cyclic task dependencies |
| **Coding-Agent Handoff** | Exports vertical-slice `tasks.md`, `github-issues.json`, and `CODING_AGENT_HANDOFF.md` prompt packs ready for coding agents |
| **Zero-Key Demo Mode** | Try the entire Q&A Studio or CLI immediately with `npm run web` or `specforge demo` — no API key required |

---

## Architecture

```mermaid
flowchart TD
    IN["Customer Notes (.md, .txt, .csv, .json)"] --> ING["Ingestion -> SIG-xxx"]
    ING --> D["1. Discovery Agent -> INS-xxx"]
    D --> C1["Red-Team Critique + Auto-Revise"] --> G1{"HITL Gate 1"}
    G1 --> R["2. Requirements Agent -> REQ-xxx"]
    R --> C2["Red-Team Critique + Auto-Revise"] --> G2{"HITL Gate 2"}
    G2 --> QA1["Clarifying Q&A"] --> P["3. PRD Agent -> PRD"]
    P --> C3["Red-Team Critique + Auto-Revise"] --> G3{"HITL Gate 3"}
    G3 --> QA2["Technical Q&A"] --> S["4. SDD Agent -> ADRs, APIs, Models"]
    S --> C4["Red-Team Critique + Auto-Revise"] --> G4{"HITL Gate 4"}
    G4 --> T["5. Decomposer Agent -> TASK-xxx"]
    T --> V["Deterministic Traceability Verifier"]
    V --> OUT["specs/*.md + traceability.md + github-issues.json"]
```

### Monorepo Layout

- `packages/core` (`@specforge/core`) — UI-agnostic TypeScript engine & conversational tool-calling `SpecForgeAgent`: Zod schemas, multi-LLM provider adapter, stage agents, Red-Team critic, deterministic traceability verifier, Markdown/GitHub renderers, and stateful orchestrator.
- `packages/web` (`@specforge/web`) — Zero-dependency Google Material Design 3 Web Studio (Single Q&A Agent Chat + Live Spec Canvas) powered directly by `SpecForgeAgent`.
- `packages/cli` (`@specforge/cli`) — Interactive terminal CLI (`specforge ui`, `specforge chat`, `specforge run`, `specforge demo`, `specforge verify`, `specforge export`).
- `examples/focusflow` — Sample greenfield project with realistic customer discovery interviews, support tickets, and market signals.

---

## Quick Start

### 1. Install & Build

```bash
git clone https://github.com/codemakerss/specforge.git
cd specforge
npm install
npm run build
```

### 2. Launch the Google M3 Agent Studio (Zero-Key Demo)

Start the conversational Q&A Agent + Live Spec Canvas in your browser with zero API keys:

```bash
npm run web
# Opens http://127.0.0.1:4173 — click "Load Demo" or chat with the agent!
```

Or try the single-entry-point Q&A agent in your terminal:

```bash
node packages/cli/dist/bin.js chat --provider mock --demo
```

Or run the structured CLI demo pipeline:

```bash
# Interactive mode (walks through clarifying Q&A and HITL approval gates)
node packages/cli/dist/bin.js demo

# Or non-interactive auto mode
npm run demo
```

Inspect the generated specs inside `focusflow-demo/specs/`:
- `insights.md` — JTBD insights & verbatim customer evidence
- `requirements.md` — RICE/MoSCoW requirements, solution options & Gherkin acceptance criteria
- `prd.md` — Product Requirements Document with Mermaid user flows & KPIs
- `sdd.md` — Software Design Document with Architecture/Sequence diagrams, ADRs, API contracts & Data Models
- `tasks.md` & `github-issues.json` — Vertical-slice engineering tasks & coding-agent prompts
- `traceability.md` — Full `SIG -> INS -> REQ -> PRD -> SDD -> TASK` coverage matrix

### 3. Run on Your Own Greenfield Product

```bash
# Initialize a project workspace
node packages/cli/dist/bin.js init my-product --provider google --model gemini-2.5-pro
cd my-product

# Add your customer interviews, tickets, or notes (.md, .txt, .csv, .json) to inputs/
# Set your provider API key
export GOOGLE_GENERATIVE_AI_API_KEY="your-key"

# Run the interactive pipeline
node ../packages/cli/dist/bin.js run
```

---

## Supported LLM API Formats (All 9 Protocols + 16 Presets)

Configure visually via the **⚙ Model Settings** modal in `specforge ui` (with 1-click presets and **⚡ Test Connection**), in `specforge.config.json`, or via CLI flags:

| API Format | Wire Protocol | Supported Providers / Gateways |
| :--- | :--- | :--- |
| **`openai-chat`** | `POST /v1/chat/completions` | OpenAI, DeepSeek, Qwen (DashScope), Kimi (Moonshot), Zhipu GLM, OpenRouter, Groq, LM Studio, vLLM, LiteLLM |
| **`openai-responses`** | `POST /v1/responses` | OpenAI Responses API (`o3`, `o4-mini`, `o3-mini`, `gpt-4.1`) |
| **`gemini`** | `POST /v1beta/models/{model}:generateContent` | Google AI Studio (`gemini-2.5-pro`, `gemini-2.5-flash`) & Gemini proxies |
| **`anthropic`** | `POST /v1/messages` | Anthropic Claude (`claude-3-7-sonnet-latest`, `claude-sonnet-4`) & Claude-compatible gateways |
| **`azure-openai`** | `POST /openai/deployments/{deployment}/chat/completions` | Enterprise Azure OpenAI (`api-key` + `api-version`) |
| **`vertex-ai`** | `POST .../publishers/google/models/{model}:generateContent` | Enterprise Google Cloud Vertex AI (`projectId` + `location` + Bearer OAuth) |
| **`bedrock-converse`** | `POST /model/{modelId}/converse` | Enterprise AWS Bedrock Converse signed natively with AWS SigV4 |
| **`ollama-native`** | `POST /api/chat` | Local Ollama native API (`num_ctx`, `keep_alive`) |
| **`mock`** | In-memory simulator | Zero-API-key interactive demo & offline CI |

---

## CLI Reference

```bash
specforge ui [--port 4173] [--demo]   # Launch Google M3 Agent Studio (Q&A Chat + Live Spec Canvas)
specforge chat [--demo]               # Conversational Q&A session with SpecForgeAgent in terminal
specforge init [dir]                  # Create starter specforge.config.json and inputs/
specforge demo [--auto] [--dir path]  # Run bundled FocusFlow demo with zero API keys
specforge run [--from stage] [--to stage] [--auto] [--no-critique] [--provider p] [--model m]
specforge resume [--auto]             # Resume from the last paused or incomplete gate
specforge status                      # Display stage completion and traceability coverage
specforge verify [--json]             # Run deterministic traceability check (CI-friendly exit codes)
specforge export [--coding-agent-pack]# Re-render specs, github-issues.json & CODING_AGENT_HANDOFF.md
```

---

## Programmatic SDK Usage (`@specforge/core`)

Because `@specforge/core` decouples orchestration from terminal I/O via `GateHandler`, you can embed SpecForge into a Web UI, Slack bot, or CI pipeline:

```ts
import {
  ProjectConfigSchema,
  createAutoApproveGateHandler,
  createProvider,
  runPipeline,
} from '@specforge/core';

const config = ProjectConfigSchema.parse({
  projectName: 'MyProduct',
  llm: { provider: 'google', model: 'gemini-2.5-pro' },
});

const result = await runPipeline({
  projectDir: './my-product',
  config,
  provider: createProvider(config.llm),
  gateHandler: createAutoApproveGateHandler(),
});

console.log('Traceability passed:', result.traceability.passed);
```

---

## Development & Testing

```bash
npm run typecheck   # Strict TypeScript check across all workspaces
npm run build       # Build @specforge/core and @specforge/cli
npm test            # Run Vitest unit & end-to-end pipeline suite
```

## License

MIT — see [LICENSE](./LICENSE).
