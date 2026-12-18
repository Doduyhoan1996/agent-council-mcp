# Sandbox Security, Worker Execution & Orchestrator Prompt

## 1. Read-Only Sandbox Rules
Specialist workers run inside a restricted tool-calling loop with **zero write or shell execution capabilities**.

### Internal Tools Exposed to Specialist Workers
1. `sandbox_read_file(relativePath: string, startLine?: number, endLine?: number)`
2. `sandbox_grep_files(pattern: string, subDirectory?: string)`
3. `sandbox_list_directory(subDirectory?: string)`

### Security Enforcement Layers
Before executing any internal read tool, `SandboxGuard` validates:
1. **Path Containment:** Resolve `targetPath = path.resolve(projectRoot, relativePath)`. Verify `targetPath.startsWith(path.resolve(projectRoot) + path.sep)`. Reject any `..` traversal or symlink escaping `projectRoot`.
2. **Blocked Glob Match:** Reject if `relativePath` matches any pattern in `hubSettings.globalBlockedPaths` (`.env*`, `*.pem`, `*.key`, `.git/**`, etc.).
3. **Extension Whitelist:** Unless `allowedExtensions` contains `"*"`, reject files whose extension is not listed.
4. **Byte & File Quotas:** Track cumulative bytes read per task revision. Reject further reads if `maxTotalBytes` or `maxFilesPerTask` is exceeded, instructing the LLM to synthesize with data already gathered.

---

## 2. Background Worker Execution Loop
When a task is dispatched or critiqued:
1. **Context Assembly:** Load `00-brief.md` + contents of `focusFiles` (truncated safely within quota) + previous revisions & critique notes (if `revision > 1`).
2. **Agentic Tool Loop (Max 8 internal steps):**
   * Call specialist's configured OpenAI-compatible endpoint (`baseUrl`, `apiKey`, `model`).
   * If the specialist invokes `sandbox_read_file` or `sandbox_grep_files`, execute via `SandboxGuard`, update `tasks.progress_note` in SQLite, and continue the loop.
   * When the specialist outputs its final text response, capture token usage and elapsed duration.
3. **Artifact Persistence:**
   * Write report to `<projectRoot>/.agent-council/runs/<sessionId>/<seq>-<specialistId>-v<rev>.md` with YAML frontmatter (model, tokens, duration, timestamp).
   * Insert record into `revisions` table and update `tasks.status = 'COMPLETED'`.
   * Optionally trigger a subtle OS notification if configured.

---

## 3. Built-in MCP Server `instructions` (For the Orchestrator AI)
Embed the following protocol inside the MCP `Server` initialization `instructions` field so any connected client (Antigravity, Cline, Claude CLI) automatically follows the workflow:

```text
You are connected to `agent-council-mcp`, an asynchronous multi-agent orchestration hub.
When handling complex architectural design, large codebase analysis, or multi-perspective reviews, follow this mandatory workflow:

1. CURATE FIRST (Noise Filtering): Do NOT dump raw directories into specialist tasks. First inspect the user's request, search/filter the codebase yourself, and identify only the relevant files and core constraints.
2. INITIALIZE SESSION: Call `council_list_specialists` to see available roles, then call `council_create_session` with your clean summary and curated file list.
3. DISPATCH ASYNCHRONOUSLY: Call `council_dispatch_task` to assign focused work to 1 or more specialists. Because dispatch is non-blocking, you can continue other preparatory work or dispatch parallel tasks immediately.
4. MONITOR PROGRESS: Periodically call `council_poll_tasks` until tasks reach `COMPLETED`.
5. CRITIQUE & ITERATE: Call `council_read_report` to inspect each specialist's v1 plan. Critically evaluate for edge cases, security flaws, or missing requirements. If improvements are needed, call `council_critique_task` with concrete feedback so the specialist produces a stronger v2/v3 revision.
6. SYNTHESIZE & SEEK APPROVAL: Once satisfied, call `council_finalize_session` to generate `FINAL-PROPOSAL.md` and notify the user. Present a clear executive summary to the user and WAIT for explicit user approval before modifying any project files.
```
