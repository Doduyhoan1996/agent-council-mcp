import Database from "better-sqlite3";
import path from "node:path";
import { ensureGlobalDirectories, STATE_DIR } from "./config-resolver.js";

export type SessionStatus = "ACTIVE" | "FINALIZED" | "ARCHIVED";
export type TaskStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";

export interface SessionRow {
  id: string;
  project_root: string;
  goal: string;
  brief_markdown: string;
  status: SessionStatus;
  created_at: number;
  finalized_at: number | null;
}

export interface TaskRow {
  id: string;
  session_id: string;
  specialist_id: string;
  title: string;
  status: TaskStatus;
  current_revision: number;
  progress_note: string | null;
  error_message: string | null;
  created_at: number;
  updated_at: number;
}

export interface RevisionRow {
  id: string;
  task_id: string;
  revision_number: number;
  prompt_sent: string;
  report_markdown: string;
  critique_feedback: string | null;
  artifact_file_path: string;
  tokens_in: number;
  tokens_out: number;
  duration_ms: number;
  created_at: number;
}

export class CouncilDatabase {
  private db: Database.Database;

  constructor(dbPath = path.join(STATE_DIR, "council.db")) {
    ensureGlobalDirectories();
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        project_root TEXT NOT NULL,
        goal TEXT NOT NULL,
        brief_markdown TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('ACTIVE', 'FINALIZED', 'ARCHIVED')),
        created_at INTEGER NOT NULL,
        finalized_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
        specialist_id TEXT NOT NULL,
        title TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED')),
        current_revision INTEGER NOT NULL DEFAULT 0,
        progress_note TEXT,
        error_message TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS revisions (
        id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        revision_number INTEGER NOT NULL,
        prompt_sent TEXT NOT NULL,
        report_markdown TEXT NOT NULL,
        critique_feedback TEXT,
        artifact_file_path TEXT NOT NULL,
        tokens_in INTEGER DEFAULT 0,
        tokens_out INTEGER DEFAULT 0,
        duration_ms INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL,
        UNIQUE(task_id, revision_number)
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        task_id TEXT,
        event_type TEXT NOT NULL,
        detail_json TEXT,
        created_at INTEGER NOT NULL
      );
    `);
  }

  createSession(data: Omit<SessionRow, "finalized_at">): void {
    this.db
      .prepare(
        `INSERT INTO sessions (id, project_root, goal, brief_markdown, status, created_at)
         VALUES (@id, @project_root, @goal, @brief_markdown, @status, @created_at)`
      )
      .run(data);
  }

  getSession(id: string): SessionRow | undefined {
    return this.db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id) as SessionRow | undefined;
  }

  finalizeSession(id: string): void {
    this.db
      .prepare(`UPDATE sessions SET status = 'FINALIZED', finalized_at = ? WHERE id = ?`)
      .run(Date.now(), id);
  }

  createTask(data: Omit<TaskRow, "progress_note" | "error_message">): void {
    this.db
      .prepare(
        `INSERT INTO tasks (id, session_id, specialist_id, title, status, current_revision, created_at, updated_at)
         VALUES (@id, @session_id, @specialist_id, @title, @status, @current_revision, @created_at, @updated_at)`
      )
      .run(data);
  }

  getTask(id: string): TaskRow | undefined {
    return this.db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(id) as TaskRow | undefined;
  }

  listTasksBySession(sessionId: string): TaskRow[] {
    return this.db
      .prepare(`SELECT * FROM tasks WHERE session_id = ? ORDER BY created_at ASC`)
      .all(sessionId) as TaskRow[];
  }

  updateTaskStatus(
    id: string,
    status: TaskStatus,
    options?: { progressNote?: string | null; errorMessage?: string | null; currentRevision?: number }
  ): void {
    const fields = ["status = ?", "updated_at = ?"];
    const values: unknown[] = [status, Date.now()];

    if (options?.progressNote !== undefined) {
      fields.push("progress_note = ?");
      values.push(options.progressNote);
    }
    if (options?.errorMessage !== undefined) {
      fields.push("error_message = ?");
      values.push(options.errorMessage);
    }
    if (options?.currentRevision !== undefined) {
      fields.push("current_revision = ?");
      values.push(options.currentRevision);
    }

    values.push(id);
    this.db.prepare(`UPDATE tasks SET ${fields.join(", ")} WHERE id = ?`).run(...values);
  }

  addRevision(data: RevisionRow): void {
    this.db
      .prepare(
        `INSERT INTO revisions (id, task_id, revision_number, prompt_sent, report_markdown, critique_feedback, artifact_file_path, tokens_in, tokens_out, duration_ms, created_at)
         VALUES (@id, @task_id, @revision_number, @prompt_sent, @report_markdown, @critique_feedback, @artifact_file_path, @tokens_in, @tokens_out, @duration_ms, @created_at)`
      )
      .run(data);
  }

  getRevisions(taskId: string): RevisionRow[] {
    return this.db
      .prepare(`SELECT * FROM revisions WHERE task_id = ? ORDER BY revision_number ASC`)
      .all(taskId) as RevisionRow[];
  }

  getRevision(taskId: string, revisionNumber?: number): RevisionRow | undefined {
    if (revisionNumber) {
      return this.db
        .prepare(`SELECT * FROM revisions WHERE task_id = ? AND revision_number = ?`)
        .get(taskId, revisionNumber) as RevisionRow | undefined;
    }
    return this.db
      .prepare(`SELECT * FROM revisions WHERE task_id = ? ORDER BY revision_number DESC LIMIT 1`)
      .get(taskId) as RevisionRow | undefined;
  }

  logAudit(sessionId: string, eventType: string, detail?: unknown, taskId?: string): void {
    this.db
      .prepare(
        `INSERT INTO audit_logs (session_id, task_id, event_type, detail_json, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(sessionId, taskId ?? null, eventType, detail ? JSON.stringify(detail) : null, Date.now());
  }
}
