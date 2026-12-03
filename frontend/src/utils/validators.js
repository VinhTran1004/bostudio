/**
 * @file frontend/src/utils/validators.js
 * @description Bộ hàm kiểm tra ràng buộc nhập liệu ở Frontend (đồng bộ 100% với Backend).
 */

const FULL_NAME_REGEX = /^[\p{L}]+(?:\s[\p{L}]+)*$/u;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const VN_PHONE_REGEX = /^(0|\+84)(3|5|7|8|9)[0-9]{8}$/;

export function normalizeFullName(value) {
  return String(value || "")
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ");
}

export function normalizePhone(value) {
  return String(value || "")
    .replace(/[\s.-]+/g, "")
    .trim();
}

export function validateFullName(value) {
  const clean = normalizeFullName(value);
  if (!clean) return "Vui lòng nhập họ và tên.";
  if (clean.length < 2 || clean.length > 100) {
    return "Họ và tên phải có độ dài từ 2 đến 100 ký tự.";
  }
  if (!FULL_NAME_REGEX.test(clean)) {
    return "Họ và tên chỉ được chứa chữ cái và khoảng trắng, không chứa số hay ký tự đặc biệt.";
  }
  return "";
}

export function validateEmail(value) {
  const clean = String(value || "").toLowerCase().trim();
  if (!clean) return "Vui lòng nhập địa chỉ email.";
  if (clean.length > 254 || !EMAIL_REGEX.test(clean)) {
    return "Địa chỉ email không đúng định dạng (VD: email@gmail.com).";
  }
  return "";
}

export function validateVietnamPhone(value, { required = false } = {}) {
  const clean = normalizePhone(value);
  if (!clean) {
    return required ? "Vui lòng nhập số điện thoại." : "";
  }
  if (!VN_PHONE_REGEX.test(clean)) {
    return "Số điện thoại chưa đúng định dạng Việt Nam (VD: 0901234567).";
  }
  return "";
}

export function validateStrongPassword(password) {
  const s = typeof password === "string" ? password : "";
  if (!s) return "Vui lòng nhập mật khẩu.";
  if (/\s/.test(s)) return "Mật khẩu không được chứa khoảng trắng.";
  if (s.length < 8 || s.length > 128) {
    return "Mật khẩu phải có từ 8 đến 128 ký tự.";
  }
  if (!/[a-zA-Z]/.test(s) || !/[0-9]/.test(s)) {
    return "Mật khẩu phải bao gồm cả chữ cái và chữ số.";
  }
  return "";
}

export function validateLoginPassword(password) {
  const s = typeof password === "string" ? password : "";
  if (!s) return "Vui lòng nhập mật khẩu.";
  if (s.length > 128) return "Mật khẩu vượt quá độ dài cho phép.";
  return "";
}
