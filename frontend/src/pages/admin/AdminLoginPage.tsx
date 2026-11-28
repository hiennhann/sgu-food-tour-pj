import { FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AdminApi } from "@/api/client";
import { useAdminStore } from "@/stores/useAdminStore";

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const token = useAdminStore((s) => s.token);
  const setAuth = useAdminStore((s) => s.setAuth);

  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (token) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);
    try {
      const res = await AdminApi.login(username.trim(), password);
      setAuth(res.access_token, res.admin);
      navigate("/admin", { replace: true });
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Đăng nhập thất bại. Vui lòng kiểm tra tài khoản hoặc mật khẩu.";
      setErrorMsg(detail);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh w-full bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-white border border-slate-200 border-t-4 border-t-[#1D4ED8] rounded-sm p-6 space-y-5 shadow-md">
        <div className="space-y-1">
          <div className="text-base font-extrabold tracking-wider text-slate-800 leading-none">
            VNGUIDE
          </div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#1D4ED8]">
            HỆ THỐNG QUẢN TRỊ ĐA KHU VỰC TOÀN QUỐC
          </div>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-sm bg-blue-50 border border-[#1D4ED8] text-xs text-slate-800 font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tài khoản quản trị
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 rounded-sm border border-slate-300 bg-white text-xs text-slate-800 outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Mật khẩu
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-sm border border-slate-300 bg-white text-xs text-slate-800 outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-sm bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Đăng nhập Quản trị →</span>
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <span>Mặc định: admin / admin123</span>
          <a href="/" className="text-[#1D4ED8] font-bold hover:underline">
            ← Về WebApp
          </a>
        </div>
      </div>
    </div>
  );
}
