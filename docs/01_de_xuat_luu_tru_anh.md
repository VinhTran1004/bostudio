# TÀI LIỆU 1: ĐỀ XUẤT KIẾN TRÚC LƯU TRỮ HÌNH ẢNH
## ĐỒ ÁN KHÓA LUẬN TỐT NGHIỆP: HỆ THỐNG QUẢN LÝ & CỔNG DUYỆT ẢNH BƠ STUDIO

---

### I. ĐẶT VẤN ĐỀ
Website Bơ Studio là hệ thống quản trị và cổng duyệt ảnh (Proofing Portal) với khối lượng dữ liệu media rất lớn:
- Mỗi ca chụp có từ **50 đến 300 bức ảnh** (ảnh watermark xem trước, ảnh gốc chất lượng cao, ảnh retouch thành phẩm).
- **Vấn đề với Database:** Việc lưu trữ nhị phân trực tiếp ảnh trong MySQL (`BLOB/Base64`) là phản mô hình (Anti-pattern), gây phình to dung lượng DB, tràn bộ đệm RAM (Buffer Pool), làm chậm các truy vấn tìm kiếm/đặt lịch và gây nghẽn khi sao lưu.
- **Hiện trạng hệ thống:** Đã tách biệt hoàn toàn — MySQL chỉ lưu chuỗi đường dẫn URL (`VARCHAR(500)`), ảnh xem trước đã đóng dấu watermark lưu tại `backend/uploads/`, còn ảnh gốc sạch & ảnh retouch chất lượng cao lưu bảo mật riêng tư tại `backend/storage/private/` (tiền tố `private:`).

---

### II. SO SÁNH CÁC PHƯƠNG ÁN LƯU TRỮ TRÊN THỰC TẾ

| Tiêu Chí So Sánh | Phương Án 1: Cloudinary | Phương Án 2: Cloudflare R2 / AWS S3 | Phương Án 3: On-Premise MinIO (S3) | Phương Án 4: Local Storage (Hiện tại) |
| :--- | :--- | :--- | :--- | :--- |
| **Bản chất công nghệ** | Cloud Media CDN SaaS | Object Storage chuẩn S3 đám mây | Object Storage mã nguồn mở (Docker/NAS) | File System trực tiếp trên máy chủ web |
| **Độ phức tạp đăng ký** | **Rất dễ:** Đăng ký bằng Google trong 1 phút, không cần thẻ Visa. | **Trung bình:** Cần thẻ thanh toán quốc tế Visa/Mastercard xác minh. | **Dễ:** Tự cài đặt và chạy trên máy chủ nội bộ. | **Không cần:** Có sẵn trong mã nguồn. |
| **Chi phí / Dung lượng free** | 25GB dung lượng & băng thông miễn phí mỗi tháng. | Miễn phí 10GB lưu trữ + **0đ phí tải về (Zero Egress)**. | Hoàn toàn miễn phí, phụ thuộc dung lượng ổ cứng Studio. | Miễn phí theo ổ cứng máy chủ. |
| **Tính sẵn sàng khi bảo vệ** | Cần kết nối Internet tại phòng hội đồng. | Cần kết nối Internet tại phòng hội đồng. | Chạy offline nội bộ tốt nếu dựng local. | **100% An toàn:** Không cần Internet vẫn demo mượt mà. |
| **Điểm nhấn học thuật** | Tích hợp bên thứ 3 (Third-party Cloud Integration). | Kiến trúc Cloud-Native chuẩn công nghiệp. | Tự chủ hạ tầng, chuẩn giao thức S3 Enterprise. | Phù hợp giai đoạn MVP/Development. |

---

### III. GIẢI PHÁP ĐỀ XUẤT: MÔ HÌNH "STORAGE ADAPTER PATTERN"

Xây dựng kiến trúc **Storage Adapter (Bộ điều hợp lưu trữ đa kênh)**:
- Chế độ `LOCAL` (Mặc định): Lưu trữ ảnh cục bộ, phục vụ demo an toàn không cần mạng.
- Chế độ `CLOUDINARY` / `S3`: Bật qua file `.env`, tự động chuyển tiếp ảnh đã đóng dấu lên Cloud CDN.

---

### IV. HƯỚNG DẪN KÍCH HOẠT PHÁT TRIỂN
Khi bạn và giảng viên hướng dẫn đồng ý triển khai, bạn chỉ cần yêu cầu:
> *"Hãy tiến hành triển khai Tài liệu 1: Storage Adapter kết hợp Cloudinary."*
