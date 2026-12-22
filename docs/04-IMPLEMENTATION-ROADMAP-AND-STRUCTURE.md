# Implementation Roadmap & Repository Structure

[Tiếng Việt](vi/04-IMPLEMENTATION-ROADMAP-AND-STRUCTURE.md) | **English** · [Documentation](README.en.md)

## 1. Repository structure

The tree shows repository files, including the bilingual documentation. It omits generated outputs such as `dist/` and local run data.

```text
agent-council-mcp/
├── .githooks/
│   └── pre-push
├── .gitignore
├── README.md
├── README.en.md
├── package.json
├── package-lock.json
├── tsconfig.json
├── docs/
│   ├── README.md
│   ├── README.en.md
│   ├── 00-OVERVIEW-AND-ARCHITECTURE.md
│   ├── 01-CONFIG-AND-STORAGE-SPEC.md
│   ├── 02-MCP-TOOLS-AND-PROTOCOL.md
│   ├── 03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md
│   ├── 04-IMPLEMENTATION-ROADMAP-AND-STRUCTURE.md
│   ├── guides/
│   │   ├── configuration.md
│   │   ├── installation.md
│   │   └── usage.md
│   ├── vi/
│   │   ├── guides/
│   │   │   ├── configuration.md
│   │   │   ├── installation.md
│   │   │   └── usage.md
│   │   ├── 00-OVERVIEW-AND-ARCHITECTURE.md
│   │   ├── 01-CONFIG-AND-STORAGE-SPEC.md
│   │   ├── 02-MCP-TOOLS-AND-PROTOCOL.md
│   │   ├── 03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md
│   │   └── 04-IMPLEMENTATION-ROADMAP-AND-STRUCTURE.md
│   └── review/
│       └── 00-GAPS-AND-RISKS.md
└── src/
    ├── index.ts
    ├── daemon/
    │   ├── artifact-writer.ts
    │   ├── config-resolver.ts
    │   ├── db.ts
    │   ├── notifier.ts
    │   ├── sandbox.ts
    │   ├── server.ts
    │   └── worker-runner.ts
    ├── mcp/
    │   └── instructions.ts
    ├── proxy/
    │   └── stdio-proxy.ts
    └── types/
        └── config.ts
```

## 2. Implemented in `0.1.0`

- **CLI and transport:** [`src/index.ts`](../src/index.ts) implements `connect`, `daemon`, and `init`. [`src/proxy/stdio-proxy.ts`](../src/proxy/stdio-proxy.ts) registers eight MCP tools and the embedded instructions, starts the daemon if needed, and bridges `stdio` to loopback HTTP. [`src/daemon/server.ts`](../src/daemon/server.ts) handles the local requests.
- **Configuration and persistence:** [`src/daemon/config-resolver.ts`](../src/daemon/config-resolver.ts) resolves global and workspace settings with runtime Zod schemas in [`src/types/config.ts`](../src/types/config.ts). SQLite stores session, task, and revision records in WAL mode. The daemon writes local run Markdown from `00-brief.md` to `FINAL-PROPOSAL.md`; the `audit_logs` table exists but is not populated by the current workflow.
- **Worker workflow:** The daemon starts asynchronous revisions against OpenAI-compatible endpoints, using application-level read tools. Model calls support cancellation signaling, and workers record progress and save reports. The orchestrator can request a revision and synthesize the final proposal. Desktop notifications are optional, not a delivery or completion guarantee.

## 3. Follow-up work

| Area | Remaining work |
| --- | --- |
| Configuration | Add a standalone JSON Schema for editor completion and validation, kept in sync with the runtime Zod schemas. |
| Scheduling and lifecycle | Enforce `hubSettings.maxConcurrentWorkers` and `hubSettings.taskTimeoutSeconds`; define and test task transitions for cancellation and overlapping revision requests. |
| Worker isolation | Harden filesystem containment and make read policies consistent across tools. Until then, use only trusted workspaces; the read-only interface is not an OS sandbox. See [worker boundaries](03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md). |
| Automated verification | Add tests for config resolution, worker reads and quotas, and the MCP session lifecycle using a local mock model endpoint. `npm run build` compiles the project; there is no `test` script. Verify client and OS compatibility separately rather than assuming it. |

## 4. Build and connect

See the [installation guide](guides/installation.md) for Manual Setup and `npx` from GitHub, including generic MCP `stdio` configuration for each method. Use the [tool reference](02-MCP-TOOLS-AND-PROTOCOL.md) for the session workflow and payloads.
