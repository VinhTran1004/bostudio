/**
 * @file backend/src/controllers/webhook.controller.js
 * @description RESTful API tiếp nhận thông báo thanh toán cọc (Bảo mật Secret timing-safe / Sandbox JWT,
 * đối chiếu mã đơn chặt chẽ chống khớp nhầm, kiểm tra số tiền, khóa đồng thời hóa & cập nhật paid_amount).
 */

import crypto from "crypto";
import { pool, withScheduleLock } from "../config/db.js";
import { verifyJwtAndLoadUser } from "../middlewares/auth.middleware.js";
import { emitNotification, notifyPhotographerByProfileId, recordAuditLog } from "../utils/realtime.js";
import {
  validateScheduleAvailability,
  isOutdoorLocation,
  isStudioLocation,
} from "../utils/scheduling.js";

function safeCompareSecret(provided, expected) {
  if (!provided || !expected) return false;
  const bufA = Buffer.from(String(provided));
  const bufB = Buffer.from(String(expected));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractBookingIdentifier(explicitBookingId, rawContent) {
  if (explicitBookingId && String(explicitBookingId).trim()) {
    return String(explicitBookingId).trim();
  }
  if (!rawContent) return "";

  const text = String(rawContent);
  // 1. Ưu tiên khớp UUID đầy đủ trong nội dung chuyển khoản
  const uuidMatch = text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  if (uuidMatch) return uuidMatch[0];

  // 2. Khớp đúng cú pháp chuẩn "BO STUDIO <MÃ_HEX_TỐI_THIỂU_8_KÝ_TỰ>"
  const codeMatch = text.match(/BO\s*STUDIO\s*([A-F0-9]{8,32})/i);
  if (codeMatch && codeMatch[1]) return codeMatch[1].trim();

  return "";
}

/**
 * POST /api/webhooks/payment
 */
export async function handlePaymentWebhook(req, res) {
  try {
    const body = req.body || {};

    // 1. XÁC THỰC NGUỒN GỌI WEBHOOK:
    // (a) Header x-webhook-secret / x-api-key khớp WEBHOOK_SECRET bằng timingSafeEqual
    // (b) Chế độ Sandbox Demo (ENABLE_PAYMENT_SANDBOX=true) kèm JWT hợp lệ của chủ đơn hoặc Admin
    const providedSecret = req.headers["x-webhook-secret"] || req.headers["x-api-key"] || "";
    const expectedSecret = process.env.WEBHOOK_SECRET || "";
    const isSecretValid = safeCompareSecret(providedSecret, expectedSecret);

    let sandboxUser = null;
    if (!isSecretValid) {
      // BẢO MẬT: Tuyệt đối vô hiệu hóa chế độ Sandbox giả lập thanh toán trong môi trường production
      const isSandboxEnabled =
        process.env.NODE_ENV !== "production" && process.env.ENABLE_PAYMENT_SANDBOX === "true";
      const authHeader = req.headers.authorization || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
      if (isSandboxEnabled && token) {
        try {
          sandboxUser = await verifyJwtAndLoadUser(token);
        } catch {
          sandboxUser = null;
        }
      }

      if (!sandboxUser) {
        return res.status(401).json({
          error: "Từ chối truy cập Webhook: Thiếu khóa xác thực x-webhook-secret hợp lệ.",
        });
      }
    }

    const rawContent = body.content || body.description || "";
    const transferAmount = Number(body.transferAmount ?? body.amount ?? 0);
    const targetBookingId = extractBookingIdentifier(body.bookingId, rawContent);

    if (!targetBookingId) {
      return res.status(400).json({
        error:
          "Không xác định được mã đơn đặt lịch hợp lệ từ dữ liệu thanh toán (cần bookingId hoặc nội dung chuẩn 'BO STUDIO <MÃ_8_KÝ_TỰ>').",
      });
    }

    let [rows] = await pool.query(
      `SELECT b.*, u.full_name AS customer_name, s.name AS service_name, c.location AS concept_location
       FROM bookings b
       INNER JOIN users u ON u.id = b.user_id
       INNER JOIN services s ON s.id = b.service_id
       LEFT JOIN concepts c ON c.id = b.concept_id
       WHERE b.id = ? LIMIT 1`,
      [targetBookingId]
    );
    let booking = rows[0] || null;

    if (!booking) {
      const cleanTarget = String(targetBookingId).replace(/-/g, "").toLowerCase();
      if (!/^[a-f0-9]{8,32}$/.test(cleanTarget)) {
        return res.status(400).json({
          error: `Mã tham chiếu đơn hàng "${targetBookingId}" không đúng định dạng tối thiểu 8 ký tự hex.`,
        });
      }

      const [pendingRows] = await pool.query(
        `SELECT b.*, u.full_name AS customer_name, s.name AS service_name, c.location AS concept_location
         FROM bookings b
         INNER JOIN users u ON u.id = b.user_id
         INNER JOIN services s ON s.id = b.service_id
         LEFT JOIN concepts c ON c.id = b.concept_id
         WHERE b.status IN ('CHO_XAC_NHAN', 'DA_COC')`
      );
      const matchedList = pendingRows.filter((b) =>
        b.id.replace(/-/g, "").toLowerCase().startsWith(cleanTarget)
      );

      if (matchedList.length > 1) {
        return res.status(409).json({
          error: `Phát hiện ${matchedList.length} đơn đang chờ có cùng mã rút gọn "${targetBookingId}". Vui lòng duyệt cọc thủ công trên trang Quản trị.`,
        });
      }
      booking = matchedList[0] || null;
    }

    if (!booking) {
      return res.status(404).json({
        error: `Không tìm thấy đơn đặt lịch phù hợp với mã "${targetBookingId}".`,
      });
    }

    // Nếu gọi bằng Sandbox JWT: chỉ chủ đơn hoặc ADMIN mới được giả lập thanh toán cho đơn này
    if (!isSecretValid && sandboxUser && sandboxUser.role !== "ADMIN" && sandboxUser.userId !== booking.user_id) {
      return res.status(403).json({
        error: "Bạn không có quyền xác nhận thanh toán cho đơn đặt lịch này.",
      });
    }

    // 2. CHỐNG KÉO LÙI TRẠNG THÁI (State Guard)
    if (booking.status === "DA_COC") {
      return res.json({
        success: true,
        alreadyPaid: true,
        message: "Đơn đặt lịch này đã được xác nhận tiền cọc trước đó.",
        bookingId: booking.id,
        status: booking.status,
      });
    }

    if (booking.status !== "CHO_XAC_NHAN") {
      return res.status(400).json({
        error: `Không thể xác nhận cọc: Đơn đang ở trạng thái "${booking.status}" (chỉ áp dụng cho đơn CHO_XAC_NHAN).`,
      });
    }

    // 3. ĐỐI CHIẾU SỐ TIỀN CHUYỂN KHOẢN
    const requiredDeposit = Number(booking.deposit_amount);
    if (isNaN(transferAmount) || transferAmount < requiredDeposit) {
      return res.status(400).json({
        error: `Số tiền chuyển khoản (${transferAmount.toLocaleString("vi-VN")} VNĐ) chưa đủ mức cọc tối thiểu (${requiredDeposit.toLocaleString("vi-VN")} VNĐ).`,
      });
    }

    // 4. KHÓA GIAO DỊCH THEO NGÀY CHỤP & CẬP NHẬT TRẠNG THÁI + SỐ TIỀN THỰC THU (paid_amount)
    const bookingDateStr = String(booking.booking_date).slice(0, 10);
    let alreadyConfirmedConcurrently = false;

    try {
      await withScheduleLock(bookingDateStr, async (conn) => {
        const [freshRows] = await conn.query(
          `SELECT status, expires_at, total_price, deposit_amount, paid_amount
           FROM bookings WHERE id = ? LIMIT 1 FOR UPDATE`,
          [booking.id]
        );
        const fresh = freshRows[0];
        if (!fresh) {
          const notFoundErr = new Error("Đơn đặt lịch không tồn tại.");
          notFoundErr.statusCode = 404;
          throw notFoundErr;
        }
        if (fresh.status === "DA_COC") {
          alreadyConfirmedConcurrently = true;
          return;
        }
        if (fresh.status !== "CHO_XAC_NHAN") {
          const stateErr = new Error(
            `Không thể xác nhận cọc: Đơn đang ở trạng thái "${fresh.status}" (chỉ áp dụng cho đơn CHO_XAC_NHAN).`
          );
          stateErr.statusCode = 400;
          throw stateErr;
        }

        const isExpired = fresh.expires_at && new Date(fresh.expires_at).getTime() <= Date.now();
        if (isExpired) {
          await validateScheduleAvailability(conn, {
            photographerId: booking.photographer_id,
            bookingDate: bookingDateStr,
            timeSlot: booking.time_slot,
            isStudioSession: isStudioLocation(booking.concept_location),
            isCurrentOutdoor: isOutdoorLocation(booking.concept_location),
            excludeBookingId: booking.id,
            forUpdate: true,
          });
        }

        const recordedPaid = Math.min(
          Number(fresh.total_price),
          Math.max(Number(fresh.paid_amount || 0), requiredDeposit, transferAmount)
        );
        const isNowFullyPaid = recordedPaid >= Number(fresh.total_price);

        await conn.query(
          `UPDATE bookings
           SET status = 'DA_COC',
               paid_amount = ?,
               is_fully_paid = ?,
               final_paid_at = CASE WHEN ? = 1 THEN NOW() ELSE final_paid_at END
           WHERE id = ?`,
          [recordedPaid, isNowFullyPaid ? 1 : 0, isNowFullyPaid ? 1 : 0, booking.id]
        );
      });
    } catch (lockErr) {
      if (lockErr?.statusCode) {
        return res.status(lockErr.statusCode).json({ error: lockErr.message });
      }
      if (
        ["PHOTOGRAPHER_ON_LEAVE", "STUDIO_CAPACITY_FULL", "SLOT_CONFLICT", "OUTDOOR_BUFFER_CONFLICT", "SCHEDULE_LOCK_TIMEOUT"].includes(
          lockErr?.code
        )
      ) {
        return res.status(409).json({
          error: `Đơn đã quá hạn giữ chỗ 30 phút và khung giờ này không còn khả dụng (${lockErr.message}). Vui lòng liên hệ Studio để hoàn tiền hoặc đổi lịch.`,
        });
      }
      throw lockErr;
    }

    if (alreadyConfirmedConcurrently) {
      return res.json({
        success: true,
        alreadyPaid: true,
        message: "Đơn đặt lịch này đã được xác nhận tiền cọc trước đó.",
        bookingId: booking.id,
        status: "DA_COC",
      });
    }

    const shortCode = booking.id.slice(0, 8).toUpperCase();
    emitNotification({
      recipientRole: "ADMIN",
      type: "DEPOSIT_PAID",
      title: "Đã nhận tiền cọc tự động",
      message: `Đơn #${shortCode} (${booking.customer_name}) đã chuyển ${requiredDeposit.toLocaleString("vi-VN")} VNĐ qua VietQR.`,
      link: "/admin/bookings",
    });
    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: booking.user_id,
      type: "DEPOSIT_PAID",
      title: "Thanh toán cọc thành công",
      message: `Hệ thống đã nhận ${requiredDeposit.toLocaleString("vi-VN")} VNĐ cho đơn #${shortCode}. Lịch chụp đã được chốt chính thức!`,
      link: "/tai-khoan?tab=bookings",
    });
    notifyPhotographerByProfileId(booking.photographer_id, {
      type: "BOOKING_CONFIRMED",
      title: "Ca chụp đã được chốt cọc",
      message: `Đơn #${shortCode} (${booking.customer_name}) ngày ${bookingDateStr} (${booking.time_slot}) đã thanh toán cọc thành công.`,
      link: "/photographer",
    });
    recordAuditLog({
      actor: sandboxUser || { fullName: "Webhook Ngân Hàng", role: "SYSTEM" },
      action: "WEBHOOK_DEPOSIT",
      entityType: "BOOKING",
      entityId: booking.id,
      summary: `Webhook xác nhận nhận cọc ${requiredDeposit.toLocaleString("vi-VN")} VNĐ cho đơn #${shortCode}.`,
    });

    return res.json({
      success: true,
      message: `Đã xác nhận thanh toán cọc thành công cho đơn #${shortCode}!`,
      bookingId: booking.id,
      customerName: booking.customer_name,
      serviceName: booking.service_name,
      depositAmount: requiredDeposit,
      status: "DA_COC",
    });
  } catch (error) {
    console.error("Lỗi handlePaymentWebhook:", error);
    return res.status(500).json({ error: "Lỗi máy chủ khi xử lý đối soát thanh toán." });
  }
}
