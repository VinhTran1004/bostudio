import { useEffect, useState, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";
import axiosClient, { TOKEN_KEY } from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import { useToast } from "../../context/ToastContext";
import {
  Upload,
  Send,
  CheckCircle2,
  MessageSquare,
  ArrowLeft,
  Sparkles,
  Download,
  Loader2,
  Check,
  Eye,
  X,
  Trash2,
  BadgeCheck,
  AlertTriangle,
  RefreshCw,
  Clock,
  Images,
  CloudUpload,
  User,
  Phone,
  Camera,
} from "lucide-react";

const ALBUM_STATUS_BADGE = {
  HOAN_THANH: {
    label: "Đã bàn giao hoàn tất",
    cls: "bg-emerald-100 text-emerald-900 border-emerald-200",
    Icon: CheckCircle2,
  },
  DANG_RETOUCH: {
    label: "Đang hậu kỳ",
    cls: "bg-[#E5E8CE] text-[#263825] border-[#789575]/40",
    Icon: Clock,
  },
  CHO_KHACH_DUYET: {
    label: "Chờ khách duyệt",
    cls: "bg-amber-100 text-amber-900 border-amber-200",
    Icon: Sparkles,
  },
};

export default function AdminAlbumDetailPage({ portalMode = "admin" }) {
  const toast = useToast();
  const isPhotographerPortal = portalMode === "photographer";
  const apiPrefix = isPhotographerPortal ? "/api/photographer/albums" : "/api/admin/albums";
  const backPath = isPhotographerPortal ? "/photographer/albums" : "/admin/albums";

  const { id } = useParams();
  const [album, setAlbum] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState("");
  const [uploadProgressPercent, setUploadProgressPercent] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploadingFinalForPhotoId, setUploadingFinalForPhotoId] = useState(null);
  const [confirmFullPayChecked, setConfirmFullPayChecked] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Khay xem trước trước khi gửi loạt ảnh gốc (Chống gửi nhầm)
  const [pendingBatchFiles, setPendingBatchFiles] = useState([]); // [{ file, previewUrl }]

  // Khay so sánh Trước / Sau trước khi gửi ảnh retouch / sửa lại (Chống gửi nhầm)
  const [pendingSingleRetouch, setPendingSingleRetouch] = useState(null); // { photo, file, previewUrl }

  const multiFileInputRef = useRef(null);
  const singleFinalInputRef = useRef(null);
  const blobUrlsRef = useRef(new Set());

  // Thu hồi toàn bộ blob: URL còn tồn tại khi rời trang để chống rò rỉ bộ nhớ (HIGH-09)
  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  // Đóng Lightbox bằng phím Escape
  useEffect(() => {
    if (!previewUrl) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setPreviewUrl(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewUrl]);

  const authToken = localStorage.getItem(TOKEN_KEY) || "";
  const effectiveMediaToken = album?.mediaToken || authToken;
  const withToken = (url) => {
    if (!url) return "";
    if (!url.startsWith("/api/photos/")) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}token=${encodeURIComponent(effectiveMediaToken)}`;
  };

  const fetchAlbum = useCallback(async () => {
    try {
      const res = await axiosClient.get(`${apiPrefix}/${id}`);
      setAlbum(res.data?.data || null);
    } catch {
      setAlbum(null);
    } finally {
      setLoading(false);
    }
  }, [apiPrefix, id]);

  useEffect(() => {
    fetchAlbum();
  }, [fetchAlbum]);

  const stageBatchFiles = (fileList) => {
    const validFiles = Array.from(fileList || []).filter((file) =>
      file.type.startsWith("image/")
    );
    if (validFiles.length === 0) return;
    const staged = validFiles.map((file) => {
      const url = URL.createObjectURL(file);
      blobUrlsRef.current.add(url);
      return { file, previewUrl: url };
    });
    setPendingBatchFiles(staged);
  };

  // 1a. Khi Admin chọn loạt ảnh gốc -> Mở khung Xem Trước thay vì upload ngay
  const handleSelectMultipleFiles = (e) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    stageBatchFiles(fileList);
    if (multiFileInputRef.current) multiFileInputRef.current.value = "";
  };

  const handleDropFiles = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (isUploading) return;
    if (e.dataTransfer?.files?.length) {
      stageBatchFiles(e.dataTransfer.files);
    }
  };

  const handleRemoveStagedBatchItem = (index) => {
    setPendingBatchFiles((prev) => {
      const target = prev[index];
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        blobUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleCloseBatchPreview = () => {
    pendingBatchFiles.forEach((item) => {
      URL.revokeObjectURL(item.previewUrl);
      blobUrlsRef.current.delete(item.previewUrl);
    });
    setPendingBatchFiles([]);
  };

  // 1b. Admin xác nhận tải loạt ảnh gốc đã kiểm tra lên Server
  const handleConfirmBatchUpload = async () => {
    if (pendingBatchFiles.length === 0) return;
    const files = pendingBatchFiles.map((item) => item.file);
    handleCloseBatchPreview();

    const BATCH_SIZE = 5;
    const totalBatches = Math.ceil(files.length / BATCH_SIZE);

    setIsUploading(true);
    setUploadProgressPercent(0);
    let totalUploaded = 0;

    try {
      for (let b = 0; b < totalBatches; b++) {
        const batchFiles = files.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE);
        setUploadProgressText(
          `Đang tải đợt ${b + 1}/${totalBatches} (${batchFiles.length} ảnh)...`
        );

        const formData = new FormData();
        batchFiles.forEach((f) => formData.append("files", f));
        formData.append("applyWatermark", "true");

        const uploadRes = await axiosClient.post("/api/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        await axiosClient.post(`${apiPrefix}/${album.id}/photos`, {
          photosData: uploadRes.data.items || uploadRes.data.urls,
        });

        totalUploaded += batchFiles.length;
        setUploadProgressPercent(Math.round((totalUploaded / files.length) * 100));
      }
      await fetchAlbum();
      toast.success(`Đã tải lên và đóng dấu watermark thành công ${totalUploaded} ảnh!`);
    } catch (err) {
      toast.error(err?.response?.data?.error || "Lỗi tải ảnh.");
    } finally {
      setIsUploading(false);
      setUploadProgressText("");
    }
  };

  const handleSetRetouchStatus = async () => {
    try {
      await axiosClient.patch(`${apiPrefix}/${album.id}/status`, {
        status: "DANG_RETOUCH",
      });
      toast.success("Đã chuyển album sang trạng thái đang hậu kỳ.");
      await fetchAlbum();
    } catch (err) {
      toast.error(
        err?.response?.data?.error || "Không thể chuyển sang trạng thái hậu kỳ."
      );
    }
  };

  // 2a. Khi Admin chọn file ảnh Retouch / Sửa mới -> Mở Modal So Sánh Trước / Sau
  const handleSelectSingleFinalFile = (e) => {
    const file = e.target.files?.[0];
    if (!file || !uploadingFinalForPhotoId || !album) return;
    const targetPhoto = album.photos.find((p) => p.id === uploadingFinalForPhotoId);
    if (!targetPhoto) return;

    if (pendingSingleRetouch?.previewUrl) {
      URL.revokeObjectURL(pendingSingleRetouch.previewUrl);
      blobUrlsRef.current.delete(pendingSingleRetouch.previewUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    blobUrlsRef.current.add(nextUrl);
    setPendingSingleRetouch({
      photo: targetPhoto,
      file,
      previewUrl: nextUrl,
    });
    if (singleFinalInputRef.current) singleFinalInputRef.current.value = "";
  };

  const handleCancelSingleRetouch = () => {
    if (pendingSingleRetouch?.previewUrl) {
      URL.revokeObjectURL(pendingSingleRetouch.previewUrl);
      blobUrlsRef.current.delete(pendingSingleRetouch.previewUrl);
    }
    setPendingSingleRetouch(null);
    setUploadingFinalForPhotoId(null);
  };

  // 2b. Admin xác nhận gửi ảnh Retouch / Bản sửa mới sau khi đã đối chiếu Trước / Sau
  const handleConfirmSingleRetouchUpload = async () => {
    if (!pendingSingleRetouch) return;
    const { photo, file, previewUrl: objUrl } = pendingSingleRetouch;

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("applyWatermark", "true");

      const upRes = await axiosClient.post("/api/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const item = upRes.data?.items?.[0];
      const res = await axiosClient.patch(
        `${apiPrefix}/${album.id}/photos/${photo.id}/retouch`,
        {
          finalUrl: item?.cleanUrl || upRes.data.url,
          watermarkPreviewUrl: item?.watermarkUrl || undefined,
        }
      );
      URL.revokeObjectURL(objUrl);
      blobUrlsRef.current.delete(objUrl);
      setPendingSingleRetouch(null);
      setUploadingFinalForPhotoId(null);
      await fetchAlbum();
      toast.success(
        res.data?.message || "Đã cập nhật bản chỉnh sửa mới thành công!"
      );
    } catch (err) {
      toast.error(err?.response?.data?.error || "Lỗi cập nhật ảnh chỉnh sửa.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Bàn giao trọn bộ album 1 chạm ngay trên Banner đầu trang
  const handleFinalizeAll = async (withFullPaymentConfirm = false) => {
    const paidSoFar = Number(album.booking.paidAmount ?? album.booking.depositAmount ?? 0);
    const remaining = Number(
      album.booking.remainingAmount ?? Math.max(0, (album.booking.totalPrice || 0) - paidSoFar)
    );
    const msg = withFullPaymentConfirm
      ? `Xác nhận đã thu đủ ${formatVND(remaining)} còn lại và BÀN GIAO trọn bộ album không watermark cho khách ngay bây giờ?`
      : "Xác nhận hoàn tất bàn giao album này? Khách hàng sẽ được tải toàn bộ ảnh HQ không watermark!";
    if (!confirm(msg)) return;

    setIsSubmitting(true);
    try {
      await axiosClient.post(`/api/admin/albums/${album.id}/finalize`, {
        confirmFullPayment: withFullPaymentConfirm,
      });
      setConfirmFullPayChecked(false);
      await fetchAlbum();
      toast.success("Đã hoàn tất bàn giao toàn bộ album cho khách hàng!");
    } catch (err) {
      toast.error(err?.response?.data?.error || "Không thể bàn giao album.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePhoto = async (photoId) => {
    if (!confirm("Bạn có chắc muốn xóa bức ảnh này khỏi album?")) return;
    try {
      await axiosClient.delete(`${apiPrefix}/${album.id}/photos/${photoId}`);
      toast.success("Đã xóa bức ảnh khỏi album.");
      await fetchAlbum();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Không thể xóa bức ảnh này.");
    }
  };

  const handleDownloadZip = async () => {
    try {
      const res = await axiosClient.get(`/api/albums/${album.id}/download`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(
        new Blob([res.data], { type: "application/zip" })
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `BoStudio_${album.id.slice(0, 8)}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      let errMsg = "Không thể tải tệp ZIP.";
      if (err?.response?.data instanceof Blob) {
        try {
          const parsed = JSON.parse(await err.response.data.text());
          if (parsed?.error) errMsg = parsed.error;
        } catch {
          // Bỏ qua nếu không phải JSON
        }
      } else if (err?.response?.data?.error) {
        errMsg = err.response.data.error;
      }
      alert(errMsg);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse" aria-label="Đang tải chi tiết album">
        <div className="h-8 w-44 rounded-xl bg-[#E5E8CE]/70" />
        <div className="h-10 w-80 rounded-xl bg-[#E5E8CE]/70" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-24 rounded-2xl bg-white border border-[#D9DFC8]" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-white border border-[#D9DFC8]" />
      </div>
    );
  }

  if (!album) {
    return (
      <div className="bg-white rounded-2xl border border-[#D9DFC8] py-16 px-6 text-center space-y-4">
        <p className="text-base font-bold text-red-700">Không tìm thấy album.</p>
        <Link
          to={backPath}
          className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#E5E8CE] text-[#263825] font-semibold text-sm hover:bg-[#D9DFC8] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Quay lại danh sách album
        </Link>
      </div>
    );
  }

  const selectedPhotos = [...album.photos.filter((p) => p.isSelected)].sort(
    (a, b) => Number(Boolean(b.needsRevision)) - Number(Boolean(a.needsRevision))
  );
  const revisionPhotosCount = selectedPhotos.filter((p) => p.needsRevision).length;
  const retouchedCount = selectedPhotos.filter((p) => p.hasFinal).length;
  const paidAmount = Number(album.booking.paidAmount ?? album.booking.depositAmount ?? 0);
  const remainingAmount = Number(
    album.booking.remainingAmount ?? Math.max(0, (album.booking.totalPrice || 0) - paidAmount)
  );
  const isFastTrackOriginalApproved = album.customerApproved && selectedPhotos.length === 0;
  const statusBadge = ALBUM_STATUS_BADGE[album.status] || ALBUM_STATUS_BADGE.CHO_KHACH_DUYET;
  const StatusBadgeIcon = statusBadge.Icon;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Breadcrumb */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <Link
            to={backPath}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 -ml-3 rounded-xl text-xs font-semibold text-[#51614F] hover:text-[#263825] hover:bg-[#E5E8CE]/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Quay lại danh sách album
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1
              className="text-2xl sm:text-3xl font-bold text-[#1C261B] tracking-tight"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              {album.title}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusBadge.cls}`}
            >
              <StatusBadgeIcon className="w-3.5 h-3.5" aria-hidden="true" />
              {statusBadge.label}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#51614F]">
            <span className="inline-flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#789575]" aria-hidden="true" />
              Khách hàng: <strong className="text-[#1C261B]">{album.booking.customerName}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#789575]" aria-hidden="true" />
              {album.booking.customerPhone}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-[#789575]" aria-hidden="true" />
              Gói: <strong className="text-[#1C261B]">{album.booking.serviceName}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {album.status === "HOAN_THANH" && (
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl text-xs font-semibold bg-[#789575] hover:bg-[#5F7B5C] text-white shadow-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Tải ZIP trọn bộ
            </button>
          )}
        </div>
      </div>

      {/* Quick Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-[#D9DFC8] flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center shrink-0">
            <Images className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#51614F]">Tổng ảnh gốc</p>
            <p className="text-xl font-bold text-[#1C261B] tabular-nums">{album.photos.length}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#D9DFC8] flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#F4F6EC] text-[#263825] border border-[#D9DFC8] flex items-center justify-center shrink-0">
            <Check className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#51614F]">Khách đã chọn</p>
            <p className="text-xl font-bold text-[#1C261B] tabular-nums">{selectedPhotos.length}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#D9DFC8] flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center shrink-0">
            <BadgeCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#51614F]">Đã có ảnh HQ</p>
            <p className="text-xl font-bold text-[#1C261B] tabular-nums">
              {retouchedCount}/{selectedPhotos.length}
            </p>
          </div>
        </div>

        <div
          className={`rounded-2xl p-4 border flex items-center gap-3.5 ${
            revisionPhotosCount > 0
              ? "bg-amber-50 border-amber-300"
              : "bg-white border-[#D9DFC8]"
          }`}
        >
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              revisionPhotosCount > 0
                ? "bg-amber-200/80 text-amber-900"
                : "bg-[#F4F6EC] text-[#51614F]"
            }`}
          >
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#51614F]">Cần sửa lại</p>
            <p className="text-xl font-bold text-[#1C261B] tabular-nums">{revisionPhotosCount}</p>
          </div>
        </div>
      </div>

      {/* BANNER 1: Có ảnh khách yêu cầu chỉnh sửa lại */}
      {revisionPhotosCount > 0 && album.status !== "HOAN_THANH" && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-300 border-l-4 border-l-amber-500 rounded-2xl p-5 flex items-start gap-3.5 shadow-xs"
        >
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="font-bold text-amber-950 text-sm">
              Khách hàng yêu cầu chỉnh sửa lại {revisionPhotosCount} bức ảnh (Lần #{album.revisionCount})
            </h2>
            <p className="text-xs text-amber-900 mt-1 leading-relaxed">
              Các bức ảnh cần sửa đã được đưa lên đầu <strong>Khu vực 2</strong> bên dưới kèm viền cam và ghi chú chi tiết của khách. Khi tải xong tất cả, hệ thống sẽ tự động báo khách vào nghiệm thu lại.
            </p>
          </div>
        </div>
      )}

      {/* BANNER 2: Khách hàng đã XÁC NHẬN HÀI LÒNG -> Admin bàn giao 1 chạm; Nhiếp ảnh gia chỉ xem trạng thái */}
      {album.customerApproved && album.status !== "HOAN_THANH" && (
        <div className="bg-[#F4F6EC] border-2 border-[#789575] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-xs">
          <div className="space-y-2.5">
            <h2 className="font-bold text-[#1C261B] text-base flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#263825] shrink-0" aria-hidden="true" />
              {isFastTrackOriginalApproved
                ? "Khách hàng đã ưng ý 100% toàn bộ ảnh gốc (Không yêu cầu chỉnh sửa thêm)!"
                : "Khách hàng đã bấm XÁC NHẬN HÀI LÒNG với toàn bộ ảnh chỉnh sửa!"}
            </h2>
            {isPhotographerPortal ? (
              <p className="text-xs text-[#51614F]">
                Công việc hậu kỳ của bạn đã hoàn tất. Đang chờ Quản trị viên xác nhận quyết toán 100% và mở khóa bàn giao ảnh HQ cho khách hàng.
              </p>
            ) : album.booking.isFullyPaid ? (
              <p className="text-xs text-[#51614F]">
                Đơn đã thanh toán đủ 100%. Bạn có thể bấm bàn giao ngay tại đây để mở khóa tải ảnh sạch HQ cho khách.
              </p>
            ) : (
              <label className="inline-flex items-center gap-3 min-h-[44px] bg-white px-4 py-2 rounded-xl border border-[#D9DFC8] cursor-pointer select-none shadow-xs">
                <input
                  type="checkbox"
                  checked={confirmFullPayChecked}
                  onChange={(e) => setConfirmFullPayChecked(e.target.checked)}
                  className="w-4 h-4 accent-[#263825] rounded cursor-pointer"
                />
                <span className="text-xs font-semibold text-[#1C261B]">
                  Xác nhận khách đã thanh toán đủ phần còn lại (
                  <strong className="text-[#C8644A]">{formatVND(remainingAmount)}</strong>)
                </span>
              </label>
            )}
          </div>

          {!isPhotographerPortal && (
            <button
              type="button"
              onClick={() => handleFinalizeAll(!album.booking.isFullyPaid)}
              disabled={isSubmitting || (!album.booking.isFullyPaid && !confirmFullPayChecked)}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#263825] hover:bg-[#1C261B] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap cursor-pointer self-start lg:self-auto transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
            >
              <BadgeCheck className="w-4 h-4" aria-hidden="true" />
              {isSubmitting ? "Đang bàn giao..." : "Bàn giao trọn bộ album ngay"}
            </button>
          )}
        </div>
      )}

      {/* Trạng thái chờ nghiệm thu */}
      {!album.customerApproved && album.status === "DANG_RETOUCH" && revisionPhotosCount === 0 && (
        <div className="bg-[#F4F6EC] border border-[#D9DFC8] rounded-2xl px-5 py-3.5 text-xs text-[#51614F] flex items-center gap-2.5">
          <Clock className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
          <span>
            Đang chờ khách hàng kiểm tra bản chỉnh sửa và bấm{" "}
            <strong className="text-[#1C261B]">&ldquo;Tôi đã hài lòng&rdquo;</strong> trên Cổng duyệt ảnh để mở nút bàn giao trọn bộ album.
          </span>
        </div>
      )}

      {/* Khu vực 1: Upload ảnh gốc (Dropzone + Grid) */}
      <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#D9DFC8] shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#D9DFC8]">
          <div>
            <h2 className="text-lg font-bold text-[#1C261B] flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-[#E5E8CE] text-[#263825] inline-flex items-center justify-center">
                <Upload className="w-4 h-4" aria-hidden="true" />
              </span>
              Khu Vực 1: Tải Ảnh Gốc Cho Khách Duyệt
            </h2>
            <p className="text-xs text-[#51614F] mt-1">
              Ảnh gốc lưu an toàn trong kho riêng tư; bạn sẽ xem trước &amp; kiểm tra ảnh trước khi gửi cho khách. Tổng:{" "}
              <strong className="text-[#1C261B] tabular-nums">{album.photos.length}</strong> bức.
            </p>
          </div>
          <div>
            <input
              type="file"
              multiple
              ref={multiFileInputRef}
              onChange={handleSelectMultipleFiles}
              accept="image/*"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => multiFileInputRef.current?.click()}
              disabled={isUploading}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#789575] hover:bg-[#5F7B5C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Đang tải {uploadProgressPercent}%...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  Chọn loạt ảnh gốc
                </>
              )}
            </button>
          </div>
        </div>

        {/* Streamlined Dropzone */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => !isUploading && multiFileInputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !isUploading) {
              e.preventDefault();
              multiFileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isUploading) setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDropFiles}
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2 ${
            isDragOver
              ? "bg-[#E5E8CE]/60 border-[#263825]"
              : "bg-[#F4F6EC] border-[#789575] hover:bg-[#E5E8CE]/40"
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center mx-auto mb-3">
            <CloudUpload className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#1C261B]">
            Kéo thả loạt ảnh gốc vào đây hoặc bấm để chọn từ máy tính
          </p>
          <p className="text-xs text-[#51614F] mt-1">
            Hỗ trợ chọn nhiều ảnh JPG, PNG, WebP · Tự động đóng dấu watermark &amp; mở khay kiểm tra trước khi tải lên
          </p>
        </div>

        {/* Upload Progress Bar */}
        {isUploading && (
          <div className="p-4 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-[#263825]">
              <span>{uploadProgressText}</span>
              <span className="tabular-nums">{uploadProgressPercent}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#E5E8CE] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#789575] transition-all duration-300"
                style={{ width: `${uploadProgressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Photo Grid */}
        {album.photos.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#51614F]">
            Album chưa có ảnh gốc nào. Hãy tải ảnh lên để khách hàng bắt đầu duyệt.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
            {album.photos.map((photo, idx) => (
              <div
                key={photo.id}
                className={`group relative aspect-[3/4] rounded-xl overflow-hidden bg-[#F4F6EC] border transition-all ${
                  photo.needsRevision
                    ? "border-amber-500 ring-2 ring-amber-400/40"
                    : photo.isSelected
                    ? "border-[#789575] ring-1 ring-[#789575]/40"
                    : "border-[#D9DFC8]"
                }`}
              >
                <img
                  src={photo.watermarkUrl}
                  alt={`Ảnh ${idx + 1}`}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />

                {/* Status micro-badge */}
                {photo.needsRevision ? (
                  <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-amber-600 text-white text-[10px] font-bold shadow-xs">
                    Sửa lại
                  </span>
                ) : photo.hasFinal ? (
                  <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[10px] font-bold shadow-xs">
                    HQ
                  </span>
                ) : photo.isSelected ? (
                  <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#E5E8CE] text-[#263825] border border-[#789575]/40 text-[10px] font-bold shadow-xs">
                    Đã chọn
                  </span>
                ) : null}

                {/* Hover & Focus Overlay */}
                <div className="absolute inset-0 bg-[#1C261B]/55 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewUrl(photo.watermarkUrl)}
                    aria-label={`Xem phóng to ảnh ${idx + 1}`}
                    className="w-9 h-9 rounded-full bg-white text-[#1C261B] hover:bg-[#E5E8CE] flex items-center justify-center cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5E8CE]"
                  >
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(photo.id)}
                    aria-label={`Xóa ảnh ${idx + 1}`}
                    className="w-9 h-9 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Khu vực 2: Ảnh khách đã chọn & Xử lý Retouch / Sửa lại từng ảnh */}
      <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#D9DFC8] shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#D9DFC8]">
          <div>
            <h2 className="text-lg font-bold text-[#1C261B] flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-[#E5E8CE] text-[#263825] inline-flex items-center justify-center">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </span>
              Khu Vực 2: Kết Quả Duyệt Từ Khách Hàng
              <span className="px-2.5 py-0.5 rounded-full bg-[#E5E8CE] text-[#263825] text-xs font-bold tabular-nums">
                {selectedPhotos.length}/{album.photos.length}
              </span>
            </h2>
            <p className="text-xs text-[#51614F] mt-1">
              Tải bản chỉnh sửa HQ cho từng ảnh khách chọn. Các ảnh có yêu cầu chỉnh sửa lại luôn hiển thị ưu tiên ở đầu.
            </p>
          </div>
          {album.status === "CHO_KHACH_DUYET" && (
            <button
              type="button"
              onClick={handleSetRetouchStatus}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#789575] hover:bg-[#5F7B5C] text-white text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              Chuyển sang trạng thái Hậu kỳ
            </button>
          )}
        </div>

        {selectedPhotos.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-2xl bg-[#F4F6EC] border border-[#D9DFC8]">
            <p className="text-sm font-medium text-[#51614F]">
              {isFastTrackOriginalApproved
                ? "Khách hàng đã ưng ý 100% toàn bộ ảnh gốc và không chọn ảnh nào cần chỉnh sửa thêm."
                : "Khách hàng chưa chọn ảnh nào cần chỉnh sửa."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {selectedPhotos.map((photo, idx) => (
              <div
                key={photo.id}
                className={`rounded-2xl overflow-hidden border transition-all flex flex-col ${
                  photo.needsRevision
                    ? "bg-amber-50/40 border-amber-400 ring-2 ring-amber-400/25 shadow-sm"
                    : "bg-[#F7F8F3] border-[#D9DFC8]"
                }`}
              >
                <div className="relative aspect-[3/4] bg-[#F4F6EC] group">
                  <img
                    src={photo.watermarkUrl}
                    alt={`Chọn ${idx + 1}`}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />

                  {/* Top-left selection/revision badge */}
                  {photo.needsRevision ? (
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-600 text-white shadow-sm flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                      Cần sửa lại
                    </span>
                  ) : (
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#263825] text-white shadow-sm flex items-center gap-1">
                      <Check className="w-3 h-3" aria-hidden="true" />
                      Ảnh #{idx + 1}
                    </span>
                  )}

                  {/* Top-right retouch status badge */}
                  {photo.hasFinal ? (
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-xs">
                      Đã có HQ
                    </span>
                  ) : (
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#E5E8CE] text-[#263825] border border-[#789575]/40 shadow-xs">
                      Chờ retouch
                    </span>
                  )}

                  {/* Quick zoom button */}
                  <button
                    type="button"
                    onClick={() => setPreviewUrl(photo.watermarkUrl)}
                    aria-label={`Xem phóng to ảnh đã chọn số ${idx + 1}`}
                    className="absolute bottom-3 right-3 w-10 h-10 rounded-full bg-white/95 hover:bg-[#E5E8CE] text-[#1C261B] shadow-md flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                  >
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                  <div className="space-y-3">
                    {photo.needsRevision && (
                      <div className="bg-amber-100/90 border border-amber-300 rounded-xl p-3 space-y-1">
                        <span className="text-[11px] font-bold text-amber-950 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-800" aria-hidden="true" />
                          Yêu cầu sửa thêm của khách:
                        </span>
                        <p className="text-xs text-amber-950 font-medium leading-relaxed">
                          {photo.revisionNote || "Khách yêu cầu chỉnh sửa lại ảnh này"}
                        </p>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#263825]">
                        <MessageSquare className="w-3.5 h-3.5 text-[#789575]" aria-hidden="true" />
                        Ghi chú ban đầu:
                      </div>
                      <p className="text-xs text-[#1C261B] bg-white p-3 rounded-xl border border-[#D9DFC8] leading-relaxed">
                        {photo.clientNote || "(Không có ghi chú)"}
                      </p>
                    </div>
                  </div>

                  {photo.hasFinal ? (
                    <div className="space-y-2.5 pt-2 border-t border-[#D9DFC8]">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-emerald-800 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Đã có ảnh HQ
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewUrl(withToken(photo.finalUrl))}
                          className="min-h-[36px] px-2.5 rounded-lg text-[#263825] font-semibold hover:bg-[#E5E8CE]/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                        >
                          Xem ảnh HQ
                        </button>
                      </div>
                      {album.status !== "HOAN_THANH" && (
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => {
                            setUploadingFinalForPhotoId(photo.id);
                            singleFinalInputRef.current?.click();
                          }}
                          className={`w-full min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-1 ${
                            photo.needsRevision
                              ? "bg-[#C8644A] hover:bg-[#B0533B] text-white shadow-xs"
                              : "bg-white border border-[#789575] text-[#263825] hover:bg-[#E5E8CE]/60"
                          }`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          Tải lên bản sửa mới
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-[#D9DFC8]">
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => {
                          setUploadingFinalForPhotoId(photo.id);
                          singleFinalInputRef.current?.click();
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-dashed border-[#789575] bg-[#F4F6EC] text-[#263825] hover:bg-[#E5E8CE] text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                      >
                        + Tải ảnh HQ đã chỉnh sửa (xem trước trước khi gửi)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <input
        type="file"
        ref={singleFinalInputRef}
        onChange={handleSelectSingleFinalFile}
        accept="image/*"
        className="hidden"
      />

      {/* MODAL XEM TRƯỚC LOẠT ẢNH GỐC TRƯỚC KHI TẢI LÊN (CHỐNG GỬI NHẦM) */}
      {pendingBatchFiles.length > 0 &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Kiểm tra loạt ảnh gốc trước khi tải lên"
            className="fixed inset-0 z-[9998] bg-[#1C261B]/70 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-[#D9DFC8]">
              <div className="p-5 sm:p-6 border-b border-[#D9DFC8] flex items-center justify-between gap-4 shrink-0">
                <div>
                  <h3 className="font-serif text-xl font-bold text-[#1C261B]">
                    Kiểm Tra Lại Loạt Ảnh Gốc Trước Khi Gửi ({pendingBatchFiles.length} ảnh)
                  </h3>
                  <p className="text-xs text-[#51614F] mt-0.5">
                    Kiểm tra kỹ xem có chọn nhầm ảnh của khách khác không. Bấm dấu <strong>✕</strong> trên ảnh nhầm để loại bỏ.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCloseBatchPreview}
                  aria-label="Đóng khung xem trước"
                  className="w-11 h-11 rounded-xl hover:bg-[#F4F6EC] text-[#1C261B] flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
                {pendingBatchFiles.map((item, idx) => (
                  <div
                    key={`${item.file.name}-${idx}`}
                    className="relative bg-[#F7F8F3] rounded-xl overflow-hidden border border-[#D9DFC8]"
                  >
                    <div className="aspect-[3/4] relative">
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveStagedBatchItem(idx)}
                        aria-label={`Loại bỏ ảnh ${item.file.name}`}
                        className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        title="Loại bỏ ảnh này"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p
                      className="text-[11px] text-[#51614F] px-2.5 py-2 truncate font-medium"
                      title={item.file.name}
                    >
                      {item.file.name}
                    </p>
                  </div>
                ))}
              </div>

              <div className="p-5 border-t border-[#D9DFC8] bg-[#F4F6EC] flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleCloseBatchPreview}
                  className="min-h-[44px] px-5 rounded-xl border border-[#D9DFC8] bg-white hover:bg-[#F7F8F3] text-sm font-semibold text-[#51614F] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                >
                  Huỷ bỏ
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBatchUpload}
                  className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-xl bg-[#789575] hover:bg-[#5F7B5C] text-white text-sm font-semibold shadow-sm cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  Xác nhận tải lên ({pendingBatchFiles.length} ảnh)
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL SO SÁNH TRƯỚC / SAU KHI GỬI ẢNH RETOUCH HOẶC BẢN SỬA MỚI (CHỐNG GỬI NHẦM) */}
      {pendingSingleRetouch &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Đối chiếu ảnh trước khi gửi cho khách"
            className="fixed inset-0 z-[9998] bg-[#1C261B]/75 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#D9DFC8]">
              <div className="p-5 border-b border-[#D9DFC8] flex items-center justify-between gap-4 shrink-0">
                <div>
                  <h3 className="font-serif text-xl font-bold text-[#1C261B]">
                    Đối Chiếu Ảnh Trước Khi Gửi Cho Khách
                  </h3>
                  <p className="text-xs text-[#51614F] mt-0.5">
                    Kiểm tra đúng ảnh và đúng yêu cầu chỉnh sửa trước khi xác nhận gửi.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCancelSingleRetouch}
                  aria-label="Đóng khung đối chiếu"
                  className="w-11 h-11 rounded-xl hover:bg-[#F4F6EC] text-[#1C261B] flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <span className="inline-block px-3 py-1 rounded-full bg-[#F4F6EC] text-[#51614F] border border-[#D9DFC8] text-xs font-semibold">
                      Ảnh hiện tại
                    </span>
                    <div className="aspect-[3/4] rounded-xl overflow-hidden border border-[#D9DFC8] bg-[#F4F6EC]">
                      <img
                        src={pendingSingleRetouch.photo.watermarkUrl}
                        alt="Ảnh hiện tại"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <span className="inline-block px-3 py-1 rounded-full bg-[#E5E8CE] text-[#263825] border border-[#789575]/40 text-xs font-semibold truncate max-w-full">
                      Ảnh mới vừa chọn ({pendingSingleRetouch.file.name})
                    </span>
                    <div className="aspect-[3/4] rounded-xl overflow-hidden border-2 border-[#789575] bg-[#F4F6EC]">
                      <img
                        src={pendingSingleRetouch.previewUrl}
                        alt="Ảnh mới chọn"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>

                {(pendingSingleRetouch.photo.revisionNote || pendingSingleRetouch.photo.clientNote) && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 leading-relaxed">
                    <strong>Yêu cầu của khách cho ảnh này:</strong>{" "}
                    {pendingSingleRetouch.photo.revisionNote || pendingSingleRetouch.photo.clientNote}
                  </div>
                )}
              </div>

              <div className="p-5 border-t border-[#D9DFC8] bg-[#F4F6EC] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => singleFinalInputRef.current?.click()}
                  className="min-h-[44px] px-4 rounded-xl border border-[#789575] text-[#263825] bg-white hover:bg-[#E5E8CE]/60 text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                >
                  Chọn file ảnh khác
                </button>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCancelSingleRetouch}
                    className="min-h-[44px] px-4 rounded-xl border border-[#D9DFC8] bg-white hover:bg-[#F7F8F3] text-xs font-semibold text-[#51614F] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                  >
                    Huỷ
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleConfirmSingleRetouchUpload}
                    className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-xl bg-[#263825] hover:bg-[#1C261B] disabled:opacity-50 text-white text-xs font-bold shadow-sm cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    )}
                    {isSubmitting ? "Đang gửi..." : "Xác nhận gửi cho khách"}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Lightbox xem ảnh phóng to */}
      {previewUrl &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Xem chi tiết bức ảnh"
            className="fixed inset-0 z-[9999] bg-[#1C261B]/95 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6"
            onClick={() => setPreviewUrl(null)}
          >
            <div
              className="w-full max-w-5xl flex items-center justify-between pb-3 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="text-sm font-semibold text-white">Xem chi tiết bức ảnh</span>
              <button
                type="button"
                onClick={() => setPreviewUrl(null)}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-bold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5E8CE]"
              >
                <X className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                Thoát xem ảnh
              </button>
            </div>
            <div
              className="relative flex-1 min-h-0 max-w-5xl w-full my-2 flex items-center justify-center overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={previewUrl}
                alt="Xem trước bức ảnh"
                className="max-h-[82vh] max-w-full object-contain rounded-xl"
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
