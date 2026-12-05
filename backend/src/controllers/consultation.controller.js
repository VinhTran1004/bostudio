/**
 * @file backend/src/controllers/consultation.controller.js
 * @description API tiếp nhận yêu cầu đăng ký tư vấn công khai (không cần đăng nhập).
 * Giữ nguyên 11 bảng MySQL: đẩy thông báo thời gian thực (SSE + bảng notifications) cho Admin,
 * ghi Audit Log và gửi email thông báo về Studio qua Nodemailer.
 */

import { v4 as uuidv4 } from "uuid";
import { verifyJwtAndLoadUser } from "../middlewares/auth.middleware.js";
import { emitNotification, recordAuditLog } from "../utils/realtime.js";
import { sendStudioEmail } from "../utils/email/index.js";
import { validateFullName, validateEmail, validateVietnamPhone } from "../utils/validators.js";

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * POST /api/consultations (Public + Rate Limited)
 */
export async function submitConsultation(req, res) {
  try {
    // Chặn tài khoản nội bộ (ADMIN / PHOTOGRAPHER) tự gửi form tư vấn của khách hàng
    const authHeader = req.headers.authorization || "";
    if (authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token) {
        try {
          const session = await verifyJwtAndLoadUser(token);
          if (session && ["ADMIN", "PHOTOGRAPHER"].includes(session.role)) {
            return res.status(403).json({
              success: false,
              error: "Tài khoản nội bộ Studio (Quản trị viên / Nhiếp ảnh gia) không sử dụng biểu mẫu đăng ký tư vấn của khách hàng.",
            });
          }
        } catch {
          // Token hết hạn hoặc không hợp lệ -> xử lý như khách vãng lai bình thường
        }
      }
    }

    const { fullName, phone, email, serviceName, conceptName, note, sourcePage, website } = req.body || {};

    // Honeypot chống bot spam: nếu trường ẩn bị điền, phản hồi thành công giả mà không tạo thông báo
    if (website && String(website).trim().length > 0) {
      return res.status(200).json({
        success: true,
        message: "Đã tiếp nhận yêu cầu tư vấn của bạn!",
      });
    }

    const nameCheck = validateFullName(fullName);
    if (!nameCheck.valid) {
      return res.status(400).json({ success: false, error: nameCheck.error });
    }

    const phoneCheck = validateVietnamPhone(phone, { required: true });
    if (!phoneCheck.valid) {
      return res.status(400).json({ success: false, error: phoneCheck.error });
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ success: false, error: emailCheck.error });
    }

    const cleanName = nameCheck.value;
    const cleanPhone = phoneCheck.value;
    const cleanEmail = emailCheck.value;
    const cleanService = String(serviceName || "").trim().slice(0, 150) || "Chưa chọn cụ thể";
    const cleanConcept = String(conceptName || "").trim().slice(0, 150);
    const cleanNote = String(note || "").trim().slice(0, 1000);
    const cleanSource = String(sourcePage || "Website").trim().slice(0, 60);

    const consultId = uuidv4();
    const conceptPart = cleanConcept ? ` · Concept: "${cleanConcept}"` : "";
    const notePart = cleanNote ? ` · Ghi chú: "${cleanNote.slice(0, 160)}"` : "";
    const summaryMessage = `${cleanName} (${cleanPhone} · ${cleanEmail}) cần tư vấn gói "${cleanService}"${conceptPart}${notePart}`;

    // 1. Gửi thông báo thời gian thực (SSE + lưu bảng notifications cho Admin)
    emitNotification({
      recipientRole: "ADMIN",
      type: "CONSULTATION_REQUEST",
      title: `Yêu cầu tư vấn mới (${cleanSource})`,
      message: summaryMessage,
      link: "/admin",
    });

    // 2. Lưu nhật ký vào audit_logs để Admin có thể tra cứu lại bất cứ lúc nào
    recordAuditLog({
      actor: { id: null, fullName: `${cleanName} (Khách vãng lai)`, role: "GUEST" },
      action: "CONSULTATION_REQUEST",
      entityType: "CONSULTATION",
      entityId: consultId,
      summary: `[${cleanSource}] ${summaryMessage}`,
    });

    // 3. Gửi email thông báo cho nhân viên Studio (bất đồng bộ, không làm chậm phản hồi của khách)
    const studioEmail = process.env.STUDIO_EMAIL || process.env.SMTP_USER || "admin@bostudio.vn";
    sendStudioEmail({
      to: studioEmail,
      subject: `[Bơ Studio] Yêu cầu tư vấn mới từ ${cleanName} (${cleanPhone})`,
      text: `Khách hàng: ${cleanName}\nSĐT: ${cleanPhone}\nEmail: ${cleanEmail}\nGói quan tâm: ${cleanService}\nConcept quan tâm: ${cleanConcept || "Chưa chọn"}\nTrang gửi: ${cleanSource}\nGhi chú thêm: ${cleanNote || "Không có"}`,
      html: `
        <div style="font-family: 'Be Vietnam Pro', Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #FAF9F5; border: 1px solid #DDD8CC; border-radius: 16px; padding: 24px; color: #1E231D;">
          <p style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.18em; color: #3E5C3B; font-weight: 700; margin: 0 0 8px;">Bơ Studio · Đăng Ký Tư Vấn</p>
          <h2 style="margin: 0 0 16px; font-size: 20px; color: #1E231D;">Yêu cầu tư vấn mới từ khách hàng</h2>
          <table style="width: 100%; font-size: 14px; border-collapse: collapse;">
            <tr><td style="padding: 6px 0; color: #4F564D; width: 140px;">Họ và tên:</td><td style="padding: 6px 0; font-weight: 700;">${escapeHtml(cleanName)}</td></tr>
            <tr><td style="padding: 6px 0; color: #4F564D;">Số điện thoại:</td><td style="padding: 6px 0; font-weight: 700; color: #E07A5F;">${escapeHtml(cleanPhone)}</td></tr>
            <tr><td style="padding: 6px 0; color: #4F564D;">Email:</td><td style="padding: 6px 0; font-weight: 600;">${escapeHtml(cleanEmail)}</td></tr>
            <tr><td style="padding: 6px 0; color: #4F564D;">Gói quan tâm:</td><td style="padding: 6px 0;">${escapeHtml(cleanService)}</td></tr>
            <tr><td style="padding: 6px 0; color: #4F564D;">Concept quan tâm:</td><td style="padding: 6px 0;">${escapeHtml(cleanConcept || "Tư vấn trực tiếp")}</td></tr>
            <tr><td style="padding: 6px 0; color: #4F564D;">Gửi từ trang:</td><td style="padding: 6px 0;">${escapeHtml(cleanSource)}</td></tr>
          </table>
          ${
            cleanNote
              ? `<div style="margin-top: 14px; padding: 12px 14px; background: #FFFFFF; border-radius: 10px; border: 1px solid #DDD8CC; font-size: 13px; color: #4F564D;"><strong>Ghi chú thêm:</strong><br/>${escapeHtml(cleanNote)}</div>`
              : ""
          }
        </div>
      `,
    }).catch((err) => console.warn("Lỗi gửi email thông báo tư vấn:", err?.message));

    return res.status(201).json({
      success: true,
      message: "Bơ Studio đã nhận thông tin! Nhân viên sẽ liên hệ tư vấn cho bạn trong vòng 15 phút.",
    });
  } catch (error) {
    console.error("Lỗi submitConsultation:", error);
    return res.status(500).json({
      success: false,
      error: "Lỗi máy chủ khi gửi yêu cầu tư vấn. Vui lòng thử lại sau.",
    });
  }
}
