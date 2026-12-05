/**
 * @file backend/src/utils/slug.js
 * @description Sinh đường dẫn thân thiện (Friendly Slug) không dấu tiếng Việt và đảm bảo tính duy nhất trong bảng MySQL.
 */

const TABLE_PK_MAP = {
  goi_dich_vu: "ma_goi_dich_vu",
  chu_de_chup: "ma_chu_de_chup",
  nhiep_anh_gia: "ma_nhiep_anh_gia",
};

export function toVietnameseSlug(text) {
  const normalized = String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);

  return normalized || "bo-studio";
}

export async function generateUniqueSlug(dbPool, tableName, text, excludeId = null, pkColOverride = null) {
  const pkCol = pkColOverride || TABLE_PK_MAP[tableName];
  if (!pkCol) {
    throw new Error(`Bảng không được hỗ trợ sinh slug: ${tableName}`);
  }
  const baseSlug = toVietnameseSlug(text);
  let candidate = baseSlug;
  let suffix = 2;

  while (true) {
    const [rows] = excludeId
      ? await dbPool.query(
          `SELECT \`${pkCol}\` FROM \`${tableName}\` WHERE duong_dan = ? AND \`${pkCol}\` <> ? LIMIT 1`,
          [candidate, excludeId]
        )
      : await dbPool.query(`SELECT \`${pkCol}\` FROM \`${tableName}\` WHERE duong_dan = ? LIMIT 1`, [candidate]);

    if (rows.length === 0) return candidate;
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
}
