import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
      .finally(() =>setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#F4F1EA]">
      <div className="bg-[#FAF9F5] border-b border-[#DDD8CC] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#8B9E7B] mb-2">Đặt Lịch Trực Tuyến</p>
          <h1 className="text-3xl md:text-4xl font-bold text-[#1E231D]"style={{ fontFamily: "'Playfair Display', serif" }}>
            Đặt Lịch Chụp Ảnh Tại Bơ Studio
          </h1>
          <p className="text-sm text-[#4F564D] mt-2 max-w-xl">
            Chọn gói dịch vụ, concept, nhiếp ảnh gia và khung giờ mong muốn. Hệ thống tự động kiểm tra lịch trống theo thời gian thực.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {loading ? (
          <div className="py-12 text-center text-[#8C9488]">Đang tải dữ liệu đặt lịch...</div>
        ) : (
          <BookingForm
            services={services}
            photographers={photographers}
            user={user}
            initialServiceId={searchParams.get("serviceId") || ""}
            initialConceptId={searchParams.get("conceptId") || ""}
            initialPhotographerId={searchParams.get("photographerId") || ""}
          />
        )}
      </div>
    </div>
  );
}
