# Cài đặt và kết nối MCP

**Tiếng Việt** | [English](../../guides/installation.md) · [Mục lục](../../README.md)

Cả hai cách đều chạy daemon trên máy của bạn và kết nối client MCP qua `stdio`. Không đăng ký cổng HTTP nội bộ của daemon làm endpoint MCP.

| Chọn cách cài | Khi nào nên dùng |
| --- | --- |
| [Manual Setup](#manual-setup) | Muốn giữ bản clone, đọc hoặc sửa mã nguồn, hoặc trỏ client tới một đường dẫn cố định. |
| [`npx` từ GitHub](#npx-từ-github) | Muốn chạy từ mã nguồn GitHub mà không tự clone hoặc cài CLI toàn cục. |

## Yêu cầu

- Node.js **20 trở lên**, npm và Git. `npx` đi kèm npm. Những lệnh này cần có trong `PATH` của terminal; nếu client MCP dùng môi trường khác, có thể cần đặt đường dẫn tuyệt đối tới chương trình trong `command`.
- Quyền truy cập repo GitHub và tải dependencies từ npm. Dùng một endpoint tương thích OpenAI Chat Completions với mô hình hỗ trợ gọi công cụ để chạy tác vụ, nhưng không cần endpoint để chạy `init` hoặc liệt kê công cụ MCP.
- `better-sqlite3` là dependency native. Nếu không có binary dựng sẵn cho phiên bản Node.js và hệ điều hành của bạn, bước cài đặt cần Python và bộ công cụ biên dịch C/C++ phù hợp với nền tảng.

## Manual Setup

Clone repo và chạy từ thư mục gốc của bản clone:

```bash
git clone https://github.com/Doduyhoan1996/agent-council-mcp.git
cd agent-council-mcp
npm ci --include=dev
node dist/index.js init
```

`npm ci` chạy script `prepare` để build `dist/`. Nếu sửa TypeScript sau đó, chạy lại `npm run build`. `init` tạo `~/.agent-council/agents.json` nếu chưa có, không ghi đè cấu hình sẵn có và không khởi động endpoint mô hình.

Thêm server `stdio` vào cấu hình client MCP. Đây là ví dụ dùng `mcpServers`; vị trí tệp và cấu trúc bao ngoài tùy client. Thay đường dẫn mẫu bằng đường dẫn tuyệt đối tới `dist/index.js` trong bản clone:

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

Nếu muốn dùng `agent-council-mcp` như lệnh toàn cục, chạy `npm link` trong bản clone. Khi client tìm được lệnh trên `PATH`, dùng `"command": "agent-council-mcp"` và `"args": ["connect"]`.

## npx từ GitHub

Chạy `init` trong terminal trước khi thêm server vào client. Lệnh tải mã từ GitHub và chạy CLI từ gói đã build; không tra cứu gói `agent-council-mcp` theo tên trên npm Registry. Dependencies của dự án vẫn được cài qua npm.

```bash
npx --yes --package="git+https://github.com/Doduyhoan1996/agent-council-mcp.git#master" -- agent-council-mcp init
```

`#master` cần trỏ tới bản chứa script `prepare`. Có thể thay bằng tag hoặc SHA commit chứa hỗ trợ này; ưu tiên SHA đầy đủ nếu muốn lần chạy sau dùng đúng phiên bản mã đã kiểm tra. `--yes` cho phép `npx` cài mà không hỏi, nên chỉ dùng với repo và ref bạn tin cậy. Lần đầu có thể chậm vì npm phải tải dependencies và biên dịch.

Dùng **cùng một ref** trong cấu hình MCP `stdio`:

```json
{
  "mcpServers": {
    "agent-council": {
      "command": "npx",
      "args": [
        "--yes",
        "--package=git+https://github.com/Doduyhoan1996/agent-council-mcp.git#master",
        "--",
        "agent-council-mcp",
        "connect"
      ]
    }
  }
}
```

Nếu repo yêu cầu đăng nhập, thiết lập xác thực Git bằng cơ chế quản lý thông tin xác thực của máy cho đúng tài khoản chạy client. Không chèn token vào URL hoặc tệp cấu hình MCP.

## Cấu hình và chạy thử

1. Theo [hướng dẫn cấu hình](configuration.md) để chọn endpoint, model và chuyên gia.
2. Nạp lại cấu hình MCP hoặc khởi động lại client. `connect` khởi động daemon nếu chưa có, hoặc dùng lại daemon hiện có trên cổng đã cấu hình.
3. Xác nhận client thấy 8 công cụ `council_*`. Theo [bài thực hành](usage.md) để tạo phiên và đọc báo cáo đầu tiên.

Hai cách cài dùng chung `~/.agent-council/` và không tạo hai daemon độc lập nếu dùng cùng cổng. Khi cập nhật bản clone hoặc đổi ref GitHub, nếu daemon cũ vẫn chạy thì client có thể tiếp tục dùng bản cũ. Chờ tác vụ kết thúc rồi dừng daemon cũ do bạn khởi động trước khi kết nối lại; không xóa thư mục cấu hình để cập nhật.

## Khắc phục sự cố

- **Không tìm thấy `node` hoặc `npx`:** Kiểm tra phiên bản bằng `node --version` và `npm --version`. Nếu chỉ lỗi trong client, kiểm tra `PATH` của client hoặc dùng đường dẫn tuyệt đối cho `command`. Nếu client không khởi chạy được `npx`, dùng cấu hình Manual Setup với `node`.
- **Không tìm thấy `dist/index.js` hoặc CLI:** Với Manual Setup, chạy `npm ci --include=dev` và xem bước build. Với `npx`, kiểm tra ref GitHub đã có `prepare` và npm không tắt lifecycle scripts. Nếu lỗi liên quan `better-sqlite3`, xem thông báo cài dependency native phía trên lỗi build.
- **`npx` không tải được nguồn:** Chạy lệnh `init` trong terminal để xem lỗi Git/npm. Kiểm tra quyền truy cập repo, ref và kết nối tới registry dependencies; không thay lệnh bằng `npx agent-council-mcp` vì lệnh đó tìm gói theo tên trên npm Registry.
