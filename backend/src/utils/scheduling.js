/**
 * @file backend/src/utils/scheduling.js
 * @description Module dùng chung kiểm tra lịch chụp: quá khứ, khung giờ chuẩn, tự hủy đơn quá 30p,
 * công suất phòng Studio, ngày nghỉ phép thợ ảnh và đệm di chuyển ngoại cảnh.
 */

import { pool, withTransaction } from "../config/db.js";

export const HOLD_EXPIRATION_MINUTES = 15;
export const MAX_STUDIO_CAPACITY = 3;

export const TIME_SLOTS_ORDER = [
  "08:30 - 10:30",
  "10:30 - 12:30",
  "13:30 - 15:30",
  "15:30 - 17:30",
  "18:00 - 20:00",
];

export const ACTIVE_BOOKING_CONDITION = `
  b.trang_thai <> 'DA_HUY'
  AND (
    b.trang_thai <> 'CHO_XAC_NHAN'
    OR (b.han_giu_cho IS NOT NULL AND b.han_giu_cho > NOW())
    OR (b.han_giu_cho IS NULL AND b.ngay_tao > DATE_SUB(NOW(), INTERVAL ${HOLD_EXPIRATION_MINUTES} MINUTE))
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
 * Chuẩn hóa giá trị DATE từ MySQL (có thể là JS Date object hoặc chuỗi YYYY-MM-DD) sang chuỗi YYYY-MM-DD.
 */
function toDateOnlyStr(val) {
  if (!val) return "";
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const s = String(val);
  const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return s.slice(0, 10);
}

/**
 * Tính số giờ còn lại từ thời điểm hiện tại tới giờ bắt đầu ca chụp (theo giờ VN UTC+7).
 * Giá trị âm nghĩa là đã qua giờ bắt đầu chụp.
 */
export function getHoursUntilBooking(bookingDateStr, timeSlot = "08:30 - 10:30") {
  const dateOnly = toDateOnlyStr(bookingDateStr);
  const startMatch = String(timeSlot || "08:30").match(/^(\d{2}:\d{2})/);
  const startTime = startMatch ? startMatch[1] : "08:30";
  const target = new Date(`${dateOnly}T${startTime}:00+07:00`).getTime();
  if (Number.isNaN(target)) return -1;
  return (target - Date.now()) / (60 * 60 * 1000);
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

  return getHoursUntilBooking(bookingDateStr, timeSlot) >= minHours;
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
    await withTransaction(async (conn) => {
      // 1. Khóa nguyên tử các đơn CHO_XAC_NHAN đã quá hạn giữ chỗ
      const [expiredRows] = await conn.query(
        `SELECT ma_don_dat_lich, ma_don_bao_luu_nguon
         FROM don_dat_lich
         WHERE trang_thai = 'CHO_XAC_NHAN'
           AND (
             (han_giu_cho IS NOT NULL AND han_giu_cho <= NOW())
             OR (han_giu_cho IS NULL AND ngay_tao <= DATE_SUB(NOW(), INTERVAL ? MINUTE))
           )
         FOR UPDATE`,
        [HOLD_EXPIRATION_MINUTES]
      );

      if (expiredRows.length > 0) {
        const expiredIds = expiredRows.map((r) => r.ma_don_dat_lich);
        const expPlaceholders = expiredIds.map(() => "?").join(",");

        // 2. Hủy chính xác các đơn đã khóa (chống race với VNPay/confirmDeposit)
        const [cancelRes] = await conn.query(
          `UPDATE don_dat_lich
           SET trang_thai = 'DA_HUY',
               trang_thai_coc = 'CHUA_COC',
               so_tien_da_tra = 0,
               nguyen_nhan_huy = 'QUA_HAN_COC'
           WHERE ma_don_dat_lich IN (${expPlaceholders})
             AND trang_thai = 'CHO_XAC_NHAN'`,
          expiredIds
        );

        // 3. Chỉ hoàn trả BAO_LUU cho đơn nguồn khi đơn mới thực sự đã bị hủy trong cùng transaction
        if (cancelRes.affectedRows > 0) {
          const sourceIds = expiredRows.map((r) => r.ma_don_bao_luu_nguon).filter(Boolean);
          if (sourceIds.length > 0) {
            const srcPlaceholders = sourceIds.map(() => "?").join(",");
            await conn.query(
              `UPDATE don_dat_lich
               SET trang_thai_coc = CASE
                 WHEN han_bao_luu IS NULL OR han_bao_luu >= CURDATE() THEN 'BAO_LUU'
                 ELSE 'HET_HAN_BAO_LUU'
               END
               WHERE ma_don_dat_lich IN (${srcPlaceholders}) AND trang_thai_coc = 'DA_SU_DUNG_BAO_LUU'`,
              sourceIds
            );
          }
        }
      }

      // 4. Tự động chuyển các khoản BAO_LUU quá hạn sang HET_HAN_BAO_LUU
      await conn.query(
        `UPDATE don_dat_lich
         SET trang_thai_coc = 'HET_HAN_BAO_LUU'
         WHERE trang_thai_coc = 'BAO_LUU'
           AND han_bao_luu IS NOT NULL
           AND han_bao_luu < CURDATE()`
      );
    });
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
    `SELECT pl.ly_do, p.ho_ten
     FROM lich_nghi_phep pl
     INNER JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = pl.ma_nhiep_anh_gia
     WHERE pl.ma_nhiep_anh_gia = ? AND pl.ngay_nghi = ? LIMIT 1${lockSql}`,
    [photographerId, bookingDate]
  );
  if (leaveRows.length > 0) {
    const err = new Error(
      `Nhiếp ảnh gia "${leaveRows[0].ho_ten}" đã đăng ký nghỉ phép vào ngày ${bookingDate} (${leaveRows[0].ly_do || "Lịch nghỉ cá nhân"}).`
    );
    err.code = "PHOTOGRAPHER_ON_LEAVE";
    throw err;
  }

  // 2. Kiểm tra sức chứa phòng chụp tại Studio
  if (isStudioSession) {
    const excludeClause = excludeBookingId ? "AND b.ma_don_dat_lich <> ?" : "";
    const params = excludeBookingId ? [bookingDate, timeSlot, excludeBookingId] : [bookingDate, timeSlot];
    const [capRows] = await executor.query(
      `SELECT b.ma_don_dat_lich
       FROM don_dat_lich b
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       WHERE b.ngay_chup = ? AND b.khung_gio = ? ${excludeClause} AND ${ACTIVE_BOOKING_CONDITION}
         AND (b.ma_chu_de_chup IS NULL OR LOWER(c.dia_diem) LIKE '%studio%')${lockSql}`,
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
    const excludeClause = excludeBookingId ? "AND b.ma_don_dat_lich <> ?" : "";
    const params = excludeBookingId
      ? [photographerId, bookingDate, timeSlot, excludeBookingId]
      : [photographerId, bookingDate, timeSlot];
    const [conflictRows] = await executor.query(
      `SELECT b.ma_don_dat_lich FROM don_dat_lich b
       WHERE b.ma_nhiep_anh_gia = ? AND b.ngay_chup = ? AND b.khung_gio = ? ${excludeClause} AND ${ACTIVE_BOOKING_CONDITION}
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
    const excludeClause = excludeBookingId ? "AND b.ma_don_dat_lich <> ?" : "";
    const params = excludeBookingId
      ? [photographerId, bookingDate, ...adjacentSlots, excludeBookingId]
      : [photographerId, bookingDate, ...adjacentSlots];

    const [adjRows] = await executor.query(
      `SELECT b.ma_don_dat_lich, c.dia_diem
       FROM don_dat_lich b
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       WHERE b.ma_nhiep_anh_gia = ? AND b.ngay_chup = ? AND b.khung_gio IN (${placeholders}) ${excludeClause} AND ${ACTIVE_BOOKING_CONDITION}${lockSql}`,
      params
    );
    for (const adj of adjRows) {
      if (isCurrentOutdoor || isOutdoorLocation(adj.dia_diem)) {
        const err = new Error(
          "Không thể xếp lịch: Thợ ảnh cần thời gian di chuyển giữa ca chụp ngoại cảnh và ca chụp khác (cần giãn cách ít nhất 1 ca)."
        );
        err.code = "OUTDOOR_BUFFER_CONFLICT";
        throw err;
      }
    }
  }
}
