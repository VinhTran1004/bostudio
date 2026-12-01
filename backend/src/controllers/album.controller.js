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
  const hasDistinctRetouch = Boolean(ph.final_url && ph.clean_url && ph.final_url !== ph.clean_url);
  return {
    id: ph.id,
    albumId: ph.album_id,
    watermarkUrl: ph.watermark_url,
    originalWatermarkUrl: ph.original_watermark_url || null,
    // BẢO MẬT LỖ HỔNG #1: Chỉ mở quyền xem/tải file HQ qua endpoint có xác thực khi HOAN_THANH
    cleanUrl: isCompleted ? `/api/photos/${ph.id}/file` : null,
    originalCleanUrl: isCompleted && hasDistinctRetouch ? `/api/photos/${ph.id}/file?variant=original` : null,
    finalUrl: isCompleted ? `/api/photos/${ph.id}/file` : null,
    isRetouched: Boolean(ph.final_url),
    isSelected: Boolean(ph.is_selected),
    clientNote: ph.client_note,
    needsRevision: Boolean(ph.needs_revision),
    revisionNote: ph.revision_note || null,
    createdAt: ph.created_at,
  };
}

function mapCustomerAlbumRow(a, photosList, { photosLoaded = true, mediaToken = null } = {}) {
  const totalPrice = Number(a.total_price);
  const depositAmount = Number(a.deposit_amount);
  const paidAmount = Number(a.paid_amount > 0 ? a.paid_amount : a.is_fully_paid ? totalPrice : depositAmount);
  const remainingAmount = Math.max(0, totalPrice - paidAmount);

  return {
    id: a.id,
    bookingId: a.booking_id,
    title: a.title,
    status: a.status,
    customerApproved: Boolean(a.customer_approved),
    approvedAt: a.approved_at,
    revisionNote: a.revision_note || null,
    revisionCount: Number(a.revision_count || 0),
    createdAt: a.created_at,
    photosCount: Number(a.photos_count ?? photosList.length),
    selectedCount: Number(a.selected_count ?? photosList.filter((p) => p.isSelected).length),
    photosLoaded,
    mediaToken,
    booking: {
      serviceName: a.service_name,
      conceptName: a.concept_name || null,
      bookingDate: a.booking_date,
      photographerName: a.photographer_name,
      isFullyPaid: Boolean(a.is_fully_paid) && remainingAmount === 0,
      totalPrice,
      depositAmount,
      paidAmount,
      remainingAmount,
      includedRetouchCount: Number(a.included_retouch_count ?? 10),
      extraRetouchPrice: Number(a.extra_retouch_price ?? 50000),
    },
    photos: photosList,
  };
}

/**
 * GET /api/albums/my (Hỗ trợ ?summary=1 để chỉ tải metadata nhẹ khi mở trang Tài khoản — Mục 5.5)
 */
export async function getMyAlbums(req, res) {
  try {
    const summaryOnly = req.query.summary === "1" || req.query.summary === "true";
    const mediaToken = signMediaToken(req.user.userId);

    const [albumRows] = await pool.query(
      `SELECT a.*,
        b.booking_date, b.status AS booking_status, b.is_fully_paid, b.total_price, b.deposit_amount, b.paid_amount,
        s.name AS service_name, s.included_retouch_count, s.extra_retouch_price,
        c.name AS concept_name,
        p.full_name AS photographer_name,
        (SELECT COUNT(*) FROM photos ph WHERE ph.album_id = a.id) AS photos_count,
        (SELECT COUNT(*) FROM photos ph WHERE ph.album_id = a.id AND ph.is_selected = 1) AS selected_count
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       INNER JOIN services s ON s.id = b.service_id
       LEFT JOIN concepts c ON c.id = b.concept_id
       INNER JOIN photographers p ON p.id = b.photographer_id
       WHERE b.user_id = ?
         AND b.status IN ('CHO_DUYET_ANH', 'DANG_RETOUCH', 'HOAN_THANH')
       ORDER BY a.created_at DESC`,
      [req.user.userId]
    );

    if (albumRows.length === 0) {
      return res.json({ success: true, mediaToken, data: [] });
    }

    if (summaryOnly) {
      const data = albumRows.map((a) => mapCustomerAlbumRow(a, [], { photosLoaded: false, mediaToken }));
      return res.json({ success: true, mediaToken, data });
    }

    const albumIds = albumRows.map((a) => a.id);
    const placeholders = albumIds.map(() => "?").join(",");
    const [photoRows] = await pool.query(
      `SELECT * FROM photos WHERE album_id IN (${placeholders}) ORDER BY created_at ASC`,
      albumIds
    );

    const statusByAlbum = {};
    for (const a of albumRows) statusByAlbum[a.id] = a.status;

    const photosByAlbum = {};
    for (const ph of photoRows) {
      if (!photosByAlbum[ph.album_id]) photosByAlbum[ph.album_id] = [];
      const isCompleted = statusByAlbum[ph.album_id] === "HOAN_THANH";
      photosByAlbum[ph.album_id].push(mapCustomerPhotoRow(ph, isCompleted));
    }

    const data = albumRows.map((a) =>
      mapCustomerAlbumRow(a, photosByAlbum[a.id] || [], { photosLoaded: true, mediaToken })
    );

    return res.json({ success: true, mediaToken, data });
  } catch (error) {
    console.error("Lỗi getMyAlbums:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy danh sách album." });
  }
}

/**
 * GET /api/albums/:id (Tải danh sách ảnh theo yêu cầu cho đúng 1 Album khách hàng đang chọn mở — Mục 5.5)
 */
export async function getMyAlbumDetail(req, res) {
  try {
    const { id: albumId } = req.params;
    const isAdmin = req.user.role === "ADMIN";
    const [albumRows] = await pool.query(
      `SELECT a.*,
        b.user_id AS owner_id, b.booking_date, b.status AS booking_status, b.is_fully_paid, b.total_price, b.deposit_amount, b.paid_amount,
        s.name AS service_name, s.included_retouch_count, s.extra_retouch_price,
        c.name AS concept_name,
        p.full_name AS photographer_name
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       INNER JOIN services s ON s.id = b.service_id
       LEFT JOIN concepts c ON c.id = b.concept_id
       INNER JOIN photographers p ON p.id = b.photographer_id
       WHERE a.id = ? LIMIT 1`,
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
      `SELECT * FROM photos WHERE album_id = ? ORDER BY created_at ASC`,
      [albumId]
    );
    const isCompleted = album.status === "HOAN_THANH";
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
      `SELECT ph.*, a.status AS album_status, b.user_id AS owner_id, p.user_id AS photographer_user_id
       FROM photos ph
       INNER JOIN albums a ON a.id = ph.album_id
       INNER JOIN bookings b ON b.id = a.booking_id
       LEFT JOIN photographers p ON p.id = b.photographer_id
       WHERE ph.id = ? LIMIT 1`,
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
      ? photo.clean_url || photo.original_watermark_url || photo.watermark_url
      : photo.final_url || photo.clean_url || photo.watermark_url;
    if (!targetUrl) return res.status(404).json({ error: "Không tìm thấy đường dẫn ảnh." });

    // Nếu là ảnh URL ngoài (Unsplash mẫu seed) -> redirect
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
      res.setHeader("Content-Disposition", `attachment; filename="BoStudio_${photo.id.slice(0, 8)}${ext || ".jpg"}"`);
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
      `SELECT ph.id, a.status AS album_status, b.user_id AS owner_id
       FROM photos ph
       INNER JOIN albums a ON a.id = ph.album_id
       INNER JOIN bookings b ON b.id = a.booking_id
       WHERE ph.id = ? LIMIT 1`,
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
      `UPDATE photos SET is_selected = ?, client_note = ? WHERE id = ?`,
      [Boolean(isSelected), clientNote ? String(clientNote).trim() : null, photoId]
    );

    return res.json({ success: true });
  } catch (error) {
    console.error("Lỗi updatePhotoSelection:", error);
    return res.status(500).json({ success: false, error: "Lỗi hệ thống khi cập nhật trạng thái ảnh." });
  }
}

/**
 * POST /api/albums/:id/submit (Lỗ hổng #5: Tính phụ phí nếu chọn vượt định mức ảnh retouch của gói)
 */
export async function submitPhotoSelection(req, res) {
  try {
    const { id: albumId } = req.params;
    const session = req.user;

    const [rows] = await pool.query(
      `SELECT a.*, b.user_id AS owner_id, b.photographer_id, b.total_price, b.paid_amount,
        s.included_retouch_count, s.extra_retouch_price
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       INNER JOIN services s ON s.id = b.service_id
       WHERE a.id = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });
    if (album.owner_id !== session.userId && session.role !== "ADMIN") {
      return res.status(403).json({ success: false, error: "Bạn không có quyền truy cập album này." });
    }
    if (album.status !== "CHO_KHACH_DUYET" && session.role !== "ADMIN") {
      return res.status(400).json({ success: false, error: "Album này đã được gửi trước đó." });
    }

    const [countRows] = await pool.query(
      `SELECT
        SUM(CASE WHEN is_selected = 1 THEN 1 ELSE 0 END) AS selected_count,
        SUM(CASE WHEN is_selected = 1 AND client_note IS NOT NULL AND client_note <> ''THEN 1 ELSE 0 END) AS notes_count
       FROM photos WHERE album_id = ?`,
      [albumId]
    );
    const selectedCount = Number(countRows[0]?.selected_count || 0);
    const notesCount = Number(countRows[0]?.notes_count || 0);

    if (selectedCount === 0) {
      return res.status(400).json({ success: false, error: "Vui lòng chọn ít nhất 1 ảnh trước khi gửi cho studio." });
    }

    const includedCount = Number(album.included_retouch_count ?? 10);
    const extraPricePerPhoto = Number(album.extra_retouch_price ?? 50000);
    const extraPhotos = Math.max(0, selectedCount - includedCount);
    const extraFee = extraPhotos * extraPricePerPhoto;

    await withTransaction(async (conn) => {
      await conn.query(`UPDATE albums SET status = 'DANG_RETOUCH' WHERE id = ?`, [albumId]);
      if (extraFee > 0) {
        // BẢO ĐẢM CÔNG NỢ (Mục 3.2): Nếu phát sinh phụ phí vượt gói khiến paid_amount < total_price mới -> tự động bật lại cần quyết toán thêm
        await conn.query(
          `UPDATE bookings
           SET status = 'DANG_RETOUCH',
               total_price = total_price + ?,
               is_fully_paid = CASE WHEN paid_amount >= (total_price + ?) THEN 1 ELSE 0 END
           WHERE id = ?`,
          [extraFee, extraFee, album.booking_id]
        );
      } else {
        await conn.query(`UPDATE bookings SET status = 'DANG_RETOUCH' WHERE id = ?`, [album.booking_id]);
      }
    });

    sendStudioEmail({
      to: session.email,
      subject: `[Bơ Studio] Đã nhận danh sách ${selectedCount} ảnh cần chỉnh sửa của bạn`,
      html: getRetouchSubmissionEmail({
        customerName: session.fullName,
        albumTitle: album.title,
        selectedCount,
        notesCount,
      }),
    }).catch((err) => console.warn("[Email Notice] Lỗi gửi mail retouch:", err?.message));

    emitNotification({
      recipientRole: "ADMIN",
      type: "SELECTION_SUBMITTED",
      title: "Khách hàng đã chọn ảnh hậu kỳ",
      message: `${session.fullName} đã gửi ${selectedCount} ảnh cần chỉnh sửa cho "${album.title}".`,
      link: `/admin/albums/${albumId}`,
    });
    notifyPhotographerByProfileId(album.photographer_id, {
      type: "SELECTION_SUBMITTED",
      title: "Khách đã gửi danh sách ảnh cần hậu kỳ",
      message: `${session.fullName} vừa gửi ${selectedCount} ảnh cần chỉnh sửa cho bộ ảnh "${album.title}".`,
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
      `SELECT a.id, a.title, a.booking_id, a.status, b.user_id AS owner_id, b.photographer_id,
        (SELECT COUNT(*) FROM photos ph WHERE ph.album_id = a.id) AS photos_count
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       WHERE a.id = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });
    if (album.owner_id !== session.userId && session.role !== "ADMIN") {
      return res.status(403).json({ success: false, error: "Bạn không có quyền thao tác trên album này." });
    }
    if (!["CHO_KHACH_DUYET", "DANG_RETOUCH"].includes(album.status)) {
      return res.status(400).json({ success: false, error: "Album hiện không ở bước duyệt ảnh hoặc nghiệm thu." });
    }
    if (Number(album.photos_count || 0) === 0) {
      return res.status(400).json({ success: false, error: "Album hiện chưa có bức ảnh nào để xác nhận." });
    }

    await withTransaction(async (conn) => {
      await conn.query(
        `UPDATE albums
         SET status = 'DANG_RETOUCH', customer_approved = 1, approved_at = NOW(), revision_note = NULL
         WHERE id = ?`,
        [albumId]
      );
      await conn.query(
        `UPDATE photos SET needs_revision = 0, revision_note = NULL WHERE album_id = ?`,
        [albumId]
      );
      if (album.status === "CHO_KHACH_DUYET") {
        await conn.query(`UPDATE bookings SET status = 'DANG_RETOUCH'WHERE id = ?`, [album.booking_id]);
      }
    });

    emitNotification({
      recipientRole: "ADMIN",
      type: "ALBUM_APPROVED",
      title: "Khách đã xác nhận hài lòng bộ ảnh",
      message: `${session.fullName} đã bấm xác nhận hài lòng${album.status === "CHO_KHACH_DUYET" ? " (duyệt nhanh ảnh gốc)" : ""}. Sẵn sàng quyết toán và bàn giao!`,
      link: `/admin/albums/${albumId}`,
    });
    notifyPhotographerByProfileId(album.photographer_id, {
      type: "ALBUM_APPROVED",
      title: "Khách đã nghiệm thu hài lòng bộ ảnh",
      message: `${session.fullName} đã xác nhận hài lòng với bộ ảnh "${album.title}".`,
      link: `/photographer/albums/${albumId}`,
    });
    recordAuditLog({
      actor: session,
      action: "APPROVE_ALBUM",
      entityType: "ALBUM",
      entityId: albumId,
      summary: `Khách xác nhận hài lòng nghiệm thu album${album.status === "CHO_KHACH_DUYET" ? " (Fast-Track ảnh gốc)" : ""}.`,
    });

    return res.json({
      success: true,
      fastTrack: album.status === "CHO_KHACH_DUYET",
      message:
        album.status === "CHO_KHACH_DUYET"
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
      `SELECT a.id, a.title, a.status, a.revision_count, b.user_id AS owner_id, b.photographer_id
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       WHERE a.id = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });
    if (album.owner_id !== session.userId && session.role !== "ADMIN") {
      return res.status(403).json({ success: false, error: "Bạn không có quyền thao tác trên album này." });
    }
    if (album.status !== "DANG_RETOUCH") {
      return res.status(400).json({ success: false, error: "Chỉ có thể yêu cầu sửa lại khi Studio đang hậu kỳ." });
    }

    // Kiểm tra tất cả photoId hợp lệ (thuộc album này và đã được chọn/retouch ở vòng 1)
    const photoIds = revisions.map((r) =>r.photoId).filter(Boolean);
    const placeholders = photoIds.map(() => "?").join(",");
    const [validPhotos] = await pool.query(
      `SELECT id FROM photos
       WHERE album_id = ? AND id IN (${placeholders}) AND (is_selected = 1 OR final_url IS NOT NULL)`,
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
          `UPDATE photos SET needs_revision = 1, revision_note = ? WHERE id = ? AND album_id = ?`,
          [cleanNote, item.photoId, albumId]
        );
      }

      await conn.query(
        `UPDATE albums
         SET customer_approved = 0,
             approved_at = NULL,
             revision_note = ?,
             revision_count = revision_count + 1
         WHERE id = ?`,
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
    notifyPhotographerByProfileId(album.photographer_id, {
      type: "REVISION_REQUESTED",
      title: "Khách yêu cầu chỉnh sửa lại ảnh",
      message: `${session.fullName} vừa yêu cầu sửa lại ${revisions.length} bức ảnh trong "${album.title}".`,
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
      `SELECT a.*, b.user_id AS owner_id, b.booking_date, p.user_id AS photographer_user_id,
        u.full_name AS customer_name, s.name AS service_name, c.name AS concept_name
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       INNER JOIN users u ON u.id = b.user_id
       INNER JOIN services s ON s.id = b.service_id
       LEFT JOIN concepts c ON c.id = b.concept_id
       LEFT JOIN photographers p ON p.id = b.photographer_id
       WHERE a.id = ? LIMIT 1`,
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
    if (!isAdmin && !isAssignedPhotographer && album.status !== "HOAN_THANH") {
      return res.status(400).json({
        error: "Bộ ảnh này hiện đang trong quá trình chỉnh sửa. Bạn chỉ có thể tải trọn bộ ảnh khi studio đã hoàn tất bàn giao thành phẩm.",
      });
    }

    const [photos] = await pool.query(
      `SELECT * FROM photos WHERE album_id = ? ORDER BY created_at ASC`,
      [albumId]
    );
    if (photos.length === 0) {
      return res.status(400).json({ error: "Album này hiện chưa có bức ảnh nào để tải về." });
    }

    const zip = new JSZip();
    const conceptText = album.concept_name ? ` - Concept: ${album.concept_name}` : "";
    const bookingDateStr = new Date(album.booking_date).toLocaleDateString("vi-VN");

    zip.file(
      "Loi_Cam_On_Bo_Studio.txt",
      `BƠ STUDIO — NƠI LƯU GIỮ KHOẢNH KHẮC MỘC MẠC & TỰ NHIÊN\n\nKính gửi: ${album.customer_name || "Quý khách hàng"}\nGói chụp: ${album.service_name}${conceptText}\nNgày chụp: ${bookingDateStr}\nMã đặt lịch: ${album.booking_id}\n\nCảm ơn bạn đã tin tưởng đồng hành cùng Bơ Studio!\n`
    );

    let addedCount = 0;
    for (let i = 0; i < photos.length; i++) {
      const photo = photos[i];
      const targetUrl = photo.final_url || photo.clean_url || photo.watermark_url;
      if (!targetUrl) continue;

      const absoluteFilePath = resolveStoredFilePath(targetUrl);
      if (absoluteFilePath) {
        try {
          await fs.access(absoluteFilePath);
          const ext = path.extname(absoluteFilePath) || ".jpg";
          const paddedIndex = String(i + 1).padStart(2, "0");
          const prefix = photo.final_url ? "Retouch" : "Goc";
          // Mục 5.2: Truyền Readable Stream trực tiếp thay vì đọc toàn bộ ảnh HQ vào RAM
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

    const sanitizedTitle = (album.title || "Album")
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
         FROM albums a
         INNER JOIN bookings b ON b.id = a.booking_id
         WHERE b.status NOT IN ('CHO_XAC_NHAN', 'DA_HUY')`
      );
      total = Number(countRows[0]?.cnt || 0);
    }

    const limitSql = hasPagination ? " LIMIT ? OFFSET ?" : "";
    const queryParams = hasPagination ? [limit, offset] : [];

    const [rows] = await pool.query(
      `SELECT a.*,
        b.booking_date, b.status AS booking_status, b.is_fully_paid,
        u.full_name AS customer_name, u.phone AS customer_phone,
        s.name AS service_name,
        p.full_name AS photographer_name,
        (SELECT COUNT(*) FROM photos ph WHERE ph.album_id = a.id) AS photos_count,
        (SELECT COUNT(*) FROM photos ph WHERE ph.album_id = a.id AND ph.is_selected = 1) AS selected_count,
        (SELECT watermark_url FROM photos ph WHERE ph.album_id = a.id ORDER BY ph.created_at ASC LIMIT 1) AS cover_url
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       INNER JOIN users u ON u.id = b.user_id
       INNER JOIN services s ON s.id = b.service_id
       INNER JOIN photographers p ON p.id = b.photographer_id
       WHERE b.status NOT IN ('CHO_XAC_NHAN', 'DA_HUY')
       ORDER BY a.created_at DESC${limitSql}`,
      queryParams
    );

    const data = rows.map((a) => ({
      id: a.id,
      bookingId: a.booking_id,
      title: a.title,
      status: a.status,
      customerApproved: Boolean(a.customer_approved),
      revisionNote: a.revision_note || null,
      revisionCount: Number(a.revision_count || 0),
      approvedAt: a.approved_at,
      createdAt: a.created_at,
      bookingDate: a.booking_date,
      bookingStatus: a.booking_status,
      isFullyPaid: Boolean(a.is_fully_paid),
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
        b.booking_date, b.status AS booking_status, b.is_fully_paid, b.total_price, b.deposit_amount, b.paid_amount,
        u.full_name AS customer_name, u.phone AS customer_phone, u.email AS customer_email,
        s.name AS service_name,
        c.name AS concept_name,
        p.full_name AS photographer_name
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       INNER JOIN users u ON u.id = b.user_id
       INNER JOIN services s ON s.id = b.service_id
       LEFT JOIN concepts c ON c.id = b.concept_id
       INNER JOIN photographers p ON p.id = b.photographer_id
       WHERE a.id = ? LIMIT 1`,
      [id]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });

    const [photos] = await pool.query(
      `SELECT * FROM photos WHERE album_id = ? ORDER BY created_at ASC`,
      [id]
    );

    const totalPrice = Number(album.total_price);
    const depositAmount = Number(album.deposit_amount);
    const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(album.booking_status);
    const paidAmount = Number(
      album.paid_amount > 0 ? album.paid_amount : album.is_fully_paid ? totalPrice : isDeposited ? depositAmount : 0
    );
    const remainingAmount = Math.max(0, totalPrice - paidAmount);

    // Ẩn toàn bộ dữ liệu tài chính và email khách hàng khi truy cập từ Cổng Nhiếp Ảnh Gia (Mục 3.4)
    const bookingPayload = isPhotographerPortal
      ? {
          id: album.booking_id,
          status: album.booking_status,
          customerName: album.customer_name,
          customerPhone: album.customer_phone,
          serviceName: album.service_name,
          conceptName: album.concept_name || null,
          bookingDate: album.booking_date,
          photographerName: album.photographer_name,
        }
      : {
          id: album.booking_id,
          status: album.booking_status,
          isFullyPaid: Boolean(album.is_fully_paid) && remainingAmount === 0,
          totalPrice,
          depositAmount,
          paidAmount,
          remainingAmount,
          customerName: album.customer_name,
          customerPhone: album.customer_phone,
          customerEmail: album.customer_email,
          serviceName: album.service_name,
          conceptName: album.concept_name || null,
          bookingDate: album.booking_date,
          photographerName: album.photographer_name,
        };

    const mediaToken = signMediaToken(req.user.userId);

    return res.json({
      success: true,
      data: {
        id: album.id,
        bookingId: album.booking_id,
        title: album.title,
        status: album.status,
        customerApproved: Boolean(album.customer_approved),
        approvedAt: album.approved_at,
        revisionNote: album.revision_note || null,
        revisionCount: Number(album.revision_count || 0),
        createdAt: album.created_at,
        mediaToken,
        booking: bookingPayload,
        photos: photos.map((p) => ({
          id: p.id,
          watermarkUrl: p.watermark_url,
          cleanUrl: p.clean_url ? `/api/photos/${p.id}/file` : null,
          finalUrl: p.final_url ? `/api/photos/${p.id}/file` : null,
          hasFinal: Boolean(p.final_url),
          isSelected: Boolean(p.is_selected),
          clientNote: p.client_note,
          needsRevision: Boolean(p.needs_revision),
          revisionNote: p.revision_note || null,
          createdAt: p.created_at,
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
      `SELECT a.*, b.user_id, b.status AS booking_status, u.email AS user_email, u.full_name AS user_full_name
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       INNER JOIN users u ON u.id = b.user_id
       WHERE a.id = ? LIMIT 1`,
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
      `INSERT INTO photos (id, album_id, watermark_url, clean_url, is_selected) VALUES ${placeholders.join(", ")}`,
      values
    );

    const wasNotProofingYet = album.booking_status !== "CHO_DUYET_ANH";
    if (wasNotProofingYet && ["DA_COC", "DANG_CHUP"].includes(album.booking_status)) {
      await pool.query(`UPDATE bookings SET status = 'CHO_DUYET_ANH' WHERE id = ?`, [album.booking_id]);
    }

    const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM photos WHERE album_id = ?`, [albumId]);
    const totalPhotos = Number(countRows[0]?.cnt || 0);

    if ((wasNotProofingYet || totalPhotos === photosData.length) && album.user_email) {
      sendStudioEmail({
        to: album.user_email,
        subject: `[Bơ Studio] Ảnh buổi chụp của bạn đã có sẵn trên cổng duyệt!`,
        html: getAlbumReadyForProofingEmail({
          customerName: album.user_full_name,
          albumTitle: album.title,
          photosCount: totalPhotos,
        }),
      }).catch((err) =>console.warn("[Email Notice] Lỗi gửi mail duyệt ảnh:", err?.message));
    }

    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: album.user_id,
      type: "PHOTOS_UPLOADED",
      title: "Ảnh buổi chụp đã sẵn sàng",
      message: `Studio vừa tải lên ${photosData.length} ảnh mới vào bộ ảnh "${album.title}". Mời bạn vào Cổng duyệt ảnh để xem và chọn ảnh chỉnh sửa!`,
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

    // CHỐNG IDOR CHÉO ALBUM (Mục 3.1): Bắt buộc kiểm tra cả photoId VÀ album_id khớp nhau
    const [rows] = await pool.query(
      `SELECT ph.*, a.status AS album_status
       FROM photos ph
       INNER JOIN albums a ON a.id = ph.album_id
       WHERE ph.id = ? AND ph.album_id = ? LIMIT 1`,
      [photoId, albumId]
    );
    const photo = rows[0];
    if (!photo) {
      return res.status(404).json({ success: false, error: "Ảnh không tồn tại trong album này." });
    }
    if (photo.album_status === "HOAN_THANH") {
      return res.status(400).json({ success: false, error: "Album đã hoàn tất bàn giao, không thể xóa ảnh." });
    }

    await pool.query(`DELETE FROM photos WHERE id = ? AND album_id = ?`, [photoId, albumId]);
    await deleteMultipleUploadedFiles([
      photo.watermark_url,
      photo.original_watermark_url,
      photo.clean_url,
      photo.final_url,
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

    const [rows] = await pool.query(`SELECT * FROM albums WHERE id = ? LIMIT 1`, [albumId]);
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });

    if (album.status === "HOAN_THANH") {
      return res.status(400).json({
        success: false,
        error: "Album đã hoàn tất bàn giao, không thể thay đổi trạng thái.",
      });
    }

    const bookingStatus = status === "DANG_RETOUCH" ? "DANG_RETOUCH" : "CHO_DUYET_ANH";

    await withTransaction(async (conn) => {
      await conn.query(`UPDATE albums SET status = ? WHERE id = ?`, [status, albumId]);
      await conn.query(`UPDATE bookings SET status = ? WHERE id = ?`, [bookingStatus, album.booking_id]);
    });

    recordAuditLog({
      actor: req.user,
      action: "UPDATE_ALBUM_STATUS",
      entityType: "ALBUM",
      entityId: albumId,
      summary: `Chuyển trạng thái album "${album.title}" từ ${album.status} sang ${status}.`,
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

    // CHỐNG IDOR CHÉO ALBUM (Mục 3.1): Xác minh bức ảnh thuộc đúng albumId đang được phép thao tác
    const [oldRows] = await pool.query(
      `SELECT ph.final_url, ph.watermark_url, ph.original_watermark_url, ph.needs_revision, a.status AS album_status
       FROM photos ph
       INNER JOIN albums a ON a.id = ph.album_id
       WHERE ph.id = ? AND ph.album_id = ? LIMIT 1`,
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
        // Giữ nguyên ảnh gốc có watermark ở original_watermark_url để khách so sánh Trước/Sau
        await conn.query(
          `UPDATE photos
           SET original_watermark_url = COALESCE(original_watermark_url, watermark_url),
               final_url = ?,
               watermark_url = ?,
               needs_revision = 0,
               revision_note = NULL
           WHERE id = ? AND album_id = ?`,
          [finalUrl, watermarkPreviewUrl, photoId, albumId]
        );
      } else {
        await conn.query(
          `UPDATE photos SET final_url = ?, needs_revision = 0, revision_note = NULL WHERE id = ? AND album_id = ?`,
          [finalUrl, photoId, albumId]
        );
      }

      const [remRows] = await conn.query(
        `SELECT COUNT(*) AS cnt FROM photos WHERE album_id = ? AND needs_revision = 1`,
        [albumId]
      );
      remainingRevisions = Number(remRows[0]?.cnt || 0);

      if (remainingRevisions === 0) {
        await conn.query(
          `UPDATE albums SET customer_approved = 0, approved_at = NULL, revision_note = NULL WHERE id = ?`,
          [albumId]
        );
      } else {
        await conn.query(
          `UPDATE albums SET customer_approved = 0, approved_at = NULL, revision_note = ? WHERE id = ?`,
          [`Còn ${remainingRevisions} bức ảnh khách yêu cầu chỉnh sửa lại.`, albumId]
        );
      }
    });

    // Dọn dẹp file bản retouch cũ nếu bị thay thế (tuyệt đối KHÔNG xóa original_watermark_url để giữ so sánh Before/After)
    if (oldPhoto) {
      const filesToDelete = [];
      if (oldPhoto.final_url && oldPhoto.final_url !== finalUrl) {
        filesToDelete.push(oldPhoto.final_url);
      }
      if (
        oldPhoto.original_watermark_url &&
        watermarkPreviewUrl &&
        oldPhoto.watermark_url &&
        oldPhoto.watermark_url !== oldPhoto.original_watermark_url &&
        oldPhoto.watermark_url !== watermarkPreviewUrl
      ) {
        filesToDelete.push(oldPhoto.watermark_url);
      }
      if (filesToDelete.length > 0) {
        await deleteMultipleUploadedFiles(filesToDelete);
      }
    }

    // Nếu ảnh này nằm trong vòng yêu cầu sửa lại và đã sửa xong TẤT CẢ ->tự gửi email mời khách nghiệm thu lại
    if (oldPhoto?.needs_revision && remainingRevisions === 0) {
      const [albumRows] = await pool.query(
        `SELECT a.title, u.email AS user_email, u.full_name AS user_full_name,
          (SELECT COUNT(*) FROM photos ph WHERE ph.album_id = a.id) AS photos_count
         FROM albums a
         INNER JOIN bookings b ON b.id = a.booking_id
         INNER JOIN users u ON u.id = b.user_id
         WHERE a.id = ? LIMIT 1`,
        [albumId]
      );
      const alb = albumRows[0];
      if (alb?.user_email) {
        sendStudioEmail({
          to: alb.user_email,
          subject: `[Bơ Studio] Toàn bộ ảnh yêu cầu chỉnh sửa lại của "${alb.title}"đã sẵn sàng!`,
          html: getAlbumReadyForProofingEmail({
            customerName: alb.user_full_name,
            albumTitle: `${alb.title} (Bản chỉnh sửa mới)`,
            photosCount: Number(alb.photos_count || 0),
          }),
        }).catch((err) =>console.warn("[Email Notice] Lỗi gửi mail nghiệm thu lại:", err?.message));
      }
    }

    return res.json({
      success: true,
      remainingRevisions,
      message:
        oldPhoto?.needs_revision && remainingRevisions === 0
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
      `SELECT a.*, u.email AS user_email, u.full_name AS user_full_name
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       INNER JOIN users u ON u.id = b.user_id
       WHERE a.id = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });

    await pool.query(
      `UPDATE albums SET revision_note = NULL, customer_approved = 0, approved_at = NULL WHERE id = ?`,
      [albumId]
    );

    if (album.user_email) {
      const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM photos WHERE album_id = ?`, [albumId]);
      sendStudioEmail({
        to: album.user_email,
        subject: `[Bơ Studio] Bản chỉnh sửa mới của bộ ảnh "${album.title}"đã sẵn sàng nghiệm thu!`,
        html: getAlbumReadyForProofingEmail({
          customerName: album.user_full_name,
          albumTitle: `${album.title} (Bản chỉnh sửa lại)`,
          photosCount: Number(countRows[0]?.cnt || 0),
        }),
      }).catch((err) =>console.warn("[Email Notice] Lỗi gửi mail nghiệm thu lại:", err?.message));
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
      `SELECT a.*, b.user_id, b.is_fully_paid, b.total_price, b.paid_amount, u.email AS user_email, u.full_name AS user_full_name
       FROM albums a
       INNER JOIN bookings b ON b.id = a.booking_id
       INNER JOIN users u ON u.id = b.user_id
       WHERE a.id = ? LIMIT 1`,
      [albumId]
    );
    const album = rows[0];
    if (!album) return res.status(404).json({ success: false, error: "Album không tồn tại." });

    if (album.status === "HOAN_THANH") {
      return res.status(400).json({
        success: false,
        error: "Album này đã được hoàn tất bàn giao trước đó.",
      });
    }

    // BẮT BUỘC NGHIỆM THU 2 CHIỀU: Khách hàng phải bấm "Tôi đã hài lòng" mới được bàn giao
    if (!album.customer_approved) {
      return res.status(400).json({
        success: false,
        error: "Chưa thể bàn giao: Khách hàng chưa bấm 'Tôi đã hài lòng' xác nhận nghiệm thu trên Cổng duyệt ảnh.",
      });
    }

    // Chặn bàn giao nếu vẫn còn ảnh đang bị gắn cờ yêu cầu sửa lại chưa xử lý
    const [pendingRevRows] = await pool.query(
      `SELECT COUNT(*) AS cnt FROM photos WHERE album_id = ? AND needs_revision = 1`,
      [albumId]
    );
    if (Number(pendingRevRows[0]?.cnt || 0) > 0) {
      return res.status(400).json({
        success: false,
        error: "Chưa thể bàn giao: Vẫn còn ảnh khách hàng yêu cầu chỉnh sửa thêm chưa được cập nhật.",
      });
    }

    const isPaidEnough =
      Boolean(album.is_fully_paid) && Number(album.paid_amount || 0) >= Number(album.total_price || 0);

    if (!isPaidEnough && !confirmFullPaymentFlag) {
      return res.status(400).json({
        success: false,
        error: "Chưa thể bàn giao ảnh sạch: Vui lòng tick xác nhận khách đã thanh toán đủ 100% (bao gồm mọi phụ phí) trước khi bàn giao!",
      });
    }

    await withTransaction(async (conn) => {
      await conn.query(
        `UPDATE photos SET final_url = COALESCE(clean_url, watermark_url) WHERE album_id = ? AND final_url IS NULL`,
        [albumId]
      );
      await conn.query(
        `UPDATE albums SET status = 'HOAN_THANH', revision_note = NULL WHERE id = ?`,
        [albumId]
      );
      if (!isPaidEnough && confirmFullPaymentFlag) {
        await conn.query(
          `UPDATE bookings SET status = 'HOAN_THANH', paid_amount = total_price, is_fully_paid = 1, final_paid_at = NOW() WHERE id = ?`,
          [album.booking_id]
        );
      } else {
        await conn.query(`UPDATE bookings SET status = 'HOAN_THANH' WHERE id = ?`, [album.booking_id]);
      }
    });

    const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM photos WHERE album_id = ?`, [albumId]);
    const photosCount = Number(countRows[0]?.cnt || 0);

    if (album.user_email) {
      sendStudioEmail({
        to: album.user_email,
        subject: `[Bơ Studio] Bộ ảnh "${album.title}"đã hoàn thiện! Mời bạn tải ảnh chất lượng cao`,
        html: getAlbumCompletedEmail({
          customerName: album.user_full_name,
          albumTitle: album.title,
          photosCount,
        }),
      }).catch((err) =>console.warn("[Email Notice] Lỗi gửi mail bàn giao:", err?.message));
    }

    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: album.user_id,
      type: "ALBUM_FINALIZED",
      title: "Bộ ảnh đã hoàn tất bàn giao",
      message: `Bộ ảnh "${album.title}" đã mở khóa toàn bộ ảnh chất lượng cao không watermark. Mời bạn vào tải về ngay!`,
      link: "/tai-khoan?tab=albums",
    });
    recordAuditLog({
      actor: req.user,
      action: "FINALIZE_ALBUM",
      entityType: "ALBUM",
      entityId: albumId,
      summary: `Bàn giao hoàn tất album "${album.title}" (${photosCount} ảnh HQ)${confirmFullPaymentFlag ? " kèm quyết toán 100%" : ""}.`,
    });

    return res.json({ success: true, message: "Đã hoàn tất bàn giao toàn bộ album cho khách hàng!" });
  } catch (error) {
    console.error("Lỗi finalizeAlbum:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi bàn giao album." });
  }
}
