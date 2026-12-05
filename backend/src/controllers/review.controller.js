/**
 * @file backend/src/controllers/review.controller.js
 * @description RESTful API Đánh giá & Chấm điểm 5 sao xác thực (bảng danh_gia).
 */

import { v4 as uuidv4 } from "uuid";
import { pool } from "../config/db.js";
import { emitNotification, notifyPhotographerByProfileId, recordAuditLog } from "../utils/realtime.js";

function parseStar(val) {
  const n = Number(val);
  if (!Number.isInteger(n) || n < 1 || n > 5) return null;
  return n;
}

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
      `SELECT ma_don_dat_lich, ma_nguoi_dung, ma_goi_dich_vu, ma_nhiep_anh_gia, trang_thai FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1`,
      [bookingId]
    );
    const booking = bRows[0];
    if (!booking) {
      return res.status(404).json({ success: false, error: "Không tìm thấy đơn đặt lịch." });
    }

    if (booking.ma_nguoi_dung !== session.userId) {
      return res.status(403).json({
        success: false,
        error: "Từ chối truy cập: Bạn chỉ có thể đánh giá buổi chụp của chính mình.",
      });
    }

    if (booking.trang_thai !== "HOAN_THANH") {
      return res.status(400).json({
        success: false,
        error: "Chỉ có thể gửi đánh giá sau khi buổi chụp đã hoàn tất bàn giao (HOAN_THANH).",
      });
    }

    const [existRows] = await pool.query(`SELECT ma_danh_gia FROM danh_gia WHERE ma_don_dat_lich = ? LIMIT 1`, [
      bookingId,
    ]);
    if (existRows.length > 0) {
      return res.status(409).json({
        success: false,
        error: "Bạn đã gửi đánh giá cho buổi chụp này rồi. Mỗi đơn hàng chỉ được đánh giá 1 lần.",
      });
    }

    const reviewId = uuidv4();
    await pool.query(
      `INSERT INTO danh_gia (ma_danh_gia, ma_don_dat_lich, ma_nguoi_dung, ma_goi_dich_vu, ma_nhiep_anh_gia, diem_dich_vu, diem_nhiep_anh_gia, nhan_xet)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        reviewId,
        booking.ma_don_dat_lich,
        session.userId,
        booking.ma_goi_dich_vu,
        booking.ma_nhiep_anh_gia,
        sRating,
        pRating,
        cleanComment,
      ]
    );

    emitNotification({
      recipientRole: "ADMIN",
      type: "NEW_REVIEW",
      title: "Đánh giá 5 sao xác thực mới",
      message: `${session.fullName} vừa chấm ${sRating}/5 sao cho gói chụp và ${pRating}/5 sao cho nhiếp ảnh gia.`,
      link: "/admin/bookings",
    });
    notifyPhotographerByProfileId(booking.ma_nhiep_anh_gia, {
      type: "NEW_REVIEW",
      title: "Khách hàng vừa đánh giá bạn",
      message: `${session.fullName} đã chấm ${pRating}/5 sao cho buổi chụp #${booking.ma_don_dat_lich.slice(0, 8).toUpperCase()}${
        cleanComment ? `: "${cleanComment.slice(0, 80)}"` : "."
      }`,
      link: "/photographer/profile",
    });
    recordAuditLog({
      actor: session,
      action: "CREATE_REVIEW",
      entityType: "REVIEW",
      entityId: reviewId,
      summary: `Gửi đánh giá xác thực cho đơn #${booking.ma_don_dat_lich.slice(0, 8).toUpperCase()} (Gói: ${sRating}/5, Thợ: ${pRating}/5).`,
    });

    return res.status(201).json({
      success: true,
      message: "Cảm ơn bạn đã gửi đánh giá cho Bơ Studio!",
      data: {
        id: reviewId,
        bookingId: booking.ma_don_dat_lich,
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

export async function getPublicReviews(req, res) {
  try {
    const { serviceId, photographerId } = req.query;
    let sql = `
      SELECT r.ma_danh_gia, r.ma_don_dat_lich, r.ma_goi_dich_vu, r.ma_nhiep_anh_gia,
             r.diem_dich_vu, r.diem_nhiep_anh_gia, r.nhan_xet, r.ngay_tao,
             u.ho_ten AS customer_name, u.anh_dai_dien AS customer_avatar_url,
             s.ten_goi AS service_name,
             p.ho_ten AS photographer_name,
             b.ngay_chup
      FROM danh_gia r
      INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = r.ma_nguoi_dung
      INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = r.ma_goi_dich_vu
      INNER JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = r.ma_nhiep_anh_gia
      INNER JOIN don_dat_lich b ON b.ma_don_dat_lich = r.ma_don_dat_lich
      WHERE 1=1
    `;
    const params = [];

    if (serviceId) {
      sql += ` AND r.ma_goi_dich_vu = ?`;
      params.push(serviceId);
    }
    if (photographerId) {
      sql += ` AND r.ma_nhiep_anh_gia = ?`;
      params.push(photographerId);
    }

    sql += ` ORDER BY r.ngay_tao DESC LIMIT 50`;

    const [rows] = await pool.query(sql, params);
    const data = rows.map((r) => ({
      id: r.ma_danh_gia,
      bookingId: r.ma_don_dat_lich,
      serviceId: r.ma_goi_dich_vu,
      photographerId: r.ma_nhiep_anh_gia,
      serviceRating: Number(r.diem_dich_vu),
      photographerRating: Number(r.diem_nhiep_anh_gia),
      comment: r.nhan_xet,
      customerName: r.customer_name,
      customerAvatarUrl: r.customer_avatar_url || null,
      serviceName: r.service_name,
      photographerName: r.photographer_name,
      bookingDate: r.ngay_chup,
      createdAt: r.ngay_tao,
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
