/**
 * @file backend/database/initDb.js
 * @description Khởi tạo 11 bảng từ schema.sql vào MySQL Cloud (Aiven / Render / Local)
 * mà không cần cài MySQL Workbench hay phpMyAdmin.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "../src/config/db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function initSchema() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const rawSql = fs.readFileSync(schemaPath, "utf8");

  // Loại bỏ dòng comment (-- ...) và lệnh CREATE DATABASE / USE để tương thích defaultdb trên Aiven
  const cleanedSql = rawSql
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("--")) return false;
      if (/^CREATE\s+DATABASE\b/i.test(trimmed)) return false;
      if (/^USE\s+/i.test(trimmed)) return false;
      return true;
    })
    .join("\n");

  const statements = cleanedSql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);

  console.log(`--- Đang khởi tạo ${statements.length} bảng từ schema.sql ---`);
  for (const stmt of statements) {
    await pool.query(stmt);
  }
  console.log("--- Khởi tạo 11 bảng thành công! ---");
}

initSchema()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Lỗi khởi tạo schema MySQL:", err);
    process.exit(1);
  });
