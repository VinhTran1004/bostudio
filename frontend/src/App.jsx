import { Suspense, lazy, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import ClientLayout from "./components/layout/ClientLayout";
import HomePage from "./pages/client/HomePage";
import { CustomerRoute, AdminRoute, PhotographerRoute } from "./components/common/ProtectedRoute";

// Lazy-loaded Client Pages (giữ HomePage nạp tức thì để tối ưu LCP trang chủ)
const ServicesPage = lazy(() => import("./pages/client/ServicesPage"));
const ServiceDetailPage = lazy(() => import("./pages/client/ServiceDetailPage"));
const ServiceConceptsPage = lazy(() => import("./pages/client/ServiceConceptsPage"));
const ConceptDetailPage = lazy(() => import("./pages/client/ConceptDetailPage"));
const GalleryPage = lazy(() => import("./pages/client/GalleryPage"));
const PhotographersPage = lazy(() => import("./pages/client/PhotographersPage"));
const BookingPage = lazy(() => import("./pages/client/BookingPage"));
const LoginPage = lazy(() => import("./pages/client/LoginPage"));
const RegisterPage = lazy(() => import("./pages/client/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("./pages/client/ForgotPasswordPage"));
const VnpayReturnPage = lazy(() => import("./pages/client/VnpayReturnPage"));
const AccountPage = lazy(() => import("./pages/client/AccountPage"));
const NotFoundPage = lazy(() => import("./pages/client/NotFoundPage"));

// Lazy-loaded Admin Layout & Pages (tách riêng Recharts & bộ công cụ quản trị)
const AdminLayout = lazy(() => import("./components/admin/AdminLayout"));
const AdminDashboardPage = lazy(() => import("./pages/admin/AdminDashboardPage"));
const AdminBookingsPage = lazy(() => import("./pages/admin/AdminBookingsPage"));
const AdminAlbumsPage = lazy(() => import("./pages/admin/AdminAlbumsPage"));
const AdminAlbumDetailPage = lazy(() => import("./pages/admin/AdminAlbumDetailPage"));
const AdminServicesPage = lazy(() => import("./pages/admin/AdminServicesPage"));
const AdminConceptsPage = lazy(() => import("./pages/admin/AdminConceptsPage"));
const AdminPhotographersPage = lazy(() => import("./pages/admin/AdminPhotographersPage"));
const AdminCustomersPage = lazy(() => import("./pages/admin/AdminCustomersPage"));
const AdminAuditLogsPage = lazy(() => import("./pages/admin/AdminAuditLogsPage"));

// Lazy-loaded Photographer Portal Layout & Pages
const PhotographerLayout = lazy(() => import("./components/photographer/PhotographerLayout"));
const PhotographerSchedulePage = lazy(() => import("./pages/photographer/PhotographerSchedulePage"));
const PhotographerAlbumsPage = lazy(() => import("./pages/photographer/PhotographerAlbumsPage"));
const PhotographerLeavesPage = lazy(() => import("./pages/photographer/PhotographerLeavesPage"));
const PhotographerProfilePage = lazy(() => import("./pages/photographer/PhotographerProfilePage"));

function RouteFallback() {
  return (
    <div className="min-h-[45vh] flex items-center justify-center bg-[#F4F1EA]">
      <div className="flex items-center gap-3 px-5 py-3 rounded-full bg-[#FAF9F5] border border-[#DDD8CC] shadow-sm text-xs font-semibold text-[#3E5C3B]">
        <span className="w-2.5 h-2.5 rounded-full bg-[#8B9E7B] animate-ping" />
        <span>Đang tải không gian Bơ Studio...</span>
      </div>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <ScrollToTop />
      <Routes>
        {/* Tuyến đường Khách hàng */}
        <Route element={<ClientLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/dich-vu" element={<ServicesPage />} />
          <Route path="/dich-vu/:id" element={<ServiceDetailPage />} />
          <Route path="/dich-vu/:id/concepts" element={<ServiceConceptsPage />} />
          <Route path="/dich-vu/:id/concept/:conceptId" element={<ConceptDetailPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/nhiep-anh-gia" element={<PhotographersPage />} />
          <Route path="/dat-lich" element={<BookingPage />} />
          <Route path="/dang-nhap" element={<LoginPage />} />
          <Route path="/dang-ky" element={<RegisterPage />} />
          <Route path="/quen-mat-khau" element={<ForgotPasswordPage />} />
          <Route path="/ket-qua-thanh-toan" element={<VnpayReturnPage />} />
          <Route
            path="/tai-khoan"
            element={
              <CustomerRoute>
                <AccountPage />
              </CustomerRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Tuyến đường Quản trị viên (/admin/*) */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="bookings" element={<AdminBookingsPage />} />
          <Route path="albums" element={<AdminAlbumsPage />} />
          <Route path="albums/:id" element={<AdminAlbumDetailPage />} />
          <Route path="services" element={<AdminServicesPage />} />
          <Route path="concepts" element={<AdminConceptsPage />} />
          <Route path="photographers" element={<AdminPhotographersPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />
          <Route path="audit-logs" element={<AdminAuditLogsPage />} />
        </Route>

        {/* Tuyến đường Cổng Nhiếp Ảnh Gia (/photographer/*) */}
        <Route
          path="/photographer"
          element={
            <PhotographerRoute>
              <PhotographerLayout />
            </PhotographerRoute>
          }
        >
          <Route index element={<PhotographerSchedulePage />} />
          <Route path="albums" element={<PhotographerAlbumsPage />} />
          <Route path="albums/:id" element={<AdminAlbumDetailPage portalMode="photographer" />} />
          <Route path="leaves" element={<PhotographerLeavesPage />} />
          <Route path="profile" element={<PhotographerProfilePage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
