import { useState } from "react";
import axiosClient from "../../api/axiosClient";
import { useAuth } from "../../context/AuthContext";
import { User, Lock, CheckCircle2, AlertCircle, ShieldCheck } from "lucide-react";

export default function ProfileTab({ user }) {
  const { updateUser } = useAuth();
  const [fullName, setFullName] = useState(user.fullName || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [profileMsg, setProfileMsg] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passMsg, setPassMsg] = useState(null);
  const [savingPass, setSavingPass] = useState(false);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await axiosClient.put("/api/auth/profile", { fullName, phone });
      if (res.data?.success) {
        updateUser(res.data.token, res.data.user);
        setProfileMsg({ type: "success", text: res.data.message });
      }
    } catch (err) {
      setProfileMsg({ type: "error", text: err?.response?.data?.error || "Cập nhật hồ sơ thất bại." });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPass(true);
    setPassMsg(null);
    try {
      const res = await axiosClient.put("/api/auth/change-password", {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (res.data?.success) {
        if (res.data.token) {
          updateUser(res.data.token, user);
        }
        setPassMsg({ type: "success", text: res.data.message });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch (err) {
      setPassMsg({ type: "error", text: err?.response?.data?.error || "Đổi mật khẩu thất bại." });
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 animate-fade-in">
      {/* Cột trái: Thông tin cá nhân */}
      <form
        onSubmit={handleUpdateProfile}
        className="lg:col-span-6 bg-white rounded-2xl p-6 sm:p-8 border border-[#DDD8CC] flex flex-col justify-between gap-5"
      >
        <div className="space-y-4">
          <div className="pb-4 border-b border-[#DDD8CC] flex items-center justify-between gap-3">
            <h2
              className="text-xl font-bold text-[#1E231D] flex items-center gap-2"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              <User className="w-5 h-5 text-[#3E5C3B]" />
              <span>Thông Tin Cá Nhân</span>
            </h2>
            <span className="px-3 py-1 rounded-full bg-[#FAF9F5] border border-[#DDD8CC] text-[11px] font-semibold text-[#3E5C3B]">
              {user.authProvider === "GOOGLE" ? "Liên kết Google" : "Tài khoản Email"}
            </span>
          </div>

          {profileMsg && (
            <div
              className={`p-3.5 rounded-xl text-xs font-medium flex items-center gap-2 ${
                profileMsg.type === "success"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {profileMsg.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#4F564D] mb-1.5">Email đăng nhập</label>
            <input
              type="email"
              value={user.email}
              disabled
              className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] text-sm text-[#8C9488]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">Họ và tên *</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={user.role === "ADMIN"}
              className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm focus:outline-none focus:border-[#8B9E7B]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">Số điện thoại</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={user.role === "ADMIN"}
              placeholder="0901234567"
              className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm focus:outline-none focus:border-[#8B9E7B]"
            />
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={savingProfile || user.role === "ADMIN"}
            className="px-6 py-3 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] active:scale-[0.98] disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap transition-all cursor-pointer"
          >
            {savingProfile ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
        </div>
      </form>

      {/* Cột phải: Bảo mật & Đổi mật khẩu */}
      {user.authProvider === "GOOGLE" && user.hasPassword === false ? (
        <div className="lg:col-span-6 bg-white rounded-2xl p-6 sm:p-8 border border-[#DDD8CC] flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="pb-4 border-b border-[#DDD8CC] flex items-center justify-between gap-3">
              <h2
                className="text-xl font-bold text-[#1E231D] flex items-center gap-2"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                <ShieldCheck className="w-5 h-5 text-[#3E5C3B]" />
                <span>Bảo Mật Tài Khoản Google</span>
              </h2>
              <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                Đã xác minh
              </span>
            </div>

            <p className="text-sm text-[#4F564D] leading-relaxed">
              Tài khoản của bạn đang được xác thực trực tiếp qua <strong>Google OAuth 2.0</strong>. Bạn không cần quản lý mật khẩu riêng tại Bơ Studio — mọi thao tác đổi mật khẩu hoặc bảo mật 2 lớp được quản lý an toàn ngay trên tài khoản Google của bạn.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#FAF9F5] border border-[#DDD8CC] text-xs text-[#4F564D]">
            Mẹo bảo mật: Luôn đăng xuất khỏi thiết bị công cộng sau khi duyệt và tải ảnh hoàn thiện.
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleChangePassword}
          className="lg:col-span-6 bg-white rounded-2xl p-6 sm:p-8 border border-[#DDD8CC] flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div className="pb-4 border-b border-[#DDD8CC]">
              <h2
                className="text-xl font-bold text-[#1E231D] flex items-center gap-2"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                <Lock className="w-5 h-5 text-[#E07A5F]" />
                <span>Đổi Mật Khẩu</span>
              </h2>
            </div>

            {passMsg && (
              <div
                className={`p-3.5 rounded-xl text-xs font-medium flex items-center gap-2 ${
                  passMsg.type === "success"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-red-50 text-red-700 border border-red-200"
                }`}
              >
                {passMsg.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{passMsg.text}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">Mật khẩu hiện tại *</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm focus:outline-none focus:border-[#8B9E7B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">Mật khẩu mới *</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm focus:outline-none focus:border-[#8B9E7B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E231D] mb-1.5">Xác nhận mật khẩu mới *</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm focus:outline-none focus:border-[#8B9E7B]"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={savingPass}
              className="px-6 py-3 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] active:scale-[0.98] disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap transition-all cursor-pointer"
            >
              {savingPass ? "Đang cập nhật..." : "Đổi mật khẩu"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
