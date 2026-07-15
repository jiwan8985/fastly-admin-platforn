"use client";

import React, { useState, useEffect } from "react";
import { 
  Server, Cpu, Compass, BarChart3, ShieldCheck, RefreshCw, Sparkles, Loader2, ArrowRight
} from "lucide-react";
import Link from "next/link";
import { api } from "../../lib/api";
import { StatChart } from "../../components/custom/StatChart";
import { 
  ResponseTimeComparisonChart, 
  GeographicalTrafficChart, 
  ChrTrendChart,
  StatusCodeDistributionChart,
  ThreatIntelligencePanel,
  CachedPromptsTable
} from "../../components/custom/AnalyticalCharts";

interface FastlyService {
  id: string;
  name: string;
  type: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export default function OverviewPage() {
  const [services, setServices] = useState<FastlyService[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [rpsData, setRpsData] = useState<number[]>([1520, 1480, 1600, 1550, 1620, 1580, 1710, 1650, 1680, 1720, 1790, 1850, 1800, 1820, 1790]);
  const [hitRate, setHitRate] = useState(92.4);
  const [cacheHits, setCacheHits] = useState(1429810);
  const [cacheMiss, setCacheMiss] = useState(115902);
  
  // Custom Analytics States (POP & CHR Trend)
  const [chrTrendData, setChrTrendData] = useState<number[]>([91.5, 92.1, 91.8, 92.4, 92.0, 92.7, 93.1, 92.9, 93.5, 93.2, 93.8, 94.2, 94.0, 94.6, 95.1]);
  const [popTrafficData, setPopTrafficData] = useState<any[]>([
    { name: "아시아 태평결 (HND / Tokyo)", trafficPct: 42, requests: 28420 },
    { name: "북미 동부 (IAD / Ashburn)", trafficPct: 28, requests: 18910 },
    { name: "유럽 서부 (LHR / London)", trafficPct: 20, requests: 13540 },
    { name: "기타 에지 노드 (POP)", trafficPct: 10, requests: 6790 }
  ]);

  // New Detailed Statistics States (Status Codes, WAF threats, cached prompts)
  const [statusCodes, setStatusCodes] = useState({
    okPct: 94.8,
    redirectPct: 3.5,
    clientErrPct: 1.5,
    serverErrPct: 0.2
  });

  const [threatData, setThreatData] = useState<any[]>([
    { type: "SQL Injection Attacks", count: 148, severity: "critical" },
    { type: "Cross-Site Scripting (XSS)", count: 92, severity: "high" },
    { type: "DDoS Rate Limit Blocks", count: 1210, severity: "critical" },
    { type: "Scanner & Crawler Blocks", count: 485, severity: "medium" }
  ]);

  const [cachedPromptItems, setCachedPromptItems] = useState<any[]>([
    { prompt: "NextJS 14 App router SSR에 대해 알려줘", matchedPrompt: "Next.js 14 App Router의 SSR 작동 방식을 설명해줘", similarity: 0.92, tokensSaved: 1420, costSaved: 0.0034 },
    { prompt: "Fastly AI Accelerator 요금제 비용이 얼마야?", matchedPrompt: "Fastly AI Accelerator 상품 가격 정책이 어떻게 되나요?", similarity: 0.88, tokensSaved: 950, costSaved: 0.0022 },
    { prompt: "Rust Axum에서 CORS 설정은 어떻게 하지?", matchedPrompt: "Rust axum CORS 미들웨어 구성법 예제를 보여줘", similarity: 0.85, tokensSaved: 1680, costSaved: 0.0040 },
    { prompt: "OpenAI GPT-4o input token 가격 알려줘", matchedPrompt: "OpenAI gpt-4o 모델 비용에 대해 자세히 설명해줘", similarity: 0.94, tokensSaved: 1100, costSaved: 0.0026 }
  ]);

  useEffect(() => {
    const token = localStorage.getItem("fastly_token");
    if (!token) return;

    if (token === "demo_mode_token") {
      setServices([
        { id: "svc_edge_api_99", name: "Global-API-Gateway", type: "vcl", version: 4, created_at: "2026-06-10", updated_at: "2026-07-13" },
        { id: "svc_ecommerce_prod", name: "NextJS-Storefront", type: "vcl", version: 15, created_at: "2026-04-18", updated_at: "2026-07-11" },
        { id: "svc_docs_website", name: "Developer-Portal", type: "vcl", version: 2, created_at: "2026-07-02", updated_at: "2026-07-02" }
      ]);
      setAiEnabled(true);
      setLoading(false);
    } else {
      Promise.all([
        api.listCdnServices(),
        api.getAiStatus().catch(() => ({}))
      ])
      .then(([svcData, aiData]) => {
        setServices(Array.isArray(svcData) ? svcData : []);
        setAiEnabled(aiData?.product?.status === "active" || aiData?.status === "active");
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
    }
  }, []);

  // Live simulation of metrics
  useEffect(() => {
    const interval = setInterval(() => {
      setRpsData(prev => {
        const lastVal = prev[prev.length - 1];
        const nextVal = Math.max(900, Math.min(2800, lastVal + (Math.floor(Math.random() * 200) - 100)));
        return [...prev.slice(1), nextVal];
      });
      setCacheHits(c => c + Math.floor(Math.random() * 4) + 2);
      setCacheMiss(c => c + (Math.floor(Math.random() * 4) === 0 ? 1 : 0));
      
      // Update CHR trend
      setChrTrendData(prev => {
        const target = aiEnabled ? 98.5 : 92.5;
        const lastVal = prev[prev.length - 1];
        const nextVal = parseFloat(Math.max(88, Math.min(99.8, lastVal + (target - lastVal) * 0.1 + (Math.random() * 0.4 - 0.2))).toFixed(1));
        return [...prev.slice(1), nextVal];
      });
      
      // Update POP requests
      setPopTrafficData(prev => {
        return prev.map(p => {
          const delta = Math.floor(Math.random() * 15) + 5;
          return {
            ...p,
            requests: p.requests + delta
          };
        });
      });

      // Update WAF Threat counts
      setThreatData(prev => {
        return prev.map(t => {
          if (Math.random() > 0.6) {
            const added = t.type.includes("DDoS") ? Math.floor(Math.random() * 4) + 1 : 1;
            return {
              ...t,
              count: t.count + added
            };
          }
          return t;
        });
      });

      // Update status code variation
      setStatusCodes(prev => {
        const serverErr = Math.random() > 0.95 ? (Math.random() > 0.5 ? 0.3 : 0.1) : 0.2;
        const clientErr = parseFloat((1.3 + Math.random() * 0.4).toFixed(1));
        const redirect = parseFloat((3.4 + Math.random() * 0.3).toFixed(1));
        const ok = parseFloat((100 - serverErr - clientErr - redirect).toFixed(1));
        return {
          okPct: ok,
          redirectPct: redirect,
          clientErrPct: clientErr,
          serverErrPct: serverErr
        };
      });
    }, 1500);
    return () => clearInterval(interval);
  }, [aiEnabled]);

  useEffect(() => {
    const total = cacheHits + cacheMiss;
    if (total > 0) {
      const targetRate = aiEnabled ? 98.6 : 92.1;
      setHitRate(prev => {
        const diff = targetRate - prev;
        return parseFloat((prev + diff * 0.05).toFixed(2));
      });
    }
  }, [cacheHits, cacheMiss, aiEnabled]);

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold text-zinc-100 flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-purple-400" />
          Fastly 인프라 대시보드 개요
        </h2>
        <p className="text-zinc-500 text-sm mt-1">
          현재 연결된 계정의 CDN 서비스 활성화 상태 및 실시간 트래픽 처리 성능을 모니터링합니다.
        </p>
      </div>

      {/* Dynamic 4 Counter Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-panel rounded-2xl p-5 shadow-lg relative overflow-hidden">
          <div className="text-xs text-zinc-500 font-bold uppercase tracking-wider">실시간 요청 (RPS)</div>
          <div className="text-2xl font-black text-zinc-100 mt-2 font-mono">{rpsData[rpsData.length - 1]} req/s</div>
          <div className="text-[10px] text-zinc-400 mt-1.5 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            1.5초 간격 실시간 갱신 중
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 shadow-lg">
          <div className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Edge 캐시 히트율 (CHR)</div>
          <div className="text-2xl font-black text-zinc-100 mt-2 font-mono">{hitRate}%</div>
          <div className="text-[10px] text-zinc-400 mt-1.5 flex items-center gap-1.5">
            {aiEnabled ? (
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                AI Accelerator 가동 중 (+{(hitRate - 92.1).toFixed(1)}% 상승)
              </span>
            ) : (
              <span className="text-zinc-505 text-zinc-500">AI Accelerator 비활성화 상태</span>
            )}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 shadow-lg">
          <div className="text-xs text-zinc-505 text-zinc-500 font-bold uppercase tracking-wider">절약된 원본 대역폭</div>
          <div className="text-2xl font-black text-zinc-100 mt-2 font-mono">
            {(cacheHits * 0.00018).toFixed(2)} GB
          </div>
          <div className="text-[10px] text-zinc-400 mt-1.5">
            총 {cacheHits.toLocaleString()} 건의 Edge 즉각 응답
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 shadow-lg relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-full blur-lg" />
          <div className="text-xs text-zinc-505 text-zinc-500 font-bold uppercase tracking-wider">AI Caching 비용 절약</div>
          <div className="text-2xl font-black text-emerald-400 mt-2 font-mono">
            ${((cacheHits * (aiEnabled ? 0.75 : 0.0)) * 0.0024).toFixed(2)}
          </div>
          <div className="text-[10px] text-zinc-400 mt-1.5">
            유사 질문 시맨틱 캐싱 처리 환산 누적치
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* SVG Live requests Chart */}
        <div className="lg:col-span-2">
          <StatChart data={rpsData} minVal={900} maxVal={2800} />
        </div>

        {/* Right side panel - Active Products & Quick actions */}
        <div className="space-y-6">
          {/* Active Products Summary */}
          <div className="glass-panel rounded-2xl p-6 shadow-xl">
            <h3 className="text-sm font-semibold text-zinc-200 mb-4">Fastly Products Status</h3>
            <div className="space-y-3.5">
              <div className="flex items-center justify-between p-2.5 bg-zinc-950/40 border border-zinc-900 rounded-xl">
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4 text-purple-400" />
                  <span className="text-xs font-semibold text-zinc-300">CDN VCL Delivery</span>
                </div>
                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/20 border border-emerald-900/50 px-2 py-0.5 rounded">Active</span>
              </div>
              <div className="flex items-center justify-between p-2.5 bg-zinc-950/40 border border-zinc-900 rounded-xl">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-purple-400" />
                  <span className="text-xs font-semibold text-zinc-300">AI Accelerator</span>
                </div>
                {aiEnabled ? (
                  <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/20 border border-emerald-900/50 px-2 py-0.5 rounded">Active</span>
                ) : (
                  <span className="text-[10px] font-bold text-zinc-550 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded">Disabled</span>
                )}
              </div>
              <div className="flex items-center justify-between p-2.5 bg-zinc-950/40 border border-zinc-900 rounded-xl">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-purple-400" />
                  <span className="text-xs font-semibold text-zinc-300">Compute@Edge</span>
                </div>
                <span className="text-[10px] font-bold text-purple-400 bg-purple-950/20 border border-purple-900/50 px-2 py-0.5 rounded font-mono">READY</span>
              </div>
            </div>
          </div>

          {/* Quick list of top services */}
          <div className="glass-panel rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-zinc-200">구축된 주요 CDN 서비스</h3>
              <Link href="/dashboard/cdn" className="text-[10px] text-purple-400 hover:underline flex items-center gap-0.5">
                전체보기 <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            {loading ? (
              <div className="py-6 flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-purple-500" />
              </div>
            ) : services.length === 0 ? (
              <div className="text-xs text-zinc-650 text-center py-6">서비스가 아직 생성되지 않았습니다.</div>
            ) : (
              <div className="space-y-3">
                {services.slice(0, 3).map(svc => (
                  <div key={svc.id} className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-zinc-300 truncate max-w-[120px]">{svc.name}</span>
                    <span className="text-zinc-550 font-mono">v{svc.version}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2차 정밀 분석 차트 그리드 */}
      <div className="space-y-4">
        <h3 className="text-md font-bold text-zinc-200 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-purple-400" />
          상세 네트워크 & 캐싱 분석 패널
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <ResponseTimeComparisonChart 
            edgeLatency={aiEnabled ? 12 : 95} 
            originLatency={720} 
            isAiEnabled={aiEnabled} 
          />
          
          <ChrTrendChart 
            data={chrTrendData} 
            isAiEnabled={aiEnabled} 
          />
          
          <GeographicalTrafficChart 
            regions={popTrafficData} 
          />
        </div>
      </div>

      {/* 3차 보안 및 트래픽 응답 분석 패널 */}
      <div className="space-y-4">
        <h3 className="text-md font-bold text-zinc-200 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-rose-400" />
          보안 상태 및 트래픽 세부 통계 패널
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <StatusCodeDistributionChart 
            okPct={statusCodes.okPct}
            redirectPct={statusCodes.redirectPct}
            clientErrPct={statusCodes.clientErrPct}
            serverErrPct={statusCodes.serverErrPct}
          />
          
          <ThreatIntelligencePanel 
            threats={threatData}
          />
          
          <CachedPromptsTable 
            items={cachedPromptItems}
          />
        </div>
      </div>
    </div>
  );
}
