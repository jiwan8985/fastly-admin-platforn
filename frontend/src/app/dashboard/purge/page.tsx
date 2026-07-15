"use client";

import React, { useState, useEffect } from "react";
import { 
  Trash2, AlertTriangle, Loader2, CheckCircle2, ShieldAlert
} from "lucide-react";
import { api } from "../../../lib/api";

interface FastlyService {
  id: string;
  name: string;
  type: string;
  version: number;
}

export default function PurgePage() {
  const [token, setToken] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [services, setServices] = useState<FastlyService[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  
  // Input fields
  const [purgeKey, setPurgeKey] = useState("");
  const [purgeUrl, setPurgeUrl] = useState("");

  // Running states
  const [purging, setPurging] = useState(false);
  const [purgeResult, setPurgeResult] = useState<string | null>(null);
  const [purgeError, setPurgeError] = useState<string | null>(null);

  useEffect(() => {
    const savedToken = localStorage.getItem("fastly_token");
    setToken(savedToken);
    if (savedToken === "demo_mode_token") {
      setIsDemo(true);
      const mockSvcs = [
        { id: "svc_edge_api_99", name: "Global-API-Gateway", type: "vcl", version: 4 },
        { id: "svc_ecommerce_prod", name: "NextJS-Storefront", type: "vcl", version: 15 }
      ];
      setServices(mockSvcs);
      setSelectedServiceId(mockSvcs[0].id);
    } else if (savedToken) {
      fetchServices();
    }
  }, []);

  const fetchServices = async () => {
    try {
      const data = await api.listCdnServices();
      const list = Array.isArray(data) ? data : [];
      setServices(list);
      if (list.length > 0) {
        setSelectedServiceId(list[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleKeyPurge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedServiceId || !purgeKey.trim()) return;

    setPurging(true);
    setPurgeResult(null);
    setPurgeError(null);

    if (isDemo) {
      setTimeout(() => {
        setPurgeResult(`[성공] Surrogate-Key [${purgeKey.trim()}] 캐시 무효화 완료. 글로벌 엣지 노드 반영 시간: 124ms.`);
        setPurgeKey("");
        setPurging(false);
      }, 10);
      return;
    }

    try {
      await api.purgeKey(selectedServiceId, purgeKey.trim());
      setPurgeResult(`[성공] Surrogate-Key [${purgeKey.trim()}] 캐시가 즉시 파기되었습니다.`);
      setPurgeKey("");
    } catch (err: any) {
      setPurgeError("Purge 실패: " + err.message);
    } finally {
      setPurging(false);
    }
  };

  const handleUrlPurge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !purgeUrl.trim()) return;

    setPurging(true);
    setPurgeResult(null);
    setPurgeError(null);

    if (isDemo) {
      setTimeout(() => {
        setPurgeResult(`[성공] 단일 URL [${purgeUrl.trim()}] 캐시 무효화 완료. 글로벌 엣지 반영 시간: 142ms.`);
        setPurgeUrl("");
        setPurging(false);
      }, 10);
      return;
    }

    try {
      const res = await fetch(`https://api.fastly.com/purge/${purgeUrl.replace(/^https?:\/\//, "")}`, {
        method: "POST",
        headers: {
          "Fastly-Key": token,
          "Accept": "application/json"
        }
      });

      if (res.ok) {
        setPurgeResult(`[성공] URL [${purgeUrl.trim()}] 캐시 무효화 완료.`);
        setPurgeUrl("");
      } else {
        const txt = await res.text();
        setPurgeError("Purge 실패: " + txt);
      }
    } catch (err) {
      setPurgeError("요청 송신 중 오류가 발생했습니다.");
    } finally {
      setPurging(false);
    }
  };

  const handlePurgeAll = async () => {
    if (!selectedServiceId) return;
    const confirmVal = window.confirm("경고: 이 서비스의 전체 캐시 데이터(Purge All)가 삭제됩니다. 정말 진행하시겠습니까?");
    if (!confirmVal) return;

    setPurging(true);
    setPurgeResult(null);
    setPurgeError(null);

    if (isDemo) {
      setTimeout(() => {
        setPurgeResult(`[성공] 서비스 [${selectedServiceId}] 내의 모든 캐시 데이터를 Edge 서버군에서 완전히 소거했습니다.`);
        setPurging(false);
      }, 10);
      return;
    }

    try {
      await api.purgeAll(selectedServiceId);
      setPurgeResult(`[성공] 전체 캐시 데이터(Purge All)가 소거되었습니다.`);
    } catch (err: any) {
      setPurgeError("Purge All 실패: " + err.message);
    } finally {
      setPurging(false);
    }
  };

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold text-zinc-100 flex items-center gap-2">
          <Trash2 className="w-6 h-6 text-purple-400" />
          Instant Purging (캐시 즉시 파기)
        </h2>
        <p className="text-zinc-555 text-zinc-500 text-sm mt-1">
          Surrogate-Key 또는 URL 패턴을 지정하여 전세계 Edge POP 서버군에 적재된 캐시를 150ms 이내에 즉각 파기합니다.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Columns: Forms */}
        <div className="lg:col-span-2 space-y-6">
          {/* Surrogate Key Purge Card */}
          <div className="glass-panel rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-zinc-200">Surrogate-Key 기반 캐시 무효화</h3>
            <form onSubmit={handleKeyPurge} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] text-zinc-505 uppercase tracking-widest font-bold">대상 서비스</label>
                  <select
                    value={selectedServiceId}
                    onChange={(e) => setSelectedServiceId(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-900 rounded-xl px-3 py-2.5 text-xs text-zinc-300 focus:outline-none"
                    required
                  >
                    {services.map(svc => (
                      <option key={svc.id} value={svc.id}>{svc.name} ({svc.id})</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] text-zinc-505 uppercase tracking-widest font-bold">Surrogate-Key (캐시 키)</label>
                  <input
                    type="text"
                    placeholder="예: posts, category_5, pricing_v2"
                    value={purgeKey}
                    onChange={(e) => setPurgeKey(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:border-purple-500 text-zinc-200 transition"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={purging || !selectedServiceId}
                className="bg-purple-755 hover:bg-purple-700 text-white rounded-xl px-5 py-2 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-lg shadow-purple-900/20"
              >
                {purging ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Surrogate-Key 즉시 퍼지
              </button>
            </form>
          </div>

          {/* URL Purge Card */}
          <div className="glass-panel rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-zinc-200">단일 URL 기반 캐시 무효화</h3>
            <form onSubmit={handleUrlPurge} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] text-zinc-505 uppercase tracking-widest font-bold">대상 웹 주소 (URL)</label>
                <input
                  type="text"
                  placeholder="예: https://www.my-domain.com/static/logo.png"
                  value={purgeUrl}
                  onChange={(e) => setPurgeUrl(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:border-purple-500 text-zinc-200 transition"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={purging}
                className="bg-zinc-900 border border-zinc-850 hover:border-purple-850/40 text-zinc-300 rounded-xl px-5 py-2 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                {purging ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                지정 URL 퍼지
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Danger Zone (Purge All) & Results */}
        <div className="space-y-6">
          {/* Danger Zone */}
          <div className="glass-panel rounded-2xl p-6 border-red-950/60 shadow-xl space-y-4">
            <div className="flex items-center gap-2 text-red-400">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold">Danger Zone</h3>
            </div>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Purge All 명령은 해당 CDN 서비스에 저장된 전세계 모든 캐시(HTML, 이미지, 정적 리소스 등)를 일시에 파기합니다. 오리진 서버에 트래픽이 폭증할 수 있으므로 주의해 주세요.
            </p>
            <button
              onClick={handlePurgeAll}
              disabled={purging || !selectedServiceId}
              className="w-full bg-red-950/30 hover:bg-red-950/50 border border-red-900/50 hover:border-red-800 text-red-400 text-xs py-2.5 rounded-xl font-bold transition cursor-pointer"
            >
              전체 캐시 소거 (Purge All)
            </button>
          </div>

          {/* Purge Result Notifications */}
          {(purgeResult || purgeError) && (
            <div className={`p-4 border rounded-xl text-xs leading-relaxed animate-slide-up ${
              purgeResult 
                ? "bg-emerald-950/20 border-emerald-900/40 text-emerald-400" 
                : "bg-red-950/20 border-red-900/40 text-red-400"
            }`}>
              <div className="flex gap-2 items-center font-bold mb-1">
                {purgeResult ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                )}
                <span>Edge Purge Result</span>
              </div>
              {purgeResult || purgeError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
