# agent-council-mcp

**Tiếng Việt** | [English](README.en.md) · [Tài liệu](docs/README.md)

`agent-council-mcp` là hub điều phối AI chạy cục bộ qua Model Context Protocol (MCP). Một AI điều phối có thể giao việc phân tích hoặc review cho các AI chuyên gia chạy bất đồng bộ, đọc kết quả, yêu cầu phản biện ở phiên bản tiếp theo và tổng hợp đề xuất để người dùng duyệt. Daemon lưu trạng thái trong SQLite và ghi báo cáo Markdown vào workspace.

> Chỉ dùng với workspace tin cậy. Brief, nội dung tệp được chọn và kết quả đọc của worker có thể được gửi tới endpoint mô hình bạn cấu hình. Bộ công cụ của worker chỉ đọc, không phải sandbox cấp hệ điều hành; daemon vẫn ghi báo cáo cục bộ và có thể cập nhật `.gitignore` hiện có. Xem [phạm vi và giới hạn của sandbox](docs/vi/03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md).

## Bắt đầu nhanh

### 1. Build từ mã nguồn

Cần Node.js **20 trở lên**, npm và một endpoint tương thích OpenAI Chat Completions; hãy chọn mô hình có hỗ trợ gọi công cụ. Từ thư mục gốc của repo đã clone:

```bash
npm ci
npm run build
node dist/index.js init
```

`init` tạo `~/.agent-council/agents.json` nếu chưa có. Lệnh này không cài đặt hay khởi động endpoint mô hình. Nếu muốn dùng lệnh `agent-council-mcp` thay cho `node dist/index.js`, chạy `npm link` trong repo.

### 2. Cấu hình một chuyên gia

Trong `~/.agent-council/agents.json`, tìm specialist có `id` là `architect`. Giữ các trường khác của specialist và sửa phần `provider` để trỏ tới endpoint của bạn. Ví dụ dưới đây chỉ là nội dung của `provider`; hãy thay địa chỉ và tên mô hình trước khi sử dụng:

```json
{
  "protocol": "openai-compatible",
  "baseUrl": "https://llm.example.invalid/v1",
  "apiKey": "${COUNCIL_ARCHITECT_KEY}",
  "model": "your-tool-capable-model"
}
```

Nếu endpoint yêu cầu khóa, tạo `~/.agent-council/.env` và đặt biến sau, thay giá trị mẫu bằng khóa của bạn. Không đưa khóa thật vào repo.

```dotenv
COUNCIL_ARCHITECT_KEY=replace-with-your-key
```

Có thể giữ mẫu Ollama mà `init` tạo nếu endpoint cục bộ đã chạy và có sẵn mô hình đã khai báo. Xem [cấu hình và lưu trữ](docs/vi/01-CONFIG-AND-STORAGE-SPEC.md) để biết các tùy chọn, thứ tự ưu tiên và cách ghi đè theo dự án.

### 3. Kết nối client MCP qua `stdio`

Đăng ký server `agent-council` ở chế độ `stdio` trong client MCP. Vị trí file cấu hình và cấu trúc bao ngoài phụ thuộc vào client; ví dụ này dùng `mcpServers`. Thay đường dẫn mẫu bằng đường dẫn tuyệt đối tới `dist/index.js`:

```json
{
  "mcpServers": {
    "agent-council": {
      "command": "node",
      "args": ["/absolute/path/to/agent-council-mcp/dist/index.js", "connect"]
    }
  }
}
```

Nếu đã chạy `npm link` và client tìm thấy lệnh trên `PATH`, dùng `"command": "agent-council-mcp"` và `"args": ["connect"]`. Proxy tự dùng lại hoặc khởi động daemon cục bộ. Cổng HTTP của daemon là kênh nội bộ, không phải endpoint MCP để đăng ký trong client.

### 4. Chạy thử một tác vụ nhỏ

Mở một workspace tin cậy và chọn một tệp Markdown ngắn không chứa thông tin nhạy cảm. Chẳng hạn, bạn có thể yêu cầu AI điều phối tóm tắt `README.md` bằng specialist `architect` và cho biết vị trí báo cáo. Luồng gọi công cụ là:

1. `council_list_specialists` với `projectRoot` là đường dẫn tuyệt đối của workspace mà daemon truy cập được.
2. `council_create_session` với mục tiêu và ngữ cảnh ngắn; dùng `sessionId` trả về để gọi `council_dispatch_task`. Nếu worker cần đọc `README.md`, truyền nó trong `focusFiles` dưới dạng đường dẫn tương đối.
3. `council_poll_tasks` cho đến khi tác vụ kết thúc. Khi `COMPLETED`, gọi `council_read_report`; nếu `FAILED` hoặc `CANCELLED`, xem trạng thái và thông tin lỗi thay vì tiếp tục chờ. Không cần chờ thông báo desktop.

Báo cáo được lưu tại `<projectRoot>/.agent-council/runs/<sessionId>/`. Khi cần, dùng `council_critique_task` để yêu cầu phiên bản mới và `council_finalize_session` để ghi `FINAL-PROPOSAL.md`. Xem [đặc tả 8 công cụ MCP](docs/vi/02-MCP-TOOLS-AND-PROTOCOL.md).

## Lệnh CLI

| Lệnh | Mô tả |
| --- | --- |
| `agent-council-mcp init` | Tạo thư mục và cấu hình mẫu toàn cục nếu chưa có. |
| `agent-council-mcp connect` | Chạy proxy MCP qua `stdio`; đây là chế độ mặc định. |
| `agent-council-mcp daemon` | Chạy daemon HTTP cục bộ trực tiếp. |

Nếu không dùng `npm link`, thay `agent-council-mcp` trong các lệnh trên bằng `node dist/index.js` khi đang ở thư mục repo.

## Tài liệu

- [Mục lục tiếng Việt](docs/README.md)
- [Mục lục tiếng Anh](docs/README.en.md)

## Dành cho người đóng góp

Sau khi clone, có thể bật hook `pre-push` cục bộ của repo:

```bash
git config --local core.hooksPath .githooks
```

Hook kiểm tra đường dẫn trong các commit sắp push theo `.gitignore` ở gốc repo, kể cả tệp đã bị thêm cưỡng bức hoặc bị xóa ở commit sau. Nếu hook chặn push, hãy loại tệp khỏi các commit liên quan, không chỉ xóa khỏi thư mục làm việc. Hook không quét bí mật trong nội dung tệp; chỉ dùng giá trị giả trong các tệp cấu hình mẫu.
