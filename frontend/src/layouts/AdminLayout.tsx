import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Compass,
  CreditCard,
  ExternalLink,
  Globe2,
  Languages,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  QrCode,
  X,
} from "lucide-react";
import { AdminApi } from "@/api/client";
import { useAdminRealtime } from "@/hooks/useAdminRealtime";
import { useAdminStore } from "@/stores/useAdminStore";
import type { ZoneItem } from "@/types/domain";

export interface AdminOutletContext {
  zones: ZoneItem[];
  refetchZones: () => void;
}

const NAV_ITEMS = [
  { path: "/admin", label: "Giám sát Trực tiếp", icon: Activity, badge: "LIVE", exact: true },
  { path: "/admin/zones", label: "Quản lý Khu vực (Zones)", icon: Globe2 },
  { path: "/admin/pois", label: "Quản lý Điểm đến (POI)", icon: MapPin },
  { path: "/admin/tours", label: "Quản lý Hành trình (Tours)", icon: Compass },
  { path: "/admin/localization", label: "Đa ngôn ngữ & AI Audio", icon: Languages },
  { path: "/admin/devices", label: "Thẻ VIP & Mã Voucher", icon: CreditCard },
  { path: "/admin/qr-studio", label: "QR Code Studio", icon: QrCode },
  { path: "/admin/logs", label: "Báo cáo & Nhật ký", icon: BarChart3 },
];

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const token = useAdminStore((s) => s.token);
  const admin = useAdminStore((s) => s.admin);
  const setAuth = useAdminStore((s) => s.setAuth);
  const manageZoneId = useAdminStore((s) => s.manageZoneId);
  const setManageZoneId = useAdminStore((s) => s.setManageZoneId);
  const wsConnected = useAdminStore((s) => s.wsConnected);
  const logout = useAdminStore((s) => s.logout);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authVerified, setAuthVerified] = useState(false);

  // Verify token signature & validity with Backend /auth/me on every AdminLayout entry/refresh
  useEffect(() => {
    if (!token) {
      setAuthVerified(false);
      return;
    }
    let cancelled = false;
    AdminApi.getMe()
      .then((me) => {
        if (!cancelled) {
          setAuth(token, me);
          setAuthVerified(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          logout();
          navigate("/admin/login", { replace: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, setAuth, logout, navigate]);

  // Automatically invalidate Admin session when navigating out of /admin area + guard BFCache Back button
  useEffect(() => {
    const onPageShow = () => {
      if (!sessionStorage.getItem("vnguide_admin_session_token")) {
        useAdminStore.getState().logout();
        navigate("/admin/login", { replace: true });
      }
    };
    window.addEventListener("pageshow", onPageShow);

    return () => {
      window.removeEventListener("pageshow", onPageShow);
      const nextPath = window.location.pathname;
      if (!nextPath.startsWith("/admin") || nextPath === "/admin/login") {
        useAdminStore.getState().logout();
      }
    };
  }, [navigate]);

  // Connect Admin Realtime WebSocket Hub
  useAdminRealtime();

  const { data: zones = [], refetch: refetchZones } = useQuery({
    queryKey: ["admin-zones"],
    queryFn: () => AdminApi.listZones(true),
    enabled: Boolean(token && authVerified),
  });

  useEffect(() => {
    if (zones.length > 0 && manageZoneId === null) {
      setManageZoneId(zones[0].id);
    } else if (manageZoneId !== null && zones.length > 0 && !zones.some((z) => z.id === manageZoneId)) {
      setManageZoneId(zones[0].id);
    }
  }, [zones, manageZoneId, setManageZoneId]);

  if (!token) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!authVerified) {
    return (
      <div className="min-h-dvh w-full bg-[#F8FAFC] flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" />
        <span>Đang xác thực phiên quản trị...</span>
      </div>
    );
  }

  const isNavActive = (itemPath: string, exact?: boolean) => {
    if (exact) return location.pathname === itemPath;
    return location.pathname.startsWith(itemPath);
  };

  return (
    <div className="min-h-dvh w-full flex bg-[#F8FAFC] text-slate-800">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-800/30 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Architectural Light Sidebar — Pure Wordmark VNGUIDE, Zero Black/Orange */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-60 bg-white border-r border-slate-200 flex flex-col justify-between shrink-0 transition-transform lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div>
          <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
            <div
              onClick={() => navigate("/admin")}
              className="cursor-pointer select-none"
            >
              <div className="text-sm font-extrabold tracking-wider text-slate-800 leading-none">
                VNGUIDE
              </div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8] mt-1">
                ADMIN CONSOLE
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="p-2.5 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item.path, item.exact);
              const badgeVal =
                item.path === "/admin/zones" && zones.length > 0
                  ? String(zones.length)
                  : item.badge;

              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => {
                    navigate(item.path);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-sm text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                    active
                      ? "bg-blue-50 text-[#1D4ED8] border-l-2 border-[#1D4ED8]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-800"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={2} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badgeVal && (
                    <span
                      className={`px-1.5 py-0.5 rounded-sm text-[9px] font-bold shrink-0 ${
                        item.badge === "LIVE"
                          ? "bg-[#1D4ED8] text-white"
                          : "bg-slate-100 text-slate-700 font-mono"
                      }`}
                    >
                      {badgeVal}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-200 p-3 space-y-2.5">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full px-3 py-1.5 rounded-sm border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-[#1D4ED8] text-[11px] font-bold text-slate-700 hover:text-[#1D4ED8] flex items-center justify-between transition"
          >
            <span>Mở WebApp Du khách</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <div className="flex items-center justify-between text-xs pt-1">
            <div className="min-w-0">
              <div className="font-bold text-slate-800 truncate">
                {admin?.username || "admin"}
              </div>
              <div className="text-[10px] text-slate-500 flex items-center gap-1">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    wsConnected ? "bg-[#1D4ED8]" : "bg-slate-300"
                  }`}
                />
                <span>{wsConnected ? "Realtime Connected" : "Connecting..."}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                logout();
                navigate("/admin/login");
              }}
              className="px-2 py-1 rounded-sm text-[11px] font-bold text-[#1D4ED8] hover:bg-blue-50 flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Right Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <div className="h-12 px-4 bg-white border-b border-slate-200 flex items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 rounded-sm border border-slate-200 text-slate-700"
          >
            <Menu className="w-4 h-4" />
          </button>
          <span className="text-xs font-extrabold tracking-wider text-slate-800">
            VNGUIDE ADMIN
          </span>
          <span className="text-[10px] font-bold text-[#1D4ED8]">
            {wsConnected ? "LIVE" : "..."}
          </span>
        </div>

        <main className="flex-1 p-4 md:p-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto">
            <Outlet context={{ zones, refetchZones } satisfies AdminOutletContext} />
          </div>
        </main>
      </div>
    </div>
  );
}
