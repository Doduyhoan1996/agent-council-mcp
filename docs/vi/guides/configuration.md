# Cấu hình Agent Council

**Tiếng Việt** | [English](../../guides/configuration.md) · [Tài liệu](../../README.md)

Cài đặt thủ công và chạy bằng npx từ GitHub dùng chung cấu hình. Chạy `init` theo cách bạn chọn trong [hướng dẫn cài đặt](installation.md), sau đó cấu hình một chuyên gia trước khi kết nối client MCP.

## 1. Cấu hình chuyên gia toàn cục

`init` tạo `~/.agent-council/agents.json` nếu chưa có và giữ nguyên cấu hình đã tồn tại. Chuyên gia mẫu `architect` trỏ tới một endpoint Ollama cục bộ. Bạn có thể giữ nguyên nếu endpoint đó đã chạy và có sẵn mô hình đã khai báo. `init` không cài đặt hay khởi động endpoint mô hình.

Nếu dùng endpoint khác, tìm mục có `"id": "architect"` trong `~/.agent-council/agents.json`. Chỉ thay đối tượng `provider` bằng mẫu bên dưới và **thay `MODEL_ID` bằng mã mô hình thực tế**. Giữ các trường khác của chuyên gia, trong đó có `sandbox` và `systemPrompt`.

```json
{
  "protocol": "openai-compatible",
  "baseUrl": "${COUNCIL_ARCHITECT_BASE_URL}",
  "apiKey": "${COUNCIL_ARCHITECT_KEY}",
  "model": "MODEL_ID"
}
```

Tạo tệp tùy chọn `~/.agent-council/.env` để khai báo endpoint và khóa nếu endpoint yêu cầu. Các giá trị bên dưới chỉ là mẫu, không phải endpoint hay khóa dùng được.

```dotenv
COUNCIL_ARCHITECT_BASE_URL=https://llm.example.invalid/v1
COUNCIL_ARCHITECT_KEY=REPLACE_WITH_YOUR_KEY
```

- Dùng **URL gốc** của endpoint (thường kết thúc bằng `/v1`), không dùng URL đầy đủ kết thúc bằng `/chat/completions`. Cả endpoint và mô hình đã chọn phải hỗ trợ **OpenAI Chat Completions tương thích với tính năng gọi công cụ dạng hàm**. Chỉ trả lời văn bản được là chưa đủ vì worker gửi định nghĩa công cụ trong yêu cầu.
- Đặt `COUNCIL_ARCHITECT_KEY` nếu endpoint yêu cầu xác thực. Nếu endpoint không yêu cầu khóa, bạn có thể không khai báo biến này: worker dùng giá trị giữ chỗ `ollama` khi `apiKey` sau khi thay biến là chuỗi rỗng. Không ghi khóa thật vào `agents.json`, tham số MCP hay hệ thống quản lý phiên bản. Chỉ cấp quyền truy cập `.env` cho tài khoản của bạn.
- Bạn cũng có thể đặt biến trong môi trường dùng để khởi chạy client MCP. Biến trong `.env` toàn cục ưu tiên hơn biến cùng tên trong tiến trình. Cú pháp `${VAR_NAME}` chỉ được thay trong `provider.baseUrl` và `provider.apiKey`; biến chưa khai báo trở thành chuỗi rỗng. Resolver không đọc `.env` của dự án.

## 2. Ghi đè cấu hình riêng cho workspace (tùy chọn)

Tạo `<projectRoot>/.agent-council/agents.json` để chỉ đổi cấu hình của workspace đó. Ví dụ này tắt thông báo desktop và giới hạn thao tác đọc tệp trực tiếp của `architect` ở tệp Markdown mà không đổi mô hình hay endpoint:

```json
{
  "hubSettings": {
    "enableDesktopNotification": false
  },
  "specialists": [
    {
      "id": "architect",
      "sandbox": {
        "allowedExtensions": [".md"]
      }
    }
  ]
}
```

- `hubSettings` hợp nhất theo từng trường: giá trị dự án ưu tiên hơn giá trị toàn cục và giá trị mặc định. Đặt `daemonPort` trong tệp **toàn cục** vì proxy và daemon chọn cổng mà không tải cấu hình workspace.
- Các chuyên gia hợp nhất theo `id`. Với `id` trùng nhau, `provider` và `sandbox` cũng hợp nhất theo từng trường; các mảng như `allowedExtensions` và `globalBlockedPaths` **thay thế** mảng cũ chứ không nối thêm. Chuyên gia có `id` mới phải khai báo đủ các trường bắt buộc. Dùng `"enabled": false` để tắt một chuyên gia kế thừa trong workspace.
- Đây là các quy tắc đọc ở cấp ứng dụng, không phải sandbox cấp hệ điều hành. Chỉ dùng workspace tin cậy và endpoint được phép nhận dữ liệu: brief, nội dung tệp được chọn và kết quả từ công cụ của worker có thể được gửi đến endpoint. Xem [phạm vi và giới hạn của sandbox](../03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md).

## 3. Kiểm tra và xử lý sự cố

Sau khi cấu hình kết nối `stdio` theo [hướng dẫn cài đặt](installation.md), gọi `council_list_specialists` với đường dẫn tuyệt đối của `projectRoot`. Kiểm tra `id`, mô hình và `allowedExtensions` trả về. Bước này chỉ xác nhận cấu hình được nạp đúng, **không** kiểm tra endpoint có hoạt động hay xác thực thành công. Làm theo [hướng dẫn sử dụng](usage.md) để kiểm tra một yêu cầu tới mô hình và tìm báo cáo.

| Triệu chứng | Cần kiểm tra |
| --- | --- |
| Không nạp được cấu hình hoặc URL không hợp lệ | Kiểm tra cú pháp JSON và `baseUrl` sau khi thay biến. Nếu dùng biến, kiểm tra tên biến và xem `.env` toàn cục có ghi đè không. Kiểm tra cả JSON toàn cục lẫn JSON dự án, và bảo đảm `model` không rỗng. |
| Không thấy chuyên gia hoặc thấy sai mô hình | Xác nhận đúng workspace, bản ghi đè dùng cùng `id`, và `enabled` không phải `false`. |
| `council_poll_tasks` báo lỗi xác thực, không tìm thấy mô hình hoặc không hỗ trợ công cụ | Xem `errorMessage`, kiểm tra URL gốc, khóa và việc mô hình cụ thể đó có hỗ trợ gọi công cụ dạng hàm trên endpoint hay không. Nếu đổi biến trong môi trường khởi chạy thay vì trong `.env` toàn cục, hãy kết nối lại client và khởi động lại daemon cũ sau khi các tác vụ đang chạy kết thúc; daemon có thể vẫn giữ biến cũ. |
| Cổng tùy chỉnh không có hiệu lực | Đặt cổng trong tệp toàn cục và kết nối lại client MCP để proxy đọc cổng mới. Kiểm tra cổng chưa bị chiếm, trừ trường hợp Agent Council đã lắng nghe trên cổng đó. |

Xem [đặc tả cấu hình và lưu trữ](../01-CONFIG-AND-STORAGE-SPEC.md) để tra cứu đầy đủ các trường, quy tắc hợp nhất và cấu trúc lưu trữ cục bộ.
