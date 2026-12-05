import { Outlet, useSearchParams } from "react-router-dom";
import { ShieldAlert, X } from "lucide-react";
import Navbar from "./Navbar";
import Footer from "./Footer";

export default function ClientLayout() {
  const [searchParams, setSearchParams] = useSearchParams();
  const isForbidden = searchParams.get("error") === "forbidden";

  const handleDismissForbidden = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("error");
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="min-h-dvh flex flex-col bg-studio-bg text-studio-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:inline-flex focus:items-center focus:min-h-[44px] focus:px-5 focus:py-2.5 focus:rounded-full focus:bg-studio-dark focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Chuyển đến nội dung chính
      </a>

      <Navbar />

      <main id="main-content" className="flex-1 pt-[72px] md:pt-[84px]">
        {isForbidden && (
          <div
            role="alert"
            className="bg-amber-50 border-b border-amber-300/80 text-amber-950"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4 text-xs sm:text-sm">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-800 shrink-0" aria-hidden="true" />
                <span>
                  Tài khoản hiện tại không có quyền truy cập khu vực bạn vừa mở. Hệ thống đã đưa bạn về trang chủ an toàn.
                </span>
              </div>
              <button
                type="button"
                onClick={handleDismissForbidden}
                className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-amber-900 hover:bg-amber-200/70 transition-colors cursor-pointer shrink-0"
                aria-label="Đóng thông báo"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
