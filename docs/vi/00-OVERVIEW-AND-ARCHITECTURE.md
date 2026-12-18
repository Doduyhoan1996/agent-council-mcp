# Tổng quan và kiến trúc

**Tiếng Việt** | [English](../00-OVERVIEW-AND-ARCHITECTURE.md) · [Mục lục](../README.md)

## 1. Mục đích và quy trình

`agent-council-mcp` là bộ điều phối cục bộ cho các client dùng Model Context Protocol (MCP). Agent chính (orchestrator) chọn lọc ngữ cảnh để lập bản tóm tắt phiên, rồi giao việc phân tích hoặc lập kế hoạch cho các mô hình chuyên gia. Chuyên gia trả về báo cáo, không trực tiếp thực hiện thay đổi.

1. Orchestrator tạo phiên với mục tiêu, bản tóm tắt ngữ cảnh đã chọn lọc và danh sách tệp liên quan nếu cần.
2. Orchestrator giao tác vụ kèm chỉ dẫn và có thể chỉ định các tệp cần tập trung. Daemon bắt đầu xử lý bất đồng bộ và trả về ID tác vụ mà không đợi báo cáo.
3. Orchestrator kiểm tra trạng thái định kỳ, đọc báo cáo đã lưu và có thể gửi góp ý để yêu cầu chỉnh sửa. Giới hạn mặc định là ba phiên bản báo cáo mỗi tác vụ, tính cả bản đầu tiên.
4. Orchestrator tổng hợp kết quả và kết thúc phiên bằng cách lưu `FINAL-PROPOSAL.md` để người dùng xem xét. Thao tác kết thúc phiên không chờ tác vụ đang chạy và không thực hiện đề xuất; orchestrator chịu trách nhiệm kiểm tra trạng thái và xin phê duyệt.

## 2. Công nghệ sử dụng

| Thành phần | Triển khai |
| --- | --- |
| Môi trường chạy | Node.js 20 trở lên; TypeScript được biên dịch thành ESM trong `dist/`. |
| Giao tiếp với client | `@modelcontextprotocol/sdk` phục vụ MCP qua `stdio`. |
| Giao tiếp với daemon | HTTP nội bộ qua loopback bằng `node:http`. |
| Trạng thái | SQLite qua `better-sqlite3`, bật WAL và kiểm tra khóa ngoại. |
| Gọi mô hình | SDK `openai` gọi endpoint Chat Completions tương thích OpenAI với `baseUrl`, `apiKey` và `model` riêng cho từng chuyên gia. Endpoint cần hỗ trợ giao diện gọi công cụ mà worker sử dụng. |
| Cấu hình | `zod` kiểm tra cấu hình sau khi hợp nhất. Proxy công bố lược đồ đầu vào JSON cho các công cụ MCP. |
| Thông báo desktop | `node-notifier` thử gửi thông báo tùy chọn khi một bản báo cáo hoàn tất hoặc khi phiên kết thúc. Việc kiểm tra trạng thái định kỳ không phụ thuộc vào thông báo. |

## 3. Sơ đồ tiến trình

```text
MCP Client
  |
  | MCP / stdio
  v
Proxy (agent-council-mcp connect)
  |
  | Internal HTTP / loopback
  v
Daemon (agent-council-mcp daemon)
  |-- Config Resolver
  |-- SQLite State Store
  |-- Worker Runner + Read-only Tools --> Configured Model Endpoint
  |-- Markdown Writer
  `-- Desktop Notifier
```

Proxy kiểm tra daemon trên cổng đã đặt trong cấu hình toàn cục và khởi động daemon thành tiến trình tách riêng nếu cần. Nhiều client dùng cùng cổng có thể dùng chung daemon. Tác vụ có thể tiếp tục sau khi client ngắt kết nối nếu daemon vẫn chạy; sau khi khởi động lại, daemon không chạy tiếp các tác vụ dở dang. Giao diện HTTP phục vụ liên lạc cục bộ, không dành cho triển khai từ xa hoặc phục vụ nhiều bên dùng chung.

Daemon hợp nhất cấu hình toàn cục và cấu hình dự án, lưu trạng thái phiên, tác vụ và phiên bản báo cáo vào `~/.agent-council/state/council.db`, đồng thời ghi các tệp dễ đọc vào `<projectRoot>/.agent-council/runs/<session-id>/`. Xem [đặc tả cấu hình và lưu trữ](01-CONFIG-AND-STORAGE-SPEC.md) để biết quy tắc hợp nhất và dữ liệu được lưu.

## 4. Phạm vi tin cậy và giới hạn hiện tại

- Chỉ dùng workspace tin cậy. Bản tóm tắt phiên, chỉ dẫn tác vụ, nội dung tệp được chọn, lịch sử dùng khi chỉnh sửa báo cáo và kết quả đọc của worker có thể được gửi đến endpoint mô hình đã cấu hình. Hãy kiểm tra ngữ cảnh và nhà cung cấp trước khi giao việc.
- Công cụ của worker có thể đọc, liệt kê và tìm kiếm; không cung cấp chức năng chạy lệnh shell hay chỉnh sửa workspace. Các công cụ chỉ kiểm tra ở tầng ứng dụng, không có cơ chế cô lập của hệ điều hành và không phải ranh giới bảo mật cho workspace không tin cậy. Daemon vẫn ghi tệp kết quả của phiên và có thể cập nhật `.gitignore`.
- Worker chạy bất đồng bộ trong daemon, không chạy trong tiến trình cô lập hay trong nhóm worker có giới hạn số lượng. `maxConcurrentWorkers` và `taskTimeoutSeconds` chưa được áp dụng; `provider.timeoutSeconds` đặt thời gian chờ cho yêu cầu của SDK, không giới hạn thời lượng toàn tác vụ.
