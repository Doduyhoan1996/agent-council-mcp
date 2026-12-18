import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { ArtifactWriter } from "./artifact-writer.js";
import { ensureGlobalDirectories, GLOBAL_DIR, resolveConfig } from "./config-resolver.js";
import { CouncilDatabase } from "./db.js";
import { notifyUser } from "./notifier.js";
import { WorkerRunner } from "./worker-runner.js";

function readJsonBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf-8");
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res: http.ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

export function startDaemonServer(): void {
  ensureGlobalDirectories();
  const baseConfig = resolveConfig();
  const port = baseConfig.hubSettings.daemonPort;
  const db = new CouncilDatabase();
  const runner = new WorkerRunner(db);

  const server = http.createServer(async (req, res) => {
    const url = req.url ?? "/";
    try {
      if (req.method === "GET" && url === "/health") {
        return sendJson(res, 200, { ok: true, pid: process.pid, port });
      }

      if (req.method !== "POST") {
        return sendJson(res, 404, { error: "Not found" });
      }

      const body = await readJsonBody(req);

      if (url === "/api/list-specialists") {
        const cfg = resolveConfig(body.projectRoot);
        const list = cfg.specialists
          .filter((s) => s.enabled)
          .map((s) => ({
            id: s.id,
            name: s.name,
            role: s.role,
            model: s.provider.model,
            allowedExtensions: s.sandbox.allowedExtensions,
            maxFilesPerTask: s.sandbox.maxFilesPerTask,
          }));
        return sendJson(res, 200, list);
      }

      if (url === "/api/create-session") {
        const cfg = resolveConfig(body.projectRoot);
        const slug = String(body.goal)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 32);
        const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 12);
        const sessionId = `${stamp}-${slug || "session"}`;

        const briefMarkdown = [
          `# Session Brief: ${body.goal}`,
          ``,
          `**Session ID:** \`${sessionId}\``,
          `**Project Root:** \`${body.projectRoot}\``,
          `**Created At:** ${new Date().toISOString()}`,
          ``,
          `## Curated Context Summary`,
          body.cleanContextSummary,
          ``,
          `## Relevant Files`,
          ...((body.relevantFiles as string[] | undefined) ?? []).map((f) => `- \`${f}\``),
        ].join("\n");

        const sessionDir = ArtifactWriter.ensureSessionDir(
          body.projectRoot,
          sessionId,
          cfg.hubSettings.autoIgnoreRunsDir
        );
        const briefPath = ArtifactWriter.writeFile(sessionDir, "00-brief.md", briefMarkdown);

        db.createSession({
          id: sessionId,
          project_root: body.projectRoot,
          goal: body.goal,
          brief_markdown: briefMarkdown,
          status: "ACTIVE",
          created_at: Date.now(),
        });

        return sendJson(res, 200, { sessionId, briefPath });
      }

      if (url === "/api/dispatch-task") {
        const session = db.getSession(body.sessionId);
        if (!session) return sendJson(res, 404, { error: "Session not found" });

        const cfg = resolveConfig(session.project_root);
        const specialist = cfg.specialists.find((s) => s.id === body.specialistId && s.enabled);
        if (!specialist) return sendJson(res, 404, { error: `Specialist '${body.specialistId}' not found or disabled` });

        const taskId = crypto.randomUUID().slice(0, 8);
        db.createTask({
          id: taskId,
          session_id: session.id,
          specialist_id: specialist.id,
          title: body.taskTitle,
          status: "QUEUED",
          current_revision: 0,
          created_at: Date.now(),
          updated_at: Date.now(),
        });

        runner.runRevisionAsync({
          taskId,
          sessionId: session.id,
          projectRoot: session.project_root,
          config: cfg,
          specialist,
          briefMarkdown: session.brief_markdown,
          promptSent: body.instructions,
          focusFiles: body.focusFiles ?? [],
          targetRevision: 1,
        });

        return sendJson(res, 200, { taskId, status: "RUNNING", specialistId: specialist.id });
      }

      if (url === "/api/poll-tasks") {
        const tasks = db.listTasksBySession(body.sessionId).map((t) => ({
          taskId: t.id,
          specialistId: t.specialist_id,
          title: t.title,
          status: t.status,
          currentRevision: t.current_revision,
          progressNote: t.progress_note,
          elapsedSeconds: Math.round((t.updated_at - t.created_at) / 1000),
          errorMessage: t.error_message,
        }));
        return sendJson(res, 200, tasks);
      }

      if (url === "/api/read-report") {
        const rev = db.getRevision(body.taskId, body.revision);
        if (!rev) return sendJson(res, 404, { error: "Revision report not found" });
        return sendJson(res, 200, {
          taskId: rev.task_id,
          revision: rev.revision_number,
          artifactFilePath: rev.artifact_file_path,
          reportMarkdown: rev.report_markdown,
          metrics: {
            tokensIn: rev.tokens_in,
            tokensOut: rev.tokens_out,
            durationMs: rev.duration_ms,
          },
        });
      }

      if (url === "/api/critique-task") {
        const task = db.getTask(body.taskId);
        if (!task) return sendJson(res, 404, { error: "Task not found" });

        const session = db.getSession(task.session_id);
        if (!session) return sendJson(res, 404, { error: "Session not found" });

        const cfg = resolveConfig(session.project_root);
        if (task.current_revision >= cfg.hubSettings.maxCritiqueRounds) {
          return sendJson(res, 400, {
            error: `Max critique rounds (${cfg.hubSettings.maxCritiqueRounds}) reached. Synthesize current findings for user review.`,
          });
        }

        const specialist = cfg.specialists.find((s) => s.id === task.specialist_id && s.enabled);
        if (!specialist) return sendJson(res, 404, { error: "Specialist unavailable" });

        const targetRevision = task.current_revision + 1;
        const sessionDir = ArtifactWriter.getSessionDir(session.project_root, session.id);
        const seq = ArtifactWriter.nextSequencePrefix(sessionDir);
        ArtifactWriter.writeFile(
          sessionDir,
          `${seq}-${specialist.id}-critique-${task.current_revision}.md`,
          `# Manager Critique on ${specialist.id} v${task.current_revision}\n\n${body.critiqueNotes}\n`
        );

        const latestRev = db.getRevision(task.id);
        runner.runRevisionAsync({
          taskId: task.id,
          sessionId: session.id,
          projectRoot: session.project_root,
          config: cfg,
          specialist,
          briefMarkdown: session.brief_markdown,
          promptSent: latestRev?.prompt_sent ?? task.title,
          focusFiles: body.additionalFiles ?? [],
          targetRevision,
          critiqueFeedback: body.critiqueNotes,
        });

        return sendJson(res, 200, { taskId: task.id, targetRevision, status: "RUNNING" });
      }

      if (url === "/api/cancel-task") {
        runner.cancelTask(body.taskId, body.reason);
        return sendJson(res, 200, { taskId: body.taskId, status: "CANCELLED" });
      }

      if (url === "/api/finalize-session") {
        const session = db.getSession(body.sessionId);
        if (!session) return sendJson(res, 404, { error: "Session not found" });

        const cfg = resolveConfig(session.project_root);
        const sessionDir = ArtifactWriter.ensureSessionDir(
          session.project_root,
          session.id,
          cfg.hubSettings.autoIgnoreRunsDir
        );

        const finalContent = [
          `# Final Proposal: ${session.goal}`,
          ``,
          `**Session ID:** \`${session.id}\``,
          `**Finalized At:** ${new Date().toISOString()}`,
          ``,
          `## Executive Summary`,
          body.executiveSummary,
          ``,
          `## Recommended Plan`,
          body.recommendedPlan,
          ``,
          `## Trade-offs & Risks`,
          body.tradeOffsAndRisks,
        ].join("\n");

        const finalProposalPath = ArtifactWriter.writeFile(sessionDir, "FINAL-PROPOSAL.md", finalContent);
        db.finalizeSession(session.id);

        notifyUser(
          "Agent Council — Final Proposal Ready",
          session.goal,
          cfg.hubSettings.enableDesktopNotification
        );

        return sendJson(res, 200, {
          sessionId: session.id,
          finalProposalPath,
          notificationSent: cfg.hubSettings.enableDesktopNotification,
        });
      }

      return sendJson(res, 404, { error: `Unknown endpoint: ${url}` });
    } catch (err) {
      return sendJson(res, 500, { error: (err as Error).message });
    }
  });

  server.listen(port, "127.0.0.1", () => {
    fs.writeFileSync(
      path.join(GLOBAL_DIR, "daemon.pid"),
      JSON.stringify({ pid: process.pid, port, startedAt: new Date().toISOString() }, null, 2)
    );
  });
}
