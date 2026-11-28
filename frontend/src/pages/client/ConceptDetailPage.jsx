import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { MapPin, Calendar } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";

export default function ConceptDetailPage() {
  const { conceptId } = useParams();
  const [concept, setConcept] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axiosClient
      .get(`/api/concepts/${conceptId}`)
      .then((res) =>setConcept(res.data?.data || null))
      .catch(() =>setConcept(null))
      .finally(() =>setLoading(false));
  }, [conceptId]);

  if (loading) return <div className="py-20 text-center text-[#8C9488]">Đang tải chi tiết concept...</div>;
  if (!concept) return <div className="py-20 text-center text-[#4F564D]">Không tìm thấy concept.</div>;

  const totalPrice = Number(concept.service?.basePrice || 0) + Number(concept.extraPrice || 0);

  return (
    <div className="min-h-screen bg-[#F4F1EA] py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="bg-white rounded-[36px] overflow-hidden border border-[#DDD8CC] shadow-sm grid grid-cols-1 lg:grid-cols-2">
          <div className="aspect-[4/5] lg:aspect-auto bg-[#FAF9F5]">
            <img src={concept.imageUrl} alt={concept.name} className="w-full h-full object-cover" />
          </div>
          <div className="p-8 sm:p-12 flex flex-col justify-center space-y-5">
            <Link to={`/dich-vu/${concept.serviceId}`} className="text-xs font-semibold text-[#8B9E7B] hover:text-[#3E5C3B]">
              ← Thuộc gói: {concept.service?.name}
            </Link>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#1E231D]" style={{ fontFamily: "'Playfair Display', serif" }}>
              {concept.name}
            </h1>
            <p className="text-xs font-semibold text-[#3E5C3B] inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#8B9E7B]" />
              <span>Địa điểm: {concept.location}</span>
            </p>
            <p className="text-sm sm:text-base text-[#4F564D] leading-relaxed">{concept.description}</p>
            <div className="bg-[#FAF9F5] p-5 rounded-2xl border border-[#DDD8CC] space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#4F564D]">Giá gói cơ bản:</span>
                <span className="font-semibold">{formatVND(concept.service?.basePrice)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4F564D]">Phụ thu Concept:</span>
                <span className="font-semibold text-[#E07A5F]">+{formatVND(concept.extraPrice)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#DDD8CC] text-base">
                <span className="font-bold text-[#1E231D]">Tổng chi phí dự kiến:</span>
                <span className="font-bold text-[#E07A5F]">{formatVND(totalPrice)}</span>
              </div>
            </div>
            <Link
              to={`/dat-lich?serviceId=${concept.serviceId}&conceptId=${concept.id}`}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white font-semibold text-sm shadow-md"
            >
              <Calendar className="w-4 h-4" />
              <span>Đặt lịch với Concept này</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
