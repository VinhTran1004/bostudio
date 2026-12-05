# Bơ Studio — Admin Operations Design System Override

> **Phạm vi áp dụng:** Toàn bộ phân hệ Quản trị (`/admin/*`) trong `frontend/src/components/admin/` và `frontend/src/pages/admin/`  
> **Kế thừa từ:** `design-system/bo-studio/MASTER.md` (Organic Soft Modern × Editorial Photography)  
> **Chế độ mật độ:** High-Density Operations App-Shell (`--density 8` — nhịp khoảng cách `8px–32px`, ưu tiên khả năng quét dữ liệu nhanh, hạn chế blur trang trí)  
> **Chuẩn tiếp cận:** WCAG 2.2 AA (tỷ lệ tương phản ≥ 4.5:1 cho chữ thường, ≥ 3:1 cho chữ lớn/UI, vùng chạm ≥ 44×44px, focus ring rõ ràng)  
> **Ghi chú công cụ:** Máy chạy hiện không cài sẵn Python 3 (chỉ có alias WindowsApps), nên bản override này được tổng hợp trực tiếp từ `ui-ux-pro-max` (`SKILL.md` + `references/quick-reference.md`) kết hợp với `MASTER.md` và yêu cầu bảng màu quản trị của Bơ Studio.

---

## 1. Bảng màu quản trị & Scoped Tokens (`.admin-theme`)

Toàn bộ phân hệ quản trị sử dụng lớp gốc `.admin-theme` trên `AdminLayout.jsx` để cô lập token, **tuyệt đối không ghi đè** token `@theme` của cổng Khách hàng và Nhiếp ảnh gia trong `frontend/src/index.css`.

| CSS Variable | Giá trị Hex | Vai trò trong Admin |
| :--- | :--- | :--- |
| `--admin-primary` | `#789575` | Xanh lá sage chủ đạo — điểm nhấn thương hiệu, thanh chỉ báo active, biểu đồ chính, viền nhấn |
| `--admin-primary-hover` | `#5F7B5C` | Xanh sage đậm — trạng thái hover, nút hành động chính đi với chữ trắng |
| `--admin-primary-deep` | `#263825` | Xanh rêu sâu — chữ/icon nổi bật trên nền `#E5E8CE`, avatar, focus ring, nút tương phản cao |
| `--admin-sage-soft` | `#E5E8CE` | Kem xanh cốm chủ đạo — nền mục điều hướng đang chọn, chip tổng hợp, highlight lịch/ngày hiện tại |
| `--admin-sage-tint` | `#F4F6EC` | Xanh cốm rất nhạt — nền hover nhẹ, vùng dropzone tải ảnh, header bảng dữ liệu |
| `--admin-bg` | `#F7F8F3` | Nền tổng thể không gian làm việc Admin (Canvas) |
| `--admin-surface` | `#FFFFFF` | Bề mặt Sidebar, Top bar, KPI Card, Bảng dữ liệu, Modal |
| `--admin-border` | `#D9DFC8` | Đường viền mảnh phân tách card, sidebar, header, input |
| `--admin-text` | `#1C261B` | Màu chữ chính (Tiêu đề, nội dung bảng, số liệu KPI) |
| `--admin-muted` | `#51614F` | Màu chữ phụ (Nhãn nhóm, mô tả, metadata, caption) |

### Ma trận tương phản WCAG 2.2 AA cho Admin

| Chữ / Icon | Nền | Tỷ lệ tương phản | Chuẩn | Quy tắc bắt buộc |
| :--- | :--- | :---: | :---: | :--- |
| `#1C261B` | `#FFFFFF` | **15.4:1** | AAA | Chữ chính trên card, bảng, modal |
| `#1C261B` | `#F7F8F3` | **14.6:1** | AAA | Chữ chính trên nền canvas |
| `#1C261B` | `#E5E8CE` | **12.4:1** | AAA | Chữ chính trên badge/highlight kem cốm |
| `#263825` | `#E5E8CE` | **10.3:1** | AAA | Mục sidebar active, chip số liệu, icon nổi bật |
| `#51614F` | `#FFFFFF` | **6.3:1** | AA+ | Chữ phụ, nhãn nhóm sidebar, metadata |
| `#51614F` | `#E5E8CE` | **5.1:1** | AA | Chữ phụ trên nền kem cốm |
| `#FFFFFF` | `#263825` | **12.8:1** | AAA | Nút đậm, avatar quản trị viên, toast tối |
| `#FFFFFF` | `#5F7B5C` | **4.7:1** | AA | Nút CTA chính nền sage đậm + chữ trắng |
| `#1C261B` | `#789575` | **4.9:1** | AA | Badge/nút nền `#789575` bắt buộc dùng chữ đậm `#1C261B` |
| `#FFFFFF` | `#789575` | 3.3:1 | Không đạt chữ nhỏ | **Cấm** đặt chữ trắng nhỏ trực tiếp lên nền `#789575` |

---

## 2. Kiến trúc App-Shell (`AdminLayout.jsx`)

1. **Bố cục 2 cột thích ứng (Adaptive Navigation):**
   - **Desktop (`≥ 1024px`):** Sidebar cố định bên trái rộng `268px` (`w-[268px]`), bề mặt trắng tinh khiết (`--admin-surface`) với đường viền phải `--admin-border`, tách biệt rõ ràng với nền làm việc `--admin-bg`.
   - **Mobile / Tablet (`< 1024px`):** Drawer trượt từ trái sang, có backdrop tối mờ, hỗ trợ đóng bằng phím `Escape` hoặc nhấn ngoài vùng drawer.
2. **Phân nhóm điều hướng logic (4 nhóm):**
   - **Tổng quan:** Tổng quan (`/admin`)
   - **Vận hành:** Đơn đặt lịch (`/admin/bookings`), Cổng duyệt ảnh (`/admin/albums`)
   - **Danh mục:** Gói dịch vụ (`/admin/services`), Quản lý Concept (`/admin/concepts`), Nhiếp ảnh gia (`/admin/photographers`)
   - **Hệ thống:** Người dùng (`/admin/customers`), Nhật ký hoạt động (`/admin/audit-logs`)
3. **Trạng thái Active rõ ràng:**
   - Mục đang chọn dùng nền `#E5E8CE` (`--admin-sage-soft`), chữ & icon `#263825` (`--admin-primary-deep`), thanh chỉ báo trái màu `#789575` (`--admin-primary`), và thuộc tính `aria-current="page"`.
4. **Thanh Top Bar cố định (`h-16`):**
   - Hiển thị tiêu đề phân mục hiện tại kèm nhãn nhóm ngữ cảnh (tự động cập nhật theo route, bao gồm cả `/admin/albums/:id`).
   - Chuông thông báo thời gian thực (`NotificationBell`) và thông tin tài khoản quản trị viên (nút **"Về trang khách"** đặt duy nhất ở chân sidebar).
5. **Tách biệt hành động nguy hiểm:**
   - Nút **Đăng xuất** đặt cố định ở chân sidebar, tách biệt bằng đường viền ngang và màu ngữ nghĩa cảnh báo đỏ rõ ràng.

---

## 3. Mật độ, Kiểu chữ & Thành phần dữ liệu (`--density 8`)

- **Nhịp khoảng cách:** Ưu tiên thang `8px / 12px / 16px / 20px / 24px` (`gap-2` đến `gap-6`, `p-4 sm:p-6 lg:p-8`) để hiển thị nhiều thông tin vận hành mà vẫn thoáng mắt.
- **Kiểu chữ:**
  - Giao diện vận hành dùng `Be Vietnam Pro` (`--font-sans`) cho độ sắc nét tối đa ở bảng biểu, nhãn lọc, badge trạng thái.
  - Dùng `tabular-nums` cho toàn bộ giá tiền (`1.200.000 VNĐ`), số lượng đơn, ngày giờ, phần trăm tăng trưởng.
  - Giữ `Playfair Display` cho dấu ấn thương hiệu `Bơ Studio` tại header sidebar.
- **Biểu đồ & Trạng thái:**
  - Palette biểu đồ Recharts: `#789575` (chính), `#5F7B5C` (đậm), `#9EB69B` (nhạt), `#C87A5B` (nhấn ấm).
  - Mọi trạng thái đơn hàng/cọc/album kết hợp **cả màu sắc lẫn nhãn văn bản/icon** (không bao giờ chỉ dựa vào màu).
- **Khả năng tiếp cận & Tương tác:**
  - Mọi nút bấm, mục sidebar, nút đóng/mở drawer, nút lọc đều đạt `min-h-[44px]` (`min-w-[44px]` với nút chỉ có icon).
  - Focus ring hiển thị rõ (`2px solid #263825`, `outline-offset: 2px`) thông qua `:focus-visible`.
  - 100% icon từ `lucide-react`, không dùng emoji; icon trang trí kèm chữ gắn `aria-hidden="true"`.
  - Hỗ trợ `prefers-reduced-motion: reduce` và liên kết `Chuyển đến nội dung chính` cho người dùng bàn phím.
