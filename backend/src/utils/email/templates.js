/**
 * @file backend/src/utils/email/templates.js
 * @description Các mẫu HTML Email thông báo tự động chuẩn nhận diện Bơ Studio (đã tích hợp chống XSS).
 */

import { formatVND, formatDate } from "../format.js";

const BASE_URL = process.env.BASE_URL || "http://localhost:5173";

/**
 * Mã hóa ký tự đặc biệt HTML chống HTML Injection / XSS trong nội dung email
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapStudioEmailLayout({ title, preheader, bodyHtml, ctaText, ctaUrl, noteHtml }) {
  const safeTitle = escapeHtml(title);
  const safePreheader = preheader ? escapeHtml(preheader) : "";
  const safeCtaText = ctaText ? escapeHtml(ctaText) : "";
  const safeCtaUrl = ctaUrl ? escapeHtml(ctaUrl) : "";

  return `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
  <style>
    body { margin: 0; padding: 0; background-color: #F4F1EA; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E231D; line-height: 1.6; }
    table { border-collapse: collapse; }
    .email-container { max-width: 600px; margin: 20px auto; background-color: #FFFFFF; border-radius: 24px; overflow: hidden; border: 1px solid #DDD8CC; box-shadow: 0 4px 20px rgba(62, 92, 59, 0.06); }
    .email-header { background-color: #3E5C3B; padding: 36px 30px; text-align: center; color: #FFFFFF; }
    .brand-title { font-family: 'Playfair Display', Georgia, serif; font-size: 26px; letter-spacing: 3px; margin: 0; font-weight: 700; color: #FFFFFF; }
    .brand-subtitle { font-size: 12px; letter-spacing: 2px; text-transform: uppercase; color: #B8CABA; margin-top: 6px; font-weight: 500; }
    .email-body { padding: 32px 30px; background-color: #FAF9F5; }
    .greeting { font-size: 18px; font-weight: 700; color: #1E231D; margin-top: 0; margin-bottom: 12px; }
    .info-card { background-color: #FFFFFF; border: 1px solid #DDD8CC; border-radius: 16px; padding: 20px; margin: 20px 0; }
    .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px dashed #EAE6DC; font-size: 13px; }
    .info-row:last-child { border-bottom: none; }
    .info-label { color: #4F564D; font-weight: 500; }
    .info-value { color: #1E231D; font-weight: 600; text-align: right; }
    .highlight-price { color: #E07A5F; font-weight: 700; font-size: 15px; }
    .cta-container { text-align: center; margin: 28px 0 16px 0; }
    .cta-button { display: inline-block; background-color: #E07A5F; color: #FFFFFF !important; text-decoration: none; font-size: 14px; font-weight: 600; padding: 14px 32px; border-radius: 9999px; box-shadow: 0 4px 12px rgba(224, 122, 95, 0.3); }
    .email-footer { background-color: #F4F1EA; padding: 24px 30px; text-align: center; font-size: 12px; color: #8C9488; border-top: 1px solid #DDD8CC; }
    .footer-link { color: #3E5C3B; text-decoration: none; font-weight: 600; }
  </style>
</head>
<body>
  ${safePreheader ? `<div style="display:none;font-size:1px;color:#333;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">${safePreheader}</div>` : ""}
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
    <tr>
      <td align="center" style="padding: 20px 10px;">
        <div class="email-container">
          <div class="email-header">
            <h1 class="brand-title">BƠ STUDIO</h1>
            <div class="brand-subtitle">— Khoảnh khắc mộc mạc &amp; tự nhiên —</div>
          </div>
          <div class="email-body">
            ${bodyHtml}
            ${safeCtaText && safeCtaUrl ? `<div class="cta-container"><a href="${safeCtaUrl}" target="_blank" class="cta-button">${safeCtaText}</a></div>` : ""}
            ${noteHtml ? `<div style="margin-top: 20px; font-size: 12px; color: #8C9488; line-height: 1.5;">${noteHtml}</div>` : ""}
          </div>
          <div class="email-footer">
            <p style="margin: 0 0 8px 0; font-weight: 600; color: #1E231D;">BƠ STUDIO HÀ NỘI</p>
            <p style="margin: 0 0 8px 0;">Không gian nhiếp ảnh nghệ thuật, chân dung &amp; kỷ yếu</p>
            <p style="margin: 0 0 8px 0;">Hotline: <strong style="color: #3E5C3B;">0901 234 567</strong> · Website: <a href="${escapeHtml(BASE_URL)}" class="footer-link">bostudio.vn</a></p>
            <p style="margin: 12px 0 0 0; font-size: 11px; color: #B0B5AB;">Email này được gửi tự động từ Hệ thống Quản trị &amp; Cổng Duyệt ảnh Bơ Studio.</p>
          </div>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();
}

export function getBookingConfirmationEmail({
  customerName,
  bookingId,
  serviceName,
  conceptName,
  photographerName,
  bookingDate,
  timeSlot,
  totalPrice,
  depositAmount,
  isDeposited = false,
}) {
  const shortBookingId = escapeHtml(String(bookingId).replace(/-/g, "").slice(0, 8).toUpperCase());
  const dateFormatted = escapeHtml(formatDate(bookingDate));
  const safeCustomerName = escapeHtml(customerName);
  const safeServiceName = escapeHtml(serviceName);
  const safeConceptName = conceptName ? escapeHtml(conceptName) : "";
  const safePhotographerName = escapeHtml(photographerName);
  const safeTimeSlot = escapeHtml(timeSlot);

  const introText = isDeposited
    ? "Lịch chụp của bạn tại Bơ Studio đã được xác nhận đặt cọc và chốt phòng chụp chính thức! Hẹn gặp bạn đúng giờ nhé."
    : "Bơ Studio đã nhận được yêu cầu đặt lịch chụp ảnh của bạn! Chúng tôi đã tạm giữ ca chụp trong 15 phút và đang chờ bạn hoàn tất thanh toán cọc qua VNPay.";

  const paymentBoxHtml = isDeposited
    ? `<div style="text-align: center; margin: 24px 0; padding: 16px; background-color: #EEF5EC; border: 1px solid #8B9E7B; border-radius: 16px;">
        <p style="margin: 0 0 6px 0; font-size: 13px; font-weight: 700; color: #3E5C3B;">Đã xác nhận đặt cọc thành công</p>
        <p style="margin: 0; font-size: 12px; color: #4F564D; line-height: 1.5;">
          Phòng chụp và nhiếp ảnh gia đã được khóa lịch riêng cho bạn. Phần còn lại sẽ được quyết toán sau khi bạn xem và hài lòng với ảnh hậu kỳ.
        </p>
      </div>`
    : `<div style="text-align: center; margin: 24px 0; padding: 16px; background-color: #FFFFFF; border: 1px solid #DDD8CC; border-radius: 16px;">
        <p style="margin: 0 0 8px 0; font-size: 13px; font-weight: 600; color: #3E5C3B;">Thanh toán cọc trực tuyến qua Cổng VNPay</p>
        <p style="margin: 0; font-size: 12px; color: #4F564D; line-height: 1.5;">
          Nếu bạn chưa hoàn tất bước thanh toán cọc 30%, hãy truy cập mục <strong>Lịch chụp của tôi</strong> trên website Bơ Studio và bấm <strong>"Thanh toán cọc qua VNPay"</strong> trong vòng 15 phút để chốt ca chụp.
        </p>
      </div>`;

  const bodyHtml = `
    <h2 class="greeting">Xin chào ${safeCustomerName},</h2>
    <p style="font-size: 14px; color: #4F564D; margin-bottom: 20px;">
      ${introText}
    </p>
    <div class="info-card">
      <div class="info-row"><span class="info-label">Mã đơn đặt lịch</span><span class="info-value">#${shortBookingId}</span></div>
      <div class="info-row"><span class="info-label">Gói dịch vụ</span><span class="info-value">${safeServiceName}</span></div>
      ${safeConceptName ? `<div class="info-row"><span class="info-label">Concept</span><span class="info-value">${safeConceptName}</span></div>` : ""}
      <div class="info-row"><span class="info-label">Nhiếp ảnh gia</span><span class="info-value">${safePhotographerName}</span></div>
      <div class="info-row"><span class="info-label">Ngày chụp</span><span class="info-value">${dateFormatted}</span></div>
      <div class="info-row"><span class="info-label">Khung giờ</span><span class="info-value">${safeTimeSlot}</span></div>
      <div class="info-row"><span class="info-label">Tổng chi phí</span><span class="info-value">${escapeHtml(formatVND(totalPrice))}</span></div>
      <div class="info-row" style="background-color: #FAF9F5; padding: 10px 8px; border-radius: 8px;">
        <span class="info-label" style="font-weight: 700; color: #3E5C3B;">Tiền cọc giữ lịch (30%)</span>
        <span class="info-value highlight-price">${escapeHtml(formatVND(depositAmount))}</span>
      </div>
    </div>
    ${paymentBoxHtml}
  `;

  return wrapStudioEmailLayout({
    title: `[Bơ Studio] Xác nhận đặt lịch chụp thành công #${shortBookingId}`,
    preheader: `Đơn đặt lịch #${shortBookingId} đã được ghi nhận.`,
    bodyHtml,
    ctaText: "Xem chi tiết lịch chụp của tôi",
    ctaUrl: `${BASE_URL}/tai-khoan?tab=bookings`,
  });
}

export function getAlbumReadyForProofingEmail({ customerName, albumTitle, photosCount }) {
  const safeCustomerName = escapeHtml(customerName);
  const safeAlbumTitle = escapeHtml(albumTitle);
  const safeCount = Number(photosCount) || 0;

  const bodyHtml = `
    <h2 class="greeting">Chào ${safeCustomerName},</h2>
    <p style="font-size: 14px; color: #4F564D; margin-bottom: 20px;">
      Toàn bộ ảnh gốc của buổi chụp đã được nhiếp ảnh gia nạp lên <strong>Cổng Duyệt Ảnh Trực Tuyến</strong> của Bơ Studio!
    </p>
    <div class="info-card">
      <div class="info-row"><span class="info-label">Tên bộ ảnh</span><span class="info-value">${safeAlbumTitle}</span></div>
      <div class="info-row"><span class="info-label">Số lượng ảnh chụp</span><span class="info-value"><strong>${safeCount}</strong> bức ảnh</span></div>
      <div class="info-row"><span class="info-label">Trạng thái hiện tại</span><span class="info-value" style="color: #E07A5F;">Chờ bạn chọn ảnh</span></div>
    </div>
  `;

  return wrapStudioEmailLayout({
    title: `[Bơ Studio] Ảnh buổi chụp của bạn đã có sẵn trên cổng duyệt!`,
    preheader: `Đã nạp ${safeCount} bức ảnh vào album "${albumTitle}".`,
    bodyHtml,
    ctaText: "Vào Cổng Duyệt Ảnh Ngay",
    ctaUrl: `${BASE_URL}/tai-khoan?tab=albums`,
  });
}

export function getRetouchSubmissionEmail({ customerName, albumTitle, selectedCount, notesCount }) {
  const safeCustomerName = escapeHtml(customerName);
  const safeAlbumTitle = escapeHtml(albumTitle);
  const safeSelected = Number(selectedCount) || 0;
  const safeNotes = Number(notesCount) || 0;

  const bodyHtml = `
    <h2 class="greeting">Cảm ơn ${safeCustomerName},</h2>
    <p style="font-size: 14px; color: #4F564D; margin-bottom: 20px;">
      Bơ Studio đã nhận được danh sách <strong>${safeSelected} bức ảnh</strong> bạn chọn cần chỉnh sửa cho bộ ảnh <em>"${safeAlbumTitle}"</em>.
    </p>
    <div class="info-card">
      <div class="info-row"><span class="info-label">Bộ ảnh</span><span class="info-value">${safeAlbumTitle}</span></div>
      <div class="info-row"><span class="info-label">Số ảnh chọn chỉnh sửa</span><span class="info-value" style="color: #3E5C3B;"><strong>${safeSelected}</strong> ảnh</span></div>
      ${safeNotes ? `<div class="info-row"><span class="info-label">Số ảnh có dặn dò riêng</span><span class="info-value">${safeNotes} ghi chú</span></div>` : ""}
      <div class="info-row"><span class="info-label">Thời gian hoàn thiện dự kiến</span><span class="info-value">Từ 2 – 4 ngày làm việc</span></div>
    </div>
  `;

  return wrapStudioEmailLayout({
    title: `[Bơ Studio] Đã nhận danh sách ${safeSelected} ảnh cần chỉnh sửa của bạn`,
    preheader: `Bơ Studio đang tiến hành chỉnh sửa ${safeSelected} bức ảnh đã chọn.`,
    bodyHtml,
    ctaText: "Theo dõi tiến độ bộ ảnh",
    ctaUrl: `${BASE_URL}/tai-khoan?tab=albums`,
  });
}

export function getAlbumCompletedEmail({ customerName, albumTitle, photosCount }) {
  const safeCustomerName = escapeHtml(customerName);
  const safeAlbumTitle = escapeHtml(albumTitle);
  const safeCount = Number(photosCount) || 0;

  const bodyHtml = `
    <h2 class="greeting">Chúc mừng ${safeCustomerName}!</h2>
    <p style="font-size: 14px; color: #4F564D; margin-bottom: 20px;">
      Bộ ảnh <strong>"${safeAlbumTitle}"</strong> của bạn đã được Bơ Studio hoàn thiện chỉnh sửa và chính thức bàn giao!
    </p>
    <div class="info-card" style="border: 2px solid #8B9E7B;">
      <div class="info-row"><span class="info-label">Tên bộ ảnh</span><span class="info-value">${safeAlbumTitle}</span></div>
      <div class="info-row"><span class="info-label">Tổng số ảnh thành phẩm</span><span class="info-value"><strong>${safeCount}</strong> bức ảnh HQ</span></div>
      <div class="info-row"><span class="info-label">Chất lượng file</span><span class="info-value" style="color: #3E5C3B;">Độ phân giải cao · Sạch 100% không Watermark</span></div>
    </div>
  `;

  return wrapStudioEmailLayout({
    title: `[Bơ Studio] Bộ ảnh của bạn đã hoàn thiện! Tải ngay trọn bộ chất lượng cao`,
    preheader: `Bộ ảnh "${albumTitle}" đã hoàn tất bàn giao.`,
    bodyHtml,
    ctaText: "Xem & Tải Album Trên Website",
    ctaUrl: `${BASE_URL}/tai-khoan?tab=albums`,
    noteHtml: `Đăng nhập vào tài khoản để tải từng bức ảnh hoặc tải trọn bộ file nén (.ZIP).`,
  });
}

export function getPasswordResetOtpEmail({ fullName, otp, expiresMinutes = 15 }) {
  const safeName = escapeHtml(fullName || "bạn");
  const safeOtp = escapeHtml(otp);

  const bodyHtml = `
    <h2 class="greeting">Chào ${safeName},</h2>
    <p style="font-size: 14px; color: #4F564D; margin-bottom: 20px;">
      Bơ Studio vừa nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Vui lòng nhập mã xác thực gồm 6 chữ số bên dưới trên trang Quên mật khẩu:
    </p>
    <div style="background-color: #FAF9F5; border: 2px dashed #8B9E7B; border-radius: 16px; padding: 22px; text-align: center; margin: 20px 0;">
      <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #8C9488; margin: 0 0 8px 0;">Mã xác thực OTP (Dùng 1 lần)</p>
      <p style="font-size: 34px; font-weight: 700; letter-spacing: 8px; color: #3E5C3B; font-family: 'Courier New', monospace; margin: 0;">${safeOtp}</p>
      <p style="font-size: 12px; color: #E07A5F; font-weight: 600; margin: 10px 0 0 0;">Mã có hiệu lực trong ${expiresMinutes} phút</p>
    </div>
    <p style="font-size: 13px; color: #4F564D; line-height: 1.6;">
      Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này — mật khẩu hiện tại của bạn vẫn hoàn toàn an toàn. Tuyệt đối không chia sẻ mã OTP cho bất kỳ ai.
    </p>
  `;

  return wrapStudioEmailLayout({
    title: `[Bơ Studio] Mã xác thực khôi phục mật khẩu: ${safeOtp}`,
    preheader: `Mã OTP đặt lại mật khẩu của bạn là ${safeOtp} (hết hạn sau ${expiresMinutes} phút).`,
    bodyHtml,
    ctaText: "Mở trang đặt lại mật khẩu",
    ctaUrl: `${BASE_URL}/quen-mat-khau`,
  });
}

export function getGoogleAccountResetNoticeEmail({ fullName }) {
  const safeName = escapeHtml(fullName || "bạn");

  const bodyHtml = `
    <h2 class="greeting">Chào ${safeName},</h2>
    <p style="font-size: 14px; color: #4F564D; margin-bottom: 18px; line-height: 1.6;">
      Chúng tôi nhận được yêu cầu khôi phục mật khẩu cho địa chỉ email này tại <strong>Bơ Studio</strong>.
    </p>
    <div class="info-card" style="border-left: 4px solid #3E5C3B;">
      <p style="font-size: 14px; color: #1E231D; margin: 0; line-height: 1.6;">
        Tài khoản của bạn được tạo bằng phương thức <strong>Đăng nhập với Google</strong> nên không sử dụng mật khẩu riêng tại Bơ Studio. Bạn chỉ cần bấm nút <strong>"Tiếp tục với Google"</strong> trên trang Đăng nhập để truy cập an toàn.
      </p>
    </div>
  `;

  return wrapStudioEmailLayout({
    title: `[Bơ Studio] Hướng dẫn đăng nhập tài khoản Google của bạn`,
    preheader: `Tài khoản Bơ Studio của bạn đăng nhập bằng Google.`,
    bodyHtml,
    ctaText: "Đi tới trang Đăng nhập",
    ctaUrl: `${BASE_URL}/dang-nhap`,
    noteHtml: `Nếu bạn không gửi yêu cầu này, bạn có thể bỏ qua email một cách an toàn.`,
  });
}
