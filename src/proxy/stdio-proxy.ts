import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolveConfig } from "../daemon/config-resolver.js";
import { ORCHESTRATOR_INSTRUCTIONS } from "../mcp/instructions.js";

async function pingDaemon(port: number): Promise<boolean> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(800) });
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureDaemonRunning(port: number): Promise<void> {
  if (await pingDaemon(port)) return;

  const entryScript = fileURLToPath(new URL("../index.js", import.meta.url));
  const child = spawn(process.execPath, [entryScript, "daemon"], {
    detached: true,
    stdio: "ignore",
  });
  child.unref();

  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 250));
    if (await pingDaemon(port)) return;
  }
  throw new Error(`Failed to start agent-council daemon on port ${port}`);
}

async function callDaemon(port: number, endpoint: string, body: unknown): Promise<any> {
  await ensureDaemonRunning(port);
  const res = await fetch(`http://127.0.0.1:${port}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? `Daemon error (${res.status})`);
  return data;
}

const TOOL_DEFINITIONS = [
  {
    name: "council_list_specialists",
    description: "List all enabled specialist agents after merging global and project agents.json.",
    inputSchema: {
      type: "object",
      properties: { projectRoot: { type: "string" } },
      required: ["projectRoot"],
    },
  },
  {
    name: "council_create_session",
    description: "Create a council working session with curated context and relevant files.",
    inputSchema: {
      type: "object",
      properties: {
        projectRoot: { type: "string" },
        goal: { type: "string" },
        cleanContextSummary: { type: "string" },
        relevantFiles: { type: "array", items: { type: "string" } },
      },
      required: ["projectRoot", "goal", "cleanContextSummary"],
    },
  },
  {
    name: "council_dispatch_task",
    description: "Dispatch an asynchronous read-only background task to a specialist.",
    inputSchema: {
      type: "object",
      properties: {
        sessionId: { type: "string" },
        specialistId: { type: "string" },
        taskTitle: { type: "string" },
        instructions: { type: "string" },
        focusFiles: { type: "array", items: { type: "string" } },
      },
      required: ["sessionId", "specialistId", "taskTitle", "instructions"],
    },
  },
  {
    name: "council_poll_tasks",
    description: "Check status and progress of all tasks in a session.",
    inputSchema: {
      type: "object",
      properties: { sessionId: { type: "string" } },
      required: ["sessionId"],
    },
  },
  {
    name: "council_read_report",
    description: "Read the Markdown report for a task revision (defaults to latest).",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string" },
        revision: { type: "number" },
      },
      required: ["taskId"],
    },
  },
  {
    name: "council_critique_task",
    description: "Send manager critique feedback to trigger a revised report (v2, v3...) in the background.",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string" },
        critiqueNotes: { type: "string" },
        additionalFiles: { type: "array", items: { type: "string" } },
      },
      required: ["taskId", "critiqueNotes"],
    },
  },
  {
    name: "council_cancel_task",
    description: "Cancel a running or queued background task.",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string" },
        reason: { type: "string" },
      },
      required: ["taskId"],
    },
  },
  {
    name: "council_finalize_session",
    description: "Publish FINAL-PROPOSAL.md and send a desktop notification when the session concludes.",
    inputSchema: {
      type: "object",
      properties: {
        sessionId: { type: "string" },
        executiveSummary: { type: "string" },
        recommendedPlan: { type: "string" },
        tradeOffsAndRisks: { type: "string" },
      },
      required: ["sessionId", "executiveSummary", "recommendedPlan", "tradeOffsAndRisks"],
    },
  },
];

export async function startStdioProxy(): Promise<void> {
  const port = resolveConfig().hubSettings.daemonPort;
  await ensureDaemonRunning(port);

  const server = new Server(
    { name: "agent-council-mcp", version: "0.1.0" },
    { capabilities: { tools: {} }, instructions: ORCHESTRATOR_INSTRUCTIONS }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOL_DEFINITIONS }));

  const endpointMap: Record<string, string> = {
    council_list_specialists: "/api/list-specialists",
    council_create_session: "/api/create-session",
    council_dispatch_task: "/api/dispatch-task",
    council_poll_tasks: "/api/poll-tasks",
    council_read_report: "/api/read-report",
    council_critique_task: "/api/critique-task",
    council_cancel_task: "/api/cancel-task",
    council_finalize_session: "/api/finalize-session",
  };

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const endpoint = endpointMap[req.params.name];
    if (!endpoint) throw new Error(`Unknown tool: ${req.params.name}`);
    const result = await callDaemon(port, endpoint, req.params.arguments ?? {});
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
