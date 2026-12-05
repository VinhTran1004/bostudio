# Bơ Studio — Design System Master Specification

> **Phong cách:** Organic Soft Modern × Editorial Photography  
> **Ngôn ngữ:** 100% Tiếng Việt tự nhiên · Định dạng tiền tệ `1.200.000 VNĐ`  
> **Chuẩn áp dụng:** `ui-ux-pro-max` · WCAG 2.2 AA (Contrast ≥ 4.5:1) · Tailwind CSS v4  
> **Phạm vi:** Toàn bộ ứng dụng Frontend (`frontend/src/`) — Client Portal, Booking Flow, Album Review, Photographer & Admin Dashboards.

---

## 1. Triết lý thẩm mỹ & Định hướng thương hiệu

**Bơ Studio** là studio chụp ảnh nghệ thuật ánh sáng tự nhiên tại Hà Nội kết hợp cổng đặt lịch và duyệt ảnh trực tuyến. Giao diện cần truyền tải cảm giác:
- **Mộc mạc & Tinh tế (Organic Soft Modern):** Không gian thoáng đãng, nền sáng ấm pha sắc xanh cốm nhẹ (`#F6F7EE` / `#E5E8CE`), bề mặt thẻ trắng tinh khiết (`#FFFFFF`), bo góc mềm mại (`16px`–`32px`).
- **Tạp chí Nhiếp ảnh (Editorial Photography):** Tôn vinh hình ảnh thực tế, tương phản rõ ràng giữa tiêu đề serif thanh lịch (*Playfair Display*) và nội dung sans-serif sắc nét (*Be Vietnam Pro*).
- **Chủ đạo Sage & Cream:** Xanh lá sage (`#789575`) và kem xanh cốm (`#E5E8CE`) là hai sắc màu nhận diện cốt lõi; xanh rêu trầm (`#3B5239`) làm điểm neo tương phản cao; cam đất trầm (`#A85337` / `#C96A4B`) làm điểm nhấn chuyển đổi (CTA).

---

## 2. Hợp đồng Màu sắc & Tailwind v4 `@theme` Tokens

Mọi component bắt buộc sử dụng các token dưới đây (khai báo tại `frontend/src/index.css`), hạn chế dùng mã hex rời rạc ngoài hệ thống:

| Token CSS | Giá trị Hex | Utility Tailwind v4 | Vai trò sử dụng |
| :--- | :--- | :--- | :--- |
| `--color-studio-bg` | `#F6F7EE` | `bg-studio-bg` | Nền tổng thể của trang (Canvas) |
| `--color-studio-cream` | `#E5E8CE` | `bg-studio-cream`, `text-studio-cream` | Màu kem xanh cốm chủ đạo — section nổi bật, badge, nhấn trên nền tối |
| `--color-studio-cream-soft` | `#EFF1E0` | `bg-studio-cream-soft` | Nền phụ nhẹ — thanh phân trang, vùng input, hover nhẹ |
| `--color-studio-surface` | `#FFFFFF` | `bg-studio-surface` | Bề mặt Card, Modal, Dropdown, Form container |
| `--color-studio-primary` | `#789575` | `bg-studio-primary`, `border-studio-primary` | Xanh lá sage chủ đạo — viền focus/active, icon nhấn, nền badge (đi với chữ đậm `#1C241B`) |
| `--color-studio-primary-hover` | `#5E7A5B` | `bg-studio-primary-hover` | Xanh sage đậm khi hover hoặc nền đi với chữ trắng |
| `--color-studio-dark` | `#3B5239` | `bg-studio-dark`, `text-studio-dark` | Xanh rêu trầm — Footer, tiêu đề thương hiệu, nút chính độ tương phản cao |
| `--color-studio-primary-light` | `#C6D6C4` | `bg-studio-primary-light`, `text-studio-primary-light` | Xanh sage nhạt — chữ phụ trên nền tối, trang trí nhẹ |
| `--color-studio-accent` | `#C96A4B` | `bg-studio-accent`, `text-studio-accent` | Cam đất nhấn — điểm nhấn trang trí, trạng thái nổi bật |
| `--color-studio-accent-dark` | `#A85337` | `bg-studio-accent-dark` | Cam đất trầm — CTA chính đi với chữ trắng (đạt chuẩn WCAG AA) |
| `--color-studio-text` | `#1C241B` | `text-studio-text` | Màu chữ chính (Heading, Body, Label) |
| `--color-studio-muted` | `#4A5749` | `text-studio-muted` | Màu chữ phụ (Mô tả, metadata, caption) |
| `--color-studio-subtle` | `#6E7B6C` | `text-studio-subtle` | Placeholder, icon phụ, chữ lớn trang trí |
| `--color-studio-border` | `#D5D9BE` | `border-studio-border` | Viền card, đường kẻ phân cách, input border |

### Ma trận tương phản WCAG AA (Đã kiểm chứng toán học)

| Chữ (Foreground) | Nền (Background) | Tỷ lệ tương phản | Chuẩn WCAG | Quy tắc áp dụng |
| :--- | :--- | :---: | :---: | :--- |
| `#1C241B` | `#F6F7EE` | **14.77:1** | AAA | Chữ chính trên nền trang |
| `#4A5749` | `#F6F7EE` | **7.07:1** | AAA | Chữ phụ trên nền trang |
| `#1C241B` | `#E5E8CE` | **12.72:1** | AAA | Chữ chính trên nền kem cốm |
| `#4A5749` | `#E5E8CE` | **6.10:1** | AA+ | Chữ phụ trên nền kem cốm |
| `#1C241B` | `#789575` | **4.82:1** | AA | **Bắt buộc** dùng chữ đậm `#1C241B` trên nền `#789575` |
| `#FFFFFF` | `#789575` | 3.30:1 | Không đạt chữ nhỏ | **Tránh** đặt chữ trắng nhỏ trực tiếp lên `#789575` |
| `#FFFFFF` | `#5E7A5B` | **4.76:1** | AA | Nút/badge nền sage đậm với chữ trắng |
| `#FFFFFF` | `#3B5239` | **8.56:1** | AAA | Footer, nút chính, trạng thái active đậm |
| `#E5E8CE` | `#3B5239` | **6.84:1** | AA+ | Liên kết, văn bản phụ trên nền `#3B5239` |
| `#C6D6C4` | `#3B5239` | **5.64:1** | AA | Eyebrow, phụ đề trên nền `#3B5239` |
| `#FFFFFF` | `#A85337` | **5.31:1** | AA | Nút CTA cam đất (`bg-studio-accent-dark text-white`) |

---

## 3. Hệ thống Kiểu chữ (Typography)

- **Tiêu đề (Editorial Serif):** `"Playfair Display", Georgia, serif` — Dùng cho `h1`, `h2`, `h3`, tên thương hiệu `Bơ Studio`, con số nổi bật.
- **Nội dung & UI (Modern Vietnamese Sans):** `"Be Vietnam Pro", system-ui, sans-serif` — Hỗ trợ đầy đủ dấu tiếng Việt, dùng cho body, điều hướng, form, bảng, nút bấm.
- **Tỷ lệ & Nhịp đọc:**
  - Base body: `16px` (`1rem`), `line-height: 1.65`–`1.7`, tối đa `65–75` ký tự/dòng cho đoạn văn dài.
  - Con số, giá tiền (`VNĐ`), số trang: áp dụng `tabular-nums` để tránh xô lệch bố cục.
  - Heading: `line-height: 1.2`, `letter-spacing: -0.02em`, `text-wrap: balance`.

---

## 4. Không gian, Bo góc & Độ nổi (Spacing, Radius & Elevation)

- **Lưới & Container:** `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8` (padding ngang thích ứng mobile → desktop).
- **Nhịp khoảng cách:** Hệ số `4px` / `8px` (`gap-2`, `gap-4`, `gap-6`, `py-16 lg:py-24`).
- **Bo góc đặc trưng:**
  - Input / item nhỏ: `rounded-xl` (`12px`)
  - Card / Dropdown / Modal: `rounded-2xl` (`16px`) đến `rounded-3xl` (`24px`)
  - Nút hành động / Nav pill / Badge: `rounded-full` (`9999px`)
  - Khung ảnh nghệ thuật: `.arch-frame` (`border-radius: 40px; border-top-left-radius: 120px;`)
- **Bóng đổ (Elevation):** Nhẹ nhàng, pha sắc xanh trầm (`rgba(28, 36, 27, ...)`), ưu tiên viền mảnh `1px solid var(--color-studio-border)` kết hợp shadow tinh tế thay vì shadow nặng.

---

## 5. Chuẩn Tương tác, Chuyển động & Khả năng tiếp cận (UX & A11y)

1. **Touch Target ≥ 44×44px:** Mọi nút bấm, liên kết điều hướng, ô nhập liệu, nút phân trang, chuông thông báo và nút đóng trên mobile đều có chiều cao/rộng tối thiểu `44px` (`min-h-[44px] min-w-[44px]` hoặc `h-11 w-11`).
2. **Focus Visible rõ ràng:** Không bao giờ xóa focus ring; dùng `:focus-visible` với viền `2px solid #3B5239` và `outline-offset: 3px`.
3. **Không dùng Emoji làm Icon:** 100% icon sử dụng `lucide-react` với nét mảnh đồng nhất (`strokeWidth` mặc định). Icon trang trí đi kèm chữ bắt buộc có `aria-hidden="true"`; nút chỉ có icon bắt buộc có `aria-label` tiếng Việt rõ ràng.
4. **Biểu mẫu (Forms):** Mọi ô input đều có `<label htmlFor>` hiển thị rõ (không chỉ dựa vào placeholder), `aria-invalid`, `aria-describedby` nối tới lỗi cụ thể ngay bên dưới ô nhập.
5. **Chuyển động (Motion):** Chuyển trạng thái mượt (`150ms–250ms ease-out`), chỉ animate `transform` và `opacity`, tôn trọng `@media (prefers-reduced-motion: reduce)`.
6. **Phản hồi tức thì:** Nút bấm có trạng thái `hover`, `active:scale-[0.98]`, `disabled` rõ ràng; Toast thông báo dùng `aria-live="polite"` và không cướp focus của người dùng.
