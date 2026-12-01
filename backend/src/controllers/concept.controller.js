/**
 * @file backend/src/controllers/concept.controller.js
 * @description RESTful API quản lý Concept chụp ảnh (Public + Admin CRUD).
 */

import { v4 as uuidv4 } from "uuid";
import { pool } from "../config/db.js";
import { deleteUploadedFile } from "../utils/fileStorage.js";
import { generateUniqueSlug } from "../utils/slug.js";

/**
 * GET /api/concepts
 */
export async function getConcepts(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT c.*, s.slug AS service_slug, s.name AS service_name, s.base_price AS service_base_price, s.duration AS service_duration
       FROM concepts c
       INNER JOIN services s ON s.id = c.service_id
       ORDER BY c.created_at DESC`
    );

    const data = rows.map((c) => ({
      id: c.id,
      slug: c.slug || c.id,
      serviceId: c.service_id,
      serviceSlug: c.service_slug || c.service_id,
      serviceName: c.service_name,
      serviceBasePrice: Number(c.service_base_price),
      serviceDuration: c.service_duration,
      name: c.name,
      description: c.description,
      location: c.location,
      extraPrice: Number(c.extra_price),
      imageUrl: c.image_url,
      createdAt: c.created_at,
    }));

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getConcepts:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy danh sách concept." });
  }
}

/**
 * GET /api/concepts/:id (Hỗ trợ tra cứu theo cả Friendly Slug lẫn UUID)
 */
export async function getConceptById(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT c.*, s.slug AS service_slug, s.name AS service_name, s.base_price AS service_base_price, s.duration AS service_duration, s.description AS service_description
       FROM concepts c
       INNER JOIN services s ON s.id = c.service_id
       WHERE c.slug = ? OR c.id = ? LIMIT 1`,
      [id, id]
    );

    const c = rows[0];
    if (!c) {
      return res.status(404).json({ success: false, error: "Không tìm thấy concept." });
    }

    // Lấy thêm các concept khác cùng dịch vụ
    const [relatedRows] = await pool.query(
      `SELECT * FROM concepts WHERE service_id = ? AND id <> ? ORDER BY created_at ASC`,
      [c.service_id, c.id]
    );

    return res.json({
      success: true,
      data: {
        id: c.id,
        slug: c.slug || c.id,
        serviceId: c.service_id,
        serviceSlug: c.service_slug || c.service_id,
        name: c.name,
        description: c.description,
        location: c.location,
        extraPrice: Number(c.extra_price),
        imageUrl: c.image_url,
        createdAt: c.created_at,
        service: {
          id: c.service_id,
          slug: c.service_slug || c.service_id,
          name: c.service_name,
          basePrice: Number(c.service_base_price),
          duration: c.service_duration,
          description: c.service_description,
        },
        relatedConcepts: relatedRows.map((r) => ({
          id: r.id,
          slug: r.slug || r.id,
          serviceId: r.service_id,
          serviceSlug: c.service_slug || c.service_id,
          name: r.name,
          description: r.description,
          location: r.location,
          extraPrice: Number(r.extra_price),
          imageUrl: r.image_url,
        })),
      },
    });
  } catch (error) {
    console.error("Lỗi getConceptById:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy chi tiết concept." });
  }
}

/**
 * POST /api/admin/concepts
 */
export async function createConcept(req, res) {
  try {
    const { serviceId, name, description, extraPrice, imageUrl, location } = req.body;
    if (!String(name || "").trim()) {
      return res.status(400).json({ success: false, error: "Tên concept không được để trống." });
    }
    if (!serviceId) {
      return res.status(400).json({ success: false, error: "Vui lòng chọn gói dịch vụ cha." });
    }
    if (!imageUrl) {
      return res.status(400).json({ success: false, error: "Vui lòng chọn hoặc tải ảnh mẫu concept." });
    }

    const id = uuidv4();
    const cleanName = String(name).trim();
    const slug = await generateUniqueSlug(pool, "concepts", cleanName);
    await pool.query(
      `INSERT INTO concepts (id, slug, service_id, name, description, location, extra_price, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        slug,
        serviceId,
        cleanName,
        String(description || "").trim(),
        location || "Bơ Studio & Ngoại cảnh",
        Number(extraPrice) || 0,
        imageUrl,
      ]
    );

    return res.status(201).json({
      success: true,
      message: `Thêm concept "${cleanName}" thành công!`,
      data: { id, slug },
    });
  } catch (error) {
    console.error("Lỗi createConcept:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tạo concept." });
  }
}

/**
 * PUT /api/admin/concepts/:id
 */
export async function updateConcept(req, res) {
  try {
    const { id } = req.params;
    const { serviceId, name, description, extraPrice, imageUrl, location } = req.body;

    const [oldRows] = await pool.query(`SELECT image_url, location FROM concepts WHERE id = ? LIMIT 1`, [id]);
    if (oldRows.length === 0) {
      return res.status(404).json({ success: false, error: "Concept không tồn tại." });
    }

    const cleanName = String(name || "").trim();
    const slug = await generateUniqueSlug(pool, "concepts", cleanName, id);
    await pool.query(
      `UPDATE concepts SET slug = ?, service_id = ?, name = ?, description = ?, location = ?, extra_price = ?, image_url = ? WHERE id = ?`,
      [
        slug,
        serviceId,
        cleanName,
        String(description || "").trim(),
        location || oldRows[0].location || "Bơ Studio & Ngoại cảnh",
        Number(extraPrice) || 0,
        imageUrl,
        id,
      ]
    );

    if (oldRows[0].image_url && imageUrl && oldRows[0].image_url !== imageUrl) {
      await deleteUploadedFile(oldRows[0].image_url);
    }

    return res.json({
      success: true,
      message: `Cập nhật concept "${String(name || "").trim()}"thành công!`,
    });
  } catch (error) {
    console.error("Lỗi updateConcept:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật concept." });
  }
}

/**
 * DELETE /api/admin/concepts/:id
 */
export async function deleteConcept(req, res) {
  try {
    const { id } = req.params;
    const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM bookings WHERE concept_id = ?`, [id]);
    const bookingsCount = Number(countRows[0]?.cnt || 0);

    if (bookingsCount >0) {
      return res.status(400).json({
        success: false,
        error: `Không thể xóa: Concept này đang được chọn trong ${bookingsCount} đơn đặt lịch.`,
      });
    }

    const [existing] = await pool.query(`SELECT image_url FROM concepts WHERE id = ? LIMIT 1`, [id]);
    await pool.query(`DELETE FROM concepts WHERE id = ?`, [id]);

    if (existing[0]?.image_url) {
      await deleteUploadedFile(existing[0].image_url);
    }

    return res.json({ success: true, message: "Đã xóa concept thành công." });
  } catch (error) {
    console.error("Lỗi deleteConcept:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi xóa concept." });
  }
}
