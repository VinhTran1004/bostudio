/**
 * @file backend/src/controllers/photographerPortal.controller.js
 * @description RESTful API dành riêng cho Cổng Nhiếp Ảnh Gia (vai trò PHOTOGRAPHER).
 * Mọi thao tác đều bị khóa chặt trong phạm vi `photographer_id = req.photographer.id` (chống IDOR).
 * Tuyệt đối KHÔNG cấp quyền duyệt cọc, quyết toán 100%, hủy đơn hay bàn giao mở khóa HQ.
 */

import { v4 as uuidv4 } from "uuid";
import { pool, withScheduleLock } from "../config/db.js";
import { autoCancelExpiredBookings } from "../utils/scheduling.js";
import { emitNotification, recordAuditLog } from "../utils/realtime.js";

/**
 * Middleware chống IDOR: Xác nhận Album thuộc về đúng Nhiếp ảnh gia đang đăng nhập.
 */
export async function ensurePhotographerOwnsAlbum(req, res, next) {
  try {
    const albumId = req.params.albumId || req.params.id;
    const [rows] = await pool.query(
      `SELECT a.id, b.photographer_id
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       WHERE a.id = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) {
      return res.status(404).json({ success: false, error: "Album không tồn tại." });
    }
    if (album.photographer_id !== req.photographer.id) {
      return res.status(403).json({
        success: false,
        error: "Từ chối truy cập: Bạn chỉ có quyền thao tác trên bộ ảnh thuộc ca chụp được giao cho mình.",
      });
    }
    return next();
  } catch (error) {
    console.error("Lỗi ensurePhotographerOwnsAlbum:", error);
    return res.status(500).json({ success: false, error: "Lỗi máy chủ khi kiểm tra quyền truy cập album." });
  }
}

/**
 * GET /api/photographer/bookings
 * Chỉ trả về các ca chụp được phân công cho chính nhiếp ảnh gia (ẩn thao tác tài chính).
 */
export async function getMyAssignedBookings(req, res) {
  try {
    await autoCancelExpiredBookings();

    const [rows] = await pool.query(
      `SELECT b.id, b.booking_date, b.time_slot, b.status, b.client_note, b.created_at,
        u.full_name AS customer_name, u.phone AS customer_phone,
        s.name AS service_name,
        c.name AS concept_name, c.location AS concept_location,
        a.id AS album_id, a.status AS album_status
       FROM bookings b
       INNER JOIN users u ON u.id = b.user_id
       INNER JOIN services s ON s.id = b.service_id
       LEFT JOIN concepts c ON c.id = b.concept_id
       LEFT JOIN albums a ON a.booking_id = b.id
       WHERE b.photographer_id = ?
       ORDER BY b.booking_date DESC, b.time_slot ASC`,
      [req.photographer.id]
    );

    const data = rows.map((b) => ({
      id: b.id,
      customerName: b.customer_name,
      customerPhone: b.customer_phone,
      serviceName: b.service_name,
      conceptName: b.concept_name || null,
      conceptLocation: b.concept_location || null,
      photographerId: req.photographer.id,
      photographerName: req.photographer.fullName,
      bookingDate: b.booking_date,
      timeSlot: b.time_slot,
      status: b.status,
      clientNote: b.client_note,
      hasAlbum: Boolean(b.album_id),
      albumId: b.album_id || null,
      albumStatus: b.album_status || null,
      createdAt: b.created_at,
    }));

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getMyAssignedBookings:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải lịch chụp được phân công." });
  }
}

/**
 * PATCH /api/photographer/bookings/:id/status
 * Nhiếp ảnh gia CHỈ được phép cập nhật tiến độ tác nghiệp:
 * - DA_COC -> DANG_CHUP (Bắt đầu chụp)
 * - DANG_CHUP -> CHO_DUYET_ANH (Chụp xong)
 */
export async function updateMyBookingProgress(req, res) {
  try {
    const { id } = req.params;
    const { status: newStatus } = req.body || {};

    const ALLOWED_PHOTOGRAPHER_TRANSITIONS = {
      DA_COC: ["DANG_CHUP"],
      DANG_CHUP: ["CHO_DUYET_ANH"],
    };

    const [rows] = await pool.query(
      `SELECT b.id, b.photographer_id, b.status, a.id AS album_id
       FROM bookings b
       LEFT JOIN albums a ON a.booking_id = b.id
       WHERE b.id = ? LIMIT 1`,
      [id]
    );
    const booking = rows[0];
    if (!booking) {
      return res.status(404).json({ success: false, error: "Không tìm thấy ca chụp." });
    }
    if (booking.photographer_id !== req.photographer.id) {
      return res.status(403).json({
        success: false,
        error: "Từ chối truy cập: Bạn không phụ trách ca chụp này.",
      });
    }

    const allowedNext = ALLOWED_PHOTOGRAPHER_TRANSITIONS[booking.status] || [];
    if (!allowedNext.includes(newStatus)) {
      return res.status(403).json({
        success: false,
        error: `Nhiếp ảnh gia không được phép chuyển trạng thái từ "${booking.status}" sang "${newStatus}".`,
      });
    }

    if (newStatus === "CHO_DUYET_ANH") {
      const [photoCountRows] = booking.album_id
        ? await pool.query(`SELECT COUNT(*) AS cnt FROM photos WHERE album_id = ?`, [booking.album_id])
        : [[{ cnt: 0 }]];
      if (Number(photoCountRows[0]?.cnt || 0) === 0) {
        return res.status(400).json({
          success: false,
          error:
            "Vui lòng vào Album tải lên ít nhất 1 ảnh gốc trước — hệ thống sẽ tự động chuyển đơn sang Chờ khách duyệt ảnh và gửi thông báo cho khách.",
        });
      }
    }

    await pool.query(`UPDATE bookings SET status = ? WHERE id = ?`, [newStatus, id]);

    emitNotification({
      recipientRole: "ADMIN",
      type: "PHOTOGRAPHER_PROGRESS",
      title: "Nhiếp ảnh gia cập nhật tiến độ ca chụp",
      message: `${req.photographer.fullName} đã chuyển đơn #${id.slice(0, 8).toUpperCase()} sang trạng thái ${newStatus}.`,
      link: "/admin/bookings",
    });
    recordAuditLog({
      actor: req.user,
      action: "UPDATE_BOOKING_STATUS",
      entityType: "BOOKING",
      entityId: id,
      summary: `Nhiếp ảnh gia ${req.photographer.fullName} chuyển ca #${id.slice(0, 8).toUpperCase()} từ ${booking.status} sang ${newStatus}.`,
    });

    return res.json({ success: true, message: `Đã cập nhật trạng thái ca chụp sang "${newStatus}"!` });
  } catch (error) {
    console.error("Lỗi updateMyBookingProgress:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật tiến độ ca chụp." });
  }
}

/**
 * GET /api/photographer/albums
 * Danh sách các album thuộc ca chụp của chính nhiếp ảnh gia.
 */
export async function getMyAssignedAlbums(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT a.*,
        b.booking_date, b.status AS booking_status,
        u.full_name AS customer_name, u.phone AS customer_phone,
        s.name AS service_name,
        (SELECT COUNT(*) FROM photos ph WHERE ph.album_id = a.id) AS total_photos,
        (SELECT COUNT(*) FROM photos ph WHERE ph.album_id = a.id AND ph.is_selected = 1) AS selected_photos,
        (SELECT COUNT(*) FROM photos ph WHERE ph.album_id = a.id AND ph.final_url IS NOT NULL) AS retouched_photos,
        (SELECT COUNT(*) FROM photos ph WHERE ph.album_id = a.id AND ph.needs_revision = 1) AS revision_photos
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       INNER JOIN users u ON u.id = b.user_id
       INNER JOIN services s ON s.id = b.service_id
       WHERE b.photographer_id = ?
         AND b.status NOT IN ('CHO_XAC_NHAN', 'DA_HUY')
       ORDER BY a.updated_at DESC`,
      [req.photographer.id]
    );

    const data = rows.map((a) => ({
      id: a.id,
      bookingId: a.booking_id,
      title: a.title,
      status: a.status,
      customerApproved: Boolean(a.customer_approved),
      revisionNote: a.revision_note || null,
      revisionCount: Number(a.revision_count || 0),
      bookingDate: a.booking_date,
      bookingStatus: a.booking_status,
      customerName: a.customer_name,
      customerPhone: a.customer_phone,
      serviceName: a.service_name,
      totalPhotos: Number(a.total_photos || 0),
      selectedPhotos: Number(a.selected_photos || 0),
      retouchedPhotos: Number(a.retouched_photos || 0),
      revisionPhotos: Number(a.revision_photos || 0),
      createdAt: a.created_at,
    }));

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getMyAssignedAlbums:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải danh sách album được phân công." });
  }
}

/**
 * GET /api/photographer/leaves
 */
export async function getMyLeaves(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT id, date, reason, created_at FROM photographer_leaves WHERE photographer_id = ? ORDER BY date ASC`,
      [req.photographer.id]
    );
    const data = rows.map((l) => ({
      id: l.id,
      photographerId: req.photographer.id,
      photographerName: req.photographer.fullName,
      date: typeof l.date === "string" ? l.date.slice(0, 10) : new Date(l.date).toISOString().split("T")[0],
      reason: l.reason,
      createdAt: l.created_at,
    }));
    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getMyLeaves:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải lịch nghỉ phép." });
  }
}

/**
 * POST /api/photographer/leaves
 */
export async function addMyLeave(req, res) {
  try {
    const { date, reason } = req.body || {};
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
      return res.status(400).json({ success: false, error: "Vui lòng chọn ngày nghỉ hợp lệ (YYYY-MM-DD)." });
    }

    await autoCancelExpiredBookings();
    const id = uuidv4();
    await withScheduleLock(date, async (conn) => {
      const [busyRows] = await conn.query(
        `SELECT id, time_slot FROM bookings
         WHERE photographer_id = ? AND booking_date = ? AND status NOT IN ('DA_HUY', 'HOAN_THANH')
         LIMIT 1 FOR UPDATE`,
        [req.photographer.id, date]
      );
      if (busyRows.length > 0) {
        const busyErr = new Error(
          `Không thể đăng ký nghỉ ngày ${date}: Bạn đã có lịch chụp (${busyRows[0].time_slot}) trong ngày này. Vui lòng báo Admin điều phối trước.`
        );
        busyErr.statusCode = 409;
        throw busyErr;
      }

      await conn.query(
        `INSERT INTO photographer_leaves (id, photographer_id, date, reason) VALUES (?, ?, ?, ?)`,
        [id, req.photographer.id, date, reason ? String(reason).trim().slice(0, 255) : "Nghỉ phép cá nhân"]
      );
    });

    emitNotification({
      recipientRole: "ADMIN",
      type: "PHOTOGRAPHER_LEAVE",
      title: "Nhiếp ảnh gia đăng ký nghỉ phép",
      message: `${req.photographer.fullName} vừa đăng ký nghỉ phép ngày ${date}${reason ? ` (${reason})` : ""}.`,
      link: "/admin/photographers",
    });

    return res.status(201).json({ success: true, message: `Đã đăng ký nghỉ phép ngày ${date}!`, data: { id } });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    if (error?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ success: false, error: "Bạn đã đăng ký nghỉ phép cho ngày này rồi." });
    }
    if (error?.code === "SCHEDULE_LOCK_TIMEOUT") {
      return res.status(409).json({ success: false, error: error.message });
    }
    console.error("Lỗi addMyLeave:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi đăng ký nghỉ phép." });
  }
}

/**
 * DELETE /api/photographer/leaves/:leaveId
 */
export async function deleteMyLeave(req, res) {
  try {
    const { leaveId } = req.params;
    const [rows] = await pool.query(
      `SELECT id, photographer_id FROM photographer_leaves WHERE id = ? LIMIT 1`,
      [leaveId]
    );
    const leave = rows[0];
    if (!leave) {
      return res.status(404).json({ success: false, error: "Không tìm thấy lịch nghỉ phép." });
    }
    if (leave.photographer_id !== req.photographer.id) {
      return res.status(403).json({ success: false, error: "Bạn không có quyền hủy lịch nghỉ của thợ ảnh khác." });
    }

    await pool.query(`DELETE FROM photographer_leaves WHERE id = ?`, [leaveId]);
    return res.json({ success: true, message: "Đã hủy ngày nghỉ phép thành công!" });
  } catch (error) {
    console.error("Lỗi deleteMyLeave:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi hủy lịch nghỉ phép." });
  }
}

/**
 * GET /api/photographer/profile
 * Trả về hồ sơ cá nhân + danh sách đánh giá 5 sao của chính nhiếp ảnh gia.
 */
export async function getMyProfileAndReviews(req, res) {
  try {
    const [reviews] = await pool.query(
      `SELECT r.id, r.photographer_rating, r.service_rating, r.comment, r.created_at,
        u.full_name AS customer_name, s.name AS service_name, b.booking_date
       FROM reviews r
       INNER JOIN users u ON u.id = r.user_id
       INNER JOIN services s ON s.id = r.service_id
       INNER JOIN bookings b ON b.id = r.booking_id
       WHERE r.photographer_id = ?
       ORDER BY r.created_at DESC`,
      [req.photographer.id]
    );

    const reviewCount = reviews.length;
    const avgRating = reviewCount
      ? Number((reviews.reduce((sum, r) => sum + Number(r.photographer_rating), 0) / reviewCount).toFixed(1))
      : 0;

    return res.json({
      success: true,
      data: {
        profile: req.photographer,
        stats: { reviewCount, avgRating },
        reviews: reviews.map((r) => ({
          id: r.id,
          photographerRating: Number(r.photographer_rating),
          serviceRating: Number(r.service_rating),
          comment: r.comment,
          customerName: r.customer_name,
          serviceName: r.service_name,
          bookingDate: r.booking_date,
          createdAt: r.created_at,
        })),
      },
    });
  } catch (error) {
    console.error("Lỗi getMyProfileAndReviews:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải hồ sơ và đánh giá." });
  }
}

/**
 * PUT /api/photographer/profile
 * Cập nhật đoạn giới thiệu ngắn (bio) của chính nhiếp ảnh gia.
 */
export async function updateMyBio(req, res) {
  try {
    const bio = req.body?.bio !== undefined ? String(req.body.bio).trim().slice(0, 1000) : "";
    await pool.query(`UPDATE photographers SET bio = ? WHERE id = ?`, [bio || null, req.photographer.id]);
    return res.json({ success: true, message: "Đã cập nhật giới thiệu hồ sơ thành công!" });
  } catch (error) {
    console.error("Lỗi updateMyBio:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật hồ sơ." });
  }
}
