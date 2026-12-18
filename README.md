# agent-council-mcp

**Local Async Multi-Agent Orchestration Hub via Model Context Protocol (MCP)**

`agent-council-mcp` cho phép AI điều phối chính (**Orchestrator AI** trên Antigravity IDE, Cline, Claude CLI, v.v.) giao các tác vụ phân tích kiến trúc, kiểm toán bảo mật/hiệu năng hoặc review codebase cho nhiều **Worker AI chuyên môn** chạy bất đồng bộ ở chế độ **Read-Only Sandbox**, hỗ trợ phản biện nhiều vòng (`v1 -> v2 -> v3`) và lưu vết toàn bộ dưới dạng Markdown + SQLite.

---

## Kiến trúc & Tính năng chính

- **Daemon + Thin Proxy:** `agent-council-mcp connect` chạy qua `stdio` để giao tiếp với MCP Client và tự động khởi chạy Background Daemon (`127.0.0.1:49152`), giúp các tác vụ chạy ngầm bền bỉ ngay cả khi client ngắt kết nối.
- **Read-Only Sandbox:** Worker AI chỉ có 3 công cụ đọc nội bộ (`sandbox_read_file`, `sandbox_list_directory`, `sandbox_grep_files`) với kiểm tra path traversal, danh sách file bị chặn (`.env*`, `*.pem`, `*.key`, `.git/**`...), whitelist phần mở rộng và giới hạn dung lượng đọc.
- **Cấu hình 2 tầng (Global + Project Override):** Hợp nhất `~/.agent-council/agents.json` và `<projectRoot>/.agent-council/agents.json`, hỗ trợ biến môi trường `${VAR_NAME}` từ `~/.agent-council/.env`.
- **8 MCP Tools tinh gọn:**
  - `council_list_specialists`
  - `council_create_session`
  - `council_dispatch_task`
  - `council_poll_tasks`
  - `council_read_report`
  - `council_critique_task`
  - `council_cancel_task`
  - `council_finalize_session`
- **Audit Trail & OS Notification:** Lưu trạng thái vào `~/.agent-council/state/council.db` (SQLite WAL), xuất báo cáo Markdown theo thứ tự vào `<projectRoot>/.agent-council/runs/<session-id>/`, và thông báo desktop khi hoàn tất.

---

## Yêu cầu hệ thống

- **Node.js** `>= 20.0.0`
- **npm** (đi kèm Node.js)
- Endpoint LLM tương thích chuẩn OpenAI (OpenAI, gateway nội bộ, hoặc Ollama local)

---

## Cài đặt & Build

```bash
# 1. Cài đặt dependencies
npm install

# 2. Biên dịch TypeScript -> dist/
npm run build

# 3. Link lệnh global `agent-council-mcp`
npm link

# 4. Khởi tạo thư mục cấu hình mặc định (~/.agent-council/)
agent-council-mcp init
```

Sau bước 4, file cấu hình mặc định được tạo tại `~/.agent-council/agents.json`.

### Bảo vệ khi push Git

Sau mỗi lần clone, bật hook cho repo này:

```bash
git config --local core.hooksPath .githooks
```

`.gitignore` loại trừ file cấu hình cục bộ, khóa riêng tư, dữ liệu chạy và thư mục build/cài dependency. Hook `pre-push` dùng các quy tắc trong `.gitignore` ở thư mục gốc để chặn cả file bị thêm bằng `git add -f`, kể cả khi file đã bị xóa ở một commit sau đó. Nếu bị chặn, cần bỏ file khỏi các commit sắp push, không chỉ xóa khỏi thư mục làm việc.

Hook chạy cục bộ và chỉ kiểm tra đường dẫn, không quét token trong nội dung file. Với các file mẫu như `.env.example`, chỉ dùng giá trị giả. Để bảo vệ mọi người dùng, hãy bật tính năng chặn secret khi push trên máy chủ Git nếu có.

---

## Cấu hình

### 1. Cấu hình Toàn cục (`~/.agent-council/agents.json`)

Chỉnh sửa `~/.agent-council/agents.json` để khai báo các specialist AI của bạn:

```json
{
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
        "baseUrl": "https://api.example.com/v1",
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
      "systemPrompt": "You are a Principal Software Architect operating in read-only mode..."
    }
  ]
}
```

### 2. Lưu API Key an toàn (`~/.agent-council/.env`)

```dotenv
COUNCIL_ARCHITECT_KEY=sk-your-key-here
```

### 3. Ghi đè theo từng dự án (`<projectRoot>/.agent-council/agents.json`)

Bạn có thể tạo file `.agent-council/agents.json` ngay trong thư mục gốc dự án để:
- Thay đổi `model` hoặc `systemPrompt` cho một `id` có sẵn.
- Tắt một specialist bằng `"enabled": false`.
- Bổ sung specialist mới dành riêng cho dự án đó.

---

## Kết nối vào MCP Client

Thêm cấu hình sau vào file cấu hình MCP của client bạn đang dùng (Antigravity, Cline, Claude CLI, Cursor, v.v.):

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

*(Nếu chưa chạy `npm link`, có thể dùng `"command": "node"` với `"args": ["/duong/dan/toi/agent-council-mcp/dist/index.js", "connect"]`.)*

---

## Quy trình làm việc chuẩn (Orchestrator Workflow)

MCP Server đã nhúng sẵn `instructions` cho AI điều phối:

1. **Curate First:** AI quản lý tự lọc file liên quan và tóm tắt ngữ cảnh sạch.
2. **Initialize Session:** Gọi `council_list_specialists` -> `council_create_session` (tạo `00-brief.md`).
3. **Dispatch Asynchronously:** Gọi `council_dispatch_task` cho 1 hoặc nhiều specialist chạy song song ở nền.
4. **Monitor:** Gọi `council_poll_tasks` theo dõi tiến độ cho tới khi `COMPLETED`.
5. **Critique & Iterate:** Gọi `council_read_report`, phản biện bằng `council_critique_task` để tạo `v2`, `v3`...
6. **Finalize:** Gọi `council_finalize_session` để xuất `FINAL-PROPOSAL.md` và gửi thông báo desktop.

---

## Các lệnh CLI

| Lệnh | Mô tả |
| :--- | :--- |
| `agent-council-mcp init` | Khởi tạo `~/.agent-council/` và file `agents.json` mẫu |
| `agent-council-mcp connect` | Chạy MCP stdio proxy (tự động spawn daemon nếu chưa chạy) |
| `agent-council-mcp daemon` | Chạy trực tiếp HTTP daemon trên `127.0.0.1:<daemonPort>` |

---

## Tài liệu thiết kế chi tiết

- [docs/00-OVERVIEW-AND-ARCHITECTURE.md](docs/00-OVERVIEW-AND-ARCHITECTURE.md)
- [docs/01-CONFIG-AND-STORAGE-SPEC.md](docs/01-CONFIG-AND-STORAGE-SPEC.md)
- [docs/02-MCP-TOOLS-AND-PROTOCOL.md](docs/02-MCP-TOOLS-AND-PROTOCOL.md)
- [docs/03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md](docs/03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md)
- [docs/04-IMPLEMENTATION-ROADMAP-AND-STRUCTURE.md](docs/04-IMPLEMENTATION-ROADMAP-AND-STRUCTURE.md)
