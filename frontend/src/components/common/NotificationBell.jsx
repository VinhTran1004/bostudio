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
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return undefined;

    fetchList();

    let cancelled = false;
    let es = null;
    let reconnectTimer = null;
    let retryCount = 0;

    const scheduleReconnect = () => {
      if (cancelled) return;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      const delayMs = Math.min(30_000, 3000 * Math.pow(2, retryCount));
      retryCount = Math.min(retryCount + 1, 5);
      reconnectTimer = setTimeout(() => {
        if (!cancelled && localStorage.getItem(TOKEN_KEY)) {
          connectStream();
        }
      }, delayMs);
    };

    const connectStream = async () => {
      if (es) {
        es.close();
        es = null;
      }
      try {
        const res = await axiosClient.post("/api/notifications/stream-token");
        const streamToken = res.data?.streamToken;
        if (cancelled || !streamToken) return;

        const apiBase = import.meta.env.VITE_API_URL || "";
        const streamUrl = `${apiBase}/api/notifications/stream?token=${encodeURIComponent(streamToken)}`;
        es = new EventSource(streamUrl);

        es.addEventListener("connected", () => {
          retryCount = 0;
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
          if (es) {
            es.close();
            es = null;
          }
          scheduleReconnect();
        };
      } catch {
        setSseConnected(false);
        scheduleReconnect();
      }
    };

    connectStream();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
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
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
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

  const unreadLabel =
    unreadCount > 0 ? `Mở thông báo (${unreadCount} chưa đọc)` : "Mở thông báo";

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="relative w-11 h-11 rounded-full border border-studio-border bg-studio-surface/90 hover:bg-studio-surface hover:border-studio-primary text-studio-dark flex items-center justify-center transition-colors cursor-pointer"
        title={sseConnected ? "Thông báo thời gian thực (Đang kết nối)" : "Thông báo"}
        aria-label={unreadLabel}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-live="polite"
            className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-studio-accent-dark text-white text-[10px] font-bold flex items-center justify-center shadow-xs tabular-nums"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Danh sách thông báo"
          className="fixed inset-x-4 top-[76px] sm:absolute sm:inset-auto sm:right-0 sm:mt-2.5 sm:w-96 bg-studio-surface rounded-2xl shadow-2xl border border-studio-border overflow-hidden z-50 animate-fade-in"
        >
          <div className="px-4 py-3 bg-studio-cream-soft border-b border-studio-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-studio-text">Thông báo</span>
              <span
                className={`w-2 h-2 rounded-full ${
                  sseConnected ? "bg-studio-primary-hover" : "bg-studio-border"
                }`}
                title={sseConnected ? "Kết nối thời gian thực ổn định" : "Đang kết nối lại..."}
                aria-hidden="true"
              />
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="min-h-[36px] px-2.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-studio-dark hover:bg-studio-cream transition-colors cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đọc tất cả</span>
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-studio-border/60">
            {notifications.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <div className="w-10 h-10 mx-auto rounded-full bg-studio-cream-soft text-studio-muted flex items-center justify-center">
                  <Bell className="w-4 h-4" aria-hidden="true" />
                </div>
                <p className="text-xs font-medium text-studio-muted">Chưa có thông báo nào.</p>
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleClickItem(item)}
                  className={`w-full text-left px-4 py-3.5 hover:bg-studio-cream-soft/80 transition-colors cursor-pointer flex items-start gap-3 ${
                    item.isRead ? "bg-studio-surface" : "bg-studio-cream/45"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      item.isRead ? "bg-transparent" : "bg-studio-accent-dark"
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-studio-text truncate">{item.title}</p>
                      <span className="text-[11px] text-studio-muted shrink-0 tabular-nums">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-studio-muted mt-1 line-clamp-2 leading-relaxed">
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
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[9990] w-[calc(100vw-2.5rem)] max-w-sm bg-studio-dark text-white rounded-2xl p-4 shadow-2xl border border-studio-cream/25 flex items-start gap-3 animate-fade-in"
        >
          <div className="w-10 h-10 rounded-xl bg-studio-cream text-studio-dark flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" aria-hidden="true" />
          </div>
          <button
            type="button"
            className="min-w-0 flex-1 text-left cursor-pointer"
            onClick={() => {
              const target = liveToast;
              setLiveToast(null);
              handleClickItem(target);
            }}
          >
            <p className="text-xs font-bold text-white">{liveToast.title}</p>
            <p className="text-xs text-studio-cream/90 mt-0.5 line-clamp-2 leading-relaxed">
              {liveToast.message}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            className="w-9 h-9 -mr-1 -mt-1 rounded-full flex items-center justify-center text-studio-cream/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
