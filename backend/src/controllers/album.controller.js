/**
 * @file backend/src/controllers/album.controller.js
 * @description RESTful API Cổng duyệt ảnh trực tuyến (Proofing), Tải ảnh bảo mật,
 * Nghiệm thu / Yêu cầu sửa lại, Định mức ảnh Retouch & Quản lý Album phía Admin.
 */

import path from "path";
import fsSync from "fs";
import fs from "fs/promises";
import JSZip from "jszip";
import { v4 as uuidv4 } from "uuid";
import { pool, withTransaction } from "../config/db.js";
import { signMediaToken, verifyJwtAndLoadUser } from "../middlewares/auth.middleware.js";
import { resolveStoredFilePath, deleteMultipleUploadedFiles } from "../utils/fileStorage.js";
import { emitNotification, notifyPhotographerByProfileId, recordAuditLog } from "../utils/realtime.js";
import {
  sendStudioEmail,
  getAlbumReadyForProofingEmail,
  getRetouchSubmissionEmail,
  getAlbumCompletedEmail,
} from "../utils/email/index.js";

function mapCustomerPhotoRow(ph, isCompleted) {
  const hasDistinctRetouch = Boolean(
    ph.anh_hau_ky_bao_mat && ph.anh_goc_bao_mat && ph.anh_hau_ky_bao_mat !== ph.anh_goc_bao_mat
  );
  return {
    id: ph.ma_anh,
    albumId: ph.ma_bo_anh,
    watermarkUrl: ph.anh_xem_truoc,
    originalWatermarkUrl: ph.anh_goc_xem_truoc || null,
    cleanUrl: isCompleted ? `/api/photos/${ph.ma_anh}/file` : null,
    originalCleanUrl: isCompleted && hasDistinctRetouch ? `/api/photos/${ph.ma_anh}/file?variant=original` : null,
    finalUrl: isCompleted ? `/api/photos/${ph.ma_anh}/file` : null,
    isRetouched: Boolean(ph.anh_hau_ky_bao_mat),
    isSelected: Boolean(ph.da_duoc_chon),
    clientNote: ph.ghi_chu_khach,
    needsRevision: Boolean(ph.can_chinh_sua_lai),
    revisionNote: ph.ghi_chu_sua_lai || null,
    createdAt: ph.ngay_tao,
  };
}

function mapCustomerAlbumRow(a, photosList, { photosLoaded = true, mediaToken = null } = {}) {
  const totalPrice = Number(a.tong_tien);
  const depositAmount = Number(a.tien_coc);
  const paidAmount = Number(a.so_tien_da_tra > 0 ? a.so_tien_da_tra : a.da_thanh_toan_du ? totalPrice : depositAmount);
  const remainingAmount = Math.max(0, totalPrice - paidAmount);

  return {
    id: a.ma_bo_anh,
    bookingId: a.ma_don_dat_lich,
    title: a.tieu_de,
    status: a.trang_thai,
    customerApproved: Boolean(a.khach_da_nghiem_thu),
    approvedAt: a.thoi_diem_nghiem_thu,
    revisionNote: a.ghi_chu_sua_lai || null,
    revisionCount: Number(a.so_lan_sua_lai || 0),
    createdAt: a.ngay_tao,
    photosCount: Number(a.photos_count ?? photosList.length),
    selectedCount: Number(a.selected_count ?? photosList.filter((p) => p.isSelected).length),
    photosLoaded,
    mediaToken,
    booking: {
      serviceName: a.service_name,
      conceptName: a.concept_name || null,
      bookingDate: a.ngay_chup,
      photographerName: a.photographer_name,
      isFullyPaid: Boolean(a.da_thanh_toan_du) && remainingAmount === 0,
      totalPrice,
      depositAmount,
      paidAmount,
      remainingAmount,
      includedRetouchCount: Number(a.so_anh_chinh_sua_mac_dinh ?? 10),
      extraRetouchPrice: Number(a.phi_chinh_sua_them ?? 50000),
    },
    photos: photosList,
  };
}

export async function getMyAlbums(req, res) {
  try {
    const summaryOnly = req.query.summary === "1" || req.query.summary === "true";
    const mediaToken = signMediaToken(req.user.userId);

    const [albumRows] = await pool.query(
      `SELECT a.*,
        b.ngay_chup, b.trang_thai AS booking_status, b.da_thanh_toan_du, b.tong_tien, b.tien_coc, b.so_tien_da_tra,
        s.ten_goi AS service_name, s.so_anh_chinh_sua_mac_dinh, s.phi_chinh_sua_them,
        c.ten_chu_de AS concept_name,
        p.ho_ten AS photographer_name,
        (SELECT COUNT(*) FROM anh_trong_bo ph WHERE ph.ma_bo_anh = a.ma_bo_anh) AS photos_count,
        (SELECT COUNT(*) FROM anh_trong_bo ph WHERE ph.ma_bo_anh = a.ma_bo_anh AND ph.da_duoc_chon = 1) AS selected_count
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       INNER JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = b.ma_nhiep_anh_gia
       WHERE b.ma_nguoi_dung = ?
         AND b.trang_thai IN ('CHO_DUYET_ANH', 'DANG_RETOUCH', 'HOAN_THANH')
       ORDER BY a.ngay_tao DESC`,
      [req.user.userId]
    );

    if (albumRows.length === 0) {
      return res.json({ success: true, mediaToken, data: [] });
    }

    if (summaryOnly) {
      const data = albumRows.map((a) => mapCustomerAlbumRow(a, [], { photosLoaded: false, mediaToken }));
      return res.json({ success: true, mediaToken, data });
    }

    const albumIds = albumRows.map((a) => a.ma_bo_anh);
    const placeholders = albumIds.map(() => "?").join(",");
    const [photoRows] = await pool.query(
      `SELECT * FROM anh_trong_bo WHERE ma_bo_anh IN (${placeholders}) ORDER BY ngay_tao ASC`,
      albumIds
    );

    const statusByAlbum = {};
    for (const a of albumRows) statusByAlbum[a.ma_bo_anh] = a.trang_thai;

    const photosByAlbum = {};
    for (const ph of photoRows) {
      if (!photosByAlbum[ph.ma_bo_anh]) photosByAlbum[ph.ma_bo_anh] = [];
      const isCompleted = statusByAlbum[ph.ma_bo_anh] === "HOAN_THANH";
      photosByAlbum[ph.ma_bo_anh].push(mapCustomerPhotoRow(ph, isCompleted));
    }

    const data = albumRows.map((a) =>
      mapCustomerAlbumRow(a, photosByAlbum[a.ma_bo_anh] || [], { photosLoaded: true, mediaToken })
    );

    return res.json({ success: true, mediaToken, data });
  } catch (error) {
    console.error("Lỗi getMyAlbums:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy danh sách album." });
  }
}

export async function getMyAlbumDetail(req, res) {
  try {
    const { id: albumId } = req.params;
    const isAdmin = req.user.role === "ADMIN";
    const [albumRows] = await pool.query(
      `SELECT a.*,
        b.ma_nguoi_dung AS owner_id, b.ngay_chup, b.trang_thai AS booking_status, b.da_thanh_toan_du, b.tong_tien, b.tien_coc, b.so_tien_da_tra,
        s.ten_goi AS service_name, s.so_anh_chinh_sua_mac_dinh, s.phi_chinh_sua_them,
        c.ten_chu_de AS concept_name,
        p.ho_ten AS photographer_name
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       INNER JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = b.ma_nhiep_anh_gia
       WHERE a.ma_bo_anh = ? LIMIT 1`,
      [albumId]
    );
    const album = albumRows[0];
    if (!album) {
      return res.status(404).json({ success: false, error: "Album không tồn tại." });
    }
    if (!isAdmin && album.owner_id !== req.user.userId) {
      return res.status(403).json({ success: false, error: "Bạn không có quyền truy cập album này." });
    }
    if (!isAdmin && !["CHO_DUYET_ANH", "DANG_RETOUCH", "HOAN_THANH"].includes(album.booking_status)) {
      return res.status(400).json({ success: false, error: "Album này chưa sẵn sàng duyệt ảnh." });
    }

    const [photoRows] = await pool.query(
      `SELECT * FROM anh_trong_bo WHERE ma_bo_anh = ? ORDER BY ngay_tao ASC`,
      [albumId]
    );
    const isCompleted = album.trang_thai === "HOAN_THANH";
    const photos = photoRows.map((ph) => mapCustomerPhotoRow(ph, isCompleted));
    const mediaToken = signMediaToken(req.user.userId);

    return res.json({
      success: true,
      mediaToken,
      data: mapCustomerAlbumRow(album, photos, { photosLoaded: true, mediaToken }),
    });
  } catch (error) {
    console.error("Lỗi getMyAlbumDetail:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải chi tiết album." });
  }
}

/**
 * GET /api/photos/:id/file
 * Đã tối ưu (Mục 5.3): Hỗ trợ Signed Media Token ngắn hạn 15 phút & truyền trực tiếp bằng res.sendFile (HTTP Range/ETag Streaming).
 */
export async function getProtectedPhotoFile(req, res) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : req.query.token
      ? String(req.query.token).trim()
      : null;

    if (!token) {
      return res.status(401).json({ error: "Vui lòng đăng nhập để truy cập ảnh chất lượng cao." });
    }

    let session;
    try {
      session = await verifyJwtAndLoadUser(token, { allowMediaToken: true });
    } catch (authErr) {
      const status = authErr?.statusCode === 401 ? 401 : 500;
      return res.status(status).json({ error: authErr?.message || "Phiên đăng nhập không hợp lệ." });
    }

    const { id: photoId } = req.params;
    const [rows] = await pool.query(
      `SELECT ph.*, a.trang_thai AS album_status, b.ma_nguoi_dung AS owner_id, p.ma_nguoi_dung AS photographer_user_id
       FROM anh_trong_bo ph
       INNER JOIN bo_anh a ON a.ma_bo_anh = ph.ma_bo_anh
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       LEFT JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = b.ma_nhiep_anh_gia
       WHERE ph.ma_anh = ? LIMIT 1`,
      [photoId]
    );
    const photo = rows[0];
    if (!photo) return res.status(404).json({ error: "Không tìm thấy bức ảnh." });

    const isOwner = session.userId === photo.owner_id;
    const isAdmin = session.role === "ADMIN";
    const isAssignedPhotographer = session.role === "PHOTOGRAPHER" && photo.photographer_user_id === session.userId;
    if (!isOwner && !isAdmin && !isAssignedPhotographer) {
      return res.status(403).json({ error: "Bạn không có quyền truy cập bức ảnh này." });
    }

    if (!isAdmin && !isAssignedPhotographer && photo.album_status !== "HOAN_THANH") {
      return res.status(403).json({
        error: "Ảnh chất lượng cao không watermark chỉ được mở khi Studio đã hoàn tất bàn giao.",
      });
    }

    const isOriginalVariant = req.query.variant === "original";
    const targetUrl = isOriginalVariant
      ? photo.anh_goc_bao_mat || photo.anh_goc_xem_truoc || photo.anh_xem_truoc
      : photo.anh_hau_ky_bao_mat || photo.anh_goc_bao_mat || photo.anh_xem_truoc;
    if (!targetUrl) return res.status(404).json({ error: "Không tìm thấy đường dẫn ảnh." });

    if (/^https?:\/\//i.test(targetUrl)) {
      return res.redirect(targetUrl);
    }

    const absPath = resolveStoredFilePath(targetUrl);
    if (!absPath) return res.status(404).json({ error: "Đường dẫn tệp không hợp lệ." });

    try {
      await fs.access(absPath);
    } catch {
      return res.status(404).json({ error: "Tệp ảnh vật lý không còn tồn tại trên máy chủ." });
    }

    const ext = path.extname(absPath).toLowerCase();
    const mimeMap = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };
    res.setHeader("Content-Type", mimeMap[ext] || "image/jpeg");
    res.setHeader("Cache-Control", "private, max-age=3600");
    if (req.query.download === "1") {
      res.setHeader("Content-Disposition", `attachment; filename="BoStudio_${photo.ma_anh.slice(0, 8)}${ext || ".jpg"}"`);
    }
    return res.sendFile(absPath);
  } catch (error) {
    console.error("Lỗi getProtectedPhotoFile:", error);
    if (!res.headersSent) {
      return res.status(500).json({ error: "Không thể đọc tệp ảnh." });
    }
  }
}

/**
 * PATCH /api/photos/:id/selection
 */
export async function updatePhotoSelection(req, res) {
  try {
    const { id: photoId } = req.params;
    const { isSelected, clientNote } = req.body;
    const session = req.user;

    const [rows] = await pool.query(
      `SELECT ph.ma_anh, a.trang_thai AS album_status, b.ma_nguoi_dung AS owner_id
       FROM anh_trong_bo ph
       INNER JOIN bo_anh a ON a.ma_bo_anh = ph.ma_bo_anh
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       WHERE ph.ma_anh = ? LIMIT 1`,
      [photoId]
    );
    const photo = rows[0];
    if (!photo) return res.status(404).json({ success: false, error: "Bức ảnh không tồn tại." });
    if (photo.owner_id !== session.userId && session.role !== "ADMIN") {
      return res.status(403).json({ success: false, error: "Từ chối truy cập: Bạn không có quyền thao tác trên bức ảnh này." });
    }
    if (photo.album_status !== "CHO_KHACH_DUYET" && session.role !== "ADMIN") {
      return res.status(400).json({
        success: false,
        error: "Album đã được gửi hoặc đang trong tiến trình hậu kỳ, không thể thay đổi lựa chọn.",
      });
    }

    await pool.query(
      `UPDATE anh_trong_bo SET da_duoc_chon = ?, ghi_chu_khach = ? WHERE ma_anh = ?`,
      [Boolean(isSelected), clientNote ? String(clientNote).trim() : null, photoId]
    );

    return res.json({ success: true });
  } catch (error) {
    console.error("Lỗi updatePhotoSelection:", error);
    return res.status(500).json({ success: false, error: "Lỗi hệ thống khi cập nhật trạng thái ảnh." });
  }
}

export async function submitPhotoSelection(req, res) {
  try {
    const { id: albumId } = req.params;
    const session = req.user;

    const [rows] = await pool.query(
      `SELECT a.*, b.ma_nguoi_dung AS owner_id, b.ma_nhiep_anh_gia, b.trang_thai AS booking_status, b.tong_tien, b.so_tien_da_tra,
        s.so_anh_chinh_sua_mac_dinh, s.phi_chinh_sua_them
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       WHERE a.ma_bo_anh = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });
    if (album.owner_id !== session.userId && session.role !== "ADMIN") {
      return res.status(403).json({ success: false, error: "Bạn không có quyền truy cập album này." });
    }
    if (["CHO_XAC_NHAN", "DA_HUY"].includes(album.booking_status)) {
      return res.status(400).json({
        success: false,
        error: `Không thể gửi danh sách chọn ảnh khi đơn đặt lịch đang ở trạng thái "${album.booking_status}".`,
      });
    }
    if (album.trang_thai !== "CHO_KHACH_DUYET") {
      return res.status(400).json({ success: false, error: "Album này đã được gửi trước đó." });
    }

    let selectedCount = 0;
    let notesCount = 0;
    let extraPhotos = 0;
    let extraFee = 0;

    await withTransaction(async (conn) => {
      // Khóa nguyên tử bản ghi bo_anh để chống gửi trùng 2 lần làm cộng đúp extraFee (HIGH-02)
      const [lockedAlbRows] = await conn.query(
        `SELECT trang_thai FROM bo_anh WHERE ma_bo_anh = ? LIMIT 1 FOR UPDATE`,
        [albumId]
      );
      if (!lockedAlbRows[0] || lockedAlbRows[0].trang_thai !== "CHO_KHACH_DUYET") {
        const err = new Error("Album này đã được gửi danh sách chọn ảnh trước đó.");
        err.statusCode = 400;
        throw err;
      }

      const [countRows] = await conn.query(
        `SELECT
          SUM(CASE WHEN da_duoc_chon = 1 THEN 1 ELSE 0 END) AS selected_count,
          SUM(CASE WHEN da_duoc_chon = 1 AND ghi_chu_khach IS NOT NULL AND ghi_chu_khach <> '' THEN 1 ELSE 0 END) AS notes_count
         FROM anh_trong_bo WHERE ma_bo_anh = ?`,
        [albumId]
      );
      selectedCount = Number(countRows[0]?.selected_count || 0);
      notesCount = Number(countRows[0]?.notes_count || 0);

      if (selectedCount === 0) {
        const err = new Error("Vui lòng chọn ít nhất 1 ảnh trước khi gửi cho studio.");
        err.statusCode = 400;
        throw err;
      }

      const includedCount = Number(album.so_anh_chinh_sua_mac_dinh ?? 10);
      const extraPricePerPhoto = Number(album.phi_chinh_sua_them ?? 50000);
      extraPhotos = Math.max(0, selectedCount - includedCount);
      extraFee = extraPhotos * extraPricePerPhoto;

      const [updAlb] = await conn.query(
        `UPDATE bo_anh SET trang_thai = 'DANG_RETOUCH' WHERE ma_bo_anh = ? AND trang_thai = 'CHO_KHACH_DUYET'`,
        [albumId]
      );
      if (updAlb.affectedRows !== 1) {
        const err = new Error("Album này đã được gửi danh sách chọn ảnh trước đó.");
        err.statusCode = 400;
        throw err;
      }

      if (extraFee > 0) {
        await conn.query(
          `UPDATE don_dat_lich
           SET trang_thai = 'DANG_RETOUCH',
               tong_tien = tong_tien + ?,
               da_thanh_toan_du = CASE WHEN so_tien_da_tra >= (tong_tien + ?) THEN 1 ELSE 0 END,
               trang_thai_coc = CASE WHEN so_tien_da_tra >= (tong_tien + ?) THEN 'DA_QUYET_TOAN' ELSE 'DA_COC' END
           WHERE ma_don_dat_lich = ?`,
          [extraFee, extraFee, extraFee, album.ma_don_dat_lich]
        );
      } else {
        await conn.query(`UPDATE don_dat_lich SET trang_thai = 'DANG_RETOUCH' WHERE ma_don_dat_lich = ?`, [
          album.ma_don_dat_lich,
        ]);
      }
    });

    sendStudioEmail({
      to: session.email,
      subject: `[Bơ Studio] Đã nhận danh sách ${selectedCount} ảnh cần chỉnh sửa của bạn`,
      html: getRetouchSubmissionEmail({
        customerName: session.fullName,
        albumTitle: album.tieu_de,
        selectedCount,
        notesCount,
      }),
    }).catch((err) => console.warn("[Email Notice] Lỗi gửi mail retouch:", err?.message));

    emitNotification({
      recipientRole: "ADMIN",
      type: "SELECTION_SUBMITTED",
      title: "Khách hàng đã chọn ảnh hậu kỳ",
      message: `${session.fullName} đã gửi ${selectedCount} ảnh cần chỉnh sửa cho "${album.tieu_de}".`,
      link: `/admin/albums/${albumId}`,
    });
    notifyPhotographerByProfileId(album.ma_nhiep_anh_gia, {
      type: "SELECTION_SUBMITTED",
      title: "Khách đã gửi danh sách ảnh cần hậu kỳ",
      message: `${session.fullName} vừa gửi ${selectedCount} ảnh cần chỉnh sửa cho bộ ảnh "${album.tieu_de}".`,
      link: `/photographer/albums/${albumId}`,
    });
    recordAuditLog({
      actor: session,
      action: "SUBMIT_SELECTION",
      entityType: "ALBUM",
      entityId: albumId,
      summary: `Gửi danh sách ${selectedCount} ảnh cần chỉnh sửa (vượt gói: ${extraPhotos} ảnh, phụ thu: ${extraFee.toLocaleString("vi-VN")} VNĐ).`,
    });

    return res.json({
      success: true,
      extraPhotos,
      extraFee,
      message:
        extraFee >0
          ? `Đã gửi ${selectedCount} ảnh (vượt ${extraPhotos} ảnh định mức, phụ thu +${extraFee.toLocaleString("vi-VN")} VNĐ).`
          : `Đã gửi thành công danh sách ${selectedCount} ảnh cho Studio!`,
    });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    console.error("Lỗi submitPhotoSelection:", error);
    return res.status(500).json({ success: false, error: "Lỗi hệ thống khi gửi danh sách duyệt ảnh." });
  }
}

/**
 * POST /api/albums/:id/approve
 * Hỗ trợ 2 trường hợp:
 * 1. DANG_RETOUCH: Khách nghiệm thu hài lòng với các bản đã retouch.
 * 2. CHO_KHACH_DUYET (Fast-Track): Khách ưng ý 100% toàn bộ ảnh gốc, không cần retouch thêm ->chốt nhận ảnh luôn!
 */
export async function approveAlbum(req, res) {
  try {
    const { id: albumId } = req.params;
    const session = req.user;

    const [rows] = await pool.query(
      `SELECT a.ma_bo_anh, a.tieu_de, a.ma_don_dat_lich, a.trang_thai, b.ma_nguoi_dung AS owner_id, b.ma_nhiep_anh_gia, b.trang_thai AS booking_status,
        (SELECT COUNT(*) FROM anh_trong_bo ph WHERE ph.ma_bo_anh = a.ma_bo_anh) AS photos_count
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       WHERE a.ma_bo_anh = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });
    if (album.owner_id !== session.userId && session.role !== "ADMIN") {
      return res.status(403).json({ success: false, error: "Bạn không có quyền thao tác trên album này." });
    }
    if (["CHO_XAC_NHAN", "DA_HUY"].includes(album.booking_status)) {
      return res.status(400).json({
        success: false,
        error: `Không thể nghiệm thu bộ ảnh khi đơn đặt lịch đang ở trạng thái "${album.booking_status}".`,
      });
    }
    if (!["CHO_KHACH_DUYET", "DANG_RETOUCH"].includes(album.trang_thai)) {
      return res.status(400).json({ success: false, error: "Album hiện không ở bước duyệt ảnh hoặc nghiệm thu." });
    }
    if (Number(album.photos_count || 0) === 0) {
      return res.status(400).json({ success: false, error: "Album hiện chưa có bức ảnh nào để xác nhận." });
    }

    await withTransaction(async (conn) => {
      await conn.query(
        `UPDATE bo_anh
         SET trang_thai = 'DANG_RETOUCH', khach_da_nghiem_thu = 1, thoi_diem_nghiem_thu = NOW(), ghi_chu_sua_lai = NULL
         WHERE ma_bo_anh = ?`,
        [albumId]
      );
      await conn.query(
        `UPDATE anh_trong_bo SET can_chinh_sua_lai = 0, ghi_chu_sua_lai = NULL WHERE ma_bo_anh = ?`,
        [albumId]
      );
      if (album.trang_thai === "CHO_KHACH_DUYET") {
        await conn.query(`UPDATE don_dat_lich SET trang_thai = 'DANG_RETOUCH' WHERE ma_don_dat_lich = ?`, [
          album.ma_don_dat_lich,
        ]);
      }
    });

    emitNotification({
      recipientRole: "ADMIN",
      type: "ALBUM_APPROVED",
      title: "Khách đã xác nhận hài lòng bộ ảnh",
      message: `${session.fullName} đã bấm xác nhận hài lòng${album.trang_thai === "CHO_KHACH_DUYET" ? " (duyệt nhanh ảnh gốc)" : ""}. Sẵn sàng quyết toán và bàn giao!`,
      link: `/admin/albums/${albumId}`,
    });
    notifyPhotographerByProfileId(album.ma_nhiep_anh_gia, {
      type: "ALBUM_APPROVED",
      title: "Khách đã nghiệm thu hài lòng bộ ảnh",
      message: `${session.fullName} đã xác nhận hài lòng với bộ ảnh "${album.tieu_de}".`,
      link: `/photographer/albums/${albumId}`,
    });
    recordAuditLog({
      actor: session,
      action: "APPROVE_ALBUM",
      entityType: "ALBUM",
      entityId: albumId,
      summary: `Khách xác nhận hài lòng nghiệm thu album${album.trang_thai === "CHO_KHACH_DUYET" ? " (Fast-Track ảnh gốc)" : ""}.`,
    });

    return res.json({
      success: true,
      fastTrack: album.trang_thai === "CHO_KHACH_DUYET",
      message:
        album.trang_thai === "CHO_KHACH_DUYET"
          ? "Đã xác nhận hài lòng với toàn bộ ảnh gốc (không cần chỉnh sửa thêm)! Studio đã nhận thông báo để quyết toán và bàn giao ảnh gốc HQ cho bạn."
          : "Đã xác nhận hài lòng thành công! Bơ Studio đã nhận thông báo nghiệm thu của bạn.",
    });
  } catch (error) {
    console.error("Lỗi approveAlbum:", error);
    return res.status(500).json({ success: false, error: "Lỗi hệ thống khi xác nhận nghiệm thu album." });
  }
}

/**
 * POST /api/albums/:id/request-revision
 * Khách hàng tick chọn từng ảnh đã retouch cần chỉnh sửa lại kèm ghi chú riêng từng tấm.
 * Chặn tuyệt đối việc tick ảnh chưa từng chọn ở vòng 1 (chống lách định mức gói).
 */
export async function requestAlbumRevision(req, res) {
  try {
    const { id: albumId } = req.params;
    const { revisions } = req.body || {};
    const session = req.user;

    if (!Array.isArray(revisions) || revisions.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Vui lòng tick chọn ít nhất 1 ảnh đã chỉnh sửa cần yêu cầu sửa lại.",
      });
    }

    const [rows] = await pool.query(
      `SELECT a.ma_bo_anh, a.tieu_de, a.trang_thai, a.so_lan_sua_lai, b.ma_nguoi_dung AS owner_id, b.ma_nhiep_anh_gia, b.trang_thai AS booking_status
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       WHERE a.ma_bo_anh = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });
    if (album.owner_id !== session.userId && session.role !== "ADMIN") {
      return res.status(403).json({ success: false, error: "Bạn không có quyền thao tác trên album này." });
    }
    if (["CHO_XAC_NHAN", "DA_HUY"].includes(album.booking_status)) {
      return res.status(400).json({ success: false, error: "Không thể yêu cầu sửa ảnh trên đơn chưa cọc hoặc đã hủy." });
    }
    if (album.trang_thai !== "DANG_RETOUCH") {
      return res.status(400).json({ success: false, error: "Chỉ có thể yêu cầu sửa lại khi Studio đang hậu kỳ." });
    }
    if (Number(album.so_lan_sua_lai || 0) >= 2 && session.role !== "ADMIN") {
      return res.status(400).json({
        success: false,
        error: "Bộ ảnh đã sử dụng hết tối đa 2 vòng chỉnh sửa miễn phí theo chính sách của Bơ Studio. Vui lòng liên hệ Studio nếu cần hỗ trợ thêm.",
      });
    }

    const photoIds = Array.from(new Set(revisions.map((r) => String(r?.photoId || "").trim()).filter(Boolean)));
    if (photoIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Danh sách mã ảnh yêu cầu chỉnh sửa không hợp lệ.",
      });
    }
    const placeholders = photoIds.map(() => "?").join(",");
    const [validPhotos] = await pool.query(
      `SELECT ma_anh FROM anh_trong_bo
       WHERE ma_bo_anh = ? AND ma_anh IN (${placeholders}) AND (da_duoc_chon = 1 OR anh_hau_ky_bao_mat IS NOT NULL)`,
      [albumId, ...photoIds]
    );
    if (validPhotos.length !== photoIds.length) {
      return res.status(400).json({
        success: false,
        error: "Chỉ có thể yêu cầu chỉnh sửa lại trên những bức ảnh đã chọn hậu kỳ trước đó.",
      });
    }

    await withTransaction(async (conn) => {
      for (const item of revisions) {
        const cleanNote = String(item.note || "").trim() || "Khách yêu cầu chỉnh sửa lại ảnh này";
        await conn.query(
          `UPDATE anh_trong_bo SET can_chinh_sua_lai = 1, ghi_chu_sua_lai = ? WHERE ma_anh = ? AND ma_bo_anh = ?`,
          [cleanNote, item.photoId, albumId]
        );
      }

      await conn.query(
        `UPDATE bo_anh
         SET khach_da_nghiem_thu = 0,
             thoi_diem_nghiem_thu = NULL,
             ghi_chu_sua_lai = ?,
             so_lan_sua_lai = so_lan_sua_lai + 1
         WHERE ma_bo_anh = ?`,
        [`Khách hàng yêu cầu chỉnh sửa lại ${revisions.length} bức ảnh.`, albumId]
      );
    });

    emitNotification({
      recipientRole: "ADMIN",
      type: "REVISION_REQUESTED",
      title: "Khách yêu cầu chỉnh sửa thêm ảnh",
      message: `${session.fullName} vừa đánh dấu ${revisions.length} bức ảnh cần chỉnh sửa thêm.`,
      link: `/admin/albums/${albumId}`,
    });
    notifyPhotographerByProfileId(album.ma_nhiep_anh_gia, {
      type: "REVISION_REQUESTED",
      title: "Khách yêu cầu chỉnh sửa lại ảnh",
      message: `${session.fullName} vừa yêu cầu sửa lại ${revisions.length} bức ảnh trong "${album.tieu_de}".`,
      link: `/photographer/albums/${albumId}`,
    });
    recordAuditLog({
      actor: session,
      action: "REQUEST_REVISION",
      entityType: "ALBUM",
      entityId: albumId,
      summary: `Yêu cầu chỉnh sửa lại ${revisions.length} bức ảnh trong album.`,
    });

    return res.json({
      success: true,
      message: `Đã gửi yêu cầu chỉnh sửa lại cho ${revisions.length} bức ảnh! Thợ hậu kỳ sẽ cập nhật bản mới cho bạn sớm nhất.`,
    });
  } catch (error) {
    console.error("Lỗi requestAlbumRevision:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi gửi yêu cầu chỉnh sửa lại." });
  }
}

/**
 * GET /api/albums/:id/download
 */
export async function downloadAlbumZip(req, res) {
  try {
    const { id: albumId } = req.params;
    const session = req.user;

    const [rows] = await pool.query(
      `SELECT a.*, b.ma_nguoi_dung AS owner_id, b.ngay_chup, p.ma_nguoi_dung AS photographer_user_id,
        u.ho_ten AS customer_name, s.ten_goi AS service_name, c.ten_chu_de AS concept_name
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       LEFT JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = b.ma_nhiep_anh_gia
       WHERE a.ma_bo_anh = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ error: "Không tìm thấy album ảnh yêu cầu." });

    const isOwner = session.userId === album.owner_id;
    const isAdmin = session.role === "ADMIN";
    const isAssignedPhotographer =
      session.role === "PHOTOGRAPHER" && Boolean(album.photographer_user_id) && album.photographer_user_id === session.userId;

    if (!isOwner && !isAdmin && !isAssignedPhotographer) {
      return res.status(403).json({ error: "Từ chối truy cập: Bạn không có quyền tải bộ ảnh này." });
    }
    if (!isAdmin && !isAssignedPhotographer && album.trang_thai !== "HOAN_THANH") {
      return res.status(400).json({
        error: "Bộ ảnh này hiện đang trong quá trình chỉnh sửa. Bạn chỉ có thể tải trọn bộ ảnh khi studio đã hoàn tất bàn giao thành phẩm.",
      });
    }

    const [photos] = await pool.query(
      `SELECT * FROM anh_trong_bo WHERE ma_bo_anh = ? ORDER BY ngay_tao ASC`,
      [albumId]
    );
    if (photos.length === 0) {
      return res.status(400).json({ error: "Album này hiện chưa có bức ảnh nào để tải về." });
    }

    const zip = new JSZip();
    const conceptText = album.concept_name ? ` - Concept: ${album.concept_name}` : "";
    const bookingDateStr = new Date(album.ngay_chup).toLocaleDateString("vi-VN");

    zip.file(
      "Loi_Cam_On_Bo_Studio.txt",
      `BƠ STUDIO — NƠI LƯU GIỮ KHOẢNH KHẮC MỘC MẠC & TỰ NHIÊN\n\nKính gửi: ${album.customer_name || "Quý khách hàng"}\nGói chụp: ${album.service_name}${conceptText}\nNgày chụp: ${bookingDateStr}\nMã đặt lịch: ${album.ma_don_dat_lich}\n\nCảm ơn bạn đã tin tưởng đồng hành cùng Bơ Studio!\n`
    );

    let addedCount = 0;
    for (let i = 0; i < photos.length; i++) {
      const photo = photos[i];
      const targetUrl = photo.anh_hau_ky_bao_mat || photo.anh_goc_bao_mat || photo.anh_xem_truoc;
      if (!targetUrl) continue;

      const absoluteFilePath = resolveStoredFilePath(targetUrl);
      if (absoluteFilePath) {
        try {
          await fs.access(absoluteFilePath);
          const ext = path.extname(absoluteFilePath) || ".jpg";
          const paddedIndex = String(i + 1).padStart(2, "0");
          const prefix = photo.anh_hau_ky_bao_mat ? "Retouch" : "Goc";
          zip.file(`BoStudio_${prefix}_${paddedIndex}${ext}`, fsSync.createReadStream(absoluteFilePath));
          addedCount++;
        } catch (fileErr) {
          console.warn(`[ZIP Warning] Không tìm thấy file tại ${absoluteFilePath}:`, fileErr?.message);
        }
      }
    }

    if (addedCount === 0) {
      return res.status(500).json({ error: "Không tìm thấy các tệp ảnh cục bộ trên máy chủ để nén." });
    }

    const sanitizedTitle = (album.tieu_de || "Album")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_");
    const zipFileName = `BoStudio_${sanitizedTitle}_${albumId.slice(0, 8)}.zip`;

    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${zipFileName}"`);
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");

    // Nén chế độ STORE + streamFiles giúp RAM giữ mức phẳng O(1) và không tốn CPU nén lại JPEG
    const zipStream = zip.generateNodeStream({
      type: "nodebuffer",
      compression: "STORE",
      streamFiles: true,
    });
    zipStream.on("error", (streamErr) => {
      console.error("Lỗi luồng nén ZIP:", streamErr);
      if (!res.headersSent) {
        res.status(500).json({ error: "Lỗi máy chủ khi truyền tệp nén album." });
      } else {
        res.destroy(streamErr);
      }
    });
    return zipStream.pipe(res);
  } catch (error) {
    console.error("Lỗi downloadAlbumZip:", error);
    if (!res.headersSent) {
      return res.status(500).json({ error: "Lỗi máy chủ khi tạo tệp nén album." });
    }
  }
}

/* ==========================================================
   ADMIN ALBUM ENDPOINTS
   ========================================================== */

export async function getAllAlbumsAdmin(req, res) {
  try {
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 9));
    const offset = (page - 1) * limit;

    let total = 0;
    if (hasPagination) {
      const [countRows] = await pool.query(
        `SELECT COUNT(*) AS cnt
         FROM bo_anh a
         INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
         WHERE b.trang_thai NOT IN ('CHO_XAC_NHAN', 'DA_HUY')`
      );
      total = Number(countRows[0]?.cnt || 0);
    }

    const limitSql = hasPagination ? " LIMIT ? OFFSET ?" : "";
    const queryParams = hasPagination ? [limit, offset] : [];

    const [rows] = await pool.query(
      `SELECT a.*,
        b.ngay_chup, b.trang_thai AS booking_status, b.da_thanh_toan_du,
        u.ho_ten AS customer_name, u.so_dien_thoai AS customer_phone,
        s.ten_goi AS service_name,
        p.ho_ten AS photographer_name,
        (SELECT COUNT(*) FROM anh_trong_bo ph WHERE ph.ma_bo_anh = a.ma_bo_anh) AS photos_count,
        (SELECT COUNT(*) FROM anh_trong_bo ph WHERE ph.ma_bo_anh = a.ma_bo_anh AND ph.da_duoc_chon = 1) AS selected_count,
        (SELECT anh_xem_truoc FROM anh_trong_bo ph WHERE ph.ma_bo_anh = a.ma_bo_anh ORDER BY ph.ngay_tao ASC LIMIT 1) AS cover_url
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       INNER JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = b.ma_nhiep_anh_gia
       WHERE b.trang_thai NOT IN ('CHO_XAC_NHAN', 'DA_HUY')
       ORDER BY a.ngay_tao DESC${limitSql}`,
      queryParams
    );

    const data = rows.map((a) => ({
      id: a.ma_bo_anh,
      bookingId: a.ma_don_dat_lich,
      title: a.tieu_de,
      status: a.trang_thai,
      customerApproved: Boolean(a.khach_da_nghiem_thu),
      revisionNote: a.ghi_chu_sua_lai || null,
      revisionCount: Number(a.so_lan_sua_lai || 0),
      approvedAt: a.thoi_diem_nghiem_thu,
      createdAt: a.ngay_tao,
      bookingDate: a.ngay_chup,
      bookingStatus: a.booking_status,
      isFullyPaid: Boolean(a.da_thanh_toan_du),
      customerName: a.customer_name,
      customerPhone: a.customer_phone,
      serviceName: a.service_name,
      photographerName: a.photographer_name,
      photosCount: Number(a.photos_count || 0),
      selectedCount: Number(a.selected_count || 0),
      coverUrl: a.cover_url || null,
    }));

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
    console.error("Lỗi getAllAlbumsAdmin:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy danh sách album." });
  }
}

export async function getAlbumDetailAdmin(req, res) {
  try {
    const { id } = req.params;
    const isPhotographerPortal = req.user?.role === "PHOTOGRAPHER";

    const [rows] = await pool.query(
      `SELECT a.*,
        b.ngay_chup, b.trang_thai AS booking_status, b.da_thanh_toan_du, b.tong_tien, b.tien_coc, b.so_tien_da_tra,
        u.ho_ten AS customer_name, u.so_dien_thoai AS customer_phone, u.email AS customer_email,
        s.ten_goi AS service_name,
        c.ten_chu_de AS concept_name,
        p.ho_ten AS photographer_name
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
       INNER JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = b.ma_nhiep_anh_gia
       WHERE a.ma_bo_anh = ? LIMIT 1`,
      [id]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });

    const [photos] = await pool.query(
      `SELECT * FROM anh_trong_bo WHERE ma_bo_anh = ? ORDER BY ngay_tao ASC`,
      [id]
    );

    const totalPrice = Number(album.tong_tien);
    const depositAmount = Number(album.tien_coc);
    const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(album.booking_status);
    const paidAmount = Number(
      album.so_tien_da_tra > 0 ? album.so_tien_da_tra : album.da_thanh_toan_du ? totalPrice : isDeposited ? depositAmount : 0
    );
    const remainingAmount = Math.max(0, totalPrice - paidAmount);

    const bookingPayload = isPhotographerPortal
      ? {
          id: album.ma_don_dat_lich,
          status: album.booking_status,
          customerName: album.customer_name,
          customerPhone: album.customer_phone,
          serviceName: album.service_name,
          conceptName: album.concept_name || null,
          bookingDate: album.ngay_chup,
          photographerName: album.photographer_name,
        }
      : {
          id: album.ma_don_dat_lich,
          status: album.booking_status,
          isFullyPaid: Boolean(album.da_thanh_toan_du) && remainingAmount === 0,
          totalPrice,
          depositAmount,
          paidAmount,
          remainingAmount,
          customerName: album.customer_name,
          customerPhone: album.customer_phone,
          customerEmail: album.customer_email,
          serviceName: album.service_name,
          conceptName: album.concept_name || null,
          bookingDate: album.ngay_chup,
          photographerName: album.photographer_name,
        };

    const mediaToken = signMediaToken(req.user.userId);

    return res.json({
      success: true,
      data: {
        id: album.ma_bo_anh,
        bookingId: album.ma_don_dat_lich,
        title: album.tieu_de,
        status: album.trang_thai,
        customerApproved: Boolean(album.khach_da_nghiem_thu),
        approvedAt: album.thoi_diem_nghiem_thu,
        revisionNote: album.ghi_chu_sua_lai || null,
        revisionCount: Number(album.so_lan_sua_lai || 0),
        createdAt: album.ngay_tao,
        mediaToken,
        booking: bookingPayload,
        photos: photos.map((p) => ({
          id: p.ma_anh,
          watermarkUrl: p.anh_xem_truoc,
          cleanUrl: p.anh_goc_bao_mat ? `/api/photos/${p.ma_anh}/file` : null,
          finalUrl: p.anh_hau_ky_bao_mat ? `/api/photos/${p.ma_anh}/file` : null,
          hasFinal: Boolean(p.anh_hau_ky_bao_mat),
          isSelected: Boolean(p.da_duoc_chon),
          clientNote: p.ghi_chu_khach,
          needsRevision: Boolean(p.can_chinh_sua_lai),
          revisionNote: p.ghi_chu_sua_lai || null,
          createdAt: p.ngay_tao,
        })),
      },
    });
  } catch (error) {
    console.error("Lỗi getAlbumDetailAdmin:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy chi tiết album." });
  }
}

/**
 * POST /api/admin/albums/:id/photos (Lỗ hổng #10: Chặn nạp ảnh nếu đơn chưa cọc hoặc đã hủy)
 */
export async function addPhotosToAlbum(req, res) {
  try {
    const { id: albumId } = req.params;
    const { photosData } = req.body;

    if (!Array.isArray(photosData) || photosData.length === 0) {
      return res.status(400).json({ success: false, error: "Không có ảnh nào được gửi lên." });
    }

    const [rows] = await pool.query(
      `SELECT a.*, b.ma_nguoi_dung, b.trang_thai AS booking_status, u.email AS user_email, u.ho_ten AS user_full_name
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       WHERE a.ma_bo_anh = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });

    if (["CHO_XAC_NHAN", "DA_HUY"].includes(album.booking_status)) {
      return res.status(400).json({
        success: false,
        error: `Không thể tải ảnh vào album khi đơn đang ở trạng thái "${album.booking_status}".`,
      });
    }

    const values = [];
    const placeholders = [];
    for (const item of photosData) {
      const wmUrl = typeof item === "string" ? item : item.watermarkUrl;
      const cleanUrl = typeof item === "string" ? item : item.cleanUrl || item.watermarkUrl;
      placeholders.push("(?, ?, ?, ?, 0)");
      values.push(uuidv4(), albumId, wmUrl, cleanUrl);
    }

    await pool.query(
      `INSERT INTO anh_trong_bo (ma_anh, ma_bo_anh, anh_xem_truoc, anh_goc_bao_mat, da_duoc_chon) VALUES ${placeholders.join(", ")}`,
      values
    );

    const wasNotProofingYet = album.booking_status !== "CHO_DUYET_ANH";
    if (wasNotProofingYet && ["DA_COC", "DANG_CHUP"].includes(album.booking_status)) {
      await pool.query(`UPDATE don_dat_lich SET trang_thai = 'CHO_DUYET_ANH' WHERE ma_don_dat_lich = ?`, [
        album.ma_don_dat_lich,
      ]);
    }

    const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM anh_trong_bo WHERE ma_bo_anh = ?`, [albumId]);
    const totalPhotos = Number(countRows[0]?.cnt || 0);

    if ((wasNotProofingYet || totalPhotos === photosData.length) && album.user_email) {
      sendStudioEmail({
        to: album.user_email,
        subject: `[Bơ Studio] Ảnh buổi chụp của bạn đã có sẵn trên cổng duyệt!`,
        html: getAlbumReadyForProofingEmail({
          customerName: album.user_full_name,
          albumTitle: album.tieu_de,
          photosCount: totalPhotos,
        }),
      }).catch((err) => console.warn("[Email Notice] Lỗi gửi mail duyệt ảnh:", err?.message));
    }

    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: album.ma_nguoi_dung,
      type: "PHOTOS_UPLOADED",
      title: "Ảnh buổi chụp đã sẵn sàng",
      message: `Studio vừa tải lên ${photosData.length} ảnh mới vào bộ ảnh "${album.tieu_de}". Mời bạn vào Cổng duyệt ảnh để xem và chọn ảnh chỉnh sửa!`,
      link: "/tai-khoan?tab=albums",
    });

    return res.status(201).json({
      success: true,
      message: `Đã nạp thành công ${photosData.length} ảnh vào album!`,
    });
  } catch (error) {
    console.error("Lỗi addPhotosToAlbum:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi thêm ảnh vào album." });
  }
}

export async function deletePhotoFromAlbum(req, res) {
  try {
    const albumId = req.params.albumId || req.params.id;
    const { photoId } = req.params;

    const [rows] = await pool.query(
      `SELECT ph.*, a.trang_thai AS album_status
       FROM anh_trong_bo ph
       INNER JOIN bo_anh a ON a.ma_bo_anh = ph.ma_bo_anh
       WHERE ph.ma_anh = ? AND ph.ma_bo_anh = ? LIMIT 1`,
      [photoId, albumId]
    );
    const photo = rows[0];
    if (!photo) {
      return res.status(404).json({ success: false, error: "Ảnh không tồn tại trong album này." });
    }
    if (photo.album_status === "HOAN_THANH") {
      return res.status(400).json({ success: false, error: "Album đã hoàn tất bàn giao, không thể xóa ảnh." });
    }

    await pool.query(`DELETE FROM anh_trong_bo WHERE ma_anh = ? AND ma_bo_anh = ?`, [photoId, albumId]);
    await deleteMultipleUploadedFiles([
      photo.anh_xem_truoc,
      photo.anh_goc_xem_truoc,
      photo.anh_goc_bao_mat,
      photo.anh_hau_ky_bao_mat,
    ]);

    return res.json({ success: true, message: "Đã xóa ảnh và dọn dẹp tệp tin thành công!" });
  } catch (error) {
    console.error("Lỗi deletePhotoFromAlbum:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi xóa ảnh." });
  }
}

export async function updateAlbumStatus(req, res) {
  try {
    const { id: albumId } = req.params;
    const { status } = req.body;

    if (status === "HOAN_THANH") {
      return res.status(400).json({
        success: false,
        error: "Không thể chuyển trực tiếp sang HOAN_THANH tại đây. Vui lòng dùng chức năng Bàn giao album (yêu cầu khách đã duyệt hài lòng và thanh toán đủ 100%).",
      });
    }

    if (!["CHO_KHACH_DUYET", "DANG_RETOUCH"].includes(status)) {
      return res.status(400).json({
        success: false,
        error: `Trạng thái album không hợp lệ: "${status}".`,
      });
    }

    const [rows] = await pool.query(
      `SELECT a.*, b.trang_thai AS booking_status
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       WHERE a.ma_bo_anh = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });

    if (!["CHO_DUYET_ANH", "DANG_RETOUCH"].includes(album.booking_status)) {
      return res.status(400).json({
        success: false,
        error: `Chỉ có thể chuyển trạng thái bộ ảnh khi đơn đặt lịch đang ở bước CHO_DUYET_ANH hoặc DANG_RETOUCH (hiện tại: ${album.booking_status}).`,
      });
    }

    if (album.trang_thai === "HOAN_THANH") {
      return res.status(400).json({
        success: false,
        error: "Album đã hoàn tất bàn giao, không thể thay đổi trạng thái.",
      });
    }

    const bookingStatus = status === "DANG_RETOUCH" ? "DANG_RETOUCH" : "CHO_DUYET_ANH";

    await withTransaction(async (conn) => {
      await conn.query(`UPDATE bo_anh SET trang_thai = ? WHERE ma_bo_anh = ?`, [status, albumId]);
      await conn.query(`UPDATE don_dat_lich SET trang_thai = ? WHERE ma_don_dat_lich = ?`, [
        bookingStatus,
        album.ma_don_dat_lich,
      ]);
    });

    recordAuditLog({
      actor: req.user,
      action: "UPDATE_ALBUM_STATUS",
      entityType: "ALBUM",
      entityId: albumId,
      summary: `Chuyển trạng thái album "${album.tieu_de}" từ ${album.trang_thai} sang ${status}.`,
    });

    return res.json({ success: true, message: `Đã chuyển trạng thái album sang "${status}"!` });
  } catch (error) {
    console.error("Lỗi updateAlbumStatus:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật trạng thái album." });
  }
}

/**
 * PATCH /api/admin/albums/:albumId/photos/:photoId/retouch
 * Lưu đồng thời final_url (ảnh retouch HQ riêng tư) và watermark_url (bản retouch có đóng dấu để khách nghiệm thu).
 * Tự động tắt cờ needs_revision trên ảnh vừa sửa, dọn file cũ trên ổ đĩa.
 * Nếu đã sửa xong hết tất cả các ảnh cần sửa trong album ->tự động đóng banner revision_note và gửi mail mời khách nghiệm thu lại!
 */
export async function uploadRetouchedPhoto(req, res) {
  try {
    const albumId = req.params.albumId || req.params.id;
    const { photoId } = req.params;
    const { finalUrl, watermarkPreviewUrl } = req.body || {};

    if (!finalUrl || typeof finalUrl !== "string") {
      return res.status(400).json({ success: false, error: "Thiếu đường dẫn ảnh chỉnh sửa hợp lệ." });
    }

    const [oldRows] = await pool.query(
      `SELECT ph.anh_hau_ky_bao_mat, ph.anh_xem_truoc, ph.anh_goc_xem_truoc, ph.can_chinh_sua_lai, a.trang_thai AS album_status
       FROM anh_trong_bo ph
       INNER JOIN bo_anh a ON a.ma_bo_anh = ph.ma_bo_anh
       WHERE ph.ma_anh = ? AND ph.ma_bo_anh = ? LIMIT 1`,
      [photoId, albumId]
    );
    const oldPhoto = oldRows[0];
    if (!oldPhoto) {
      return res.status(404).json({ success: false, error: "Không tìm thấy bức ảnh trong album này." });
    }
    if (oldPhoto.album_status === "HOAN_THANH") {
      return res.status(400).json({ success: false, error: "Album đã hoàn tất bàn giao, không thể ghi đè ảnh." });
    }

    let remainingRevisions = 0;

    await withTransaction(async (conn) => {
      if (watermarkPreviewUrl) {
        await conn.query(
          `UPDATE anh_trong_bo
           SET anh_goc_xem_truoc = COALESCE(anh_goc_xem_truoc, anh_xem_truoc),
               anh_hau_ky_bao_mat = ?,
               anh_xem_truoc = ?,
               can_chinh_sua_lai = 0,
               ghi_chu_sua_lai = NULL
           WHERE ma_anh = ? AND ma_bo_anh = ?`,
          [finalUrl, watermarkPreviewUrl, photoId, albumId]
        );
      } else {
        await conn.query(
          `UPDATE anh_trong_bo SET anh_hau_ky_bao_mat = ?, can_chinh_sua_lai = 0, ghi_chu_sua_lai = NULL WHERE ma_anh = ? AND ma_bo_anh = ?`,
          [finalUrl, photoId, albumId]
        );
      }

      const [remRows] = await conn.query(
        `SELECT COUNT(*) AS cnt FROM anh_trong_bo WHERE ma_bo_anh = ? AND can_chinh_sua_lai = 1`,
        [albumId]
      );
      remainingRevisions = Number(remRows[0]?.cnt || 0);

      if (remainingRevisions === 0) {
        await conn.query(
          `UPDATE bo_anh SET khach_da_nghiem_thu = 0, thoi_diem_nghiem_thu = NULL, ghi_chu_sua_lai = NULL WHERE ma_bo_anh = ?`,
          [albumId]
        );
      } else {
        await conn.query(
          `UPDATE bo_anh SET khach_da_nghiem_thu = 0, thoi_diem_nghiem_thu = NULL, ghi_chu_sua_lai = ? WHERE ma_bo_anh = ?`,
          [`Còn ${remainingRevisions} bức ảnh khách yêu cầu chỉnh sửa lại.`, albumId]
        );
      }
    });

    if (oldPhoto) {
      const filesToDelete = [];
      if (oldPhoto.anh_hau_ky_bao_mat && oldPhoto.anh_hau_ky_bao_mat !== finalUrl) {
        filesToDelete.push(oldPhoto.anh_hau_ky_bao_mat);
      }
      if (
        oldPhoto.anh_goc_xem_truoc &&
        watermarkPreviewUrl &&
        oldPhoto.anh_xem_truoc &&
        oldPhoto.anh_xem_truoc !== oldPhoto.anh_goc_xem_truoc &&
        oldPhoto.anh_xem_truoc !== watermarkPreviewUrl
      ) {
        filesToDelete.push(oldPhoto.anh_xem_truoc);
      }
      if (filesToDelete.length > 0) {
        await deleteMultipleUploadedFiles(filesToDelete);
      }
    }

    if (oldPhoto?.can_chinh_sua_lai && remainingRevisions === 0) {
      const [albumRows] = await pool.query(
        `SELECT a.tieu_de, u.email AS user_email, u.ho_ten AS user_full_name,
          (SELECT COUNT(*) FROM anh_trong_bo ph WHERE ph.ma_bo_anh = a.ma_bo_anh) AS photos_count
         FROM bo_anh a
         INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
         INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
         WHERE a.ma_bo_anh = ? LIMIT 1`,
        [albumId]
      );
      const alb = albumRows[0];
      if (alb?.user_email) {
        sendStudioEmail({
          to: alb.user_email,
          subject: `[Bơ Studio] Toàn bộ ảnh yêu cầu chỉnh sửa lại của "${alb.tieu_de}" đã sẵn sàng!`,
          html: getAlbumReadyForProofingEmail({
            customerName: alb.user_full_name,
            albumTitle: `${alb.tieu_de} (Bản chỉnh sửa mới)`,
            photosCount: Number(alb.photos_count || 0),
          }),
        }).catch((err) => console.warn("[Email Notice] Lỗi gửi mail nghiệm thu lại:", err?.message));
      }
    }

    return res.json({
      success: true,
      remainingRevisions,
      message:
        oldPhoto?.can_chinh_sua_lai && remainingRevisions === 0
          ? "Đã sửa xong toàn bộ ảnh theo yêu cầu và tự động gửi thông báo mời khách nghiệm thu lại!"
          : "Đã cập nhật ảnh chỉnh sửa (kèm bản duyệt có watermark) thành công!",
    });
  } catch (error) {
    console.error("Lỗi uploadRetouchedPhoto:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật ảnh chỉnh sửa." });
  }
}

/**
 * POST /api/admin/albums/:id/resolve-revision
 * Admin xác nhận đã hoàn tất vòng chỉnh sửa thêm ->đóng banner revision_note và gửi thông báo cho khách vào nghiệm thu lại.
 */
export async function resolveAlbumRevision(req, res) {
  try {
    const { id: albumId } = req.params;
    const [rows] = await pool.query(
      `SELECT a.*, u.email AS user_email, u.ho_ten AS user_full_name
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       WHERE a.ma_bo_anh = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });
    if (album.trang_thai !== "DANG_RETOUCH") {
      return res.status(400).json({
        success: false,
        error: `Chỉ có thể xác nhận hoàn tất chỉnh sửa khi album đang ở trạng thái DANG_RETOUCH (hiện tại: ${album.trang_thai}).`,
      });
    }

    await pool.query(
      `UPDATE bo_anh SET ghi_chu_sua_lai = NULL, khach_da_nghiem_thu = 0, thoi_diem_nghiem_thu = NULL WHERE ma_bo_anh = ?`,
      [albumId]
    );

    if (album.user_email) {
      const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM anh_trong_bo WHERE ma_bo_anh = ?`, [albumId]);
      sendStudioEmail({
        to: album.user_email,
        subject: `[Bơ Studio] Bản chỉnh sửa mới của bộ ảnh "${album.tieu_de}" đã sẵn sàng nghiệm thu!`,
        html: getAlbumReadyForProofingEmail({
          customerName: album.user_full_name,
          albumTitle: `${album.tieu_de} (Bản chỉnh sửa lại)`,
          photosCount: Number(countRows[0]?.cnt || 0),
        }),
      }).catch((err) => console.warn("[Email Notice] Lỗi gửi mail nghiệm thu lại:", err?.message));
    }

    return res.json({
      success: true,
      message: "Đã xác nhận hoàn tất chỉnh sửa và gửi thông báo mời khách hàng vào nghiệm thu lại!",
    });
  } catch (error) {
    console.error("Lỗi resolveAlbumRevision:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi xác nhận hoàn tất chỉnh sửa." });
  }
}

/**
 * POST /api/admin/albums/:id/finalize
 * Hỗ trợ confirmFullPayment = true để gộp Quyết toán 100% + Bàn giao trong 1 chạm ngay trên Banner đầu trang.
 */
export async function finalizeAlbum(req, res) {
  try {
    const { id: albumId } = req.params;
    const confirmFullPaymentFlag = Boolean(req.body?.confirmFullPayment);

    const [rows] = await pool.query(
      `SELECT a.*, b.ma_nguoi_dung, b.trang_thai AS booking_status, b.da_thanh_toan_du, b.tong_tien, b.so_tien_da_tra, u.email AS user_email, u.ho_ten AS user_full_name
       FROM bo_anh a
       INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = a.ma_don_dat_lich
       INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
       WHERE a.ma_bo_anh = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });

    if (["CHO_XAC_NHAN", "DA_HUY"].includes(album.booking_status)) {
      return res.status(400).json({
        success: false,
        error: `Không thể bàn giao bộ ảnh khi đơn đặt lịch đang ở trạng thái "${album.booking_status}".`,
      });
    }

    if (album.trang_thai === "HOAN_THANH") {
      return res.status(400).json({
        success: false,
        error: "Album này đã được hoàn tất bàn giao trước đó.",
      });
    }

    if (!album.khach_da_nghiem_thu) {
      return res.status(400).json({
        success: false,
        error: "Chưa thể bàn giao: Khách hàng chưa bấm 'Tôi đã hài lòng' xác nhận nghiệm thu trên Cổng duyệt ảnh.",
      });
    }

    const [pendingRevRows] = await pool.query(
      `SELECT COUNT(*) AS cnt FROM anh_trong_bo WHERE ma_bo_anh = ? AND can_chinh_sua_lai = 1`,
      [albumId]
    );
    if (Number(pendingRevRows[0]?.cnt || 0) > 0) {
      return res.status(400).json({
        success: false,
        error: "Chưa thể bàn giao: Vẫn còn ảnh khách hàng yêu cầu chỉnh sửa thêm chưa được cập nhật.",
      });
    }

    const isPaidEnough =
      Boolean(album.da_thanh_toan_du) && Number(album.so_tien_da_tra || 0) >= Number(album.tong_tien || 0);

    if (!isPaidEnough && !confirmFullPaymentFlag) {
      return res.status(400).json({
        success: false,
        error: "Chưa thể bàn giao ảnh sạch: Vui lòng tick xác nhận khách đã thanh toán đủ 100% (bao gồm mọi phụ phí) trước khi bàn giao!",
      });
    }

    await withTransaction(async (conn) => {
      await conn.query(
        `UPDATE anh_trong_bo SET anh_hau_ky_bao_mat = COALESCE(anh_goc_bao_mat, anh_xem_truoc) WHERE ma_bo_anh = ? AND anh_hau_ky_bao_mat IS NULL`,
        [albumId]
      );
      await conn.query(
        `UPDATE bo_anh SET trang_thai = 'HOAN_THANH', ghi_chu_sua_lai = NULL WHERE ma_bo_anh = ?`,
        [albumId]
      );
      if (!isPaidEnough && confirmFullPaymentFlag) {
        await conn.query(
          `UPDATE don_dat_lich
           SET trang_thai = 'HOAN_THANH',
               so_tien_da_tra = tong_tien,
               da_thanh_toan_du = 1,
               trang_thai_coc = 'DA_QUYET_TOAN',
               thoi_diem_quyet_toan = NOW()
           WHERE ma_don_dat_lich = ?`,
          [album.ma_don_dat_lich]
        );
      } else {
        await conn.query(
          `UPDATE don_dat_lich
           SET trang_thai = 'HOAN_THANH',
               trang_thai_coc = 'DA_QUYET_TOAN'
           WHERE ma_don_dat_lich = ?`,
          [album.ma_don_dat_lich]
        );
      }
    });

    const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM anh_trong_bo WHERE ma_bo_anh = ?`, [albumId]);
    const photosCount = Number(countRows[0]?.cnt || 0);

    if (album.user_email) {
      sendStudioEmail({
        to: album.user_email,
        subject: `[Bơ Studio] Bộ ảnh "${album.tieu_de}" đã hoàn thiện! Mời bạn tải ảnh chất lượng cao`,
        html: getAlbumCompletedEmail({
          customerName: album.user_full_name,
          albumTitle: album.tieu_de,
          photosCount,
        }),
      }).catch((err) => console.warn("[Email Notice] Lỗi gửi mail bàn giao:", err?.message));
    }

    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: album.ma_nguoi_dung,
      type: "ALBUM_FINALIZED",
      title: "Bộ ảnh đã hoàn tất bàn giao",
      message: `Bộ ảnh "${album.tieu_de}" đã mở khóa toàn bộ ảnh chất lượng cao không watermark. Mời bạn vào tải về ngay!`,
      link: "/tai-khoan?tab=albums",
    });
    recordAuditLog({
      actor: req.user,
      action: "FINALIZE_ALBUM",
      entityType: "ALBUM",
      entityId: albumId,
      summary: `Bàn giao hoàn tất album "${album.tieu_de}" (${photosCount} ảnh HQ)${confirmFullPaymentFlag ? " kèm quyết toán 100%" : ""}.`,
    });

    return res.json({ success: true, message: "Đã hoàn tất bàn giao toàn bộ album cho khách hàng!" });
  } catch (error) {
    console.error("Lỗi finalizeAlbum:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi bàn giao album." });
  }
}
