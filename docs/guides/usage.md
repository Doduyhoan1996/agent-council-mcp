# Run an Agent Council session

[Tiếng Việt](../vi/guides/usage.md) | **English** · [Documentation](../README.en.md)

This walkthrough works with either [installation method](installation.md). Connect your MCP client over `stdio` and [configure a specialist](configuration.md) before you start. The examples show the arguments to pass to each named MCP tool, not terminal commands or requests to the daemon's internal HTTP port. You can also ask the orchestrating AI in your client to perform the same steps and report the results.

## 1. Prepare a small test workspace

Create a dedicated local folder you trust and save the following text as `council-demo.md` directly inside it. The daemon's account needs permission to read the file and write reports in the folder. Replace `/absolute/path/to/council-demo` in the examples with the folder's actual absolute path as seen by the daemon; keep file references relative to that folder.

```markdown
# Library opening hours

The library opens Monday through Saturday, from 9:00 to 17:00.
It is closed on Sundays and public holidays.
The website currently lists only the weekday opening hours.
```

The brief, file contents, and worker tool results can be sent to the configured model endpoint. Do not use secrets or sensitive project files for this walkthrough. The worker's read tools are not an OS sandbox, and the daemon writes artifacts to the workspace. See the [sandbox scope and limitations](../03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md).

## 2. List specialists and create the session

Call `council_list_specialists`:

```json
{
  "projectRoot": "/absolute/path/to/council-demo"
}
```

Pick an enabled specialist that can read `.md` files. The examples assume the starter `architect`; if you choose another, use the returned `id` in the dispatch call.

Call `council_create_session`:

```json
{
  "projectRoot": "/absolute/path/to/council-demo",
  "goal": "Review the library opening hours notice",
  "cleanContextSummary": "This is a fictional test. Check the public notice against the supplied opening hours.",
  "relevantFiles": ["council-demo.md"]
}
```

Save the returned `sessionId` and `briefPath`. `relevantFiles` records paths in the brief; it does not preload file contents or limit what the worker can read.

## 3. Dispatch the task and check its status

Call `council_dispatch_task`, replacing `SESSION_ID` with the value just returned. `focusFiles` tells the worker which files to try to preload under its read rules.

```json
{
  "sessionId": "SESSION_ID",
  "specialistId": "architect",
  "taskTitle": "Check the opening hours notice",
  "instructions": "Use council-demo.md to identify what the website is missing and draft a short replacement notice. Do not invent hours or dates.",
  "focusFiles": ["council-demo.md"]
}
```

Save the returned `taskId`. The dispatch response acknowledges background work; it is not a report. Call `council_poll_tasks` and find the entry for this task:

```json
{
  "sessionId": "SESSION_ID"
}
```

- `QUEUED` or `RUNNING`: wait a few seconds between checks; use `progressNote` if present. Do not wait for desktop notifications or poll indefinitely.
- `COMPLETED`: record `currentRevision` and read the report. The first completed revision is `1`.
- `FAILED` or `CANCELLED`: stop polling. Check `errorMessage` or `progressNote` as available. To stop a task that is still running or queued, call `council_cancel_task` with its `taskId`.

## 4. Read the report and request a revision if needed

Call `council_read_report` with the returned task ID and the completed revision number:

```json
{
  "taskId": "TASK_ID",
  "revision": 1
}
```

Review `reportMarkdown` against the fixture and note `artifactFilePath` for the saved file. Omitting `revision` reads the latest saved report, not a revision currently running.

To exercise the revision flow, call `council_critique_task` only after the current revision has completed and you have read it. `additionalFiles` is the preload list for the new revision. Include the fixture again because the earlier `focusFiles` are not automatically preloaded on a critique.

```json
{
  "taskId": "TASK_ID",
  "critiqueNotes": "Make Saturday opening and the Sunday and public-holiday closures explicit in the revised notice.",
  "additionalFiles": ["council-demo.md"]
}
```

Poll again until the same task reaches `COMPLETED` at the returned `targetRevision`, then read that revision. Handle `FAILED` and `CANCELLED` as before. Avoid overlapping critiques. The default revision limit of `3` includes the initial `v1`.

## 5. Finalize and locate the outputs

Once the tasks you need have finished, review the reports and write a short synthesis. Call `council_finalize_session`. The following is an example synthesis; use your actual findings if they differ:

```json
{
  "sessionId": "SESSION_ID",
  "executiveSummary": "The current website notice lists only weekday hours and omits Saturday opening and closure details.",
  "recommendedPlan": "Publish: Open Monday through Saturday, 9:00 to 17:00. Closed on Sundays and public holidays.",
  "tradeOffsAndRisks": "Confirm the holiday schedule before publication; do not add dates that the source does not provide."
}
```

Finalizing saves the supplied proposal locally; it neither waits for outstanding tasks nor publishes the website notice or authorizes changes. Review the proposal before acting on it.

| Output | Where to find it |
| --- | --- |
| Session brief | `briefPath`, normally `<projectRoot>/.agent-council/runs/<sessionId>/00-brief.md` |
| Specialist revision | `artifactFilePath` from `council_read_report`, named like `01-architect-v1.md` in the same directory |
| Critique notes, if submitted | A numbered file named like `02-architect-critique-1.md` in the same directory |
| Final proposal | `finalProposalPath`, normally `<projectRoot>/.agent-council/runs/<sessionId>/FINAL-PROPOSAL.md` |

Use the returned paths rather than assuming the numeric prefixes. The daemon may add `.agent-council/runs/` to an existing `.gitignore` when `autoIgnoreRunsDir` is enabled. Review the outputs before sharing or committing them.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| No council tools in the client | Check the [installation guide](installation.md) for the selected launcher and reconnect over `stdio`. The daemon's HTTP port is not an MCP endpoint. |
| No specialist, or dispatch says it is unavailable | Re-run `council_list_specialists` for the same workspace and use an enabled `id`. See the [configuration guide](configuration.md). |
| Polling returns no matching task | Verify the returned `sessionId` and `taskId` and confirm dispatch succeeded. `council_poll_tasks` can return an empty list for an unknown session. |
| The report missed the fixture, or the task failed | Verify the workspace-relative file path, read policy, and preload list. A file can be skipped without failing the task. For a failed task, check `errorMessage` for endpoint, model, or other request errors before dispatching again. |
| The report or proposal is missing | Verify that the requested revision completed or finalization succeeded. Open the path returned by the corresponding tool on the filesystem used by the daemon. |

See the [MCP tool reference](../02-MCP-TOOLS-AND-PROTOCOL.md) for exact input and response formats and the [configuration and storage specification](../01-CONFIG-AND-STORAGE-SPEC.md) for persistence details.
