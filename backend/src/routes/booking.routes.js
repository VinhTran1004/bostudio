import { Router } from "express";
import {
  getBookedTimeSlots,
  createBooking,
  getMyBookings,
  cancelMyBooking,
  rescheduleMyBooking,
} from "../controllers/booking.controller.js";
import { verifyToken } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/booked-slots", getBookedTimeSlots);
router.post("/", verifyToken, createBooking);
router.get("/my", verifyToken, getMyBookings);
router.patch("/:id/cancel", verifyToken, cancelMyBooking);
router.patch("/:id/reschedule", verifyToken, rescheduleMyBooking);

export default router;
