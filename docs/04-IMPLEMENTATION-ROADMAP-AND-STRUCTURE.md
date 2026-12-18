# Implementation Roadmap & Project Structure

## 1. Repository Structure

```text
agent-council-mcp/
├── package.json
├── tsconfig.json
├── schema/
│   └── agents.schema.json          # JSON Schema for IDE autocomplete
├── docs/
│   ├── 00-OVERVIEW-AND-ARCHITECTURE.md
│   ├── 01-CONFIG-AND-STORAGE-SPEC.md
│   ├── 02-MCP-TOOLS-AND-PROTOCOL.md
│   ├── 03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md
│   └── 04-IMPLEMENTATION-ROADMAP-AND-STRUCTURE.md
└── src/
    ├── index.ts                    # CLI entry (`connect`, `daemon`, `status`, `init`)
    ├── types/
    │   └── config.ts               # TypeScript interfaces & Zod schemas
    ├── proxy/
    │   └── stdio-proxy.ts          # MCP stdio transport forwarding to local daemon
    ├── daemon/
    │   ├── server.ts               # Local HTTP/IPC server (127.0.0.1) + health check
    │   ├── config-resolver.ts      # Global + Project deep merge & .env interpolation
    │   ├── db.ts                   # SQLite WAL initialization & repository methods
    │   ├── sandbox.ts              # Read-only path guard, grep, and chunk reader
    │   ├── worker-runner.ts        # Async queue, OpenAI-compatible client, tool loop
    │   ├── artifact-writer.ts      # Ordered Markdown file generator & .gitignore updater
    │   └── notifier.ts             # Cross-platform desktop notification wrapper
    └── mcp/
        ├── server-factory.ts       # Registers 8 MCP tools + built-in instructions
        └── tool-handlers.ts        # Maps MCP tool calls to Daemon operations
```

## 2. Phased Implementation Checklist

### Phase 1: Core Infrastructure & Persistence
- [ ] Initialize Node.js + TypeScript project (`tsconfig.json`, `package.json` with `bin` entry).
- [ ] Implement `config-resolver.ts` with auto-creation of `~/.agent-council/agents.json` and deep-merge logic for `<projectRoot>/.agent-council/agents.json`.
- [ ] Implement `db.ts` using `better-sqlite3` (`WAL` mode) with `sessions`, `tasks`, `revisions`, and `audit_logs` tables.

### Phase 2: Read-Only Sandbox & Worker Runner
- [ ] Implement `sandbox.ts` with strict path traversal protection, glob blocking, extension filtering, and byte/file quotas.
- [ ] Implement `worker-runner.ts` supporting concurrent async execution, `AbortController` cancellation, OpenAI-compatible chat completions, and internal read-only tool calling.
- [ ] Implement `artifact-writer.ts` to generate sequential Markdown files (`00-brief.md` through `FINAL-PROPOSAL.md`).

### Phase 3: Daemon, Proxy & MCP Integration
- [ ] Implement `daemon/server.ts` and `proxy/stdio-proxy.ts` with auto-spawn detachment logic.
- [ ] Register all 8 MCP tools in `mcp/server-factory.ts` with Zod validation and embedded Orchestrator instructions.
- [ ] Integrate `node-notifier` in `notifier.ts` for session completion alerts.

### Phase 4: Verification & Future Dashboard Hook
- [ ] Verify end-to-end flow: Session creation -> Parallel task dispatch -> Polling -> Critique loop (v1 -> v2) -> Final proposal & OS notification.
- [ ] *(Future Phase 2)* Mount static Web Dashboard UI on `daemon/server.ts` reading from `council.db` + SSE event stream.

## 3. MCP Client Configuration Examples
Once built and linked (`npm link` or `npx`), register in any MCP-compatible client:

```json
{
  "mcpServers": {
    "agent-council": {
      "command": "agent-council-mcp",
      "args": ["connect"]
    }
  }
}
```
