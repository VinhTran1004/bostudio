/**
 * @file backend/src/utils/captcha.js
 * @description Bộ sinh & xác thực Adaptive SVG CAPTCHA nội bộ (100% offline, không cần API key bên ngoài).
 * - Mã 5 ký tự rõ ràng (bỏ 0/O/1/I/l), dùng 1 lần (chống replay), hết hạn sau 3 phút.
 * - Theo dõi số lần đăng nhập sai theo (IP + Email) trong 15 phút để tự động bật CAPTCHA từ lần sai thứ 3.
 */

import crypto from "crypto";

const CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CAPTCHA_TTL_MS = 3 * 60 * 1000; // 3 phút
const FAILURE_WINDOW_MS = 15 * 60 * 1000; // 15 phút
export const LOGIN_CAPTCHA_THRESHOLD = 3;

const captchaStore = new Map(); // captchaId -> { answerHash, expiresAt }
const loginFailureStore = new Map(); // `${ip}:${email}` -> { count, resetAt }

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [id, entry] of captchaStore.entries()) {
    if (entry.expiresAt <= now) captchaStore.delete(id);
  }
  for (const [key, entry] of loginFailureStore.entries()) {
    if (entry.resetAt <= now) loginFailureStore.delete(key);
  }
}, 5 * 60 * 1000);
cleanupTimer.unref?.();

function hashAnswer(captchaId, answer) {
  return crypto
    .createHash("sha256")
    .update(`${captchaId}:${String(answer || "").trim().toUpperCase()}`)
    .digest("hex");
}

function randomInt(min, max) {
  return crypto.randomInt(min, max + 1);
}

function renderCaptchaSvg(code) {
  const width = 168;
  const height = 52;
  const palette = ["#3E5C3B", "#1E231D", "#B85C43", "#2F462D", "#5B6E52"];

  // Đường nhiễu cong mềm
  const lines = Array.from({ length: 4 }, () => {
    const x1 = randomInt(4, 30);
    const y1 = randomInt(8, height - 8);
    const cx = randomInt(50, width - 50);
    const cy = randomInt(4, height - 4);
    const x2 = randomInt(width - 30, width - 4);
    const y2 = randomInt(8, height - 8);
    const stroke = palette[randomInt(0, palette.length - 1)];
    return `<path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-opacity="0.28" stroke-width="1.5" />`;
  }).join("");

  // Chấm nhiễu nền
  const dots = Array.from({ length: 18 }, () => {
    const cx = randomInt(6, width - 6);
    const cy = randomInt(6, height - 6);
    const r = (randomInt(8, 18) / 10).toFixed(1);
    const fill = palette[randomInt(0, palette.length - 1)];
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" fill-opacity="0.25" />`;
  }).join("");

  // 5 ký tự xoay nhẹ & dịch chuyển tọa độ
  const letters = code
    .split("")
    .map((ch, idx) => {
      const x = 22 + idx * 28 + randomInt(-3, 3);
      const y = 34 + randomInt(-4, 4);
      const rotate = randomInt(-18, 18);
      const fill = palette[randomInt(0, palette.length - 1)];
      return `<text x="${x}" y="${y}" fill="${fill}" font-family="Georgia, serif" font-size="25" font-weight="700" transform="rotate(${rotate} ${x} ${y})">${ch}</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="100%" height="100%" rx="12" fill="#FAF9F5" />
    ${lines}
    ${dots}
    ${letters}
  </svg>`;
}

/**
 * Tạo challenge CAPTCHA mới (dùng 1 lần, hạn 3 phút)
 */
export function createCaptchaChallenge() {
  let code = "";
  for (let i = 0; i < 5; i += 1) {
    code += CHARS[crypto.randomInt(0, CHARS.length)];
  }
  const captchaId = crypto.randomBytes(16).toString("hex");
  captchaStore.set(captchaId, {
    answerHash: hashAnswer(captchaId, code),
    expiresAt: Date.now() + CAPTCHA_TTL_MS,
  });

  return {
    captchaId,
    svg: renderCaptchaSvg(code),
    expiresInSeconds: Math.floor(CAPTCHA_TTL_MS / 1000),
  };
}

/**
 * Xác thực CAPTCHA (luôn hủy ngay sau 1 lần kiểm tra để chống phát lại)
 */
export function verifyCaptchaChallenge(captchaId, userInput) {
  if (!captchaId || !userInput) return false;
  const entry = captchaStore.get(String(captchaId));
  captchaStore.delete(String(captchaId)); // One-time use

  if (!entry || entry.expiresAt <= Date.now()) return false;
  const providedHash = hashAnswer(String(captchaId), userInput);
  const bufA = Buffer.from(providedHash);
  const bufB = Buffer.from(entry.answerHash);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getFailureKey(ip, email) {
  return `${String(ip || "unknown")}:${String(email || "").toLowerCase().trim()}`;
}

export function getLoginFailureCount(ip, email) {
  const key = getFailureKey(ip, email);
  const entry = loginFailureStore.get(key);
  if (!entry || entry.resetAt <= Date.now()) {
    loginFailureStore.delete(key);
    return 0;
  }
  return entry.count;
}

export function isLoginCaptchaRequired(ip, email) {
  return getLoginFailureCount(ip, email) >= LOGIN_CAPTCHA_THRESHOLD;
}

export function recordLoginFailure(ip, email) {
  const key = getFailureKey(ip, email);
  const now = Date.now();
  let entry = loginFailureStore.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + FAILURE_WINDOW_MS };
    loginFailureStore.set(key, entry);
  }
  entry.count += 1;
  return entry.count;
}

export function clearLoginFailures(ip, email) {
  loginFailureStore.delete(getFailureKey(ip, email));
}
