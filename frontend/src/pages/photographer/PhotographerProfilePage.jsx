import { useEffect, useState } from "react";
import axiosClient from "../../api/axiosClient";
import { Star, BadgeCheck, Save } from "lucide-react";

export default function PhotographerProfilePage() {
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState({ reviewCount: 0, avgRating: 0 });
  const [reviews, setReviews] = useState([]);
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    axiosClient.get("/api/photographer/profile").then((res) => {
      const d = res.data?.data;
      if (d) {
        setProfile(d.profile);
        setStats(d.stats || { reviewCount: 0, avgRating: 0 });
        setReviews(d.reviews || []);
        setBio(d.profile?.bio || "");
      }
    });
  }, []);

  const handleSaveBio = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await axiosClient.put("/api/photographer/profile", { bio });
      alert(res.data?.message || "Đã lưu giới thiệu!");
    } catch (err) {
      alert(err?.response?.data?.error || "Cập nhật thất bại.");
    } finally {
      setSaving(false);
    }
  };

  if (!profile) return <div className="py-12 text-center text-sm text-[#8C9488]">Đang tải hồ sơ...</div>;

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">Hồ Sơ Nghệ Sĩ</p>
        <h1 className="text-3xl font-bold text-[#1E231D]" style={{ fontFamily: "'Playfair Display', serif" }}>
          Đánh Giá &amp; Hồ Sơ Cá Nhân
        </h1>
      </div>

      <div className="bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm flex flex-col sm:flex-row gap-6">
        <img
          src={profile.avatarUrl}
          alt={profile.fullName}
          className="w-28 h-28 rounded-2xl object-cover object-top border border-[#DDD8CC] shrink-0"
        />
        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#1E231D]">{profile.fullName}</h2>
              <p className="text-xs font-semibold text-[#E07A5F]">{profile.specialty}</p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF9F5] border border-[#DDD8CC] text-sm font-bold text-[#1E231D]">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              <span>{stats.reviewCount > 0 ? `${stats.avgRating} / 5.0` : "Chưa có đánh giá"}</span>
              {stats.reviewCount > 0 && <span className="text-xs font-normal text-[#8C9488]">({stats.reviewCount})</span>}
            </div>
          </div>

          <form onSubmit={handleSaveBio} className="space-y-2.5">
            <label className="block text-xs font-semibold text-[#4F564D]">Giới thiệu phong cách làm việc (hiển thị công khai)</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3 rounded-2xl border border-[#DDD8CC] text-sm bg-[#FAF9F5] focus:outline-none focus:border-[#8B9E7B]"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? "Đang lưu..." : "Lưu giới thiệu"}</span>
            </button>
          </form>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="font-serif text-xl font-bold text-[#1E231D]">
          Đánh giá xác thực từ khách hàng ({reviews.length})
        </h3>
        {reviews.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 border border-[#DDD8CC] text-center text-sm text-[#8C9488]">
            Chưa có đánh giá nào từ khách hàng.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((r) => (
              <div key={r.id} className="bg-white rounded-3xl p-5 border border-[#DDD8CC] shadow-sm space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-[#1E231D]">{r.customerName}</p>
                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
                      <BadgeCheck className="w-3.5 h-3.5" />{r.serviceName}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-3.5 h-3.5 ${n <= r.photographerRating ? "fill-amber-400 text-amber-400" : "text-neutral-300"}`}
                      />
                    ))}
                  </div>
                </div>
                {r.comment && <p className="text-xs text-[#4F564D] leading-relaxed">"{r.comment}"</p>}
                <p className="text-[11px] text-[#8C9488]">
                  Ngày chụp: {new Date(r.bookingDate).toLocaleDateString("vi-VN")}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
