import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { CheckCircle2, Database, Server, UtensilsCrossed } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

interface HealthResponse {
  status: string;
  service: string;
  version: string;
  database: {
    connected: boolean;
    name: string;
    engine: string;
  };
}

export default function App() {
  const { data, isLoading, isError } = useQuery<HealthResponse>({
    queryKey: ["system-health"],
    queryFn: async () => {
      const res = await axios.get<HealthResponse>(`${API_BASE}/health`);
      return res.data;
    },
  });

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-stone-950 via-stone-900 to-stone-950 p-6 text-white">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500 text-white shadow-lg shadow-brand-500/30">
            <UtensilsCrossed className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Vĩnh Khánh Food Tour</h1>
            <p className="text-xs text-stone-400">Monorepo Infrastructure v2.0 — Phase 1</p>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl bg-black/30 p-4 border border-white/5 text-sm">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-stone-300">
              <Server className="h-4 w-4 text-brand-500" /> FastAPI Backend
            </span>
            {isLoading ? (
              <span className="text-amber-400 text-xs">Đang kết nối...</span>
            ) : isError ? (
              <span className="text-red-400 text-xs font-medium">Mất kết nối</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-400 text-xs font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" /> {data?.status} (v{data?.version})
              </span>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-white/5 pt-3">
            <span className="flex items-center gap-2 text-stone-300">
              <Database className="h-4 w-4 text-brand-500" /> PostgreSQL DB
            </span>
            {data?.database?.connected ? (
              <span className="text-emerald-400 text-xs font-semibold">{data.database.name}</span>
            ) : (
              <span className="text-stone-500 text-xs">—</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
