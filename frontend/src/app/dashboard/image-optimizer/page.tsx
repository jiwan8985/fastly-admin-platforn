"use client";

import React, { useState, useEffect } from "react";
import { 
  Sparkles, RefreshCw, AlertTriangle, Loader2
} from "lucide-react";
import { api } from "../../../lib/api";
import { ImageOptimizerSettings } from "../../../components/custom/ImageOptimizerSettings";

interface FastlyService {
  id: string;
  name: string;
  type: string;
  version: number;
}

export default function ImageOptimizerPage() {
  const [isDemo, setIsDemo] = useState(false);
  const [services, setServices] = useState<FastlyService[]>([]);
  const [selectedService, setSelectedService] = useState<FastlyService | null>(null);
  
  // Loading states
  const [loadingServices, setLoadingServices] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // IO settings state
  const [ioEnabled, setIoEnabled] = useState(false);
  const [ioQuality, setIoQuality] = useState(85);
  const [ioAutoWebp, setIoAutoWebp] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem("fastly_token");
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
      fetchIoSettings();
    }
  }, [selectedService]);

  const fetchServices = async () => {
    setLoadingServices(true);
    try {
      const data = await api.listCdnServices();
      const list = Array.isArray(data) ? data : [];
      setServices(list);
      if (list.length > 0) {
        setSelectedService(list[0]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingServices(false);
    }
  };

  const fetchIoSettings = async () => {
    if (!selectedService) return;
    setLoadingDetails(true);

    if (isDemo) {
      setTimeout(() => {
        setIoEnabled(true);
        setIoQuality(80);
        setIoAutoWebp(true);
        setLoadingDetails(false);
      }, 10);
      return;
    }

    try {
      const ioData = await api.getIoSettings(selectedService.id, selectedService.version).catch(() => ({}));
      setIoEnabled(ioData?.status === "enabled");
      setIoQuality(ioData?.quality || 85);
      setIoAutoWebp(ioData?.auto_webp !== false);
    } catch (err) {
      console.error("Failed to load IO settings", err);
    } finally {
      setLoadingDetails(false);
    }
  };

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-purple-400" />
            Image Optimizer (IO) 이미지 최적화
          </h2>
          <p className="text-zinc-500 text-sm mt-1">
            원본 이미지 소스의 변경 없이 Fastly Edge에서 실시간 이미지 리사이징, 압축, WebP/AVIF 변환을 수행합니다.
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

      {selectedService ? (
        <div className="max-w-3xl">
          {loadingDetails ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-purple-500" />
            </div>
          ) : (
            <ImageOptimizerSettings
              serviceId={selectedService.id}
              version={selectedService.version}
              isDemo={isDemo}
              initialEnabled={ioEnabled}
              initialQuality={ioQuality}
              initialAutoWebp={ioAutoWebp}
            />
          )}
        </div>
      ) : (
        <div className="glass-panel rounded-2xl p-12 text-center text-zinc-500 text-sm flex flex-col justify-center items-center gap-3">
          <AlertTriangle className="w-8 h-8 text-zinc-700" />
          <span>상세 설정을 표시할 CDN 서비스를 선택해 주세요.</span>
        </div>
      )}
    </div>
  );
}
