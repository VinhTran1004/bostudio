import { Router } from "express";
import {
  getBookedTimeSlots,
  createBooking,
  getMyBookings,
  getMyBookingCredits,
  cancelMyBooking,
  rescheduleMyBooking,
} from "../controllers/booking.controller.js";
import { verifyToken, requireCustomer } from "../middlewares/auth.middleware.js";
import { bookingRateLimiter } from "../middlewares/security.middleware.js";

const router = Router();

router.get("/booked-slots", getBookedTimeSlots);
router.post("/", verifyToken, requireCustomer, bookingRateLimiter, createBooking);
router.get("/my", verifyToken, getMyBookings);
router.get("/my-credits", verifyToken, getMyBookingCredits);
router.patch("/:id/cancel", verifyToken, cancelMyBooking);
router.patch("/:id/reschedule", verifyToken, rescheduleMyBooking);

export default router;
