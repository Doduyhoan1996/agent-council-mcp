# Configuration & Storage Specification

## 1. Directory Layout (Cross-Platform)

### Global User Space (`~/.agent-council/` or `%USERPROFILE%\.agent-council\`)
```text
~/.agent-council/
├── agents.json              # Global default specialist definitions & hub settings
├── .env                     # Optional global API keys referenced via ${VAR_NAME}
├── daemon.pid               # Active daemon PID & bound port metadata
├── state/
│   └── council.db           # SQLite database (WAL mode)
└── logs/
    └── daemon.log           # Rotating operational logs
```

### Project Workspace (`<projectRoot>/.agent-council/`)
```text
<projectRoot>/.agent-council/
├── agents.json              # Optional project-specific overrides
└── runs/
    └── <session-id>/        # e.g., 20261216-1430-auth-refactor
        ├── 00-brief.md
        ├── 01-architect-v1.md
        ├── 02-auditor-v1.md
        ├── 03-architect-critique-1.md
        ├── 04-architect-v2.md
        └── FINAL-PROPOSAL.md
```

*Note: When creating `.agent-council/runs/` inside a project, automatically append `.agent-council/runs/` to `<projectRoot>/.gitignore` if `.gitignore` exists and does not already ignore it.*

## 2. Two-Layer Configuration Merge Rules
When resolving configuration for a given `projectRoot`:
1. Load `~/.agent-council/agents.json` (auto-generate a default template if missing).
2. Check if `<projectRoot>/.agent-council/agents.json` exists.
3. **Merge Strategy:**
   * `hubSettings`: Shallow/deep merge where project keys override global keys.
   * `specialists`: Match array items by `id`.
     * If `id` exists in both: deep-merge object fields (project overrides global).
     * If `id` exists only in project: append to active list.
     * If `enabled === false` in resolved config: exclude specialist from active dispatch.
4. **Environment Variable Interpolation:** Any string value matching `${ENV_KEY}` in `provider.apiKey` or `provider.baseUrl` is resolved from `process.env` or `~/.agent-council/.env`.

## 3. `agents.json` Schema Specification
```json
{
  "$schema": "./agents.schema.json",
  "version": "1.0",
  "hubSettings": {
    "daemonPort": 49152,
    "maxConcurrentWorkers": 3,
    "maxCritiqueRounds": 3,
    "taskTimeoutSeconds": 420,
    "enableDesktopNotification": true,
    "autoIgnoreRunsDir": true,
    "globalBlockedPaths": [
      "**/.env*",
      "**/*.pem",
      "**/*.key",
      "**/.git/**",
      "**/node_modules/**",
      "**/vendor/**"
    ]
  },
  "specialists": [
    {
      "id": "architect",
      "enabled": true,
      "name": "System Architect",
      "role": "Designs module architecture, database schemas, and evaluates system-wide impact.",
      "provider": {
        "protocol": "openai-compatible",
        "baseUrl": "https://api.gateway-a.example/v1",
        "apiKey": "${COUNCIL_ARCHITECT_KEY}",
        "model": "claude-sonnet-4-6",
        "temperature": 0.2,
        "maxTokens": 16384,
        "timeoutSeconds": 300
      },
      "sandbox": {
        "mode": "read-only",
        "allowedExtensions": [".ts", ".js", ".vue", ".php", ".sql", ".json", ".yaml", ".md"],
        "maxFilesPerTask": 60,
        "maxTotalBytes": 1048576
      },
      "systemPrompt": "You are a Principal Software Architect operating in read-only mode. Analyze the curated brief and files. Provide structured options, affected files, pros/cons, and risks. When receiving manager critiques, address every point directly and produce an improved revision."
    }
  ]
}
```

## 4. SQLite Database Schema (`council.db`)
```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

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
```
