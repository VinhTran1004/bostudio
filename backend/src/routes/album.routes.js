import { Router } from "express";
import {
  getMyAlbums,
  getMyAlbumDetail,
  getProtectedPhotoFile,
  updatePhotoSelection,
  submitPhotoSelection,
  approveAlbum,
  requestAlbumRevision,
  downloadAlbumZip,
} from "../controllers/album.controller.js";
import { verifyToken } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/albums/my", verifyToken, getMyAlbums);
router.get("/albums/:id", verifyToken, getMyAlbumDetail);
router.get("/photos/:id/file", getProtectedPhotoFile); // Xác thực Signed Media Token 15 phút hoặc JWT qua Header/?token=
router.patch("/photos/:id/selection", verifyToken, updatePhotoSelection);
router.post("/albums/:id/submit", verifyToken, submitPhotoSelection);
router.post("/albums/:id/approve", verifyToken, approveAlbum);
router.post("/albums/:id/request-revision", verifyToken, requestAlbumRevision);
router.get("/albums/:id/download", verifyToken, downloadAlbumZip);

export default router;
