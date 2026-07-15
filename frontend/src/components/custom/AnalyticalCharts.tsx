"use client";

import React, { useMemo } from "react";
import { Zap, Globe, Sparkles, TrendingUp } from "lucide-react";

// 1. Response Time Comparison Chart (Edge vs Origin)
interface ResponseTimeProps {
  edgeLatency: number; // e.g. 15
  originLatency: number; // e.g. 750
  isAiEnabled: boolean;
}

export function ResponseTimeComparisonChart({ edgeLatency, originLatency, isAiEnabled }: ResponseTimeProps) {
  const percentageFaster = useMemo(() => {
    if (originLatency === 0) return 0;
    return parseFloat(((1 - edgeLatency / originLatency) * 100).toFixed(1));
  }, [edgeLatency, originLatency]);

  return (
    <div className="glass-panel rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between h-full min-h-[300px]">
      <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-2xl pointer-events-none" />
      
      <div>
        <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-1.5">
          <Zap className="w-4 h-4 text-amber-400" />
          반응 속도 분석 (Edge vs Origin)
        </h3>
        <p className="text-[10px] text-zinc-500 font-medium mt-0.5">
          Fastly Edge 캐시 호출과 원본 백엔드/LLM 호출의 지연 시간 비교
        </p>
      </div>

      <div className="my-6 space-y-4">
        {/* Edge Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-purple-300 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-purple-400 dot-glow-purple" />
              Edge Cache HIT {isAiEnabled && "(시맨틱 가속)"}
            </span>
            <span className="text-zinc-300 font-mono">{edgeLatency} ms</span>
          </div>
          <div className="w-full bg-zinc-950/60 rounded-full h-3 border border-zinc-900 overflow-hidden relative">
            <div 
              className="bg-gradient-to-r from-purple-500 to-indigo-500 h-full rounded-full transition-all duration-1000 shadow-[0_0_8px_rgba(168,85,247,0.5)]"
              style={{ width: `${Math.max(2, (edgeLatency / originLatency) * 100)}%` }}
            />
          </div>
        </div>

        {/* Origin Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-rose-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 dot-glow-red" />
              Backend Origin / LLM API 직접 호출
            </span>
            <span className="text-zinc-300 font-mono">{originLatency} ms</span>
          </div>
          <div className="w-full bg-zinc-950/60 rounded-full h-3 border border-zinc-900 overflow-hidden relative">
            <div 
              className="bg-gradient-to-r from-rose-500 to-red-600 h-full rounded-full transition-all duration-1000 shadow-[0_0_8px_rgba(244,63,94,0.4)]"
              style={{ width: "100%" }}
            />
          </div>
        </div>
      </div>

      <div className="bg-purple-950/20 border border-purple-900/30 rounded-xl p-3 flex items-center justify-between">
        <span className="text-[10px] text-purple-300 font-semibold uppercase tracking-wider">가속 성능 향상</span>
        <span className="text-xs font-black text-emerald-400 font-mono flex items-center gap-0.5">
          <Sparkles className="w-3.5 h-3.5" />
          {percentageFaster}% 지연시간 단축
        </span>
      </div>
    </div>
  );
}

// 2. Geographical POP Region Traffic Distribution Chart
interface TrafficRegion {
  name: string; // e.g. "Tokyo (HND)"
  trafficPct: number; // e.g. 45
  requests: number; // e.g. 8420
}

interface POPRegionProps {
  regions: TrafficRegion[];
}

export function GeographicalTrafficChart({ regions }: POPRegionProps) {
  return (
    <div className="glass-panel rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between h-full min-h-[300px]">
      <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />

      <div>
        <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-1.5">
          <Globe className="w-4 h-4 text-sky-400" />
          글로벌 POP 트래픽 분산
        </h3>
        <p className="text-[10px] text-zinc-500 font-medium mt-0.5">
          전세계 주요 Fastly Edge POP 노드별 처리 비중
        </p>
      </div>

      <div className="my-5 space-y-3.5">
        {regions.map((region, idx) => (
          <div key={region.name} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-zinc-300">{region.name}</span>
              <div className="space-x-2 font-mono text-[10px] text-zinc-400">
                <span>{region.requests.toLocaleString()} reqs</span>
                <span className="font-bold text-sky-400">{region.trafficPct}%</span>
              </div>
            </div>
            <div className="w-full bg-zinc-950/60 rounded-full h-2 border border-zinc-900 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-sky-400 to-indigo-500 h-full rounded-full transition-all duration-700"
                style={{ 
                  width: `${region.trafficPct}%`,
                  transitionDelay: `${idx * 100}ms`
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="text-[9px] text-zinc-500 text-center border-t border-zinc-900 pt-3">
        Anycast 라우팅에 의해 지리적으로 가장 인접한 POP로 자동 분산 연동됩니다.
      </div>
    </div>
  );
}

// 3. Cache Hit Rate (CHR) Trend Chart over Time
interface ChrTrendProps {
  data: number[]; // Array of percentages e.g. [91.2, 92.4, 91.8...]
  isAiEnabled: boolean;
}

export function ChrTrendChart({ data, isAiEnabled }: ChrTrendProps) {
  const latestChr = data[data.length - 1] || 0;
  
  // Create SVG points
  const points = useMemo(() => {
    return data.map((val, idx) => {
      const x = (idx / (data.length - 1)) * 100;
      const pct = (val - 85) / 15; // Range: 85% to 100%
      const y = 100 - pct * 70 - 15; // padding top/bottom
      return `${x},${y}`;
    }).join(" ");
  }, [data]);

  // Area points
  const areaPoints = useMemo(() => {
    if (!data.length) return "";
    const lastIdx = data.length - 1;
    const firstY = 100 - ((data[0] - 85) / 15) * 70 - 15;
    const lastY = 100 - ((data[lastIdx] - 85) / 15) * 70 - 15;
    return `0,100 0,${firstY} ${points} 100,${lastY} 100,100`;
  }, [data, points]);

  return (
    <div className="glass-panel rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between h-full min-h-[300px]">
      <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />

      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            캐시 히트율(CHR) 추이 분석
          </h3>
          <p className="text-[10px] text-zinc-500 font-medium mt-0.5">
            최근 트래픽에 따른 에지 캐시 히트 효율 변화
          </p>
        </div>
        <div className="text-right">
          <div className="text-sm font-black text-emerald-400 font-mono">{latestChr}%</div>
          <span className="text-[8px] text-zinc-500 uppercase tracking-widest font-bold font-mono">Current CHR</span>
        </div>
      </div>

      <div className="w-full flex-1 bg-zinc-950/40 rounded-xl border border-zinc-900/60 p-3 my-4 relative overflow-hidden flex flex-col justify-between min-h-[140px]">
        {/* Guides */}
        <div className="absolute top-1 right-2 text-[8px] text-zinc-700 font-mono">100%</div>
        <div className="absolute bottom-1 right-2 text-[8px] text-zinc-700 font-mono">85%</div>
        
        {/* Dotted target line */}
        <div 
          className="absolute w-full border-t border-dashed border-emerald-950/80 pointer-events-none"
          style={{ top: "35%" }} // Approx 95% target
        />

        <div className="w-full h-full pt-4 pb-2">
          <svg className="w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="chrChartGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Grid Line */}
            <line x1="0" y1="50" x2="100" y2="50" stroke="#121215" strokeWidth="0.5" strokeDasharray="3,3" />

            {/* Gradient Area */}
            {areaPoints && (
              <polygon
                fill="url(#chrChartGrad)"
                points={areaPoints}
              />
            )}

            {/* Trend line */}
            {points && (
              <polyline
                fill="none"
                stroke={isAiEnabled ? "#34d399" : "#10b981"}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
              />
            )}
          </svg>
        </div>
      </div>

      <div className="text-[10px] text-zinc-400 bg-zinc-950/30 border border-zinc-900 rounded-lg p-2 flex items-center justify-between">
        <span>목표 임계치 (SLA: 95%)</span>
        <span className="text-emerald-400 font-bold font-mono">충족함</span>
      </div>
    </div>
  );
}
