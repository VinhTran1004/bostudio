import { Link } from "react-router-dom";
import { CameraOff } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6 bg-[#F4F1EA]">
      <div className="w-20 h-20 rounded-full bg-[#8B9E7B]/15 text-[#3E5C3B] flex items-center justify-center mb-5">
        <CameraOff className="w-10 h-10" />
      </div>
      <h1 className="text-4xl font-bold text-[#1E231D] mb-2"style={{ fontFamily: "'Playfair Display', serif" }}>
        404 — Không tìm thấy trang
      </h1>
      <p className="text-sm text-[#4F564D] mb-6 max-w-md">
        Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển.
      </p>
      <Link to="/"className="px-6 py-3 rounded-full bg-[#3E5C3B] text-white text-sm font-semibold hover:bg-[#2F462D]">
        Quay về trang chủ
      </Link>
    </div>
  );
}
