# agent-council-mcp

**Tiếng Việt** | [English](README.en.md) · [Tài liệu](docs/README.md)

`agent-council-mcp` là hub điều phối AI chạy cục bộ qua Model Context Protocol (MCP). AI điều phối giao việc phân tích hoặc review cho các AI chuyên gia chạy bất đồng bộ, đọc báo cáo, yêu cầu bản sửa và tổng hợp đề xuất để người dùng duyệt. Daemon lưu trạng thái trong SQLite và ghi báo cáo Markdown vào workspace.

> Chỉ dùng với workspace tin cậy. Brief, nội dung tệp được chọn và kết quả đọc của worker có thể được gửi tới endpoint mô hình bạn cấu hình. Bộ công cụ của worker chỉ đọc, không phải sandbox cấp hệ điều hành; daemon vẫn ghi báo cáo cục bộ và có thể cập nhật `.gitignore` hiện có. Xem [phạm vi và giới hạn của sandbox](docs/vi/03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md).

## Bắt đầu nhanh

Cần **Node.js 20 trở lên**, npm và Git. Để chạy tác vụ, cần endpoint tương thích OpenAI Chat Completions và mô hình có hỗ trợ gọi công cụ.

### Manual Setup

Chạy từ thư mục gốc của bản clone. `npm ci` tự build `dist/` qua script `prepare`:

```bash
npm ci --include=dev
node dist/index.js init
```

### npx từ GitHub

Không cần tự clone hoặc cài CLI toàn cục. Lệnh lấy mã nguồn từ GitHub, không lấy gói theo tên từ npm Registry:

```bash
npx --yes --package="git+https://github.com/Doduyhoan1996/agent-council-mcp.git#master" -- agent-council-mcp init
```

Dùng nhánh, tag hoặc SHA chứa script `prepare`; dùng SHA đầy đủ để cố định phiên bản mã nguồn. Chỉ chạy mã từ repo và ref bạn tin cậy.

### Cấu hình và chạy tác vụ đầu tiên

1. `init` tạo `~/.agent-council/agents.json` nếu chưa có. Theo [hướng dẫn cấu hình](docs/vi/guides/configuration.md) để chọn endpoint, mô hình và chuyên gia.
2. Dùng [cấu hình MCP `stdio`](docs/vi/guides/installation.md) tương ứng với cách cài, rồi nạp lại cấu hình client. Proxy khởi động hoặc dùng lại daemon cục bộ.
3. Theo [bài thực hành phiên đầu tiên](docs/vi/guides/usage.md) để giao một tác vụ nhỏ và đọc báo cáo. Báo cáo nằm trong `<projectRoot>/.agent-council/runs/<sessionId>/`.

## Lệnh CLI

| Lệnh | Mô tả |
| --- | --- |
| `agent-council-mcp init` | Tạo thư mục và cấu hình mẫu toàn cục nếu chưa có. |
| `agent-council-mcp connect` | Chạy proxy MCP qua `stdio`; đây là chế độ mặc định. |
| `agent-council-mcp daemon` | Chạy daemon HTTP cục bộ trực tiếp. |

Các ví dụ trong bảng dùng tên CLI. Xem [hướng dẫn cài đặt](docs/vi/guides/installation.md) để biết cách gọi CLI từ bản clone, qua `npm link` hoặc qua `npx`.

## Tài liệu

- [Mục lục tiếng Việt](docs/README.md)
- [Mục lục tiếng Anh](docs/README.en.md)

## Dành cho người đóng góp

Sau khi clone, có thể bật hook `pre-push` cục bộ của repo:

```bash
git config --local core.hooksPath .githooks
```

Hook kiểm tra đường dẫn trong các commit sắp push theo `.gitignore` ở gốc repo, kể cả tệp đã bị thêm cưỡng bức hoặc bị xóa ở commit sau. Nếu hook chặn push, hãy loại tệp khỏi các commit liên quan, không chỉ xóa khỏi thư mục làm việc. Hook không quét bí mật trong nội dung tệp; chỉ dùng giá trị giả trong các tệp cấu hình mẫu.
