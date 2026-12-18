# Đánh giá Kỹ thuật & Các điểm chưa hoàn thiện (MVP Review)

Tài liệu này tổng hợp các điểm chưa hoàn thiện, sai khác so với đặc tả, và rủi ro tiềm ẩn được phát hiện trong mã nguồn MVP hiện tại của `agent-council-mcp`.

---

## 1. Bảo mật Read-Only Sandbox (`src/daemon/sandbox.ts`)

| Vấn đề | Mức độ | Mô tả | Hướng khắc phục đề xuất |
| :--- | :--- | :--- | :--- |
| **Chưa chặn Symlink Escape** | Cao | `validatePath` chỉ dùng `path.resolve(...)`. Nếu trong workspace có symlink trỏ ra ngoài `projectRoot` (ví dụ tới `/etc/passwd` hoặc `~/.ssh`), kiểm tra `startsWith` vẫn cho qua. | Dùng `fs.realpathSync` cho cả `projectRoot` và `absPath` (hoặc thư mục cha gần nhất) để đối chiếu đường dẫn thực tế. |
| **Chưa lọc `allowedExtensions` trong `grepFiles`** | Trung bình | `readFile` kiểm tra `allowedExtensions`, nhưng `grepFiles` chỉ kiểm tra `blockedPaths` và `stat.size <= 512KB`, khiến worker có thể grep nội dung file ngoài whitelist. | Áp dụng kiểm tra `allowedExtensions` trong `walk()` của `grepFiles`. |
| **Đọc toàn bộ file vào RAM trước khi check quota** | Trung bình | `readFile` gọi `fs.readFileSync(absPath, "utf-8")` trước rồi mới kiểm tra `bytesRead + byteLen > maxTotalBytes`. File quá lớn có thể gây tốn RAM. | Kiểm tra `stat.size` trước khi đọc (hoặc giới hạn kích thước file tối đa cho `readFile`). |
| **Regex không an toàn trong `grepFiles`** | Thấp | `new RegExp(pattern, "i")` nhận trực tiếp chuỗi từ LLM; nếu pattern sai cú pháp sẽ ném exception hoặc có nguy cơ ReDoS. | Validate/try-catch khi khởi tạo `RegExp` hoặc giới hạn độ dài/timeout tìm kiếm. |

---

## 2. Worker Execution & Concurrency (`src/daemon/worker-runner.ts`)

- **Chưa giới hạn đồng thời (`maxConcurrentWorkers`):** `hubSettings.maxConcurrentWorkers` (mặc định `3`) đã có trong config nhưng `WorkerRunner.runRevisionAsync` hiện dùng `setImmediate` chạy ngay mọi task được dispatch, chưa có hàng đợi (concurrency queue).
- **Chưa có Timeout tổng cho Task (`taskTimeoutSeconds`):** `hubSettings.taskTimeoutSeconds` (mặc định `420`) chưa được nối vào `AbortController` để hủy toàn bộ vòng lặp worker nếu vượt quá tổng thời gian cho phép (hiện chỉ có timeout cho từng HTTP request của OpenAI SDK).
- **Nguy cơ báo cáo rỗng khi hết 8 bước tool-calling:** Trong vòng lặp `for (let step = 0; step < 8; step++)`, nếu đến bước thứ 8 mà model vẫn trả `tool_calls` thay vì text response, vòng lặp kết thúc với `finalReport = ""` và vẫn lưu trạng thái `COMPLETED`. Cần thêm 1 lượt gọi cuối ép trả lời không kèm `tools` (hoặc đánh dấu `FAILED` / thông báo rõ).
- **Lưu lịch sử Critique:** Khi chạy `council_critique_task`, `critiqueFeedback` được truyền vào prompt nhưng không cập nhật vào cột `critique_feedback` của revision trước đó trong SQLite, dẫn đến các vòng sau (`v3`) có thể thiếu ngữ cảnh phản biện liền trước nếu đọc lại từ `getRevisions(taskId)`.

---

## 3. Daemon Server & MCP Proxy (`src/daemon/server.ts`, `src/proxy/stdio-proxy.ts`)

- **Thiếu Zod validation cho HTTP API (`/api/*`):** `server.ts` đọc `req` JSON body và dùng trực tiếp `body.goal`, `body.projectRoot`, `body.sessionId`... mà chưa validate kiểu dữ liệu bằng Zod schema.
- **Chưa kiểm tra tính hợp lệ của `projectRoot`:** `/api/create-session` không kiểm tra `projectRoot` có tồn tại và là thư mục hay không trước khi `mkdirSync`.
- **Xử lý lỗi khởi động Daemon:** `server.listen(port, "127.0.0.1")` chưa xử lý sự kiện `error` (ví dụ `EADDRINUSE` nếu port đã bị tiến trình khác chiếm) và chưa dọn `daemon.pid` khi tiến trình thoát (`SIGINT`/`SIGTERM`).
- **Override `daemonPort` theo project:** `stdio-proxy.ts` gọi `resolveConfig()` không truyền `projectRoot`, nên luôn kết nối tới `daemonPort` của cấu hình global (`~/.agent-council/agents.json`).

---

## 4. Database & Audit Trail (`src/daemon/db.ts`)

- **Chưa ghi `audit_logs`:** Bảng `audit_logs` và phương thức `CouncilDatabase.logAudit()` đã được định nghĩa, nhưng chưa được gọi tại `server.ts` hay `worker-runner.ts` cho các sự kiện như `FILE_READ`, `API_CALL`, `CRITIQUE_SENT`, `NOTIFICATION_SENT`.

---

## 5. Cấu trúc & Tài liệu chưa triển khai (`docs/04-IMPLEMENTATION-ROADMAP-AND-STRUCTURE.md`)

- **Thiếu `schema/agents.schema.json`:** Được nhắc đến trong `docs/01` và `docs/04` để hỗ trợ autocomplete trên IDE, nhưng chưa được tạo.
- **Sai khác nhỏ về cấu trúc thư mục:** `docs/04` liệt kê `src/mcp/server-factory.ts` và `src/mcp/tool-handlers.ts`, trong khi bản MVP hiện tại đặt định nghĩa tools và handler trực tiếp trong [src/proxy/stdio-proxy.ts](../../src/proxy/stdio-proxy.ts) và tách prompt ra [src/mcp/instructions.ts](../../src/mcp/instructions.ts).
- **Chưa có bộ test tự động:** `package.json` chưa có script `test` (unit test cho `SandboxGuard`, `resolveConfig`, `CouncilDatabase` và integration test cho daemon/proxy).
