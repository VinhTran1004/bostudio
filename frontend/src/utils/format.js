/**
 * @file frontend/src/utils/format.js
 * @description Tiện ích định dạng tiền tệ VNĐ và ngày tháng tiếng Việt.
 */

export function formatVND(amount) {
  const num = Number(amount) || 0;
  return `${Math.round(num).toLocaleString("vi-VN")} VNĐ`;
}

export function formatDate(date) {
  if (!date) return "";
  const d =
    typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? new Date(`${date}T00:00:00`)
      : new Date(date);
  if (isNaN(d.getTime())) return String(date);
  return d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function calculateDeposit(totalPrice) {
  return Math.round((Number(totalPrice) || 0) * 0.3);
}
