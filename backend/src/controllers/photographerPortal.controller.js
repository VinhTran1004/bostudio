/**
 * @file backend/src/controllers/photographerPortal.controller.js
 * @description RESTful API dành riêng cho Cổng Nhiếp Ảnh Gia (vai trò PHOTOGRAPHER).
 */

import { v4 as uuidv4 } from "uuid";
import { pool, withScheduleLock } from "../config/db.js";
import { autoCancelExpiredBookings } from "../utils/scheduling.js";
import { emitNotification, recordAuditLog } from "../utils/realtime.js";

export async function ensurePhotographerOwnsAlbum(req, res, next) {
  try {
    const albumId = req.params.albumId || req.params.id;
    const [rows] = await pool.query(
      `SELECT a.ma_bo_anh, b.ma_nhiep_anh_gia, b.trang_thai AS booking_status
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       WHERE a.ma_bo_anh = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) {
      return res.status(404).json({ success: false, error: "Album không tồn tại." });
    }
    if (album.ma_nhiep_anh_gia !== req.photographer.id) {
      return res.status(403).json({
        success: false,
        error: "Từ chối truy cập: Bạn chỉ có quyền thao tác trên bộ ảnh thuộc ca chụp được giao cho mình.",
      });
    }
    if (req.method !== "GET" && ["CHO_XAC_NHAN", "DA_HUY"].includes(album.booking_status)) {
      return res.status(400).json({
        success: false,
        error: `Không thể thao tác ghi trên bộ ảnh khi đơn đặt lịch đang ở trạng thái "${album.booking_status}".`,
      });
    }
    return next();
  } catch (error) {
    console.error("Lỗi ensurePhotographerOwnsAlbum:", error);
    return res.status(500).json({ success: false, error: "Lỗi máy chủ khi kiểm tra quyền truy cập album." });
  }
}

export async function getMyAssignedBookings(req, res) {
  try {
    await autoCancelExpiredBookings();

    const [rows] = await pool.query(
      `SELECT b.ma_don_dat_lich, b.ngay_chup, b.khung_gio, b.trang_thai, b.ghi_chu_khach, b.ngay_tao,
        u.ho_ten AS customer_name, u.so_dien_thoai AS customer_phone,
        s.ten_goi AS service_name,
        c.ten_chu_de AS concept_name, c.dia_diem AS concept_location,
        a.ma_bo_anh AS album_id, a.trang_thai AS album_status
       FROM don_dat_lich b
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       LEFT JOIN bo_anh a ON a.ma_don_dat_lich = b.ma_don_dat_lich
       WHERE b.ma_nhiep_anh_gia = ?
       ORDER BY b.ngay_chup DESC, b.khung_gio ASC`,
      [req.photographer.id]
    );

    const data = rows.map((b) => ({
      id: b.ma_don_dat_lich,
      customerName: b.customer_name,
      customerPhone: b.customer_phone,
      serviceName: b.service_name,
      conceptName: b.concept_name || null,
      conceptLocation: b.concept_location || null,
      photographerId: req.photographer.id,
      photographerName: req.photographer.fullName,
      bookingDate: b.ngay_chup,
      timeSlot: b.khung_gio,
      status: b.trang_thai,
      clientNote: b.ghi_chu_khach,
      hasAlbum: Boolean(b.album_id),
      albumId: b.album_id || null,
      albumStatus: b.album_status || null,
      createdAt: b.ngay_tao,
    }));

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getMyAssignedBookings:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải lịch chụp được phân công." });
  }
}

export async function updateMyBookingProgress(req, res) {
  try {
    const { id } = req.params;
    const { status: newStatus } = req.body || {};

    const ALLOWED_PHOTOGRAPHER_TRANSITIONS = {
      DA_COC: ["DANG_CHUP"],
      DANG_CHUP: ["CHO_DUYET_ANH"],
    };

    const [rows] = await pool.query(
      `SELECT b.ma_don_dat_lich, b.ma_nhiep_anh_gia, b.trang_thai, a.ma_bo_anh AS album_id
       FROM don_dat_lich b
       LEFT JOIN bo_anh a ON a.ma_don_dat_lich = b.ma_don_dat_lich
       WHERE b.ma_don_dat_lich = ? LIMIT 1`,
      [id]
    );
    const booking = rows[0];
    if (!booking) {
      return res.status(404).json({ success: false, error: "Không tìm thấy ca chụp." });
    }
    if (booking.ma_nhiep_anh_gia !== req.photographer.id) {
      return res.status(403).json({
        success: false,
        error: "Từ chối truy cập: Bạn không phụ trách ca chụp này.",
      });
    }

    const allowedNext = ALLOWED_PHOTOGRAPHER_TRANSITIONS[booking.trang_thai] || [];
    if (!allowedNext.includes(newStatus)) {
      return res.status(403).json({
        success: false,
        error: `Nhiếp ảnh gia không được phép chuyển trạng thái từ "${booking.trang_thai}" sang "${newStatus}".`,
      });
    }

    if (newStatus === "CHO_DUYET_ANH") {
      const [photoCountRows] = booking.album_id
        ? await pool.query(`SELECT COUNT(*) AS cnt FROM anh_trong_bo WHERE ma_bo_anh = ?`, [booking.album_id])
        : [[{ cnt: 0 }]];
      if (Number(photoCountRows[0]?.cnt || 0) === 0) {
        return res.status(400).json({
          success: false,
          error:
            "Vui lòng vào Album tải lên ít nhất 1 ảnh gốc trước — hệ thống sẽ tự động chuyển đơn sang Chờ khách duyệt ảnh và gửi thông báo cho khách.",
        });
      }
    }

    await pool.query(`UPDATE don_dat_lich SET trang_thai = ? WHERE ma_don_dat_lich = ?`, [newStatus, id]);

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
      summary: `Nhiếp ảnh gia ${req.photographer.fullName} chuyển ca #${id.slice(0, 8).toUpperCase()} từ ${booking.trang_thai} sang ${newStatus}.`,
    });

    return res.json({ success: true, message: `Đã cập nhật trạng thái ca chụp sang "${newStatus}"!` });
  } catch (error) {
    console.error("Lỗi updateMyBookingProgress:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật tiến độ ca chụp." });
  }
}

export async function getMyAssignedAlbums(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT a.*,
        b.ngay_chup, b.trang_thai AS booking_status,
        u.ho_ten AS customer_name, u.so_dien_thoai AS customer_phone,
        s.ten_goi AS service_name,
        (SELECT COUNT(*) FROM anh_trong_bo ph WHERE ph.ma_bo_anh = a.ma_bo_anh) AS total_photos,
        (SELECT COUNT(*) FROM anh_trong_bo ph WHERE ph.ma_bo_anh = a.ma_bo_anh AND ph.da_duoc_chon = 1) AS selected_photos,
        (SELECT COUNT(*) FROM anh_trong_bo ph WHERE ph.ma_bo_anh = a.ma_bo_anh AND ph.anh_hau_ky_bao_mat IS NOT NULL) AS retouched_photos,
        (SELECT COUNT(*) FROM anh_trong_bo ph WHERE ph.ma_bo_anh = a.ma_bo_anh AND ph.can_chinh_sua_lai = 1) AS revision_photos
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       WHERE b.ma_nhiep_anh_gia = ?
         AND b.trang_thai NOT IN ('CHO_XAC_NHAN', 'DA_HUY')
       ORDER BY a.ngay_cap_nhat DESC`,
      [req.photographer.id]
    );

    const data = rows.map((a) => ({
      id: a.ma_bo_anh,
      bookingId: a.ma_don_dat_lich,
      title: a.tieu_de,
      status: a.trang_thai,
      customerApproved: Boolean(a.khach_da_nghiem_thu),
      revisionNote: a.ghi_chu_sua_lai || null,
      revisionCount: Number(a.so_lan_sua_lai || 0),
      bookingDate: a.ngay_chup,
      bookingStatus: a.booking_status,
      customerName: a.customer_name,
      customerPhone: a.customer_phone,
      serviceName: a.service_name,
      totalPhotos: Number(a.total_photos || 0),
      selectedPhotos: Number(a.selected_photos || 0),
      retouchedPhotos: Number(a.retouched_photos || 0),
      revisionPhotos: Number(a.revision_photos || 0),
      createdAt: a.ngay_tao,
    }));

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getMyAssignedAlbums:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải danh sách album được phân công." });
  }
}

export async function getMyLeaves(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT ma_lich_nghi_phep, ngay_nghi, ly_do, ngay_tao FROM lich_nghi_phep WHERE ma_nhiep_anh_gia = ? ORDER BY ngay_nghi ASC`,
      [req.photographer.id]
    );
    const data = rows.map((l) => ({
      id: l.ma_lich_nghi_phep,
      photographerId: req.photographer.id,
      photographerName: req.photographer.fullName,
      date:
        typeof l.ngay_nghi === "string"
          ? l.ngay_nghi.slice(0, 10)
          : new Date(l.ngay_nghi).toISOString().split("T")[0],
      reason: l.ly_do,
      createdAt: l.ngay_tao,
    }));
    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getMyLeaves:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải lịch nghỉ phép." });
  }
}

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
        `SELECT ma_don_dat_lich, khung_gio FROM don_dat_lich
         WHERE ma_nhiep_anh_gia = ? AND ngay_chup = ? AND trang_thai NOT IN ('DA_HUY', 'HOAN_THANH')
         LIMIT 1 FOR UPDATE`,
        [req.photographer.id, date]
      );
      if (busyRows.length > 0) {
        const busyErr = new Error(
          `Không thể đăng ký nghỉ ngày ${date}: Bạn đã có lịch chụp (${busyRows[0].khung_gio}) trong ngày này. Vui lòng báo Admin điều phối trước.`
        );
        busyErr.statusCode = 409;
        throw busyErr;
      }

      await conn.query(
        `INSERT INTO lich_nghi_phep (ma_lich_nghi_phep, ma_nhiep_anh_gia, ngay_nghi, ly_do) VALUES (?, ?, ?, ?)`,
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

export async function deleteMyLeave(req, res) {
  try {
    const { leaveId } = req.params;
    const [rows] = await pool.query(
      `SELECT ma_lich_nghi_phep, ma_nhiep_anh_gia FROM lich_nghi_phep WHERE ma_lich_nghi_phep = ? LIMIT 1`,
      [leaveId]
    );
    const leave = rows[0];
    if (!leave) {
      return res.status(404).json({ success: false, error: "Không tìm thấy lịch nghỉ phép." });
    }
    if (leave.ma_nhiep_anh_gia !== req.photographer.id) {
      return res.status(403).json({ success: false, error: "Bạn không có quyền hủy lịch nghỉ của thợ ảnh khác." });
    }

    await pool.query(`DELETE FROM lich_nghi_phep WHERE ma_lich_nghi_phep = ?`, [leaveId]);
    return res.json({ success: true, message: "Đã hủy ngày nghỉ phép thành công!" });
  } catch (error) {
    console.error("Lỗi deleteMyLeave:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi hủy lịch nghỉ phép." });
  }
}

export async function getMyProfileAndReviews(req, res) {
  try {
    const [reviews] = await pool.query(
      `SELECT r.ma_danh_gia, r.diem_nhiep_anh_gia, r.diem_dich_vu, r.nhan_xet, r.ngay_tao,
        u.ho_ten AS customer_name, s.ten_goi AS service_name, b.ngay_chup
       FROM danh_gia r
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = r.ma_nguoi_dung
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = r.ma_goi_dich_vu
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = r.ma_don_dat_lich
       WHERE r.ma_nhiep_anh_gia = ?
       ORDER BY r.ngay_tao DESC`,
      [req.photographer.id]
    );

    const reviewCount = reviews.length;
    const avgRating = reviewCount
      ? Number((reviews.reduce((sum, r) => sum + Number(r.diem_nhiep_anh_gia), 0) / reviewCount).toFixed(1))
      : 0;

    return res.json({
      success: true,
      data: {
        profile: req.photographer,
        stats: { reviewCount, avgRating },
        reviews: reviews.map((r) => ({
          id: r.ma_danh_gia,
          photographerRating: Number(r.diem_nhiep_anh_gia),
          serviceRating: Number(r.diem_dich_vu),
          comment: r.nhan_xet,
          customerName: r.customer_name,
          serviceName: r.service_name,
          bookingDate: r.ngay_chup,
          createdAt: r.ngay_tao,
        })),
      },
    });
  } catch (error) {
    console.error("Lỗi getMyProfileAndReviews:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải hồ sơ và đánh giá." });
  }
}

export async function updateMyBio(req, res) {
  try {
    const bio = req.body?.bio !== undefined ? String(req.body.bio).trim().slice(0, 1000) : "";
    await pool.query(`UPDATE nhiep_anh_gia SET gioi_thieu = ? WHERE ma_nhiep_anh_gia = ?`, [
      bio || null,
      req.photographer.id,
    ]);
    return res.json({ success: true, message: "Đã cập nhật giới thiệu hồ sơ thành công!" });
  } catch (error) {
    console.error("Lỗi updateMyBio:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật hồ sơ." });
  }
}
