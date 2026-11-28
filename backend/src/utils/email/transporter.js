/**
 * @file backend/src/utils/email/transporter.js
 * @description Bộ điều hợp gửi email tự động (Nodemailer Dual-Mode Transporter).
 */

import nodemailer from "nodemailer";

function getEmailConfig() {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT) || 465;
  const secure = process.env.SMTP_SECURE !== "false";
  const user = process.env.SMTP_USER || "";
  const pass = process.env.SMTP_PASS || "";
  const from = process.env.SMTP_FROM || `"Bơ Studio" <${user || "no-reply@bostudio.vn"}>`;
  const isTestMode = process.env.EMAIL_TEST_MODE === "true";
  const testRecipient = process.env.EMAIL_TEST_RECIPIENT || "";

  return { host, port, secure, user, pass, from, isTestMode, testRecipient };
}

function logEmailToConsole({ originalTo, actualTo, subject, isMock, reason }) {
  const timestamp = new Date().toLocaleTimeString("vi-VN");
  console.log("\n" + "=".repeat(75));
  console.log(`[BƠ STUDIO EMAIL NOTIFICATION] — ${timestamp}`);
  console.log(`[Chế độ] : ${isMock ? "MOCK / CONSOLE FALLBACK (Dev Mode)" : "REAL SMTP SENT"}`);
  if (reason) console.log(`[Ghi chú] : ${reason}`);
  console.log(`[Khách hàng]: ${originalTo}`);
  if (originalTo !== actualTo) {
    console.log(`[Chuyển tiếp]: ${actualTo} (Chế độ Catch-All Test)`);
  }
  console.log(`[Tiêu đề] : ${subject}`);
  console.log("=".repeat(75) + "\n");
}

export async function sendStudioEmail({ to: originalTo, subject, html, text }) {
  const config = getEmailConfig();
  const shouldRedirect = config.isTestMode && Boolean(config.testRecipient.trim());
  const actualTo = shouldRedirect ? config.testRecipient.trim() : String(originalTo || "").trim();

  let finalSubject = subject;
  let finalHtml = html;

  if (shouldRedirect) {
    finalSubject = `[Test -> ${originalTo}] ${subject}`;
    const testNoticeBanner = `
      <div style="background-color: #FEF3C7; border: 1px solid #F59E0B; padding: 12px 16px; border-radius: 12px; margin: 15px auto 20px auto; max-width: 580px; font-size: 12px; color: #92400E; font-family: sans-serif; line-height: 1.5;">
        <strong>THƯ THỬ NGHIỆM (DEMO KHÓA LUẬN BƠ STUDIO)</strong><br/>
        Thư này được tự động chuyển tiếp tới hòm thư test của bạn. Người nhận gốc trong hệ thống: <strong>${originalTo}</strong>.
      </div>
    `;
    finalHtml = testNoticeBanner + finalHtml;
  }

  if (!config.user || !config.pass) {
    logEmailToConsole({
      originalTo,
      actualTo,
      subject: finalSubject,
      isMock: true,
      reason: "Chưa nhập SMTP_USER hoặc SMTP_PASS trong file .env.",
    });
    return { success: true, mocked: true, messageId: `mock-${Date.now()}` };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: { user: config.user, pass: config.pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });

    const info = await transporter.sendMail({
      from: config.from,
      to: actualTo,
      subject: finalSubject,
      html: finalHtml,
      text: text || "Vui lòng mở ứng dụng email hỗ trợ HTML để xem đầy đủ thư này.",
    });

    logEmailToConsole({
      originalTo,
      actualTo,
      subject: finalSubject,
      isMock: false,
      reason: `Đã gửi thành công qua SMTP! MessageId: ${info.messageId}`,
    });

    return { success: true, mocked: false, messageId: info.messageId };
  } catch (error) {
    console.warn("[SMTP Warning] Gặp sự cố kết nối SMTP khi gửi email:", error?.message);
    logEmailToConsole({
      originalTo,
      actualTo,
      subject: finalSubject,
      isMock: true,
      reason: `Sự cố SMTP (${error?.message}). Tự động fallback an toàn.`,
    });
    return { success: true, mocked: true, error: error?.message };
  }
}
