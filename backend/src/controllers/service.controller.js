/**
 * @file backend/src/controllers/service.controller.js
 * @description RESTful API quản lý Gói Dịch vụ (kèm định mức ảnh retouch & phụ phí vượt định mức).
 */

import { v4 as uuidv4 } from "uuid";
import { pool } from "../config/db.js";
import { deleteUploadedFile } from "../utils/fileStorage.js";
import { generateUniqueSlug } from "../utils/slug.js";

export async function getServices(req, res) {
  try {
    const [services] = await pool.query(
      `SELECT s.*,
        (SELECT COUNT(*) FROM concepts c WHERE c.service_id = s.id) AS concepts_count,
        (SELECT COUNT(*) FROM bookings b WHERE b.service_id = s.id) AS bookings_count,
        (SELECT COUNT(*) FROM reviews r WHERE r.service_id = s.id) AS review_count,
        (SELECT ROUND(AVG(r.service_rating), 1) FROM reviews r WHERE r.service_id = s.id) AS avg_rating
       FROM services s
       ORDER BY s.created_at ASC`
    );

    const [concepts] = await pool.query(`SELECT * FROM concepts ORDER BY created_at ASC`);

    const conceptsByService = {};
    for (const c of concepts) {
      if (!conceptsByService[c.service_id]) conceptsByService[c.service_id] = [];
      conceptsByService[c.service_id].push({
        id: c.id,
        slug: c.slug || c.id,
        serviceId: c.service_id,
        name: c.name,
        description: c.description,
        location: c.location,
        extraPrice: Number(c.extra_price),
        imageUrl: c.image_url,
        createdAt: c.created_at,
      });
    }

    const data = services.map((s) => ({
      id: s.id,
      slug: s.slug || s.id,
      name: s.name,
      description: s.description,
      duration: s.duration,
      basePrice: Number(s.base_price),
      includedRetouchCount: Number(s.included_retouch_count ?? 10),
      extraRetouchPrice: Number(s.extra_retouch_price ?? 50000),
      imageUrl: s.image_url,
      createdAt: s.created_at,
      conceptsCount: Number(s.concepts_count),
      bookingsCount: Number(s.bookings_count),
      reviewCount: Number(s.review_count || 0),
      avgRating: s.avg_rating ? Number(s.avg_rating) : 0,
      concepts: conceptsByService[s.id] || [],
    }));

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getServices:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy danh sách dịch vụ." });
  }
}

export async function getServiceById(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT s.*,
        (SELECT COUNT(*) FROM reviews r WHERE r.service_id = s.id) AS review_count,
        (SELECT ROUND(AVG(r.service_rating), 1) FROM reviews r WHERE r.service_id = s.id) AS avg_rating
       FROM services s WHERE s.slug = ? OR s.id = ? LIMIT 1`,
      [id, id]
    );
    const s = rows[0];
    if (!s) return res.status(404).json({ success: false, error: "Không tìm thấy gói dịch vụ." });

    const [concepts] = await pool.query(
      `SELECT * FROM concepts WHERE service_id = ? ORDER BY created_at ASC`,
      [s.id]
    );

    return res.json({
      success: true,
      data: {
        id: s.id,
        slug: s.slug || s.id,
        name: s.name,
        description: s.description,
        duration: s.duration,
        basePrice: Number(s.base_price),
        includedRetouchCount: Number(s.included_retouch_count ?? 10),
        extraRetouchPrice: Number(s.extra_retouch_price ?? 50000),
        imageUrl: s.image_url,
        reviewCount: Number(s.review_count || 0),
        avgRating: s.avg_rating ? Number(s.avg_rating) : 0,
        createdAt: s.created_at,
        concepts: concepts.map((c) => ({
          id: c.id,
          slug: c.slug || c.id,
          serviceId: c.service_id,
          serviceSlug: s.slug || s.id,
          name: c.name,
          description: c.description,
          location: c.location,
          extraPrice: Number(c.extra_price),
          imageUrl: c.image_url,
          createdAt: c.created_at,
        })),
      },
    });
  } catch (error) {
    console.error("Lỗi getServiceById:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy chi tiết dịch vụ." });
  }
}

export async function createService(req, res) {
  try {
    const { name, description, duration, basePrice, imageUrl, includedRetouchCount, extraRetouchPrice } = req.body;
    if (!String(name || "").trim()) {
      return res.status(400).json({ success: false, error: "Tên dịch vụ không được để trống." });
    }
    if (Number(basePrice) < 0) {
      return res.status(400).json({ success: false, error: "Giá cơ bản không hợp lệ." });
    }

    const id = uuidv4();
    const cleanName = String(name).trim();
    const slug = await generateUniqueSlug(pool, "services", cleanName);
    await pool.query(
      `INSERT INTO services (id, slug, name, description, duration, base_price, included_retouch_count, extra_retouch_price, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        slug,
        cleanName,
        String(description || "").trim(),
        String(duration || "").trim(),
        Number(basePrice) || 0,
        Math.max(1, Number(includedRetouchCount) || 10),
        Math.max(0, Number(extraRetouchPrice) || 50000),
        imageUrl || null,
      ]
    );

    return res.status(201).json({
      success: true,
      message: `Thêm dịch vụ "${cleanName}" thành công!`,
      data: { id, slug },
    });
  } catch (error) {
    console.error("Lỗi createService:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tạo dịch vụ." });
  }
}

export async function updateService(req, res) {
  try {
    const { id } = req.params;
    const { name, description, duration, basePrice, imageUrl, includedRetouchCount, extraRetouchPrice } = req.body;

    const [oldRows] = await pool.query(`SELECT image_url FROM services WHERE id = ? LIMIT 1`, [id]);
    if (oldRows.length === 0) return res.status(404).json({ success: false, error: "Dịch vụ không tồn tại." });

    const cleanName = String(name || "").trim();
    const slug = await generateUniqueSlug(pool, "services", cleanName, id);
    await pool.query(
      `UPDATE services SET slug = ?, name = ?, description = ?, duration = ?, base_price = ?, included_retouch_count = ?, extra_retouch_price = ?, image_url = ? WHERE id = ?`,
      [
        slug,
        cleanName,
        String(description || "").trim(),
        String(duration || "").trim(),
        Number(basePrice) || 0,
        Math.max(1, Number(includedRetouchCount) || 10),
        Math.max(0, Number(extraRetouchPrice) || 50000),
        imageUrl || null,
        id,
      ]
    );

    if (oldRows[0].image_url && imageUrl && oldRows[0].image_url !== imageUrl) {
      await deleteUploadedFile(oldRows[0].image_url);
    }

    return res.json({ success: true, message: `Cập nhật dịch vụ "${String(name || "").trim()}"thành công!` });
  } catch (error) {
    console.error("Lỗi updateService:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật dịch vụ." });
  }
}

export async function deleteService(req, res) {
  try {
    const { id } = req.params;
    const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM bookings WHERE service_id = ?`, [id]);
    const bookingsCount = Number(countRows[0]?.cnt || 0);

    if (bookingsCount >0) {
      return res.status(400).json({
        success: false,
        error: `Không thể xóa: Dịch vụ này đang gắn với ${bookingsCount} đơn đặt lịch trong hệ thống.`,
      });
    }

    const [existing] = await pool.query(`SELECT image_url FROM services WHERE id = ? LIMIT 1`, [id]);
    await pool.query(`DELETE FROM services WHERE id = ?`, [id]);

    if (existing[0]?.image_url) await deleteUploadedFile(existing[0].image_url);

    return res.json({ success: true, message: "Đã xóa dịch vụ thành công." });
  } catch (error) {
    console.error("Lỗi deleteService:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi xóa dịch vụ." });
  }
}
