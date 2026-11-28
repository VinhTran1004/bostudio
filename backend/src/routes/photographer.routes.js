import { Router } from "express";
import { verifyToken, requirePhotographer } from "../middlewares/auth.middleware.js";
import {
  ensurePhotographerOwnsAlbum,
  getMyAssignedBookings,
  updateMyBookingProgress,
  getMyAssignedAlbums,
  getMyLeaves,
  addMyLeave,
  deleteMyLeave,
  getMyProfileAndReviews,
  updateMyBio,
} from "../controllers/photographerPortal.controller.js";
import {
  getAlbumDetailAdmin,
  addPhotosToAlbum,
  deletePhotoFromAlbum,
  updateAlbumStatus,
  uploadRetouchedPhoto,
  resolveAlbumRevision,
} from "../controllers/album.controller.js";

const router = Router();

// Tất cả các tuyến đường /api/photographer/* đều bắt buộc đăng nhập + vai trò PHOTOGRAPHER + liên kết hồ sơ
router.use(verifyToken, requirePhotographer);

// Lịch chụp cá nhân & Cập nhật tiến độ chụp (KHÔNG có duyệt cọc / quyết toán / hủy đơn / đổi thợ)
router.get("/bookings", getMyAssignedBookings);
router.patch("/bookings/:id/status", updateMyBookingProgress);

// Album thuộc các ca chụp của chính mình (Chặn IDOR qua ensurePhotographerOwnsAlbum, KHÔNG có finalize)
router.get("/albums", getMyAssignedAlbums);
router.get("/albums/:id", ensurePhotographerOwnsAlbum, getAlbumDetailAdmin);
router.post("/albums/:id/photos", ensurePhotographerOwnsAlbum, addPhotosToAlbum);
router.patch("/albums/:id/status", ensurePhotographerOwnsAlbum, updateAlbumStatus);
router.delete("/albums/:albumId/photos/:photoId", ensurePhotographerOwnsAlbum, deletePhotoFromAlbum);
router.patch("/albums/:albumId/photos/:photoId/retouch", ensurePhotographerOwnsAlbum, uploadRetouchedPhoto);
router.post("/albums/:id/resolve-revision", ensurePhotographerOwnsAlbum, resolveAlbumRevision);

// Lịch nghỉ phép cá nhân
router.get("/leaves", getMyLeaves);
router.post("/leaves", addMyLeave);
router.delete("/leaves/:leaveId", deleteMyLeave);

// Hồ sơ & Đánh giá 5 sao của bản thân
router.get("/profile", getMyProfileAndReviews);
router.put("/profile", updateMyBio);

export default router;
