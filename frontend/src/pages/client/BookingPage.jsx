import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarCheck, ShieldCheck, Sparkles } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useAuth } from "../../context/AuthContext";
import BookingForm from "../../components/booking/BookingForm";

export default function BookingPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [services, setServices] = useState([]);
  const [photographers, setPhotographers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([axiosClient.get("/api/services"), axiosClient.get("/api/photographers")])
      .then(([svcRes, phoRes]) => {
        setServices(svcRes.data?.data || []);
        setPhotographers(phoRes.data?.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  // Hỗ trợ cả URL Friendly Slug (?goi=...&concept=...&tho=...) lẫn link cũ (?serviceId=...&conceptId=...&photographerId=...)
  const rawServiceKey = searchParams.get("goi") || searchParams.get("serviceId") || "";
  const rawConceptKey = searchParams.get("concept") || searchParams.get("conceptId") || "";
  const rawPhotogKey = searchParams.get("tho") || searchParams.get("photographerId") || "";

  const matchedService = services.find((s) => s.slug === rawServiceKey || s.id === rawServiceKey);
  const resolvedServiceId = matchedService?.id || "";

  const matchedConcept = matchedService?.concepts?.find(
    (c) => c.slug === rawConceptKey || c.id === rawConceptKey
  );
  const resolvedConceptId = matchedConcept?.id || "";

  const resolvedPhotographerId =
    rawPhotogKey === "auto"
      ? "auto"
      : photographers.find((p) => p.slug === rawPhotogKey || p.id === rawPhotogKey)?.id || "";

  return (
    <div className="min-h-screen bg-studio-bg">
      {/* Header Editorial */}
      <section className="bg-gradient-to-b from-studio-cream/90 via-studio-cream-soft/70 to-studio-bg border-b border-studio-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-studio-surface/90 border border-studio-border text-xs font-semibold uppercase tracking-[0.18em] text-studio-dark">
                <CalendarCheck className="w-3.5 h-3.5 text-studio-dark" aria-hidden="true" />
                <span>Đặt Lịch Trực Tuyến · Bơ Studio</span>
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.6rem] font-bold text-studio-text leading-tight">
                Đặt Lịch Chụp Ảnh Tại Bơ Studio
              </h1>
              <p className="text-sm sm:text-base text-studio-muted leading-relaxed">
                Chọn gói dịch vụ, concept, nhiếp ảnh gia và khung giờ mong muốn. Hệ thống tự động kiểm tra lịch trống theo thời gian thực và giữ phòng chụp riêng tư cho bạn.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-studio-dark">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-studio-surface border border-studio-border shadow-2xs">
                <ShieldCheck className="w-4 h-4 text-studio-dark shrink-0" aria-hidden="true" />
                <span>Xác nhận tức thì qua VNPay</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-studio-surface border border-studio-border shadow-2xs">
                <Sparkles className="w-4 h-4 text-studio-accent-dark shrink-0" aria-hidden="true" />
                <span>Đổi lịch miễn phí trước 24h</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Nội dung Form Đặt lịch */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {loading ? (
          <div
            role="status"
            aria-live="polite"
            className="grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            <div className="lg:col-span-8 space-y-6">
              {[1, 2].map((item) => (
                <div
                  key={item}
                  className="bg-studio-surface rounded-3xl p-6 sm:p-8 border border-studio-border space-y-4 animate-pulse"
                >
                  <div className="h-6 w-52 rounded-lg bg-studio-cream" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="h-24 rounded-2xl bg-studio-cream-soft" />
                    <div className="h-24 rounded-2xl bg-studio-cream-soft" />
                  </div>
                </div>
              ))}
            </div>
            <div className="lg:col-span-4">
              <div className="bg-studio-surface rounded-3xl p-6 border border-studio-border space-y-4 animate-pulse">
                <div className="h-6 w-40 rounded-lg bg-studio-cream" />
                <div className="h-32 rounded-2xl bg-studio-cream-soft" />
                <div className="h-12 rounded-full bg-studio-cream" />
              </div>
            </div>
            <span className="sr-only">Đang tải dữ liệu đặt lịch...</span>
          </div>
        ) : (
          <BookingForm
            services={services}
            photographers={photographers}
            user={user}
            initialServiceId={resolvedServiceId}
            initialConceptId={resolvedConceptId}
            initialPhotographerId={resolvedPhotographerId}
          />
        )}
      </div>
    </div>
  );
}
