"use client";

import React, { useState, useEffect } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import { api } from "../../lib/api";

interface ImageOptimizerSettingsProps {
  serviceId: string;
  version: number;
  isDemo: boolean;
  initialEnabled: boolean;
  initialQuality: number;
  initialAutoWebp: boolean;
}

export function ImageOptimizerSettings({
  serviceId,
  version,
  isDemo,
  initialEnabled,
  initialQuality,
  initialAutoWebp,
}: ImageOptimizerSettingsProps) {
  const [ioEnabled, setIoEnabled] = useState(initialEnabled);
  const [ioQuality, setIoQuality] = useState(initialQuality);
  const [ioAutoWebp, setIoAutoWebp] = useState(initialAutoWebp);
  const [updatingIo, setUpdatingIo] = useState(false);

  useEffect(() => {
    setIoEnabled(initialEnabled);
    setIoQuality(initialQuality);
    setIoAutoWebp(initialAutoWebp);
  }, [initialEnabled, initialQuality, initialAutoWebp]);

  const handleUpdateIoSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingIo(true);

    if (isDemo) {
      setTimeout(() => {
        setUpdatingIo(false);
        alert("Fastly Image Optimizer (IO) 설정이 저장되었습니다.");
      }, 600);
      return;
    }

    try {
      const statusStr = ioEnabled ? "enabled" : "disabled";
      await api.updateIoSettings(serviceId, version, statusStr, ioQuality, ioAutoWebp);
      alert("Image Optimizer 설정이 성공적으로 반영되었습니다.");
    } catch (err: any) {
      console.error(err);
      alert("Image Optimizer 설정 반영 실패: " + err.message);
    } finally {
      setUpdatingIo(false);
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-6 shadow-xl relative overflow-hidden">
      <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-xl pointer-events-none" />
      <h3 className="text-sm font-bold text-zinc-200 mb-3.5 flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-purple-400" />
        Fastly Image Optimizer (IO) 이미지 최적화 설정
      </h3>
      <form onSubmit={handleUpdateIoSettings} className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 bg-zinc-950/40 border border-zinc-900 rounded-xl p-4">
        <div className="space-y-4 flex-1">
          <div className="flex items-center gap-3">
            <label className="text-xs text-zinc-400 font-bold flex items-center gap-1.5 select-none cursor-pointer">
              <input
                type="checkbox"
                checked={ioEnabled}
                onChange={(e) => setIoEnabled(e.target.checked)}
                className="accent-purple-600 rounded w-4 h-4"
              />
              Image Optimizer (IO) 상품 활성화
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">기본 압축 품질 (Quality)</label>
              <input
                type="number"
                min="1"
                max="100"
                value={ioQuality}
                onChange={(e) => setIoQuality(parseInt(e.target.value))}
                className="w-full bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1 text-xs text-zinc-300"
              />
            </div>
            <div className="space-y-1.5 flex items-end">
              <label className="text-xs text-zinc-400 font-bold flex items-center gap-1.5 cursor-pointer pb-1">
                <input
                  type="checkbox"
                  checked={ioAutoWebp}
                  onChange={(e) => setIoAutoWebp(e.target.checked)}
                  className="accent-purple-600 rounded"
                />
                브라우저 감지 WebP/AVIF 자동 변환
              </label>
            </div>
          </div>
        </div>
        <button
          type="submit"
          disabled={updatingIo}
          className="bg-zinc-900 border border-zinc-800 hover:border-purple-800/40 text-zinc-300 px-5 py-2.5 rounded-xl text-xs font-bold shrink-0 transition"
        >
          {updatingIo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "최적화 저장"}
        </button>
      </form>
    </div>
  );
}
