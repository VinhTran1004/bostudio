import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import axiosClient, { TOKEN_KEY } from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import { useToast } from "../../context/ToastContext";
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
  const [selectedAlbumId, setSelectedAlbumId] = useState(
    albums.length > 0 ? albums[0].id : ""
  );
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
  const toast = useToast();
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
    return `${url}${sep}token=${encodeURIComponent(currentMediaToken)}${
      download ? "&download=1" : ""
    }`;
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
  }, [albums]);

  useEffect(() => {
    if (!selectedAlbumId && albums.length > 0) {
      setSelectedAlbumId(albums[0].id);
    }
  }, [albums, selectedAlbumId]);

  const activeAlbumReqRef = useRef(0);

  const reloadCurrentAlbumPhotos = async (targetId) => {
    if (!targetId) return;
    const reqId = ++activeAlbumReqRef.current;
    setLoadingAlbumId(targetId);
    try {
      const res = await axiosClient.get(`/api/albums/${targetId}`);
      if (reqId !== activeAlbumReqRef.current) return;
      const detail = res.data?.data;
      if (detail) {
        setLocalPhotos((prev) => ({ ...prev, [targetId]: detail.photos || [] }));
        setLoadedAlbumIds((prev) => ({ ...prev, [targetId]: true }));
        if (detail.mediaToken) {
          setMediaTokenMap((prev) => ({ ...prev, [targetId]: detail.mediaToken }));
        }
      }
    } catch (err) {
      if (reqId === activeAlbumReqRef.current) {
        console.error("Lỗi tải ảnh theo album:", err);
      }
    } finally {
      if (reqId === activeAlbumReqRef.current) {
        setLoadingAlbumId("");
      }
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
      <div className="bg-studio-surface rounded-3xl p-10 sm:p-12 text-center border border-studio-border shadow-xs animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-studio-cream text-studio-dark flex items-center justify-center mx-auto mb-4">
          <ImageIcon className="w-8 h-8" aria-hidden="true" />
        </div>
        <h3 className="text-xl sm:text-2xl font-serif font-bold text-studio-text mb-2">
          Chưa có album ảnh nào sẵn sàng
        </h3>
        <p className="text-studio-muted max-w-md mx-auto text-sm leading-relaxed">
          Sau khi hoàn thành buổi chụp tại studio, nhiếp ảnh gia sẽ tải ảnh nháp
          lên cổng duyệt tại đây để bạn chọn ảnh chỉnh sửa.
        </p>
      </div>
    );
  }

  const currentAlbum = albums.find((a) => a.id === selectedAlbumId) || albums[0];
  const activePhotos = currentAlbum ? localPhotos[currentAlbum.id] || [] : [];
  const selectedCount = activePhotos.filter((p) => p.isSelected).length;
  const pendingRevisionPhotosCount = activePhotos.filter(
    (p) => p.needsRevision
  ).length;
  const hasRetouchedPhotos = activePhotos.some(
    (p) => p.isRetouched || p.finalUrl !== null
  );

  // Khi đang ở chế độ chọn ảnh sửa lại -> chỉ hiển thị các ảnh đã chọn/đã retouch
  const displayedPhotos = activePhotos.filter((p) => {
    if (isRevisionMode) return p.isSelected || p.isRetouched;
    if (filterMode === "selected") return p.isSelected;
    return true;
  });

  const revisionPickedList = Object.keys(revisionSelectedIds).filter(
    (pid) => revisionSelectedIds[pid]
  );

  // Chỉ phủ lớp CSS watermark dự phòng cho các URL mẫu bên ngoài (Unsplash seed) chưa qua Sharp đóng dấu vật lý
  const needsCssWatermarkOverlay = (url) =>
    currentAlbum?.status !== "HOAN_THANH" &&
    Boolean(url && /^https?:\/\//i.test(url));
  const includedCount = Number(currentAlbum?.booking?.includedRetouchCount ?? 10);
  const extraPrice = Number(currentAlbum?.booking?.extraRetouchPrice ?? 50000);
  const extraPhotosCount = Math.max(0, selectedCount - includedCount);
  const estimatedExtraFee = extraPhotosCount * extraPrice;
  const quotaPct =
    includedCount > 0 ? Math.min(100, Math.round((selectedCount / includedCount) * 100)) : 0;

  const handleToggleSelect = async (photo) => {
    if (!currentAlbum || currentAlbum.status !== "CHO_KHACH_DUYET") return;
    const newSelected = !photo.isSelected;
    setLocalPhotos((prev) => ({
      ...prev,
      [currentAlbum.id]: prev[currentAlbum.id].map((p) =>
        p.id === photo.id ? { ...p, isSelected: newSelected } : p
      ),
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
    const currentPhoto = activePhotos.find((p) => p.id === photoId);
    const isSelected = currentPhoto ? currentPhoto.isSelected : true;
    setLocalPhotos((prev) => ({
      ...prev,
      [currentAlbum.id]: prev[currentAlbum.id].map((p) =>
        p.id === photoId ? { ...p, clientNote: noteText } : p
      ),
    }));
    try {
      await axiosClient.patch(`/api/photos/${photoId}/selection`, {
        isSelected,
        clientNote: noteText,
      });
      setEditingNotePhotoId(null);
    } catch (err) {
      toast.error(err?.response?.data?.error || "Không thể lưu ghi chú.");
    }
  };

  const handleSubmitSelection = async () => {
    if (!currentAlbum) return;
    if (selectedCount === 0) {
      setSubmitMessage({
        type: "error",
        text: "Vui lòng tick chọn ít nhất 1 ảnh trước khi gửi danh sách cho Studio.",
      });
      return;
    }
    const feeMsg =
      estimatedExtraFee > 0
        ? `\n\nLưu ý: Bạn chọn vượt ${extraPhotosCount} ảnh so với định mức gói (${includedCount} ảnh). Phụ thu thêm: +${formatVND(
            estimatedExtraFee
          )}.`
        : "";
    if (
      !confirm(
        `Bạn có chắc chắn muốn gửi danh sách ${selectedCount} ảnh đã chọn cho Bơ Studio xử lý hậu kỳ không?${feeMsg}`
      )
    )
      return;

    setIsPending(true);
    try {
      const res = await axiosClient.post(`/api/albums/${currentAlbum.id}/submit`);
      setSubmitMessage({
        type: "success",
        text:
          res.data?.message ||
          `Đã gửi thành công danh sách ${selectedCount} ảnh cho Studio!`,
      });
      await refreshAlbumAndParent();
    } catch (err) {
      setSubmitMessage({
        type: "error",
        text:
          err?.response?.data?.error || "Gửi thất bại, vui lòng thử lại sau.",
      });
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
      setSubmitMessage({
        type: "error",
        text: "Vui lòng tick chọn ít nhất 1 ảnh cần chỉnh sửa lại trước khi gửi.",
      });
      return;
    }
    if (
      !confirm(
        `Gửi yêu cầu chỉnh sửa lại cho ${revisionPickedList.length} bức ảnh đã chọn tới Bơ Studio?`
      )
    )
      return;

    setIsPending(true);
    try {
      const payload = revisionPickedList.map((photoId) => ({
        photoId,
        note:
          (revisionNotes[photoId] || "").trim() ||
          "Nhờ Studio chỉnh sửa kỹ lại ảnh này",
      }));
      const res = await axiosClient.post(
        `/api/albums/${currentAlbum.id}/request-revision`,
        {
          revisions: payload,
        }
      );
      setIsRevisionMode(false);
      setRevisionSelectedIds({});
      setRevisionNotes({});
      setSubmitMessage({ type: "success", text: res.data?.message });
      await refreshAlbumAndParent();
    } catch (err) {
      setSubmitMessage({
        type: "error",
        text:
          err?.response?.data?.error ||
          "Không thể gửi yêu cầu chỉnh sửa lại.",
      });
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
      const res = await axiosClient.post(
        `/api/albums/${currentAlbum.id}/approve`
      );
      setSubmitMessage({
        type: "success",
        text:
          res.data?.message ||
          "Đã xác nhận hài lòng thành công! Bơ Studio đã nhận được thông báo nghiệm thu của bạn.",
      });
      await refreshAlbumAndParent();
    } catch (err) {
      setSubmitMessage({
        type: "error",
        text: err?.response?.data?.error || "Thao tác thất bại.",
      });
    } finally {
      setIsPending(false);
    }
  };

  const handleDownloadAllZip = async () => {
    if (!currentAlbum) return;
    setIsDownloadingZip(true);
    setSubmitMessage(null);
    try {
      const response = await axiosClient.get(
        `/api/albums/${currentAlbum.id}/download`,
        {
          responseType: "blob",
        }
      );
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
      toast.error(errMsg);
    } finally {
      setIsDownloadingZip(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      {/* Bộ chọn Album khi khách có nhiều bộ ảnh */}
      {albums.length > 1 && (
        <div
          role="tablist"
          aria-label="Chọn bộ ảnh duyệt"
          className="flex overflow-x-auto gap-3 pb-2"
        >
          {albums.map((album) => {
            const isSelectedAlbum = currentAlbum?.id === album.id;
            return (
              <button
                key={album.id}
                role="tab"
                type="button"
                aria-selected={isSelectedAlbum}
                onClick={() => {
                  setSelectedAlbumId(album.id);
                  setIsRevisionMode(false);
                  setSubmitMessage(null);
                }}
                className={`min-h-[44px] px-5 py-3 rounded-2xl text-left border transition-all shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary ${
                  isSelectedAlbum
                    ? "bg-studio-surface border-studio-dark shadow-sm ring-2 ring-studio-primary/30"
                    : "bg-studio-cream-soft border-studio-border hover:bg-studio-surface hover:border-studio-primary"
                }`}
              >
                <p className="font-semibold text-sm text-studio-text">
                  {album.title}
                </p>
                <p className="text-xs text-studio-muted mt-0.5 tabular-nums">
                  {album.photosCount ?? album.photos.length} ảnh ·{" "}
                  {album.booking.serviceName}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {currentAlbum && (
        <div className="space-y-6">
          {/* Thẻ thông tin & điều khiển Album */}
          <div className="bg-studio-surface rounded-3xl p-5 sm:p-8 border border-studio-border shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-6 border-b border-studio-border">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-serif text-2xl sm:text-3xl font-bold text-studio-text">
                    {currentAlbum.title}
                  </h2>
                  {currentAlbum.status === "CHO_KHACH_DUYET" && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-studio-accent/15 text-studio-accent-dark border border-studio-accent/40">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Cần bạn duyệt ảnh</span>
                    </span>
                  )}
                  {currentAlbum.status === "DANG_RETOUCH" && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-studio-cream text-studio-dark border border-studio-primary/50">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Studio đang hậu kỳ</span>
                    </span>
                  )}
                  {currentAlbum.status === "HOAN_THANH" && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-900 border border-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Hoàn thành — Bản chất lượng cao</span>
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-studio-muted">
                  Gói chụp:{" "}
                  <strong className="text-studio-text">
                    {currentAlbum.booking.serviceName}
                  </strong>
                  {currentAlbum.booking.conceptName &&
                    ` · Concept: ${currentAlbum.booking.conceptName}`}
                  {` · Nhiếp ảnh gia: ${currentAlbum.booking.photographerName}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {currentAlbum.status === "CHO_KHACH_DUYET" && (
                  <>
                    {activePhotos.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleApproveAlbum(true)}
                        disabled={isPending}
                        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary focus-visible:ring-offset-2"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Ưng ý toàn bộ ảnh gốc — Nhận luôn</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSubmitSelection}
                      disabled={isPending || selectedCount === 0}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-accent-dark hover:bg-studio-accent disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent-dark focus-visible:ring-offset-2 tabular-nums"
                    >
                      {isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      ) : (
                        <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {isPending
                          ? "Đang gửi..."
                          : `Gửi chỉnh sửa (${selectedCount}/${includedCount} ảnh)`}
                      </span>
                    </button>
                  </>
                )}

                {currentAlbum.status === "HOAN_THANH" && (
                  <button
                    type="button"
                    onClick={handleDownloadAllZip}
                    disabled={isDownloadingZip}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-75 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary focus-visible:ring-offset-2"
                  >
                    {isDownloadingZip ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                        <span>Đang nén file ZIP...</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Tải toàn bộ album (.ZIP)</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Thanh định mức Retouch theo gói */}
            {currentAlbum.status === "CHO_KHACH_DUYET" && (
              <div
                className={`mt-5 p-4 rounded-2xl border space-y-2.5 ${
                  extraPhotosCount > 0
                    ? "bg-amber-50 border-amber-300 text-amber-950"
                    : "bg-studio-cream-soft border-studio-border text-studio-muted"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm tabular-nums">
                  <span>
                    Định mức gói của bạn gồm{" "}
                    <strong className="text-studio-text">
                      {includedCount} ảnh chỉnh sửa miễn phí
                    </strong>{" "}
                    (chọn thêm: {formatVND(extraPrice)}/ảnh).
                  </span>
                  {extraPhotosCount > 0 ? (
                    <span className="font-bold text-studio-accent-dark">
                      Vượt {extraPhotosCount} ảnh · Phụ thu dự kiến: +
                      {formatVND(estimatedExtraFee)}
                    </span>
                  ) : (
                    <span className="font-semibold text-studio-dark">
                      Đã chọn {selectedCount}/{includedCount} ảnh
                    </span>
                  )}
                </div>
                <div
                  className="h-2 w-full rounded-full bg-studio-surface overflow-hidden border border-studio-border/60"
                  aria-hidden="true"
                >
                  <div
                    style={{ width: `${quotaPct}%` }}
                    className={`h-full rounded-full transition-all duration-300 ${
                      extraPhotosCount > 0
                        ? "bg-studio-accent-dark"
                        : "bg-studio-dark"
                    }`}
                  />
                </div>
              </div>
            )}

            {submitMessage && (
              <div
                role={submitMessage.type === "error" ? "alert" : "status"}
                aria-live="polite"
                className={`mt-4 p-4 rounded-2xl text-sm flex items-start gap-3 border ${
                  submitMessage.type === "success"
                    ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                    : "bg-red-50 text-red-800 border-red-200"
                }`}
              >
                {submitMessage.type === "success" ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{submitMessage.text}</span>
              </div>
            )}

            {/* THANH ĐIỀU KHIỂN CHẾ ĐỘ CHỌN TỪNG ẢNH CẦN SỬA LẠI */}
            {isRevisionMode && (
              <div className="mt-5 p-5 rounded-3xl bg-amber-50 border-2 border-amber-400 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
                <div className="flex items-start gap-3">
                  <RotateCcw
                    className="w-5 h-5 text-amber-800 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <h4 className="font-bold text-amber-950 text-sm sm:text-base">
                      Chế độ chọn ảnh cần chỉnh sửa thêm (chỉ áp dụng trên các
                      ảnh đã chọn hậu kỳ)
                    </h4>
                    <p className="text-xs sm:text-sm text-amber-900 mt-1 leading-relaxed">
                      Hãy <strong>tick chọn từng bức ảnh</strong> bạn chưa ưng
                      bên dưới và bấm{" "}
                      <strong>&ldquo;Nhập ghi chú sửa lại&rdquo;</strong> để dặn
                      thợ hậu kỳ chi tiết, sau đó bấm Gửi yêu cầu.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsRevisionMode(false)}
                    className="min-h-[44px] px-4 py-2.5 rounded-full border border-amber-400 text-amber-950 bg-white hover:bg-amber-100/60 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                  >
                    Huỷ
                  </button>
                  <button
                    type="button"
                    disabled={isPending || revisionPickedList.length === 0}
                    onClick={handleSubmitPerPhotoRevisions}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-accent-dark hover:bg-studio-accent disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-colors tabular-nums"
                  >
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Gửi yêu cầu sửa ({revisionPickedList.length} ảnh)</span>
                  </button>
                </div>
              </div>
            )}

            {/* BANNER NGHIỆM THU (khi không ở chế độ chọn sửa lại) */}
            {!isRevisionMode &&
              currentAlbum.status === "DANG_RETOUCH" &&
              (currentAlbum.customerApproved || hasRetouchedPhotos) &&
              (currentAlbum.customerApproved ? (
                <div className="mt-5 p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-xs sm:text-sm text-emerald-900 flex items-center gap-2.5">
                  <CheckCircle2
                    className="w-5 h-5 text-emerald-700 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Bạn đã bấm <strong>Xác nhận hài lòng</strong>. Studio sẽ
                    hoàn tất đối soát quyết toán và mở quyền tải bộ ảnh chất
                    lượng cao không watermark cho bạn.
                  </span>
                </div>
              ) : pendingRevisionPhotosCount > 0 ? (
                <div className="mt-5 p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs sm:text-sm text-amber-950 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Clock
                      className="w-5 h-5 text-amber-700 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      Studio đang tiến hành chỉnh sửa lại{" "}
                      <strong>{pendingRevisionPhotosCount} bức ảnh</strong> theo
                      yêu cầu của bạn. Khi hoàn tất, hệ thống sẽ thông báo để
                      bạn vào nghiệm thu lại.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleEnterRevisionMode}
                    className="min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-bold text-studio-accent-dark hover:bg-amber-100 cursor-pointer transition-colors"
                  >
                    Cập nhật thêm ghi chú sửa
                  </button>
                </div>
              ) : (
                <div className="mt-5 p-5 rounded-3xl bg-studio-cream-soft border-2 border-studio-primary text-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-studio-dark text-white flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h4 className="font-bold text-studio-text text-sm sm:text-base">
                        Studio đã hoàn thành bản chỉnh sửa (có watermark xem
                        trước)
                      </h4>
                      <p className="text-xs sm:text-sm text-studio-muted mt-1 leading-relaxed">
                        Mời bạn kiểm tra kỹ các bức ảnh có nhãn{" "}
                        <strong className="text-studio-text">
                          &ldquo;Đã chỉnh sửa&rdquo;
                        </strong>{" "}
                        và kéo thanh so sánh Trước/Sau. Nếu đã ưng ý hãy bấm Xác
                        nhận; nếu cần chỉnh thêm hãy bấm Yêu cầu sửa thêm.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleEnterRevisionMode}
                      disabled={isPending}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-full border border-amber-500 text-amber-950 bg-amber-50 hover:bg-amber-100 text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Yêu cầu sửa thêm</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApproveAlbum(false)}
                      disabled={isPending}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover text-white text-xs sm:text-sm font-bold shadow-sm whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Tôi đã hài lòng</span>
                    </button>
                  </div>
                </div>
              ))}

            {/* Thanh lọc ảnh */}
            {!isRevisionMode && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-studio-border/80">
                <div
                  role="group"
                  aria-label="Bộ lọc ảnh trong album"
                  className="flex flex-wrap items-center gap-2"
                >
                  <button
                    type="button"
                    aria-pressed={filterMode === "all"}
                    onClick={() => setFilterMode("all")}
                    className={`min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-semibold cursor-pointer transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary ${
                      filterMode === "all"
                        ? "bg-studio-dark text-white shadow-xs"
                        : "bg-studio-cream-soft text-studio-muted border border-studio-border hover:text-studio-text"
                    }`}
                  >
                    Tất cả ({activePhotos.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={filterMode === "selected"}
                    onClick={() => setFilterMode("selected")}
                    className={`min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-semibold cursor-pointer transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent-dark ${
                      filterMode === "selected"
                        ? "bg-studio-accent-dark text-white shadow-xs"
                        : "bg-studio-cream-soft text-studio-muted border border-studio-border hover:text-studio-text"
                    }`}
                  >
                    Đã tick chọn ({selectedCount})
                  </button>
                </div>
                <div className="text-xs sm:text-sm text-studio-muted tabular-nums">
                  Đang hiển thị{" "}
                  <strong className="text-studio-text">
                    {displayedPhotos.length}
                  </strong>{" "}
                  / {activePhotos.length} bức ảnh
                </div>
              </div>
            )}
          </div>

          {/* Lưới ảnh duyệt studio */}
          {loadingAlbumId === currentAlbum.id ? (
            <div
              role="status"
              aria-live="polite"
              className="space-y-4"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 animate-pulse">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div
                    key={n}
                    className="rounded-2xl overflow-hidden bg-studio-surface border border-studio-border"
                  >
                    <div className="aspect-[3/4] bg-studio-cream-soft" />
                    <div className="p-3">
                      <div className="h-9 rounded-xl bg-studio-cream-soft" />
                    </div>
                  </div>
                ))}
              </div>
              <span className="sr-only">Đang tải bộ ảnh của bạn...</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {displayedPhotos.map((photo, idx) => {
                const displayUrl =
                  currentAlbum.status === "HOAN_THANH"
                    ? withToken(
                        photo.finalUrl || photo.cleanUrl || photo.watermarkUrl
                      )
                    : photo.watermarkUrl;
                const downloadUrl = withToken(
                  photo.finalUrl || photo.cleanUrl || photo.watermarkUrl,
                  true
                );
                const isPickedForRevision = Boolean(revisionSelectedIds[photo.id]);
                const canCompare = getBeforeAfterUrls(
                  photo,
                  currentAlbum.status
                ).canCompare;

                return (
                  <div
                    key={photo.id}
                    className={`group relative bg-studio-surface rounded-2xl overflow-hidden border-2 transition-all duration-300 shadow-xs flex flex-col ${
                      isRevisionMode && isPickedForRevision
                        ? "border-amber-500 ring-2 ring-amber-400/40 shadow-md"
                        : photo.needsRevision
                        ? "border-amber-400 shadow-md"
                        : photo.isSelected
                        ? "border-studio-accent-dark ring-2 ring-studio-accent/25 shadow-md"
                        : "border-studio-border hover:border-studio-primary"
                    }`}
                  >
                    <div className="relative aspect-[3/4] overflow-hidden bg-studio-cream-soft">
                      <img
                        src={displayUrl}
                        alt={`Ảnh số ${idx + 1} trong bộ ảnh ${currentAlbum.title}`}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        loading="lazy"
                      />

                      {/* Nhãn trạng thái ảnh */}
                      {photo.needsRevision && !isRevisionMode ? (
                        <span className="absolute bottom-2.5 left-2.5 z-10 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-700 text-white shadow flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Đang chờ sửa lại</span>
                        </span>
                      ) : photo.isRetouched || photo.finalUrl ? (
                        <span className="absolute bottom-2.5 left-2.5 z-10 px-2.5 py-1 rounded-full text-[11px] font-bold bg-studio-dark/95 text-white shadow flex items-center gap-1">
                          <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Đã chỉnh sửa</span>
                        </span>
                      ) : null}

                      {/* Lớp bảo mật watermark dự phòng */}
                      {needsCssWatermarkOverlay(displayUrl) && (
                        <div className="watermark-overlay absolute inset-0 pointer-events-none" />
                      )}

                      {/* Cụm nút xem phóng to & so sánh */}
                      <div className="absolute top-2 left-2 flex items-center gap-1.5 z-10">
                        <button
                          type="button"
                          onClick={() => openPhotoLightbox(photo, "single")}
                          aria-label={`Xem phóng to ảnh số ${idx + 1}`}
                          title="Xem phóng to"
                          className="w-11 h-11 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-cream"
                        >
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        </button>
                        {canCompare && (
                          <button
                            type="button"
                            onClick={() => openPhotoLightbox(photo, "compare")}
                            aria-label={`So sánh ảnh gốc và ảnh đã chỉnh sửa số ${idx + 1}`}
                            title="So sánh Ảnh gốc và Ảnh đã chỉnh sửa"
                            className="min-h-[44px] px-3 rounded-full bg-studio-dark/95 hover:bg-studio-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-cream"
                          >
                            <Columns2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>So sánh</span>
                          </button>
                        )}
                      </div>

                      {/* Nút tick chọn vòng 1 */}
                      {currentAlbum.status === "CHO_KHACH_DUYET" && (
                        <button
                          type="button"
                          onClick={() => handleToggleSelect(photo)}
                          aria-pressed={Boolean(photo.isSelected)}
                          aria-label={
                            photo.isSelected
                              ? `Bỏ chọn ảnh số ${idx + 1}`
                              : `Chọn ảnh số ${idx + 1} để chỉnh sửa`
                          }
                          className={`absolute top-2 right-2 w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-cream ${
                            photo.isSelected
                              ? "bg-studio-accent-dark text-white shadow-md scale-105"
                              : "bg-studio-surface/90 hover:bg-studio-surface text-studio-muted border border-studio-border"
                          }`}
                        >
                          <Check className="w-5 h-5 stroke-[2.75]" aria-hidden="true" />
                        </button>
                      )}

                      {/* Nút tick chọn ảnh cần sửa lại ở chế độ Revision */}
                      {isRevisionMode && (
                        <button
                          type="button"
                          onClick={() => handleToggleRevisionPhoto(photo.id)}
                          aria-pressed={isPickedForRevision}
                          aria-label={
                            isPickedForRevision
                              ? `Bỏ chọn sửa lại ảnh số ${idx + 1}`
                              : `Chọn sửa lại ảnh số ${idx + 1}`
                          }
                          title={
                            isPickedForRevision
                              ? "Bỏ chọn sửa lại"
                              : "Tick chọn ảnh cần sửa lại"
                          }
                          className={`absolute top-2 right-2 w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-cream ${
                            isPickedForRevision
                              ? "bg-amber-600 text-white shadow-md scale-105"
                              : "bg-studio-surface/90 hover:bg-studio-surface text-studio-muted border border-studio-border"
                          }`}
                        >
                          <Check className="w-5 h-5 stroke-[2.75]" aria-hidden="true" />
                        </button>
                      )}

                      {/* Nút tải ảnh đơn chất lượng cao khi hoàn thành */}
                      {currentAlbum.status === "HOAN_THANH" && (
                        <a
                          href={downloadUrl}
                          download={`BoStudio_${photo.id.slice(0, 8)}.jpg`}
                          aria-label={`Tải ảnh số ${idx + 1} độ nét cao`}
                          title="Tải ảnh sạch độ nét cao"
                          className="absolute top-2 right-2 w-11 h-11 rounded-full bg-studio-surface/95 hover:bg-studio-surface text-studio-dark flex items-center justify-center shadow-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary"
                        >
                          <Download className="w-4 h-4" aria-hidden="true" />
                        </a>
                      )}
                    </div>

                    {/* Phần chân ảnh: Ghi chú vòng 1 hoặc Ghi chú sửa lại */}
                    <div className="p-3 bg-studio-surface space-y-2 flex-1 flex flex-col justify-end">
                      {isRevisionMode ? (
                        revisionNotes[photo.id] ? (
                          <div className="bg-amber-50 rounded-xl p-2.5 border border-amber-300">
                            <div className="flex items-center justify-between text-xs mb-1 gap-2">
                              <span className="font-semibold text-amber-900 flex items-center gap-1">
                                <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>Ghi chú sửa lại:</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRevNotePhotoId(photo.id);
                                  setRevNoteInput(revisionNotes[photo.id] || "");
                                }}
                                className="font-semibold text-studio-dark hover:underline cursor-pointer"
                              >
                                Sửa
                              </button>
                            </div>
                            <p className="text-xs text-amber-950 line-clamp-2">
                              {revisionNotes[photo.id]}
                            </p>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRevNotePhotoId(photo.id);
                              setRevNoteInput("");
                            }}
                            className="w-full min-h-[44px] py-2 px-3 rounded-xl border border-dashed border-amber-500 hover:bg-amber-50 text-amber-900 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Nhập ghi chú sửa lại</span>
                          </button>
                        )
                      ) : (
                        <>
                          {photo.needsRevision && photo.revisionNote && (
                            <div className="bg-amber-50 rounded-xl p-2.5 border border-amber-300">
                              <span className="text-xs font-bold text-amber-900 block mb-0.5">
                                Yêu cầu sửa lại đã gửi:
                              </span>
                              <p className="text-xs text-amber-950 line-clamp-2">
                                {photo.revisionNote}
                              </p>
                            </div>
                          )}
                          {photo.clientNote ? (
                            <div className="bg-studio-cream-soft rounded-xl p-2.5 border border-studio-border">
                              <div className="flex items-center justify-between text-xs mb-1 gap-2">
                                <span className="flex items-center gap-1 font-semibold text-studio-accent-dark">
                                  <MessageSquare className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span>Yêu cầu:</span>
                                </span>
                                {currentAlbum.status === "CHO_KHACH_DUYET" && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingNotePhotoId(photo.id);
                                      setNoteText(photo.clientNote || "");
                                    }}
                                    className="font-semibold text-studio-dark hover:underline cursor-pointer"
                                  >
                                    Sửa
                                  </button>
                                )}
                              </div>
                              <p className="text-xs text-studio-text line-clamp-2">
                                {photo.clientNote}
                              </p>
                            </div>
                          ) : (
                            currentAlbum.status === "CHO_KHACH_DUYET" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNotePhotoId(photo.id);
                                  setNoteText("");
                                }}
                                className="w-full min-h-[44px] py-2 px-3 rounded-xl border border-dashed border-studio-border hover:border-studio-primary hover:bg-studio-cream-soft text-studio-muted hover:text-studio-dark text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Thêm ghi chú chỉnh sửa</span>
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
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="note-modal-title"
          className="fixed inset-0 z-[9998] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingNotePhotoId(null)}
        >
          <div
            className="bg-studio-surface rounded-3xl max-w-md w-full p-6 shadow-2xl border border-studio-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-studio-border mb-4">
              <h4
                id="note-modal-title"
                className="font-serif font-bold text-xl text-studio-text"
              >
                Ghi chú cho thợ hậu kỳ
              </h4>
              <button
                type="button"
                aria-label="Đóng hộp thoại ghi chú"
                onClick={() => setEditingNotePhotoId(null)}
                className="w-11 h-11 rounded-full hover:bg-studio-cream-soft text-studio-muted hover:text-studio-text flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <label htmlFor="retouch-note-input" className="sr-only">
              Nội dung ghi chú chỉnh sửa
            </label>
            <textarea
              id="retouch-note-input"
              rows={4}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Nhập yêu cầu chỉnh sửa (bóp eo, làm sáng da, xóa vật thừa...)"
              className="w-full p-3.5 rounded-2xl border border-studio-border bg-studio-surface text-base sm:text-sm text-studio-text placeholder:text-studio-subtle focus:outline-none focus:border-studio-primary focus:ring-2 focus:ring-studio-primary/20 resize-none mb-4"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingNotePhotoId(null)}
                className="min-h-[44px] px-5 py-2.5 rounded-full border border-studio-border text-studio-text hover:bg-studio-cream-soft text-sm font-medium cursor-pointer transition-colors"
              >
                Huỷ
              </button>
              <button
                type="button"
                onClick={() => handleSaveNote(editingNotePhotoId)}
                className="min-h-[44px] px-5 py-2.5 rounded-full bg-studio-accent-dark hover:bg-studio-accent text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                Lưu ghi chú
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal nhập ghi chú sửa lại riêng cho từng ảnh */}
      {editingRevNotePhotoId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rev-note-modal-title"
          className="fixed inset-0 z-[9998] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingRevNotePhotoId(null)}
        >
          <div
            className="bg-studio-surface rounded-3xl max-w-md w-full p-6 shadow-2xl border border-amber-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-studio-border mb-4 gap-2">
              <h4
                id="rev-note-modal-title"
                className="font-serif font-bold text-xl text-amber-950"
              >
                Ghi chú chỉnh sửa lại cho bức ảnh này
              </h4>
              <button
                type="button"
                aria-label="Đóng hộp thoại ghi chú sửa lại"
                onClick={() => setEditingRevNotePhotoId(null)}
                className="w-11 h-11 rounded-full hover:bg-studio-cream-soft text-studio-muted hover:text-studio-text flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <label htmlFor="revision-note-input" className="sr-only">
              Nội dung yêu cầu chỉnh sửa lại
            </label>
            <textarea
              id="revision-note-input"
              rows={4}
              value={revNoteInput}
              onChange={(e) => setRevNoteInput(e.target.value)}
              placeholder="Ví dụ: Tăng sáng thêm một chút, giảm độ vàng da, xóa chi tiết thừa bên trái..."
              className="w-full p-3.5 rounded-2xl border border-amber-300 bg-studio-surface text-base sm:text-sm text-studio-text placeholder:text-studio-subtle focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-400/20 resize-none mb-4"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingRevNotePhotoId(null)}
                className="min-h-[44px] px-5 py-2.5 rounded-full border border-studio-border text-studio-text hover:bg-studio-cream-soft text-sm font-medium cursor-pointer transition-colors"
              >
                Huỷ
              </button>
              <button
                type="button"
                onClick={() => handleSaveRevNote(editingRevNotePhotoId)}
                className="min-h-[44px] px-5 py-2.5 rounded-full bg-amber-700 hover:bg-amber-800 text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                Lưu yêu cầu sửa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox xem ảnh & so sánh Trước/Sau */}
      {previewPhoto &&
        (() => {
          const { beforeUrl, afterUrl, canCompare } = getBeforeAfterUrls(
            previewPhoto,
            currentAlbum?.status
          );
          const isCompareActive = canCompare && previewMode === "compare";
          return createPortal(
            <div
              className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6"
              onClick={() => setPreviewPhoto(null)}
              role="dialog"
              aria-modal="true"
              aria-label="Trình xem và so sánh ảnh"
            >
              <div
                className="w-full max-w-6xl flex flex-wrap items-center justify-between gap-3 pb-3 shrink-0 z-20"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-2.5 text-white min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full bg-studio-cream shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold truncate">
                    {isCompareActive
                      ? "So sánh Trước & Sau: Ảnh gốc và Ảnh đã chỉnh sửa"
                      : currentAlbum?.status === "HOAN_THANH"
                      ? "Xem ảnh thành phẩm độ phân giải cao"
                      : "Xem chi tiết bức ảnh (Bản duyệt có watermark)"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {canCompare && (
                    <div
                      role="group"
                      aria-label="Chế độ xem lightbox"
                      className="inline-flex items-center p-1 rounded-full bg-white/10 border border-white/20"
                    >
                      <button
                        type="button"
                        aria-pressed={isCompareActive}
                        onClick={() => setPreviewMode("compare")}
                        className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          isCompareActive
                            ? "bg-studio-dark text-white shadow-sm"
                            : "text-white/80 hover:text-white"
                        }`}
                      >
                        <Columns2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>So sánh Trước / Sau</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={!isCompareActive}
                        onClick={() => setPreviewMode("single")}
                        className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          !isCompareActive
                            ? "bg-studio-surface text-studio-text shadow-sm"
                            : "text-white/80 hover:text-white"
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Xem ảnh đơn</span>
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setPreviewPhoto(null)}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-accent-dark hover:bg-studio-accent text-white text-xs sm:text-sm font-bold shadow-xl cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-cream"
                    title="Thoát xem ảnh (ESC)"
                  >
                    <X className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                    <span>Thoát (ESC)</span>
                  </button>
                </div>
              </div>

              <div
                className={`relative flex-1 min-h-0 ${
                  isCompareActive ? "max-w-6xl" : "max-w-5xl"
                } w-full my-2 flex items-center justify-center overflow-y-auto`}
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
                  <div className="relative inline-block max-w-full">
                    <img
                      src={afterUrl}
                      alt="Xem phóng to bức ảnh"
                      className="max-h-[80vh] max-w-full object-contain select-none rounded-xl"
                    />
                    {needsCssWatermarkOverlay(afterUrl) && (
                      <div className="watermark-overlay absolute inset-0 pointer-events-none" />
                    )}
                  </div>
                )}
              </div>
            </div>,
            document.body
          );
        })()}
    </div>
  );
}
