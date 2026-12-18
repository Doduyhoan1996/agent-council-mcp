# Worker Sandbox, Execution, and Orchestrator Instructions

[Tiếng Việt](vi/03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md) | **English** · [Documentation](README.en.md)

## 1. Read-only worker tools

The worker model receives three application-level read tools, not shell or file-write tools. This is **not** an operating-system sandbox: workers run inside the daemon, which writes reports and state locally. Use only trusted workspaces and model endpoints. The session brief, selected file contents, and tool outputs can be sent to the model endpoint.

[`SandboxGuard`](../src/daemon/sandbox.ts) resolves supplied paths against `projectRoot`, checks lexical containment, and matches normalized relative paths against `hubSettings.globalBlockedPaths`. This check does not verify the canonical filesystem target, so it does not guarantee containment through symlinks. Do not rely on blocked paths or the extension allowlist alone to protect sensitive data.

| Tool | Enforced limits |
| --- | --- |
| `sandbox_read_file(relativePath: string, startLine?: number, endLine?: number)` | Applies `allowedExtensions` (`"*"` permits all extensions) and the per-revision `maxFilesPerTask` and `maxTotalBytes` counters. Successful reads count individually, including repeated reads of the same file. The byte counter covers returned text, not how much the daemon reads from disk. Preloading `focusFiles` and later file reads share these counters within a revision. |
| `sandbox_grep_files(pattern: string, subDirectory?: string)` | Recursively searches regular files with a case-insensitive regex, filters blocked entries, skips files over 512 KiB, and returns up to 50 matches with snippets capped at 160 characters. It does not apply `allowedExtensions`, `maxFilesPerTask`, or `maxTotalBytes`. |
| `sandbox_list_directory(subDirectory?: string)` | Lists immediate entries in an allowed directory and filters blocked entries. It does not apply `allowedExtensions`, `maxFilesPerTask`, or `maxTotalBytes`. |

Both directory tools default `subDirectory` to `"."`. These limits are not a single shared read budget across all three tools.

## 2. Asynchronous worker execution

[`WorkerRunner.runRevisionAsync()`](../src/daemon/worker-runner.ts) schedules the revision in the daemon with `setImmediate`; it does not create an isolated worker process.

1. **Assemble context.** Use the stored session brief and task instructions, and attempt to preload `focusFiles` with the read policy. Skipped files are noted. On critique, the preload list comes from `additionalFiles`; saved revisions and critique feedback are appended to the model context.
2. **Call the model.** Use the configured OpenAI-compatible endpoint and model. A revision runs at most eight model-call iterations; a response can request multiple tools in one iteration. Successful tool calls update `progressNote`; tool errors are returned to the model as text. `provider.timeoutSeconds` sets the SDK timeout per request, not a deadline for the whole task. The daemon does not enforce `hubSettings.maxConcurrentWorkers` or `hubSettings.taskTimeoutSeconds`.
3. **Persist the result.** Write `<projectRoot>/.agent-council/runs/<sessionId>/<seq>-<specialistId>-v<revision>.md` with YAML metadata; store the report and metrics in `revisions`, mark the task `COMPLETED`, and optionally request a desktop notification. `COMPLETED` means the revision was saved, not that its quality or content was validated. A model execution error normally sets `FAILED`; poll instead of relying on notifications.

## 3. Embedded orchestrator instructions

The [MCP proxy](../src/proxy/stdio-proxy.ts) supplies [`ORCHESTRATOR_INSTRUCTIONS`](../src/mcp/instructions.ts) through the MCP server's `instructions` field. That source defines the embedded prompt; following it depends on the client. The practical workflow is:

1. Curate the goal, constraints, and relevant paths before calling `council_list_specialists` and `council_create_session`.
2. Assign focused work with `council_dispatch_task`. Check `council_poll_tasks` until each task reaches `COMPLETED`, `FAILED`, or `CANCELLED`; do not treat all terminal states as successful.
3. Inspect saved reports with `council_read_report` and use `council_critique_task` for targeted revisions when needed.
4. Synthesize findings with `council_finalize_session`, show the user the summary and `FINAL-PROPOSAL.md`, and wait for explicit approval before implementing changes. The daemon does not enforce this approval step; it already writes its own artifacts during the workflow.

See the [MCP tool reference](02-MCP-TOOLS-AND-PROTOCOL.md) for arguments and response fields.
