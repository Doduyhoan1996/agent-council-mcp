# Công cụ MCP và giao thức điều phối

**Tiếng Việt** | [English](../02-MCP-TOOLS-AND-PROTOCOL.md) · [Mục lục](../README.md)

## 1. Kênh truyền và định dạng phản hồi

[Proxy MCP](../../src/proxy/stdio-proxy.ts) công bố tám công cụ qua `stdio` và chuyển tiếp các lượt gọi tới [daemon HTTP cục bộ](../../src/daemon/server.ts). Các cấu trúc đầu ra bên dưới mô tả dữ liệu JSON bên trong, không phải phản hồi MCP bao ngoài. Khi thành công, proxy trả về một phần tử `content` có `type: "text"`; hãy phân tích trường `text` dưới dạng JSON:

```json
{
  "content": [
    { "type": "text", "text": "[]" }
  ]
}
```

Proxy công bố schema đầu vào và chuyển tiếp đối số; nó không thực hiện bước xác thực schema riêng cho từng công cụ. Lỗi từ daemon (chẳng hạn phiên không tồn tại, chuyên gia không khả dụng hoặc đã đạt giới hạn phiên bản) được trả về dưới dạng lỗi MCP, không phải dữ liệu JSON của phản hồi thành công. Lỗi của worker chạy nền thì khác: dùng `council_poll_tasks` để kiểm tra `FAILED` và `errorMessage`.

Giao việc và phản biện lập lịch xử lý mà không đợi kết quả từ mô hình; không có cam kết về thời gian phản hồi. Chọn lọc đường dẫn thay vì gửi toàn bộ nội dung tệp, và chỉ dùng workspace tin cậy. Bản tóm tắt phiên, nội dung tệp được chọn và kết quả công cụ của worker có thể được gửi đến endpoint mô hình đã cấu hình. Xem [giới hạn của worker](03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md).

## 2. Tham chiếu công cụ

Đối số là bắt buộc trừ khi được ghi là tùy chọn. `projectRoot` nên là đường dẫn tuyệt đối đến workspace; các danh sách tệp nên dùng đường dẫn tương đối với workspace.

### `council_list_specialists`

- **Đầu vào:** `projectRoot` (chuỗi).
- **Xử lý:** Hợp nhất cấu hình `agents.json` toàn cục và của dự án, sau đó liệt kê các chuyên gia đang bật.
- **Đầu ra:** Mảng các đối tượng `{ id, name, role, model, allowedExtensions, maxFilesPerTask }`.

### `council_create_session`

- **Đầu vào:** `projectRoot`, `goal`, `cleanContextSummary` (chuỗi); `relevantFiles` (mảng chuỗi, tùy chọn).
- **Xử lý:** Tạo `sessionId` theo mẫu `YYYYMMDDHHmm-<slug>`, dùng thời gian UTC và slug từ `goal`; dùng `session` nếu slug rỗng. Tạo phiên `ACTIVE` và ghi `.agent-council/runs/<sessionId>/00-brief.md`.
- **Ngữ cảnh tệp:** `relevantFiles` ghi các đường dẫn vào bản tóm tắt, không đọc nội dung các tệp đó và không quy định quyền đọc của worker. Để nạp trước nội dung cho một tác vụ cụ thể, truyền `focusFiles` khi giao việc.
- **Đầu ra:** `{ sessionId, briefPath }`.

### `council_dispatch_task`

- **Đầu vào:** `sessionId`, `specialistId`, `taskTitle`, `instructions` (chuỗi); `focusFiles` (mảng chuỗi, tùy chọn).
- **Xử lý:** Tìm phiên và chuyên gia đang bật, tạo tác vụ ở trạng thái `QUEUED` với `currentRevision` là `0`, rồi lập lịch chạy `v1`. Worker chỉ thử nạp trước các tệp truyền qua `focusFiles` theo quy tắc của `sandbox_read_file`; không tự dùng `relevantFiles` trong bản tóm tắt nếu không có `focusFiles`.
- **Đầu ra:** `{ taskId, status: "RUNNING", specialistId }`. Đây là xác nhận đã nhận yêu cầu, không phải xác nhận tác vụ đã xong hay đã được ghi nhận là `RUNNING`.

### `council_poll_tasks`

- **Đầu vào:** `sessionId` (chuỗi).
- **Xử lý:** Đọc trạng thái đã lưu của các tác vụ theo thứ tự tạo. Nếu không có tác vụ nào khớp với phiên (kể cả khi mã phiên không tồn tại), trả về `[]`.
- **Đầu ra:** Mảng các đối tượng `{ taskId, specialistId, title, status, currentRevision, progressNote, elapsedSeconds, errorMessage }`. `progressNote` và `errorMessage` có thể là `null`. `elapsedSeconds` là số giây làm tròn từ lúc tạo đến lần cập nhật trạng thái hoặc tiến độ gần nhất, không phải bộ đếm thời gian thực. `currentRevision` là phiên bản gần nhất đã được ghi nhận hoàn thành, hoặc `0` nếu chưa có.
- **Trạng thái:** `QUEUED` và `RUNNING` chưa kết thúc; khi thăm dò, xử lý cả ba trạng thái kết thúc `COMPLETED`, `FAILED` và `CANCELLED`. Không chờ thông báo desktop.

### `council_read_report`

- **Đầu vào:** `taskId` (chuỗi); `revision` (số, tùy chọn; nếu truyền thì dùng số phiên bản dương).
- **Xử lý:** Đọc một phiên bản báo cáo từ SQLite. Nếu không truyền `revision`, đọc phiên bản đã lưu có số lớn nhất, không đọc phiên bản đang chạy. Trả lỗi nếu chưa có báo cáo khớp đã lưu.
- **Đầu ra:** `{ taskId, revision, artifactFilePath, reportMarkdown, metrics: { tokensIn, tokensOut, durationMs } }`. `reportMarkdown` là phần nội dung báo cáo; tệp cục bộ còn chứa siêu dữ liệu.

### `council_critique_task`

- **Đầu vào:** `taskId`, `critiqueNotes` (chuỗi); `additionalFiles` (mảng chuỗi, tùy chọn).
- **Xử lý:** Dùng sau khi thăm dò thấy `COMPLETED` và đã đọc báo cáo. Daemon không bắt buộc điều kiện trạng thái này. Daemon từ chối khi `currentRevision >= hubSettings.maxCritiqueRounds`; mặc định `3` tính từ `v1` đến `v3`, không phải ba vòng bổ sung. Daemon ghi `<seq>-<specialistId>-critique-<currentRevision>.md` và chạy phiên bản mới với báo cáo trước đó, phản hồi và danh sách nạp trước mới là `additionalFiles`.
- **Đầu ra:** `{ taskId, targetRevision, status: "RUNNING" }`. Thăm dò trước khi đọc phiên bản mới; tránh chạy chồng nhiều phiên bản của cùng tác vụ.

### `council_cancel_task`

- **Đầu vào:** `taskId` (chuỗi); `reason` (chuỗi, tùy chọn).
- **Xử lý:** Dành cho tác vụ `QUEUED` hoặc `RUNNING`. Runner gửi tín hiệu hủy tới yêu cầu mô hình đang chạy qua `AbortController` nếu có, rồi đánh dấu tác vụ đã lưu khớp mã là `CANCELLED`, với lý do trong `progressNote` nếu được truyền. Runner không kiểm tra sự tồn tại hay trạng thái trước đó của tác vụ, và không xóa báo cáo đã lưu.
- **Đầu ra:** `{ taskId, status: "CANCELLED" }`. Phản hồi này không xác nhận xử lý phía endpoint đã dừng hoặc tác vụ từng tồn tại; kiểm tra trạng thái đã lưu bằng `council_poll_tasks`.

### `council_finalize_session`

- **Đầu vào:** `sessionId`, `executiveSummary`, `recommendedPlan`, `tradeOffsAndRisks` (chuỗi).
- **Xử lý:** Ghi `FINAL-PROPOSAL.md` từ bản tổng hợp được cung cấp, đánh dấu phiên là `FINALIZED` và yêu cầu gửi thông báo desktop nếu bật. Thao tác này không chờ, hủy hoặc kiểm tra những tác vụ chưa xong. Orchestrator quyết định khi nào chốt phiên và xin người dùng duyệt trước khi thực hiện đề xuất; chốt phiên không đồng nghĩa với phê duyệt.
- **Đầu ra:** `{ sessionId, finalProposalPath, notificationSent }`. `notificationSent` phản ánh `hubSettings.enableDesktopNotification`, không xác nhận thông báo đã đến nơi.
