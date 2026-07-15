"use client";

import React, { useState, useEffect } from "react";
import { 
  FileText, Plus, Trash2, Loader2, AlertTriangle
} from "lucide-react";
import { api } from "../../../lib/api";

interface FastlyService {
  id: string;
  name: string;
  type: string;
  version: number;
}

interface LogEndpoint {
  id: string;
  name: string;
  type: string;
  details: string;
}

export default function LoggingPage() {
  const [token, setToken] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [services, setServices] = useState<FastlyService[]>([]);
  const [selectedService, setSelectedService] = useState<FastlyService | null>(null);

  // Active Logging Endpoints
  const [logEndpoints, setLogEndpoints] = useState<LogEndpoint[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // S3 Inputs
  const [s3Name, setS3Name] = useState("");
  const [s3Bucket, setS3Bucket] = useState("");
  const [s3AccessKey, setS3AccessKey] = useState("");
  const [s3SecretKey, setS3SecretKey] = useState("");
  const [s3Period, setS3Period] = useState(3600);
  const [addingS3, setAddingS3] = useState(false);

  // Datadog Inputs
  const [ddName, setDdName] = useState("");
  const [ddRegion, setDdRegion] = useState("US");
  const [ddToken, setDdToken] = useState("");
  const [addingDd, setAddingDd] = useState(false);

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
      fetchLoggingEndpoints();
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

  const fetchLoggingEndpoints = async () => {
    if (!selectedService) return;
    setLoadingLogs(true);

    if (isDemo) {
      setTimeout(() => {
        setLogEndpoints([
          { id: "le_1", name: "Datadog_Gateway_Stream", type: "Datadog", details: "Region: US, Format: JSON" },
          { id: "le_2", name: "AWS_S3_Hourly_Archive", type: "Amazon S3", details: "Bucket: fastly-logs-acme, Period: 3600s" }
        ]);
        setLoadingLogs(false);
      }, 10);
      return;
    }

    setTimeout(() => {
      setLogEndpoints([
        { id: "le_1", name: "AWS_S3_Archival", type: "Amazon S3", details: "Bucket: dev-logs-bucket, Period: 3600s" }
      ]);
      setLoadingLogs(false);
    }, 300);
  };

  const handleAddS3 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !s3Name.trim() || !s3Bucket.trim() || !s3AccessKey.trim() || !s3SecretKey.trim()) return;

    setAddingS3(true);

    if (isDemo) {
      setTimeout(() => {
        const newL = {
          id: `le_${Math.random().toString(36).substring(2, 6)}`,
          name: s3Name.trim(),
          type: "Amazon S3",
          details: `Bucket: ${s3Bucket.trim()}, Period: ${s3Period}s`
        };
        setLogEndpoints(prev => [...prev, newL]);
        setS3Name("");
        setS3Bucket("");
        setS3AccessKey("");
        setS3SecretKey("");
        setS3Period(3600);
        setAddingS3(false);
        alert("S3 로그 스트리밍 대상지가 추가되었습니다.");
      }, 10);
      return;
    }

    try {
      await api.addS3Logging(selectedService.id, selectedService.version, s3Name.trim(), s3Bucket.trim(), s3AccessKey.trim(), s3SecretKey.trim(), s3Period);
      setS3Name("");
      setS3Bucket("");
      setS3AccessKey("");
      setS3SecretKey("");
      fetchLoggingEndpoints();
      alert("S3 실시간 로그 스트리밍 설정이 서비스 버전에 성공적으로 등록되었습니다.");
    } catch (err: any) {
      alert("S3 연동 실패: " + err.message);
    } finally {
      setAddingS3(false);
    }
  };

  const handleAddDatadog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !ddName.trim() || !ddToken.trim()) return;

    setAddingDd(true);

    if (isDemo) {
      setTimeout(() => {
        const newL = {
          id: `le_${Math.random().toString(36).substring(2, 6)}`,
          name: ddName.trim(),
          type: "Datadog",
          details: `Region: ${ddRegion}, Token: ****${ddToken.trim().slice(-4)}`
        };
        setLogEndpoints(prev => [...prev, newL]);
        setDdName("");
        setDdToken("");
        setAddingDd(false);
        alert("Datadog 로그 스트리밍 대상지가 추가되었습니다.");
      }, 10);
      return;
    }

    try {
      await api.addDatadogLogging(selectedService.id, selectedService.version, ddName.trim(), ddRegion, ddToken.trim());
      setDdName("");
      setDdToken("");
      fetchLoggingEndpoints();
      alert("Datadog 실시간 로그 스트리밍 설정이 서비스 버전에 성공적으로 등록되었습니다.");
    } catch (err: any) {
      alert("Datadog 연동 실패: " + err.message);
    } finally {
      setAddingDd(false);
    }
  };

  const handleDeleteEndpoint = (id: string) => {
    setLogEndpoints(prev => prev.filter(le => le.id !== id));
  };

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100 flex items-center gap-2">
            <FileText className="w-6 h-6 text-purple-400" />
            Real-time Log Streaming (실시간 로그 스트리밍)
          </h2>
          <p className="text-zinc-500 text-sm mt-1">
            Fastly Edge에서 발생하는 실시간 웹 액세스 로그를 Amazon S3, Datadog 등으로 스트리밍 전달합니다.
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
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* S3 Setup Form */}
          <div className="glass-panel rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="text-xs font-bold text-zinc-200 flex items-center gap-2">
              <Plus className="w-4 h-4 text-purple-400" />
              Amazon S3 연동 구축
            </h3>
            <form onSubmit={handleAddS3} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[9px] text-zinc-505 uppercase tracking-widest font-bold">연동 식별 이름</label>
                <input
                  type="text"
                  placeholder="AWS_S3_Archiver"
                  value={s3Name}
                  onChange={(e) => setS3Name(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] text-zinc-505 uppercase tracking-widest font-bold">대상 S3 버킷 명</label>
                <input
                  type="text"
                  placeholder="my-company-fastly-logs"
                  value={s3Bucket}
                  onChange={(e) => setS3Bucket(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] text-zinc-505 uppercase tracking-widest font-bold">AWS Access Key</label>
                <input
                  type="text"
                  placeholder="AKIAIOSFODNN7EXAMPLE"
                  value={s3AccessKey}
                  onChange={(e) => setS3AccessKey(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] text-zinc-505 uppercase tracking-widest font-bold">AWS Secret Key</label>
                <input
                  type="password"
                  placeholder="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
                  value={s3SecretKey}
                  onChange={(e) => setS3SecretKey(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] text-zinc-505 uppercase tracking-widest font-bold">로그 전송 주기 (초)</label>
                <input
                  type="number"
                  value={s3Period}
                  onChange={(e) => setS3Period(parseInt(e.target.value))}
                  className="w-full bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={addingS3}
                className="w-full bg-purple-755 hover:bg-purple-700 text-white text-xs font-bold py-2 rounded-xl transition cursor-pointer"
              >
                {addingS3 ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "S3 스트리밍 연동"}
              </button>
            </form>
          </div>

          {/* Datadog Setup Form */}
          <div className="glass-panel rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="text-xs font-bold text-zinc-200 flex items-center gap-2">
              <Plus className="w-4 h-4 text-purple-400" />
              Datadog 연동 구축
            </h3>
            <form onSubmit={handleAddDatadog} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[9px] text-zinc-505 uppercase tracking-widest font-bold">연동 식별 이름</label>
                <input
                  type="text"
                  placeholder="Datadog_Production"
                  value={ddName}
                  onChange={(e) => setDdName(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] text-zinc-505 uppercase tracking-widest font-bold">Datadog Region</label>
                <select
                  value={ddRegion}
                  onChange={(e) => setDdRegion(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1.5 text-xs text-zinc-300 focus:outline-none"
                >
                  <option value="US">US (api.datadoghq.com)</option>
                  <option value="EU">EU (api.datadoghq.eu)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] text-zinc-505 uppercase tracking-widest font-bold">Datadog API API Key (Token)</label>
                <input
                  type="password"
                  placeholder="datadog_api_key_here..."
                  value={ddToken}
                  onChange={(e) => setDdToken(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={addingDd}
                className="w-full bg-purple-755 hover:bg-purple-700 text-white text-xs font-bold py-2 rounded-xl transition cursor-pointer"
              >
                {addingDd ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Datadog 스트리밍 연동"}
              </button>
            </form>
          </div>

          {/* Active Log Streams List */}
          <div className="glass-panel rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="text-xs font-bold text-zinc-200">등록된 로그 스트리밍 파이프라인</h3>
            
            {loadingLogs ? (
              <div className="py-8 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-purple-550" /></div>
            ) : logEndpoints.length === 0 ? (
              <div className="text-xs text-zinc-650 text-center py-8">아직 등록된 로그 전송 파이프라인이 없습니다.</div>
            ) : (
              <div className="space-y-3">
                {logEndpoints.map((le) => (
                  <div key={le.id} className="bg-zinc-950/60 border border-zinc-900 rounded-xl p-3.5 flex justify-between items-start">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-zinc-200">{le.name}</div>
                      <div className="text-[10px] text-purple-400 font-bold">{le.type}</div>
                      <div className="text-[9px] text-zinc-500 font-mono leading-relaxed">{le.details}</div>
                    </div>
                    <button
                      onClick={() => handleDeleteEndpoint(le.id)}
                      className="text-zinc-600 hover:text-red-400 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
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
