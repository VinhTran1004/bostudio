/**
 * @file backend/src/config/db.js
 * @description Cấu hình kết nối MySQL bằng mysql2/promise Connection Pool.
 * Hỗ trợ Prepared Statements (?) chống SQL Injection và helper Transaction an toàn.
 */

import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

function buildSslOptions(sslMode = "") {
  const caCert = process.env.DB_SSL_CA?.trim() || undefined;
  const explicitlyDisableVerify = String(process.env.DB_SSL_REJECT_UNAUTHORIZED || "").toLowerCase() === "false";
  const strictVerify = !explicitlyDisableVerify && (Boolean(caCert) || sslMode === "VERIFY_CA" || sslMode === "VERIFY_IDENTITY");
  return {
    ...(caCert ? { ca: caCert } : {}),
    rejectUnauthorized: strictVerify,
  };
}

function getPoolConfig() {
  const forceSsl =
    String(process.env.DB_SSL || "").toLowerCase() === "true" ||
    String(process.env.DB_SSL || "") === "1";

  if (process.env.DATABASE_URL) {
    try {
      const parsed = new URL(process.env.DATABASE_URL);
      const rawSslParam = parsed.searchParams.get("ssl") || "";
      const sslMode = (parsed.searchParams.get("ssl-mode") || rawSslParam).toUpperCase();
      const isJsonSsl = rawSslParam.trim().startsWith("{");
      const useSsl =
        forceSsl ||
        isJsonSsl ||
        sslMode === "REQUIRED" ||
        sslMode === "TRUE" ||
        sslMode === "VERIFY_CA" ||
        sslMode === "VERIFY_IDENTITY";
      let sslOptions = useSsl ? buildSslOptions(sslMode) : undefined;
      if (isJsonSsl) {
        try {
          const jsonSsl = JSON.parse(rawSslParam);
          sslOptions = { ...sslOptions, ...jsonSsl };
        } catch {
          // Giữ nguyên sslOptions mặc định nếu JSON không hợp lệ
        }
      }
      return {
        host: parsed.hostname || "localhost",
        port: Number(parsed.port) || 3306,
        user: decodeURIComponent(parsed.username || "root"),
        password: decodeURIComponent(parsed.password || ""),
        database: parsed.pathname.replace(/^\//, "") || "bo_studio_db",
        ...(sslOptions ? { ssl: sslOptions } : {}),
      };
    } catch {
      // Fallback sang các biến DB_* riêng lẻ
    }
  }

  return {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "bo_studio_db",
    ...(forceSsl ? { ssl: buildSslOptions() } : {}),
  };
}

const config = getPoolConfig();
const isCloudDb = Boolean(process.env.VERCEL || process.env.DATABASE_URL);
const defaultConnLimit = isCloudDb ? 2 : 10;
const connectionLimit = Number(process.env.DB_CONNECTION_LIMIT) || defaultConnLimit;

export const pool = mysql.createPool({
  ...config,
  waitForConnections: true,
  connectionLimit,
  maxIdle: isCloudDb ? 1 : connectionLimit,
  idleTimeout: isCloudDb ? 10_000 : 60_000, // Tự đóng kết nối nhàn rỗi sau 10s trên Cloud DB (Filess.io giới hạn 5 kết nối)
  queueLimit: 0,
  timezone: "+07:00",        // Đồng bộ múi giờ Việt Nam cho driver mysql2
  decimalNumbers: true,      // Trả về số thay vì chuỗi cho cột DECIMAL
  dateStrings: ["DATE"],     // Giữ nguyên chuỗi YYYY-MM-DD cho cột DATE, tránh lệch múi giờ
});

// Đồng bộ @@session.time_zone = '+07:00' trên mọi kết nối MySQL (bắt buộc cho NOW()/CURDATE() trên Cloud DB UTC)
pool.on("connection", (conn) => {
  conn.query("SET time_zone = '+07:00'", (err) => {
    if (err) {
      console.warn("[DB Timezone Notice] Không thể đặt SET time_zone = '+07:00':", err.message);
    }
  });
});

/**
 * Helper thực thi nhiều câu SQL trong một Transaction an toàn
 */
export async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Khóa tuần tự theo ngày chụp bằng MySQL GET_LOCK trước khi mở Transaction:
 * Đảm bảo chống tuyệt đối Race Condition / Double Booking cho cả lịch thợ ảnh lẫn công suất phòng Studio,
 * tương thích đồng thời trên cả MySQL 8.x và MariaDB (XAMPP).
 */
export async function withScheduleLock(bookingDate, callback) {
  const dateKey = String(bookingDate || "global").slice(0, 10);
  const lockName = `bo_sched_${dateKey}`;
  const connection = await pool.getConnection();
  let lockAcquired = false;

  try {
    const [lockRows] = await connection.query(`SELECT GET_LOCK(?, 10) AS locked`, [lockName]);
    lockAcquired = Number(lockRows?.[0]?.locked) === 1;
    if (!lockAcquired) {
      const busyErr = new Error(
        "Hệ thống đang xử lý lượt đặt lịch khác cùng thời điểm. Vui lòng thử lại sau giây lát."
      );
      busyErr.code = "SCHEDULE_LOCK_TIMEOUT";
      throw busyErr;
    }

    await connection.beginTransaction();
    try {
      const result = await callback(connection);
      await connection.commit();
      return result;
    } catch (txErr) {
      await connection.rollback();
      throw txErr;
    }
  } finally {
    if (lockAcquired) {
      try {
        await connection.query(`SELECT RELEASE_LOCK(?)`, [lockName]);
      } catch {
        // Bỏ qua nếu kết nối đã bị đóng
      }
    }
    connection.release();
  }
}

export default pool;
