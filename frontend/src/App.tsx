import { Navigate, Route, Routes } from "react-router-dom";
import AdminLayout from "@/layouts/AdminLayout";
import TouristLayout from "@/layouts/TouristLayout";
import AdminDashboardPage from "@/pages/admin/AdminDashboardPage";
import AdminDevicesPage from "@/pages/admin/AdminDevicesPage";
import AdminLocalizationPage from "@/pages/admin/AdminLocalizationPage";
import AdminLoginPage from "@/pages/admin/AdminLoginPage";
import AdminLogsPage from "@/pages/admin/AdminLogsPage";
import AdminPoisPage from "@/pages/admin/AdminPoisPage";
import AdminQrStudioPage from "@/pages/admin/AdminQrStudioPage";
import AdminToursPage from "@/pages/admin/AdminToursPage";
import AdminZonesPage from "@/pages/admin/AdminZonesPage";
import DirectoryPage from "@/pages/tourist/DirectoryPage";
import PoiDetailPage from "@/pages/tourist/PoiDetailPage";
import QrUnlockPage from "@/pages/tourist/QrUnlockPage";
import RadarMapPage from "@/pages/tourist/RadarMapPage";
import TrailsPage from "@/pages/tourist/TrailsPage";

export default function App() {
  return (
    <Routes>
      {/* Tourist QR WebApp — Default "/" goes straight to Radar Map */}
      <Route path="/" element={<TouristLayout />}>
        <Route index element={<RadarMapPage />} />
        <Route path="explore" element={<DirectoryPage />} />
        <Route path="tours" element={<TrailsPage />} />
        <Route path="place/:id" element={<PoiDetailPage />} />
        <Route path="unlock" element={<QrUnlockPage />} />
      </Route>

      {/* Nationwide Multi-Zone Admin Console */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboardPage />} />
        <Route path="zones" element={<AdminZonesPage />} />
        <Route path="pois" element={<AdminPoisPage />} />
        <Route path="tours" element={<AdminToursPage />} />
        <Route path="localization" element={<AdminLocalizationPage />} />
        <Route path="devices" element={<AdminDevicesPage />} />
        <Route path="qr-studio" element={<AdminQrStudioPage />} />
        <Route path="logs" element={<AdminLogsPage />} />
        <Route path="reports" element={<Navigate to="/admin/logs" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
