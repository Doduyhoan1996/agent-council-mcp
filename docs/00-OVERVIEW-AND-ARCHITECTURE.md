# Overview and architecture

[Tiếng Việt](vi/00-OVERVIEW-AND-ARCHITECTURE.md) | **English** · [Documentation](README.en.md)

## 1. Purpose and workflow

`agent-council-mcp` is a local orchestration hub for Model Context Protocol (MCP) clients. The primary agent (the orchestrator) curates a brief and delegates analysis or planning to specialist models. Specialists return reports, not applied changes.

1. The orchestrator creates a session with a goal, a curated summary, and an optional list of relevant files.
2. It dispatches tasks with instructions and optional focus files. The daemon starts work asynchronously and returns a task ID without waiting for the report.
3. The orchestrator polls task status, reads saved reports, and may request revisions with critique feedback. The default limit is three report versions per task, including the initial report.
4. The orchestrator synthesizes the results and finalizes the session by saving `FINAL-PROPOSAL.md` for human review. Finalization does not wait for unfinished tasks or apply the proposal; checking task status and seeking approval are the orchestrator's responsibility.

## 2. Technology stack

| Area | Implementation |
| --- | --- |
| Runtime | Node.js 20 or newer; TypeScript compiled to ESM in `dist/`. |
| Client transport | `@modelcontextprotocol/sdk` serves MCP over `stdio`. |
| Daemon transport | Internal loopback HTTP via `node:http`. |
| State | SQLite via `better-sqlite3`, with WAL and foreign keys enabled. |
| Model calls | The `openai` SDK calls OpenAI-compatible Chat Completions endpoints with per-specialist `baseUrl`, `apiKey`, and `model`. The endpoint needs to support the tool-calling interface used by the worker. |
| Configuration | `zod` validates the merged configuration. The proxy advertises JSON input schemas for MCP tools. |
| Desktop alerts | `node-notifier` attempts optional notifications when a revision completes or a session is finalized. Polling does not depend on them. |

## 3. Process topology

```text
MCP Client
  |
  | MCP / stdio
  v
Proxy (agent-council-mcp connect)
  |
  | Internal HTTP / loopback
  v
Daemon (agent-council-mcp daemon)
  |-- Config Resolver
  |-- SQLite State Store
  |-- Worker Runner + Read-only Tools --> Configured Model Endpoint
  |-- Markdown Writer
  `-- Desktop Notifier
```

The proxy checks whether the daemon is running on the globally configured port and starts it as a detached process if needed. Multiple clients using that port can share the daemon. Work can outlive a client disconnect as long as the daemon stays alive; the daemon does not resume in-flight work after a restart. The HTTP interface is for local use, not remote or multi-tenant deployment.

The daemon resolves global and project configuration, tracks sessions, tasks, and revisions in `~/.agent-council/state/council.db`, and writes human-readable files to `<projectRoot>/.agent-council/runs/<session-id>/`. See the [configuration and storage specification](01-CONFIG-AND-STORAGE-SPEC.md) for merge rules and persistence details.

## 4. Trust boundary and current limits

- Use trusted workspaces. The session brief, task instructions, selected file content, history used for revisions, and results from the worker's read tools can be sent to the configured model endpoint. Review the context and provider before dispatch.
- The worker's tools can read, list, and search; they do not expose shell execution or workspace editing. They enforce application-level checks, not operating-system isolation. They are not a security boundary for untrusted workspaces. The daemon itself writes session artifacts and can update `.gitignore`.
- Workers run asynchronously inside the daemon, not in isolated processes or a bounded worker pool. `maxConcurrentWorkers` and `taskTimeoutSeconds` are not enforced; `provider.timeoutSeconds` configures the SDK request timeout, not a deadline for the whole task.
