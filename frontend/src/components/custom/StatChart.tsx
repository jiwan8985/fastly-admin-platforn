"use client";

import React, { useMemo } from "react";

interface StatChartProps {
  data: number[];
  minVal?: number;
  maxVal?: number;
}

export function StatChart({ data, minVal = 800, maxVal = 3000 }: StatChartProps) {
  const avg = useMemo(() => {
    if (!data.length) return 0;
    return Math.floor(data.reduce((a, b) => a + b, 0) / data.length);
  }, [data]);

  // Convert points to SVG string format
  const points = useMemo(() => {
    return data.map((val, idx) => {
      const x = (idx / (data.length - 1)) * 100;
      const pct = ((val - minVal) / (maxVal - minVal)) * 100;
      const y = 100 - pct * 0.75 - 15; // padding top/bottom
      return `${x},${y}`;
    }).join(" ");
  }, [data, minVal, maxVal]);

  // Area under path points
  const areaPoints = useMemo(() => {
    if (!data.length) return "";
    const lastIdx = data.length - 1;
    const lastX = 100;
    const firstY = 100 - (((data[0] - minVal) / (maxVal - minVal)) * 100) * 0.75 - 15;
    const lastY = 100 - (((data[lastIdx] - minVal) / (maxVal - minVal)) * 100) * 0.75 - 15;
    return `0,100 0,${firstY} ${points} ${lastX},${lastY} ${lastX},100`;
  }, [data, points, minVal, maxVal]);

  // Coordinates of the last data point for the glowing dot indicator
  const lastDot = useMemo(() => {
    if (!data.length) return { x: 0, y: 0 };
    const idx = data.length - 1;
    const x = 100;
    const pct = ((data[idx] - minVal) / (maxVal - minVal)) * 100;
    const y = 100 - pct * 0.75 - 15;
    return { x, y };
  }, [data, minVal, maxVal]);

  return (
    <div className="glass-panel rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between h-full min-h-[340px]">
      {/* Glow aura */}
      <div className="absolute -top-12 -left-12 w-48 h-48 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-sm font-bold text-zinc-200">글로벌 에지 인프라 요청 패턴 (실시간 그래프)</h3>
          <p className="text-[10px] text-zinc-500 font-medium mt-0.5">Fastly POP 분산 실시간 요청 분석</p>
        </div>
        <div className="text-right">
          <span className="text-[10px] text-purple-400 font-bold uppercase tracking-wider font-mono">Real-time CHR</span>
          <div className="text-xs text-zinc-300 font-mono font-bold">Avg: {avg.toLocaleString()} RPS</div>
        </div>
      </div>
      
      <div className="w-full flex-1 bg-zinc-950/40 rounded-2xl border border-zinc-900/60 p-4 relative overflow-hidden flex flex-col justify-between">
        {/* Y Axis Guides */}
        <div className="absolute top-2 left-4 text-[9px] text-zinc-650 font-mono font-bold">{maxVal.toLocaleString()} RPS</div>
        <div className="absolute bottom-2 left-4 text-[9px] text-zinc-650 font-mono font-bold">{minVal.toLocaleString()} RPS</div>

        <div className="w-full h-full pt-4 pb-2">
          <svg className="w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="statChartGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#c084fc" stopOpacity="0.15" />
                <stop offset="100%" stopColor="#818cf8" stopOpacity="0.0" />
              </linearGradient>
              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="1.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Grid lines */}
            <line x1="0" y1="20" x2="100" y2="20" stroke="#121215" strokeWidth="0.5" strokeDasharray="3,3" />
            <line x1="0" y1="45" x2="100" y2="45" stroke="#121215" strokeWidth="0.5" strokeDasharray="3,3" />
            <line x1="0" y1="70" x2="100" y2="70" stroke="#121215" strokeWidth="0.5" strokeDasharray="3,3" />
            
            {/* Area gradient under path */}
            {areaPoints && (
              <polygon
                fill="url(#statChartGrad)"
                points={areaPoints}
              />
            )}

            {/* Glowing neon background duplicate line */}
            {points && (
              <polyline
                fill="none"
                stroke="#a855f7"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.3"
                filter="url(#glow)"
                points={points}
              />
            )}

            {/* Main sharp line */}
            {points && (
              <polyline
                fill="none"
                stroke="#c084fc"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
              />
            )}

            {/* Glowing endpoint indicator */}
            {lastDot.x > 0 && (
              <>
                <circle cx={lastDot.x} cy={lastDot.y} r="3.5" fill="#a855f7" opacity="0.4" className="animate-ping" style={{ transformOrigin: `${lastDot.x}px ${lastDot.y}px` }} />
                <circle cx={lastDot.x} cy={lastDot.y} r="2" fill="#c084fc" />
              </>
            )}
          </svg>
        </div>
      </div>
    </div>
  );
}
