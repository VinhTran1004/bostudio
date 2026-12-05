import { Router } from "express";
import { verifyToken, requireAdmin } from "../middlewares/auth.middleware.js";
import { getDashboardStats } from "../controllers/dashboard.controller.js";
import { createService, updateService, deleteService } from "../controllers/service.controller.js";
import { createConcept, updateConcept, deleteConcept } from "../controllers/concept.controller.js";
import {
  createPhotographer,
  updatePhotographer,
  deletePhotographer,
  provisionPhotographerAccount,
  addPhotographerLeave,
  deletePhotographerLeave,
} from "../controllers/photographer.controller.js";
import {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} from "../controllers/customer.controller.js";
import {
  getAllBookingsAdmin,
  createBookingAdmin,
  confirmDeposit,
  confirmFullPayment,
  updateBookingStatus,
  changeBookingPhotographer,
  adminCancelBooking,
  reviewCancellationException,
  confirmRefundCompleted,
} from "../controllers/booking.controller.js";
import {
  getAllAlbumsAdmin,
  getAlbumDetailAdmin,
  addPhotosToAlbum,
  deletePhotoFromAlbum,
  updateAlbumStatus,
  uploadRetouchedPhoto,
  resolveAlbumRevision,
  finalizeAlbum,
} from "../controllers/album.controller.js";
import { getAuditLogsAdmin } from "../controllers/notification.controller.js";

const router = Router();

// Tất cả các tuyến đường /api/admin/* đều bắt buộc đăng nhập + quyền ADMIN
router.use(verifyToken, requireAdmin);

// Dashboard
router.get("/dashboard", getDashboardStats);

// Audit Logs (Nhật ký hoạt động tài chính & vận hành)
router.get("/audit-logs", getAuditLogsAdmin);

// Services CRUD
router.post("/services", createService);
router.put("/services/:id", updateService);
router.delete("/services/:id", deleteService);

// Concepts CRUD
router.post("/concepts", createConcept);
router.put("/concepts/:id", updateConcept);
router.delete("/concepts/:id", deleteConcept);

// Photographers CRUD & Leaves
router.post("/photographers", createPhotographer);
router.put("/photographers/:id", updatePhotographer);
router.delete("/photographers/:id", deletePhotographer);
router.post("/photographers/:id/account", provisionPhotographerAccount);
router.post("/photographers/leaves", addPhotographerLeave);
router.delete("/photographers/leaves/:leaveId", deletePhotographerLeave);

// Customers CRUD
router.get("/customers", getCustomers);
router.post("/customers", createCustomer);
router.put("/customers/:id", updateCustomer);
router.delete("/customers/:id", deleteCustomer);

// Bookings Management
router.get("/bookings", getAllBookingsAdmin);
router.post("/bookings", createBookingAdmin);
router.patch("/bookings/:id/confirm-deposit", confirmDeposit);
router.patch("/bookings/:id/confirm-full-payment", confirmFullPayment);
router.patch("/bookings/:id/status", updateBookingStatus);
router.patch("/bookings/:id/photographer", changeBookingPhotographer);
router.patch("/bookings/:id/admin-cancel", adminCancelBooking);
router.patch("/bookings/:id/review-cancellation", reviewCancellationException);
router.patch("/bookings/:id/confirm-refund", confirmRefundCompleted);

// Albums Management
router.get("/albums", getAllAlbumsAdmin);
router.get("/albums/:id", getAlbumDetailAdmin);
router.post("/albums/:id/photos", addPhotosToAlbum);
router.delete("/albums/:albumId/photos/:photoId", deletePhotoFromAlbum);
router.patch("/albums/:id/status", updateAlbumStatus);
router.patch("/albums/:albumId/photos/:photoId/retouch", uploadRetouchedPhoto);
router.post("/albums/:id/resolve-revision", resolveAlbumRevision);
router.post("/albums/:id/finalize", finalizeAlbum);

export default router;
