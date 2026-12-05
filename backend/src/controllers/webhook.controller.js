/**
 * @file backend/src/controllers/webhook.controller.js
 * @description RESTful API tiếp nhận thông báo thanh toán cọc (bảng don_dat_lich).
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
  const uuidMatch = text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  if (uuidMatch) return uuidMatch[0];

  const codeMatch = text.match(/BO\s*STUDIO\s*([A-F0-9]{8,32})/i);
  if (codeMatch && codeMatch[1]) return codeMatch[1].trim();

  return "";
}

export async function handlePaymentWebhook(req, res) {
  try {
    const body = req.body || {};

    const providedSecret = req.headers["x-webhook-secret"] || req.headers["x-api-key"] || "";
    const expectedSecret = process.env.WEBHOOK_SECRET || "";
    const isSecretValid = safeCompareSecret(providedSecret, expectedSecret);

    let sandboxUser = null;
    if (!isSecretValid) {
      const isSandboxEnabled =
        process.env.NODE_ENV === "development" && process.env.ENABLE_PAYMENT_SANDBOX === "true";
      const authHeader = req.headers.authorization || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
      if (isSandboxEnabled && token) {
        try {
          const loaded = await verifyJwtAndLoadUser(token);
          if (loaded?.role === "ADMIN") {
            sandboxUser = loaded;
          }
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
      `SELECT b.*, u.ho_ten AS customer_name, s.ten_goi AS service_name, c.dia_diem AS concept_location
       FROM don_dat_lich b
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       WHERE b.ma_don_dat_lich = ? LIMIT 1`,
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

      const [matchedList] = await pool.query(
        `SELECT b.*, u.ho_ten AS customer_name, s.ten_goi AS service_name, c.dia_diem AS concept_location
         FROM don_dat_lich b
         INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
         INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
         LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
         WHERE b.trang_thai IN ('CHO_XAC_NHAN', 'DA_COC')
           AND REPLACE(LOWER(b.ma_don_dat_lich), '-', '') LIKE ?
         LIMIT 5`,
        [`${cleanTarget}%`]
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

    if (!isSecretValid && sandboxUser && sandboxUser.role !== "ADMIN" && sandboxUser.userId !== booking.ma_nguoi_dung) {
      return res.status(403).json({
        error: "Bạn không có quyền xác nhận thanh toán cho đơn đặt lịch này.",
      });
    }

    if (booking.trang_thai === "DA_COC") {
      return res.json({
        success: true,
        alreadyPaid: true,
        message: "Đơn đặt lịch này đã được xác nhận tiền cọc trước đó.",
        bookingId: booking.ma_don_dat_lich,
        status: booking.trang_thai,
      });
    }

    if (booking.trang_thai !== "CHO_XAC_NHAN") {
      return res.status(400).json({
        error: `Không thể xác nhận cọc: Đơn đang ở trạng thái "${booking.trang_thai}" (chỉ áp dụng cho đơn CHO_XAC_NHAN).`,
      });
    }

    const requiredDeposit = Number(booking.tien_coc);
    if (isNaN(transferAmount) || transferAmount < requiredDeposit) {
      return res.status(400).json({
        error: `Số tiền chuyển khoản (${transferAmount.toLocaleString("vi-VN")} VNĐ) chưa đủ mức cọc tối thiểu (${requiredDeposit.toLocaleString("vi-VN")} VNĐ).`,
      });
    }

    const bookingDateStr = String(booking.ngay_chup).slice(0, 10);
    let alreadyConfirmedConcurrently = false;

    try {
      await withScheduleLock(bookingDateStr, async (conn) => {
        const [freshRows] = await conn.query(
          `SELECT trang_thai, han_giu_cho, tong_tien, tien_coc, so_tien_da_tra
           FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1 FOR UPDATE`,
          [booking.ma_don_dat_lich]
        );
        const fresh = freshRows[0];
        if (!fresh) {
          const notFoundErr = new Error("Đơn đặt lịch không tồn tại.");
          notFoundErr.statusCode = 404;
          throw notFoundErr;
        }
        if (fresh.trang_thai === "DA_COC") {
          alreadyConfirmedConcurrently = true;
          return;
        }
        if (fresh.trang_thai !== "CHO_XAC_NHAN") {
          const stateErr = new Error(
            `Không thể xác nhận cọc: Đơn đang ở trạng thái "${fresh.trang_thai}" (chỉ áp dụng cho đơn CHO_XAC_NHAN).`
          );
          stateErr.statusCode = 400;
          throw stateErr;
        }

        const isExpired = fresh.han_giu_cho && new Date(fresh.han_giu_cho).getTime() <= Date.now();
        if (isExpired) {
          await validateScheduleAvailability(conn, {
            photographerId: booking.ma_nhiep_anh_gia,
            bookingDate: bookingDateStr,
            timeSlot: booking.khung_gio,
            isStudioSession: isStudioLocation(booking.concept_location),
            isCurrentOutdoor: isOutdoorLocation(booking.concept_location),
            excludeBookingId: booking.ma_don_dat_lich,
            forUpdate: true,
          });
        }

        const recordedPaid = Math.min(
          Number(fresh.tong_tien),
          Math.max(Number(fresh.so_tien_da_tra || 0), requiredDeposit, transferAmount)
        );
        const isNowFullyPaid = recordedPaid >= Number(fresh.tong_tien);

        await conn.query(
          `UPDATE don_dat_lich
           SET trang_thai = 'DA_COC',
               trang_thai_coc = CASE WHEN ? = 1 THEN 'DA_QUYET_TOAN' ELSE 'DA_COC' END,
               so_tien_da_tra = ?,
               da_thanh_toan_du = ?,
               thoi_diem_quyet_toan = CASE WHEN ? = 1 THEN NOW() ELSE thoi_diem_quyet_toan END
           WHERE ma_don_dat_lich = ?`,
          [isNowFullyPaid ? 1 : 0, recordedPaid, isNowFullyPaid ? 1 : 0, isNowFullyPaid ? 1 : 0, booking.ma_don_dat_lich]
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
        bookingId: booking.ma_don_dat_lich,
        status: "DA_COC",
      });
    }

    const shortCode = booking.ma_don_dat_lich.slice(0, 8).toUpperCase();
    emitNotification({
      recipientRole: "ADMIN",
      type: "DEPOSIT_PAID",
      title: "Đã nhận tiền cọc tự động",
      message: `Đơn #${shortCode} (${booking.customer_name}) đã chuyển ${requiredDeposit.toLocaleString("vi-VN")} VNĐ qua VietQR.`,
      link: "/admin/bookings",
    });
    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: booking.ma_nguoi_dung,
      type: "DEPOSIT_PAID",
      title: "Thanh toán cọc thành công",
      message: `Hệ thống đã nhận ${requiredDeposit.toLocaleString("vi-VN")} VNĐ cho đơn #${shortCode}. Lịch chụp đã được chốt chính thức!`,
      link: "/tai-khoan?tab=bookings",
    });
    notifyPhotographerByProfileId(booking.ma_nhiep_anh_gia, {
      type: "BOOKING_CONFIRMED",
      title: "Ca chụp đã được chốt cọc",
      message: `Đơn #${shortCode} (${booking.customer_name}) ngày ${bookingDateStr} (${booking.khung_gio}) đã thanh toán cọc thành công.`,
      link: "/photographer",
    });
    recordAuditLog({
      actor: sandboxUser || { fullName: "Webhook Ngân Hàng", role: "SYSTEM" },
      action: "WEBHOOK_DEPOSIT",
      entityType: "BOOKING",
      entityId: booking.ma_don_dat_lich,
      summary: `Webhook xác nhận nhận cọc ${requiredDeposit.toLocaleString("vi-VN")} VNĐ cho đơn #${shortCode}.`,
    });

    return res.json({
      success: true,
      message: `Đã xác nhận thanh toán cọc thành công cho đơn #${shortCode}!`,
      bookingId: booking.ma_don_dat_lich,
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
