import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import axiosClient, { TOKEN_KEY } from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import BeforeAfterSlider from "./BeforeAfterSlider";
import {
  Check,
  Send,
  Download,
  Eye,
  X,
  MessageSquare,
  Sparkles,
  AlertCircle,
  Clock,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  AlertTriangle,
  Columns2,
} from "lucide-react";

export default function AlbumsTab({ albums = [], onRefresh }) {
  const [selectedAlbumId, setSelectedAlbumId] = useState(albums.length > 0 ? albums[0].id : "");
  const [localPhotos, setLocalPhotos] = useState({});
  const [filterMode, setFilterMode] = useState("all");
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [previewMode, setPreviewMode] = useState("compare");

  // Ghi chú vòng 1 (CHO_KHACH_DUYET)
  const [editingNotePhotoId, setEditingNotePhotoId] = useState(null);
  const [noteText, setNoteText] = useState("");

  // Chế độ Yêu cầu chỉnh sửa lại từng ảnh (DANG_RETOUCH)
  const [isRevisionMode, setIsRevisionMode] = useState(false);
  const [revisionSelectedIds, setRevisionSelectedIds] = useState({});
  const [revisionNotes, setRevisionNotes] = useState({});
  const [editingRevNotePhotoId, setEditingRevNotePhotoId] = useState(null);
  const [revNoteInput, setRevNoteInput] = useState("");

  const [isPending, setIsPending] = useState(false);
  const [submitMessage, setSubmitMessage] = useState(null);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);
  const [loadedAlbumIds, setLoadedAlbumIds] = useState({});
  const [loadingAlbumId, setLoadingAlbumId] = useState("");
  const [mediaTokenMap, setMediaTokenMap] = useState({});

  const authToken = localStorage.getItem(TOKEN_KEY) || "";
  const activeAlbumId = selectedAlbumId || (albums.length > 0 ? albums[0].id : "");
  const currentMediaToken =
    mediaTokenMap[activeAlbumId] ||
    albums.find((a) => a.id === activeAlbumId)?.mediaToken ||
    authToken;

  const withToken = (url, download = false) => {
    if (!url) return "";
    if (!url.startsWith("/api/photos/")) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}token=${encodeURIComponent(currentMediaToken)}${download ? "&download=1" : ""}`;
  };

  // Trả về cặp ảnh Before (gốc) & After (retouch) nếu bức ảnh đã qua hậu kỳ và có bản gốc riêng
  const getBeforeAfterUrls = (photo, albumStatus) => {
    if (!photo) return { beforeUrl: null, afterUrl: null, canCompare: false };
    const isDone = albumStatus === "HOAN_THANH";
    const afterUrl = isDone
      ? withToken(photo.finalUrl || photo.cleanUrl || photo.watermarkUrl)
      : photo.watermarkUrl;
    const beforeUrl = isDone
      ? photo.originalCleanUrl
        ? withToken(photo.originalCleanUrl)
        : photo.originalWatermarkUrl || null
      : photo.originalWatermarkUrl || null;
    const canCompare = Boolean(beforeUrl && afterUrl && beforeUrl !== afterUrl);
    return { beforeUrl, afterUrl, canCompare };
  };

  const openPhotoLightbox = (photo, preferredMode = "compare") => {
    const { canCompare } = getBeforeAfterUrls(photo, currentAlbum?.status);
    setPreviewMode(canCompare ? preferredMode : "single");
    setPreviewPhoto(photo);
  };

  useEffect(() => {
    setLocalPhotos((prev) => {
      const next = { ...prev };
      albums.forEach((a) => {
        if (a.photosLoaded !== false) {
          next[a.id] = a.photos || [];
        } else if (!next[a.id]) {
          next[a.id] = [];
        }
      });
      return next;
    });
    setLoadedAlbumIds((prev) => {
      const next = { ...prev };
      albums.forEach((a) => {
        if (a.photosLoaded !== false) next[a.id] = true;
      });
      return next;
    });
    if (!selectedAlbumId && albums.length > 0) {
      setSelectedAlbumId(albums[0].id);
    }
  }, [albums, selectedAlbumId]);

  const reloadCurrentAlbumPhotos = async (targetId) => {
    if (!targetId) return;
    setLoadingAlbumId(targetId);
    try {
      const res = await axiosClient.get(`/api/albums/${targetId}`);
      const detail = res.data?.data;
      if (detail) {
        setLocalPhotos((prev) => ({ ...prev, [targetId]: detail.photos || [] }));
        setLoadedAlbumIds((prev) => ({ ...prev, [targetId]: true }));
        if (detail.mediaToken) {
          setMediaTokenMap((prev) => ({ ...prev, [targetId]: detail.mediaToken }));
        }
      }
    } catch (err) {
      console.error("Lỗi tải ảnh theo album:", err);
    } finally {
      setLoadingAlbumId("");
    }
  };

  // Tải danh sách ảnh theo yêu cầu (On-demand) chỉ cho Album đang được chọn mở
  useEffect(() => {
    if (!activeAlbumId || loadedAlbumIds[activeAlbumId]) return;
    reloadCurrentAlbumPhotos(activeAlbumId);
  }, [activeAlbumId, loadedAlbumIds]);

  const refreshAlbumAndParent = async () => {
    await Promise.all([
      Promise.resolve(onRefresh?.()),
      activeAlbumId ? reloadCurrentAlbumPhotos(activeAlbumId) : Promise.resolve(),
    ]);
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setPreviewPhoto(null);
        setEditingNotePhotoId(null);
        setEditingRevNotePhotoId(null);
      }
    };
    if (previewPhoto || editingNotePhotoId || editingRevNotePhotoId) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [previewPhoto, editingNotePhotoId, editingRevNotePhotoId]);

  if (albums.length === 0) {
    return (
      <div className="bg-white rounded-3xl p-12 text-center border border-[#DDD8CC] shadow-sm animate-fade-in">
        <div className="w-16 h-16 rounded-full bg-[#8B9E7B]/15 text-[#3E5C3B] flex items-center justify-center mx-auto mb-4">
          <ImageIcon className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-serif font-bold text-[#1E231D] mb-2">Chưa có album ảnh nào sẵn sàng</h3>
        <p className="text-[#4F564D] max-w-md mx-auto text-sm">
          Sau khi hoàn thành buổi chụp tại studio, nhiếp ảnh gia sẽ tải ảnh nháp lên cổng duyệt tại đây để bạn chọn ảnh chỉnh sửa.
        </p>
      </div>
    );
  }

  const currentAlbum = albums.find((a) =>a.id === selectedAlbumId) || albums[0];
  const activePhotos = currentAlbum ? localPhotos[currentAlbum.id] || [] : [];
  const selectedCount = activePhotos.filter((p) =>p.isSelected).length;
  const pendingRevisionPhotosCount = activePhotos.filter((p) =>p.needsRevision).length;
  const hasRetouchedPhotos = activePhotos.some((p) =>p.isRetouched || p.finalUrl !== null);

  // Khi đang ở chế độ chọn ảnh sửa lại ->chỉ hiển thị các ảnh đã chọn/đã retouch (chống lách định mức)
  const displayedPhotos = activePhotos.filter((p) => {
    if (isRevisionMode) return p.isSelected || p.isRetouched;
    if (filterMode === "selected") return p.isSelected;
    return true;
  });

  const revisionPickedList = Object.keys(revisionSelectedIds).filter((pid) =>revisionSelectedIds[pid]);

  // Chỉ phủ lớp CSS watermark dự phòng cho các URL mẫu bên ngoài (Unsplash seed) chưa qua Sharp đóng dấu vật lý
  const needsCssWatermarkOverlay = (url) =>
    currentAlbum?.status !== "HOAN_THANH" && Boolean(url && /^https?:\/\//i.test(url));
  const includedCount = Number(currentAlbum?.booking?.includedRetouchCount ?? 10);
  const extraPrice = Number(currentAlbum?.booking?.extraRetouchPrice ?? 50000);
  const extraPhotosCount = Math.max(0, selectedCount - includedCount);
  const estimatedExtraFee = extraPhotosCount * extraPrice;

  const handleToggleSelect = async (photo) => {
    if (!currentAlbum || currentAlbum.status !== "CHO_KHACH_DUYET") return;
    const newSelected = !photo.isSelected;
    setLocalPhotos((prev) => ({
      ...prev,
      [currentAlbum.id]: prev[currentAlbum.id].map((p) => (p.id === photo.id ? { ...p, isSelected: newSelected } : p)),
    }));
    try {
      await axiosClient.patch(`/api/photos/${photo.id}/selection`, {
        isSelected: newSelected,
        clientNote: photo.clientNote || "",
      });
    } catch {
      refreshAlbumAndParent();
    }
  };

  const handleSaveNote = async (photoId) => {
    if (!currentAlbum) return;
    const currentPhoto = activePhotos.find((p) =>p.id === photoId);
    const isSelected = currentPhoto ? currentPhoto.isSelected : true;
    setLocalPhotos((prev) => ({
      ...prev,
      [currentAlbum.id]: prev[currentAlbum.id].map((p) => (p.id === photoId ? { ...p, clientNote: noteText } : p)),
    }));
    try {
      await axiosClient.patch(`/api/photos/${photoId}/selection`, { isSelected, clientNote: noteText });
      setEditingNotePhotoId(null);
    } catch (err) {
      alert(err?.response?.data?.error || "Không thể lưu ghi chú.");
    }
  };

  const handleSubmitSelection = async () => {
    if (!currentAlbum) return;
    if (selectedCount === 0) {
      setSubmitMessage({ type: "error", text: "Vui lòng tick chọn ít nhất 1 ảnh trước khi gửi danh sách cho Studio." });
      return;
    }
    const feeMsg =
      estimatedExtraFee >0
        ? `\n\nLưu ý: Bạn chọn vượt ${extraPhotosCount} ảnh so với định mức gói (${includedCount} ảnh). Phụ thu thêm: +${formatVND(estimatedExtraFee)}.`
        : "";
    if (!confirm(`Bạn có chắc chắn muốn gửi danh sách ${selectedCount} ảnh đã chọn cho Bơ Studio xử lý hậu kỳ không?${feeMsg}`)) return;

    setIsPending(true);
    try {
      const res = await axiosClient.post(`/api/albums/${currentAlbum.id}/submit`);
      setSubmitMessage({
        type: "success",
        text: res.data?.message || `Đã gửi thành công danh sách ${selectedCount} ảnh cho Studio!`,
      });
      await refreshAlbumAndParent();
    } catch (err) {
      setSubmitMessage({ type: "error", text: err?.response?.data?.error || "Gửi thất bại, vui lòng thử lại sau." });
    } finally {
      setIsPending(false);
    }
  };

  // Bật chế độ chọn từng ảnh cần sửa lại
  const handleEnterRevisionMode = () => {
    const initSelected = {};
    const initNotes = {};
    activePhotos.forEach((p) => {
      if (p.needsRevision) {
        initSelected[p.id] = true;
        initNotes[p.id] = p.revisionNote || "";
      }
    });
    setRevisionSelectedIds(initSelected);
    setRevisionNotes(initNotes);
    setIsRevisionMode(true);
    setSubmitMessage(null);
  };

  const handleToggleRevisionPhoto = (photoId) => {
    setRevisionSelectedIds((prev) => ({ ...prev, [photoId]: !prev[photoId] }));
  };

  const handleSaveRevNote = (photoId) => {
    setRevisionNotes((prev) => ({ ...prev, [photoId]: revNoteInput }));
    // Tự động tick chọn ảnh khi khách nhập ghi chú sửa lại cho ảnh đó
    if (revNoteInput.trim()) {
      setRevisionSelectedIds((prev) => ({ ...prev, [photoId]: true }));
    }
    setEditingRevNotePhotoId(null);
  };

  const handleSubmitPerPhotoRevisions = async () => {
    if (!currentAlbum) return;
    if (revisionPickedList.length === 0) {
      setSubmitMessage({ type: "error", text: "Vui lòng tick chọn ít nhất 1 ảnh cần chỉnh sửa lại trước khi gửi." });
      return;
    }
    if (!confirm(`Gửi yêu cầu chỉnh sửa lại cho ${revisionPickedList.length} bức ảnh đã chọn tới Bơ Studio?`)) return;

    setIsPending(true);
    try {
      const payload = revisionPickedList.map((photoId) => ({
        photoId,
        note: (revisionNotes[photoId] || "").trim() || "Nhờ Studio chỉnh sửa kỹ lại ảnh này",
      }));
      const res = await axiosClient.post(`/api/albums/${currentAlbum.id}/request-revision`, {
        revisions: payload,
      });
      setIsRevisionMode(false);
      setRevisionSelectedIds({});
      setRevisionNotes({});
      setSubmitMessage({ type: "success", text: res.data?.message });
      await refreshAlbumAndParent();
    } catch (err) {
      setSubmitMessage({ type: "error", text: err?.response?.data?.error || "Không thể gửi yêu cầu chỉnh sửa lại." });
    } finally {
      setIsPending(false);
    }
  };

  const handleApproveAlbum = async (isFastTrackOriginal = false) => {
    if (!currentAlbum) return;
    const confirmMsg = isFastTrackOriginal
      ? "Bạn xác nhận đã ưng ý 100% với toàn bộ ảnh gốc và KHÔNG cần chỉnh sửa thêm? Studio sẽ tiến hành quyết toán và mở quyền tải trọn bộ ảnh gốc HQ không watermark cho bạn."
      : "Bạn xác nhận đã hài lòng với các bức ảnh chỉnh sửa và đồng ý hoàn tất quy trình duyệt ảnh với Bơ Studio?";
    if (!confirm(confirmMsg)) return;

    setIsPending(true);
    try {
      const res = await axiosClient.post(`/api/albums/${currentAlbum.id}/approve`);
      setSubmitMessage({
        type: "success",
        text: res.data?.message || "Đã xác nhận hài lòng thành công! Bơ Studio đã nhận được thông báo nghiệm thu của bạn.",
      });
      await refreshAlbumAndParent();
    } catch (err) {
      setSubmitMessage({ type: "error", text: err?.response?.data?.error || "Thao tác thất bại." });
    } finally {
      setIsPending(false);
    }
  };

  const handleDownloadAllZip = async () => {
    if (!currentAlbum) return;
    setIsDownloadingZip(true);
    setSubmitMessage(null);
    try {
      const response = await axiosClient.get(`/api/albums/${currentAlbum.id}/download`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/zip" });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      const safeTitle = (currentAlbum.title || "Album")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9_-]/g, "_");
      link.download = `BoStudio_${safeTitle}_HQ.zip`;
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(downloadUrl);
      document.body.removeChild(link);
    } catch (err) {
      let errMsg = "Có lỗi xảy ra trong quá trình nén và tải file ZIP.";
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
    } finally {
      setIsDownloadingZip(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {albums.length >1 && (
        <div className="flex overflow-x-auto gap-3 pb-2">
          {albums.map((album) => (
            <button
              key={album.id}
              onClick={() => {
                setSelectedAlbumId(album.id);
                setIsRevisionMode(false);
                setSubmitMessage(null);
              }}
              className={`px-5 py-3 rounded-2xl text-left border transition-all flex-shrink-0 cursor-pointer ${
                currentAlbum?.id === album.id
                  ? "bg-white border-[#8B9E7B] shadow-md ring-2 ring-[#8B9E7B]/20"
                  : "bg-white/60 border-[#DDD8CC] hover:bg-white"
              }`}
            >
              <p className="font-semibold text-sm text-[#1E231D]">{album.title}</p>
              <p className="text-xs text-[#8C9488] mt-0.5">{album.photosCount ?? album.photos.length} ảnh · {album.booking.serviceName}</p>
            </button>
          ))}
        </div>
      )}

      {currentAlbum && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DDD8CC] shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-[#DDD8CC]">
              <div>
                <div className="flex flex-wrap items-center gap-3 mb-2">
                  <h3 className="font-serif text-2xl font-bold text-[#1E231D]">{currentAlbum.title}</h3>
                  {currentAlbum.status === "CHO_KHACH_DUYET" && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#E07A5F]/15 text-[#E07A5F] border border-[#E07A5F]/30">
                      <AlertCircle className="w-3.5 h-3.5" />Cần bạn duyệt ảnh
                    </span>
                  )}
                  {currentAlbum.status === "DANG_RETOUCH" && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#8B9E7B]/20 text-[#3E5C3B] border border-[#8B9E7B]/40">
                      <Clock className="w-3.5 h-3.5" />Studio đang hậu kỳ
                    </span>
                  )}
                  {currentAlbum.status === "HOAN_THANH" && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" />Hoàn thành — Bản chất lượng cao
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#4F564D]">
                  Gói chụp: <strong>{currentAlbum.booking.serviceName}</strong>
                  {currentAlbum.booking.conceptName && ` · Concept: ${currentAlbum.booking.conceptName}`}
                  {` · Thợ chụp: ${currentAlbum.booking.photographerName}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {currentAlbum.status === "CHO_KHACH_DUYET" && (
                  <>
                    {activePhotos.length >0 && (
                      <button
                        type="button"
                        onClick={() =>handleApproveAlbum(true)}
                        disabled={isPending}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Ưng ý toàn bộ ảnh gốc — Nhận luôn
                      </button>
                    )}
                    <button
                      onClick={handleSubmitSelection}
                      disabled={isPending || selectedCount === 0}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      {isPending ? "Đang gửi..." : `Gửi chỉnh sửa (${selectedCount}/${includedCount} ảnh)`}
                    </button>
                  </>
                )}
                {currentAlbum.status === "HOAN_THANH" && (
                  <button
                    onClick={handleDownloadAllZip}
                    disabled={isDownloadingZip}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-sm font-semibold shadow-md cursor-pointer disabled:opacity-75"
                  >
                    {isDownloadingZip ? <><Loader2 className="w-4 h-4 animate-spin" />Đang nén file ZIP...</> : <><Download className="w-4 h-4" />Tải toàn bộ album (.ZIP)</>}
                  </button>
                )}
              </div>
            </div>

            {/* Thanh định mức Retouch theo gói */}
            {currentAlbum.status === "CHO_KHACH_DUYET" && (
              <div className={`mt-4 p-4 rounded-2xl text-xs border flex flex-wrap items-center justify-between gap-2 ${
                extraPhotosCount >0 ? "bg-amber-50 border-amber-300 text-amber-950" : "bg-[#FAF9F5] border-[#DDD8CC] text-[#4F564D]"
              }`}>
                <span>
                   Định mức gói của bạn gồm <strong>{includedCount} ảnh chỉnh sửa miễn phí</strong> (chọn thêm: {formatVND(extraPrice)}/ảnh).
                </span>
                {extraPhotosCount >0 && (
                  <span className="font-bold text-[#E07A5F]">
                    Vượt {extraPhotosCount} ảnh → Phụ thu dự kiến: +{formatVND(estimatedExtraFee)}
                  </span>
                )}
              </div>
            )}

            {submitMessage && (
              <div className={`mt-4 p-4 rounded-2xl text-sm flex items-start gap-3 ${submitMessage.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <span>{submitMessage.text}</span>
              </div>
            )}

            {/* THANH ĐIỀU KHIỂN CHẾ ĐỘ CHỌN TỪNG ẢNH CẦN SỬA LẠI */}
            {isRevisionMode && (
              <div className="mt-5 p-5 rounded-3xl bg-amber-50 border-2 border-amber-400 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <RotateCcw className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-amber-950 text-sm">
                      Chế độ chọn ảnh cần chỉnh sửa thêm (chỉ áp dụng trên các ảnh đã chọn hậu kỳ)
                    </h4>
                    <p className="text-xs text-amber-800 mt-1">
                      Hãy <strong>tick chọn từng bức ảnh</strong>bạn chưa ưng bên dưới và bấm <strong>&ldquo;Ghi chú sửa lại&rdquo;</strong>để dặn thợ hậu kỳ chi tiết, sau đó bấm Gửi yêu cầu.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>setIsRevisionMode(false)}
                    className="px-4 py-2.5 rounded-full border border-amber-400 text-amber-900 bg-white text-xs font-semibold cursor-pointer"
                  >
                    Huỷ
                  </button>
                  <button
                    type="button"
                    disabled={isPending || revisionPickedList.length === 0}
                    onClick={handleSubmitPerPhotoRevisions}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] disabled:opacity-50 text-white text-xs font-bold shadow-md cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Gửi yêu cầu sửa ({revisionPickedList.length} ảnh)
                  </button>
                </div>
              </div>
            )}

            {/* BANNER NGHIỆM THU (khi không ở chế độ chọn sửa lại) */}
            {!isRevisionMode && currentAlbum.status === "DANG_RETOUCH" && (currentAlbum.customerApproved || hasRetouchedPhotos) && (
              currentAlbum.customerApproved ? (
                <div className="mt-5 p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-800 flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>
                    Bạn đã bấm <strong>Xác nhận hài lòng</strong>. Studio sẽ hoàn tất đối soát quyết toán và mở quyền tải bộ ảnh chất lượng cao không watermark cho bạn.
                  </span>
                </div>
              ) : pendingRevisionPhotosCount >0 ? (
                <div className="mt-5 p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <span>
                      Studio đang tiến hành chỉnh sửa lại <strong>{pendingRevisionPhotosCount} bức ảnh</strong>theo yêu cầu của bạn. Khi hoàn tất, hệ thống sẽ thông báo để bạn vào nghiệm thu lại.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleEnterRevisionMode}
                    className="text-xs font-bold text-[#E07A5F] hover:underline cursor-pointer"
                  >
                    Cập nhật thêm ghi chú sửa
                  </button>
                </div>
              ) : (
                <div className="mt-5 p-5 rounded-3xl bg-gradient-to-r from-emerald-50 via-emerald-50/50 to-[#FAF9F5] border-2 border-emerald-400 text-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-emerald-950 text-sm md:text-base">
                        Studio đã hoàn thành bản chỉnh sửa (có watermark xem trước)!
                      </h4>
                      <p className="text-xs text-emerald-800 mt-1">
                        Mời bạn kiểm tra kỹ các bức ảnh có nhãn <strong>&ldquo;Đã chỉnh sửa&rdquo;</strong> bên dưới. Nếu đã ưng ý hãy bấm Xác nhận; nếu cần chỉnh thêm bức nào hãy bấm Yêu cầu sửa thêm để tick chọn trực tiếp từng ảnh.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleEnterRevisionMode}
                      disabled={isPending}
                      className="px-4 py-2.5 rounded-full border border-amber-500 text-amber-900 bg-amber-50 hover:bg-amber-100 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />Yêu cầu sửa thêm
                    </button>
                    <button
                      type="button"
                      onClick={() =>handleApproveAlbum(false)}
                      disabled={isPending}
                      className="px-5 py-2.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-md flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />Tôi đã hài lòng
                    </button>
                  </div>
                </div>
              )
            )}

            {!isRevisionMode && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#DDD8CC]/60">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>setFilterMode("all")}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${filterMode === "all" ? "bg-[#8B9E7B] text-white" : "bg-[#FAF9F5] text-[#4F564D]"}`}
                  >
                    Tất cả ({activePhotos.length})
                  </button>
                  <button
                    onClick={() =>setFilterMode("selected")}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${filterMode === "selected" ? "bg-[#E07A5F] text-white" : "bg-[#FAF9F5] text-[#4F564D]"}`}
                  >
                    Đã tick chọn ({selectedCount})
                  </button>
                </div>
                <div className="text-xs text-[#8C9488]">
                  Đang hiển thị <strong>{displayedPhotos.length}</strong> / {activePhotos.length} bức ảnh
                </div>
              </div>
            )}
          </div>

          {loadingAlbumId === currentAlbum.id ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-[#DDD8CC] shadow-sm text-sm text-[#4F564D] flex items-center justify-center gap-2.5">
              <Loader2 className="w-4 h-4 animate-spin text-[#3E5C3B]" />
              <span>Đang tải bộ ảnh của bạn...</span>
            </div>
          ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {displayedPhotos.map((photo, idx) => {
              const displayUrl =
                currentAlbum.status === "HOAN_THANH"
                  ? withToken(photo.finalUrl || photo.cleanUrl || photo.watermarkUrl)
                  : photo.watermarkUrl;
              const downloadUrl = withToken(photo.finalUrl || photo.cleanUrl || photo.watermarkUrl, true);
              const isPickedForRevision = Boolean(revisionSelectedIds[photo.id]);

              return (
                <div
                  key={photo.id}
                  className={`group relative bg-white rounded-2xl overflow-hidden border-2 transition-all duration-300 shadow-sm ${
                    isRevisionMode && isPickedForRevision
                      ? "border-amber-500 ring-2 ring-amber-400/40 shadow-md"
                      : photo.needsRevision
                      ? "border-amber-400 shadow-md"
                      : photo.isSelected
                      ? "border-[#E07A5F] ring-2 ring-[#E07A5F]/20 shadow-md"
                      : "border-[#DDD8CC] hover:border-[#8B9E7B]"
                  }`}
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-neutral-100">
                    <img src={displayUrl} alt={`Ảnh số ${idx + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"loading="lazy" />

                    {/* Nhãn trạng thái ảnh */}
                    {photo.needsRevision && !isRevisionMode ? (
                      <span className="absolute bottom-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white shadow flex items-center gap-1">
                        <AlertTriangle className="w-2.5 h-2.5" />Đang chờ sửa lại
                      </span>
                    ) : (photo.isRetouched || photo.finalUrl) ? (
                      <span className="absolute bottom-2.5 left-2.5 z-10 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white shadow flex items-center gap-1">
                        <Sparkles className="w-2.5 h-2.5" />Đã chỉnh sửa
                      </span>
                    ) : null}

                    {needsCssWatermarkOverlay(displayUrl) && (
                      <div className="watermark-overlay absolute inset-0 pointer-events-none" />
                    )}

                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-10">
                      <button
                        type="button"
                        onClick={() => openPhotoLightbox(photo, "single")}
                        className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                        title="Xem phóng to"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {getBeforeAfterUrls(photo, currentAlbum.status).canCompare && (
                        <button
                          type="button"
                          onClick={() => openPhotoLightbox(photo, "compare")}
                          className="h-8 px-2.5 rounded-full bg-[#3E5C3B]/90 hover:bg-[#2F462D] text-white text-[11px] font-semibold inline-flex items-center gap-1 shadow cursor-pointer"
                          title="So sánh Ảnh gốc và Ảnh đã chỉnh sửa"
                        >
                          <Columns2 className="w-3.5 h-3.5" />
                          <span>So sánh</span>
                        </button>
                      )}
                    </div>

                    {/* Nút tick chọn vòng 1 */}
                    {currentAlbum.status === "CHO_KHACH_DUYET" && (
                      <button
                        onClick={() =>handleToggleSelect(photo)}
                        className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                          photo.isSelected ? "bg-[#E07A5F] text-white shadow-md scale-105" : "bg-white/80 hover:bg-white text-neutral-400 border border-neutral-300"
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                      </button>
                    )}

                    {/* Nút tick chọn ảnh cần sửa lại ở chế độ Revision */}
                    {isRevisionMode && (
                      <button
                        type="button"
                        onClick={() =>handleToggleRevisionPhoto(photo.id)}
                        className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                          isPickedForRevision
                            ? "bg-amber-500 text-white shadow-md scale-105"
                            : "bg-white/90 hover:bg-white text-neutral-400 border border-neutral-300"
                        }`}
                        title={isPickedForRevision ? "Bỏ chọn sửa lại" : "Tick chọn ảnh cần sửa lại"}
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                      </button>
                    )}

                    {currentAlbum.status === "HOAN_THANH" && (
                      <a
                        href={downloadUrl}
                        download={`BoStudio_${photo.id.slice(0, 8)}.jpg`}
                        className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#3E5C3B] flex items-center justify-center shadow-md"
                        title="Tải ảnh sạch độ nét cao"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                    )}
                  </div>

                  {/* Phần chân ảnh: Ghi chú vòng 1 hoặc Ghi chú sửa lại */}
                  <div className="p-3 bg-white space-y-2">
                    {isRevisionMode ? (
                      revisionNotes[photo.id] ? (
                        <div className="bg-amber-50 rounded-xl p-2.5 border border-amber-300">
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span className="font-semibold text-amber-800 flex items-center gap-1">
                              <RotateCcw className="w-3 h-3" />Ghi chú sửa lại:
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRevNotePhotoId(photo.id);
                                setRevNoteInput(revisionNotes[photo.id] || "");
                              }}
                              className="text-[#3E5C3B] hover:underline cursor-pointer"
                            >
                              Sửa
                            </button>
                          </div>
                          <p className="text-xs text-amber-950 line-clamp-2">{revisionNotes[photo.id]}</p>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRevNotePhotoId(photo.id);
                            setRevNoteInput("");
                          }}
                          className="w-full py-1.5 px-2 rounded-xl border border-dashed border-amber-400 hover:bg-amber-50 text-amber-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />Nhập ghi chú sửa lại
                        </button>
                      )
                    ) : (
                      <>
                        {photo.needsRevision && photo.revisionNote && (
                          <div className="bg-amber-50 rounded-xl p-2.5 border border-amber-300">
                            <span className="text-[11px] font-bold text-amber-800 block mb-0.5">
                               Yêu cầu sửa lại đã gửi:
                            </span>
                            <p className="text-xs text-amber-950 line-clamp-2">{photo.revisionNote}</p>
                          </div>
                        )}
                        {photo.clientNote ? (
                          <div className="bg-[#FAF9F5] rounded-xl p-2.5 border border-[#DDD8CC]/60">
                            <div className="flex items-center justify-between text-[11px] text-[#8C9488] mb-1">
                              <span className="flex items-center gap-1 font-medium text-[#E07A5F]">
                                <MessageSquare className="w-3 h-3" />Yêu cầu:
                              </span>
                              {currentAlbum.status === "CHO_KHACH_DUYET" && (
                                <button
                                  onClick={() => {
                                    setEditingNotePhotoId(photo.id);
                                    setNoteText(photo.clientNote || "");
                                  }}
                                  className="text-[#3E5C3B] hover:underline cursor-pointer"
                                >
                                  Sửa
                                </button>
                              )}
                            </div>
                            <p className="text-xs text-[#1E231D] line-clamp-2">{photo.clientNote}</p>
                          </div>
                        ) : (
                          currentAlbum.status === "CHO_KHACH_DUYET" && (
                            <button
                              onClick={() => {
                                setEditingNotePhotoId(photo.id);
                                setNoteText("");
                              }}
                              className="w-full py-1.5 px-2 rounded-xl border border-dashed border-[#DDD8CC] hover:border-[#8B9E7B] text-neutral-500 hover:text-[#3E5C3B] text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />Thêm ghi chú chỉnh sửa
                            </button>
                          )
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* Modal nhập ghi chú vòng 1 */}
      {editingNotePhotoId && (
        <div className="fixed inset-0 z-[9998] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DDD8CC]">
            <div className="flex items-center justify-between pb-4 border-b border-[#DDD8CC] mb-4">
              <h4 className="font-serif font-bold text-lg text-[#1E231D]">Ghi chú cho thợ hậu kỳ</h4>
              <button onClick={() =>setEditingNotePhotoId(null)} className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <textarea
              rows={4}
              value={noteText}
              onChange={(e) =>setNoteText(e.target.value)}
              placeholder="Nhập yêu cầu chỉnh sửa (bóp eo, làm sáng da, xóa vật thừa...)"
              className="w-full p-3 rounded-2xl border border-[#DDD8CC] text-sm focus:outline-none focus:border-[#8B9E7B] resize-none mb-4"
            />
            <div className="flex justify-end gap-3">
              <button onClick={() =>setEditingNotePhotoId(null)} className="px-4 py-2 rounded-full border border-[#DDD8CC] text-sm cursor-pointer">Huỷ</button>
              <button onClick={() =>handleSaveNote(editingNotePhotoId)} className="px-5 py-2 rounded-full bg-[#E07A5F] text-white text-sm font-semibold cursor-pointer">Lưu ghi chú</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal nhập ghi chú sửa lại riêng cho từng ảnh */}
      {editingRevNotePhotoId && (
        <div className="fixed inset-0 z-[9998] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-amber-300">
            <div className="flex items-center justify-between pb-4 border-b border-[#DDD8CC] mb-4">
              <h4 className="font-serif font-bold text-lg text-amber-950">Ghi chú chỉnh sửa lại cho bức ảnh này</h4>
              <button onClick={() =>setEditingRevNotePhotoId(null)} className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <textarea
              rows={4}
              value={revNoteInput}
              onChange={(e) =>setRevNoteInput(e.target.value)}
              placeholder="Ví dụ: Tăng sáng thêm một chút, giảm độ vàng da, xóa chi tiết thừa bên trái..."
              className="w-full p-3 rounded-2xl border border-amber-300 text-sm focus:outline-none focus:border-amber-500 resize-none mb-4"
            />
            <div className="flex justify-end gap-3">
              <button onClick={() =>setEditingRevNotePhotoId(null)} className="px-4 py-2 rounded-full border border-[#DDD8CC] text-sm cursor-pointer">Huỷ</button>
              <button onClick={() =>handleSaveRevNote(editingRevNotePhotoId)} className="px-5 py-2 rounded-full bg-amber-600 text-white text-sm font-semibold cursor-pointer">Lưu yêu cầu sửa</button>
            </div>
          </div>
        </div>
      )}

      {previewPhoto &&
        (() => {
          const { beforeUrl, afterUrl, canCompare } = getBeforeAfterUrls(previewPhoto, currentAlbum?.status);
          const isCompareActive = canCompare && previewMode === "compare";
          return createPortal(
            <div
              className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6"
              onClick={() => setPreviewPhoto(null)}
              role="dialog"
              aria-modal="true"
            >
              <div
                className="w-full max-w-6xl flex flex-wrap items-center justify-between gap-3 pb-3 shrink-0 z-20"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-2 text-white min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E07A5F] shrink-0" />
                  <span className="text-sm font-semibold truncate">
                    {isCompareActive
                      ? "So sánh song song: Ảnh gốc và Ảnh đã chỉnh sửa"
                      : currentAlbum?.status === "HOAN_THANH"
                      ? "Xem ảnh thành phẩm độ phân giải cao"
                      : "Xem chi tiết bức ảnh (Bản duyệt có watermark)"}
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  {canCompare && (
                    <div className="inline-flex items-center p-1 rounded-full bg-white/10 border border-white/15">
                      <button
                        type="button"
                        onClick={() => setPreviewMode("compare")}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          isCompareActive ? "bg-[#3E5C3B] text-white shadow" : "text-white/75 hover:text-white"
                        }`}
                      >
                        <Columns2 className="w-3.5 h-3.5" />
                        <span>So sánh song song</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode("single")}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          !isCompareActive ? "bg-white text-[#1E231D] shadow" : "text-white/75 hover:text-white"
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Xem ảnh đơn</span>
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setPreviewPhoto(null)}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white text-xs sm:text-sm font-bold shadow-xl cursor-pointer shrink-0 transition-transform hover:scale-105"
                    title="Thoát xem ảnh (ESC)"
                  >
                    <X className="w-4 h-4 stroke-[2.5]" />
                    <span>Thoát (ESC)</span>
                  </button>
                </div>
              </div>

              <div
                className={`relative flex-1 min-h-0 ${isCompareActive ? "max-w-6xl" : "max-w-5xl"} w-full my-2 flex items-center justify-center overflow-y-auto`}
                onClick={(e) => e.stopPropagation()}
              >
                {isCompareActive ? (
                  <BeforeAfterSlider
                    beforeSrc={beforeUrl}
                    afterSrc={afterUrl}
                    beforeLabel="Ảnh gốc (Trước chỉnh sửa)"
                    afterLabel="Ảnh đã chỉnh sửa (Sau hậu kỳ)"
                    showWatermark={needsCssWatermarkOverlay(afterUrl)}
                  />
                ) : (
                  <>
                    <img
                      src={afterUrl}
                      alt="Xem phóng to"
                      className="max-h-[82vh] max-w-full object-contain select-none rounded-lg"
                    />
                    {needsCssWatermarkOverlay(afterUrl) && (
                      <div className="watermark-overlay absolute inset-0 pointer-events-none" />
                    )}
                  </>
                )}
              </div>
            </div>,
            document.body
          );
        })()}
    </div>
  );
}
