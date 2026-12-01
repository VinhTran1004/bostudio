import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, X } from "lucide-react";
import axiosClient, { TOKEN_KEY } from "../../api/axiosClient";

function formatRelativeTime(iso) {
  if (!iso) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Vừa xong";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return new Date(iso).toLocaleDateString("vi-VN");
}

/**
 * Chuông Thông báo Thời gian thực (Server-Sent Events - SSE).
 * Tự kết nối EventSource khi đăng nhập, cập nhật số chưa đọc tức thì và hiển thị toast nổi.
 */
export default function NotificationBell() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [liveToast, setLiveToast] = useState(null);
  const [sseConnected, setSseConnected] = useState(false);
  const containerRef = useRef(null);
  const toastTimerRef = useRef(null);

  const fetchList = useCallback(async () => {
    try {
      const res = await axiosClient.get("/api/notifications");
      setNotifications(res.data?.data || []);
      setUnreadCount(Number(res.data?.unreadCount || 0));
    } catch {
      // Bỏ qua khi chưa đăng nhập
    }
  }, []);

  useEffect(() => {
    fetchList();

    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return undefined;

    let cancelled = false;
    let es = null;

    const connectStream = async () => {
      try {
        const res = await axiosClient.post("/api/notifications/stream-token");
        const streamToken = res.data?.streamToken;
        if (cancelled || !streamToken) return;

        const apiBase = import.meta.env.VITE_API_URL || "";
        const streamUrl = `${apiBase}/api/notifications/stream?token=${encodeURIComponent(streamToken)}`;
        es = new EventSource(streamUrl);

        es.addEventListener("connected", () => {
          setSseConnected(true);
        });

        es.addEventListener("notification", (event) => {
          try {
            const item = JSON.parse(event.data);
            setNotifications((prev) => [item, ...prev.filter((x) => x.id !== item.id)].slice(0, 30));
            setUnreadCount((c) => c + 1);
            setLiveToast(item);
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
            toastTimerRef.current = setTimeout(() => setLiveToast(null), 5000);
          } catch {
            // Ignore malformed event
          }
        });

        es.onerror = () => {
          setSseConnected(false);
        };
      } catch {
        setSseConnected(false);
      }
    };

    connectStream();

    return () => {
      cancelled = true;
      if (es) es.close();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [fetchList]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleClickItem = async (item) => {
    setIsOpen(false);
    if (!item.isRead) {
      setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      axiosClient.patch(`/api/notifications/${item.id}/read`).catch(() => {});
    }
    if (item.link) {
      navigate(item.link);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await axiosClient.patch("/api/notifications/read-all");
    } catch {
      fetchList();
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="relative w-10 h-10 rounded-full border border-[#DDD8CC] bg-white/80 hover:bg-white text-[#3E5C3B] flex items-center justify-center transition-colors cursor-pointer"
        title={sseConnected ? "Thông báo thời gian thực (Đang kết nối)" : "Thông báo"}
        aria-label="Mở thông báo"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E07A5F] text-white text-[10px] font-bold flex items-center justify-center shadow">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-[#DDD8CC] overflow-hidden z-50 animate-fade-in">
          <div className="px-4 py-3 bg-[#FAF9F5] border-b border-[#DDD8CC] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#1E231D]">Thông báo</span>
              <span
                className={`w-2 h-2 rounded-full ${sseConnected ? "bg-emerald-500" : "bg-neutral-300"}`}
                title={sseConnected ? "Kết nối SSE thời gian thực ổn định" : "Đang kết nối lại..."}
              />
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3E5C3B] hover:text-[#E07A5F] cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Đọc tất cả</span>
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-[#DDD8CC]/60">
            {notifications.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-[#8C9488]">
                Chưa có thông báo nào.
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleClickItem(item)}
                  className={`w-full text-left px-4 py-3 hover:bg-[#FAF9F5] transition-colors cursor-pointer flex items-start gap-2.5 ${
                    item.isRead ? "bg-white" : "bg-[#8B9E7B]/8"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      item.isRead ? "bg-transparent" : "bg-[#E07A5F]"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#1E231D] truncate">{item.title}</p>
                      <span className="text-[10px] text-[#8C9488] shrink-0">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[#4F564D] mt-0.5 line-clamp-2 leading-relaxed">
                      {item.message}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Toast thông báo nổi thời gian thực */}
      {liveToast && (
        <div className="fixed bottom-5 right-5 z-[9990] max-w-sm w-full bg-[#1E231D] text-white rounded-2xl p-4 shadow-2xl border border-white/15 flex items-start gap-3 animate-fade-in">
          <div className="w-9 h-9 rounded-xl bg-[#E07A5F] text-white flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div
            className="min-w-0 flex-1 cursor-pointer"
            onClick={() => {
              const target = liveToast;
              setLiveToast(null);
              handleClickItem(target);
            }}
          >
            <p className="text-xs font-bold text-white">{liveToast.title}</p>
            <p className="text-xs text-white/80 mt-0.5 line-clamp-2">{liveToast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            className="text-white/60 hover:text-white cursor-pointer"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
