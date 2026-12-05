/**
 * @file frontend/src/context/ToastContext.jsx
 * @description Hệ thống thông báo Toast nhẹ nhàng đồng bộ Organic Soft Modern, thay thế window.alert().
 */

import { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from "lucide-react";

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    wrap: "bg-studio-surface/98 border-studio-primary/70 text-studio-text",
    accentBar: "bg-studio-dark",
    iconWrap: "bg-studio-cream text-studio-dark",
    Icon: CheckCircle2,
  },
  error: {
    wrap: "bg-studio-surface/98 border-red-300 text-studio-text",
    accentBar: "bg-red-600",
    iconWrap: "bg-red-50 text-red-700",
    Icon: AlertCircle,
  },
  warning: {
    wrap: "bg-studio-surface/98 border-amber-300 text-studio-text",
    accentBar: "bg-amber-600",
    iconWrap: "bg-amber-50 text-amber-800",
    Icon: AlertTriangle,
  },
  info: {
    wrap: "bg-studio-surface/98 border-studio-border text-studio-text",
    accentBar: "bg-studio-primary-hover",
    iconWrap: "bg-studio-cream-soft text-studio-dark",
    Icon: Info,
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type, message, duration = 4500) => {
      if (!message) return;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
    },
    [removeToast]
  );

  const toast = {
    success: (msg, ms) => pushToast("success", msg, ms),
    error: (msg, ms) => pushToast("error", msg, ms ?? 5500),
    warning: (msg, ms) => pushToast("warning", msg, ms),
    info: (msg, ms) => pushToast("info", msg, ms),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="fixed top-[84px] right-4 z-[120] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((item) => {
          const style = TOAST_STYLES[item.type] || TOAST_STYLES.info;
          const Icon = style.Icon;
          return (
            <div
              key={item.id}
              role={item.type === "error" ? "alert" : "status"}
              className={`pointer-events-auto relative overflow-hidden rounded-2xl border backdrop-blur-md shadow-[var(--shadow-studio-md)] pl-4 pr-2.5 py-3 flex items-start gap-3 animate-fade-in ${style.wrap}`}
            >
              <span
                className={`absolute left-0 top-0 bottom-0 w-1 ${style.accentBar}`}
                aria-hidden="true"
              />
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${style.iconWrap}`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
              <p className="text-xs sm:text-sm leading-relaxed flex-1 pt-1 text-studio-text">
                {item.message}
              </p>
              <button
                type="button"
                onClick={() => removeToast(item.id)}
                className="w-10 h-10 -mr-1 -mt-1 rounded-full flex items-center justify-center text-studio-muted hover:text-studio-text hover:bg-studio-cream-soft transition-colors cursor-pointer shrink-0"
                aria-label="Đóng thông báo"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      success: () => {},
      error: () => {},
      warning: () => {},
      info: () => {},
    };
  }
  return ctx;
}
