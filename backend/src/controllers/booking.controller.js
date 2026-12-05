/**
 * @file backend/src/controllers/booking.controller.js
 * @description RESTful API xử lý Đặt lịch, Kiểm tra slot, Khách tự Hủy/Đổi lịch,
 * Quyết toán 100%, State Machine trạng thái đơn & Đổi thợ ảnh an toàn.
 */

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { pool, withTransaction, withScheduleLock } from "../config/db.js";
import { requestVnpayRefund } from "../utils/vnpay.js";
import { sendStudioEmail, getBookingConfirmationEmail } from "../utils/email/index.js";
import { emitNotification, notifyPhotographerByProfileId, recordAuditLog } from "../utils/realtime.js";
import {
  HOLD_EXPIRATION_MINUTES,
  MAX_STUDIO_CAPACITY,
  TIME_SLOTS_ORDER,
  ACTIVE_BOOKING_CONDITION,
  isValidTimeSlot,
  isValidFutureBookingDate,
  getHoursUntilBooking,
  isAtLeastHoursBeforeBooking,
  getAdjacentTimeSlots,
  isOutdoorLocation,
  isStudioLocation,
  autoCancelExpiredBookings,
  validateScheduleAvailability,
} from "../utils/scheduling.js";

/** Bảng chuyển trạng thái hợp lệ (State Machine) chống nhảy cóc / đảo ngược */
const ALLOWED_BOOKING_TRANSITIONS = {
  CHO_XAC_NHAN: ["DA_COC", "DA_HUY"],
  DA_COC: ["DANG_CHUP", "DA_HUY"],
  DANG_CHUP: ["CHO_DUYET_ANH", "DA_HUY"],
  CHO_DUYET_ANH: ["DANG_RETOUCH", "DA_HUY"],
  DANG_RETOUCH: ["HOAN_THANH", "CHO_DUYET_ANH", "DA_HUY"],
  HOAN_THANH: [],
  DA_HUY: [],
};

/**
 * GET /api/bookings/booked-slots?photographerId=...&date=YYYY-MM-DD&conceptId=...
 */
export async function getBookedTimeSlots(req, res) {
  try {
    const { photographerId, date, conceptId, excludeBookingId } = req.query;
    if (!photographerId || !date) {
      return res.json({ success: true, data: [] });
    }

    await autoCancelExpiredBookings();

    const blockedSlotsSet = new Set();
    let isCustomerConceptOutdoor = false;
    let checkStudioCapacity = true;
    const excludeSql = excludeBookingId ? "AND b.ma_don_dat_lich <> ?" : "";

    if (conceptId) {
      const [cRows] = await pool.query(`SELECT dia_diem FROM chu_de_chup WHERE ma_chu_de_chup = ? LIMIT 1`, [conceptId]);
      if (cRows[0] && isOutdoorLocation(cRows[0].dia_diem)) {
        isCustomerConceptOutdoor = true;
        if (!isStudioLocation(cRows[0].dia_diem)) {
          checkStudioCapacity = false;
        }
      }
    }

    if (checkStudioCapacity) {
      const capParams = excludeBookingId ? [date, excludeBookingId] : [date];
      const [studioBookings] = await pool.query(
        `SELECT b.khung_gio
         FROM don_dat_lich b
         LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
         WHERE b.ngay_chup = ?
           ${excludeSql}
           AND ${ACTIVE_BOOKING_CONDITION}
           AND (b.ma_chu_de_chup IS NULL OR LOWER(c.dia_diem) LIKE '%studio%')`,
        capParams
      );

      const studioSlotCounts = {};
      for (const b of studioBookings) {
        studioSlotCounts[b.khung_gio] = (studioSlotCounts[b.khung_gio] || 0) + 1;
        if (studioSlotCounts[b.khung_gio] >= MAX_STUDIO_CAPACITY) {
          blockedSlotsSet.add(b.khung_gio);
        }
      }
    }

    if (photographerId === "auto") {
      const [allPhotographers] = await pool.query(`SELECT ma_nhiep_anh_gia FROM nhiep_anh_gia`);
      if (allPhotographers.length > 0) {
        const autoParams = excludeBookingId ? [date, excludeBookingId] : [date];
        const [allBookings] = await pool.query(
          `SELECT b.ma_nhiep_anh_gia, b.khung_gio, c.dia_diem
           FROM don_dat_lich b
           LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
           WHERE b.ngay_chup = ? ${excludeSql} AND ${ACTIVE_BOOKING_CONDITION}`,
          autoParams
        );

        const photogBlockedMap = {};
        for (const p of allPhotographers) photogBlockedMap[p.ma_nhiep_anh_gia] = new Set();

        for (const b of allBookings) {
          if (!photogBlockedMap[b.ma_nhiep_anh_gia]) continue;
          photogBlockedMap[b.ma_nhiep_anh_gia].add(b.khung_gio);
          if (isOutdoorLocation(b.dia_diem) || isCustomerConceptOutdoor) {
            const { prevSlot, nextSlot } = getAdjacentTimeSlots(b.khung_gio);
            if (prevSlot) photogBlockedMap[b.ma_nhiep_anh_gia].add(prevSlot);
            if (nextSlot) photogBlockedMap[b.ma_nhiep_anh_gia].add(nextSlot);
          }
        }

        const [onLeaveRows] = await pool.query(
          `SELECT ma_nhiep_anh_gia FROM lich_nghi_phep WHERE ngay_nghi = ?`,
          [date]
        );
        for (const l of onLeaveRows) {
          if (photogBlockedMap[l.ma_nhiep_anh_gia]) {
            for (const slot of TIME_SLOTS_ORDER) photogBlockedMap[l.ma_nhiep_anh_gia].add(slot);
          }
        }

        for (const slot of TIME_SLOTS_ORDER) {
          const busyPhotogCount = allPhotographers.filter((p) => photogBlockedMap[p.ma_nhiep_anh_gia]?.has(slot)).length;
          if (busyPhotogCount >= allPhotographers.length) {
            blockedSlotsSet.add(slot);
          }
        }
      }
    } else {
      const [leaveRows] = await pool.query(
        `SELECT ma_lich_nghi_phep FROM lich_nghi_phep WHERE ma_nhiep_anh_gia = ? AND ngay_nghi = ? LIMIT 1`,
        [photographerId, date]
      );
      if (leaveRows.length > 0) {
        return res.json({ success: true, data: [...TIME_SLOTS_ORDER] });
      }

      const busyParams = excludeBookingId ? [date, photographerId, excludeBookingId] : [date, photographerId];
      const [busyBookings] = await pool.query(
        `SELECT b.khung_gio, c.dia_diem
         FROM don_dat_lich b
         LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
         WHERE b.ngay_chup = ? AND b.ma_nhiep_anh_gia = ? ${excludeSql} AND ${ACTIVE_BOOKING_CONDITION}`,
        busyParams
      );

      for (const b of busyBookings) {
        blockedSlotsSet.add(b.khung_gio);
        if (isOutdoorLocation(b.dia_diem) || isCustomerConceptOutdoor) {
          const { prevSlot, nextSlot } = getAdjacentTimeSlots(b.khung_gio);
          if (prevSlot) blockedSlotsSet.add(prevSlot);
          if (nextSlot) blockedSlotsSet.add(nextSlot);
        }
      }
    }

    return res.json({ success: true, data: Array.from(blockedSlotsSet) });
  } catch (error) {
    console.error("Lỗi getBookedTimeSlots:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi kiểm tra khung giờ trống." });
  }
}

/**
 * POST /api/bookings
 */
export async function createBooking(req, res) {
  try {
    await autoCancelExpiredBookings();

    const {
      serviceId,
      conceptId,
      photographerId,
      bookingDate,
      timeSlot,
      clientNote,
      paymentMethod,
      policyAccepted,
      creditBookingId,
    } = req.body;
    const session = req.user;

    if (!serviceId || !photographerId || !bookingDate || !timeSlot) {
      return res.status(400).json({ success: false, error: "Thiếu thông tin đặt lịch bắt buộc." });
    }
    if (session.role === "CUSTOMER" && policyAccepted !== true) {
      return res.status(400).json({
        success: false,
        error: "Vui lòng xác nhận đồng ý với Chính sách đặt cọc và hủy/đổi lịch của Bơ Studio trước khi đặt lịch.",
      });
    }

    // Lỗ hổng #6: Validate ngày chụp >= ngày mai & khung giờ nằm trong danh sách chuẩn
    if (!isValidFutureBookingDate(bookingDate)) {
      return res.status(400).json({
        success: false,
        error: "Ngày chụp không hợp lệ. Vui lòng đặt lịch trước ít nhất 1 ngày (từ ngày mai trở đi).",
      });
    }
    if (!isValidTimeSlot(timeSlot)) {
      return res.status(400).json({
        success: false,
        error: "Khung giờ chụp không hợp lệ. Vui lòng chọn một trong các khung giờ chuẩn của Studio.",
      });
    }

    const [serviceRows] = await pool.query(`SELECT * FROM goi_dich_vu WHERE ma_goi_dich_vu = ? LIMIT 1`, [serviceId]);
    const service = serviceRows[0];
    if (!service) {
      return res.status(404).json({ success: false, error: "Gói dịch vụ đã chọn không tồn tại trong hệ thống." });
    }

    let calculatedTotal = Number(service.gia_co_ban);
    let isStudioSession = true;
    let isCurrentOutdoor = false;
    let selectedConcept = null;

    if (conceptId) {
      const [cRows] = await pool.query(
        `SELECT * FROM chu_de_chup WHERE ma_chu_de_chup = ? AND ma_goi_dich_vu = ? LIMIT 1`,
        [conceptId, serviceId]
      );
      selectedConcept = cRows[0];
      if (!selectedConcept) {
        return res.status(400).json({ success: false, error: "Concept đã chọn không thuộc gói dịch vụ này." });
      }
      calculatedTotal += Number(selectedConcept.phu_thu);
      isCurrentOutdoor = isOutdoorLocation(selectedConcept.dia_diem);
      isStudioSession = isStudioLocation(selectedConcept.dia_diem);
    }

    const calculatedDeposit = Math.round(calculatedTotal * 0.3);
    const expiresAt = new Date(Date.now() + HOLD_EXPIRATION_MINUTES * 60 * 1000);
    const { prevSlot, nextSlot } = getAdjacentTimeSlots(timeSlot);
    const adjacentSlots = [prevSlot, nextSlot].filter(Boolean);

    let assignedPhotographerId = photographerId;
    const bookingId = uuidv4();
    const albumId = uuidv4();
    let appliedCreditAmount = 0;
    let appliedCreditSourceId = null;
    let initialBookingStatus = "CHO_XAC_NHAN";
    let initialDepositStatus = "CHUA_COC";
    let initialIsFullyPaid = 0;
    let effectiveExpiresAt = expiresAt;
    let amountDueNow = calculatedDeposit;

    await withScheduleLock(bookingDate, async (conn) => {
      if (assignedPhotographerId === "auto" || !assignedPhotographerId) {
        const [allPhotographers] = await conn.query(`SELECT ma_nhiep_anh_gia FROM nhiep_anh_gia FOR UPDATE`);
        if (allPhotographers.length === 0) {
          const emptyErr = new Error("Hệ thống hiện chưa có thợ ảnh nào khả dụng.");
          emptyErr.statusCode = 400;
          throw emptyErr;
        }

        const [busyBookings] = await conn.query(
          `SELECT b.ma_nhiep_anh_gia FROM don_dat_lich b
           WHERE b.ngay_chup = ? AND b.khung_gio = ? AND ${ACTIVE_BOOKING_CONDITION} FOR UPDATE`,
          [bookingDate, timeSlot]
        );
        const busySet = new Set(busyBookings.map((b) => b.ma_nhiep_anh_gia));

        if (adjacentSlots.length > 0) {
          const placeholders = adjacentSlots.map(() => "?").join(",");
          const [adjRows] = await conn.query(
            `SELECT b.ma_nhiep_anh_gia, c.dia_diem
             FROM don_dat_lich b
             LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
             WHERE b.ngay_chup = ? AND b.khung_gio IN (${placeholders}) AND ${ACTIVE_BOOKING_CONDITION} FOR UPDATE`,
            [bookingDate, ...adjacentSlots]
          );
          for (const adj of adjRows) {
            if (isCurrentOutdoor || isOutdoorLocation(adj.dia_diem)) busySet.add(adj.ma_nhiep_anh_gia);
          }
        }

        const [onLeaveRows] = await conn.query(
          `SELECT ma_nhiep_anh_gia FROM lich_nghi_phep WHERE ngay_nghi = ? FOR UPDATE`,
          [bookingDate]
        );
        for (const l of onLeaveRows) busySet.add(l.ma_nhiep_anh_gia);

        const freePhotographer = allPhotographers.find((p) => !busySet.has(p.ma_nhiep_anh_gia));
        if (!freePhotographer) {
          const noFreeErr = new Error(
            "Tất cả thợ ảnh của studio đều đã kín lịch, đang nghỉ phép hoặc bận di chuyển ngoại cảnh vào khung giờ này. Vui lòng chọn khung giờ khác."
          );
          noFreeErr.code = "NO_FREE_PHOTOGRAPHER";
          throw noFreeErr;
        }
        assignedPhotographerId = freePhotographer.ma_nhiep_anh_gia;
      }

      await validateScheduleAvailability(conn, {
        photographerId: assignedPhotographerId,
        bookingDate,
        timeSlot,
        isStudioSession,
        isCurrentOutdoor,
        forUpdate: true,
      });

      // Cấn trừ tiền cọc bảo lưu (Booking Credit Redemption) an toàn trong cùng transaction với khóa FOR UPDATE
      if (creditBookingId) {
        const [creditRows] = await conn.query(
          `SELECT ma_don_dat_lich, ma_nguoi_dung, trang_thai, trang_thai_coc, tien_coc, so_tien_da_tra, han_bao_luu, ghi_chu_khach
           FROM don_dat_lich
           WHERE ma_don_dat_lich = ? AND ma_nguoi_dung = ?
           LIMIT 1 FOR UPDATE`,
          [creditBookingId, session.userId]
        );
        const creditSrc = creditRows[0];
        if (!creditSrc) {
          const err = new Error("Không tìm thấy khoản cọc bảo lưu hợp lệ thuộc tài khoản của bạn.");
          err.statusCode = 400;
          throw err;
        }
        if (creditSrc.trang_thai !== "DA_HUY" || creditSrc.trang_thai_coc !== "BAO_LUU") {
          const err = new Error("Khoản cọc bảo lưu này đã được sử dụng hoặc không còn khả dụng.");
          err.statusCode = 409;
          throw err;
        }
        const todayVN = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const expiryStr = creditSrc.han_bao_luu
          ? creditSrc.han_bao_luu instanceof Date
            ? `${creditSrc.han_bao_luu.getFullYear()}-${String(creditSrc.han_bao_luu.getMonth() + 1).padStart(2, "0")}-${String(creditSrc.han_bao_luu.getDate()).padStart(2, "0")}`
            : String(creditSrc.han_bao_luu).slice(0, 10)
          : null;
        if (expiryStr && expiryStr < todayVN) {
          await conn.query(
            `UPDATE don_dat_lich SET trang_thai_coc = 'HET_HAN_BAO_LUU' WHERE ma_don_dat_lich = ?`,
            [creditBookingId]
          );
          const err = new Error(`Khoản cọc bảo lưu từ đơn #${creditBookingId.slice(0, 8).toUpperCase()} đã hết hạn vào ngày ${expiryStr}.`);
          err.statusCode = 400;
          throw err;
        }

        const availableCredit = Number(creditSrc.so_tien_da_tra > 0 ? creditSrc.so_tien_da_tra : creditSrc.tien_coc || 0);
        if (availableCredit <= 0) {
          const err = new Error("Giá trị cọc bảo lưu không hợp lệ.");
          err.statusCode = 400;
          throw err;
        }

        appliedCreditSourceId = creditSrc.ma_don_dat_lich;
        appliedCreditAmount = Math.min(availableCredit, calculatedTotal);

        if (appliedCreditAmount >= calculatedDeposit) {
          // Trường hợp 1: Cọc bảo lưu ĐỦ hoặc LỚN HƠN cọc 30% đơn mới -> Chốt DA_COC ngay (0 VNĐ qua VNPay)
          initialBookingStatus = "DA_COC";
          initialIsFullyPaid = appliedCreditAmount >= calculatedTotal ? 1 : 0;
          initialDepositStatus = initialIsFullyPaid ? "DA_QUYET_TOAN" : "DA_COC";
          effectiveExpiresAt = null;
          amountDueNow = 0;
        } else {
          // Trường hợp 2: Cọc bảo lưu NHỎ HƠN cọc đơn mới -> Chờ thanh toán bù phần chênh lệch qua VNPay
          initialBookingStatus = "CHO_XAC_NHAN";
          initialDepositStatus = "CHUA_COC";
          initialIsFullyPaid = 0;
          effectiveExpiresAt = expiresAt;
          amountDueNow = Math.max(0, calculatedDeposit - appliedCreditAmount);
        }

        const srcNote = `${creditSrc.ghi_chu_khach || ""}\n[Đã chuyển cọc bảo lưu (${appliedCreditAmount.toLocaleString("vi-VN")} VNĐ) sang đơn mới #${bookingId.slice(0, 8).toUpperCase()}]`.trim();
        await conn.query(
          `UPDATE don_dat_lich
           SET trang_thai_coc = 'DA_SU_DUNG_BAO_LUU', ghi_chu_khach = ?
           WHERE ma_don_dat_lich = ?`,
          [srcNote, appliedCreditSourceId]
        );
      }

      const finalClientNote = [
        clientNote ? String(clientNote).trim() : "",
        appliedCreditSourceId
          ? `[Áp dụng cọc bảo lưu ${appliedCreditAmount.toLocaleString("vi-VN")} VNĐ từ đơn cũ #${appliedCreditSourceId.slice(0, 8).toUpperCase()}]`
          : "",
      ]
        .filter(Boolean)
        .join("\n") || null;

      await conn.query(
        `INSERT INTO don_dat_lich (ma_don_dat_lich, ma_nguoi_dung, ma_goi_dich_vu, ma_chu_de_chup, ma_nhiep_anh_gia, ngay_chup, khung_gio, tong_tien, tien_coc, so_tien_da_tra, da_thanh_toan_du, thoi_diem_quyet_toan, phuong_thuc_thanh_toan, trang_thai, trang_thai_coc, ma_don_bao_luu_nguon, da_dong_y_chinh_sach, ghi_chu_khach, han_giu_cho)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          bookingId,
          session.userId,
          serviceId,
          conceptId || null,
          assignedPhotographerId,
          bookingDate,
          timeSlot,
          calculatedTotal,
          calculatedDeposit,
          appliedCreditAmount,
          initialIsFullyPaid,
          initialIsFullyPaid ? new Date() : null,
          paymentMethod || "VNPAY",
          initialBookingStatus,
          initialDepositStatus,
          appliedCreditSourceId,
          finalClientNote,
          effectiveExpiresAt,
        ]
      );

      await conn.query(
        `INSERT INTO bo_anh (ma_bo_anh, ma_don_dat_lich, tieu_de, trang_thai) VALUES (?, ?, ?, 'CHO_KHACH_DUYET')`,
        [albumId, bookingId, `Bộ ảnh ${service.ten_goi} — ${session.fullName}`]
      );
    });

    try {
      const [pRows] = await pool.query(`SELECT ho_ten FROM nhiep_anh_gia WHERE ma_nhiep_anh_gia = ? LIMIT 1`, [
        assignedPhotographerId,
      ]);

      sendStudioEmail({
        to: session.email,
        subject: `[Bơ Studio] Xác nhận đặt lịch chụp thành công #${bookingId.replace(/-/g, "").slice(0, 8).toUpperCase()}`,
        html: getBookingConfirmationEmail({
          customerName: session.fullName,
          bookingId,
          serviceName: service.ten_goi,
          conceptName: selectedConcept?.ten_chu_de || null,
          photographerName: pRows[0]?.ho_ten || "Bơ Studio",
          bookingDate,
          timeSlot,
          totalPrice: calculatedTotal,
          depositAmount: calculatedDeposit,
          isDeposited: initialBookingStatus === "DA_COC",
        }),
      }).catch((err) => console.warn("[Email Notice] Lỗi gửi email đặt lịch:", err?.message));
    } catch (mailErr) {
      console.warn("[Email Notice] Lỗi chuẩn bị email đặt lịch:", mailErr?.message);
    }

    emitNotification({
      recipientRole: "ADMIN",
      type: "NEW_BOOKING",
      title: "Đơn đặt lịch chụp mới",
      message: `${session.fullName} vừa đặt gói ${service.ten_goi} ngày ${bookingDate} (${timeSlot}).`,
      link: "/admin/bookings",
    });
    notifyPhotographerByProfileId(assignedPhotographerId, {
      type: "NEW_ASSIGNED_BOOKING",
      title: "Ca chụp mới được phân công",
      message: `Khách ${session.fullName} vừa đặt gói ${service.ten_goi} ngày ${bookingDate} (${timeSlot}) — đang chờ xác nhận cọc.`,
      link: "/photographer",
    });
    recordAuditLog({
      actor: session,
      action: "CREATE_BOOKING",
      entityType: "BOOKING",
      entityId: bookingId,
      summary: `Đặt lịch mới gói ${service.ten_goi} ngày ${bookingDate} (${timeSlot}), tổng ${calculatedTotal.toLocaleString("vi-VN")} VNĐ.`,
    });

    return res.status(201).json({
      success: true,
      bookingId,
      status: initialBookingStatus,
      depositStatus: initialDepositStatus,
      depositAmount: calculatedDeposit,
      creditApplied: appliedCreditAmount,
      amountDueNow,
      depositCoveredByCredit: initialBookingStatus === "DA_COC",
      expiresAt: effectiveExpiresAt ? effectiveExpiresAt.toISOString() : null,
    });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    if (
      [
        "PHOTOGRAPHER_ON_LEAVE",
        "STUDIO_CAPACITY_FULL",
        "SLOT_CONFLICT",
        "OUTDOOR_BUFFER_CONFLICT",
        "NO_FREE_PHOTOGRAPHER",
        "SCHEDULE_LOCK_TIMEOUT",
      ].includes(error?.code)
    ) {
      return res.status(409).json({ success: false, error: error.message });
    }
    console.error("Lỗi createBooking:", error);
    return res.status(500).json({ success: false, error: "Có lỗi xảy ra trong quá trình đặt lịch. Vui lòng thử lại sau." });
  }
}

/**
 * GET /api/bookings/my
 */
/**
 * GET /api/bookings/my-credits
 * Trả về danh sách các khoản cọc đang bảo lưu (BAO_LUU) còn hạn sử dụng của khách hàng hiện tại.
 */
export async function getMyBookingCredits(req, res) {
  try {
    await autoCancelExpiredBookings();

    const [rows] = await pool.query(
      `SELECT b.ma_don_dat_lich, b.ngay_chup, b.tien_coc, b.so_tien_da_tra, b.han_bao_luu, b.ngay_cap_nhat,
              s.ten_goi AS service_name
       FROM don_dat_lich b
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       WHERE b.ma_nguoi_dung = ?
         AND b.trang_thai = 'DA_HUY'
         AND b.trang_thai_coc = 'BAO_LUU'
         AND (b.han_bao_luu IS NULL OR b.han_bao_luu >= CURDATE())
       ORDER BY b.han_bao_luu ASC, b.ngay_cap_nhat DESC`,
      [req.user.userId]
    );

    const data = rows.map((r) => {
      const creditAmount = Number(r.so_tien_da_tra > 0 ? r.so_tien_da_tra : r.tien_coc || 0);
      const expiryStr = r.han_bao_luu
        ? r.han_bao_luu instanceof Date
          ? `${r.han_bao_luu.getFullYear()}-${String(r.han_bao_luu.getMonth() + 1).padStart(2, "0")}-${String(r.han_bao_luu.getDate()).padStart(2, "0")}`
          : String(r.han_bao_luu).slice(0, 10)
        : null;
      return {
        bookingId: r.ma_don_dat_lich,
        shortCode: r.ma_don_dat_lich.slice(0, 8).toUpperCase(),
        serviceName: r.service_name,
        originalBookingDate: r.ngay_chup,
        creditAmount,
        creditExpiresAt: expiryStr,
      };
    });

    const totalCredit = data.reduce((sum, item) => sum + item.creditAmount, 0);
    return res.json({ success: true, data, totalCredit });
  } catch (error) {
    console.error("Lỗi getMyBookingCredits:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy số dư cọc bảo lưu." });
  }
}

export async function getMyBookings(req, res) {
  try {
    await autoCancelExpiredBookings();

    const [rows] = await pool.query(
      `SELECT b.*,
        s.ten_goi AS service_name, s.thoi_luong AS service_duration,
        c.ten_chu_de AS concept_name, c.anh_minh_hoa AS concept_image_url, c.dia_diem AS concept_location,
        p.ho_ten AS photographer_name, p.anh_dai_dien AS photographer_avatar_url, p.so_truong AS photographer_specialty,
        a.ma_bo_anh AS album_id, a.trang_thai AS album_status,
        (SELECT COUNT(*) FROM anh_trong_bo ph WHERE ph.ma_bo_anh = a.ma_bo_anh) AS album_photos_count,
        r.ma_danh_gia AS review_id, r.diem_dich_vu, r.diem_nhiep_anh_gia, r.nhan_xet AS review_comment, r.ngay_tao AS review_created_at
       FROM don_dat_lich b
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       INNER JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = b.ma_nhiep_anh_gia
       LEFT JOIN bo_anh a ON a.ma_don_dat_lich = b.ma_don_dat_lich
       LEFT JOIN danh_gia r ON r.ma_don_dat_lich = b.ma_don_dat_lich
       WHERE b.ma_nguoi_dung = ?
       ORDER BY b.ngay_chup DESC, b.ngay_tao DESC`,
      [req.user.userId]
    );

    const data = rows.map((b) => {
      const totalPrice = Number(b.tong_tien);
      const depositAmount = Number(b.tien_coc);
      const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(b.trang_thai);
      const paidAmount = Number(
        b.so_tien_da_tra > 0 ? b.so_tien_da_tra : b.da_thanh_toan_du ? totalPrice : isDeposited ? depositAmount : 0
      );
      const remainingAmount = Math.max(0, totalPrice - paidAmount);

      return {
        id: b.ma_don_dat_lich,
        bookingDate: b.ngay_chup,
        timeSlot: b.khung_gio,
        totalPrice,
        depositAmount,
        paidAmount,
        remainingAmount,
        isFullyPaid: Boolean(b.da_thanh_toan_du) && remainingAmount === 0,
        finalPaidAt: b.thoi_diem_quyet_toan || null,
        paymentMethod: b.phuong_thuc_thanh_toan,
        status: b.trang_thai,
        depositStatus: b.trang_thai_coc || (isDeposited ? "DA_COC" : "CHUA_COC"),
        creditSourceBookingId: b.ma_don_bao_luu_nguon || null,
        cancelReason: b.nguyen_nhan_huy || null,
        refundAmount: Number(b.so_tien_hoan || 0),
        creditExpiresAt: b.han_bao_luu ? String(b.han_bao_luu).slice(0, 10) : null,
        cancelReviewStatus: b.trang_thai_duyet_huy || "KHONG_CAN",
        policyAccepted: Boolean(b.da_dong_y_chinh_sach ?? true),
        clientNote: b.ghi_chu_khach,
        expiresAt: b.han_giu_cho,
        createdAt: b.ngay_tao,
        service: { id: b.ma_goi_dich_vu, name: b.service_name, duration: b.service_duration },
        concept: b.ma_chu_de_chup
          ? { id: b.ma_chu_de_chup, name: b.concept_name, imageUrl: b.concept_image_url, location: b.concept_location }
          : null,
        photographer: {
          id: b.ma_nhiep_anh_gia,
          fullName: b.photographer_name,
          avatarUrl: b.photographer_avatar_url,
          specialty: b.photographer_specialty,
        },
        album: b.album_id
          ? { id: b.album_id, status: b.album_status, photosCount: Number(b.album_photos_count || 0) }
          : null,
        review: b.review_id
          ? {
              id: b.review_id,
              serviceRating: Number(b.diem_dich_vu),
              photographerRating: Number(b.diem_nhiep_anh_gia),
              comment: b.review_comment,
              createdAt: b.review_created_at,
            }
          : null,
      };
    });

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getMyBookings:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy danh sách lịch chụp." });
  }
}

/**
 * PATCH /api/bookings/:id/cancel (Lỗ hổng #8: Khách tự hủy đơn đặt lịch của mình)
 */
/** Helper tính ngày YYYY-MM-DD sau N ngày (giờ VN UTC+7) dùng cho hạn bảo lưu cọc */
function addDaysDateVN(days = 30) {
  const vnMs = Date.now() + 7 * 60 * 60 * 1000 + days * 24 * 60 * 60 * 1000;
  return new Date(vnMs).toISOString().slice(0, 10);
}

/**
 * PATCH /api/bookings/:id/cancel
 * Phân nhánh xử lý hủy lịch tách biệt trạng thái lịch chụp (giải phóng ngay) & dòng tiền (hoàn/bảo lưu/mất cọc/chờ duyệt ngoại lệ).
 */
export async function cancelMyBooking(req, res) {
  try {
    await autoCancelExpiredBookings();
    const { id } = req.params;
    const { reason, resolutionPreference = "REFUND", isForceMajeure = false } = req.body || {};

    const cleanReason = String(reason || "").trim().slice(0, 500);
    const shortCode = id.slice(0, 8).toUpperCase();
    const preferCredit = String(resolutionPreference).toUpperCase() === "CREDIT";
    const forceMajeure = Boolean(isForceMajeure);

    const txResult = await withTransaction(async (conn) => {
      const [rows] = await conn.query(`SELECT * FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1 FOR UPDATE`, [id]);
      const booking = rows[0];
      if (!booking) {
        const err = new Error("Không tìm thấy đơn đặt lịch.");
        err.statusCode = 404;
        throw err;
      }

      if (booking.ma_nguoi_dung !== req.user.userId && req.user.role !== "ADMIN") {
        const err = new Error("Bạn không có quyền hủy đơn đặt lịch này.");
        err.statusCode = 403;
        throw err;
      }

      if (!["CHO_XAC_NHAN", "DA_COC"].includes(booking.trang_thai)) {
        const err = new Error(
          `Không thể tự hủy đơn khi đang ở trạng thái "${booking.trang_thai}". Vui lòng liên hệ Studio để hỗ trợ.`
        );
        err.statusCode = 400;
        throw err;
      }

      // Trường hợp 1: Đơn đang chờ cọc (chưa chuyển tiền) -> Hủy nguyên tử & hoàn trả cọc bảo lưu nếu có gắn
      if (booking.trang_thai === "CHO_XAC_NHAN") {
        const updatedNote = `${booking.ghi_chu_khach || ""}\n[Khách tự hủy đơn chờ cọc]: ${cleanReason || "Khách đặt nhầm / đổi ý"}`.trim();
        const [updRes] = await conn.query(
          `UPDATE don_dat_lich
           SET trang_thai = 'DA_HUY',
               trang_thai_coc = 'CHUA_COC',
               so_tien_da_tra = 0,
               nguyen_nhan_huy = 'KHACH_HUY',
               so_tien_hoan = 0,
               han_bao_luu = NULL,
               trang_thai_duyet_huy = 'KHONG_CAN',
               ghi_chu_khach = ?
           WHERE ma_don_dat_lich = ? AND trang_thai = 'CHO_XAC_NHAN'`,
          [updatedNote, id]
        );

        if (updRes.affectedRows === 1 && booking.ma_don_bao_luu_nguon) {
          await conn.query(
            `UPDATE don_dat_lich
             SET trang_thai_coc = CASE
               WHEN han_bao_luu IS NULL OR han_bao_luu >= CURDATE() THEN 'BAO_LUU'
               ELSE 'HET_HAN_BAO_LUU'
             END
             WHERE ma_don_dat_lich = ? AND trang_thai_coc = 'DA_SU_DUNG_BAO_LUU'`,
            [booking.ma_don_bao_luu_nguon]
          );
        }

        return {
          mode: "HOLD",
          booking,
          message: "Đã hủy đơn tạm giữ chỗ và giải phóng khung giờ thành công!",
          data: {
            status: "DA_HUY",
            depositStatus: "CHUA_COC",
            refundAmount: 0,
            creditExpiresAt: null,
            cancelReviewStatus: "KHONG_CAN",
          },
        };
      }

      // Trường hợp 2: Đơn đã đặt cọc (DA_COC) -> Phân nhánh theo mốc thời gian, ngoại lệ & chống Arbitrage cọc bảo lưu
      const paidAmount = Number(booking.so_tien_da_tra > 0 ? booking.so_tien_da_tra : booking.tien_coc || 0);
      const hoursLeft = getHoursUntilBooking(booking.ngay_chup, booking.khung_gio);

      // Kiểm tra nguồn tiền cọc bảo lưu gốc để chống Arbitrage (không cho quy đổi BAO_LUU thành tiền mặt hoặc gia hạn vô hạn)
      let originalCreditExpiry = null;
      let fundedByCreditAmount = 0;
      if (booking.ma_don_bao_luu_nguon) {
        const [srcRows] = await conn.query(
          `SELECT tien_coc, so_tien_da_tra, han_bao_luu FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1`,
          [booking.ma_don_bao_luu_nguon]
        );
        if (srcRows[0]) {
          fundedByCreditAmount = Math.min(
            paidAmount,
            Number(srcRows[0].so_tien_da_tra > 0 ? srcRows[0].so_tien_da_tra : srcRows[0].tien_coc || 0)
          );
          if (srcRows[0].han_bao_luu) {
            originalCreditExpiry =
              srcRows[0].han_bao_luu instanceof Date
                ? `${srcRows[0].han_bao_luu.getFullYear()}-${String(srcRows[0].han_bao_luu.getMonth() + 1).padStart(2, "0")}-${String(srcRows[0].han_bao_luu.getDate()).padStart(2, "0")}`
                : String(srcRows[0].han_bao_luu).slice(0, 10);
          }
        }
      }
      const newCashPaid = Math.max(0, paidAmount - fundedByCreditAmount);

      let nextDepositStatus = "MAT_COC";
      let nextCancelReason = "KHACH_HUY";
      let nextRefundAmount = 0;
      let nextCreditExpiresAt = null;
      let nextReviewStatus = "KHONG_CAN";
      let policyNote = "";
      let customerMessage = "";

      if (forceMajeure) {
        if (!cleanReason || cleanReason.length < 10) {
          const err = new Error(
            "Vui lòng mô tả rõ lý do bất khả kháng / minh chứng (tối thiểu 10 ký tự) để Quản trị viên xem xét phê duyệt."
          );
          err.statusCode = 400;
          throw err;
        }
        nextDepositStatus = "DA_COC";
        nextCancelReason = "BAT_KHA_KHANG";
        nextRefundAmount = 0;
        nextReviewStatus = "CHO_DUYET_NGOAI_LE";
        policyNote = `[Hủy do bất khả kháng - Chờ Admin duyệt ngoại lệ (còn ${Math.max(0, Math.round(hoursLeft))}h)]: ${cleanReason}`;
        customerMessage =
          "Đã hủy và giải phóng khung giờ thành công. Yêu cầu ngoại lệ bất khả kháng của bạn đã được chuyển tới Quản trị viên để xem xét bảo lưu hoặc hoàn 100% tiền cọc.";
      } else if (hoursLeft >= 72) {
        if (preferCredit || (fundedByCreditAmount > 0 && newCashPaid <= 0)) {
          nextDepositStatus = "BAO_LUU";
          nextCreditExpiresAt = originalCreditExpiry || addDaysDateVN(30);
          policyNote =
            fundedByCreditAmount > 0 && !preferCredit
              ? `[Hủy sớm >= 72h đơn dùng cọc bảo lưu -> Giữ nguyên bảo lưu (${paidAmount.toLocaleString("vi-VN")} VNĐ) theo hạn gốc ${nextCreditExpiresAt}, không quy đổi tiền mặt]: ${cleanReason || "Không ghi lý do"}`
              : `[Khách hủy sớm >= 72h -> Bảo lưu 100% cọc (${paidAmount.toLocaleString("vi-VN")} VNĐ) đến ${nextCreditExpiresAt}]: ${cleanReason || "Không ghi lý do"}`;
          customerMessage =
            fundedByCreditAmount > 0 && !preferCredit
              ? `Đã hủy lịch chụp. Do khoản cọc xuất phát từ tiền bảo lưu cũ nên hệ thống tiếp tục bảo lưu ${paidAmount.toLocaleString("vi-VN")} VNĐ theo đúng hạn gốc ${nextCreditExpiresAt} (không quy đổi tiền mặt).`
              : `Đã hủy lịch chụp và bảo lưu 100% tiền cọc (${paidAmount.toLocaleString("vi-VN")} VNĐ) đến hết ngày ${nextCreditExpiresAt}.`;
        } else {
          nextDepositStatus = "CHO_HOAN_TIEN";
          nextRefundAmount = fundedByCreditAmount > 0 ? newCashPaid : paidAmount;
          policyNote = `[Khách hủy sớm >= 72h -> Chờ hoàn ${nextRefundAmount.toLocaleString("vi-VN")} VNĐ]: ${cleanReason || "Không ghi lý do"}`;
          customerMessage = `Đã hủy lịch chụp thành công. Yêu cầu hoàn ${nextRefundAmount.toLocaleString("vi-VN")} VNĐ đã được ghi nhận vào hàng đợi chuyển khoản của Studio.`;
        }
      } else if (hoursLeft >= 24) {
        if (preferCredit || (fundedByCreditAmount > 0 && newCashPaid <= 0)) {
          nextDepositStatus = "BAO_LUU";
          nextCreditExpiresAt = originalCreditExpiry || addDaysDateVN(30);
          policyNote = `[Khách hủy cận giờ 24–72h -> Bảo lưu 100% cọc (${paidAmount.toLocaleString("vi-VN")} VNĐ) đến ${nextCreditExpiresAt}]: ${cleanReason || "Không ghi lý do"}`;
          customerMessage = `Đã hủy lịch chụp và bảo lưu nguyên 100% tiền cọc (${paidAmount.toLocaleString("vi-VN")} VNĐ) đến hết ngày ${nextCreditExpiresAt}.`;
        } else {
          nextDepositStatus = "CHO_HOAN_TIEN";
          const refundableBase = fundedByCreditAmount > 0 ? newCashPaid : paidAmount;
          nextRefundAmount = Math.round(refundableBase * 0.5);
          policyNote = `[Khách hủy cận giờ 24–72h -> Chờ hoàn 50% phần thanh toán mới (${nextRefundAmount.toLocaleString("vi-VN")} VNĐ)]: ${cleanReason || "Không ghi lý do"}`;
          customerMessage = `Đã hủy lịch chụp thành công. Theo chính sách hủy trong khoảng 24–72 giờ, Studio sẽ hoàn ${nextRefundAmount.toLocaleString("vi-VN")} VNĐ vào tài khoản của bạn.`;
        }
      } else {
        nextDepositStatus = "MAT_COC";
        nextRefundAmount = 0;
        policyNote = `[Khách hủy sát giờ < 24h -> Mất 100% cọc (${paidAmount.toLocaleString("vi-VN")} VNĐ)]: ${cleanReason || "Không ghi lý do"}`;
        customerMessage =
          "Đã hủy lịch chụp và giải phóng khung giờ. Do hủy dưới 24 giờ trước ca chụp, khoản tiền cọc không được hoàn lại theo chính sách của Bơ Studio.";
      }

      const updatedNote = `${booking.ghi_chu_khach || ""}\n${policyNote}`.trim();

      await conn.query(
        `UPDATE don_dat_lich
         SET trang_thai = 'DA_HUY',
             trang_thai_coc = ?,
             nguyen_nhan_huy = ?,
             so_tien_hoan = ?,
             han_bao_luu = ?,
             trang_thai_duyet_huy = ?,
             ghi_chu_khach = ?
         WHERE ma_don_dat_lich = ? AND trang_thai = 'DA_COC'`,
        [nextDepositStatus, nextCancelReason, nextRefundAmount, nextCreditExpiresAt, nextReviewStatus, updatedNote, id]
      );

      return {
        mode: "DEPOSITED",
        booking,
        hoursLeft,
        message: customerMessage,
        data: {
          status: "DA_HUY",
          depositStatus: nextDepositStatus,
          cancelReason: nextCancelReason,
          refundAmount: nextRefundAmount,
          creditExpiresAt: nextCreditExpiresAt,
          cancelReviewStatus: nextReviewStatus,
        },
      };
    });

    const { booking } = txResult;
    if (txResult.mode === "HOLD") {
      emitNotification({
        recipientRole: "ADMIN",
        type: "BOOKING_CANCELLED",
        title: "Khách hủy đơn chờ cọc",
        message: `${req.user.fullName} đã hủy đơn chờ cọc #${shortCode} (${cleanReason || "Không ghi lý do"}).`,
        link: "/admin/bookings",
      });
      notifyPhotographerByProfileId(booking.ma_nhiep_anh_gia, {
        type: "BOOKING_CANCELLED",
        title: "Khách hủy ca chụp chờ cọc",
        message: `Đơn #${shortCode} ngày ${String(booking.ngay_chup).slice(0, 10)} (${booking.khung_gio}) đã được giải phóng.`,
        link: "/photographer",
      });
      recordAuditLog({
        actor: req.user,
        action: "CANCEL_BOOKING",
        entityType: "BOOKING",
        entityId: id,
        summary: `Hủy đơn chờ cọc #${shortCode} (chưa phát sinh dòng tiền).`,
      });
    } else {
      const { depositStatus, refundAmount } = txResult.data;
      emitNotification({
        recipientRole: "ADMIN",
        type: forceMajeure ? "CANCELLATION_EXCEPTION" : "BOOKING_CANCELLED",
        title: forceMajeure ? "Có yêu cầu duyệt ngoại lệ hủy lịch!" : "Khách hàng vừa tự hủy lịch đã cọc",
        message: forceMajeure
          ? `${req.user.fullName} hủy đơn #${shortCode} do bất khả kháng (${cleanReason}). Vui lòng vào duyệt hoàn/bảo lưu cọc.`
          : `${req.user.fullName} đã hủy đơn #${shortCode} — Dòng tiền: ${depositStatus}${refundAmount > 0 ? ` (Chờ hoàn ${refundAmount.toLocaleString("vi-VN")} VNĐ)` : ""}.`,
        link: "/admin/bookings",
      });
      notifyPhotographerByProfileId(booking.ma_nhiep_anh_gia, {
        type: "BOOKING_CANCELLED",
        title: "Khách hàng vừa hủy ca chụp",
        message: `Đơn #${shortCode} ngày ${String(booking.ngay_chup).slice(0, 10)} (${booking.khung_gio}) đã bị hủy và giải phóng lịch.`,
        link: "/photographer",
      });
      recordAuditLog({
        actor: req.user,
        action: forceMajeure ? "REQUEST_CANCEL_EXCEPTION" : "CANCEL_BOOKING",
        entityType: "BOOKING",
        entityId: id,
        summary: `Hủy đơn #${shortCode} (còn ${Math.max(0, Math.round(txResult.hoursLeft))}h) -> Dòng tiền: ${depositStatus}, Hoàn: ${refundAmount.toLocaleString("vi-VN")} VNĐ.`,
      });
    }

    return res.json({
      success: true,
      message: txResult.message,
      data: txResult.data,
    });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    console.error("Lỗi cancelMyBooking:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi hủy đơn đặt lịch." });
  }
}

/**
 * PATCH /api/bookings/:id/reschedule (Lỗ hổng #8: Khách tự đổi ngày/giờ chụp trước 24h)
 */
export async function rescheduleMyBooking(req, res) {
  try {
    await autoCancelExpiredBookings();
    const { id } = req.params;
    const { bookingDate, timeSlot } = req.body || {};

    if (!isValidFutureBookingDate(bookingDate)) {
      return res.status(400).json({ success: false, error: "Ngày chụp mới phải từ ngày mai trở đi." });
    }
    if (!isValidTimeSlot(timeSlot)) {
      return res.status(400).json({ success: false, error: "Khung giờ chụp mới không hợp lệ." });
    }

    const [rows] = await pool.query(
      `SELECT b.*, c.dia_diem AS concept_location
       FROM don_dat_lich b
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       WHERE b.ma_don_dat_lich = ? LIMIT 1`,
      [id]
    );
    const booking = rows[0];
    if (!booking) return res.status(404).json({ success: false, error: "Không tìm thấy đơn đặt lịch." });

    if (booking.ma_nguoi_dung !== req.user.userId && req.user.role !== "ADMIN") {
      return res.status(403).json({ success: false, error: "Bạn không có quyền đổi lịch cho đơn này." });
    }

    if (!["CHO_XAC_NHAN", "DA_COC"].includes(booking.trang_thai)) {
      return res.status(400).json({
        success: false,
        error: "Chỉ có thể đổi lịch khi đơn đang chờ cọc hoặc đã cọc (chưa bắt đầu chụp).",
      });
    }

    if (booking.trang_thai === "DA_COC" && !isAtLeastHoursBeforeBooking(booking.ngay_chup, booking.khung_gio, 24)) {
      return res.status(400).json({
        success: false,
        error: "Chỉ hỗ trợ đổi lịch trực tuyến trước giờ bắt đầu chụp tối thiểu 24 giờ. Vui lòng liên hệ hotline Studio để hỗ trợ gấp.",
      });
    }

    const oldDate = String(booking.ngay_chup).slice(0, 10);
    const oldSlot = booking.khung_gio;

    await withScheduleLock(bookingDate, async (conn) => {
      const [lockedRows] = await conn.query(
        `SELECT trang_thai, ghi_chu_khach FROM don_dat_lich WHERE ma_don_dat_lich = ? FOR UPDATE`,
        [id]
      );
      const locked = lockedRows[0];
      if (!locked || !["CHO_XAC_NHAN", "DA_COC"].includes(locked.trang_thai)) {
        const err = new Error("Trạng thái đơn đã thay đổi, không còn được phép đổi lịch.");
        err.code = "INVALID_BOOKING_STATE";
        throw err;
      }

      await validateScheduleAvailability(conn, {
        photographerId: booking.ma_nhiep_anh_gia,
        bookingDate,
        timeSlot,
        isStudioSession: isStudioLocation(booking.concept_location),
        isCurrentOutdoor: isOutdoorLocation(booking.concept_location),
        excludeBookingId: booking.ma_don_dat_lich,
        forUpdate: true,
      });

      const updatedNote = `${locked.ghi_chu_khach || ""}\n[Đổi lịch từ ${oldDate} (${oldSlot}) sang ${bookingDate} (${timeSlot})]`.trim();

      await conn.query(
        `UPDATE don_dat_lich SET ngay_chup = ?, khung_gio = ?, ghi_chu_khach = ? WHERE ma_don_dat_lich = ?`,
        [bookingDate, timeSlot, updatedNote, id]
      );
    });

    const shortCode = id.slice(0, 8).toUpperCase();
    emitNotification({
      recipientRole: "ADMIN",
      type: "BOOKING_RESCHEDULED",
      title: "Khách hàng vừa đổi lịch chụp",
      message: `${req.user.fullName} đã dời đơn #${shortCode} từ ${oldDate} (${oldSlot}) sang ${bookingDate} (${timeSlot}).`,
      link: "/admin/bookings",
    });
    notifyPhotographerByProfileId(booking.ma_nhiep_anh_gia, {
      type: "BOOKING_RESCHEDULED",
      title: "Ca chụp đã thay đổi thời gian",
      message: `Đơn #${shortCode} (${req.user.fullName}) đã dời từ ${oldDate} (${oldSlot}) sang ${bookingDate} (${timeSlot}).`,
      link: "/photographer",
    });
    recordAuditLog({
      actor: req.user,
      action: "RESCHEDULE_BOOKING",
      entityType: "BOOKING",
      entityId: id,
      summary: `Đổi lịch đơn #${shortCode} từ ${oldDate} (${oldSlot}) sang ${bookingDate} (${timeSlot}).`,
    });

    return res.json({
      success: true,
      message: `Đã đổi lịch chụp sang ngày ${bookingDate} (${timeSlot}) thành công!`,
    });
  } catch (error) {
    if (error?.code === "INVALID_BOOKING_STATE") {
      return res.status(409).json({ success: false, error: error.message });
    }
    if (
      [
        "PHOTOGRAPHER_ON_LEAVE",
        "STUDIO_CAPACITY_FULL",
        "SLOT_CONFLICT",
        "OUTDOOR_BUFFER_CONFLICT",
        "SCHEDULE_LOCK_TIMEOUT",
      ].includes(error?.code)
    ) {
      return res.status(409).json({ success: false, error: error.message });
    }
    console.error("Lỗi rescheduleMyBooking:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi đổi lịch chụp." });
  }
}

/* ==========================================================
   ADMIN BOOKING MANAGEMENT
   ========================================================== */

/**
 * GET /api/admin/bookings (Hỗ trợ phân trang tùy chọn ?page=1&limit=10&status=...&photographerId=...&date=... — Mục 5.5)
 */
export async function getAllBookingsAdmin(req, res) {
  try {
    await autoCancelExpiredBookings();

    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const whereClauses = ["1=1"];
    const whereParams = [];
    if (req.query.status && req.query.status !== "ALL") {
      if (req.query.status === "PENDING_FINANCIAL") {
        whereClauses.push("(b.trang_thai_coc = 'CHO_HOAN_TIEN' OR b.trang_thai_duyet_huy = 'CHO_DUYET_NGOAI_LE')");
      } else {
        whereClauses.push("b.trang_thai = ?");
        whereParams.push(String(req.query.status));
      }
    }
    if (req.query.depositStatus && req.query.depositStatus !== "ALL") {
      whereClauses.push("b.trang_thai_coc = ?");
      whereParams.push(String(req.query.depositStatus));
    }
    if (req.query.photographerId && req.query.photographerId !== "ALL") {
      whereClauses.push("b.ma_nhiep_anh_gia = ?");
      whereParams.push(String(req.query.photographerId));
    }
    if (req.query.date) {
      whereClauses.push("b.ngay_chup = ?");
      whereParams.push(String(req.query.date).slice(0, 10));
    }
    const whereSql = whereClauses.join(" AND ");

    let total = 0;
    if (hasPagination) {
      const [countRows] = await pool.query(
        `SELECT COUNT(*) AS cnt FROM don_dat_lich b WHERE ${whereSql}`,
        whereParams
      );
      total = Number(countRows[0]?.cnt || 0);
    }

    const limitSql = hasPagination ? " LIMIT ? OFFSET ?" : "";
    const queryParams = hasPagination ? [...whereParams, limit, offset] : whereParams;

    const [rows] = await pool.query(
      `SELECT b.*,
        u.ho_ten AS customer_name, u.so_dien_thoai AS customer_phone, u.email AS customer_email,
        s.ten_goi AS service_name,
        c.ten_chu_de AS concept_name, c.dia_diem AS concept_location,
        p.ho_ten AS photographer_name,
        a.ma_bo_anh AS album_id
       FROM don_dat_lich b
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       INNER JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = b.ma_nhiep_anh_gia
       LEFT JOIN bo_anh a ON a.ma_don_dat_lich = b.ma_don_dat_lich
       WHERE ${whereSql}
       ORDER BY b.ngay_chup DESC, b.ngay_tao DESC${limitSql}`,
      queryParams
    );

    // Gắn thông tin giao dịch đặt cọc VNPay (nếu có) để Admin có thể kích hoạt VNPay Refund Sandbox
    const vnpayTxByBookingId = new Map();
    if (rows.length > 0) {
      const bookingIds = rows.map((r) => r.ma_don_dat_lich);
      const [txRows] = await pool.query(
        `SELECT ma_don_dat_lich, ma_tham_chieu, ma_giao_dich_cong, so_tien, ma_ngan_hang, ngay_tao
         FROM giao_dich_thanh_toan
         WHERE ma_don_dat_lich IN (?) AND cong_thanh_toan = 'VNPAY' AND loai_thanh_toan = 'DEPOSIT'
         ORDER BY ngay_tao DESC`,
        [bookingIds]
      );
      for (const tx of txRows) {
        if (!vnpayTxByBookingId.has(tx.ma_don_dat_lich)) {
          vnpayTxByBookingId.set(tx.ma_don_dat_lich, {
            txnRef: tx.ma_tham_chieu,
            transactionNo: tx.ma_giao_dich_cong || "",
            amount: Number(tx.so_tien || 0),
            bankCode: tx.ma_ngan_hang || "",
            paidAt: tx.ngay_tao || null,
          });
        }
      }
    }

    const data = rows.map((b) => {
      const totalPrice = Number(b.tong_tien);
      const depositAmount = Number(b.tien_coc);
      const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(b.trang_thai);
      const paidAmount = Number(
        b.so_tien_da_tra > 0 ? b.so_tien_da_tra : b.da_thanh_toan_du ? totalPrice : isDeposited ? depositAmount : 0
      );
      const remainingAmount = Math.max(0, totalPrice - paidAmount);

      return {
        id: b.ma_don_dat_lich,
        customerName: b.customer_name,
        customerPhone: b.customer_phone,
        customerEmail: b.customer_email,
        serviceName: b.service_name,
        conceptName: b.concept_name || null,
        conceptLocation: b.concept_location || null,
        photographerId: b.ma_nhiep_anh_gia,
        photographerName: b.photographer_name,
        bookingDate: b.ngay_chup,
        timeSlot: b.khung_gio,
        totalPrice,
        depositAmount,
        paidAmount,
        remainingAmount,
        isFullyPaid: Boolean(b.da_thanh_toan_du) && remainingAmount === 0,
        finalPaidAt: b.thoi_diem_quyet_toan || null,
        paymentMethod: b.phuong_thuc_thanh_toan,
        status: b.trang_thai,
        depositStatus: b.trang_thai_coc || (isDeposited ? "DA_COC" : "CHUA_COC"),
        creditSourceBookingId: b.ma_don_bao_luu_nguon || null,
        cancelReason: b.nguyen_nhan_huy || null,
        refundAmount: Number(b.so_tien_hoan || 0),
        creditExpiresAt: b.han_bao_luu ? String(b.han_bao_luu).slice(0, 10) : null,
        cancelReviewStatus: b.trang_thai_duyet_huy || "KHONG_CAN",
        policyAccepted: Boolean(b.da_dong_y_chinh_sach ?? true),
        clientNote: b.ghi_chu_khach,
        hasAlbum: Boolean(b.album_id),
        albumId: b.album_id || null,
        vnpayDepositTx: vnpayTxByBookingId.get(b.ma_don_dat_lich) || null,
        createdAt: b.ngay_tao,
      };
    });

    if (!hasPagination) total = data.length;

    return res.json({
      success: true,
      data,
      pagination: {
        page: hasPagination ? page : 1,
        limit: hasPagination ? limit : total || 1,
        total,
        totalPages: hasPagination ? Math.max(1, Math.ceil(total / limit)) : 1,
      },
    });
  } catch (error) {
    console.error("Lỗi getAllBookingsAdmin:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy danh sách đơn đặt lịch." });
  }
}

/**
 * PATCH /api/admin/bookings/:id/confirm-deposit (Lỗ hổng #7: Kiểm tra trạng thái & xung đột nếu quá hạn)
 */
export async function confirmDeposit(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT b.*, u.ho_ten AS customer_name, c.dia_diem AS concept_location
       FROM don_dat_lich b
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       WHERE b.ma_don_dat_lich = ? LIMIT 1`,
      [id]
    );
    const booking = rows[0];
    if (!booking) return res.status(404).json({ success: false, error: "Đơn đặt lịch không tồn tại." });

    const bookingDateStr = String(booking.ngay_chup).slice(0, 10);

    await withScheduleLock(bookingDateStr, async (conn) => {
      const [freshRows] = await conn.query(
        `SELECT trang_thai, han_giu_cho, tong_tien, tien_coc, so_tien_da_tra, ma_don_bao_luu_nguon FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1 FOR UPDATE`,
        [id]
      );
      const fresh = freshRows[0];
      if (!fresh) {
        const err = new Error("Đơn đặt lịch không tồn tại.");
        err.statusCode = 404;
        throw err;
      }
      if (fresh.trang_thai !== "CHO_XAC_NHAN") {
        const err = new Error(
          `Chỉ có thể duyệt cọc cho đơn đang ở trạng thái CHO_XAC_NHAN (hiện tại: ${fresh.trang_thai}).`
        );
        err.statusCode = 400;
        throw err;
      }

      if (fresh.ma_don_bao_luu_nguon) {
        const [srcRows] = await conn.query(
          `SELECT trang_thai_coc FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1 FOR UPDATE`,
          [fresh.ma_don_bao_luu_nguon]
        );
        if (srcRows[0]?.trang_thai_coc === "BAO_LUU") {
          await conn.query(
            `UPDATE don_dat_lich SET trang_thai_coc = 'DA_SU_DUNG_BAO_LUU' WHERE ma_don_dat_lich = ?`,
            [fresh.ma_don_bao_luu_nguon]
          );
        }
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

      const nextPaid = Math.max(Number(fresh.so_tien_da_tra || 0), Number(fresh.tien_coc || 0));
      const isNowFullyPaid = nextPaid >= Number(fresh.tong_tien || 0);

      await conn.query(
        `UPDATE don_dat_lich
         SET trang_thai = 'DA_COC',
             trang_thai_coc = CASE WHEN ? = 1 THEN 'DA_QUYET_TOAN' ELSE 'DA_COC' END,
             so_tien_da_tra = ?,
             da_thanh_toan_du = ?,
             thoi_diem_quyet_toan = CASE WHEN ? = 1 THEN NOW() ELSE thoi_diem_quyet_toan END
         WHERE ma_don_dat_lich = ?`,
        [isNowFullyPaid ? 1 : 0, nextPaid, isNowFullyPaid ? 1 : 0, isNowFullyPaid ? 1 : 0, id]
      );
    });

    const shortCode = id.slice(0, 8).toUpperCase();
    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: booking.ma_nguoi_dung,
      type: "DEPOSIT_CONFIRMED",
      title: "Đã xác nhận tiền cọc",
      message: `Studio đã xác nhận cọc cho đơn #${shortCode}. Hẹn gặp bạn vào ngày chụp!`,
      link: "/tai-khoan?tab=bookings",
    });
    notifyPhotographerByProfileId(booking.ma_nhiep_anh_gia, {
      type: "BOOKING_CONFIRMED",
      title: "Ca chụp đã được xác nhận cọc",
      message: `Admin vừa xác nhận cọc cho đơn #${shortCode} (${booking.customer_name}) ngày ${bookingDateStr} (${booking.khung_gio}).`,
      link: "/photographer",
    });
    recordAuditLog({
      actor: req.user,
      action: "CONFIRM_DEPOSIT",
      entityType: "BOOKING",
      entityId: id,
      summary: `Admin duyệt tiền cọc thủ công cho đơn #${shortCode} (-> DA_COC).`,
    });

    return res.json({ success: true, message: "Đã duyệt cọc thành công!" });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    if (
      ["PHOTOGRAPHER_ON_LEAVE", "STUDIO_CAPACITY_FULL", "SLOT_CONFLICT", "OUTDOOR_BUFFER_CONFLICT", "SCHEDULE_LOCK_TIMEOUT"].includes(
        error?.code
      )
    ) {
      return res.status(409).json({ success: false, error: `Đơn đã quá hạn giữ chỗ và bị xung đột lịch mới: ${error.message}` });
    }
    console.error("Lỗi confirmDeposit:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi duyệt cọc." });
  }
}

/**
 * PATCH /api/admin/bookings/:id/confirm-full-payment (Lỗ hổng #3 + 3.2: Quyết toán chính xác theo paid_amount)
 */
export async function confirmFullPayment(req, res) {
  try {
    const { id } = req.params;
    const txRes = await withTransaction(async (conn) => {
      const [rows] = await conn.query(
        `SELECT ma_don_dat_lich, ma_nguoi_dung, trang_thai, da_thanh_toan_du, tong_tien, tien_coc, so_tien_da_tra
         FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1 FOR UPDATE`,
        [id]
      );
      const booking = rows[0];
      if (!booking) {
        const err = new Error("Đơn đặt lịch không tồn tại.");
        err.statusCode = 404;
        throw err;
      }

      if (["CHO_XAC_NHAN", "DA_HUY"].includes(booking.trang_thai)) {
        const err = new Error("Không thể xác nhận quyết toán cho đơn chưa cọc hoặc đã hủy.");
        err.statusCode = 400;
        throw err;
      }

      const totalPrice = Number(booking.tong_tien || 0);
      const currentPaid = Number(booking.so_tien_da_tra > 0 ? booking.so_tien_da_tra : booking.tien_coc || 0);
      const remaining = Math.max(0, totalPrice - currentPaid);

      if (booking.da_thanh_toan_du && remaining === 0) {
        return { alreadyPaid: true, booking, totalPrice, remaining: 0 };
      }

      await conn.query(
        `UPDATE don_dat_lich
         SET so_tien_da_tra = tong_tien, da_thanh_toan_du = 1, trang_thai_coc = 'DA_QUYET_TOAN', thoi_diem_quyet_toan = NOW()
         WHERE ma_don_dat_lich = ? AND trang_thai NOT IN ('CHO_XAC_NHAN', 'DA_HUY')`,
        [id]
      );
      return { alreadyPaid: false, booking, totalPrice, remaining };
    });

    if (txRes.alreadyPaid) {
      return res.json({ success: true, message: "Đơn này đã được xác nhận thanh toán đủ 100% trước đó." });
    }

    const { booking, totalPrice, remaining } = txRes;
    const shortCode = id.slice(0, 8).toUpperCase();
    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: booking.ma_nguoi_dung,
      type: "FULL_PAYMENT_CONFIRMED",
      title: "Đã quyết toán đủ 100%",
      message: `Studio đã xác nhận thanh toán đủ 100% (${totalPrice.toLocaleString("vi-VN")} VNĐ) cho đơn #${shortCode}.`,
      link: "/tai-khoan?tab=bookings",
    });
    recordAuditLog({
      actor: req.user,
      action: "CONFIRM_FULL_PAYMENT",
      entityType: "BOOKING",
      entityId: id,
      summary: `Xác nhận thu thêm ${remaining.toLocaleString("vi-VN")} VNĐ (quyết toán đủ ${totalPrice.toLocaleString("vi-VN")} VNĐ) cho đơn #${shortCode}.`,
    });

    return res.json({
      success: true,
      message: "Đã xác nhận khách hàng thanh toán đủ 100% (quyết toán phần còn lại) thành công!",
    });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    console.error("Lỗi confirmFullPayment:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi xác nhận quyết toán." });
  }
}

/**
 * PATCH /api/admin/bookings/:id/status (Lỗ hổng #10: Ràng buộc State Machine chặt chẽ)
 */
export async function updateBookingStatus(req, res) {
  try {
    const { id } = req.params;
    const { status: newStatus, note } = req.body;

    const [rows] = await pool.query(
      `SELECT b.*, u.ho_ten AS user_full_name, s.ten_goi AS service_name, a.ma_bo_anh AS album_id, a.khach_da_nghiem_thu AS album_customer_approved
       FROM don_dat_lich b
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       LEFT JOIN bo_anh a ON a.ma_don_dat_lich = b.ma_don_dat_lich
       WHERE b.ma_don_dat_lich = ? LIMIT 1`,
      [id]
    );
    const booking = rows[0];
    if (!booking) return res.status(404).json({ success: false, error: "Đơn đặt lịch không tồn tại." });

    if (newStatus === "DA_COC") {
      return res.status(400).json({
        success: false,
        error: "Vui lòng dùng chức năng 'Duyệt cọc' (confirm-deposit) để xác nhận tiền cọc và đồng bộ dòng tiền.",
      });
    }
    if (newStatus === "DA_HUY") {
      return res.status(400).json({
        success: false,
        error: "Vui lòng dùng chức năng 'Xử lý Hủy đơn / No-show' (admin-cancel) để ghi nhận chính xác nguyên nhân hủy và dòng tiền.",
      });
    }

    const allowedNext = ALLOWED_BOOKING_TRANSITIONS[booking.trang_thai] || [];
    if (!allowedNext.includes(newStatus)) {
      return res.status(400).json({
        success: false,
        error: `Bước chuyển trạng thái không hợp lệ: Không thể chuyển trực tiếp từ "${booking.trang_thai}" sang "${newStatus}".`,
      });
    }

    if (newStatus === "CHO_DUYET_ANH" && booking.trang_thai === "DANG_CHUP") {
      const [photoCountRows] = booking.album_id
        ? await pool.query(`SELECT COUNT(*) AS cnt FROM anh_trong_bo WHERE ma_bo_anh = ?`, [booking.album_id])
        : [[{ cnt: 0 }]];
      if (Number(photoCountRows[0]?.cnt || 0) === 0) {
        return res.status(400).json({
          success: false,
          error:
            "Chưa thể chuyển sang Chờ khách duyệt ảnh: Vui lòng mở Album và tải lên ít nhất 1 ảnh gốc trước (hệ thống sẽ tự động mở Cổng duyệt ảnh cho khách).",
        });
      }
    }

    if (newStatus === "HOAN_THANH") {
      const isPaidEnough =
        Boolean(booking.da_thanh_toan_du) && Number(booking.so_tien_da_tra || 0) >= Number(booking.tong_tien || 0);
      if (!isPaidEnough) {
        return res.status(400).json({
          success: false,
          error: "Chưa thể hoàn tất đơn: Vui lòng xác nhận khách hàng đã quyết toán đủ 100% (bao gồm mọi phụ phí) trước khi bàn giao.",
        });
      }
      if (booking.album_id && !booking.album_customer_approved) {
        return res.status(400).json({
          success: false,
          error: "Chưa thể hoàn tất đơn: Khách hàng chưa bấm 'Tôi đã hài lòng' nghiệm thu ảnh trên Cổng duyệt ảnh.",
        });
      }
      if (booking.album_id) {
        const [revRows] = await pool.query(
          `SELECT COUNT(*) AS cnt FROM anh_trong_bo WHERE ma_bo_anh = ? AND can_chinh_sua_lai = 1`,
          [booking.album_id]
        );
        if (Number(revRows[0]?.cnt || 0) > 0) {
          return res.status(400).json({
            success: false,
            error: "Chưa thể hoàn tất đơn: Vẫn còn ảnh khách hàng yêu cầu chỉnh sửa thêm chưa được xử lý.",
          });
        }
      }
    }

    const updatedNote = note
      ? `${booking.ghi_chu_khach || ""}\n[Admin ghi chú]: ${note}`.trim()
      : booking.ghi_chu_khach;

    await withTransaction(async (conn) => {
      await conn.query(
        `UPDATE don_dat_lich
         SET trang_thai = ?,
             trang_thai_coc = CASE WHEN ? = 'HOAN_THANH' THEN 'DA_QUYET_TOAN' ELSE trang_thai_coc END,
             ghi_chu_khach = ?
         WHERE ma_don_dat_lich = ?`,
        [newStatus, newStatus, updatedNote, id]
      );

      if (newStatus === "CHO_DUYET_ANH") {
        if (!booking.album_id) {
          await conn.query(
            `INSERT INTO bo_anh (ma_bo_anh, ma_don_dat_lich, tieu_de, trang_thai) VALUES (?, ?, ?, 'CHO_KHACH_DUYET')`,
            [uuidv4(), booking.ma_don_dat_lich, `Bộ ảnh ${booking.service_name} — ${booking.user_full_name}`]
          );
        } else {
          await conn.query(`UPDATE bo_anh SET trang_thai = 'CHO_KHACH_DUYET' WHERE ma_bo_anh = ?`, [booking.album_id]);
        }
      }

      if (newStatus === "HOAN_THANH" && booking.album_id) {
        await conn.query(
          `UPDATE anh_trong_bo SET anh_hau_ky_bao_mat = COALESCE(anh_goc_bao_mat, anh_xem_truoc) WHERE ma_bo_anh = ? AND anh_hau_ky_bao_mat IS NULL`,
          [booking.album_id]
        );
        await conn.query(`UPDATE bo_anh SET trang_thai = 'HOAN_THANH', ghi_chu_sua_lai = NULL WHERE ma_bo_anh = ?`, [
          booking.album_id,
        ]);
      }
    });

    const shortCode = id.slice(0, 8).toUpperCase();
    if (newStatus === "DA_HUY") {
      emitNotification({
        recipientRole: "CUSTOMER",
        recipientUserId: booking.ma_nguoi_dung,
        type: "BOOKING_CANCELLED",
        title: "Đơn đặt lịch đã bị hủy",
        message: `Đơn #${shortCode} của bạn đã chuyển sang trạng thái Đã hủy${note ? ` (${note})` : ""}.`,
        link: "/tai-khoan?tab=bookings",
      });
      notifyPhotographerByProfileId(booking.ma_nhiep_anh_gia, {
        type: "BOOKING_CANCELLED",
        title: "Ca chụp đã bị hủy",
        message: `Admin đã hủy đơn #${shortCode} ngày ${String(booking.ngay_chup).slice(0, 10)} (${booking.khung_gio}).`,
        link: "/photographer",
      });
    }

    recordAuditLog({
      actor: req.user,
      action: "UPDATE_BOOKING_STATUS",
      entityType: "BOOKING",
      entityId: id,
      summary: `Chuyển trạng thái đơn #${shortCode} từ ${booking.trang_thai} sang ${newStatus}.`,
    });

    return res.json({ success: true, message: `Đã chuyển trạng thái đơn sang "${newStatus}"!` });
  } catch (error) {
    console.error("Lỗi updateBookingStatus:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi đổi trạng thái đơn." });
  }
}

/**
 * PATCH /api/admin/bookings/:id/photographer (Lỗ hổng #7 + 3.3 + 3.5: Khóa đồng thời hóa & thông báo cho thợ ảnh)
 */
export async function changeBookingPhotographer(req, res) {
  try {
    await autoCancelExpiredBookings();
    const { id } = req.params;
    const { photographerId } = req.body;

    if (!photographerId) {
      return res.status(400).json({ success: false, error: "Vui lòng chọn nhiếp ảnh gia mới." });
    }

    const [bRows] = await pool.query(
      `SELECT b.*, u.ho_ten AS customer_name, s.ten_goi AS service_name, c.dia_diem AS concept_location
       FROM don_dat_lich b
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       WHERE b.ma_don_dat_lich = ? LIMIT 1`,
      [id]
    );
    const booking = bRows[0];
    if (!booking) return res.status(404).json({ success: false, error: "Không tìm thấy đơn." });

    const bookingDateStr = String(booking.ngay_chup).slice(0, 10);
    const oldPhotographerId = booking.ma_nhiep_anh_gia;

    await withScheduleLock(bookingDateStr, async (conn) => {
      const [lockedRows] = await conn.query(
        `SELECT trang_thai FROM don_dat_lich WHERE ma_don_dat_lich = ? FOR UPDATE`,
        [id]
      );
      const locked = lockedRows[0];
      if (!locked || ["HOAN_THANH", "DA_HUY"].includes(locked.trang_thai)) {
        const err = new Error("Không thể đổi nhiếp ảnh gia cho đơn đã hoàn thành hoặc đã hủy.");
        err.code = "INVALID_BOOKING_STATE";
        throw err;
      }

      await validateScheduleAvailability(conn, {
        photographerId,
        bookingDate: bookingDateStr,
        timeSlot: booking.khung_gio,
        isStudioSession: false,
        isCurrentOutdoor: isOutdoorLocation(booking.concept_location),
        excludeBookingId: booking.ma_don_dat_lich,
        forUpdate: true,
      });

      await conn.query(`UPDATE don_dat_lich SET ma_nhiep_anh_gia = ? WHERE ma_don_dat_lich = ?`, [photographerId, id]);
    });

    const shortCode = id.slice(0, 8).toUpperCase();
    if (oldPhotographerId !== photographerId) {
      notifyPhotographerByProfileId(photographerId, {
        type: "BOOKING_ASSIGNED",
        title: "Bạn vừa được phân công ca chụp",
        message: `Admin vừa phân công bạn phụ trách đơn #${shortCode} (${booking.customer_name} · ${booking.service_name}) ngày ${bookingDateStr} (${booking.khung_gio}).`,
        link: "/photographer",
      });
      notifyPhotographerByProfileId(oldPhotographerId, {
        type: "BOOKING_REASSIGNED",
        title: "Điều phối lại ca chụp",
        message: `Ca chụp #${shortCode} ngày ${bookingDateStr} (${booking.khung_gio}) đã được chuyển sang nhiếp ảnh gia khác.`,
        link: "/photographer",
      });
    }

    recordAuditLog({
      actor: req.user,
      action: "CHANGE_PHOTOGRAPHER",
      entityType: "BOOKING",
      entityId: id,
      summary: `Đổi nhiếp ảnh gia phụ trách đơn #${shortCode}.`,
    });

    return res.json({ success: true, message: "Đã đổi thợ ảnh phụ trách ca chụp thành công!" });
  } catch (error) {
    if (
      [
        "INVALID_BOOKING_STATE",
        "PHOTOGRAPHER_ON_LEAVE",
        "SLOT_CONFLICT",
        "OUTDOOR_BUFFER_CONFLICT",
        "SCHEDULE_LOCK_TIMEOUT",
      ].includes(error?.code)
    ) {
      return res.status(409).json({ success: false, error: error.message });
    }
    console.error("Lỗi changeBookingPhotographer:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi đổi thợ ảnh." });
  }
}

/**
 * POST /api/admin/bookings
 * Admin tạo đơn đặt lịch hộ khách (từ yêu cầu tư vấn Zalo/điện thoại hoặc khách tại quầy).
 * - Hỗ trợ chọn khách đã có tài khoản (customerId) hoặc nhập nhanh khách mới (tự tạo tài khoản CUSTOMER).
 * - Vẫn đi qua withScheduleLock & validateScheduleAvailability (3 phòng chụp + nghỉ phép + đệm ngoại cảnh).
 */
export async function createBookingAdmin(req, res) {
  try {
    await autoCancelExpiredBookings();

    const {
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      serviceId,
      conceptId,
      photographerId,
      bookingDate,
      timeSlot,
      initialStatus = "DA_COC",
      clientNote,
    } = req.body || {};

    if (!serviceId || !bookingDate || !timeSlot) {
      return res.status(400).json({
        success: false,
        error: "Vui lòng chọn đầy đủ gói dịch vụ, ngày chụp và khung giờ.",
      });
    }

    // Admin được phép đặt từ ngày hôm nay trở đi (phục vụ khách đặt gấp trong ngày / tại quầy)
    const cleanDate = String(bookingDate).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      return res.status(400).json({ success: false, error: "Định dạng ngày chụp không hợp lệ (YYYY-MM-DD)." });
    }
    const todayVN = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (cleanDate < todayVN) {
      return res.status(400).json({ success: false, error: "Không thể tạo đơn đặt lịch cho ngày trong quá khứ." });
    }

    if (!isValidTimeSlot(timeSlot)) {
      return res.status(400).json({ success: false, error: "Khung giờ chụp không nằm trong khung giờ chuẩn của Studio." });
    }

    const finalStatus = initialStatus === "CHO_XAC_NHAN" ? "CHO_XAC_NHAN" : "DA_COC";

    // 1. Xác định hoặc tự tạo tài khoản khách hàng
    let targetUser = null;
    let createdNewAccount = false;
    let tempPassword = null;

    if (customerId) {
      const [uRows] = await pool.query(
        `SELECT ma_nguoi_dung AS id, email, ho_ten AS full_name, so_dien_thoai AS phone, vai_tro AS role FROM nguoi_dung WHERE ma_nguoi_dung = ? LIMIT 1`,
        [customerId]
      );
      targetUser = uRows[0];
      if (!targetUser) {
        return res.status(404).json({ success: false, error: "Tài khoản khách hàng đã chọn không tồn tại." });
      }
    } else {
      const cleanName = String(customerName || "").trim();
      const cleanPhone = String(customerPhone || "").replace(/\s+/g, "").trim();
      const cleanEmail = String(customerEmail || "").toLowerCase().trim();

      if (cleanName.length < 2) {
        return res.status(400).json({ success: false, error: "Vui lòng nhập họ và tên khách hàng." });
      }
      if (!/^(0|\+84)[35789][0-9]{8}$/.test(cleanPhone)) {
        return res.status(400).json({ success: false, error: "Số điện thoại khách hàng không đúng định dạng Việt Nam." });
      }
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, error: "Vui lòng nhập địa chỉ Email hợp lệ cho khách hàng." });
      }

      const [existingRows] = await pool.query(
        `SELECT ma_nguoi_dung AS id, email, ho_ten AS full_name, so_dien_thoai AS phone, vai_tro AS role FROM nguoi_dung WHERE email = ? LIMIT 1`,
        [cleanEmail]
      );
      if (existingRows.length > 0) {
        if (existingRows[0].role !== "CUSTOMER") {
          return res.status(400).json({
            success: false,
            error: "Email này thuộc tài khoản nội bộ (Admin / Nhiếp ảnh gia), không thể tạo đơn khách hàng.",
          });
        }
        targetUser = existingRows[0];
        if (!targetUser.phone && cleanPhone) {
          await pool.query(`UPDATE nguoi_dung SET so_dien_thoai = ? WHERE ma_nguoi_dung = ?`, [
            cleanPhone,
            targetUser.id,
          ]);
          targetUser.phone = cleanPhone;
        }
      } else {
        const newUserId = uuidv4();
        tempPassword = `Bo${crypto.randomBytes(3).toString("hex")}`;
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(tempPassword, salt);

        await pool.query(
          `INSERT INTO nguoi_dung (ma_nguoi_dung, email, mat_khau_ma_hoa, ho_ten, so_dien_thoai, vai_tro, nguon_dang_nhap)
           VALUES (?, ?, ?, ?, ?, 'CUSTOMER', 'LOCAL')`,
          [newUserId, cleanEmail, passwordHash, cleanName, cleanPhone]
        );
        targetUser = { id: newUserId, email: cleanEmail, full_name: cleanName, phone: cleanPhone, role: "CUSTOMER" };
        createdNewAccount = true;
      }
    }

    // 2. Lấy gói dịch vụ & chủ đề
    const [serviceRows] = await pool.query(`SELECT * FROM goi_dich_vu WHERE ma_goi_dich_vu = ? LIMIT 1`, [serviceId]);
    const service = serviceRows[0];
    if (!service) {
      return res.status(404).json({ success: false, error: "Gói dịch vụ đã chọn không tồn tại." });
    }

    let calculatedTotal = Number(service.gia_co_ban);
    let isStudioSession = true;
    let isCurrentOutdoor = false;
    let selectedConcept = null;

    if (conceptId) {
      const [cRows] = await pool.query(
        `SELECT * FROM chu_de_chup WHERE ma_chu_de_chup = ? AND ma_goi_dich_vu = ? LIMIT 1`,
        [conceptId, serviceId]
      );
      selectedConcept = cRows[0];
      if (!selectedConcept) {
        return res.status(400).json({ success: false, error: "Concept đã chọn không thuộc gói dịch vụ này." });
      }
      calculatedTotal += Number(selectedConcept.phu_thu);
      isCurrentOutdoor = isOutdoorLocation(selectedConcept.dia_diem);
      isStudioSession = isStudioLocation(selectedConcept.dia_diem);
    }

    const calculatedDeposit = Math.round(calculatedTotal * 0.3);
    const paidAmount = finalStatus === "DA_COC" ? calculatedDeposit : 0;
    const expiresAt =
      finalStatus === "CHO_XAC_NHAN" ? new Date(Date.now() + HOLD_EXPIRATION_MINUTES * 60 * 1000) : null;
    const { prevSlot, nextSlot } = getAdjacentTimeSlots(timeSlot);
    const adjacentSlots = [prevSlot, nextSlot].filter(Boolean);

    let assignedPhotographerId = photographerId || "auto";
    const bookingId = uuidv4();
    const albumId = uuidv4();

    // 3. Khóa lịch theo ngày & kiểm tra công suất 3 phòng / nghỉ phép / đệm ngoại cảnh
    await withScheduleLock(cleanDate, async (conn) => {
      if (assignedPhotographerId === "auto") {
        const [allPhotographers] = await conn.query(`SELECT ma_nhiep_anh_gia FROM nhiep_anh_gia FOR UPDATE`);
        if (allPhotographers.length === 0) {
          const emptyErr = new Error("Hệ thống hiện chưa có nhiếp ảnh gia nào.");
          emptyErr.statusCode = 400;
          throw emptyErr;
        }

        const [busyBookings] = await conn.query(
          `SELECT b.ma_nhiep_anh_gia FROM don_dat_lich b
           WHERE b.ngay_chup = ? AND b.khung_gio = ? AND ${ACTIVE_BOOKING_CONDITION} FOR UPDATE`,
          [cleanDate, timeSlot]
        );
        const busySet = new Set(busyBookings.map((b) => b.ma_nhiep_anh_gia));

        if (adjacentSlots.length > 0) {
          const placeholders = adjacentSlots.map(() => "?").join(",");
          const [adjRows] = await conn.query(
            `SELECT b.ma_nhiep_anh_gia, c.dia_diem
             FROM don_dat_lich b
             LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
             WHERE b.ngay_chup = ? AND b.khung_gio IN (${placeholders}) AND ${ACTIVE_BOOKING_CONDITION} FOR UPDATE`,
            [cleanDate, ...adjacentSlots]
          );
          for (const adj of adjRows) {
            if (isCurrentOutdoor || isOutdoorLocation(adj.dia_diem)) busySet.add(adj.ma_nhiep_anh_gia);
          }
        }

        const [onLeaveRows] = await conn.query(
          `SELECT ma_nhiep_anh_gia FROM lich_nghi_phep WHERE ngay_nghi = ? FOR UPDATE`,
          [cleanDate]
        );
        const leaveSet = new Set(onLeaveRows.map((l) => l.ma_nhiep_anh_gia));

        const available = allPhotographers.filter(
          (p) => !busySet.has(p.ma_nhiep_anh_gia) && !leaveSet.has(p.ma_nhiep_anh_gia)
        );
        if (available.length === 0) {
          const fullErr = new Error("Tất cả nhiếp ảnh gia đều đã bận hoặc nghỉ phép trong khung giờ này.");
          fullErr.statusCode = 409;
          throw fullErr;
        }
        assignedPhotographerId = available[0].ma_nhiep_anh_gia;
      }

      await validateScheduleAvailability(conn, {
        photographerId: assignedPhotographerId,
        bookingDate: cleanDate,
        timeSlot,
        isStudioSession,
        isCurrentOutdoor,
        forUpdate: true,
      });

      const cleanNote = String(clientNote || "").trim().slice(0, 1000) || null;
      const initialDepositStatus = finalStatus === "DA_COC" ? "DA_COC" : "CHUA_COC";
      await conn.query(
        `INSERT INTO don_dat_lich (ma_don_dat_lich, ma_nguoi_dung, ma_goi_dich_vu, ma_chu_de_chup, ma_nhiep_anh_gia, ngay_chup, khung_gio, tong_tien, tien_coc, so_tien_da_tra, phuong_thuc_thanh_toan, trang_thai, trang_thai_coc, da_dong_y_chinh_sach, han_giu_cho, ghi_chu_khach)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'VNPAY', ?, ?, 1, ?, ?)`,
        [
          bookingId,
          targetUser.id,
          serviceId,
          conceptId || null,
          assignedPhotographerId,
          cleanDate,
          timeSlot,
          calculatedTotal,
          calculatedDeposit,
          paidAmount,
          finalStatus,
          initialDepositStatus,
          expiresAt,
          cleanNote,
        ]
      );

      await conn.query(
        `INSERT INTO bo_anh (ma_bo_anh, ma_don_dat_lich, tieu_de, trang_thai) VALUES (?, ?, ?, 'CHO_KHACH_DUYET')`,
        [albumId, bookingId, `Bộ ảnh ${service.ten_goi} - ${targetUser.full_name}`]
      );
    });

    const [pRows] = await pool.query(`SELECT ho_ten FROM nhiep_anh_gia WHERE ma_nhiep_anh_gia = ? LIMIT 1`, [
      assignedPhotographerId,
    ]);
    const photographerName = pRows[0]?.ho_ten || "Nhiếp ảnh gia Bơ Studio";
    const shortCode = bookingId.slice(0, 8).toUpperCase();

    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: targetUser.id,
      type: "BOOKING_CREATED",
      title: "Studio đã khởi tạo lịch chụp cho bạn",
      message: `Đơn #${shortCode} (${service.ten_goi}) ngày ${cleanDate} (${timeSlot}) đã được tạo bởi nhân viên tư vấn Bơ Studio.`,
      link: "/tai-khoan?tab=bookings",
    });

    notifyPhotographerByProfileId(assignedPhotographerId, {
      type: "BOOKING_ASSIGNED",
      title: "Ca chụp mới từ nhân viên tư vấn",
      message: `Admin vừa tạo đơn #${shortCode} (${targetUser.full_name} · ${service.ten_goi}) ngày ${cleanDate} (${timeSlot}).`,
      link: "/photographer",
    });

    recordAuditLog({
      actor: req.user,
      action: "ADMIN_CREATE_BOOKING",
      entityType: "BOOKING",
      entityId: bookingId,
      summary: `Tạo đơn hộ khách ${targetUser.full_name} (${targetUser.phone || targetUser.email}) — Gói "${service.ten_goi}", ngày ${cleanDate} (${timeSlot}), trạng thái ${finalStatus}.`,
    });

    const emailHtml = getBookingConfirmationEmail({
      customerName: targetUser.full_name,
      bookingId,
      serviceName: service.ten_goi,
      conceptName: selectedConcept?.ten_chu_de || null,
      photographerName,
      bookingDate: cleanDate,
      timeSlot,
      totalPrice: calculatedTotal,
      depositAmount: calculatedDeposit,
      isDeposited: finalStatus === "DA_COC",
    });
    const extraAccountHtml = createdNewAccount
      ? `<div style="margin: 16px auto; max-width: 560px; padding: 14px 16px; background: #FAF9F5; border: 1px solid #8B9E7B; border-radius: 12px; font-family: sans-serif; font-size: 13px; color: #1E231D;">
           <strong>Tài khoản Cổng Duyệt Ảnh đã được tạo tự động cho bạn:</strong><br/>
           Email: <strong>${targetUser.email}</strong><br/>
           Mật khẩu tạm: <strong>${tempPassword}</strong><br/>
           <span style="color: #4F564D; font-size: 12px;">Bạn có thể đăng nhập để theo dõi lịch chụp và duyệt ảnh hậu kỳ sau buổi chụp.</span>
         </div>`
      : "";
    sendStudioEmail({
      to: targetUser.email,
      subject: `[Bơ Studio] Xác nhận lịch chụp #${shortCode} — ${service.ten_goi}`,
      html: extraAccountHtml + emailHtml,
    }).catch(() => {});

    return res.status(201).json({
      success: true,
      message: `Đã tạo đơn đặt lịch #${shortCode} cho khách hàng ${targetUser.full_name} thành công!`,
      data: {
        bookingId,
        shortCode,
        status: finalStatus,
        totalPrice: calculatedTotal,
        depositAmount: calculatedDeposit,
        customerEmail: targetUser.email,
        createdNewAccount,
        tempPassword,
      },
    });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    if (
      ["PHOTOGRAPHER_ON_LEAVE", "STUDIO_CAPACITY_FULL", "SLOT_CONFLICT", "OUTDOOR_BUFFER_CONFLICT", "SCHEDULE_LOCK_TIMEOUT"].includes(
        error?.code
      )
    ) {
      return res.status(409).json({ success: false, error: error.message });
    }
    console.error("Lỗi createBookingAdmin:", error);
    return res.status(500).json({ success: false, error: "Lỗi máy chủ khi tạo đơn đặt lịch hộ khách." });
  }
}

/**
 * PATCH /api/admin/bookings/:id/admin-cancel
 * Admin hủy đơn theo nghiệp vụ chuyên sâu:
 * - LOI_STUDIO: Bỏ qua mọi mốc thời gian, giải phóng lịch và kích hoạt hoàn 100% tiền đã thu (CHO_HOAN_TIEN).
 * - NO_SHOW: Khách tự ý không đến chụp -> Đóng đơn và ghi nhận MAT_COC 100%.
 * - KHACH_HUY: Admin hủy hộ khách (hỗ trợ chọn phương án REFUND / CREDIT / FORFEIT).
 */
export async function adminCancelBooking(req, res) {
  try {
    const { id } = req.params;
    const { cancelType = "LOI_STUDIO", reason = "", resolution = "REFUND" } = req.body || {};
    const cleanReason = String(reason || "").trim().slice(0, 500);
    const shortCode = id.slice(0, 8).toUpperCase();

    const txRes = await withTransaction(async (conn) => {
      const [rows] = await conn.query(`SELECT * FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1 FOR UPDATE`, [id]);
      const booking = rows[0];
      if (!booking) {
        const err = new Error("Không tìm thấy đơn đặt lịch.");
        err.statusCode = 404;
        throw err;
      }

      if (["HOAN_THANH", "DA_HUY"].includes(booking.trang_thai)) {
        const err = new Error(`Không thể hủy đơn đã ở trạng thái "${booking.trang_thai}".`);
        err.statusCode = 400;
        throw err;
      }

      const paidAmount = Number(booking.so_tien_da_tra || 0);
      const hasPaid = paidAmount > 0 || booking.trang_thai !== "CHO_XAC_NHAN";
      const effectivePaid = paidAmount > 0 ? paidAmount : hasPaid ? Number(booking.tien_coc || 0) : 0;

      let nextDepositStatus = "CHUA_COC";
      let nextCancelReason = "KHACH_HUY";
      let nextRefundAmount = 0;
      let nextCreditExpiresAt = null;
      let noteText = "";
      let customerTitle = "Lịch chụp đã được cập nhật hủy";
      let customerMsg = "";

      if (cancelType === "LOI_STUDIO") {
        nextCancelReason = "LOI_STUDIO";
        if (booking.trang_thai !== "CHO_XAC_NHAN" && effectivePaid > 0) {
          nextDepositStatus = "CHO_HOAN_TIEN";
          nextRefundAmount = effectivePaid;
          noteText = `[Admin hủy do lỗi Studio -> Ưu tiên hoàn 100% (${effectivePaid.toLocaleString("vi-VN")} VNĐ)]: ${cleanReason || "Sự cố vận hành / thiết bị"}`;
          customerTitle = "Studio xin lỗi & hoàn 100% tiền cọc";
          customerMsg = `Rất xin lỗi! Đơn #${shortCode} phải hủy do sự cố từ Studio (${cleanReason || "vận hành"}). Bơ Studio đang ưu tiên hoàn 100% số tiền ${effectivePaid.toLocaleString("vi-VN")} VNĐ cho bạn.`;
        } else {
          nextDepositStatus = "CHUA_COC";
          noteText = `[Admin hủy đơn chưa cọc do lỗi Studio]: ${cleanReason || "Sự cố vận hành"}`;
          customerMsg = `Đơn giữ chỗ #${shortCode} đã được Studio hủy do điều chỉnh vận hành (${cleanReason || "lịch phòng chụp"}).`;
        }
      } else if (cancelType === "NO_SHOW") {
        if (booking.trang_thai === "CHO_XAC_NHAN") {
          const err = new Error("Chỉ có thể đánh dấu Không đến (No-show) cho đơn đã đặt cọc.");
          err.statusCode = 400;
          throw err;
        }
        nextCancelReason = "NO_SHOW";
        nextDepositStatus = "MAT_COC";
        nextRefundAmount = 0;
        noteText = `[Admin đánh dấu Khách không đến (No-show) -> Mất 100% cọc (${effectivePaid.toLocaleString("vi-VN")} VNĐ)]: ${cleanReason || "Khách không đến chụp theo lịch hẹn"}`;
        customerTitle = "Đơn chụp bị đóng do không đến hẹn";
        customerMsg = `Đơn #${shortCode} đã bị đóng do không có mặt theo lịch hẹn (No-show). Khoản cọc không được hoàn lại theo chính sách Studio.`;
      } else {
        nextCancelReason = "KHACH_HUY";
        if (booking.trang_thai === "CHO_XAC_NHAN" || effectivePaid <= 0) {
          nextDepositStatus = "CHUA_COC";
          noteText = `[Admin hủy hộ khách (chưa cọc)]: ${cleanReason || "Theo yêu cầu khách"}`;
          customerMsg = `Đơn #${shortCode} đã được Quản trị viên hủy theo yêu cầu của bạn.`;
        } else if (resolution === "CREDIT") {
          nextDepositStatus = "BAO_LUU";
          nextCreditExpiresAt = addDaysDateVN(30);
          noteText = `[Admin hủy hộ khách -> Bảo lưu 100% cọc đến ${nextCreditExpiresAt}]: ${cleanReason || "Theo yêu cầu khách"}`;
          customerMsg = `Đơn #${shortCode} đã hủy và bảo lưu 100% cọc (${effectivePaid.toLocaleString("vi-VN")} VNĐ) đến hết ${nextCreditExpiresAt}.`;
        } else if (resolution === "FORFEIT") {
          nextDepositStatus = "MAT_COC";
          noteText = `[Admin hủy hộ khách -> Mất 100% cọc]: ${cleanReason || "Hủy sát giờ"}`;
          customerMsg = `Đơn #${shortCode} đã hủy theo chính sách không hoàn cọc.`;
        } else {
          nextDepositStatus = "CHO_HOAN_TIEN";
          nextRefundAmount = effectivePaid;
          noteText = `[Admin hủy hộ khách -> Hoàn 100% cọc (${effectivePaid.toLocaleString("vi-VN")} VNĐ)]: ${cleanReason || "Theo yêu cầu khách"}`;
          customerMsg = `Đơn #${shortCode} đã hủy. Studio đang xử lý hoàn ${effectivePaid.toLocaleString("vi-VN")} VNĐ cho bạn.`;
        }
      }

      const updatedNote = `${booking.ghi_chu_khach || ""}\n${noteText}`.trim();

      const [updRes] = await conn.query(
        `UPDATE don_dat_lich
         SET trang_thai = 'DA_HUY',
             trang_thai_coc = ?,
             so_tien_da_tra = CASE WHEN trang_thai = 'CHO_XAC_NHAN' THEN 0 ELSE so_tien_da_tra END,
             nguyen_nhan_huy = ?,
             so_tien_hoan = ?,
             han_bao_luu = ?,
             trang_thai_duyet_huy = 'KHONG_CAN',
             ghi_chu_khach = ?
         WHERE ma_don_dat_lich = ? AND trang_thai = ?`,
        [nextDepositStatus, nextCancelReason, nextRefundAmount, nextCreditExpiresAt, updatedNote, id, booking.trang_thai]
      );

      if (updRes.affectedRows === 1 && booking.trang_thai === "CHO_XAC_NHAN" && booking.ma_don_bao_luu_nguon) {
        await conn.query(
          `UPDATE don_dat_lich
           SET trang_thai_coc = CASE
             WHEN han_bao_luu IS NULL OR han_bao_luu >= CURDATE() THEN 'BAO_LUU'
             ELSE 'HET_HAN_BAO_LUU'
           END
           WHERE ma_don_dat_lich = ? AND trang_thai_coc = 'DA_SU_DUNG_BAO_LUU'`,
          [booking.ma_don_bao_luu_nguon]
        );
      }

      return { booking, nextDepositStatus, nextCancelReason, nextRefundAmount, nextCreditExpiresAt, customerTitle, customerMsg };
    });

    const { booking, nextDepositStatus, nextCancelReason, nextRefundAmount, nextCreditExpiresAt, customerTitle, customerMsg } = txRes;
    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: booking.ma_nguoi_dung,
      type: "BOOKING_CANCELLED",
      title: customerTitle,
      message: customerMsg,
      link: "/tai-khoan?tab=bookings",
    });
    notifyPhotographerByProfileId(booking.ma_nhiep_anh_gia, {
      type: "BOOKING_CANCELLED",
      title: cancelType === "NO_SHOW" ? "Ca chụp bị đóng (No-show)" : "Admin đã hủy ca chụp",
      message: `Đơn #${shortCode} ngày ${String(booking.ngay_chup).slice(0, 10)} (${booking.khung_gio}) đã được giải phóng (${nextCancelReason}).`,
      link: "/photographer",
    });
    recordAuditLog({
      actor: req.user,
      action: `ADMIN_CANCEL_${nextCancelReason}`,
      entityType: "BOOKING",
      entityId: id,
      summary: `Admin hủy đơn #${shortCode} (${nextCancelReason}) -> Dòng tiền: ${nextDepositStatus}, Hoàn: ${nextRefundAmount.toLocaleString("vi-VN")} VNĐ.`,
    });

    return res.json({
      success: true,
      message: `Đã xử lý hủy đơn #${shortCode} (${nextCancelReason}) và cập nhật trạng thái dòng tiền sang "${nextDepositStatus}".`,
      data: {
        status: "DA_HUY",
        depositStatus: nextDepositStatus,
        cancelReason: nextCancelReason,
        refundAmount: nextRefundAmount,
        creditExpiresAt: nextCreditExpiresAt,
      },
    });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    console.error("Lỗi adminCancelBooking:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi xử lý hủy đơn phía Quản trị." });
  }
}

/**
 * PATCH /api/admin/bookings/:id/review-cancellation
 * Admin phê duyệt yêu cầu ngoại lệ bất khả kháng (CHO_DUYET_NGOAI_LE) dưới khóa FOR UPDATE.
 */
export async function reviewCancellationException(req, res) {
  try {
    const { id } = req.params;
    const { decision, adminNote = "" } = req.body || {};

    if (!["APPROVE_CREDIT", "APPROVE_REFUND", "REJECT"].includes(decision)) {
      return res.status(400).json({
        success: false,
        error: "Quyết định phê duyệt không hợp lệ (chỉ nhận APPROVE_CREDIT, APPROVE_REFUND hoặc REJECT).",
      });
    }

    const cleanNote = String(adminNote || "").trim().slice(0, 400);
    const shortCode = id.slice(0, 8).toUpperCase();

    const txRes = await withTransaction(async (conn) => {
      const [rows] = await conn.query(`SELECT * FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1 FOR UPDATE`, [id]);
      const booking = rows[0];
      if (!booking) {
        const err = new Error("Không tìm thấy đơn đặt lịch.");
        err.statusCode = 404;
        throw err;
      }

      if (booking.trang_thai_duyet_huy !== "CHO_DUYET_NGOAI_LE") {
        const err = new Error("Đơn này không có yêu cầu ngoại lệ bất khả kháng đang chờ duyệt.");
        err.statusCode = 400;
        throw err;
      }

      const paidAmount = Number(booking.so_tien_da_tra > 0 ? booking.so_tien_da_tra : booking.tien_coc || 0);
      let nextDepositStatus = "MAT_COC";
      let nextRefundAmount = 0;
      let nextCreditExpiresAt = null;
      let nextReviewStatus = "TU_CHOI";
      let noteLine = "";
      let customerMsg = "";

      if (decision === "APPROVE_CREDIT") {
        nextDepositStatus = "BAO_LUU";
        nextCreditExpiresAt = addDaysDateVN(30);
        nextReviewStatus = "DA_DUYET";
        noteLine = `[Admin duyệt ngoại lệ -> Bảo lưu 100% cọc (${paidAmount.toLocaleString("vi-VN")} VNĐ) đến ${nextCreditExpiresAt}]: ${cleanNote || "Đủ minh chứng bất khả kháng"}`;
        customerMsg = `Yêu cầu ngoại lệ cho đơn #${shortCode} đã được duyệt! Tiền cọc ${paidAmount.toLocaleString("vi-VN")} VNĐ được bảo lưu đến hết ngày ${nextCreditExpiresAt}.`;
      } else if (decision === "APPROVE_REFUND") {
        nextDepositStatus = "CHO_HOAN_TIEN";
        nextRefundAmount = paidAmount;
        nextReviewStatus = "DA_DUYET";
        noteLine = `[Admin duyệt ngoại lệ -> Hoàn 100% cọc (${paidAmount.toLocaleString("vi-VN")} VNĐ)]: ${cleanNote || "Đủ minh chứng bất khả kháng"}`;
        customerMsg = `Yêu cầu ngoại lệ cho đơn #${shortCode} đã được duyệt! Studio sẽ chuyển khoản hoàn 100% tiền cọc (${paidAmount.toLocaleString("vi-VN")} VNĐ) cho bạn.`;
      } else {
        nextDepositStatus = "MAT_COC";
        nextRefundAmount = 0;
        nextReviewStatus = "TU_CHOI";
        noteLine = `[Admin từ chối ngoại lệ -> Áp dụng mất cọc theo chính sách sát giờ]: ${cleanNote || "Chưa đủ minh chứng bất khả kháng"}`;
        customerMsg = `Yêu cầu ngoại lệ cho đơn #${shortCode} chưa được chấp thuận (${cleanNote || "chưa đủ minh chứng"}). Khoản cọc áp dụng theo chính sách hủy sát giờ.`;
      }

      const updatedNote = `${booking.ghi_chu_khach || ""}\n${noteLine}`.trim();

      await conn.query(
        `UPDATE don_dat_lich
         SET trang_thai_coc = ?,
             so_tien_hoan = ?,
             han_bao_luu = ?,
             trang_thai_duyet_huy = ?,
             ghi_chu_khach = ?
         WHERE ma_don_dat_lich = ? AND trang_thai_duyet_huy = 'CHO_DUYET_NGOAI_LE'`,
        [nextDepositStatus, nextRefundAmount, nextCreditExpiresAt, nextReviewStatus, updatedNote, id]
      );

      return { booking, nextDepositStatus, nextRefundAmount, nextCreditExpiresAt, nextReviewStatus, customerMsg };
    });

    const { booking, nextDepositStatus, nextRefundAmount, nextCreditExpiresAt, nextReviewStatus, customerMsg } = txRes;
    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: booking.ma_nguoi_dung,
      type: "CANCELLATION_REVIEWED",
      title: nextReviewStatus === "DA_DUYET" ? "Ngoại lệ hủy lịch đã được duyệt" : "Kết quả xem xét ngoại lệ hủy lịch",
      message: customerMsg,
      link: "/tai-khoan?tab=bookings",
    });
    recordAuditLog({
      actor: req.user,
      action: `REVIEW_EXCEPTION_${decision}`,
      entityType: "BOOKING",
      entityId: id,
      summary: `Admin xử lý ngoại lệ đơn #${shortCode}: ${decision} -> ${nextDepositStatus} (Hoàn: ${nextRefundAmount.toLocaleString("vi-VN")} VNĐ).`,
    });

    return res.json({
      success: true,
      message: "Đã cập nhật kết quả phê duyệt ngoại lệ thành công!",
      data: {
        depositStatus: nextDepositStatus,
        refundAmount: nextRefundAmount,
        creditExpiresAt: nextCreditExpiresAt,
        cancelReviewStatus: nextReviewStatus,
      },
    });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    console.error("Lỗi reviewCancellationException:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi phê duyệt ngoại lệ hủy lịch." });
  }
}

/**
 * PATCH /api/admin/bookings/:id/confirm-refund
 * Admin xác nhận hoàn tiền cọc cho khách (CHO_HOAN_TIEN -> DA_HOAN_TIEN) dưới khóa FOR UPDATE.
 * Hỗ trợ 2 chế độ:
 *   - refundMethod = "VNPAY": Gọi VNPay Refund API v2.1.0 Sandbox/Production bằng giao dịch gốc trong `giao_dich_thanh_toan`.
 *   - refundMethod = "MANUAL" (mặc định): Xác nhận đối soát đã chuyển khoản ngân hàng bên ngoài.
 */
export async function confirmRefundCompleted(req, res) {
  try {
    const { id } = req.params;
    const { refundMethod = "MANUAL", transferRef = "", note = "" } = req.body || {};
    const method = String(refundMethod || "MANUAL").toUpperCase() === "VNPAY" ? "VNPAY" : "MANUAL";
    const shortCode = id.slice(0, 8).toUpperCase();
    const cleanRef = String(transferRef || "").trim().slice(0, 120);
    const cleanNote = String(note || "").trim().slice(0, 300);

    let vnpayResult = null;

    if (method === "VNPAY") {
      // Kiểm tra điều kiện và tra cứu giao dịch gốc trước khi gọi mạng ra ngoài (không giữ khóa DB khi gọi HTTP)
      const [preRows] = await pool.query(
        `SELECT ma_don_dat_lich, trang_thai_coc, so_tien_hoan FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1`,
        [id]
      );
      const preBooking = preRows[0];
      if (!preBooking) {
        return res.status(404).json({ success: false, error: "Không tìm thấy đơn đặt lịch." });
      }
      if (preBooking.trang_thai_coc !== "CHO_HOAN_TIEN") {
        return res.status(400).json({
          success: false,
          error: `Chỉ có thể hoàn tiền cho đơn đang ở trạng thái "CHO_HOAN_TIEN" (hiện tại: ${preBooking.trang_thai_coc}).`,
        });
      }

      const refundAmount = Number(preBooking.so_tien_hoan || 0);
      if (refundAmount <= 0) {
        return res.status(400).json({ success: false, error: "Số tiền cần hoàn của đơn bằng 0 VNĐ." });
      }

      const [txRows] = await pool.query(
        `SELECT ma_tham_chieu, ma_giao_dich_cong, so_tien, ma_ngan_hang, ngay_tao
         FROM giao_dich_thanh_toan
         WHERE ma_don_dat_lich = ? AND cong_thanh_toan = 'VNPAY' AND loai_thanh_toan = 'DEPOSIT'
         ORDER BY ngay_tao DESC LIMIT 1`,
        [id]
      );
      const vnpTx = txRows[0];
      if (!vnpTx) {
        return res.status(400).json({
          success: false,
          error: "Đơn này không có giao dịch đặt cọc qua VNPay. Vui lòng chọn xác nhận hoàn tiền thủ công.",
        });
      }
      if (refundAmount > Number(vnpTx.so_tien || 0)) {
        return res.status(400).json({
          success: false,
          error: `Số tiền hoàn (${refundAmount.toLocaleString("vi-VN")} VNĐ) vượt quá số tiền giao dịch VNPay gốc (${Number(vnpTx.so_tien).toLocaleString("vi-VN")} VNĐ).`,
        });
      }

      const clientIp =
        String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
        req.socket?.remoteAddress ||
        "127.0.0.1";

      vnpayResult = await requestVnpayRefund({
        txnRef: vnpTx.ma_tham_chieu,
        transactionNo: vnpTx.ma_giao_dich_cong || "0",
        amountVnd: refundAmount,
        originalAmountVnd: Number(vnpTx.so_tien || refundAmount),
        transactionDate: vnpTx.ngay_tao,
        orderInfo: `Hoan tien coc Bo Studio don ${shortCode}${cleanNote ? ` - ${cleanNote}` : ""}`,
        createBy: req.user?.email || req.user?.fullName || "admin",
        ipAddr: clientIp,
      });

      if (!vnpayResult.ok) {
        return res.status(400).json({
          success: false,
          error: `VNPay Refund không thành công (mã ${vnpayResult.responseCode}): ${vnpayResult.message}`,
          vnpay: {
            responseCode: vnpayResult.responseCode,
            message: vnpayResult.message,
            requestId: vnpayResult.requestId,
          },
        });
      }
    }

    const txRes = await withTransaction(async (conn) => {
      const [rows] = await conn.query(`SELECT * FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1 FOR UPDATE`, [id]);
      const booking = rows[0];
      if (!booking) {
        const err = new Error("Không tìm thấy đơn đặt lịch.");
        err.statusCode = 404;
        throw err;
      }

      if (booking.trang_thai_coc !== "CHO_HOAN_TIEN") {
        const err = new Error(
          `Chỉ có thể xác nhận hoàn tiền cho đơn đang ở trạng thái "CHO_HOAN_TIEN" (hiện tại: ${booking.trang_thai_coc}).`
        );
        err.statusCode = 400;
        throw err;
      }

      const refundAmount = Number(booking.so_tien_hoan || 0);
      const effectiveRef =
        method === "VNPAY"
          ? vnpayResult?.vnpTransactionNo || vnpayResult?.requestId || ""
          : cleanRef;

      const noteParts = [
        method === "VNPAY"
          ? `Đã hoàn ${refundAmount.toLocaleString("vi-VN")} VNĐ qua VNPay Refund API`
          : `Đã chuyển khoản hoàn ${refundAmount.toLocaleString("vi-VN")} VNĐ`,
      ];
      if (effectiveRef) noteParts.push(`Mã GD: ${effectiveRef}`);
      if (cleanNote) noteParts.push(`Ghi chú: ${cleanNote}`);
      const noteLine = `[${noteParts.join(" · ")}]`;
      const updatedNote = `${booking.ghi_chu_khach || ""}\n${noteLine}`.trim();

      await conn.query(
        `UPDATE don_dat_lich SET trang_thai_coc = 'DA_HOAN_TIEN', ghi_chu_khach = ? WHERE ma_don_dat_lich = ? AND trang_thai_coc = 'CHO_HOAN_TIEN'`,
        [updatedNote, id]
      );

      return { booking, refundAmount, effectiveRef };
    });

    const { booking, refundAmount, effectiveRef } = txRes;
    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: booking.ma_nguoi_dung,
      type: "REFUND_COMPLETED",
      title: method === "VNPAY" ? "Đã hoàn tiền cọc qua VNPay" : "Đã chuyển khoản hoàn tiền cọc",
      message:
        method === "VNPAY"
          ? `Bơ Studio đã gửi lệnh hoàn ${refundAmount.toLocaleString("vi-VN")} VNĐ qua cổng VNPay cho đơn #${shortCode}${effectiveRef ? ` (Mã GD hoàn: ${effectiveRef})` : ""}.`
          : `Bơ Studio đã hoàn tất chuyển khoản ${refundAmount.toLocaleString("vi-VN")} VNĐ cho đơn #${shortCode}${effectiveRef ? ` (Mã GD: ${effectiveRef})` : ""}.`,
      link: "/tai-khoan?tab=bookings",
    });
    recordAuditLog({
      actor: req.user,
      action: method === "VNPAY" ? "CONFIRM_REFUND_VNPAY" : "CONFIRM_REFUND_COMPLETED",
      entityType: "BOOKING",
      entityId: id,
      summary:
        method === "VNPAY"
          ? `Hoàn tiền tự động qua VNPay ${refundAmount.toLocaleString("vi-VN")} VNĐ cho đơn #${shortCode}${effectiveRef ? ` (Mã GD: ${effectiveRef})` : ""}.`
          : `Xác nhận đã hoàn tiền thủ công ${refundAmount.toLocaleString("vi-VN")} VNĐ cho đơn #${shortCode}${effectiveRef ? ` (${effectiveRef})` : ""}.`,
    });

    return res.json({
      success: true,
      refundMethod: method,
      vnpay: vnpayResult
        ? {
            responseCode: vnpayResult.responseCode,
            requestId: vnpayResult.requestId,
            vnpTransactionNo: vnpayResult.vnpTransactionNo,
            transactionType: vnpayResult.transactionType,
          }
        : null,
      message:
        method === "VNPAY"
          ? `Đã hoàn ${refundAmount.toLocaleString("vi-VN")} VNĐ qua VNPay Sandbox thành công${effectiveRef ? ` (Mã GD: ${effectiveRef})` : ""}!`
          : `Đã xác nhận hoàn tất chuyển khoản ${refundAmount.toLocaleString("vi-VN")} VNĐ cho khách hàng!`,
    });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    console.error("Lỗi confirmRefundCompleted:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi xác nhận hoàn tiền." });
  }
}
