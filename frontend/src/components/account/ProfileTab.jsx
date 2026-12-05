import { useState } from "react";
import axiosClient from "../../api/axiosClient";
import { useAuth } from "../../context/AuthContext";
import {
  User,
  Lock,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Eye,
  EyeOff,
  Mail,
  Loader2,
} from "lucide-react";

export default function ProfileTab({ user }) {
  const { updateUser } = useAuth();
  const [fullName, setFullName] = useState(user.fullName || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [profileMsg, setProfileMsg] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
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
      setProfileMsg({
        type: "error",
        text: err?.response?.data?.error || "Cập nhật hồ sơ thất bại.",
      });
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
      setPassMsg({
        type: "error",
        text: err?.response?.data?.error || "Đổi mật khẩu thất bại.",
      });
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 animate-fade-in">
      {/* Cột trái: Thông tin cá nhân */}
      <form
        onSubmit={handleUpdateProfile}
        className="lg:col-span-6 bg-studio-surface rounded-3xl p-6 sm:p-8 border border-studio-border shadow-xs flex flex-col justify-between gap-6"
      >
        <div className="space-y-5">
          <div className="pb-4 border-b border-studio-border flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-studio-text flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-studio-cream text-studio-dark flex items-center justify-center shrink-0">
                <User className="w-5 h-5" aria-hidden="true" />
              </span>
              <span>Thông tin cá nhân</span>
            </h2>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-studio-cream-soft border border-studio-border text-xs font-semibold text-studio-dark">
              <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {user.authProvider === "GOOGLE" ? "Liên kết Google" : "Tài khoản Email"}
              </span>
            </span>
          </div>

          {profileMsg && (
            <div
              role={profileMsg.type === "error" ? "alert" : "status"}
              aria-live="polite"
              className={`p-4 rounded-2xl text-sm font-medium flex items-start gap-2.5 border ${
                profileMsg.type === "success"
                  ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                  : "bg-red-50 text-red-800 border-red-200"
              }`}
            >
              {profileMsg.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="profile-email"
              className="block text-xs font-semibold text-studio-muted mb-1.5"
            >
              Email đăng nhập
            </label>
            <input
              id="profile-email"
              type="email"
              value={user.email}
              readOnly
              disabled
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-studio-border bg-studio-cream-soft text-base sm:text-sm text-studio-muted cursor-not-allowed"
            />
            <p className="text-xs text-studio-subtle mt-1.5">
              Email dùng để định danh tài khoản và nhận thông báo lịch chụp.
            </p>
          </div>

          <div>
            <label
              htmlFor="profile-fullname"
              className="block text-xs font-semibold text-studio-text mb-1.5"
            >
              Họ và tên <span className="text-studio-accent-dark" aria-hidden="true">*</span>
            </label>
            <input
              id="profile-fullname"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={user.role === "ADMIN"}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-studio-border bg-studio-surface text-base sm:text-sm text-studio-text placeholder:text-studio-subtle focus:outline-none focus:border-studio-primary focus:ring-2 focus:ring-studio-primary/20 disabled:bg-studio-cream-soft disabled:text-studio-muted transition-colors"
              required
            />
          </div>

          <div>
            <label
              htmlFor="profile-phone"
              className="block text-xs font-semibold text-studio-text mb-1.5"
            >
              Số điện thoại liên hệ
            </label>
            <input
              id="profile-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={user.role === "ADMIN"}
              placeholder="0901 234 567"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-studio-border bg-studio-surface text-base sm:text-sm text-studio-text placeholder:text-studio-subtle focus:outline-none focus:border-studio-primary focus:ring-2 focus:ring-studio-primary/20 disabled:bg-studio-cream-soft disabled:text-studio-muted transition-colors"
            />
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={savingProfile || user.role === "ADMIN"}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-studio-dark hover:bg-studio-primary-hover active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold whitespace-nowrap shadow-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary focus-visible:ring-offset-2"
          >
            {savingProfile && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{savingProfile ? "Đang lưu..." : "Lưu thay đổi"}</span>
          </button>
        </div>
      </form>

      {/* Cột phải: Bảo mật & Đổi mật khẩu */}
      {user.authProvider === "GOOGLE" && user.hasPassword === false ? (
        <div className="lg:col-span-6 bg-studio-surface rounded-3xl p-6 sm:p-8 border border-studio-border shadow-xs flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="pb-4 border-b border-studio-border flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-studio-text flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-studio-cream text-studio-dark flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </span>
                <span>Bảo mật tài khoản Google</span>
              </h2>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Đã xác minh</span>
              </span>
            </div>

            <p className="text-sm text-studio-muted leading-relaxed">
              Tài khoản của bạn đang được xác thực trực tiếp qua{" "}
              <strong className="text-studio-text">Google OAuth 2.0</strong>. Bạn không cần
              quản lý mật khẩu riêng tại Bơ Studio — mọi thao tác đổi mật khẩu hoặc bảo mật 2
              lớp được quản lý an toàn ngay trên tài khoản Google của bạn.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-studio-cream-soft border border-studio-border text-xs sm:text-sm text-studio-muted leading-relaxed flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-studio-dark shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong className="text-studio-text">Mẹo bảo mật:</strong> Luôn đăng xuất khỏi
              thiết bị công cộng sau khi duyệt và tải bộ ảnh hoàn thiện.
            </span>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleChangePassword}
          className="lg:col-span-6 bg-studio-surface rounded-3xl p-6 sm:p-8 border border-studio-border shadow-xs flex flex-col justify-between gap-6"
        >
          <div className="space-y-5">
            <div className="pb-4 border-b border-studio-border">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-studio-text flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-studio-accent/15 text-studio-accent-dark flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </span>
                <span>Đổi mật khẩu</span>
              </h2>
            </div>

            {passMsg && (
              <div
                role={passMsg.type === "error" ? "alert" : "status"}
                aria-live="polite"
                className={`p-4 rounded-2xl text-sm font-medium flex items-start gap-2.5 border ${
                  passMsg.type === "success"
                    ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                    : "bg-red-50 text-red-800 border-red-200"
                }`}
              >
                {passMsg.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{passMsg.text}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="current-password"
                className="block text-xs font-semibold text-studio-text mb-1.5"
              >
                Mật khẩu hiện tại <span className="text-studio-accent-dark" aria-hidden="true">*</span>
              </label>
              <div className="relative">
                <input
                  id="current-password"
                  type={showCurrentPass ? "text" : "password"}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  className="w-full min-h-[44px] pl-4 pr-12 py-2.5 rounded-xl border border-studio-border bg-studio-surface text-base sm:text-sm text-studio-text focus:outline-none focus:border-studio-primary focus:ring-2 focus:ring-studio-primary/20 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPass((v) => !v)}
                  aria-label={showCurrentPass ? "Ẩn mật khẩu hiện tại" : "Hiện mật khẩu hiện tại"}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-lg text-studio-muted hover:text-studio-text flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary"
                >
                  {showCurrentPass ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="block text-xs font-semibold text-studio-text mb-1.5"
              >
                Mật khẩu mới <span className="text-studio-accent-dark" aria-hidden="true">*</span>
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  type={showNewPass ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="w-full min-h-[44px] pl-4 pr-12 py-2.5 rounded-xl border border-studio-border bg-studio-surface text-base sm:text-sm text-studio-text focus:outline-none focus:border-studio-primary focus:ring-2 focus:ring-studio-primary/20 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass((v) => !v)}
                  aria-label={showNewPass ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-lg text-studio-muted hover:text-studio-text flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary"
                >
                  {showNewPass ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="block text-xs font-semibold text-studio-text mb-1.5"
              >
                Xác nhận mật khẩu mới <span className="text-studio-accent-dark" aria-hidden="true">*</span>
              </label>
              <div className="relative">
                <input
                  id="confirm-password"
                  type={showConfirmPass ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full min-h-[44px] pl-4 pr-12 py-2.5 rounded-xl border border-studio-border bg-studio-surface text-base sm:text-sm text-studio-text focus:outline-none focus:border-studio-primary focus:ring-2 focus:ring-studio-primary/20 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPass((v) => !v)}
                  aria-label={showConfirmPass ? "Ẩn xác nhận mật khẩu mới" : "Hiện xác nhận mật khẩu mới"}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-lg text-studio-muted hover:text-studio-text flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary"
                >
                  {showConfirmPass ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={savingPass}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-studio-accent-dark hover:bg-studio-accent active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold whitespace-nowrap shadow-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent-dark focus-visible:ring-offset-2"
            >
              {savingPass && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{savingPass ? "Đang cập nhật..." : "Đổi mật khẩu"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
