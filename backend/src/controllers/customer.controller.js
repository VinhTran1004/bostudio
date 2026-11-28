/**
 * @file backend/src/controllers/customer.controller.js
 * @description RESTful API quản lý Khách hàng phía Admin (CRUD).
 */

import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { pool } from "../config/db.js";

/**
 * GET /api/admin/customers (Hỗ trợ phân trang & lọc ?page=1&limit=10&role=...&q=... — Mục 5.5)
 */
export async function getCustomers(req, res) {
  try {
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const whereClauses = ["1=1"];
    const whereParams = [];
    if (req.query.role && req.query.role !== "ALL") {
      whereClauses.push("u.role = ?");
      whereParams.push(String(req.query.role));
    }
    if (req.query.q && String(req.query.q).trim()) {
      const like = `%${String(req.query.q).trim()}%`;
      whereClauses.push("(u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)");
      whereParams.push(like, like, like);
    }
    const whereSql = whereClauses.join(" AND ");

    let total = 0;
    if (hasPagination) {
      const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM users u WHERE ${whereSql}`, whereParams);
      total = Number(countRows[0]?.cnt || 0);
    }

    const limitSql = hasPagination ? " LIMIT ? OFFSET ?" : "";
    const queryParams = hasPagination ? [...whereParams, limit, offset] : whereParams;

    const [rows] = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.created_at,
        COUNT(b.id) AS bookings_count,
        COALESCE(SUM(CASE WHEN b.status NOT IN ('CHO_XAC_NHAN', 'DA_HUY') THEN (CASE WHEN b.paid_amount > 0 THEN b.paid_amount WHEN b.is_fully_paid = 1 THEN b.total_price ELSE b.deposit_amount END) ELSE 0 END), 0) AS total_spent
       FROM users u
       LEFT JOIN bookings b ON b.user_id = u.id
       WHERE ${whereSql}
       GROUP BY u.id
       ORDER BY u.created_at DESC${limitSql}`,
      queryParams
    );

    const data = rows.map((u) => ({
      id: u.id,
      fullName: u.full_name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      createdAt: u.created_at,
      bookingsCount: Number(u.bookings_count),
      totalSpent: Number(u.total_spent),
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
    console.error("Lỗi getCustomers:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy danh sách khách hàng." });
  }
}

/**
 * POST /api/admin/customers
 */
export async function createCustomer(req, res) {
  try {
    const { fullName, email, phone, password } = req.body;
    if (!String(fullName || "").trim()) {
      return res.status(400).json({ success: false, error: "Họ và tên khách hàng không được để trống." });
    }
    if (!String(email || "").trim()) {
      return res.status(400).json({ success: false, error: "Email không được để trống." });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const [existing] = await pool.query(`SELECT id FROM users WHERE email = ? LIMIT 1`, [cleanEmail]);
    if (existing.length >0) {
      return res.status(409).json({ success: false, error: "Email này đã tồn tại trong hệ thống." });
    }

    const rawPassword = String(password || "").trim() || "123456789";
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(rawPassword, salt);
    const id = uuidv4();

    await pool.query(
      `INSERT INTO users (id, full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?, 'CUSTOMER')`,
      [id, String(fullName).trim(), cleanEmail, phone ? String(phone).trim() : null, passwordHash]
    );

    return res.status(201).json({
      success: true,
      message: `Đã tạo tài khoản khách hàng "${String(fullName).trim()}"thành công!`,
      data: { id, fullName: String(fullName).trim(), email: cleanEmail, phone: phone || null, role: "CUSTOMER" },
    });
  } catch (error) {
    console.error("Lỗi createCustomer:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tạo tài khoản khách hàng." });
  }
}

/**
 * PUT /api/admin/customers/:id
 */
export async function updateCustomer(req, res) {
  try {
    const { id } = req.params;
    const { fullName, phone } = req.body;

    if (!String(fullName || "").trim()) {
      return res.status(400).json({ success: false, error: "Họ và tên không được để trống." });
    }

    const [rows] = await pool.query(`SELECT id, role FROM users WHERE id = ? LIMIT 1`, [id]);
    const targetUser = rows[0];
    if (!targetUser) {
      return res.status(404).json({ success: false, error: "Không tìm thấy tài khoản người dùng." });
    }
    if (targetUser.role === "ADMIN") {
      return res.status(403).json({
        success: false,
        error: "Tài khoản Quản trị viên (Admin) được thiết lập cố định bảo mật, tuyệt đối không thể chỉnh sửa thông tin.",
      });
    }

    await pool.query(`UPDATE users SET full_name = ?, phone = ? WHERE id = ?`, [
      String(fullName).trim(),
      phone ? String(phone).trim() : null,
      id,
    ]);

    return res.json({
      success: true,
      message: `Cập nhật thông tin khách hàng "${String(fullName).trim()}"thành công!`,
    });
  } catch (error) {
    console.error("Lỗi updateCustomer:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật khách hàng." });
  }
}

/**
 * DELETE /api/admin/customers/:id
 */
export async function deleteCustomer(req, res) {
  try {
    const { id } = req.params;
    if (id === req.user.userId) {
      return res.status(400).json({ success: false, error: "Bạn không thể xóa tài khoản của chính mình." });
    }

    const [rows] = await pool.query(
      `SELECT u.id, u.role, (SELECT COUNT(*) FROM bookings b WHERE b.user_id = u.id) AS bookings_count
       FROM users u WHERE u.id = ? LIMIT 1`,
      [id]
    );
    const targetUser = rows[0];
    if (!targetUser) {
      return res.status(404).json({ success: false, error: "Không tìm thấy khách hàng." });
    }
    if (targetUser.role === "ADMIN") {
      return res.status(403).json({
        success: false,
        error: "Tài khoản Quản trị viên (Admin) được bảo vệ tối cao, tuyệt đối không thể xóa.",
      });
    }
    if (Number(targetUser.bookings_count) >0) {
      return res.status(400).json({
        success: false,
        error: `Không thể xóa khách hàng này vì đang có ${targetUser.bookings_count} đơn đặt lịch. Hãy hủy các đơn chụp trước khi xóa.`,
      });
    }

    await pool.query(`DELETE FROM users WHERE id = ?`, [id]);
    return res.json({ success: true, message: "Đã xóa tài khoản khách hàng thành công." });
  } catch (error) {
    console.error("Lỗi deleteCustomer:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi xóa khách hàng." });
  }
}
