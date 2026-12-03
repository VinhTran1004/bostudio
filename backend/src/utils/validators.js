/**
 * @file backend/src/utils/validators.js
 * @description Bộ hàm kiểm tra & chuẩn hóa dữ liệu đầu vào dùng chung cho Backend.
 */

const FULL_NAME_REGEX = /^[\p{L}]+(?:\s[\p{L}]+)*$/u;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const VN_PHONE_REGEX = /^(0|\+84)(3|5|7|8|9)[0-9]{8}$/;

/**
 * Chuẩn hóa và kiểm tra Họ và tên:
 * - Bắt buộc 2–100 ký tự
 * - Chỉ gồm chữ cái tiếng Việt/Latin và khoảng trắng (không chứa chữ số hay ký tự đặc biệt)
 */
export function validateFullName(value) {
  const clean = String(value || "")
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ");

  if (!clean) {
    return { valid: false, value: clean, error: "Vui lòng nhập họ và tên." };
  }
  if (clean.length < 2 || clean.length > 100) {
    return {
      valid: false,
      value: clean,
      error: "Họ và tên phải có độ dài từ 2 đến 100 ký tự.",
    };
  }
  if (!FULL_NAME_REGEX.test(clean)) {
    return {
      valid: false,
      value: clean,
      error: "Họ và tên chỉ được chứa chữ cái và khoảng trắng, không được chứa chữ số hoặc ký tự đặc biệt.",
    };
  }
  return { valid: true, value: clean, error: null };
}

/**
 * Chuẩn hóa và kiểm tra Email
 */
export function validateEmail(value) {
  const clean = String(value || "").toLowerCase().trim();
  if (!clean) {
    return { valid: false, value: clean, error: "Vui lòng nhập địa chỉ email." };
  }
  if (clean.length > 254 || !EMAIL_REGEX.test(clean)) {
    return {
      valid: false,
      value: clean,
      error: "Địa chỉ email không đúng định dạng (VD: email@gmail.com).",
    };
  }
  return { valid: true, value: clean, error: null };
}

/**
 * Chuẩn hóa và kiểm tra Số điện thoại Việt Nam (03, 05, 07, 08, 09 hoặc +84...)
 * @param {string} value
 * @param {{ required?: boolean }} options
 */
export function validateVietnamPhone(value, { required = false } = {}) {
  const clean = String(value || "")
    .replace(/[\s.-]+/g, "")
    .trim();

  if (!clean) {
    if (required) {
      return { valid: false, value: "", error: "Vui lòng nhập số điện thoại." };
    }
    return { valid: true, value: null, error: null };
  }

  if (!VN_PHONE_REGEX.test(clean)) {
    return {
      valid: false,
      value: clean,
      error: "Số điện thoại không đúng định dạng Việt Nam (10 số, bắt đầu bằng 03, 05, 07, 08, 09 hoặc +84).",
    };
  }
  return { valid: true, value: clean, error: null };
}

/**
 * Kiểm tra độ mạnh mật khẩu khi đăng ký / đổi mật khẩu:
 * - Từ 8 đến 128 ký tự
 * - Không chứa khoảng trắng
 * - Có ít nhất 1 chữ cái và 1 chữ số
 */
export function validateStrongPassword(password) {
  const s = typeof password === "string" ? password : "";
  if (!s) {
    return { valid: false, error: "Vui lòng nhập mật khẩu." };
  }
  if (/\s/.test(s)) {
    return { valid: false, error: "Mật khẩu không được chứa khoảng trắng." };
  }
  if (s.length < 8 || s.length > 128) {
    return { valid: false, error: "Mật khẩu phải có từ 8 đến 128 ký tự." };
  }
  if (!/[a-zA-Z]/.test(s) || !/[0-9]/.test(s)) {
    return {
      valid: false,
      error: "Mật khẩu phải bao gồm cả chữ cái và chữ số.",
    };
  }
  return { valid: true, error: null };
}
