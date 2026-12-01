/**
 * @file backend/src/controllers/booking.controller.js
 * @description RESTful API xử lý Đặt lịch, Kiểm tra slot, Khách tự Hủy/Đổi lịch,
 * Quyết toán 100%, State Machine trạng thái đơn & Đổi thợ ảnh an toàn.
 */

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { pool, withTransaction, withScheduleLock } from "../config/db.js";
import { generateVietQRUrl, generateTransferDescription } from "../utils/vietqr.js";
import { sendStudioEmail, getBookingConfirmationEmail } from "../utils/email/index.js";
import { emitNotification, notifyPhotographerByProfileId, recordAuditLog } from "../utils/realtime.js";
import {
  HOLD_EXPIRATION_MINUTES,
  MAX_STUDIO_CAPACITY,
  TIME_SLOTS_ORDER,
  ACTIVE_BOOKING_CONDITION,
  isValidTimeSlot,
  isValidFutureBookingDate,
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
    const excludeSql = excludeBookingId ? "AND b.id <> ?" : "";

    if (conceptId) {
      const [cRows] = await pool.query(`SELECT location FROM concepts WHERE id = ? LIMIT 1`, [conceptId]);
      if (cRows[0] && isOutdoorLocation(cRows[0].location)) {
        isCustomerConceptOutdoor = true;
        if (!isStudioLocation(cRows[0].location)) {
          checkStudioCapacity = false;
        }
      }
    }

    if (checkStudioCapacity) {
      const capParams = excludeBookingId ? [date, excludeBookingId] : [date];
      const [studioBookings] = await pool.query(
        `SELECT b.time_slot
         FROM bookings b
         LEFT JOIN concepts c ON c.id = b.concept_id
         WHERE b.booking_date = ?
           ${excludeSql}
           AND ${ACTIVE_BOOKING_CONDITION}
           AND (b.concept_id IS NULL OR LOWER(c.location) LIKE '%studio%')`,
        capParams
      );

      const studioSlotCounts = {};
      for (const b of studioBookings) {
        studioSlotCounts[b.time_slot] = (studioSlotCounts[b.time_slot] || 0) + 1;
        if (studioSlotCounts[b.time_slot] >= MAX_STUDIO_CAPACITY) {
          blockedSlotsSet.add(b.time_slot);
        }
      }
    }

    if (photographerId === "auto") {
      const [allPhotographers] = await pool.query(`SELECT id FROM photographers`);
      if (allPhotographers.length > 0) {
        const autoParams = excludeBookingId ? [date, excludeBookingId] : [date];
        const [allBookings] = await pool.query(
          `SELECT b.photographer_id, b.time_slot, c.location
           FROM bookings b
           LEFT JOIN concepts c ON c.id = b.concept_id
           WHERE b.booking_date = ? ${excludeSql} AND ${ACTIVE_BOOKING_CONDITION}`,
          autoParams
        );

        const photogBlockedMap = {};
        for (const p of allPhotographers) photogBlockedMap[p.id] = new Set();

        for (const b of allBookings) {
          if (!photogBlockedMap[b.photographer_id]) continue;
          photogBlockedMap[b.photographer_id].add(b.time_slot);
          if (isOutdoorLocation(b.location) || isCustomerConceptOutdoor) {
            const { prevSlot, nextSlot } = getAdjacentTimeSlots(b.time_slot);
            if (prevSlot) photogBlockedMap[b.photographer_id].add(prevSlot);
            if (nextSlot) photogBlockedMap[b.photographer_id].add(nextSlot);
          }
        }

        const [onLeaveRows] = await pool.query(
          `SELECT photographer_id FROM photographer_leaves WHERE date = ?`,
          [date]
        );
        for (const l of onLeaveRows) {
          if (photogBlockedMap[l.photographer_id]) {
            for (const slot of TIME_SLOTS_ORDER) photogBlockedMap[l.photographer_id].add(slot);
          }
        }

        for (const slot of TIME_SLOTS_ORDER) {
          const busyPhotogCount = allPhotographers.filter((p) => photogBlockedMap[p.id]?.has(slot)).length;
          if (busyPhotogCount >= allPhotographers.length) {
            blockedSlotsSet.add(slot);
          }
        }
      }
    } else {
      const [leaveRows] = await pool.query(
        `SELECT id FROM photographer_leaves WHERE photographer_id = ? AND date = ? LIMIT 1`,
        [photographerId, date]
      );
      if (leaveRows.length > 0) {
        return res.json({ success: true, data: [...TIME_SLOTS_ORDER] });
      }

      const busyParams = excludeBookingId ? [date, photographerId, excludeBookingId] : [date, photographerId];
      const [busyBookings] = await pool.query(
        `SELECT b.time_slot, c.location
         FROM bookings b
         LEFT JOIN concepts c ON c.id = b.concept_id
         WHERE b.booking_date = ? AND b.photographer_id = ? ${excludeSql} AND ${ACTIVE_BOOKING_CONDITION}`,
        busyParams
      );

      for (const b of busyBookings) {
        blockedSlotsSet.add(b.time_slot);
        if (isOutdoorLocation(b.location) || isCustomerConceptOutdoor) {
          const { prevSlot, nextSlot } = getAdjacentTimeSlots(b.time_slot);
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

    const { serviceId, conceptId, photographerId, bookingDate, timeSlot, clientNote, paymentMethod } = req.body;
    const session = req.user;

    if (!serviceId || !photographerId || !bookingDate || !timeSlot) {
      return res.status(400).json({ success: false, error: "Thiếu thông tin đặt lịch bắt buộc." });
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

    const [serviceRows] = await pool.query(`SELECT * FROM services WHERE id = ? LIMIT 1`, [serviceId]);
    const service = serviceRows[0];
    if (!service) {
      return res.status(404).json({ success: false, error: "Gói dịch vụ đã chọn không tồn tại trong hệ thống." });
    }

    let calculatedTotal = Number(service.base_price);
    let isStudioSession = true;
    let isCurrentOutdoor = false;
    let selectedConcept = null;

    if (conceptId) {
      const [cRows] = await pool.query(
        `SELECT * FROM concepts WHERE id = ? AND service_id = ? LIMIT 1`,
        [conceptId, serviceId]
      );
      selectedConcept = cRows[0];
      if (!selectedConcept) {
        return res.status(400).json({ success: false, error: "Concept đã chọn không thuộc gói dịch vụ này." });
      }
      calculatedTotal += Number(selectedConcept.extra_price);
      isCurrentOutdoor = isOutdoorLocation(selectedConcept.location);
      isStudioSession = isStudioLocation(selectedConcept.location);
    }

    const calculatedDeposit = Math.round(calculatedTotal * 0.3);
    const expiresAt = new Date(Date.now() + HOLD_EXPIRATION_MINUTES * 60 * 1000);
    const { prevSlot, nextSlot } = getAdjacentTimeSlots(timeSlot);
    const adjacentSlots = [prevSlot, nextSlot].filter(Boolean);

    let assignedPhotographerId = photographerId;
    const bookingId = uuidv4();
    const albumId = uuidv4();

    await withScheduleLock(bookingDate, async (conn) => {
      // Nếu khách chọn "Studio tự sắp xếp", thực hiện tìm thợ rảnh ngay bên trong khóa giao dịch để chống Race Condition
      if (assignedPhotographerId === "auto" || !assignedPhotographerId) {
        const [allPhotographers] = await conn.query(`SELECT id FROM photographers FOR UPDATE`);
        if (allPhotographers.length === 0) {
          const emptyErr = new Error("Hệ thống hiện chưa có thợ ảnh nào khả dụng.");
          emptyErr.statusCode = 400;
          throw emptyErr;
        }

        const [busyBookings] = await conn.query(
          `SELECT b.photographer_id FROM bookings b
           WHERE b.booking_date = ? AND b.time_slot = ? AND ${ACTIVE_BOOKING_CONDITION} FOR UPDATE`,
          [bookingDate, timeSlot]
        );
        const busySet = new Set(busyBookings.map((b) => b.photographer_id));

        if (adjacentSlots.length > 0) {
          const placeholders = adjacentSlots.map(() => "?").join(",");
          const [adjRows] = await conn.query(
            `SELECT b.photographer_id, c.location
             FROM bookings b
             LEFT JOIN concepts c ON c.id = b.concept_id
             WHERE b.booking_date = ? AND b.time_slot IN (${placeholders}) AND ${ACTIVE_BOOKING_CONDITION} FOR UPDATE`,
            [bookingDate, ...adjacentSlots]
          );
          for (const adj of adjRows) {
            if (isCurrentOutdoor || isOutdoorLocation(adj.location)) busySet.add(adj.photographer_id);
          }
        }

        const [onLeaveRows] = await conn.query(
          `SELECT photographer_id FROM photographer_leaves WHERE date = ? FOR UPDATE`,
          [bookingDate]
        );
        for (const l of onLeaveRows) busySet.add(l.photographer_id);

        const freePhotographer = allPhotographers.find((p) => !busySet.has(p.id));
        if (!freePhotographer) {
          const noFreeErr = new Error(
            "Tất cả thợ ảnh của studio đều đã kín lịch, đang nghỉ phép hoặc bận di chuyển ngoại cảnh vào khung giờ này. Vui lòng chọn khung giờ khác."
          );
          noFreeErr.code = "NO_FREE_PHOTOGRAPHER";
          throw noFreeErr;
        }
        assignedPhotographerId = freePhotographer.id;
      }

      // Kiểm tra toàn diện ngày nghỉ + công suất phòng + trùng ca + đệm ngoại cảnh với khóa dòng FOR UPDATE
      await validateScheduleAvailability(conn, {
        photographerId: assignedPhotographerId,
        bookingDate,
        timeSlot,
        isStudioSession,
        isCurrentOutdoor,
        forUpdate: true,
      });

      await conn.query(
        `INSERT INTO bookings (id, user_id, service_id, concept_id, photographer_id, booking_date, time_slot, total_price, deposit_amount, paid_amount, payment_method, status, client_note, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'CHO_XAC_NHAN', ?, ?)`,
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
          paymentMethod || "VIETQR",
          clientNote ? String(clientNote).trim() : null,
          expiresAt,
        ]
      );

      await conn.query(
        `INSERT INTO albums (id, booking_id, title, status) VALUES (?, ?, ?, 'CHO_KHACH_DUYET')`,
        [albumId, bookingId, `Bộ ảnh ${service.name} — ${session.fullName}`]
      );
    });

    try {
      const [pRows] = await pool.query(`SELECT full_name FROM photographers WHERE id = ? LIMIT 1`, [assignedPhotographerId]);
      const transferDesc = generateTransferDescription(bookingId);
      const vietqrUrl = generateVietQRUrl(calculatedDeposit, transferDesc);

      sendStudioEmail({
        to: session.email,
        subject: `[Bơ Studio] Xác nhận đặt lịch chụp thành công #${bookingId.replace(/-/g, "").slice(0, 8).toUpperCase()}`,
        html: getBookingConfirmationEmail({
          customerName: session.fullName,
          bookingId,
          serviceName: service.name,
          conceptName: selectedConcept?.name || null,
          photographerName: pRows[0]?.full_name || "Bơ Studio",
          bookingDate,
          timeSlot,
          totalPrice: calculatedTotal,
          depositAmount: calculatedDeposit,
          vietqrUrl,
        }),
      }).catch((err) => console.warn("[Email Notice] Lỗi gửi email đặt lịch:", err?.message));
    } catch (mailErr) {
      console.warn("[Email Notice] Lỗi chuẩn bị email đặt lịch:", mailErr?.message);
    }

    emitNotification({
      recipientRole: "ADMIN",
      type: "NEW_BOOKING",
      title: "Đơn đặt lịch chụp mới",
      message: `${session.fullName} vừa đặt gói ${service.name} ngày ${bookingDate} (${timeSlot}).`,
      link: "/admin/bookings",
    });
    notifyPhotographerByProfileId(assignedPhotographerId, {
      type: "NEW_ASSIGNED_BOOKING",
      title: "Ca chụp mới được phân công",
      message: `Khách ${session.fullName} vừa đặt gói ${service.name} ngày ${bookingDate} (${timeSlot}) — đang chờ xác nhận cọc.`,
      link: "/photographer",
    });
    recordAuditLog({
      actor: session,
      action: "CREATE_BOOKING",
      entityType: "BOOKING",
      entityId: bookingId,
      summary: `Đặt lịch mới gói ${service.name} ngày ${bookingDate} (${timeSlot}), tổng ${calculatedTotal.toLocaleString("vi-VN")} VNĐ.`,
    });

    return res.status(201).json({
      success: true,
      bookingId,
      expiresAt: expiresAt.toISOString(),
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
export async function getMyBookings(req, res) {
  try {
    await autoCancelExpiredBookings();

    const [rows] = await pool.query(
      `SELECT b.*,
        s.name AS service_name, s.duration AS service_duration,
        c.name AS concept_name, c.image_url AS concept_image_url, c.location AS concept_location,
        p.full_name AS photographer_name, p.avatar_url AS photographer_avatar_url, p.specialty AS photographer_specialty,
        a.id AS album_id, a.status AS album_status,
        (SELECT COUNT(*) FROM photos ph WHERE ph.album_id = a.id) AS album_photos_count,
        r.id AS review_id, r.service_rating, r.photographer_rating, r.comment AS review_comment, r.created_at AS review_created_at
       FROM bookings b
       INNER JOIN services s ON s.id = b.service_id
       LEFT JOIN concepts c ON c.id = b.concept_id
       INNER JOIN photographers p ON p.id = b.photographer_id
       LEFT JOIN albums a ON a.booking_id = b.id
       LEFT JOIN reviews r ON r.booking_id = b.id
       WHERE b.user_id = ?
       ORDER BY b.booking_date DESC, b.created_at DESC`,
      [req.user.userId]
    );

    const data = rows.map((b) => {
      const totalPrice = Number(b.total_price);
      const depositAmount = Number(b.deposit_amount);
      const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(b.status);
      const paidAmount = Number(
        b.paid_amount > 0 ? b.paid_amount : b.is_fully_paid ? totalPrice : isDeposited ? depositAmount : 0
      );
      const remainingAmount = Math.max(0, totalPrice - paidAmount);

      return {
        id: b.id,
        bookingDate: b.booking_date,
        timeSlot: b.time_slot,
        totalPrice,
        depositAmount,
        paidAmount,
        remainingAmount,
        isFullyPaid: Boolean(b.is_fully_paid) && remainingAmount === 0,
        finalPaidAt: b.final_paid_at || null,
        paymentMethod: b.payment_method,
        status: b.status,
        clientNote: b.client_note,
        expiresAt: b.expires_at,
        createdAt: b.created_at,
        service: { id: b.service_id, name: b.service_name, duration: b.service_duration },
        concept: b.concept_id
          ? { id: b.concept_id, name: b.concept_name, imageUrl: b.concept_image_url, location: b.concept_location }
          : null,
        photographer: {
          id: b.photographer_id,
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
              serviceRating: Number(b.service_rating),
              photographerRating: Number(b.photographer_rating),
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
export async function cancelMyBooking(req, res) {
  try {
    await autoCancelExpiredBookings();
    const { id } = req.params;
    const { reason } = req.body || {};

    const [rows] = await pool.query(`SELECT * FROM bookings WHERE id = ? LIMIT 1`, [id]);
    const booking = rows[0];
    if (!booking) return res.status(404).json({ success: false, error: "Không tìm thấy đơn đặt lịch." });

    if (booking.user_id !== req.user.userId && req.user.role !== "ADMIN") {
      return res.status(403).json({ success: false, error: "Bạn không có quyền hủy đơn đặt lịch này." });
    }

    if (!["CHO_XAC_NHAN", "DA_COC"].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        error: `Không thể tự hủy đơn khi đang ở trạng thái "${booking.status}". Vui lòng liên hệ Studio để hỗ trợ.`,
      });
    }

    const policyNote =
      booking.status === "DA_COC"
        ? `[Khách tự hủy sau khi cọc - áp dụng chính sách cọc]: ${reason || "Khách yêu cầu hủy"}`
        : `[Khách tự hủy đơn chờ cọc]: ${reason || "Khách đặt nhầm / đổi ý"}`;

    const updatedNote = `${booking.client_note || ""}\n${policyNote}`.trim();

    await pool.query(`UPDATE bookings SET status = 'DA_HUY', client_note = ? WHERE id = ?`, [updatedNote, id]);

    emitNotification({
      recipientRole: "ADMIN",
      type: "BOOKING_CANCELLED",
      title: "Khách hàng vừa tự hủy lịch",
      message: `${req.user.fullName} đã hủy đơn #${id.slice(0, 8).toUpperCase()} (${reason || "Không ghi lý do"}).`,
      link: "/admin/bookings",
    });
    notifyPhotographerByProfileId(booking.photographer_id, {
      type: "BOOKING_CANCELLED",
      title: "Khách hàng vừa hủy ca chụp",
      message: `Đơn #${id.slice(0, 8).toUpperCase()} ngày ${String(booking.booking_date).slice(0, 10)} (${booking.time_slot}) đã bị hủy.`,
      link: "/photographer",
    });
    recordAuditLog({
      actor: req.user,
      action: "CANCEL_BOOKING",
      entityType: "BOOKING",
      entityId: id,
      summary: `Hủy đơn #${id.slice(0, 8).toUpperCase()} từ trạng thái ${booking.status}.`,
    });

    return res.json({
      success: true,
      message:
        booking.status === "DA_COC"
          ? "Đã hủy lịch chụp thành công. Khoản cọc sẽ được xử lý theo chính sách bảo lưu/hủy lịch của Bơ Studio."
          : "Đã hủy đơn tạm giữ chỗ và giải phóng khung giờ thành công!",
    });
  } catch (error) {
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
      `SELECT b.*, c.location AS concept_location
       FROM bookings b
       LEFT JOIN concepts c ON c.id = b.concept_id
       WHERE b.id = ? LIMIT 1`,
      [id]
    );
    const booking = rows[0];
    if (!booking) return res.status(404).json({ success: false, error: "Không tìm thấy đơn đặt lịch." });

    if (booking.user_id !== req.user.userId && req.user.role !== "ADMIN") {
      return res.status(403).json({ success: false, error: "Bạn không có quyền đổi lịch cho đơn này." });
    }

    if (!["CHO_XAC_NHAN", "DA_COC"].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        error: "Chỉ có thể đổi lịch khi đơn đang chờ cọc hoặc đã cọc (chưa bắt đầu chụp).",
      });
    }

    if (booking.status === "DA_COC" && !isAtLeastHoursBeforeBooking(booking.booking_date, booking.time_slot, 24)) {
      return res.status(400).json({
        success: false,
        error: "Chỉ hỗ trợ đổi lịch trực tuyến trước giờ bắt đầu chụp tối thiểu 24 giờ. Vui lòng liên hệ hotline Studio để hỗ trợ gấp.",
      });
    }

    const oldDate = String(booking.booking_date).slice(0, 10);
    const oldSlot = booking.time_slot;

    await withScheduleLock(bookingDate, async (conn) => {
      await validateScheduleAvailability(conn, {
        photographerId: booking.photographer_id,
        bookingDate,
        timeSlot,
        isStudioSession: isStudioLocation(booking.concept_location),
        isCurrentOutdoor: isOutdoorLocation(booking.concept_location),
        excludeBookingId: booking.id,
        forUpdate: true,
      });

      const updatedNote = `${booking.client_note || ""}\n[Đổi lịch từ ${oldDate} (${oldSlot}) sang ${bookingDate} (${timeSlot})]`.trim();

      await conn.query(
        `UPDATE bookings SET booking_date = ?, time_slot = ?, client_note = ? WHERE id = ?`,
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
    notifyPhotographerByProfileId(booking.photographer_id, {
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
      whereClauses.push("b.status = ?");
      whereParams.push(String(req.query.status));
    }
    if (req.query.photographerId && req.query.photographerId !== "ALL") {
      whereClauses.push("b.photographer_id = ?");
      whereParams.push(String(req.query.photographerId));
    }
    if (req.query.date) {
      whereClauses.push("b.booking_date = ?");
      whereParams.push(String(req.query.date).slice(0, 10));
    }
    const whereSql = whereClauses.join(" AND ");

    let total = 0;
    if (hasPagination) {
      const [countRows] = await pool.query(
        `SELECT COUNT(*) AS cnt FROM bookings b WHERE ${whereSql}`,
        whereParams
      );
      total = Number(countRows[0]?.cnt || 0);
    }

    const limitSql = hasPagination ? " LIMIT ? OFFSET ?" : "";
    const queryParams = hasPagination ? [...whereParams, limit, offset] : whereParams;

    const [rows] = await pool.query(
      `SELECT b.*,
        u.full_name AS customer_name, u.phone AS customer_phone, u.email AS customer_email,
        s.name AS service_name,
        c.name AS concept_name, c.location AS concept_location,
        p.full_name AS photographer_name,
        a.id AS album_id
       FROM bookings b
       INNER JOIN users u ON u.id = b.user_id
       INNER JOIN services s ON s.id = b.service_id
       LEFT JOIN concepts c ON c.id = b.concept_id
       INNER JOIN photographers p ON p.id = b.photographer_id
       LEFT JOIN albums a ON a.booking_id = b.id
       WHERE ${whereSql}
       ORDER BY b.booking_date DESC, b.created_at DESC${limitSql}`,
      queryParams
    );

    const data = rows.map((b) => {
      const totalPrice = Number(b.total_price);
      const depositAmount = Number(b.deposit_amount);
      const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(b.status);
      const paidAmount = Number(
        b.paid_amount > 0 ? b.paid_amount : b.is_fully_paid ? totalPrice : isDeposited ? depositAmount : 0
      );
      const remainingAmount = Math.max(0, totalPrice - paidAmount);

      return {
        id: b.id,
        customerName: b.customer_name,
        customerPhone: b.customer_phone,
        customerEmail: b.customer_email,
        serviceName: b.service_name,
        conceptName: b.concept_name || null,
        conceptLocation: b.concept_location || null,
        photographerId: b.photographer_id,
        photographerName: b.photographer_name,
        bookingDate: b.booking_date,
        timeSlot: b.time_slot,
        totalPrice,
        depositAmount,
        paidAmount,
        remainingAmount,
        isFullyPaid: Boolean(b.is_fully_paid) && remainingAmount === 0,
        finalPaidAt: b.final_paid_at || null,
        paymentMethod: b.payment_method,
        status: b.status,
        clientNote: b.client_note,
        hasAlbum: Boolean(b.album_id),
        albumId: b.album_id || null,
        createdAt: b.created_at,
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
      `SELECT b.*, u.full_name AS customer_name, c.location AS concept_location
       FROM bookings b
       INNER JOIN users u ON u.id = b.user_id
       LEFT JOIN concepts c ON c.id = b.concept_id
       WHERE b.id = ? LIMIT 1`,
      [id]
    );
    const booking = rows[0];
    if (!booking) return res.status(404).json({ success: false, error: "Đơn đặt lịch không tồn tại." });

    const bookingDateStr = String(booking.booking_date).slice(0, 10);

    await withScheduleLock(bookingDateStr, async (conn) => {
      const [freshRows] = await conn.query(
        `SELECT status, expires_at, total_price, deposit_amount, paid_amount FROM bookings WHERE id = ? LIMIT 1 FOR UPDATE`,
        [id]
      );
      const fresh = freshRows[0];
      if (!fresh) {
        const err = new Error("Đơn đặt lịch không tồn tại.");
        err.statusCode = 404;
        throw err;
      }
      if (fresh.status !== "CHO_XAC_NHAN") {
        const err = new Error(
          `Chỉ có thể duyệt cọc cho đơn đang ở trạng thái CHO_XAC_NHAN (hiện tại: ${fresh.status}).`
        );
        err.statusCode = 400;
        throw err;
      }

      // Nếu đơn đã hết hạn 30 phút, kiểm tra lại slot còn trống không trước khi duyệt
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

      const nextPaid = Math.max(Number(fresh.paid_amount || 0), Number(fresh.deposit_amount || 0));
      const isNowFullyPaid = nextPaid >= Number(fresh.total_price || 0);

      await conn.query(
        `UPDATE bookings
         SET status = 'DA_COC',
             paid_amount = ?,
             is_fully_paid = ?,
             final_paid_at = CASE WHEN ? = 1 THEN NOW() ELSE final_paid_at END
         WHERE id = ?`,
        [nextPaid, isNowFullyPaid ? 1 : 0, isNowFullyPaid ? 1 : 0, id]
      );
    });

    const shortCode = id.slice(0, 8).toUpperCase();
    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: booking.user_id,
      type: "DEPOSIT_CONFIRMED",
      title: "Đã xác nhận tiền cọc",
      message: `Studio đã xác nhận cọc cho đơn #${shortCode}. Hẹn gặp bạn vào ngày chụp!`,
      link: "/tai-khoan?tab=bookings",
    });
    notifyPhotographerByProfileId(booking.photographer_id, {
      type: "BOOKING_CONFIRMED",
      title: "Ca chụp đã được xác nhận cọc",
      message: `Admin vừa xác nhận cọc cho đơn #${shortCode} (${booking.customer_name}) ngày ${bookingDateStr} (${booking.time_slot}).`,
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
    const [rows] = await pool.query(
      `SELECT id, user_id, status, is_fully_paid, total_price, deposit_amount, paid_amount FROM bookings WHERE id = ? LIMIT 1`,
      [id]
    );
    const booking = rows[0];
    if (!booking) return res.status(404).json({ success: false, error: "Đơn đặt lịch không tồn tại." });

    if (["CHO_XAC_NHAN", "DA_HUY"].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        error: "Không thể xác nhận quyết toán cho đơn chưa cọc hoặc đã hủy.",
      });
    }

    const totalPrice = Number(booking.total_price || 0);
    const currentPaid = Number(booking.paid_amount > 0 ? booking.paid_amount : booking.deposit_amount || 0);
    const remaining = Math.max(0, totalPrice - currentPaid);

    if (booking.is_fully_paid && remaining === 0) {
      return res.json({ success: true, message: "Đơn này đã được xác nhận thanh toán đủ 100% trước đó." });
    }

    await pool.query(
      `UPDATE bookings SET paid_amount = total_price, is_fully_paid = 1, final_paid_at = NOW() WHERE id = ?`,
      [id]
    );

    const shortCode = id.slice(0, 8).toUpperCase();
    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: booking.user_id,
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
      `SELECT b.*, u.full_name AS user_full_name, s.name AS service_name, a.id AS album_id, a.customer_approved AS album_customer_approved
       FROM bookings b
       INNER JOIN users u ON u.id = b.user_id
       INNER JOIN services s ON s.id = b.service_id
       LEFT JOIN albums a ON a.booking_id = b.id
       WHERE b.id = ? LIMIT 1`,
      [id]
    );
    const booking = rows[0];
    if (!booking) return res.status(404).json({ success: false, error: "Đơn đặt lịch không tồn tại." });

    const allowedNext = ALLOWED_BOOKING_TRANSITIONS[booking.status] || [];
    if (!allowedNext.includes(newStatus)) {
      return res.status(400).json({
        success: false,
        error: `Bước chuyển trạng thái không hợp lệ: Không thể chuyển trực tiếp từ "${booking.status}" sang "${newStatus}".`,
      });
    }

    if (newStatus === "CHO_DUYET_ANH" && booking.status === "DANG_CHUP") {
      const [photoCountRows] = booking.album_id
        ? await pool.query(`SELECT COUNT(*) AS cnt FROM photos WHERE album_id = ?`, [booking.album_id])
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
        Boolean(booking.is_fully_paid) && Number(booking.paid_amount || 0) >= Number(booking.total_price || 0);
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
          `SELECT COUNT(*) AS cnt FROM photos WHERE album_id = ? AND needs_revision = 1`,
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
      ? `${booking.client_note || ""}\n[Admin ghi chú]: ${note}`.trim()
      : booking.client_note;

    await withTransaction(async (conn) => {
      await conn.query(`UPDATE bookings SET status = ?, client_note = ? WHERE id = ?`, [
        newStatus,
        updatedNote,
        id,
      ]);

      if (newStatus === "CHO_DUYET_ANH" && !booking.album_id) {
        await conn.query(
          `INSERT INTO albums (id, booking_id, title, status) VALUES (?, ?, ?, 'CHO_KHACH_DUYET')`,
          [uuidv4(), booking.id, `Bộ ảnh ${booking.service_name} — ${booking.user_full_name}`]
        );
      }

      if (newStatus === "HOAN_THANH" && booking.album_id) {
        await conn.query(
          `UPDATE photos SET final_url = COALESCE(clean_url, watermark_url) WHERE album_id = ? AND final_url IS NULL`,
          [booking.album_id]
        );
        await conn.query(`UPDATE albums SET status = 'HOAN_THANH', revision_note = NULL WHERE id = ?`, [
          booking.album_id,
        ]);
      }
    });

    const shortCode = id.slice(0, 8).toUpperCase();
    if (newStatus === "DA_HUY") {
      emitNotification({
        recipientRole: "CUSTOMER",
        recipientUserId: booking.user_id,
        type: "BOOKING_CANCELLED",
        title: "Đơn đặt lịch đã bị hủy",
        message: `Đơn #${shortCode} của bạn đã chuyển sang trạng thái Đã hủy${note ? ` (${note})` : ""}.`,
        link: "/tai-khoan?tab=bookings",
      });
      notifyPhotographerByProfileId(booking.photographer_id, {
        type: "BOOKING_CANCELLED",
        title: "Ca chụp đã bị hủy",
        message: `Admin đã hủy đơn #${shortCode} ngày ${String(booking.booking_date).slice(0, 10)} (${booking.time_slot}).`,
        link: "/photographer",
      });
    }

    recordAuditLog({
      actor: req.user,
      action: "UPDATE_BOOKING_STATUS",
      entityType: "BOOKING",
      entityId: id,
      summary: `Chuyển trạng thái đơn #${shortCode} từ ${booking.status} sang ${newStatus}.`,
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
      `SELECT b.*, u.full_name AS customer_name, s.name AS service_name, c.location AS concept_location
       FROM bookings b
       INNER JOIN users u ON u.id = b.user_id
       INNER JOIN services s ON s.id = b.service_id
       LEFT JOIN concepts c ON c.id = b.concept_id
       WHERE b.id = ? LIMIT 1`,
      [id]
    );
    const booking = bRows[0];
    if (!booking) return res.status(404).json({ success: false, error: "Không tìm thấy đơn." });

    const bookingDateStr = String(booking.booking_date).slice(0, 10);
    const oldPhotographerId = booking.photographer_id;

    await withScheduleLock(bookingDateStr, async (conn) => {
      await validateScheduleAvailability(conn, {
        photographerId,
        bookingDate: bookingDateStr,
        timeSlot: booking.time_slot,
        isStudioSession: false, // Không tăng công suất phòng vì vẫn là chính đơn này
        isCurrentOutdoor: isOutdoorLocation(booking.concept_location),
        excludeBookingId: booking.id,
        forUpdate: true,
      });

      await conn.query(`UPDATE bookings SET photographer_id = ? WHERE id = ?`, [photographerId, id]);
    });

    const shortCode = id.slice(0, 8).toUpperCase();
    if (oldPhotographerId !== photographerId) {
      notifyPhotographerByProfileId(photographerId, {
        type: "BOOKING_ASSIGNED",
        title: "Bạn vừa được phân công ca chụp",
        message: `Admin vừa phân công bạn phụ trách đơn #${shortCode} (${booking.customer_name} · ${booking.service_name}) ngày ${bookingDateStr} (${booking.time_slot}).`,
        link: "/photographer",
      });
      notifyPhotographerByProfileId(oldPhotographerId, {
        type: "BOOKING_REASSIGNED",
        title: "Điều phối lại ca chụp",
        message: `Ca chụp #${shortCode} ngày ${bookingDateStr} (${booking.time_slot}) đã được chuyển sang nhiếp ảnh gia khác.`,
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
    if (["PHOTOGRAPHER_ON_LEAVE", "SLOT_CONFLICT", "OUTDOOR_BUFFER_CONFLICT", "SCHEDULE_LOCK_TIMEOUT"].includes(error?.code)) {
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
        `SELECT id, email, full_name, phone, role FROM users WHERE id = ? LIMIT 1`,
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
        `SELECT id, email, full_name, phone, role FROM users WHERE email = ? LIMIT 1`,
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
          await pool.query(`UPDATE users SET phone = ? WHERE id = ?`, [cleanPhone, targetUser.id]);
          targetUser.phone = cleanPhone;
        }
      } else {
        const newUserId = uuidv4();
        tempPassword = `Bo${crypto.randomBytes(3).toString("hex")}`;
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(tempPassword, salt);

        await pool.query(
          `INSERT INTO users (id, email, password_hash, full_name, phone, role, auth_provider)
           VALUES (?, ?, ?, ?, ?, 'CUSTOMER', 'LOCAL')`,
          [newUserId, cleanEmail, passwordHash, cleanName, cleanPhone]
        );
        targetUser = { id: newUserId, email: cleanEmail, full_name: cleanName, phone: cleanPhone, role: "CUSTOMER" };
        createdNewAccount = true;
      }
    }

    // 2. Lấy gói dịch vụ & concept
    const [serviceRows] = await pool.query(`SELECT * FROM services WHERE id = ? LIMIT 1`, [serviceId]);
    const service = serviceRows[0];
    if (!service) {
      return res.status(404).json({ success: false, error: "Gói dịch vụ đã chọn không tồn tại." });
    }

    let calculatedTotal = Number(service.base_price);
    let isStudioSession = true;
    let isCurrentOutdoor = false;
    let selectedConcept = null;

    if (conceptId) {
      const [cRows] = await pool.query(
        `SELECT * FROM concepts WHERE id = ? AND service_id = ? LIMIT 1`,
        [conceptId, serviceId]
      );
      selectedConcept = cRows[0];
      if (!selectedConcept) {
        return res.status(400).json({ success: false, error: "Concept đã chọn không thuộc gói dịch vụ này." });
      }
      calculatedTotal += Number(selectedConcept.extra_price);
      isCurrentOutdoor = isOutdoorLocation(selectedConcept.location);
      isStudioSession = isStudioLocation(selectedConcept.location);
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
        const [allPhotographers] = await conn.query(`SELECT id FROM photographers FOR UPDATE`);
        if (allPhotographers.length === 0) {
          const emptyErr = new Error("Hệ thống hiện chưa có nhiếp ảnh gia nào.");
          emptyErr.statusCode = 400;
          throw emptyErr;
        }

        const [busyBookings] = await conn.query(
          `SELECT b.photographer_id FROM bookings b
           WHERE b.booking_date = ? AND b.time_slot = ? AND ${ACTIVE_BOOKING_CONDITION} FOR UPDATE`,
          [cleanDate, timeSlot]
        );
        const busySet = new Set(busyBookings.map((b) => b.photographer_id));

        if (adjacentSlots.length > 0) {
          const placeholders = adjacentSlots.map(() => "?").join(",");
          const [adjRows] = await conn.query(
            `SELECT b.photographer_id, c.location
             FROM bookings b
             LEFT JOIN concepts c ON c.id = b.concept_id
             WHERE b.booking_date = ? AND b.time_slot IN (${placeholders}) AND ${ACTIVE_BOOKING_CONDITION} FOR UPDATE`,
            [cleanDate, ...adjacentSlots]
          );
          for (const adj of adjRows) {
            if (isCurrentOutdoor || isOutdoorLocation(adj.location)) busySet.add(adj.photographer_id);
          }
        }

        const [onLeaveRows] = await conn.query(
          `SELECT photographer_id FROM photographer_leaves WHERE date = ? FOR UPDATE`,
          [cleanDate]
        );
        const leaveSet = new Set(onLeaveRows.map((l) => l.photographer_id));

        const available = allPhotographers.filter((p) => !busySet.has(p.id) && !leaveSet.has(p.id));
        if (available.length === 0) {
          const fullErr = new Error("Tất cả nhiếp ảnh gia đều đã bận hoặc nghỉ phép trong khung giờ này.");
          fullErr.statusCode = 409;
          throw fullErr;
        }
        assignedPhotographerId = available[0].id;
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
      await conn.query(
        `INSERT INTO bookings (id, user_id, service_id, concept_id, photographer_id, booking_date, time_slot, total_price, deposit_amount, paid_amount, payment_method, status, expires_at, client_note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'VIETQR', ?, ?, ?)`,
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
          expiresAt,
          cleanNote,
        ]
      );

      await conn.query(
        `INSERT INTO albums (id, booking_id, title, status) VALUES (?, ?, ?, 'CHO_KHACH_DUYET')`,
        [albumId, bookingId, `Bộ ảnh ${service.name} - ${targetUser.full_name}`]
      );
    });

    const [pRows] = await pool.query(`SELECT full_name FROM photographers WHERE id = ? LIMIT 1`, [
      assignedPhotographerId,
    ]);
    const photographerName = pRows[0]?.full_name || "Nhiếp ảnh gia Bơ Studio";
    const shortCode = bookingId.slice(0, 8).toUpperCase();

    // 4. Thông báo thời gian thực cho Khách hàng & Nhiếp ảnh gia + Audit Log
    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: targetUser.id,
      type: "BOOKING_CREATED",
      title: "Studio đã khởi tạo lịch chụp cho bạn",
      message: `Đơn #${shortCode} (${service.name}) ngày ${cleanDate} (${timeSlot}) đã được tạo bởi nhân viên tư vấn Bơ Studio.`,
      link: "/tai-khoan?tab=bookings",
    });

    notifyPhotographerByProfileId(assignedPhotographerId, {
      type: "BOOKING_ASSIGNED",
      title: "Ca chụp mới từ nhân viên tư vấn",
      message: `Admin vừa tạo đơn #${shortCode} (${targetUser.full_name} · ${service.name}) ngày ${cleanDate} (${timeSlot}).`,
      link: "/photographer",
    });

    recordAuditLog({
      actor: req.user,
      action: "ADMIN_CREATE_BOOKING",
      entityType: "BOOKING",
      entityId: bookingId,
      summary: `Tạo đơn hộ khách ${targetUser.full_name} (${targetUser.phone || targetUser.email}) — Gói "${service.name}", ngày ${cleanDate} (${timeSlot}), trạng thái ${finalStatus}.`,
    });

    // 5. Gửi email xác nhận (kèm thông tin tài khoản nếu vừa tạo mới)
    const qrUrl = generateVietQRUrl(calculatedDeposit, generateTransferDescription(bookingId));
    const emailPayload = getBookingConfirmationEmail({
      customerName: targetUser.full_name,
      bookingId,
      serviceName: service.name,
      conceptName: selectedConcept?.name || null,
      photographerName,
      bookingDate: cleanDate,
      timeSlot,
      totalPrice: calculatedTotal,
      depositAmount: calculatedDeposit,
      qrUrl,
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
      subject: emailPayload.subject,
      html: extraAccountHtml + emailPayload.html,
      text: emailPayload.text,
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
