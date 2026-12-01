/**
 * @file backend/src/controllers/notification.controller.js
 * @description RESTful API & SSE Stream cho Thông báo thời gian thực + Nhật ký hoạt động (Audit Log).
 */

import { pool } from "../config/db.js";
import { verifyJwtAndLoadUser, signSseToken } from "../middlewares/auth.middleware.js";
import { registerSseClient } from "../utils/realtime.js";

/**
 * POST /api/notifications/stream-token
 * Cấp SSE Token ngắn hạn 5 phút (chỉ có quyền nghe luồng thông báo) qua Bearer Auth.
 */
export async function issueNotificationStreamToken(req, res) {
  const streamToken = signSseToken(req.user.userId);
  return res.json({ success: true, streamToken });
}

/**
 * GET /api/notifications/stream?token=... (SSE Real-time)
 */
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

/**
 * GET /api/notifications
 */
export async function getNotifications(req, res) {
  try {
    const { userId, role } = req.user;
    let rows;

    if (role === "ADMIN") {
      [rows] = await pool.query(
        `SELECT * FROM notifications
         WHERE recipient_role = 'ADMIN'
         ORDER BY created_at DESC
         LIMIT 30`
      );
    } else {
      [rows] = await pool.query(
        `SELECT * FROM notifications
         WHERE recipient_role = ? AND recipient_user_id = ?
         ORDER BY created_at DESC
         LIMIT 30`,
        [role, userId]
      );
    }

    const data = rows.map((n) => ({
      id: n.id,
      recipientRole: n.recipient_role,
      type: n.type,
      title: n.title,
      message: n.message,
      link: n.link,
      isRead: Boolean(n.is_read),
      createdAt: n.created_at,
    }));

    const unreadCount = data.filter((n) => !n.isRead).length;
    return res.json({ success: true, unreadCount, data });
  } catch (error) {
    console.error("Lỗi getNotifications:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải danh sách thông báo." });
  }
}

/**
 * PATCH /api/notifications/:id/read
 */
export async function markNotificationRead(req, res) {
  try {
    const { id } = req.params;
    const { userId, role } = req.user;

    if (role === "ADMIN") {
      await pool.query(
        `UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_role = 'ADMIN'`,
        [id]
      );
    } else {
      await pool.query(
        `UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_role = ? AND recipient_user_id = ?`,
        [id, role, userId]
      );
    }

    return res.json({ success: true });
  } catch (error) {
    console.error("Lỗi markNotificationRead:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật thông báo." });
  }
}

/**
 * PATCH /api/notifications/read-all
 */
export async function markAllNotificationsRead(req, res) {
  try {
    const { userId, role } = req.user;

    if (role === "ADMIN") {
      await pool.query(`UPDATE notifications SET is_read = 1 WHERE recipient_role = 'ADMIN' AND is_read = 0`);
    } else {
      await pool.query(
        `UPDATE notifications SET is_read = 1 WHERE recipient_role = ? AND recipient_user_id = ? AND is_read = 0`,
        [role, userId]
      );
    }

    return res.json({ success: true, message: "Đã đánh dấu tất cả thông báo là đã đọc." });
  } catch (error) {
    console.error("Lỗi markAllNotificationsRead:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật thông báo." });
  }
}

/**
 * GET /api/admin/audit-logs?entityType=...&q=...&page=1&limit=20
 */
export async function getAuditLogsAdmin(req, res) {
  try {
    const { entityType, q } = req.query;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;

    let whereSql = ` WHERE 1=1`;
    const params = [];

    if (entityType && entityType !== "ALL") {
      whereSql += ` AND entity_type = ?`;
      params.push(String(entityType));
    }

    if (q && String(q).trim()) {
      const like = `%${String(q).trim()}%`;
      whereSql += ` AND (actor_name LIKE ? OR action LIKE ? OR summary LIKE ? OR entity_id LIKE ?)`;
      params.push(like, like, like, like);
    }

    const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM audit_logs${whereSql}`, params);
    const total = Number(countRows[0]?.cnt || 0);

    const [rows] = await pool.query(
      `SELECT * FROM audit_logs${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const data = rows.map((r) => ({
      id: r.id,
      actorId: r.actor_id,
      actorName: r.actor_name,
      actorRole: r.actor_role,
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id,
      summary: r.summary,
      createdAt: r.created_at,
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
