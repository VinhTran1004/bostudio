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
    <div className="min-h-screen flex flex-col bg-[#F4F1EA]">
      <Navbar />
      <main className="flex-1 pt-16 md:pt-20">
        {isForbidden && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-950">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Tài khoản hiện tại không có quyền truy cập khu vực bạn vừa mở. Hệ thống đã đưa bạn về trang chủ an toàn.
                </span>
              </div>
              <button
                type="button"
                onClick={handleDismissForbidden}
                className="p-1 rounded-lg hover:bg-amber-200/60 transition-colors cursor-pointer shrink-0"
                aria-label="Đóng thông báo"
              >
                <X className="w-4 h-4" />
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
