import crypto from "node:crypto";
import OpenAI from "openai";
import type { ChatCompletionMessageParam, ChatCompletionTool } from "openai/resources/chat/completions.js";
import { CouncilConfig, SpecialistConfig } from "../types/config.js";
import { ArtifactWriter } from "./artifact-writer.js";
import { CouncilDatabase } from "./db.js";
import { notifyUser } from "./notifier.js";
import { SandboxGuard } from "./sandbox.js";

const SANDBOX_TOOLS: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "sandbox_read_file",
      description: "Read a file or line range inside the project workspace (read-only).",
      parameters: {
        type: "object",
        properties: {
          relativePath: { type: "string" },
          startLine: { type: "number" },
          endLine: { type: "number" },
        },
        required: ["relativePath"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "sandbox_list_directory",
      description: "List files and subdirectories inside a workspace directory.",
      parameters: {
        type: "object",
        properties: {
          subDirectory: { type: "string" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "sandbox_grep_files",
      description: "Search for a regex pattern across allowed workspace files.",
      parameters: {
        type: "object",
        properties: {
          pattern: { type: "string" },
          subDirectory: { type: "string" },
        },
        required: ["pattern"],
      },
    },
  },
];

export class WorkerRunner {
  private controllers = new Map<string, AbortController>();

  constructor(private db: CouncilDatabase) {}

  cancelTask(taskId: string, reason?: string): boolean {
    const controller = this.controllers.get(taskId);
    if (controller) {
      controller.abort(reason ?? "Cancelled by orchestrator");
      this.controllers.delete(taskId);
    }
    this.db.updateTaskStatus(taskId, "CANCELLED", { progressNote: reason ?? "Cancelled" });
    return true;
  }

  runRevisionAsync(params: {
    taskId: string;
    sessionId: string;
    projectRoot: string;
    config: CouncilConfig;
    specialist: SpecialistConfig;
    briefMarkdown: string;
    promptSent: string;
    focusFiles: string[];
    targetRevision: number;
    critiqueFeedback?: string;
  }): void {
    const controller = new AbortController();
    this.controllers.set(params.taskId, controller);

    setImmediate(async () => {
      const startedAt = Date.now();
      const { taskId, sessionId, projectRoot, config, specialist, targetRevision } = params;
      const sandbox = new SandboxGuard(projectRoot, config.hubSettings.globalBlockedPaths, specialist);
      const sessionDir = ArtifactWriter.ensureSessionDir(
        projectRoot,
        sessionId,
        config.hubSettings.autoIgnoreRunsDir
      );

      try {
        this.db.updateTaskStatus(taskId, "RUNNING", {
          progressNote: `Running revision v${targetRevision} with ${specialist.provider.model}`,
        });

        const client = new OpenAI({
          baseURL: specialist.provider.baseUrl,
          apiKey: specialist.provider.apiKey || "ollama",
          timeout: specialist.provider.timeoutSeconds * 1000,
        });

        const fileSnippets: string[] = [];
        for (const f of params.focusFiles) {
          try {
            const content = sandbox.readFile(f);
            fileSnippets.push(`### File: ${f}\n\`\`\`\n${content}\n\`\`\``);
          } catch (err) {
            fileSnippets.push(`### File: ${f}\n(Skipped: ${(err as Error).message})`);
          }
        }

        const messages: ChatCompletionMessageParam[] = [
          { role: "system", content: specialist.systemPrompt },
          {
            role: "user",
            content: [
              `## Session Brief\n${params.briefMarkdown}`,
              `## Task Instructions\n${params.promptSent}`,
              fileSnippets.length > 0 ? `## Pre-loaded Focus Files\n${fileSnippets.join("\n\n")}` : "",
            ]
              .filter(Boolean)
              .join("\n\n"),
          },
        ];

        const previousRevisions = this.db.getRevisions(taskId);
        for (const rev of previousRevisions) {
          messages.push({ role: "assistant", content: rev.report_markdown });
          if (rev.critique_feedback) {
            messages.push({
              role: "user",
              content: `## Manager Critique on v${rev.revision_number}\n${rev.critique_feedback}\n\nPlease address every point above and output an updated, improved report.`,
            });
          }
        }
        if (params.critiqueFeedback) {
          messages.push({
            role: "user",
            content: `## Manager Critique\n${params.critiqueFeedback}\n\nPlease address every point above and output an updated revision (v${targetRevision}).`,
          });
        }

        let finalReport = "";
        let totalIn = 0;
        let totalOut = 0;

        for (let step = 0; step < 8; step++) {
          const response = await client.chat.completions.create(
            {
              model: specialist.provider.model,
              messages,
              tools: SANDBOX_TOOLS,
              temperature: specialist.provider.temperature,
              max_tokens: specialist.provider.maxTokens,
            },
            { signal: controller.signal }
          );

          totalIn += response.usage?.prompt_tokens ?? 0;
          totalOut += response.usage?.completion_tokens ?? 0;

          const choice = response.choices[0];
          const msg = choice.message;
          messages.push(msg);

          if (!msg.tool_calls || msg.tool_calls.length === 0) {
            finalReport = msg.content ?? "(Empty response)";
            break;
          }

          for (const call of msg.tool_calls) {
            let toolOutput = "";
            try {
              const args = JSON.parse(call.function.arguments || "{}");
              if (call.function.name === "sandbox_read_file") {
                toolOutput = sandbox.readFile(args.relativePath, args.startLine, args.endLine);
              } else if (call.function.name === "sandbox_list_directory") {
                toolOutput = JSON.stringify(sandbox.listDirectory(args.subDirectory));
              } else if (call.function.name === "sandbox_grep_files") {
                toolOutput = JSON.stringify(sandbox.grepFiles(args.pattern, args.subDirectory));
              }
              this.db.updateTaskStatus(taskId, "RUNNING", {
                progressNote: `Step ${step + 1}: executed ${call.function.name}`,
              });
            } catch (err) {
              toolOutput = `ERROR: ${(err as Error).message}`;
            }

            messages.push({
              role: "tool",
              tool_call_id: call.id,
              content: toolOutput,
            });
          }
        }

        const durationMs = Date.now() - startedAt;
        const seq = ArtifactWriter.nextSequencePrefix(sessionDir);
        const filename = `${seq}-${specialist.id}-v${targetRevision}.md`;
        const fileContent = [
          `---`,
          `taskId: ${taskId}`,
          `specialist: ${specialist.id}`,
          `model: ${specialist.provider.model}`,
          `revision: ${targetRevision}`,
          `tokensIn: ${totalIn}`,
          `tokensOut: ${totalOut}`,
          `durationMs: ${durationMs}`,
          `createdAt: ${new Date().toISOString()}`,
          `---`,
          ``,
          finalReport,
        ].join("\n");

        const artifactPath = ArtifactWriter.writeFile(sessionDir, filename, fileContent);

        this.db.addRevision({
          id: crypto.randomUUID(),
          task_id: taskId,
          revision_number: targetRevision,
          prompt_sent: params.promptSent,
          report_markdown: finalReport,
          critique_feedback: params.critiqueFeedback ?? null,
          artifact_file_path: artifactPath,
          tokens_in: totalIn,
          tokens_out: totalOut,
          duration_ms: durationMs,
          created_at: Date.now(),
        });

        this.db.updateTaskStatus(taskId, "COMPLETED", {
          currentRevision: targetRevision,
          progressNote: `Completed v${targetRevision} in ${Math.round(durationMs / 1000)}s`,
        });

        notifyUser(
          "Agent Council",
          `${specialist.name} finished v${targetRevision} (${Math.round(durationMs / 1000)}s)`,
          config.hubSettings.enableDesktopNotification
        );
      } catch (err) {
        if (controller.signal.aborted) return;
        this.db.updateTaskStatus(taskId, "FAILED", {
          errorMessage: (err as Error).message,
          progressNote: "Execution failed",
        });
      } finally {
        this.controllers.delete(taskId);
      }
    });
  }
}
