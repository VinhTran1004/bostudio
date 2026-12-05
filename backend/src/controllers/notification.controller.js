/**
 * @file backend/src/controllers/notification.controller.js
 * @description RESTful API & SSE Stream cho Thông báo thời gian thực (bảng thong_bao) + Nhật ký hoạt động (bảng nhat_ky_hoat_dong).
 */

import { pool } from "../config/db.js";
import { verifyJwtAndLoadUser, signSseToken } from "../middlewares/auth.middleware.js";
import { registerSseClient } from "../utils/realtime.js";

export async function issueNotificationStreamToken(req, res) {
  const streamToken = signSseToken(req.user.userId);
  return res.json({ success: true, streamToken });
}

export async function streamNotifications(req, res) {
  const authHeader = req.headers.authorization || "";
  const isFromHeader = authHeader.startsWith("Bearer ");
  const token = isFromHeader
    ? authHeader.slice(7).trim()
    : req.query.token
    ? String(req.query.token).trim()
    : null;

  if (!token) {
    return res.status(401).json({ success: false, error: "Thiếu token xác thực SSE." });
  }

  let session;
  try {
    session = await verifyJwtAndLoadUser(token, {
      allowSseToken: true,
      requireSseToken: !isFromHeader,
    });
  } catch (err) {
    const status = err?.statusCode === 401 ? 401 : 500;
    return res.status(status).json({ success: false, error: err?.message || "Phiên đăng nhập không hợp lệ." });
  }

  return registerSseClient(req, res, session);
}

export async function getNotifications(req, res) {
  try {
    const { userId, role } = req.user;
    let rows;

    if (role === "ADMIN") {
      [rows] = await pool.query(
        `SELECT * FROM thong_bao
         WHERE vai_tro_nhan = 'ADMIN'
         ORDER BY ngay_tao DESC
         LIMIT 30`
      );
    } else {
      [rows] = await pool.query(
        `SELECT * FROM thong_bao
         WHERE vai_tro_nhan = ? AND ma_nguoi_nhan = ?
         ORDER BY ngay_tao DESC
         LIMIT 30`,
        [role, userId]
      );
    }

    const data = rows.map((n) => ({
      id: n.ma_thong_bao,
      recipientRole: n.vai_tro_nhan,
      type: n.loai_thong_bao,
      title: n.tieu_de,
      message: n.noi_dung,
      link: n.duong_dan_dich,
      isRead: Boolean(n.da_doc),
      createdAt: n.ngay_tao,
    }));

    const unreadCount = data.filter((n) => !n.isRead).length;
    return res.json({ success: true, unreadCount, data });
  } catch (error) {
    console.error("Lỗi getNotifications:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải danh sách thông báo." });
  }
}

export async function markNotificationRead(req, res) {
  try {
    const { id } = req.params;
    const { userId, role } = req.user;

    if (role === "ADMIN") {
      await pool.query(
        `UPDATE thong_bao SET da_doc = 1 WHERE ma_thong_bao = ? AND vai_tro_nhan = 'ADMIN'`,
        [id]
      );
    } else {
      await pool.query(
        `UPDATE thong_bao SET da_doc = 1 WHERE ma_thong_bao = ? AND vai_tro_nhan = ? AND ma_nguoi_nhan = ?`,
        [id, role, userId]
      );
    }

    return res.json({ success: true });
  } catch (error) {
    console.error("Lỗi markNotificationRead:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật thông báo." });
  }
}

export async function markAllNotificationsRead(req, res) {
  try {
    const { userId, role } = req.user;

    if (role === "ADMIN") {
      await pool.query(`UPDATE thong_bao SET da_doc = 1 WHERE vai_tro_nhan = 'ADMIN' AND da_doc = 0`);
    } else {
      await pool.query(
        `UPDATE thong_bao SET da_doc = 1 WHERE vai_tro_nhan = ? AND ma_nguoi_nhan = ? AND da_doc = 0`,
        [role, userId]
      );
    }

    return res.json({ success: true, message: "Đã đánh dấu tất cả thông báo là đã đọc." });
  } catch (error) {
    console.error("Lỗi markAllNotificationsRead:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật thông báo." });
  }
}

export async function getAuditLogsAdmin(req, res) {
  try {
    const { entityType, q } = req.query;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;

    let whereSql = ` WHERE 1=1`;
    const params = [];

    if (entityType && entityType !== "ALL") {
      whereSql += ` AND loai_doi_tuong = ?`;
      params.push(String(entityType));
    }

    if (q && String(q).trim()) {
      const like = `%${String(q).trim()}%`;
      whereSql += ` AND (ten_nguoi_thuc_hien LIKE ? OR hanh_dong LIKE ? OR mo_ta_chi_tiet LIKE ? OR ma_doi_tuong LIKE ?)`;
      params.push(like, like, like, like);
    }

    const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM nhat_ky_hoat_dong${whereSql}`, params);
    const total = Number(countRows[0]?.cnt || 0);

    const [rows] = await pool.query(
      `SELECT * FROM nhat_ky_hoat_dong${whereSql} ORDER BY ngay_tao DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const data = rows.map((r) => ({
      id: r.ma_nhat_ky,
      actorId: r.ma_nguoi_thuc_hien,
      actorName: r.ten_nguoi_thuc_hien,
      actorRole: r.vai_tro_thuc_hien,
      action: r.hanh_dong,
      entityType: r.loai_doi_tuong,
      entityId: r.ma_doi_tuong,
      summary: r.mo_ta_chi_tiet,
      createdAt: r.ngay_tao,
    }));

    return res.json({
      success: true,
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Lỗi getAuditLogsAdmin:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải nhật ký hoạt động." });
  }
}
