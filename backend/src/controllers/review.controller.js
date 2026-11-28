/**
 * @file backend/src/controllers/review.controller.js
 * @description RESTful API Đánh giá & Chấm điểm 5 sao xác thực (Verified Review).
 * Chống đánh giá ảo: chỉ chủ đơn có trạng thái HOAN_THANH mới được đánh giá 1 lần duy nhất.
 */

import { v4 as uuidv4 } from "uuid";
import { pool } from "../config/db.js";
import { emitNotification, notifyPhotographerByProfileId, recordAuditLog } from "../utils/realtime.js";

function parseStar(val) {
  const n = Number(val);
  if (!Number.isInteger(n) || n < 1 || n > 5) return null;
  return n;
}

/**
 * POST /api/reviews (Yêu cầu đăng nhập)
 */
export async function createReview(req, res) {
  try {
    const { bookingId, serviceRating, photographerRating, comment } = req.body || {};
    const session = req.user;

    if (!bookingId) {
      return res.status(400).json({ success: false, error: "Thiếu mã đơn đặt lịch cần đánh giá." });
    }

    const sRating = parseStar(serviceRating);
    const pRating = parseStar(photographerRating);
    if (!sRating || !pRating) {
      return res.status(400).json({
        success: false,
        error: "Vui lòng chọn số sao từ 1 đến 5 cho cả gói chụp và nhiếp ảnh gia.",
      });
    }

    const cleanComment = comment ? String(comment).trim().slice(0, 1000) : null;

    const [bRows] = await pool.query(
      `SELECT id, user_id, service_id, photographer_id, status FROM bookings WHERE id = ? LIMIT 1`,
      [bookingId]
    );
    const booking = bRows[0];
    if (!booking) {
      return res.status(404).json({ success: false, error: "Không tìm thấy đơn đặt lịch." });
    }

    if (booking.user_id !== session.userId) {
      return res.status(403).json({
        success: false,
        error: "Từ chối truy cập: Bạn chỉ có thể đánh giá buổi chụp của chính mình.",
      });
    }

    if (booking.status !== "HOAN_THANH") {
      return res.status(400).json({
        success: false,
        error: "Chỉ có thể gửi đánh giá sau khi buổi chụp đã hoàn tất bàn giao (HOAN_THANH).",
      });
    }

    const [existRows] = await pool.query(`SELECT id FROM reviews WHERE booking_id = ? LIMIT 1`, [bookingId]);
    if (existRows.length > 0) {
      return res.status(409).json({
        success: false,
        error: "Bạn đã gửi đánh giá cho buổi chụp này rồi. Mỗi đơn hàng chỉ được đánh giá 1 lần.",
      });
    }

    const reviewId = uuidv4();
    await pool.query(
      `INSERT INTO reviews (id, booking_id, user_id, service_id, photographer_id, service_rating, photographer_rating, comment)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [reviewId, booking.id, session.userId, booking.service_id, booking.photographer_id, sRating, pRating, cleanComment]
    );

    emitNotification({
      recipientRole: "ADMIN",
      type: "NEW_REVIEW",
      title: "Đánh giá 5 sao xác thực mới",
      message: `${session.fullName} vừa chấm ${sRating}/5 sao cho gói chụp và ${pRating}/5 sao cho nhiếp ảnh gia.`,
      link: "/admin/bookings",
    });
    notifyPhotographerByProfileId(booking.photographer_id, {
      type: "NEW_REVIEW",
      title: "Khách hàng vừa đánh giá bạn",
      message: `${session.fullName} đã chấm ${pRating}/5 sao cho buổi chụp #${booking.id.slice(0, 8).toUpperCase()}${
        cleanComment ? `: "${cleanComment.slice(0, 80)}"` : "."
      }`,
      link: "/photographer/profile",
    });
    recordAuditLog({
      actor: session,
      action: "CREATE_REVIEW",
      entityType: "REVIEW",
      entityId: reviewId,
      summary: `Gửi đánh giá xác thực cho đơn #${booking.id.slice(0, 8).toUpperCase()} (Gói: ${sRating}/5, Thợ: ${pRating}/5).`,
    });

    return res.status(201).json({
      success: true,
      message: "Cảm ơn bạn đã gửi đánh giá cho Bơ Studio!",
      data: {
        id: reviewId,
        bookingId: booking.id,
        serviceRating: sRating,
        photographerRating: pRating,
        comment: cleanComment,
      },
    });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        error: "Bạn đã gửi đánh giá cho buổi chụp này rồi.",
      });
    }
    console.error("Lỗi createReview:", error);
    return res.status(500).json({ success: false, error: "Lỗi máy chủ khi gửi đánh giá." });
  }
}

/**
 * GET /api/reviews?serviceId=...&photographerId=... (Public)
 */
export async function getPublicReviews(req, res) {
  try {
    const { serviceId, photographerId } = req.query;
    let sql = `
      SELECT r.id, r.booking_id, r.service_id, r.photographer_id,
             r.service_rating, r.photographer_rating, r.comment, r.created_at,
             u.full_name AS customer_name, u.avatar_url AS customer_avatar_url,
             s.name AS service_name,
             p.full_name AS photographer_name,
             b.booking_date
      FROM reviews r
      INNER JOIN users u ON u.id = r.user_id
      INNER JOIN services s ON s.id = r.service_id
      INNER JOIN photographers p ON p.id = r.photographer_id
      INNER JOIN bookings b ON b.id = r.booking_id
      WHERE 1=1
    `;
    const params = [];

    if (serviceId) {
      sql += ` AND r.service_id = ?`;
      params.push(serviceId);
    }
    if (photographerId) {
      sql += ` AND r.photographer_id = ?`;
      params.push(photographerId);
    }

    sql += ` ORDER BY r.created_at DESC LIMIT 50`;

    const [rows] = await pool.query(sql, params);
    const data = rows.map((r) => ({
      id: r.id,
      bookingId: r.booking_id,
      serviceId: r.service_id,
      photographerId: r.photographer_id,
      serviceRating: Number(r.service_rating),
      photographerRating: Number(r.photographer_rating),
      comment: r.comment,
      customerName: r.customer_name,
      customerAvatarUrl: r.customer_avatar_url || null,
      serviceName: r.service_name,
      photographerName: r.photographer_name,
      bookingDate: r.booking_date,
      createdAt: r.created_at,
    }));

    const totalReviews = data.length;
    const avgServiceRating = totalReviews
      ? Number((data.reduce((sum, x) => sum + x.serviceRating, 0) / totalReviews).toFixed(1))
      : 0;
    const avgPhotographerRating = totalReviews
      ? Number((data.reduce((sum, x) => sum + x.photographerRating, 0) / totalReviews).toFixed(1))
      : 0;

    return res.json({
      success: true,
      summary: { totalReviews, avgServiceRating, avgPhotographerRating },
      data,
    });
  } catch (error) {
    console.error("Lỗi getPublicReviews:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải danh sách đánh giá." });
  }
}
