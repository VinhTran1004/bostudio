/**
 * @file frontend/src/context/ToastContext.jsx
 * @description Hệ thống thông báo Toast nhẹ nhàng đồng bộ Organic Soft Modern, thay thế window.alert().
 */

import { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from "lucide-react";

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    wrap: "bg-white border-emerald-300 text-[#1E231D]",
    iconWrap: "bg-emerald-100 text-emerald-700",
    Icon: CheckCircle2,
  },
  error: {
    wrap: "bg-white border-rose-300 text-[#1E231D]",
    iconWrap: "bg-rose-100 text-rose-700",
    Icon: AlertCircle,
  },
  warning: {
    wrap: "bg-white border-amber-300 text-[#1E231D]",
    iconWrap: "bg-amber-100 text-amber-700",
    Icon: AlertTriangle,
  },
  info: {
    wrap: "bg-white border-[#8B9E7B] text-[#1E231D]",
    iconWrap: "bg-[#3E5C3B]/10 text-[#3E5C3B]",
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
        className="fixed top-20 right-4 z-[120] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((item) => {
          const style = TOAST_STYLES[item.type] || TOAST_STYLES.info;
          const Icon = style.Icon;
          return (
            <div
              key={item.id}
              className={`pointer-events-auto rounded-2xl border shadow-lg p-3.5 flex items-start gap-3 animate-fade-in ${style.wrap}`}
            >
              <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${style.iconWrap}`}>
                <Icon className="w-4 h-4" />
              </span>
              <p className="text-xs sm:text-sm leading-relaxed flex-1 pt-0.5">{item.message}</p>
              <button
                type="button"
                onClick={() => removeToast(item.id)}
                className="p-1 rounded-lg text-[#8C9488] hover:text-[#1E231D] hover:bg-[#F4F1EA] cursor-pointer shrink-0"
                aria-label="Đóng thông báo"
              >
                <X className="w-4 h-4" />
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
