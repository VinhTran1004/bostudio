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
} from "lucide-react";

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

  // 1a. Khi Admin chọn loạt ảnh gốc ->Mở khung Xem Trước thay vì upload ngay
  const handleSelectMultipleFiles = (e) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const staged = Array.from(fileList).map((file) => {
      const url = URL.createObjectURL(file);
      blobUrlsRef.current.add(url);
      return { file, previewUrl: url };
    });
    setPendingBatchFiles(staged);
    if (multiFileInputRef.current) multiFileInputRef.current.value = "";
  };

  const handleRemoveStagedBatchItem = (index) => {
    setPendingBatchFiles((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) =>i !== index);
    });
  };

  const handleCloseBatchPreview = () => {
    pendingBatchFiles.forEach((item) =>URL.revokeObjectURL(item.previewUrl));
    setPendingBatchFiles([]);
  };

  // 1b. Admin xác nhận tải loạt ảnh gốc đã kiểm tra lên Server
  const handleConfirmBatchUpload = async () => {
    if (pendingBatchFiles.length === 0) return;
    const files = pendingBatchFiles.map((item) =>item.file);
    handleCloseBatchPreview();

    const BATCH_SIZE = 5;
    const totalBatches = Math.ceil(files.length / BATCH_SIZE);

    setIsUploading(true);
    setUploadProgressPercent(0);
    let totalUploaded = 0;

    try {
      for (let b = 0; b < totalBatches; b++) {
        const batchFiles = files.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE);
        setUploadProgressText(`Đang tải đợt ${b + 1}/${totalBatches} (${batchFiles.length} ảnh)...`);

        const formData = new FormData();
        batchFiles.forEach((f) =>formData.append("files", f));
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
      await axiosClient.patch(`${apiPrefix}/${album.id}/status`, { status: "DANG_RETOUCH" });
      toast.success("Đã chuyển album sang trạng thái đang hậu kỳ.");
      await fetchAlbum();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Không thể chuyển sang trạng thái hậu kỳ.");
    }
  };

  // 2a. Khi Admin chọn file ảnh Retouch / Sửa mới ->Mở Modal So Sánh Trước / Sau
  const handleSelectSingleFinalFile = (e) => {
    const file = e.target.files?.[0];
    if (!file || !uploadingFinalForPhotoId || !album) return;
    const targetPhoto = album.photos.find((p) =>p.id === uploadingFinalForPhotoId);
    if (!targetPhoto) return;

    if (pendingSingleRetouch?.previewUrl) {
      URL.revokeObjectURL(pendingSingleRetouch.previewUrl);
    }
    setPendingSingleRetouch({
      photo: targetPhoto,
      file,
      previewUrl: URL.createObjectURL(file),
    });
    if (singleFinalInputRef.current) singleFinalInputRef.current.value = "";
  };

  const handleCancelSingleRetouch = () => {
    if (pendingSingleRetouch?.previewUrl) {
      URL.revokeObjectURL(pendingSingleRetouch.previewUrl);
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
      const res = await axiosClient.patch(`${apiPrefix}/${album.id}/photos/${photo.id}/retouch`, {
        finalUrl: item?.cleanUrl || upRes.data.url,
        watermarkPreviewUrl: item?.watermarkUrl || undefined,
      });
      URL.revokeObjectURL(objUrl);
      setPendingSingleRetouch(null);
      setUploadingFinalForPhotoId(null);
      await fetchAlbum();
      toast.success(res.data?.message || "Đã cập nhật bản chỉnh sửa mới thành công!");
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
      const res = await axiosClient.get(`/api/albums/${album.id}/download`, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/zip" }));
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

  if (loading) return <div className="py-16 text-center text-[#8C9488]">Đang tải chi tiết album...</div>;
  if (!album) return <div className="py-16 text-center text-red-600">Không tìm thấy album.</div>;

  const selectedPhotos = [...album.photos.filter((p) =>p.isSelected)].sort(
    (a, b) =>Number(Boolean(b.needsRevision)) - Number(Boolean(a.needsRevision))
  );
  const revisionPhotosCount = selectedPhotos.filter((p) =>p.needsRevision).length;
  const paidAmount = Number(album.booking.paidAmount ?? album.booking.depositAmount ?? 0);
  const remainingAmount = Number(
    album.booking.remainingAmount ?? Math.max(0, (album.booking.totalPrice || 0) - paidAmount)
  );
  const isFastTrackOriginalApproved = album.customerApproved && selectedPhotos.length === 0;

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link to={backPath} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B9E7B] hover:text-[#3E5C3B] mb-2">
            <ArrowLeft className="w-3.5 h-3.5" />Quay lại danh sách album
          </Link>
          <h1 className="text-3xl font-bold text-[#1E231D]"style={{ fontFamily: "'Playfair Display', serif" }}>{album.title}</h1>
          <p className="text-xs text-[#8C9488] mt-1">
            Khách hàng: <strong>{album.booking.customerName}</strong> ({album.booking.customerPhone}) · Gói: {album.booking.serviceName}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {album.status === "HOAN_THANH" && (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />Đã bàn giao hoàn tất
              </span>
              <button onClick={handleDownloadZip} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#3E5C3B] text-white cursor-pointer">
                <Download className="w-3.5 h-3.5" />Tải ZIP trọn bộ
              </button>
            </div>
          )}
        </div>
      </div>

      {/* BANNER 1: Có ảnh khách yêu cầu chỉnh sửa lại */}
      {revisionPhotosCount >0 && album.status !== "HOAN_THANH" && (
        <div className="bg-amber-50 border-2 border-amber-400 rounded-3xl p-5 flex items-start gap-3 shadow-sm">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-amber-950 text-sm">
              Khách hàng yêu cầu chỉnh sửa lại {revisionPhotosCount} bức ảnh (Lần #{album.revisionCount})!
            </h4>
            <p className="text-xs text-amber-800 mt-1">
              Các bức ảnh cần sửa đã được đưa lên đầu <strong>Khu vực 2</strong>bên dưới kèm viền cam và ghi chú chi tiết của khách. Khi tải xong tất cả, hệ thống sẽ tự động báo khách vào nghiệm thu lại.
            </p>
          </div>
        </div>
      )}

      {/* BANNER 2: Khách hàng đã XÁC NHẬN HÀI LÒNG -> Admin bàn giao 1 chạm; Nhiếp ảnh gia chỉ xem trạng thái */}
      {album.customerApproved && album.status !== "HOAN_THANH" && (
        <div className="bg-emerald-50 border-2 border-emerald-500 rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-sm">
          <div className="space-y-2">
            <h4 className="font-bold text-emerald-950 text-base flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              {isFastTrackOriginalApproved
                ? "Khách hàng đã ưng ý 100% toàn bộ ảnh gốc (Không yêu cầu chỉnh sửa thêm)!"
                : "Khách hàng đã bấm XÁC NHẬN HÀI LÒNG với toàn bộ ảnh chỉnh sửa!"}
            </h4>
            {isPhotographerPortal ? (
              <p className="text-xs text-emerald-800">
                Công việc hậu kỳ của bạn đã hoàn tất. Đang chờ Quản trị viên xác nhận quyết toán 100% và mở khóa bàn giao ảnh HQ cho khách hàng.
              </p>
            ) : album.booking.isFullyPaid ? (
              <p className="text-xs text-emerald-800">
                Đơn đã thanh toán đủ 100%. Bạn có thể bấm bàn giao ngay tại đây để mở khóa tải ảnh sạch HQ cho khách.
              </p>
            ) : (
              <label className="inline-flex items-center gap-2.5 bg-white px-4 py-2.5 rounded-2xl border border-emerald-300 cursor-pointer select-none shadow-sm">
                <input
                  type="checkbox"
                  checked={confirmFullPayChecked}
                  onChange={(e) => setConfirmFullPayChecked(e.target.checked)}
                  className="w-4 h-4 accent-emerald-700 rounded cursor-pointer"
                />
                <span className="text-xs font-semibold text-emerald-950">
                  Xác nhận khách đã thanh toán đủ phần còn lại (<strong className="text-[#E07A5F]">{formatVND(remainingAmount)}</strong>)
                </span>
              </label>
            )}
          </div>

          {!isPhotographerPortal && (
            <button
              type="button"
              onClick={() => handleFinalizeAll(!album.booking.isFullyPaid)}
              disabled={isSubmitting || (!album.booking.isFullyPaid && !confirmFullPayChecked)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold shadow-md whitespace-nowrap cursor-pointer self-start lg:self-auto"
            >
              <BadgeCheck className="w-4 h-4" />
              {isSubmitting ? "Đang bàn giao..." : "Bàn giao trọn bộ album ngay"}
            </button>
          )}
        </div>
      )}

      {/* Trạng thái chờ nghiệm thu */}
      {!album.customerApproved && album.status === "DANG_RETOUCH" && revisionPhotosCount === 0 && (
        <div className="bg-[#FAF9F5] border border-[#DDD8CC] rounded-2xl px-5 py-3.5 text-xs text-[#4F564D] flex items-center gap-2.5">
          <Clock className="w-4 h-4 text-[#8B9E7B] shrink-0" />
          <span>
            Đang chờ khách hàng kiểm tra bản chỉnh sửa và bấm <strong>&ldquo;Tôi đã hài lòng&rdquo;</strong> trên Cổng duyệt ảnh để mở nút bàn giao trọn bộ album.
          </span>
        </div>
      )}

      {/* Khu vực 1: Upload ảnh gốc (có Modal Xem Trước chống gửi nhầm) */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DDD8CC] shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#DDD8CC]">
          <div>
            <h2 className="text-lg font-bold text-[#1E231D] flex items-center gap-2">
              <Upload className="w-5 h-5 text-[#8B9E7B]" />Khu Vực 1: Tải Ảnh Gốc Cho Khách Duyệt
            </h2>
            <p className="text-xs text-[#8C9488]">
              Ảnh gốc lưu an toàn trong kho riêng tư; bạn sẽ xem trước &amp; kiểm tra ảnh trước khi gửi cho khách. Tổng: <strong>{album.photos.length}</strong>bức
            </p>
          </div>
          <div>
            <input type="file"multiple ref={multiFileInputRef} onChange={handleSelectMultipleFiles} accept="image/*"className="hidden" />
            <button
              onClick={() =>multiFileInputRef.current?.click()}
              disabled={isUploading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#3E5C3B] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {isUploading ? <><Loader2 className="w-4 h-4 animate-spin" />Đang tải {uploadProgressPercent}%...</> : <><Upload className="w-4 h-4" />Chọn loạt ảnh gốc</>}
            </button>
          </div>
        </div>

        {isUploading && <div className="p-3 rounded-xl bg-[#FAF9F5] text-xs font-semibold text-[#3E5C3B]">{uploadProgressText}</div>}

        <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-8 gap-3">
          {album.photos.map((photo, idx) => (
            <div key={photo.id} className="group relative aspect-[3/4] rounded-xl overflow-hidden bg-neutral-100 border border-[#DDD8CC]">
              <img src={photo.watermarkUrl} alt={`Ảnh ${idx + 1}`} className="w-full h-full object-cover"loading="lazy" />
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                <button onClick={() =>setPreviewUrl(photo.watermarkUrl)} className="w-7 h-7 rounded-full bg-white text-neutral-800 flex items-center justify-center cursor-pointer"><Eye className="w-3.5 h-3.5" /></button>
                <button onClick={() =>handleDeletePhoto(photo.id)} className="w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Khu vực 2: Ảnh khách đã chọn & Xử lý Retouch / Sửa lại từng ảnh */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DDD8CC] shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#DDD8CC]">
          <div>
            <h2 className="text-lg font-bold text-[#1E231D] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#E07A5F]" />Khu Vực 2: Kết Quả Duyệt Từ Khách Hàng ({selectedPhotos.length}/{album.photos.length})
            </h2>
          </div>
          {album.status === "CHO_KHACH_DUYET" && (
            <button onClick={handleSetRetouchStatus} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#8B9E7B] text-white text-xs font-semibold cursor-pointer">
              <Send className="w-3.5 h-3.5" />Chuyển sang trạng thái Hậu kỳ
            </button>
          )}
        </div>

        {selectedPhotos.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#8C9488]">
            {isFastTrackOriginalApproved
              ? "Khách hàng đã ưng ý 100% toàn bộ ảnh gốc và không chọn ảnh nào cần chỉnh sửa thêm."
              : "Khách hàng chưa chọn ảnh nào cần chỉnh sửa."}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {selectedPhotos.map((photo, idx) => (
              <div
                key={photo.id}
                className={`rounded-2xl overflow-hidden border-2 transition-all ${
                  photo.needsRevision
                    ? "bg-amber-50/40 border-amber-500 ring-2 ring-amber-400/30 shadow-md"
                    : "bg-[#FAF9F5] border-[#8B9E7B]"
                }`}
              >
                <div className="relative aspect-[3/4] bg-neutral-100">
                  <img src={photo.watermarkUrl} alt={`Chọn ${idx + 1}`} className="w-full h-full object-cover" />
                  {photo.needsRevision ? (
                    <span className="absolute top-2 left-2 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-600 text-white shadow flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />Cần sửa lại
                    </span>
                  ) : (
                    <span className="absolute top-2 left-2 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#8B9E7B] text-white flex items-center gap-1">
                      <Check className="w-3 h-3" />Ảnh #{idx + 1}
                    </span>
                  )}
                </div>
                <div className="p-4 space-y-3">
                  {photo.needsRevision && (
                    <div className="bg-amber-100/90 border border-amber-400 rounded-xl p-3 space-y-1">
                      <span className="text-[11px] font-bold text-amber-950 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />Yêu cầu sửa thêm của khách:
                      </span>
                      <p className="text-xs text-amber-950 font-medium">
                        {photo.revisionNote || "Khách yêu cầu chỉnh sửa lại ảnh này"}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E07A5F]">
                    <MessageSquare className="w-3.5 h-3.5" />Ghi chú ban đầu:
                  </div>
                  <p className="text-xs bg-white p-3 rounded-xl border border-[#DDD8CC]">
                    {photo.clientNote || "(Không có ghi chú)"}
                  </p>

                  {photo.hasFinal ? (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-emerald-700 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />Đã có ảnh HQ
                        </span>
                        <button onClick={() =>setPreviewUrl(withToken(photo.finalUrl))} className="text-[#3E5C3B] font-semibold hover:underline cursor-pointer">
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
                          className={`w-full py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            photo.needsRevision
                              ? "bg-[#E07A5F] hover:bg-[#C8644A] text-white shadow-sm"
                              : "border border-[#E07A5F] text-[#E07A5F] hover:bg-[#E07A5F]/10"
                          }`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Tải lên bản sửa mới
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setUploadingFinalForPhotoId(photo.id);
                        singleFinalInputRef.current?.click();
                      }}
                      className="w-full py-2 rounded-xl border border-dashed border-[#8B9E7B] text-[#3E5C3B] hover:bg-[#8B9E7B]/10 text-xs font-semibold cursor-pointer"
                    >
                      + Tải ảnh HQ đã chỉnh sửa (xem trước trước khi gửi)
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <input type="file"ref={singleFinalInputRef} onChange={handleSelectSingleFinalFile} accept="image/*"className="hidden" />

      {/* MODAL XEM TRƯỚC LOẠT ẢNH GỐC TRƯỚC KHI TẢI LÊN (CHỐNG GỬI NHẦM) */}
      {pendingBatchFiles.length >0 &&
        createPortal(
          <div className="fixed inset-0 z-[9998] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-[#DDD8CC]">
              <div className="p-5 sm:p-6 border-b border-[#DDD8CC] flex items-center justify-between shrink-0">
                <div>
                  <h3 className="font-serif text-xl font-bold text-[#1E231D]">
                    Kiểm Tra Lại Loạt Ảnh Gốc Trước Khi Gửi ({pendingBatchFiles.length} ảnh)
                  </h3>
                  <p className="text-xs text-[#8C9488] mt-0.5">
                    Kiểm tra kỹ xem có chọn nhầm ảnh của khách khác không. Bấm dấu <strong>✕</strong> trên ảnh nhầm để loại bỏ.
                  </p>
                </div>
                <button onClick={handleCloseBatchPreview} className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
                {pendingBatchFiles.map((item, idx) => (
                  <div key={`${item.file.name}-${idx}`} className="relative bg-[#FAF9F5] rounded-2xl overflow-hidden border border-[#DDD8CC]">
                    <div className="aspect-[3/4] relative">
                      <img src={item.previewUrl} alt={item.file.name} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>handleRemoveStagedBatchItem(idx)}
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow cursor-pointer"
                        title="Loại bỏ ảnh này"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-[11px] text-[#4F564D] px-2 py-1.5 truncate"title={item.file.name}>
                      {item.file.name}
                    </p>
                  </div>
                ))}
              </div>

              <div className="p-5 border-t border-[#DDD8CC] bg-[#FAF9F5] flex items-center justify-end gap-3 shrink-0">
                <button type="button"onClick={handleCloseBatchPreview} className="px-5 py-2.5 rounded-full border border-[#DDD8CC] bg-white text-sm text-[#4F564D] cursor-pointer">
                  Huỷ bỏ
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBatchUpload}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-sm font-semibold shadow-md cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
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
          <div className="fixed inset-0 z-[9998] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#DDD8CC]">
              <div className="p-5 border-b border-[#DDD8CC] flex items-center justify-between shrink-0">
                <div>
                  <h3 className="font-serif text-xl font-bold text-[#1E231D]">
                    Đối Chiếu Ảnh Trước Khi Gửi Cho Khách
                  </h3>
                  <p className="text-xs text-[#8C9488] mt-0.5">
                    Kiểm tra đúng ảnh và đúng yêu cầu chỉnh sửa trước khi xác nhận gửi.
                  </p>
                </div>
                <button onClick={handleCancelSingleRetouch} className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <span className="inline-block px-3 py-1 rounded-full bg-neutral-100 text-neutral-700 text-xs font-semibold">
                      Ảnh hiện tại
                    </span>
                    <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-[#DDD8CC] bg-neutral-100">
                      <img src={pendingSingleRetouch.photo.watermarkUrl} alt="Ảnh hiện tại"className="w-full h-full object-cover" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                      Ảnh mới vừa chọn ({pendingSingleRetouch.file.name})
                    </span>
                    <div className="aspect-[3/4] rounded-2xl overflow-hidden border-2 border-emerald-500 bg-neutral-100">
                      <img src={pendingSingleRetouch.previewUrl} alt="Ảnh mới chọn"className="w-full h-full object-cover" />
                    </div>
                  </div>
                </div>

                {(pendingSingleRetouch.photo.revisionNote || pendingSingleRetouch.photo.clientNote) && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950">
                    <strong>Yêu cầu của khách cho ảnh này:</strong>{" "}
                    {pendingSingleRetouch.photo.revisionNote || pendingSingleRetouch.photo.clientNote}
                  </div>
                )}
              </div>

              <div className="p-5 border-t border-[#DDD8CC] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() =>singleFinalInputRef.current?.click()}
                  className="px-4 py-2 rounded-full border border-[#8B9E7B] text-[#3E5C3B] bg-white text-xs font-semibold cursor-pointer"
                >
                  Chọn file ảnh khác
                </button>
                <div className="flex items-center gap-2.5">
                  <button type="button"onClick={handleCancelSingleRetouch} className="px-4 py-2 rounded-full border border-[#DDD8CC] bg-white text-xs text-[#4F564D] cursor-pointer">
                    Huỷ
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleConfirmSingleRetouchUpload}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] disabled:opacity-50 text-white text-xs font-bold shadow-md cursor-pointer"
                  >
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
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
            className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6"
            onClick={() =>setPreviewUrl(null)}
          >
            <div className="w-full max-w-5xl flex items-center justify-between pb-3 shrink-0"onClick={(e) =>e.stopPropagation()}>
              <span className="text-sm font-semibold text-white">Xem chi tiết bức ảnh</span>
              <button
                type="button"
                onClick={() =>setPreviewUrl(null)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xl cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[2.5]" />Thoát xem ảnh
              </button>
            </div>
            <div className="relative flex-1 min-h-0 max-w-5xl w-full my-2 flex items-center justify-center overflow-hidden"onClick={(e) =>e.stopPropagation()}>
              <img src={previewUrl} alt="Preview"className="max-h-[82vh] max-w-full object-contain rounded-lg" />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
