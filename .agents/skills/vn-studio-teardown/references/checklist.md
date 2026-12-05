# Checklist Bóc Tách Chuyên Sâu Website Studio Chụp Ảnh

Sử dụng bảng kiểm này ở **Bước 2** của skill `vn-studio-teardown` để đảm bảo không bỏ sót hạng mục nghiệp vụ, luồng chạy hay bảo mật nào.

---

## 1. Nghiệp vụ (Business Domain)
- [ ] **Cấu trúc gói dịch vụ:** Có tách rõ *Gói chụp* (thời lượng, số ảnh gốc, số ảnh retouch) với *Concept* (bối cảnh, trang phục, địa điểm Studio/Ngoại cảnh) không?
- [ ] **Minh bạch chi phí:** Có hiển thị rõ tiền cọc, số tiền còn lại, và phụ phí phát sinh (ảnh retouch thêm, thêm người, phí di chuyển ngoại cảnh) trước khi bấm xác nhận không?
- [ ] **Lịch trống thời gian thực:** Có lọc khung giờ theo *ngày + nhiếp ảnh gia + sức chứa phòng chụp + lịch nghỉ phép* không?
- [ ] **Giữ chỗ & Thanh toán cọc:** Có cơ chế đếm ngược giữ chỗ (VD: 15–30 phút), mã VietQR tự động điền nội dung chuyển khoản, và tự động hủy đơn quá hạn không?
- [ ] **Hậu đặt lịch:** Khách có tự đổi lịch / hủy lịch trong khung thời gian cho phép (VD: trước 24–48h) và nhận thông báo tự động không?
- [ ] **Cổng duyệt ảnh & Nghiệm thu:** Có luồng khép kín `Tải ảnh gốc watermark → Khách chọn ảnh & ghi chú → Thợ retouch → So sánh Trước/Sau → Khách duyệt hoặc yêu cầu sửa → Thanh toán nốt → Mở khóa tải HQ/ZIP` không?

## 2. Luồng ứng dụng (UX & State Flow)
- [ ] **Guest-first Experience:** Khách chưa đăng nhập có xem được đầy đủ dịch vụ, concept, lịch trống và quy trình duyệt ảnh mẫu mà không bị ép đăng nhập ngay từ trang chủ không?
- [ ] **Bảo toàn ngữ cảnh (Redirect Context):** Khi khách đang chọn gói/lịch rồi mới đăng nhập, hệ thống có đưa họ quay lại đúng màn hình & dữ liệu đã chọn không?
- [ ] **Tách biệt 3 phân quyền (`CUSTOMER` / `PHOTOGRAPHER` / `ADMIN`):**
  - Menu điều hướng có ẩn các mục không thuộc vai trò hiện tại không?
  - Khi truy cập nhầm URL ngoài quyền hạn, có trang/thông báo `403 Forbidden` rõ ràng thay vì redirect im lặng không?
- [ ] **Phản hồi nhất quán:** Có dùng hệ thống Toast/Inline banner đồng nhất (không dùng `window.alert()`), Skeleton loading, và Empty State có nút hành động tiếp theo (CTA) không?
- [ ] **Độ dài luồng đặt lịch:** Quy trình đặt lịch có được chia thành các bước trực quan (Stepper: Gói → Concept & Thợ → Ngày giờ → Xác nhận & Cọc) kèm tóm tắt đơn luôn hiển thị không?

## 3. Bảo mật thụ động (Passive Security & Privacy)
- [ ] **Quản lý phiên đăng nhập:**
  - Token lưu ở `HttpOnly` + `SameSite` Cookie hay `localStorage`?
  - Có cơ chế Refresh Token ngắn hạn + thu hồi phiên (`token_version` / logout server-side / đổi mật khẩu là vô hiệu token cũ) không?
  - Tuyệt đối không truyền JWT dài hạn trên URL query string (như `?token=...` cho SSE hoặc media).
- [ ] **Không lộ thông tin nhạy cảm phía Client:**
  - Không hardcode mật khẩu Admin/Staff hoặc nút đăng nhập 1-click trên bản production.
  - Không bật sẵn nút giả lập thanh toán (Sandbox) trên bản production.
  - API response không bao giờ trả `password_hash`, nội bộ stack trace, hay dữ liệu của user khác (chống IDOR).
- [ ] **Bảo vệ tệp ảnh & Quyền riêng tư:**
  - Ảnh bản duyệt được đóng dấu watermark phía server (Sharp), không chỉ phủ lớp CSS có thể xóa qua DevTools.
  - Ảnh gốc/HQ chưa thanh toán không nằm ở thư mục tĩnh mở công khai (`/uploads`), chỉ phục vụ qua API có kiểm tra quyền sở hữu + trạng thái thanh toán + Signed Media Token ngắn hạn.
  - Upload ảnh kiểm tra Magic Bytes (nhị phân) và giới hạn dung lượng/số lượng.
- [ ] **Phòng thủ hạ tầng web:**
  - HTTP Security Headers: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`.
  - Rate limiting cho các endpoint nhạy cảm (`/login`, `/register`, `/webhooks/payment`, tạo booking).
  - Xác thực Webhook bằng secret (`timingSafeEqual`) và khóa giao dịch DB chống race condition.

## 4. Giao diện & Chuyển đổi (Editorial UI)
- [ ] **Hero & Ấn tượng đầu tiên:** Ảnh chụp chất lượng cao, thông điệp rõ ràng, CTA chính nổi bật.
- [ ] **Nhịp điệu thị giác:** Có sự xen kẽ giữa nền sáng – nền trầm/ảnh tràn viền, tránh lặp lại một kiểu card đều nhau xuyên suốt trang.
- [ ] **Điểm nhấn ngành nhiếp ảnh:** Có gallery dạng Masonry/Lookbook, thanh trượt Before/After cho khách xem thử, và đánh giá có xác thực từ đơn đã hoàn thành.
- [ ] **Tối ưu Mobile:** Thanh điều hướng, lưới chọn khung giờ, thẻ VietQR và giao diện duyệt ảnh thao tác mượt bằng 1 tay trên điện thoại.
