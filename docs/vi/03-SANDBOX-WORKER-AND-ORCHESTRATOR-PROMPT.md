# Sandbox, thực thi worker và chỉ dẫn cho orchestrator

**Tiếng Việt** | [English](../03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md) · [Mục lục](../README.md)

## 1. Công cụ chỉ đọc của worker

Mô hình của worker được cung cấp ba công cụ đọc ở cấp ứng dụng, không có công cụ chạy lệnh shell hay ghi tệp. Đây **không phải** sandbox cấp hệ điều hành: worker chạy trong daemon, còn daemon ghi báo cáo và trạng thái cục bộ. Chỉ dùng workspace và endpoint mô hình tin cậy. Bản tóm tắt phiên, nội dung tệp được chọn và kết quả công cụ có thể được gửi tới endpoint mô hình.

[`SandboxGuard`](../../src/daemon/sandbox.ts) phân giải đường dẫn theo `projectRoot`, kiểm tra dựa trên chuỗi đường dẫn rằng nó nằm trong thư mục gốc, rồi đối chiếu đường dẫn tương đối đã chuẩn hóa với `hubSettings.globalBlockedPaths`. Việc kiểm tra này không xác minh đích thực trên hệ thống tệp, nên không bảo đảm đường dẫn vẫn nằm trong workspace khi đi qua liên kết tượng trưng. Không dựa riêng vào danh sách đường dẫn bị chặn hay danh sách phần mở rộng được phép để bảo vệ dữ liệu nhạy cảm.

| Công cụ | Giới hạn được áp dụng |
| --- | --- |
| `sandbox_read_file(relativePath: string, startLine?: number, endLine?: number)` | Áp dụng `allowedExtensions` (`"*"` cho phép mọi phần mở rộng) và các bộ đếm `maxFilesPerTask`, `maxTotalBytes` theo từng phiên bản. Mỗi lượt đọc thành công đều được tính, kể cả khi đọc lại cùng một tệp. Bộ đếm byte chỉ tính văn bản trả về, không phải lượng dữ liệu daemon đọc từ đĩa. Việc nạp trước `focusFiles` và các lượt đọc sau đó dùng chung bộ đếm trong một phiên bản. |
| `sandbox_grep_files(pattern: string, subDirectory?: string)` | Tìm đệ quy trong các tệp thông thường bằng biểu thức chính quy không phân biệt hoa thường, lọc mục bị chặn, bỏ qua tệp lớn hơn 512 KiB và trả tối đa 50 kết quả với đoạn trích dài không quá 160 ký tự. Không áp dụng `allowedExtensions`, `maxFilesPerTask` hay `maxTotalBytes`. |
| `sandbox_list_directory(subDirectory?: string)` | Liệt kê các mục trực tiếp trong thư mục được phép và lọc mục bị chặn. Không áp dụng `allowedExtensions`, `maxFilesPerTask` hay `maxTotalBytes`. |

Hai công cụ nhận thư mục đều mặc định `subDirectory` là `"."`. Ba công cụ không dùng chung một hạn mức đọc.

## 2. Thực thi worker bất đồng bộ

[`WorkerRunner.runRevisionAsync()`](../../src/daemon/worker-runner.ts) lập lịch chạy phiên bản trong daemon bằng `setImmediate`, không tạo tiến trình worker cách ly.

1. **Chuẩn bị ngữ cảnh.** Dùng bản tóm tắt phiên đã lưu và chỉ dẫn tác vụ, rồi thử nạp trước `focusFiles` theo chính sách đọc. Tệp bị bỏ qua sẽ được ghi chú. Khi chạy lại sau phản biện, danh sách nạp trước lấy từ `additionalFiles`; các phiên bản đã lưu và phản hồi được bổ sung vào ngữ cảnh mô hình.
2. **Gọi mô hình.** Dùng endpoint tương thích OpenAI và mô hình đã cấu hình. Mỗi phiên bản có tối đa tám lượt gọi mô hình; một phản hồi có thể yêu cầu nhiều lượt gọi công cụ. Lượt gọi công cụ thành công cập nhật `progressNote`; lỗi công cụ được trả về cho mô hình dưới dạng văn bản. `provider.timeoutSeconds` đặt thời gian chờ của SDK cho mỗi yêu cầu, không phải thời hạn cho toàn bộ tác vụ. Daemon chưa áp dụng `hubSettings.maxConcurrentWorkers` và `hubSettings.taskTimeoutSeconds`.
3. **Lưu kết quả.** Ghi `<projectRoot>/.agent-council/runs/<sessionId>/<seq>-<specialistId>-v<revision>.md` cùng siêu dữ liệu YAML; lưu báo cáo và số liệu vào `revisions`, đánh dấu tác vụ `COMPLETED` và yêu cầu gửi thông báo desktop nếu bật. `COMPLETED` nghĩa là phiên bản đã được lưu, không có nghĩa nội dung hay chất lượng đã được xác minh. Lỗi khi chạy mô hình thường dẫn đến `FAILED`; hãy thăm dò thay vì dựa vào thông báo.

## 3. Chỉ dẫn nhúng cho orchestrator

[Proxy MCP](../../src/proxy/stdio-proxy.ts) truyền [`ORCHESTRATOR_INSTRUCTIONS`](../../src/mcp/instructions.ts) qua trường `instructions` của máy chủ MCP. Tệp nguồn này định nghĩa prompt nhúng; việc tuân theo phụ thuộc vào client. Quy trình thực tế:

1. Chọn lọc mục tiêu, ràng buộc và đường dẫn liên quan trước khi gọi `council_list_specialists` và `council_create_session`.
2. Giao việc cụ thể bằng `council_dispatch_task`. Dùng `council_poll_tasks` cho đến khi mỗi tác vụ đạt `COMPLETED`, `FAILED` hoặc `CANCELLED`; không coi mọi trạng thái kết thúc là thành công.
3. Xem báo cáo đã lưu bằng `council_read_report` và dùng `council_critique_task` để yêu cầu chỉnh sửa có trọng tâm khi cần.
4. Tổng hợp bằng `council_finalize_session`, trình bày tóm tắt và `FINAL-PROPOSAL.md` cho người dùng rồi đợi phê duyệt rõ ràng trước khi thực hiện thay đổi. Daemon không bắt buộc bước phê duyệt này; trong quá trình xử lý, daemon vẫn ghi các tệp kết quả của chính nó.

Xem [tham chiếu công cụ MCP](02-MCP-TOOLS-AND-PROTOCOL.md) để biết đối số và các trường phản hồi.
