import { useEffect, useState, useCallback } from "react";
import axiosClient from "../../api/axiosClient";
import { CalendarOff, Plus, Trash2 } from "lucide-react";

export default function PhotographerLeavesPage() {
  const [leaves, setLeaves] = useState([]);
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchLeaves = useCallback(async () => {
    const res = await axiosClient.get("/api/photographer/leaves");
    setLeaves(res.data?.data || []);
  }, []);

  useEffect(() => {
    fetchLeaves();
  }, [fetchLeaves]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!date) return;
    setSubmitting(true);
    try {
      await axiosClient.post("/api/photographer/leaves", { date, reason });
      setDate("");
      setReason("");
      fetchLeaves();
    } catch (err) {
      alert(err?.response?.data?.error || "Không thể đăng ký nghỉ phép.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (leaveId) => {
    if (!confirm("Xác nhận hủy ngày nghỉ phép này?")) return;
    try {
      await axiosClient.delete(`/api/photographer/leaves/${leaveId}`);
      fetchLeaves();
    } catch (err) {
      alert(err?.response?.data?.error || "Không thể hủy ngày nghỉ.");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">Chủ Động Thời Gian</p>
        <h1 className="text-3xl font-bold text-[#1E231D]" style={{ fontFamily: "'Playfair Display', serif" }}>
          Lịch Nghỉ Phép Cá Nhân
        </h1>
      </div>

      <div className="bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm space-y-4">
        <h2 className="text-base font-bold text-[#1E231D] flex items-center gap-2">
          <CalendarOff className="w-5 h-5 text-[#E07A5F]" />
          <span>Đăng ký ngày nghỉ mới</span>
        </h2>
        <p className="text-xs text-[#4F564D]">
          Hệ thống sẽ tự động khóa lịch đặt mới trong ngày bạn đăng ký nghỉ. Nếu ngày đó đã có ca chụp được phân công, vui lòng báo Quản trị viên điều phối trước.
        </p>
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] text-sm bg-[#FAF9F5]"
          />
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Lý do nghỉ (tùy chọn)"
            className="px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] text-sm bg-[#FAF9F5]"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>{submitting ? "Đang lưu..." : "Đăng ký nghỉ"}</span>
          </button>
        </form>
      </div>

      <div className="bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-[#1E231D]">Danh sách ngày nghỉ đã đăng ký ({leaves.length})</h3>
        {leaves.length === 0 ? (
          <p className="text-xs text-[#8C9488] py-4">Bạn chưa đăng ký ngày nghỉ nào.</p>
        ) : (
          <div className="divide-y divide-[#DDD8CC]/60">
            {leaves.map((l) => (
              <div key={l.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <span className="font-bold text-[#1E231D]">{new Date(l.date).toLocaleDateString("vi-VN")}</span>
                  <span className="text-xs text-[#4F564D] ml-2">({l.reason || "Nghỉ phép cá nhân"})</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(l.id)}
                  className="inline-flex items-center gap-1 text-xs text-red-500 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hủy nghỉ</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
