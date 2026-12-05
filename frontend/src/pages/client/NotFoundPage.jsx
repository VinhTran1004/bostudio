import { Link } from "react-router-dom";
import { CameraOff, Home, Sparkles } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="min-h-[75vh] bg-studio-bg flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full bg-studio-surface rounded-3xl border border-studio-border p-8 sm:p-12 text-center shadow-xs space-y-6">
        <div className="w-20 h-20 rounded-3xl bg-studio-cream border border-studio-border text-studio-dark flex items-center justify-center mx-auto">
          <CameraOff className="w-9 h-9" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-studio-dark font-mono">
            Lỗi 404
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-studio-text leading-tight">
            Không tìm thấy trang bạn yêu cầu
          </h1>
          <p className="text-sm sm:text-base text-studio-muted leading-relaxed">
            Đường dẫn bạn truy cập có thể đã thay đổi hoặc không còn tồn tại trên hệ thống Bơ Studio.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-full bg-studio-dark hover:bg-studio-primary-hover active:scale-[0.98] text-white text-sm font-semibold transition-all"
          >
            <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Quay về trang chủ</span>
          </Link>
          <Link
            to="/dich-vu"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-full border border-studio-dark text-studio-dark hover:bg-studio-dark hover:text-white active:scale-[0.98] text-sm font-semibold transition-all"
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Khám phá gói chụp</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
