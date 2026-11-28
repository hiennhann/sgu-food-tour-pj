import { Route, Routes } from "react-router-dom";
import TouristLayout from "@/layouts/TouristLayout";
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
    </Routes>
  );
}
