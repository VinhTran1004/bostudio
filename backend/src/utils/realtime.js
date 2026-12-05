/**
 * @file backend/src/utils/realtime.js
 * @description Quản lý kết nối Server-Sent Events (SSE) thời gian thực,
 * phát thông báo (notifications) và ghi Nhật ký hoạt động (audit_logs).
 */

import { v4 as uuidv4 } from "uuid";
import { pool } from "../config/db.js";

/** Tập các kết nối SSE đang mở: { res, userId, role } */
const sseClients = new Set();

/**
 * Đăng ký 1 kết nối SSE mới và giữ kết nối bằng heartbeat định kỳ 25 giây.
 */
export function registerSseClient(req, res, session) {
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  const client = {
    res,
    userId: session.userId,
    role: session.role,
  };
  sseClients.add(client);

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, role: session.role })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(client);
    }
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    sseClients.delete(client);
  });
}

/**
 * Lưu thông báo vào bảng `notifications` và đẩy ngay lập tức qua SSE tới người nhận.
 */
export async function emitNotification({
  recipientRole,
  recipientUserId = null,
  type = "INFO",
  title,
  message,
  link = null,
}) {
  try {
    const id = uuidv4();
    const createdAt = new Date().toISOString();

    await pool.query(
      `INSERT INTO thong_bao (ma_thong_bao, vai_tro_nhan, ma_nguoi_nhan, loai_thong_bao, tieu_de, noi_dung, duong_dan_dich, da_doc)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
      [id, recipientRole, recipientUserId, type, String(title).slice(0, 200), String(message), link]
    );

    const payload = {
      id,
      recipientRole,
      recipientUserId,
      type,
      title,
      message,
      link,
      isRead: false,
      createdAt,
    };

    const encoded = `event: notification\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of sseClients) {
      const matchesAdmin = recipientRole === "ADMIN" && client.role === "ADMIN";
      const matchesUser =
        (recipientRole === "CUSTOMER" || recipientRole === "PHOTOGRAPHER") &&
        recipientUserId &&
        client.userId === recipientUserId;
      if (matchesAdmin || matchesUser) {
        try {
          client.res.write(encoded);
        } catch {
          sseClients.delete(client);
        }
      }
    }
    return payload;
  } catch (err) {
    console.warn("[Realtime Notice] Không thể phát thông báo:", err?.message);
    return null;
  }
}

/**
 * Gửi thông báo thời gian thực tới tài khoản đăng nhập của Nhiếp ảnh gia (nếu hồ sơ đã liên kết user_id).
 */
export async function notifyPhotographerByProfileId(
  photographerId,
  { type = "INFO", title, message, link = "/photographer" }
) {
  if (!photographerId) return null;
  try {
    const [rows] = await pool.query(`SELECT ma_nguoi_dung FROM nhiep_anh_gia WHERE ma_nhiep_anh_gia = ? LIMIT 1`, [photographerId]);
    const linkedUserId = rows[0]?.ma_nguoi_dung;
    if (!linkedUserId) return null;

    return await emitNotification({
      recipientRole: "PHOTOGRAPHER",
      recipientUserId: linkedUserId,
      type,
      title,
      message,
      link,
    });
  } catch (err) {
    console.warn("[Realtime Notice] Không thể phát thông báo tới Nhiếp ảnh gia:", err?.message);
    return null;
  }
}

/**
 * Ghi nhận Nhật ký hoạt động (Audit Log) phục vụ truy vết tài chính & vận hành.
 */
export async function recordAuditLog({
  actor = null,
  action,
  entityType,
  entityId,
  summary,
}) {
  try {
    const id = uuidv4();
    const actorId = actor?.userId || actor?.id || null;
    const actorName = actor?.fullName || actor?.name || "Hệ thống tự động";
    const actorRole = actor?.role || "SYSTEM";

    await pool.query(
      `INSERT INTO nhat_ky_hoat_dong (ma_nhat_ky, ma_nguoi_thuc_hien, ten_nguoi_thuc_hien, vai_tro_thuc_hien, hanh_dong, loai_doi_tuong, ma_doi_tuong, mo_ta_chi_tiet)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, actorId, String(actorName).slice(0, 150), actorRole, action, entityType, String(entityId), String(summary)]
    );
  } catch (err) {
    console.warn("[Audit Log Notice] Không thể ghi nhật ký:", err?.message);
  }
}
