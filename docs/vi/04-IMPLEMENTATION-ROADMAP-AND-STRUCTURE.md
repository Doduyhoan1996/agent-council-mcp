# Lộ trình triển khai và cấu trúc kho mã

**Tiếng Việt** | [English](../04-IMPLEMENTATION-ROADMAP-AND-STRUCTURE.md) · [Mục lục](../README.md)

## 1. Cấu trúc kho mã

Cây dưới đây liệt kê các tệp trong kho mã, bao gồm tài liệu song ngữ. Cây không liệt kê đầu ra sinh tự động như `dist/` hay dữ liệu phiên chạy cục bộ.

```text
agent-council-mcp/
├── .githooks/
│   └── pre-push
├── .gitignore
├── README.md
├── README.en.md
├── package.json
├── package-lock.json
├── tsconfig.json
├── docs/
│   ├── README.md
│   ├── README.en.md
│   ├── 00-OVERVIEW-AND-ARCHITECTURE.md
│   ├── 01-CONFIG-AND-STORAGE-SPEC.md
│   ├── 02-MCP-TOOLS-AND-PROTOCOL.md
│   ├── 03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md
│   ├── 04-IMPLEMENTATION-ROADMAP-AND-STRUCTURE.md
│   ├── guides/
│   │   ├── configuration.md
│   │   ├── installation.md
│   │   └── usage.md
│   ├── vi/
│   │   ├── guides/
│   │   │   ├── configuration.md
│   │   │   ├── installation.md
│   │   │   └── usage.md
│   │   ├── 00-OVERVIEW-AND-ARCHITECTURE.md
│   │   ├── 01-CONFIG-AND-STORAGE-SPEC.md
│   │   ├── 02-MCP-TOOLS-AND-PROTOCOL.md
│   │   ├── 03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md
│   │   └── 04-IMPLEMENTATION-ROADMAP-AND-STRUCTURE.md
│   └── review/
│       └── 00-GAPS-AND-RISKS.md
└── src/
    ├── index.ts
    ├── daemon/
    │   ├── artifact-writer.ts
    │   ├── config-resolver.ts
    │   ├── db.ts
    │   ├── notifier.ts
    │   ├── sandbox.ts
    │   ├── server.ts
    │   └── worker-runner.ts
    ├── mcp/
    │   └── instructions.ts
    ├── proxy/
    │   └── stdio-proxy.ts
    └── types/
        └── config.ts
```

## 2. Đã triển khai trong `0.1.0`

- **CLI và kênh truyền:** [`src/index.ts`](../../src/index.ts) triển khai `connect`, `daemon` và `init`. [`src/proxy/stdio-proxy.ts`](../../src/proxy/stdio-proxy.ts) đăng ký tám công cụ MCP và chỉ dẫn nhúng, khởi động daemon khi cần và nối `stdio` với HTTP loopback. [`src/daemon/server.ts`](../../src/daemon/server.ts) xử lý yêu cầu cục bộ.
- **Cấu hình và lưu trữ:** [`src/daemon/config-resolver.ts`](../../src/daemon/config-resolver.ts) tổng hợp cài đặt toàn cục và workspace; schema Zod dùng lúc chạy nằm trong [`src/types/config.ts`](../../src/types/config.ts). SQLite lưu bản ghi phiên, tác vụ và phiên bản ở chế độ WAL. Daemon ghi các tệp Markdown cục bộ từ `00-brief.md` đến `FINAL-PROPOSAL.md`; bảng `audit_logs` đã tồn tại nhưng luồng hiện tại chưa ghi dữ liệu vào đó.
- **Luồng xử lý worker:** Daemon chạy bất đồng bộ các phiên bản qua endpoint tương thích OpenAI, với công cụ đọc ở cấp ứng dụng. Lượt gọi mô hình hỗ trợ tín hiệu hủy; worker ghi nhận tiến độ và lưu báo cáo. Orchestrator có thể yêu cầu phiên bản mới và tổng hợp đề xuất cuối cùng. Thông báo desktop là tùy chọn, không bảo đảm đã gửi tới nơi hay xác nhận tác vụ đã hoàn tất.

## 3. Công việc tiếp theo

| Hạng mục | Phần còn lại |
| --- | --- |
| Cấu hình | Thêm JSON Schema độc lập để trình soạn thảo hỗ trợ gợi ý và xác thực; duy trì đồng bộ với các schema Zod dùng lúc chạy. |
| Lập lịch và vòng đời | Áp dụng `hubSettings.maxConcurrentWorkers` và `hubSettings.taskTimeoutSeconds`; xác định và kiểm thử chuyển trạng thái khi hủy tác vụ hoặc khi có yêu cầu chạy chồng phiên bản. |
| Cách ly worker | Tăng cường kiểm tra đường dẫn thực trên hệ thống tệp và thống nhất chính sách đọc giữa các công cụ. Hiện tại chỉ dùng workspace tin cậy; giao diện chỉ đọc không phải sandbox cấp hệ điều hành. Xem [giới hạn của worker](03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md). |
| Kiểm thử tự động | Thêm kiểm thử cho việc tổng hợp cấu hình, quyền đọc và hạn mức của worker, và vòng đời phiên MCP với endpoint mô hình giả lập cục bộ. `npm run build` dùng để biên dịch dự án; chưa có script `test`. Cần kiểm chứng riêng khả năng tương thích với từng client và hệ điều hành thay vì mặc định là đã hỗ trợ. |

## 4. Biên dịch và kết nối

Xem [hướng dẫn cài đặt](guides/installation.md) cho Manual Setup và `npx` từ GitHub, kèm cấu hình MCP `stdio` chung cho từng cách. Xem [tham chiếu công cụ](02-MCP-TOOLS-AND-PROTOCOL.md) để biết quy trình phiên và cấu trúc dữ liệu.
