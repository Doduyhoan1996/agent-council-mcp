# MCP Tools & Orchestration Protocol

[Tiếng Việt](vi/02-MCP-TOOLS-AND-PROTOCOL.md) | **English** · [Documentation](README.en.md)

## 1. Transport and response format

The [MCP proxy](../src/proxy/stdio-proxy.ts) advertises eight tools over `stdio` and forwards tool calls to the [local HTTP daemon](../src/daemon/server.ts). The output shapes below describe the JSON payload, not the outer MCP response. On success, the proxy returns one `content` item with `type: "text"`; parse its `text` field as JSON:

```json
{
  "content": [
    { "type": "text", "text": "[]" }
  ]
}
```

The proxy advertises input schemas and forwards arguments; it does not run separate schema validation for each tool. Daemon errors (such as an unknown session, an unavailable specialist, or a reached revision limit) surface as MCP errors, not as successful JSON payloads. A background worker failure is different: check `council_poll_tasks` for `FAILED` and `errorMessage`.

Dispatch and critique schedule work without waiting for the model result; there is no response-time guarantee. Curate file references instead of sending raw file dumps, and use only trusted workspaces. The brief, selected file contents, and worker tool results can be sent to the configured model endpoint. See [worker boundaries](03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md).

## 2. Tool reference

Arguments are required unless marked optional. `projectRoot` should be an absolute workspace path; file lists should use workspace-relative paths.

### `council_list_specialists`

- **Input:** `projectRoot` (string).
- **Behavior:** Resolves global and project `agents.json`, then lists enabled specialists.
- **Output:** An array of `{ id, name, role, model, allowedExtensions, maxFilesPerTask }`.

### `council_create_session`

- **Input:** `projectRoot`, `goal`, `cleanContextSummary` (strings); `relevantFiles` (array of strings, optional).
- **Behavior:** Builds `sessionId` as `YYYYMMDDHHmm-<slug>` using UTC and a slug derived from `goal`, falling back to `session` if the slug is empty. Creates an `ACTIVE` session and writes `.agent-council/runs/<sessionId>/00-brief.md`.
- **File context:** `relevantFiles` labels paths in the brief; it does not read those files or define the worker's read policy. To preload contents for a particular task, pass `focusFiles` on dispatch.
- **Output:** `{ sessionId, briefPath }`.

### `council_dispatch_task`

- **Input:** `sessionId`, `specialistId`, `taskTitle`, `instructions` (strings); `focusFiles` (array of strings, optional).
- **Behavior:** Looks up the session and enabled specialist, creates a task in `QUEUED` with `currentRevision` at `0`, and schedules `v1`. The worker attempts to preload only the supplied `focusFiles` under its `sandbox_read_file` rules. Without `focusFiles`, it does not fall back to the brief's `relevantFiles`.
- **Output:** `{ taskId, status: "RUNNING", specialistId }`. This is an acknowledgment, not confirmation that the task has finished or even entered `RUNNING` in storage.

### `council_poll_tasks`

- **Input:** `sessionId` (string).
- **Behavior:** Reads stored task state in creation order. A session with no matching tasks (including an unknown ID) returns `[]`.
- **Output:** An array of `{ taskId, specialistId, title, status, currentRevision, progressNote, elapsedSeconds, errorMessage }`. `progressNote` and `errorMessage` can be `null`. `elapsedSeconds` is the rounded time from creation to the last stored status or progress update, not a live timer. `currentRevision` is the last revision recorded as complete, or `0` if none.
- **Statuses:** `QUEUED` and `RUNNING` are nonterminal; handle all three terminal statuses, `COMPLETED`, `FAILED`, and `CANCELLED`, when polling. Do not wait for a desktop notification.

### `council_read_report`

- **Input:** `taskId` (string); `revision` (number, optional; use a positive revision number when specifying one).
- **Behavior:** Reads a report revision from SQLite. With no `revision`, it reads the highest saved revision, not an in-progress target. If no matching report is saved yet, it returns an error.
- **Output:** `{ taskId, revision, artifactFilePath, reportMarkdown, metrics: { tokensIn, tokensOut, durationMs } }`. `reportMarkdown` is the report body; the local artifact includes metadata as well.

### `council_critique_task`

- **Input:** `taskId`, `critiqueNotes` (strings); `additionalFiles` (array of strings, optional).
- **Behavior:** Use after polling `COMPLETED` and reading the report. The daemon does not enforce that status precondition. It rejects when `currentRevision >= hubSettings.maxCritiqueRounds`; the default `3` covers `v1` through `v3`, not three additional rounds. It writes `<seq>-<specialistId>-critique-<currentRevision>.md` and starts a revision with prior reports, feedback, and `additionalFiles` as the new preload list.
- **Output:** `{ taskId, targetRevision, status: "RUNNING" }`. Poll before reading the new revision; avoid overlapping revisions of the same task.

### `council_cancel_task`

- **Input:** `taskId` (string); `reason` (string, optional).
- **Behavior:** Intended for `QUEUED` or `RUNNING` tasks. The runner signals the active model request through `AbortController` if present and marks any matching stored task `CANCELLED`, with the reason in `progressNote` if supplied. It does not validate the task's existence or prior status and does not delete saved reports.
- **Output:** `{ taskId, status: "CANCELLED" }`. This does not confirm that upstream work has stopped or that a task row existed; check stored status with `council_poll_tasks`.

### `council_finalize_session`

- **Input:** `sessionId`, `executiveSummary`, `recommendedPlan`, `tradeOffsAndRisks` (strings).
- **Behavior:** Writes `FINAL-PROPOSAL.md` from the supplied synthesis, marks the session `FINALIZED`, and requests a desktop notification if enabled. It does not wait for, cancel, or check outstanding tasks. The orchestrator decides when to finalize and seeks human approval before implementing the proposal; finalization itself does not grant approval.
- **Output:** `{ sessionId, finalProposalPath, notificationSent }`. `notificationSent` mirrors `hubSettings.enableDesktopNotification`, not confirmed delivery.
