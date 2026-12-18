# Đặc tả cấu hình và lưu trữ

**Tiếng Việt** | [English](../01-CONFIG-AND-STORAGE-SPEC.md) · [Mục lục](../README.md)

## 1. Bố cục thư mục

### Thư mục toàn cục của người dùng

`~` là thư mục home do `os.homedir()` xác định.

```text
~/.agent-council/
├── agents.json
├── .env
├── daemon.pid
├── state/
│   └── council.db
└── logs/
```

- `agents.json` chứa thiết lập toàn cục và định nghĩa chuyên gia. `agent-council-mcp init` chỉ tạo tệp mẫu nếu chưa có; lệnh không khởi động hay cài đặt endpoint mô hình.
- `.env` là tệp tùy chọn; `init` không tự tạo tệp này.
- `daemon.pid` chứa JSON gồm `pid`, `port` và `startedAt` từ lần gần nhất daemon mở cổng thành công; đây không phải cách kiểm tra daemon còn chạy hay không.
- `state/council.db` là cơ sở dữ liệu SQLite được tạo khi daemon khởi động. SQLite có thể tạo các tệp phụ WAL bên cạnh tệp cơ sở dữ liệu.
- `logs/` được tạo khi thiết lập, nhưng daemon hiện không ghi hay xoay vòng tệp nhật ký trong đó.

### Workspace của dự án

```text
<projectRoot>/.agent-council/
├── agents.json
└── runs/
    └── 202612161430-auth-refactor/
        ├── 00-brief.md
        ├── 01-architect-v1.md
        ├── 02-architect-critique-1.md
        ├── 03-architect-v2.md
        └── FINAL-PROPOSAL.md
```

Tệp `agents.json` của dự án là tùy chọn. Phiên ví dụ gồm bản tóm tắt phiên, báo cáo đầu tiên đã lưu, góp ý cho báo cáo đó, bản chỉnh sửa đã lưu và đề xuất cuối cùng. Tiền tố của tệp báo cáo và tệp góp ý được gán khi ghi từng tệp; đề xuất cuối cùng có tên tệp cố định.

Khi daemon bảo đảm thư mục phiên tồn tại, daemon chỉ thêm `.agent-council/runs/` vào `<projectRoot>/.gitignore` nếu `autoIgnoreRunsDir` là `true`, tệp `.gitignore` đã tồn tại và nội dung chưa chứa đúng chuỗi đó. Daemon chỉ kiểm tra văn bản, không đánh giá quy tắc bỏ qua của Git. Thiết lập này không ngăn daemon ghi tệp kết quả.

## 2. Cách xác định cấu hình

1. `resolveConfig()` khởi tạo các thư mục toàn cục và tạo tệp mẫu `~/.agent-council/agents.json` nếu chưa có. Hàm đọc tệp toàn cục và, nếu được truyền `projectRoot`, đọc thêm `<projectRoot>/.agent-council/agents.json` khi tệp tồn tại.
2. `version` ưu tiên giá trị của dự án, rồi đến giá trị toàn cục, cuối cùng là `"1.0"`. `hubSettings` hợp nhất theo từng khóa: giá trị của dự án ghi đè giá trị toàn cục, giá trị toàn cục ghi đè mặc định tích hợp. Các mảng như `globalBlockedPaths` được thay thế toàn bộ, không nối thêm phần tử.
3. `specialists` hợp nhất theo `id`. Chuyên gia của dự án có cùng `id` sẽ ghi đè các trường cấp ngoài cùng và hợp nhất `provider` và `sandbox` theo từng khóa. Các mảng như `allowedExtensions` được thay thế toàn bộ. Chuyên gia mới phải có đủ trường bắt buộc; tệp toàn cục đã tồn tại nhưng không có `specialists` sẽ không kế thừa chuyên gia của tệp mẫu. Chuyên gia có `enabled: false` vẫn nằm trong cấu hình nhưng không xuất hiện trong danh sách có thể giao việc và không được chọn khi giao việc hay gửi góp ý.
4. Hàm chỉ nội suy tham chiếu `${VAR_NAME}` trong `provider.baseUrl` và `provider.apiKey`, trước khi Zod kiểm tra cấu hình. Giá trị trong `~/.agent-council/.env` ghi đè biến cùng tên trong môi trường tiến trình. Biến chưa định nghĩa được thay bằng chuỗi rỗng; `provider.baseUrl` sau nội suy vẫn phải là URL hợp lệ. Hàm không đọc tệp `.env` của dự án.
5. Proxy và daemon chọn cổng kết nối hoặc lắng nghe bằng `resolveConfig()` không kèm dự án. Hãy đặt `hubSettings.daemonPort` trong tệp toàn cục; giá trị ghi đè ở dự án không đổi cổng đang dùng.

## 3. Tham chiếu `agents.json`

Cấu hình sau khi hợp nhất được kiểm tra bằng `CouncilConfigSchema`. Kho mã không cung cấp tệp `agents.schema.json`. Ví dụ bên dưới là cấu hình toàn cục đầy đủ, không phải bản sao của tệp mẫu được tạo tự động. Hãy thay tên mô hình và cung cấp endpoint cùng khóa qua biến môi trường hoặc tệp `.env` toàn cục; không commit thông tin xác thực.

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
      "role": "Evaluates architectural options and their impact.",
      "provider": {
        "protocol": "openai-compatible",
        "baseUrl": "${COUNCIL_ARCHITECT_BASE_URL}",
        "apiKey": "${COUNCIL_ARCHITECT_KEY}",
        "model": "MODEL_ID",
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
      "systemPrompt": "Analyze the brief and provide options, affected files, trade-offs, and risks. Address critique feedback in later revisions."
    }
  ]
}
```

| Thiết lập | Ý nghĩa và điều kiện hợp lệ |
| --- | --- |
| `daemonPort` | Số nguyên từ 1024 đến 65535; mặc định là 49152. Lấy từ cấu hình toàn cục. |
| `maxCritiqueRounds` | Số nguyên dương; mặc định là 3. Báo cáo đầu tiên được tính là bản 1, nên mặc định quy trình thông thường cho phép v1–v3. |
| `maxConcurrentWorkers`, `taskTimeoutSeconds` | Số nguyên dương; mặc định lần lượt là 3 và 420. Daemon kiểm tra tính hợp lệ của hai giá trị nhưng hiện chưa áp dụng chúng. |
| `enableDesktopNotification`, `autoIgnoreRunsDir` | Giá trị boolean, mặc định đều bật. Lần lượt điều khiển thông báo desktop và việc cập nhật `.gitignore`. |
| `globalBlockedPaths` | Mảng mẫu glob cho các công cụ đọc của worker. Ví dụ dùng danh sách tích hợp sẵn. Các mẫu này không cung cấp cơ chế cô lập cấp hệ điều hành. |
| `id`, `name`, `role`, `systemPrompt` | Chuỗi không rỗng bắt buộc cho mỗi chuyên gia. Đặt `enabled` thành `false` để tắt chuyên gia; mặc định là `true`. |
| `provider` | `protocol` mặc định là `openai-compatible`, giá trị duy nhất được hỗ trợ. Cung cấp `baseUrl` và `apiKey` dưới dạng chuỗi để nội suy; URL sau nội suy phải hợp lệ và `model` không được rỗng. `temperature` nằm trong khoảng từ 0 đến 2; `maxTokens` và `timeoutSeconds` là số nguyên dương. `timeoutSeconds` áp dụng cho yêu cầu của SDK, không áp dụng cho toàn tác vụ. |
| `sandbox` | `mode` mặc định là `read-only`, giá trị duy nhất được hỗ trợ. Nếu không khai báo `allowedExtensions`, lược đồ dùng mặc định `["*"]`; chuyên gia trong tệp mẫu dùng danh sách cụ thể như ví dụ. Hạn mức đọc tệp trực tiếp `maxFilesPerTask` và `maxTotalBytes` là số nguyên dương. |

## 4. Dữ liệu lưu trong SQLite và Markdown

- `sessions` lưu thư mục gốc dự án, mục tiêu, bản tóm tắt phiên, trạng thái và các mốc thời gian. Bản tóm tắt cũng được ghi vào `00-brief.md`. Lược đồ chấp nhận `ARCHIVED` nhưng quy trình hiện tại không chuyển phiên sang trạng thái lưu trữ.
- `tasks` lưu thông tin tác vụ, trạng thái, số phiên bản báo cáo mới nhất đã lưu, ghi chú tiến độ, thông báo lỗi và các mốc thời gian.
- `revisions` lưu từng báo cáo đã ghi, chỉ dẫn tác vụ (không phải toàn bộ yêu cầu gửi mô hình), góp ý cho phiên bản đó nếu có, đường dẫn tệp Markdown, số token và thời gian xử lý. Tệp báo cáo có phần siêu dữ liệu ở đầu tệp. Góp ý được ghi vào tệp Markdown riêng trước khi phiên bản tiếp theo hoàn tất.
- `FINAL-PROPOSAL.md` chứa nội dung đề xuất. SQLite ghi trạng thái `FINALIZED` và thời điểm kết thúc phiên, không lưu nội dung đề xuất.
- `audit_logs` được tạo khi khởi tạo cơ sở dữ liệu và `logAudit()` có thể thêm bản ghi, nhưng quy trình hiện tại không gọi hàm này. Không dùng bảng này làm nhật ký hoạt động của hội đồng.

Lược đồ do `CouncilDatabase` khởi tạo:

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
