# System Architecture & Specification: `agent-council-mcp`

## 1. Purpose & Core Objective
`agent-council-mcp` is a local, cross-platform (macOS, Linux, Windows) **Model Context Protocol (MCP) Multi-Agent Orchestration Hub**. It enables a primary **Orchestrator AI** (running inside MCP clients like Antigravity IDE, VS Code, Cline, or Claude CLI) to delegate deep analysis, codebase auditing, and planning tasks to specialized **Worker AIs** running asynchronously in the background.

### Key Architectural Pillars
1. **Centralized Hub & Iterative Critique Loop:** The Orchestrator AI curates clean context, dispatches non-blocking tasks to specialists, critiques their v1 reports, triggers multi-round revisions (v2, v3...), and synthesizes a final proposal for human approval.
2. **Daemon + Thin Proxy Pattern:** A persistent background daemon executes long-running tasks (3–10+ minutes) so tasks survive client disconnects and can be shared across multiple open IDE/CLI sessions.
3. **Strict Read-Only Sandbox:** Specialist workers operate strictly in read-only mode. They cannot modify files or execute shell commands; they only produce analytical reports and proposed diffs.
4. **Two-Layer Configuration Override:** Global configuration (`~/.agent-council/agents.json`) merged with project-level overrides (`<projectRoot>/.agent-council/agents.json`).
5. **Markdown Audit Trail & OS Notifications:** Every brief, specialist draft, manager critique, and final proposal is persisted as human-readable Markdown inside `<projectRoot>/.agent-council/runs/<session-id>/` alongside native OS desktop notifications.

---

## 2. Technology Stack
* **Runtime & Language:** Node.js (>= 20 LTS) with TypeScript (compiled to ESM/CJS CLI binary).
* **MCP SDK:** `@modelcontextprotocol/sdk` (supporting `stdio` for client proxy and local HTTP/IPC for daemon communication).
* **Database:** SQLite via `better-sqlite3` in `WAL` (Write-Ahead Logging) mode for concurrent reads/writes across async workers.
* **LLM Abstraction:** OpenAI-compatible HTTP client / Vercel AI SDK (`ai` + `@ai-sdk/openai-compatible`) supporting independent `baseUrl`, `apiKey`, and `model` per specialist (including local Ollama endpoints).
* **Schema Validation:** `zod` for MCP tool input validation and config parsing.
* **Desktop Notifications:** `node-notifier` for cross-platform native alerts.

---

## 3. Process Topology

```text
[MCP Client: Antigravity / Cline / Claude CLI]
       │ (stdio JSON-RPC)
       ▼
[Thin CLI Proxy: `agent-council-mcp connect`]
       │ (Local HTTP / Unix Socket / Named Pipe on 127.0.0.1)
       ▼
[Background Daemon: `agent-council-mcp daemon`]
  ├── Config Resolver (Global + Project Deep Merge)
  ├── SQLite State Engine (~/.agent-council/state/council.db)
  ├── Read-Only FS Sandbox (Path traversal & secret file guard)
  ├── Async Worker Pool (Concurrent LLM execution + internal read tools)
  ├── Markdown Artifact Writer (<projectRoot>/.agent-council/runs/...)
  └── OS Notifier (Desktop alerts on completion)