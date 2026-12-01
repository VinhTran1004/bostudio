import { Router } from "express";
import {
  getCaptcha,
  login,
  googleAuth,
  register,
  forgotPassword,
  resetPassword,
  getMe,
  updateProfile,
  changePassword,
} from "../controllers/auth.controller.js";
import { verifyToken } from "../middlewares/auth.middleware.js";
import {
  authRateLimiter,
  passwordChangeRateLimiter,
  forgotPasswordRateLimiter,
  resetPasswordRateLimiter,
  createRateLimiter,
} from "../middlewares/security.middleware.js";

const captchaRateLimiter = createRateLimiter({
  keyPrefix: "captcha",
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: "Bạn yêu cầu đổi mã xác nhận quá nhiều lần. Vui lòng thử lại sau ít phút.",
});

const router = Router();

router.get("/captcha", captchaRateLimiter, getCaptcha);
router.post("/login", authRateLimiter, login);
router.post("/google", authRateLimiter, googleAuth);
router.post("/register", authRateLimiter, register);
router.post("/forgot-password", forgotPasswordRateLimiter, forgotPassword);
router.post("/reset-password", resetPasswordRateLimiter, resetPassword);
router.get("/me", verifyToken, getMe);
router.put("/profile", verifyToken, updateProfile);
router.put("/change-password", verifyToken, passwordChangeRateLimiter, changePassword);

export default router;
