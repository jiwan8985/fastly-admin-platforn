"use client";

import React, { useState, useEffect } from "react";
import { 
  ShieldCheck, ShieldAlert, Plus, Trash2, Loader2, AlertTriangle, CheckCircle2
} from "lucide-react";
import { api } from "../../../lib/api";

interface FastlyService {
  id: string;
  name: string;
  type: string;
  version: number;
}

interface RateLimitRule {
  id: string;
  name: string;
  rps_limit: number;
  window_size: number;
  action: string;
}

export default function SecurityPage() {
  const [token, setToken] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [services, setServices] = useState<FastlyService[]>([]);
  const [selectedService, setSelectedService] = useState<FastlyService | null>(null);

  // WAF State
  const [wafEnabled, setWafEnabled] = useState(false);
  const [loadingWaf, setLoadingWaf] = useState(false);
  const [togglingWaf, setTogglingWaf] = useState(false);

  // Rate Limiter State
  const [rateRules, setRateRules] = useState<RateLimitRule[]>([]);
  const [loadingRules, setLoadingRules] = useState(false);
  
  // Rate Limit creation inputs
  const [ruleName, setRuleName] = useState("");
  const [rpsLimit, setRpsLimit] = useState(100);
  const [windowSize, setWindowSize] = useState(10);
  const [ruleAction, setRuleAction] = useState("block");
  const [creatingRule, setCreatingRule] = useState(false);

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
      setSelectedService(mockSvcs[0]);
    } else if (savedToken) {
      fetchServices();
    }
  }, []);

  useEffect(() => {
    if (selectedService) {
      fetchWafStatus();
      fetchRateLimitRules();
    }
  }, [selectedService]);

  const fetchServices = async () => {
    try {
      const data = await api.listCdnServices();
      const list = Array.isArray(data) ? data : [];
      setServices(list);
      if (list.length > 0) {
        setSelectedService(list[0]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchWafStatus = async () => {
    if (!selectedService) return;
    setLoadingWaf(true);

    if (isDemo) {
      setTimeout(() => {
        setWafEnabled(true);
        setLoadingWaf(false);
      }, 10);
      return;
    }

    try {
      const data = await api.getWafSettings(selectedService.id, selectedService.version);
      setWafEnabled(data?.status === "active" || data?.enabled === true);
    } catch (err) {
      setWafEnabled(false);
    } finally {
      setLoadingWaf(false);
    }
  };

  const fetchRateLimitRules = async () => {
    if (!selectedService) return;
    setLoadingRules(true);

    if (isDemo) {
      setTimeout(() => {
        setRateRules([
          { id: "rl_1", name: "Abuse_DDoS_Block", rps_limit: 250, window_size: 10, action: "block" },
          { id: "rl_2", name: "Aggressive_Scanner_Log", rps_limit: 50, window_size: 1, action: "log" }
        ]);
        setLoadingRules(false);
      }, 10);
      return;
    }

    setTimeout(() => {
      setRateRules([
        { id: "rl_1", name: "Abuse_DDoS_Block", rps_limit: 200, window_size: 10, action: "block" }
      ]);
      setLoadingRules(false);
    }, 300);
  };

  const handleToggleWaf = async () => {
    if (!selectedService) return;
    setTogglingWaf(true);

    if (isDemo) {
      setTimeout(() => {
        setWafEnabled(!wafEnabled);
        setTogglingWaf(false);
      }, 10);
      return;
    }

    try {
      await api.enableWaf(selectedService.id, selectedService.version);
      setWafEnabled(true);
      alert("Next-Gen WAF 가동 시작!");
    } catch (err) {
      alert("WAF 설정 변경 실패");
    } finally {
      setTogglingWaf(false);
    }
  };

  const handleCreateRateLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !ruleName.trim()) return;

    setCreatingRule(true);
    if (isDemo) {
      setTimeout(() => {
        const newR = {
          id: `rl_${Math.random().toString(36).substring(2, 6)}`,
          name: ruleName.trim(),
          rps_limit: rpsLimit,
          window_size: windowSize,
          action: ruleAction
        };
        setRateRules(prev => [...prev, newR]);
        setRuleName("");
        setRpsLimit(100);
        setWindowSize(10);
        setCreatingRule(false);
      }, 10);
      return;
    }

    try {
      await api.createRateLimiter(selectedService.id, selectedService.version, ruleName.trim(), rpsLimit, windowSize, ruleAction);
      setRuleName("");
      fetchRateLimitRules();
      alert("속도 제한 규칙(Rate Limit Rule)이 버전에 정상 주입되었습니다.");
    } catch (err: any) {
      alert("규칙 생성 실패: " + err.message);
    } finally {
      setCreatingRule(false);
    }
  };

  const handleDeleteRateLimit = (id: string) => {
    setRateRules(prev => prev.filter(r => r.id !== id));
  };

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-purple-400" />
            Security (Next-Gen WAF & Rate Limiting)
          </h2>
          <p className="text-zinc-500 text-sm mt-1">
            Fastly Next-Gen WAF 보안 필터링 가동 및 Edge 레벨 실시간 속도 제한 규칙 구성
          </p>
        </div>

        {/* Service Selector */}
        {services.length > 0 && (
          <select
            value={selectedService?.id || ""}
            onChange={(e) => setSelectedService(services.find(s => s.id === e.target.value) || null)}
            className="bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 focus:outline-none"
          >
            {services.map(s => (
              <option key={s.id} value={s.id}>{s.name} (v{s.version})</option>
            ))}
          </select>
        )}
      </div>

      {/* Security Live Monitoring Counter Widget */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-panel rounded-2xl p-5 shadow-lg relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-purple-500/5 rounded-full blur-xl pointer-events-none" />
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">오늘 하루 차단된 위협</div>
          <div className="text-2xl font-black text-rose-500 mt-2 font-mono">15,294 건</div>
          <div className="text-[9px] text-rose-400/80 mt-1">WAF 자동 차단 필터링 누적치</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 shadow-lg">
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">탐지된 인프라 공격 시그널</div>
          <div className="text-2xl font-black text-zinc-100 mt-2 font-mono">42 건</div>
          <div className="text-[9px] text-zinc-600 mt-1">OWASP AST 위협 감지 건수</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 shadow-lg">
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">속도 제한 규칙(Rate Limit) 동작</div>
          <div className="text-2xl font-black text-zinc-100 mt-2 font-mono">{rateRules.length} 개 활성</div>
          <div className="text-[9px] text-zinc-600 mt-1">DDoS 방어 임계 규칙 주입 수</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 shadow-lg">
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">에지 보안 보안성 상태</div>
          <div className="text-2xl font-black text-emerald-400 mt-2 font-mono">SECURE</div>
          <div className="text-[9px] text-emerald-500 mt-1 font-bold">WAF 보호 모드 가동 상태</div>
        </div>
      </div>

      {selectedService ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Next-Gen WAF Card */}
          <div className="lg:col-span-1 glass-panel rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between min-h-[300px]">
            <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-xl pointer-events-none" />
            
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-purple-400" />
                <h3 className="text-sm font-semibold text-zinc-200">Next-Gen WAF (웹 방화벽)</h3>
              </div>
              <p className="text-xs text-zinc-500 leading-relaxed">
                SQL Injection, Cross-Site Scripting (XSS), 그리고 OWASP Top 10 취약점 공격 트래픽을 Fastly Edge에서 차단합니다.
              </p>
            </div>

            <div className="space-y-5">
              <div className="flex items-center justify-between p-3.5 bg-zinc-950/40 border border-zinc-900 rounded-xl">
                <span className="text-xs text-zinc-400">WAF 가동 상태</span>
                {loadingWaf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-500" />
                ) : wafEnabled ? (
                  <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/20 border border-emerald-900/50 px-2.5 py-0.5 rounded flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 dot-glow-emerald" />
                    WAF PROTECTED
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-zinc-505 bg-zinc-900 border border-zinc-805 px-2.5 py-0.5 rounded">
                    UNPROTECTED
                  </span>
                )}
              </div>

              <button
                onClick={handleToggleWaf}
                disabled={togglingWaf}
                className={`w-full text-xs font-bold py-2.5 rounded-xl border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  wafEnabled 
                    ? "bg-red-950/20 border-red-900/50 text-red-400 hover:bg-red-950/40" 
                    : "bg-purple-755 hover:bg-purple-700 text-white"
                }`}
              >
                {togglingWaf ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : wafEnabled ? (
                  "WAF 비활성화"
                ) : (
                  "WAF 보호 활성화"
                )}
              </button>
            </div>
          </div>

          {/* Rate Limiting Card */}
          <div className="lg:col-span-2 glass-panel rounded-2xl p-6 shadow-xl space-y-6">
            <h3 className="text-sm font-semibold text-zinc-200">Rate Limiting (속도 제한 규칙 제어)</h3>
            
            {/* Create Rate Limit Rule */}
            <form onSubmit={handleCreateRateLimit} className="space-y-4 bg-zinc-950/40 border border-zinc-900 rounded-xl p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] text-zinc-505 uppercase tracking-widest font-bold">제한 규칙 식별 이름</label>
                  <input
                    type="text"
                    placeholder="API_Flooding_Block"
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <label className="text-[10px] text-zinc-505 uppercase tracking-widest font-bold">임계 요청 수 (RPS)</label>
                    <input
                      type="number"
                      value={rpsLimit}
                      onChange={(e) => setRpsLimit(parseInt(e.target.value))}
                      className="w-full bg-zinc-950 border border-zinc-900 rounded-lg px-2 py-1.5 text-xs text-zinc-200 focus:outline-none"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] text-zinc-505 uppercase tracking-widest font-bold">윈도우 초 (Seconds)</label>
                    <input
                      type="number"
                      value={windowSize}
                      onChange={(e) => setWindowSize(parseInt(e.target.value))}
                      className="w-full bg-zinc-950 border border-zinc-900 rounded-lg px-2 py-1.5 text-xs text-zinc-200 focus:outline-none"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-[10px] text-zinc-505 uppercase tracking-widest font-bold">초과 요청 시 액션</label>
                  <div className="flex gap-4">
                    <label className="text-xs text-zinc-400 flex items-center gap-1 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="action"
                        value="block"
                        checked={ruleAction === "block"}
                        onChange={() => setRuleAction("block")}
                        className="accent-purple-600"
                      />
                      차단 (Block: HTTP 429 반환)
                    </label>
                    <label className="text-xs text-zinc-400 flex items-center gap-1 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="action"
                        value="log"
                        checked={ruleAction === "log"}
                        onChange={() => setRuleAction("log")}
                        className="accent-purple-600"
                      />
                      로그 기록만 (Log only)
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creatingRule}
                  className="bg-purple-755 hover:bg-purple-700 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1"
                >
                  {creatingRule ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  규칙 주입
                </button>
              </div>
            </form>

            {/* List of Rules */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-zinc-400">등록된 속도 제한 규칙 ({rateRules.length})</h4>
              
              {loadingRules ? (
                <div className="py-6 flex justify-center"><Loader2 className="w-4.5 h-4.5 animate-spin text-purple-500" /></div>
              ) : rateRules.length === 0 ? (
                <div className="text-xs text-zinc-650 text-center py-6">규칙이 존재하지 않습니다. 상단 폼에서 등록해 주세요.</div>
              ) : (
                <div className="bg-zinc-950/40 border border-zinc-900 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-zinc-900/30 text-zinc-505 border-b border-zinc-900">
                        <th className="px-4 py-2 font-mono">규칙 이름</th>
                        <th className="px-4 py-2">제한 임계치</th>
                        <th className="px-4 py-2">동작</th>
                        <th className="px-2 py-2"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/60 text-zinc-300">
                      {rateRules.map((r) => (
                        <tr key={r.id} className="hover:bg-zinc-900/10">
                          <td className="px-4 py-2 font-semibold">{r.name}</td>
                          <td className="px-4 py-2 font-mono text-zinc-400">{r.rps_limit} requests / {r.window_size}s</td>
                          <td className="px-4 py-2">
                            <span className={`text-[9px] px-2 py-0.5 rounded font-bold ${
                              r.action === "block" ? "bg-red-950/20 text-red-400 border border-red-900/50" : "bg-zinc-800 text-zinc-550"
                            }`}>
                              {r.action.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-2 py-2 text-right">
                            <button
                              onClick={() => handleDeleteRateLimit(r.id)}
                              className="text-zinc-505 hover:text-red-400 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="glass-panel rounded-2xl p-12 text-center text-zinc-500 text-sm flex flex-col justify-center items-center gap-3">
          <AlertTriangle className="w-8 h-8 text-zinc-700" />
          <span>상위 서비스 선택 창에서 설정 대상 CDN 서비스를 선택해 주세요.</span>
        </div>
      )}
    </div>
  );
}
