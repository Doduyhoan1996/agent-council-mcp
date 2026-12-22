# Chạy một phiên Agent Council

**Tiếng Việt** | [English](../../guides/usage.md) · [Tài liệu](../../README.md)

Quy trình này dùng chung cho cả hai [cách cài đặt](installation.md). Trước khi bắt đầu, hãy kết nối client MCP qua `stdio` và [cấu hình một chuyên gia](configuration.md). Các ví dụ bên dưới là tham số truyền cho từng công cụ MCP, không phải lệnh terminal hay yêu cầu gửi đến cổng HTTP nội bộ của daemon. Bạn cũng có thể yêu cầu AI điều phối trong client thực hiện các bước này và trả về kết quả.

## 1. Chuẩn bị workspace thử nghiệm

Tạo một thư mục cục bộ riêng mà bạn tin cậy và lưu nội dung dưới đây vào tệp `council-demo.md` ngay trong thư mục đó. Tài khoản chạy daemon phải có quyền đọc tệp và ghi báo cáo trong thư mục. Thay `/absolute/path/to/council-demo` trong ví dụ bằng đường dẫn tuyệt đối của thư mục trên hệ thống tệp mà daemon truy cập được; dùng đường dẫn tương đối với thư mục đó khi tham chiếu tệp.

```markdown
# Library opening hours

The library opens Monday through Saturday, from 9:00 to 17:00.
It is closed on Sundays and public holidays.
The website currently lists only the weekday opening hours.
```

Brief, nội dung tệp và kết quả từ công cụ của worker có thể được gửi đến endpoint mô hình đã cấu hình. Không dùng bí mật hoặc tệp dự án nhạy cảm cho bài thử này. Công cụ đọc của worker không phải sandbox cấp hệ điều hành, và daemon vẫn ghi kết quả vào workspace. Xem [phạm vi và giới hạn của sandbox](../03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md).

## 2. Liệt kê chuyên gia và tạo phiên

Gọi `council_list_specialists`:

```json
{
  "projectRoot": "/absolute/path/to/council-demo"
}
```

Chọn một chuyên gia đang bật và có thể đọc tệp `.md`. Ví dụ dùng chuyên gia mẫu `architect`; nếu chọn chuyên gia khác, dùng `id` trả về khi giao tác vụ.

Gọi `council_create_session`:

```json
{
  "projectRoot": "/absolute/path/to/council-demo",
  "goal": "Review the library opening hours notice",
  "cleanContextSummary": "This is a fictional test. Check the public notice against the supplied opening hours.",
  "relevantFiles": ["council-demo.md"]
}
```

Lưu `sessionId` và `briefPath` trả về. `relevantFiles` ghi lại đường dẫn trong brief; trường này không nạp nội dung tệp và không giới hạn phạm vi đọc của worker.

## 3. Giao tác vụ và kiểm tra trạng thái

Gọi `council_dispatch_task`, thay `SESSION_ID` bằng giá trị vừa nhận. `focusFiles` cho worker biết cần thử nạp trước những tệp nào theo quy tắc đọc hiện hành.

```json
{
  "sessionId": "SESSION_ID",
  "specialistId": "architect",
  "taskTitle": "Check the opening hours notice",
  "instructions": "Use council-demo.md to identify what the website is missing and draft a short replacement notice. Do not invent hours or dates.",
  "focusFiles": ["council-demo.md"]
}
```

Lưu `taskId` trả về. Phản hồi chỉ xác nhận tác vụ đã được giao để chạy nền, chưa phải báo cáo. Gọi `council_poll_tasks` và tìm mục tương ứng với tác vụ:

```json
{
  "sessionId": "SESSION_ID"
}
```

- `QUEUED` hoặc `RUNNING`: đợi vài giây giữa các lần kiểm tra; xem `progressNote` nếu có. Không cần chờ thông báo desktop và không nên kiểm tra mãi nếu tác vụ không kết thúc.
- `COMPLETED`: ghi lại `currentRevision` để đọc báo cáo. Phiên bản hoàn thành đầu tiên có số `1`.
- `FAILED` hoặc `CANCELLED`: dừng kiểm tra và xem `errorMessage` hoặc `progressNote` nếu có. Để dừng tác vụ đang chạy hoặc đang chờ, gọi `council_cancel_task` với `taskId` tương ứng.

## 4. Đọc báo cáo và yêu cầu sửa đổi nếu cần

Gọi `council_read_report` với ID tác vụ đã nhận và số phiên bản đã hoàn thành:

```json
{
  "taskId": "TASK_ID",
  "revision": 1
}
```

Đối chiếu `reportMarkdown` với tệp mẫu và ghi lại `artifactFilePath` để tìm tệp báo cáo. Nếu bỏ `revision`, công cụ đọc báo cáo mới nhất đã lưu, không phải phiên bản đang chạy.

Để thử luồng sửa đổi, chỉ gọi `council_critique_task` sau khi phiên bản hiện tại đã hoàn thành và bạn đã đọc báo cáo. `additionalFiles` là danh sách tệp nạp trước cho phiên bản mới. Thêm lại tệp mẫu vì worker không tự nạp lại `focusFiles` từ lần giao tác vụ trước khi nhận phản biện.

```json
{
  "taskId": "TASK_ID",
  "critiqueNotes": "Make Saturday opening and the Sunday and public-holiday closures explicit in the revised notice.",
  "additionalFiles": ["council-demo.md"]
}
```

Tiếp tục kiểm tra đến khi cùng tác vụ đạt `COMPLETED` ở `targetRevision` trả về, rồi đọc phiên bản đó. Xử lý `FAILED` và `CANCELLED` như trước. Tránh gửi các lượt phản biện chồng lên nhau. Giới hạn mặc định `3` phiên bản đã tính cả `v1`.

## 5. Chốt phiên và tìm kết quả

Khi các tác vụ cần thiết đã kết thúc, đọc lại báo cáo và viết bản tổng hợp ngắn. Gọi `council_finalize_session`. Các tham số dưới đây là bản tổng hợp mẫu; hãy dùng kết luận thực tế của bạn nếu khác:

```json
{
  "sessionId": "SESSION_ID",
  "executiveSummary": "The current website notice lists only weekday hours and omits Saturday opening and closure details.",
  "recommendedPlan": "Publish: Open Monday through Saturday, 9:00 to 17:00. Closed on Sundays and public holidays.",
  "tradeOffsAndRisks": "Confirm the holiday schedule before publication; do not add dates that the source does not provide."
}
```

Chốt phiên chỉ lưu đề xuất đã truyền vào máy cục bộ; thao tác này không đợi tác vụ còn chạy, không đăng thông báo lên website và không cấp quyền triển khai thay đổi. Hãy duyệt đề xuất trước khi thực hiện.

| Kết quả | Nơi tìm |
| --- | --- |
| Brief của phiên | `briefPath`, thường là `<projectRoot>/.agent-council/runs/<sessionId>/00-brief.md` |
| Phiên bản báo cáo chuyên gia | `artifactFilePath` từ `council_read_report`, có tên như `01-architect-v1.md` trong cùng thư mục |
| Ghi chú phản biện, nếu có | Tệp có số thứ tự, ví dụ `02-architect-critique-1.md` trong cùng thư mục |
| Đề xuất cuối | `finalProposalPath`, thường là `<projectRoot>/.agent-council/runs/<sessionId>/FINAL-PROPOSAL.md` |

Dùng đường dẫn trả về thay vì giả định số thứ tự của tệp. Nếu bật `autoIgnoreRunsDir`, daemon có thể thêm `.agent-council/runs/` vào `.gitignore` đã có sẵn. Kiểm tra nội dung kết quả trước khi chia sẻ hoặc commit.

## Xử lý sự cố

| Triệu chứng | Cần kiểm tra |
| --- | --- |
| Client không thấy công cụ Council | Đối chiếu lệnh khởi chạy với [hướng dẫn cài đặt](installation.md) và kết nối lại qua `stdio`. Cổng HTTP của daemon không phải endpoint MCP. |
| Không có chuyên gia hoặc giao tác vụ báo chuyên gia không khả dụng | Gọi lại `council_list_specialists` cho cùng workspace và dùng `id` đang bật. Xem [hướng dẫn cấu hình](configuration.md). |
| Không thấy tác vụ khi kiểm tra trạng thái | So lại `sessionId`, `taskId` với giá trị trả về và xác nhận đã giao tác vụ thành công. `council_poll_tasks` có thể trả danh sách rỗng nếu ID phiên không tồn tại. |
| Báo cáo bỏ sót tệp mẫu hoặc tác vụ thất bại | Kiểm tra đường dẫn tương đối, quy tắc đọc và danh sách nạp trước. Worker có thể bỏ qua một tệp mà không làm tác vụ thất bại. Nếu tác vụ thất bại, xem `errorMessage` để xác định lỗi endpoint, mô hình hoặc yêu cầu trước khi giao lại. |
| Không tìm thấy báo cáo hoặc đề xuất | Xác nhận phiên bản yêu cầu đã hoàn thành hoặc thao tác chốt phiên đã thành công. Mở đường dẫn công cụ trả về trên hệ thống tệp mà daemon sử dụng. |

Xem [tham chiếu công cụ MCP](../02-MCP-TOOLS-AND-PROTOCOL.md) để biết chính xác định dạng đầu vào, kết quả, và [đặc tả cấu hình và lưu trữ](../01-CONFIG-AND-STORAGE-SPEC.md) để biết cách dữ liệu được lưu.
