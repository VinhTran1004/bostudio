import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-dvh bg-studio-bg flex items-center justify-center">
        <div className="text-sm text-studio-muted animate-pulse">Đang tải phiên đăng nhập...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={`/dang-nhap?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  return children;
}

export function CustomerRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-dvh bg-studio-bg flex items-center justify-center">
        <div className="text-sm text-studio-muted animate-pulse">Đang tải phiên đăng nhập...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={`/dang-nhap?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  if (user.role === "ADMIN") {
    return <Navigate to="/admin" replace />;
  }

  if (user.role === "PHOTOGRAPHER") {
    return <Navigate to="/photographer" replace />;
  }

  return children;
}

export function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-dvh bg-studio-bg flex items-center justify-center">
        <div className="text-sm text-studio-muted animate-pulse">Đang kiểm tra quyền quản trị...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={`/dang-nhap?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (user.role !== "ADMIN") {
    return <Navigate to="/?error=forbidden" replace />;
  }

  return children;
}

export function PhotographerRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-dvh bg-studio-bg flex items-center justify-center">
        <div className="text-sm text-studio-muted animate-pulse">Đang kiểm tra quyền Nhiếp ảnh gia...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={`/dang-nhap?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (user.role !== "PHOTOGRAPHER") {
    return <Navigate to="/?error=forbidden" replace />;
  }

  return children;
}
