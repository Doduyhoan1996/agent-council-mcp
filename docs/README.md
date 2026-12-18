# Tài liệu agent-council-mcp

**Tiếng Việt** | [English](README.en.md) · [README dự án](../README.md)

Mới dùng dự án? Xem [hướng dẫn bắt đầu nhanh](../README.md#bắt-đầu-nhanh) để build, cấu hình một chuyên gia và kết nối client MCP.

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
