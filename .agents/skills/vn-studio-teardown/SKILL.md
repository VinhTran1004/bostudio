---
name: vn-studio-teardown
description: >-
  Bóc tách chuyên sâu nghiệp vụ, luồng ứng dụng (UX/State Machine), bảo mật thụ động (Passive Security)
  và bố cục giao diện của các website studio đặt lịch chụp ảnh tại Việt Nam, sau đó lập ma trận đối chiếu
  và kế hoạch áp dụng trực tiếp vào dự án Bơ Studio (React + Express + MySQL). Dùng skill này khi người dùng
  gửi URL một hoặc nhiều website studio để phân tích, so sánh hoặc rút kinh nghiệm cải tiến hệ thống.
---

# VN Studio Teardown — Skill Bóc Tách Website Studio Chụp Ảnh Việt Nam

Skill này hướng dẫn quy trình **bóc tách ngược (Reverse Teardown)** một hoặc nhiều website studio đặt lịch chụp ảnh tại Việt Nam trên 4 trục cốt lõi: **Nghiệp vụ — Luồng chạy — Bảo mật — Giao diện**, rồi chuyển hóa trực tiếp thành backlog cải tiến cho **Bơ Studio**.

---

## Nguyên tắc bắt buộc (An toàn & Đạo đức)

1. **Chỉ phân tích thụ động (Passive Observation):** Chỉ quan sát nội dung công khai, giao diện, luồng tương tác bình thường, HTTP response headers, cấu trúc URL, mạng tải tài nguyên công khai.
2. **Tuyệt đối không** tấn công, fuzzing, brute-force, vượt tường đăng nhập, khai thác lỗ hổng, hay sao chép nguyên văn nội dung/ảnh có bản quyền của studio khác.
3. **Mục tiêu là học kiến trúc & tối ưu hóa:** Trích xuất quy luật nghiệp vụ, mô hình luồng trạng thái và chuẩn bảo mật để nâng cấp hệ thống của chính mình.

---

## Quy trình bóc tách 5 bước

Khi người dùng cung cấp 1 hoặc nhiều URL (hoặc yêu cầu chọn mẫu website studio tại Việt Nam để bóc tách), thực hiện tuần tự 5 bước sau:

### Bước 1: Thu thập dữ liệu bề mặt (Discovery)
- Dùng công cụ duyệt web (`browser` subagent hoặc `search_web` nếu chỉ phân tích thông tin công khai) để khảo sát các trang chính của website mục tiêu:
  1. Trang chủ (Landing / Positioning)
  2. Danh sách gói dịch vụ / Concept / Bảng giá
  3. Trang đặt lịch (Booking Flow)
  4. Trang đăng nhập / tài khoản / tra cứu đơn / cổng duyệt ảnh (nếu có)
  5. Chính sách đặt cọc, hủy/đổi lịch, giao ảnh
- Ghi lại cấu trúc URL, các bước điều hướng, và các điểm ma sát (friction) thực tế khi thao tác.

### Bước 2: Bóc tách 4 trụ cột chuyên sâu
Đọc đầy đủ bộ tiêu chí tại [references/checklist.md](./references/checklist.md) và điền đủ thông tin cho từng trụ cột:

1. **Trụ cột 1 — Nghiệp vụ Studio Việt Nam (Business Logic):**
   - Cách đóng gói sản phẩm: Gói cơ bản, Concept, Phụ kiện/Make-up, Ngoại cảnh vs Phòng chụp Studio.
   - Cơ chế định giá & đặt cọc: % tiền cọc, VietQR / MoMo / ZaloPay / chuyển khoản thủ công, thời gian giữ chỗ (TTL), quy tắc dời lịch / hủy lịch / mất cọc.
   - Cơ chế quản lý tài nguyên: Khung giờ (slot), sức chứa phòng chụp, phân công nhiếp ảnh gia, thời gian đệm (buffer) khi chụp ngoại cảnh.
   - Nghiệp vụ hậu kỳ & giao ảnh: Định mức ảnh chỉnh sửa (retouch), phí chọn thêm ảnh lẻ, số lần yêu cầu chỉnh sửa lại, điều kiện mở khóa tải ảnh gốc HQ.

2. **Trụ cột 2 — Luồng ứng dụng & Trạng thái (User Journey & State Machine):**
   - Vẽ luồng đi thực tế của khách hàng mới (chưa đăng nhập) từ lúc vào trang chủ → chốt lịch thành công: mất bao nhiêu bước? Có bị "đá" sang trang đăng nhập đột ngột không?
   - Kiểm tra cách tách biệt vai trò (`CUSTOMER` / `PHOTOGRAPHER` / `ADMIN` nếu quan sát được hoặc suy luận từ kiến trúc chuẩn): thanh điều hướng, trang đích sau đăng nhập, xử lý khi truy cập trái phép (`401` / `403`).
   - Đánh giá tính liền mạch: Stepper đặt lịch, giữ lại lựa chọn khi redirect đăng nhập, phản hồi trạng thái (Toast, Skeleton, Empty state, Real-time status update).

3. **Trụ cột 3 — Bảo mật thụ động & Quyền riêng tư (Passive Security Audit):**
   - **Phiên & Xác thực:** Có dùng `HttpOnly` + `SameSite` Cookie hay lưu token ở `localStorage`? Có lộ token trên URL (`?token=...`) không? Có chính sách mật khẩu mạnh, khóa tạm khi sai nhiều lần, hoặc OTP/Email xác thực không?
   - **HTTP Security Headers:** Kiểm tra sự hiện diện của `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`.
   - **Bảo vệ tài sản ảnh khách hàng:** Ảnh bản duyệt có watermark gắn từ server hay chỉ phủ CSS? Ảnh HQ chưa thanh toán có bị lộ đường dẫn tĩnh `/uploads/...` hay được bảo vệ bằng Signed URL ngắn hạn?
   - **Bảo vệ thanh toán & chống lạm dụng:** Có xác thực nguồn webhook/đối soát mã đơn chặt chẽ không? Có lộ nút giả lập thanh toán hay tài khoản test/Admin trên giao diện thật không?

4. **Trụ cột 4 — Giao diện & Nhịp điệu Thị giác (Editorial Photography UI):**
   - Tỷ lệ ảnh thật so với chữ, cách trình bày bảng giá không rối mắt, cách trưng bày sản phẩm mẫu (Lookbook, Masonry, Before/After).
   - Trải nghiệm Mobile-first (khách chụp ảnh ở Việt Nam đặt lịch qua điện thoại chiếm đa số).

### Bước 3: Lập Ma trận Đối chiếu với Bơ Studio (Gap Analysis)
Đọc mã nguồn hiện tại của Bơ Studio (`backend/src/` và `frontend/src/`) ở các điểm tương ứng, sau đó lập bảng so sánh gồm 4 cột:

| Hạng mục | Website tham khảo làm thế nào | Bơ Studio hiện tại (kèm file) | Khoảng cách & Đề xuất nâng cấp |
| :--- | :--- | :--- | :--- |

### Bước 4: Đóng gói Kế hoạch Áp dụng theo Độ ưu tiên (Actionable Backlog)
Phân loại toàn bộ đề xuất thành 3 mức rõ ràng để áp dụng ngay mà không làm vỡ kiến trúc `React + Express + MySQL (11 bảng)` của Bơ Studio:
- **`P0` — Bảo mật & Lỗi gãy luồng (Sửa ngay):** Auth, Cookie/Token, ẩn demo/sandbox, phân tách role, xử lý lỗi 401/403.
- **`P1` — Chuẩn hóa Nghiệp vụ & Luồng UX:** Stepper đặt lịch, giữ ngữ cảnh redirect, tách cổng duyệt ảnh, đồng bộ Toast/Loading.
- **`P2` — Nâng cấp Giao diện Editorial:** Nhịp điệu trang chủ, showcase Before/After công khai, tối ưu mobile & tải ảnh.

### Bước 5: Xuất báo cáo Teardown (Artifact hoặc Markdown)
- Luôn trình bày kèm **sơ đồ Mermaid** (`flowchart LR` hoặc `stateDiagram-v2`) cho luồng người dùng mục tiêu.
- Chỉ rõ từng file cần sửa trong Bơ Studio để người dùng có thể duyệt và yêu cầu triển khai ngay ở bước tiếp theo.

---

## Gợi ý nhóm website đối chuẩn tại Việt Nam & Quốc tế

Khi người dùng chưa đưa sẵn URL, gợi ý chọn 2–3 đại diện thuộc 3 nhóm sau để bóc tách toàn diện:
1. **Nhóm Studio Concept / Self-Photo tại Việt Nam** (đặt lịch theo khung giờ & phòng chụp thực tế, chọn gói + phụ kiện + đặt cọc chuyển khoản/VietQR).
2. **Nhóm Studio Chân dung / Cưới / Kỷ yếu tại Việt Nam** (bảng giá nhiều tầng, thư viện concept phân loại rõ, tư vấn & giữ lịch chụp ngoại cảnh/studio).
3. **Nhóm Chuẩn mực Cổng duyệt ảnh (Benchmark quốc tế):** Pixieset, Pic-Time, ShootProof — dùng riêng để đối chuẩn trải nghiệm **Client Proofing (xem ảnh watermark → chọn retouch → so sánh Trước/Sau → tải ZIP HQ)** vì đa số studio nhỏ tại VN vẫn đang gửi Google Drive thủ công.
