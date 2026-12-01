/**
 * @file backend/src/utils/scheduling.js
 * @description Module dùng chung kiểm tra lịch chụp: quá khứ, khung giờ chuẩn, tự hủy đơn quá 30p,
 * công suất phòng Studio, ngày nghỉ phép thợ ảnh và đệm di chuyển ngoại cảnh.
 */

import { pool } from "../config/db.js";

export const HOLD_EXPIRATION_MINUTES = 30;
export const MAX_STUDIO_CAPACITY = 3;

export const TIME_SLOTS_ORDER = [
  "08:30 - 10:30",
  "10:30 - 12:30",
  "13:30 - 15:30",
  "15:30 - 17:30",
  "18:00 - 20:00",
];

export const ACTIVE_BOOKING_CONDITION = `
  b.status <> 'DA_HUY'
  AND (
    b.status <> 'CHO_XAC_NHAN'
    OR (b.expires_at IS NOT NULL AND b.expires_at > NOW())
    OR (b.expires_at IS NULL AND b.created_at > DATE_SUB(NOW(), INTERVAL ${HOLD_EXPIRATION_MINUTES} MINUTE))
  )
`;

export function isValidTimeSlot(slot) {
  return TIME_SLOTS_ORDER.includes(slot);
}

/**
 * Kiểm tra ngày chụp hợp lệ: đúng định dạng YYYY-MM-DD và phải >= ngày mai (theo giờ VN UTC+7)
 */
export function isValidFutureBookingDate(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr))) return false;
  const nowVN = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const tomorrowVN = new Date(Date.UTC(nowVN.getUTCFullYear(), nowVN.getUTCMonth(), nowVN.getUTCDate() + 1));
  const tomorrowStr = tomorrowVN.toISOString().slice(0, 10);
  return String(dateStr) >= tomorrowStr;
}

/**
 * Kiểm tra xem ca chụp (ngày + giờ bắt đầu của time_slot) còn cách thời điểm hiện tại ít nhất minHours giờ hay không
 */
export function isAtLeastHoursBeforeBooking(bookingDateStr, timeSlotOrMinHours = "08:30 - 10:30", maybeMinHours = 24) {
  let timeSlot = "08:30 - 10:30";
  let minHours = 24;

  if (typeof timeSlotOrMinHours === "number") {
    minHours = timeSlotOrMinHours;
  } else {
    if (timeSlotOrMinHours) timeSlot = String(timeSlotOrMinHours);
    if (typeof maybeMinHours === "number") minHours = maybeMinHours;
  }

  const dateOnly = String(bookingDateStr).slice(0, 10);
  const startMatch = String(timeSlot).match(/^(\d{2}:\d{2})/);
  const startTime = startMatch ? startMatch[1] : "08:30";
  const target = new Date(`${dateOnly}T${startTime}:00+07:00`).getTime();
  if (Number.isNaN(target)) return false;
  return target - Date.now() >= minHours * 60 * 60 * 1000;
}

export function getAdjacentTimeSlots(slot) {
  const index = TIME_SLOTS_ORDER.indexOf(slot);
  if (index === -1) return { prevSlot: null, nextSlot: null };
  return {
    prevSlot: index > 0 ? TIME_SLOTS_ORDER[index - 1] : null,
    nextSlot: index < TIME_SLOTS_ORDER.length - 1 ? TIME_SLOTS_ORDER[index + 1] : null,
  };
}

export function isOutdoorLocation(location) {
  if (!location) return false;
  const loc = String(location).toLowerCase();
  return loc.includes("ngoại cảnh") || loc.includes("outdoor");
}

export function isStudioLocation(location) {
  if (!location) return true; // Mặc định không chọn concept là chụp tại Studio
  return String(location).toLowerCase().includes("studio");
}

let lastAutoCancelRunAt = 0;
let autoCancelTimer = null;
const AUTO_CANCEL_THROTTLE_MS = 30_000;

/**
 * Tự động giải phóng các đơn CHO_XAC_NHAN đã quá hạn giữ chỗ 30 phút.
 * Đã tối ưu (Mục 5.5): Chạy nền qua bộ lập lịch định kỳ + tiết lưu (throttle 30s) để không chặn đồng bộ mọi lệnh GET.
 */
export async function autoCancelExpiredBookings({ force = false } = {}) {
  const nowMs = Date.now();
  if (!force && nowMs - lastAutoCancelRunAt < AUTO_CANCEL_THROTTLE_MS) {
    return;
  }
  lastAutoCancelRunAt = nowMs;

  try {
    await pool.query(
      `UPDATE bookings
       SET status = 'DA_HUY'
       WHERE status = 'CHO_XAC_NHAN'
         AND (
           (expires_at IS NOT NULL AND expires_at <= NOW())
           OR (expires_at IS NULL AND created_at <= DATE_SUB(NOW(), INTERVAL ? MINUTE))
         )`,
      [HOLD_EXPIRATION_MINUTES]
    );
  } catch (err) {
    console.warn("[AutoCancel Notice] Lỗi quét dọn đơn hết hạn:", err?.message);
  }
}

/**
 * Khởi chạy tiến trình nền quét dọn đơn quá hạn mỗi 60 giây trên Server
 */
export function startAutoCancelScheduler(intervalMs = 60_000) {
  if (autoCancelTimer) return autoCancelTimer;
  autoCancelExpiredBookings({ force: true });
  autoCancelTimer = setInterval(() => {
    autoCancelExpiredBookings({ force: true });
  }, intervalMs);
  if (typeof autoCancelTimer.unref === "function") {
    autoCancelTimer.unref();
  }
  return autoCancelTimer;
}

/**
 * Kiểm tra toàn diện khả dụng của thợ ảnh + công suất phòng Studio
 * Dùng chung cho: createBooking, changeBookingPhotographer, rescheduleBooking, confirmDeposit
 */
export async function validateScheduleAvailability(
  executor,
  {
    photographerId,
    bookingDate,
    timeSlot,
    isStudioSession,
    isCurrentOutdoor,
    excludeBookingId = null,
    forUpdate = false,
  }
) {
  const lockSql = forUpdate ? " FOR UPDATE" : "";

  // 1. Kiểm tra ngày nghỉ phép của thợ ảnh
  const [leaveRows] = await executor.query(
    `SELECT pl.reason, p.full_name
     FROM photographer_leaves pl
     INNER JOIN photographers p ON p.id = pl.photographer_id
     WHERE pl.photographer_id = ? AND pl.date = ? LIMIT 1${lockSql}`,
    [photographerId, bookingDate]
  );
  if (leaveRows.length > 0) {
    const err = new Error(
      `Nhiếp ảnh gia "${leaveRows[0].full_name}" đã đăng ký nghỉ phép vào ngày ${bookingDate} (${leaveRows[0].reason || "Lịch nghỉ cá nhân"}).`
    );
    err.code = "PHOTOGRAPHER_ON_LEAVE";
    throw err;
  }

  // 2. Kiểm tra sức chứa phòng chụp tại Studio
  if (isStudioSession) {
    const excludeClause = excludeBookingId ? "AND b.id <> ?" : "";
    const params = excludeBookingId ? [bookingDate, timeSlot, excludeBookingId] : [bookingDate, timeSlot];
    const [capRows] = await executor.query(
      `SELECT b.id
       FROM bookings b
       LEFT JOIN concepts c ON c.id = b.concept_id
       WHERE b.booking_date = ? AND b.time_slot = ? ${excludeClause} AND ${ACTIVE_BOOKING_CONDITION}
         AND (b.concept_id IS NULL OR LOWER(c.location) LIKE '%studio%')${lockSql}`,
      params
    );
    if (capRows.length >= MAX_STUDIO_CAPACITY) {
      const err = new Error(`Studio đã đạt công suất phòng chụp tối đa (${MAX_STUDIO_CAPACITY} phòng) vào khung giờ này.`);
      err.code = "STUDIO_CAPACITY_FULL";
      throw err;
    }
  }

  // 3. Kiểm tra trùng ca chụp trực tiếp của thợ ảnh
  {
    const excludeClause = excludeBookingId ? "AND b.id <> ?" : "";
    const params = excludeBookingId
      ? [photographerId, bookingDate, timeSlot, excludeBookingId]
      : [photographerId, bookingDate, timeSlot];
    const [conflictRows] = await executor.query(
      `SELECT b.id FROM bookings b
       WHERE b.photographer_id = ? AND b.booking_date = ? AND b.time_slot = ? ${excludeClause} AND ${ACTIVE_BOOKING_CONDITION}
       LIMIT 1${lockSql}`,
      params
    );
    if (conflictRows.length > 0) {
      const err = new Error("Khung giờ này của thợ ảnh đã có lịch chụp khác. Vui lòng chọn khung giờ hoặc thợ khác.");
      err.code = "SLOT_CONFLICT";
      throw err;
    }
  }

  // 4. Kiểm tra đệm thời gian di chuyển ngoại cảnh (Outdoor Buffer Time)
  const { prevSlot, nextSlot } = getAdjacentTimeSlots(timeSlot);
  const adjacentSlots = [prevSlot, nextSlot].filter(Boolean);
  if (adjacentSlots.length > 0) {
    const placeholders = adjacentSlots.map(() => "?").join(",");
    const excludeClause = excludeBookingId ? "AND b.id <> ?" : "";
    const params = excludeBookingId
      ? [photographerId, bookingDate, ...adjacentSlots, excludeBookingId]
      : [photographerId, bookingDate, ...adjacentSlots];

    const [adjRows] = await executor.query(
      `SELECT b.id, c.location
       FROM bookings b
       LEFT JOIN concepts c ON c.id = b.concept_id
       WHERE b.photographer_id = ? AND b.booking_date = ? AND b.time_slot IN (${placeholders}) ${excludeClause} AND ${ACTIVE_BOOKING_CONDITION}${lockSql}`,
      params
    );
    for (const adj of adjRows) {
      if (isCurrentOutdoor || isOutdoorLocation(adj.location)) {
        const err = new Error(
          "Không thể xếp lịch: Thợ ảnh cần thời gian di chuyển giữa ca chụp ngoại cảnh và ca chụp khác (cần giãn cách ít nhất 1 ca)."
        );
        err.code = "OUTDOOR_BUFFER_CONFLICT";
        throw err;
      }
    }
  }
}
