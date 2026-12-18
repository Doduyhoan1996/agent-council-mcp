# Tài liệu agent-council-mcp

**Tiếng Việt** | [English](README.en.md) · [README dự án](../README.md)

Mới dùng dự án? Xem [hướng dẫn bắt đầu nhanh](../README.md#bắt-đầu-nhanh) hoặc chọn một trong các hướng dẫn dưới đây.

## Hướng dẫn sử dụng

| Hướng dẫn | Nội dung |
| --- | --- |
| [Cài đặt và kết nối MCP](vi/guides/installation.md) | Manual Setup, `npx` từ GitHub và cấu hình `stdio` cho từng cách. |
| [Cấu hình](vi/guides/configuration.md) | Chọn endpoint và mô hình, đặt thông tin xác thực ngoài repo và ghi đè theo dự án. |
| [Phiên đầu tiên](vi/guides/usage.md) | Giao tác vụ, đọc báo cáo, yêu cầu phản biện và lưu đề xuất cuối. |

## Basic Design

| Tài liệu | Nội dung |
| --- | --- |
| [00 · Tổng quan và kiến trúc](vi/00-OVERVIEW-AND-ARCHITECTURE.md) | Luồng kết nối client, proxy và daemon; nơi xử lý và lưu dữ liệu. |
| [01 · Cấu hình và lưu trữ](vi/01-CONFIG-AND-STORAGE-SPEC.md) | Tham số, quy tắc ghi đè, báo cáo Markdown và SQLite. |
| [02 · Công cụ và giao thức MCP](vi/02-MCP-TOOLS-AND-PROTOCOL.md) | Đầu vào, kết quả và vòng đời của tám công cụ MCP. |
| [03 · Sandbox, worker và AI điều phối](vi/03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md) | Phạm vi đọc, giới hạn an toàn và luồng giao việc. |
| [04 · Cấu trúc dự án và lộ trình](vi/04-IMPLEMENTATION-ROADMAP-AND-STRUCTURE.md) | Những phần đã có, những phần chưa triển khai và hướng kiểm chứng. |

[Ghi chú review MVP ban đầu](review/00-GAPS-AND-RISKS.md) chỉ có tiếng Việt và ghi nhận kết quả tại thời điểm review. Ưu tiên các trang Basic Design ở trên khi tra cứu hành vi hiện tại.

## Bảo trì bản dịch

Khi thay đổi nội dung kỹ thuật hoặc ví dụ, hãy cập nhật cả hai bản trong cùng thay đổi. Giữ nguyên tên lệnh, tool, trường JSON và trạng thái; dùng liên kết tương đối hai chiều giữa các trang tương ứng.
