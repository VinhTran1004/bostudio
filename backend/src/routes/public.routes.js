import { Router } from "express";
import { getServices, getServiceById } from "../controllers/service.controller.js";
import { getConcepts, getConceptById } from "../controllers/concept.controller.js";
import { getPhotographers, getPhotographerLeaves } from "../controllers/photographer.controller.js";
import { getPublicReviews } from "../controllers/review.controller.js";
import { submitConsultation } from "../controllers/consultation.controller.js";
import { consultationRateLimiter } from "../middlewares/security.middleware.js";
import { optionalAuth } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/services", getServices);
router.get("/services/:id", getServiceById);

router.get("/concepts", getConcepts);
router.get("/concepts/:id", getConceptById);

router.get("/photographers", getPhotographers);
router.get("/photographers/leaves", optionalAuth, getPhotographerLeaves);

router.get("/reviews", getPublicReviews);
router.post("/consultations", consultationRateLimiter, submitConsultation);

export default router;
