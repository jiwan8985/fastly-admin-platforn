"use client";

import React, { useState, useEffect } from "react";
import { 
  Server, RefreshCw, Trash2, Globe, CheckCircle2, 
  AlertTriangle, Loader2, Plus, Layers
} from "lucide-react";
import { api } from "../../../lib/api";
import { VclEditor } from "../../../components/custom/VclEditor";

interface FastlyService {
  id: string;
  name: string;
  type: string;
  version: number;
  created_at: string;
  updated_at: string;
}

interface DomainItem {
  name: string;
  service_id: string;
  version: number;
}

interface BackendItem {
  name: string;
  address: string;
  port: number;
  service_id: string;
  version: number;
}

export default function CdnPage() {
  const [isDemo, setIsDemo] = useState(false);
  const [services, setServices] = useState<FastlyService[]>([]);
  const [selectedService, setSelectedService] = useState<FastlyService | null>(null);
  
  // Loading states
  const [loadingServices, setLoadingServices] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  
  // Creation inputs
  const [newServiceName, setNewServiceName] = useState("");
  const [creatingService, setCreatingService] = useState(false);

  // Domains & Backends state for selected service
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [backends, setBackends] = useState<BackendItem[]>([]);
  
  // Add Domain / Backend inputs
  const [newDomainName, setNewDomainName] = useState("");
  const [addingDomain, setAddingDomain] = useState(false);
  
  const [newBackendName, setNewBackendName] = useState("");
  const [newBackendAddress, setNewBackendAddress] = useState("");
  const [newBackendPort, setNewBackendPort] = useState(80);
  const [addingBackend, setAddingBackend] = useState(false);

  // Version operations
  const [performingVersionOp, setPerformingVersionOp] = useState(false);

  useEffect(() => {
    const savedToken = localStorage.getItem("fastly_token");
    if (savedToken === "demo_mode_token") {
      setIsDemo(true);
      const mockSvcs = [
        { id: "svc_edge_api_99", name: "Global-API-Gateway", type: "vcl", version: 4, created_at: "2026-06-10", updated_at: "2026-07-13" },
        { id: "svc_ecommerce_prod", name: "NextJS-Storefront", type: "vcl", version: 15, created_at: "2026-04-18", updated_at: "2026-07-11" },
        { id: "svc_docs_website", name: "Developer-Portal", type: "vcl", version: 2, created_at: "2026-07-02", updated_at: "2026-07-02" }
      ];
      setServices(mockSvcs);
      setSelectedService(mockSvcs[0]);
    } else if (savedToken) {
      fetchServices();
    }
  }, []);

  useEffect(() => {
    if (selectedService) {
      fetchServiceDetails();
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

  const fetchServiceDetails = async () => {
    if (!selectedService) return;
    setLoadingDetails(true);

    if (isDemo) {
      setTimeout(() => {
        setDomains([
          { name: `${selectedService.name}.global.ssl.fastly.net`, service_id: selectedService.id, version: selectedService.version },
          { name: `api.${selectedService.name}.com`, service_id: selectedService.id, version: selectedService.version }
        ]);
        setBackends([
          { name: "Origin-Server-Primary", address: "origin.primary.acme-corp.internal", port: 443, service_id: selectedService.id, version: selectedService.version }
        ]);
        setLoadingDetails(false);
      }, 10);
      return;
    }

    try {
      const [domData, bckData] = await Promise.all([
        api.listCdnDomains(selectedService.id, selectedService.version),
        api.listCdnBackends(selectedService.id, selectedService.version)
      ]);

      setDomains(Array.isArray(domData) ? domData : []);
      setBackends(Array.isArray(bckData) ? bckData : []);
    } catch (err) {
      console.error("Failed to load service details", err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServiceName.trim()) return;

    setCreatingService(true);
    if (isDemo) {
      setTimeout(() => {
        const newSvc: FastlyService = {
          id: `svc_${Math.random().toString(36).substring(2, 10)}`,
          name: newServiceName.trim(),
          type: "vcl",
          version: 1,
          created_at: new Date().toISOString().split('T')[0],
          updated_at: new Date().toISOString().split('T')[0]
        };
        setServices(prev => [newSvc, ...prev]);
        setSelectedService(newSvc);
        setNewServiceName("");
        setCreatingService(false);
      }, 10);
      return;
    }

    try {
      await api.createCdnService(newServiceName.trim());
      setNewServiceName("");
      fetchServices();
    } catch (err: any) {
      alert("서비스 생성 실패: " + err.message);
    } finally {
      setCreatingService(false);
    }
  };

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !newDomainName.trim()) return;

    setAddingDomain(true);
    if (isDemo) {
      setTimeout(() => {
        setDomains(prev => [...prev, { name: newDomainName.trim(), service_id: selectedService.id, version: selectedService.version }]);
        setNewDomainName("");
        setAddingDomain(false);
      }, 10);
      return;
    }

    try {
      await api.addCdnDomain(selectedService.id, selectedService.version, newDomainName.trim());
      setNewDomainName("");
      fetchServiceDetails();
    } catch (err: any) {
      alert("도메인 추가 실패: " + err.message);
    } finally {
      setAddingDomain(false);
    }
  };

  const handleDeleteDomain = async (name: string) => {
    if (!selectedService) return;
    if (isDemo) {
      setDomains(prev => prev.filter(d => d.name !== name));
      return;
    }

    try {
      await api.deleteCdnDomain(selectedService.id, selectedService.version, name);
      fetchServiceDetails();
    } catch (err) {
      alert("도메인 삭제 실패");
    }
  };

  const handleAddBackend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !newBackendName.trim() || !newBackendAddress.trim()) return;

    setAddingBackend(true);
    if (isDemo) {
      setTimeout(() => {
        setBackends(prev => [...prev, {
          name: newBackendName.trim(),
          address: newBackendAddress.trim(),
          port: newBackendPort,
          service_id: selectedService.id,
          version: selectedService.version
        }]);
        setNewBackendName("");
        setNewBackendAddress("");
        setNewBackendPort(80);
        setAddingBackend(false);
      }, 10);
      return;
    }

    try {
      await api.addCdnBackend(selectedService.id, selectedService.version, newBackendName.trim(), newBackendAddress.trim(), newBackendPort);
      setNewBackendName("");
      setNewBackendAddress("");
      setNewBackendPort(80);
      fetchServiceDetails();
    } catch (err: any) {
      alert("백엔드 추가 실패: " + err.message);
    } finally {
      setAddingBackend(false);
    }
  };

  const handleDeleteBackend = async (name: string) => {
    if (!selectedService) return;
    if (isDemo) {
      setBackends(prev => prev.filter(b => b.name !== name));
      return;
    }

    try {
      await api.deleteCdnBackend(selectedService.id, selectedService.version, name);
      fetchServiceDetails();
    } catch (err) {
      alert("백엔드 삭제 실패");
    }
  };

  const handleCloneVersion = async () => {
    if (!selectedService) return;
    setPerformingVersionOp(true);

    if (isDemo) {
      setTimeout(() => {
        const updatedVersion = selectedService.version + 1;
        setServices(prev => prev.map(s => s.id === selectedService.id ? { ...s, version: updatedVersion } : s));
        setSelectedService(prev => prev ? { ...prev, version: updatedVersion } : null);
        setPerformingVersionOp(false);
        alert("새 버전이 성공적으로 클론되었습니다 (Draft 상태).");
      }, 10);
      return;
    }

    try {
      const newVer = await api.cloneCdnVersion(selectedService.id, selectedService.version);
      fetchServices();
      alert(`버전 ${selectedService.version} 이 버전 ${newVer.number} 로 클론되었습니다.`);
    } catch (err: any) {
      alert("클론 실패: " + err.message);
    } finally {
      setPerformingVersionOp(false);
    }
  };

  const handleActivateVersion = async () => {
    if (!selectedService) return;
    setPerformingVersionOp(true);

    if (isDemo) {
      setTimeout(() => {
        setPerformingVersionOp(false);
        alert("글로벌 엣지에 이 버전이 성공적으로 활성화되었습니다.");
      }, 10);
      return;
    }

    try {
      await api.activateCdnVersion(selectedService.id, selectedService.version);
      alert(`버전 ${selectedService.version} 이 글로벌 Edge 서버군에 성공적으로 활성화되었습니다.`);
    } catch (err: any) {
      alert("활성화 실패: " + err.message);
    } finally {
      setPerformingVersionOp(false);
    }
  };

  const handleDeploySuccess = (newVersion: number) => {
    setServices(prev => 
      prev.map(svc => 
        svc.id === selectedService?.id 
          ? { ...svc, version: newVersion }
          : svc
      )
    );
    setSelectedService(prev => prev ? { ...prev, version: newVersion } : null);
  };

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold text-zinc-100 flex items-center gap-2">
          <Server className="w-6 h-6 text-purple-400" />
          CDN (VCL Delivery) 서비스 제어
        </h2>
        <p className="text-zinc-500 text-sm mt-1">
          Fastly VCL 기반 글로벌 콘텐츠 전송 네트워크(CDN) 도메인/백엔드 설정 및 Custom VCL 규칙을 주입합니다.
        </p>
      </div>

      {/* CDN Live Monitoring Counter Widget */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-panel rounded-2xl p-5 shadow-lg relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-purple-500/5 rounded-full blur-xl pointer-events-none" />
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">실시간 CDN 트래픽</div>
          <div className="text-2xl font-black text-zinc-100 mt-2 font-mono">1,820 req/s</div>
          <div className="text-[9px] text-zinc-600 mt-1">글로벌 POP 실시간 요청 분량</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 shadow-lg">
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">평균 캐시 히트율 (CHR)</div>
          <div className="text-2xl font-black text-emerald-400 mt-2 font-mono">92.4%</div>
          <div className="text-[9px] text-zinc-600 mt-1">지정 버전의 정적 파일 엣지 히트율</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 shadow-lg">
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">전달된 에지 대역폭</div>
          <div className="text-2xl font-black text-zinc-100 mt-2 font-mono">1.48 TB</div>
          <div className="text-[9px] text-zinc-600 mt-1">오리진 부하 절감 누적 환산</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 shadow-lg">
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">도메인 및 백엔드 활성 수</div>
          <div className="text-2xl font-black text-purple-400 mt-2 font-mono">{domains.length} / {backends.length}</div>
          <div className="text-[9px] text-zinc-600 mt-1">활성화된 인프라 요소 수</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Side: Services List */}
        <div className="lg:col-span-1 space-y-6">
          {/* New Service Creation */}
          <div className="glass-panel rounded-2xl p-5 shadow-xl relative overflow-hidden">
            <h3 className="text-sm font-semibold text-zinc-200 mb-3.5 flex items-center gap-2">
              <Plus className="w-4 h-4 text-purple-400" />
              신규 CDN 서비스 개설
            </h3>
            <form onSubmit={handleCreateService} className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="text-[10px] text-zinc-505 uppercase tracking-widest font-bold">CDN 서비스 이름</label>
                <input
                  type="text"
                  placeholder="My-CDN-Service"
                  value={newServiceName}
                  onChange={(e) => setNewServiceName(e.target.value)}
                  className="w-full bg-zinc-950/80 border border-zinc-805 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-purple-500 text-zinc-200"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={creatingService}
                className="w-full bg-purple-755 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl py-2 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {creatingService ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "CDN 구축"}
              </button>
            </form>
          </div>

          {/* Services Selector */}
          <div className="glass-panel rounded-2xl overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 border-b border-zinc-905 flex items-center justify-between">
              <h3 className="text-xs font-bold text-zinc-300">구축된 CDN 목록 ({services.length})</h3>
              <button 
                onClick={fetchServices} 
                className="text-zinc-505 hover:text-zinc-300 transition"
                disabled={loadingServices}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingServices ? "animate-spin" : ""}`} />
              </button>
            </div>

            {loadingServices ? (
              <div className="p-12 flex justify-center items-center">
                <Loader2 className="w-5 h-5 animate-spin text-purple-500" />
              </div>
            ) : services.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-650">CDN VCL 서비스가 아직 없습니다.</div>
            ) : (
              <div className="divide-y divide-zinc-900/60 max-h-[300px] overflow-y-auto">
                {services.map(svc => (
                  <button
                    key={svc.id}
                    onClick={() => setSelectedService(svc)}
                    className={`w-full text-left px-5 py-3 transition flex justify-between items-center ${
                      selectedService?.id === svc.id 
                        ? "bg-purple-950/20 text-purple-300 font-bold" 
                        : "text-zinc-400 hover:bg-zinc-900/30"
                    }`}
                  >
                    <div className="truncate max-w-[150px]">
                      <div className="text-xs font-bold text-zinc-300 truncate">{svc.name}</div>
                      <div className="text-[9px] text-zinc-600 font-mono mt-0.5">{svc.id}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] bg-zinc-900 border border-zinc-805 text-zinc-500 px-2 py-0.5 rounded font-mono">v{svc.version}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Configuration */}
        {selectedService ? (
          <div className="lg:col-span-2 space-y-6">
            {/* Version Controller Card */}
            <div className="glass-panel rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-200">설정 버전 제어 (Configuration Version)</h3>
                <p className="text-[11px] text-zinc-505 mt-1">
                  선택된 CDN: <span className="font-bold text-zinc-300">{selectedService.name}</span> (ID: <span className="font-mono text-zinc-405">{selectedService.id}</span>, 현재 버전: <span className="font-bold text-purple-400 font-mono">v{selectedService.version}</span>)
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleCloneVersion}
                  disabled={performingVersionOp}
                  className="bg-zinc-905 hover:bg-zinc-850 border border-zinc-800 text-zinc-300 text-xs px-3.5 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Layers className="w-3.5 h-3.5" />
                  버전 복제 (Clone)
                </button>
                <button
                  onClick={handleActivateVersion}
                  disabled={performingVersionOp}
                  className="bg-purple-755 hover:bg-purple-700 text-white text-xs px-3.5 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  버전 활성화 (Activate)
                </button>
              </div>
            </div>

            {/* Domains & Backends Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Domains list card */}
              <div className="glass-panel rounded-2xl p-5 shadow-xl">
                <h3 className="text-xs font-bold text-zinc-200 mb-4 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-purple-400" />
                  매핑 도메인 관리 ({domains.length})
                </h3>

                <form onSubmit={handleAddDomain} className="flex gap-2 mb-4">
                  <input
                    type="text"
                    placeholder="cdn.my-domain.com"
                    value={newDomainName}
                    onChange={(e) => setNewDomainName(e.target.value)}
                    className="flex-1 bg-zinc-950/80 border border-zinc-805 rounded-xl px-3 py-1.5 text-xs text-zinc-200 focus:outline-none"
                    required
                  />
                  <button
                    type="submit"
                    disabled={addingDomain}
                    className="bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 px-3 py-1 rounded-xl text-xs font-bold"
                  >
                    추가
                  </button>
                </form>

                {loadingDetails ? (
                  <div className="py-8 flex justify-center">
                    <Loader2 className="w-4 h-4 animate-spin text-purple-500" />
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                    {domains.map((dom, i) => (
                      <div key={i} className="flex justify-between items-center bg-zinc-950/50 border border-zinc-905 rounded-xl px-3 py-2 text-xs">
                        <span className="font-mono text-zinc-300 truncate max-w-[180px]">{dom.name}</span>
                        <button
                          onClick={() => handleDeleteDomain(dom.name)}
                          className="text-zinc-505 hover:text-red-400 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Backends list card */}
              <div className="glass-panel rounded-2xl p-5 shadow-xl">
                <h3 className="text-xs font-bold text-zinc-200 mb-4 flex items-center gap-1.5">
                  <Server className="w-4 h-4 text-purple-400" />
                  백엔드 오리진 설정 ({backends.length})
                </h3>

                <form onSubmit={handleAddBackend} className="space-y-2 mb-4">
                  <input
                    type="text"
                    placeholder="오리진 식별명 (예: Primary)"
                    value={newBackendName}
                    onChange={(e) => setNewBackendName(e.target.value)}
                    className="w-full bg-zinc-950/80 border border-zinc-805 rounded-xl px-3 py-1.5 text-xs text-zinc-200 focus:outline-none"
                    required
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="IP 또는 도메인 주소"
                      value={newBackendAddress}
                      onChange={(e) => setNewBackendAddress(e.target.value)}
                      className="flex-1 bg-zinc-950/80 border border-zinc-805 rounded-xl px-3 py-1.5 text-xs text-zinc-200 focus:outline-none"
                      required
                    />
                    <input
                      type="number"
                      placeholder="포트"
                      value={newBackendPort}
                      onChange={(e) => setNewBackendPort(parseInt(e.target.value))}
                      className="w-16 bg-zinc-950/80 border border-zinc-805 rounded-xl px-2 py-1.5 text-xs text-zinc-200 focus:outline-none"
                      required
                    />
                    <button
                      type="submit"
                      disabled={addingBackend}
                      className="bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 px-3 py-1 rounded-xl text-xs font-bold"
                    >
                      추가
                    </button>
                  </div>
                </form>

                {loadingDetails ? (
                  <div className="py-8 flex justify-center">
                    <Loader2 className="w-4 h-4 animate-spin text-purple-500" />
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                    {backends.map((bck, i) => (
                      <div key={i} className="flex justify-between items-center bg-zinc-950/50 border border-zinc-905 rounded-xl px-3 py-2 text-xs">
                        <div className="truncate max-w-[180px]">
                          <span className="font-semibold text-zinc-300">{bck.name}</span>
                          <span className="block text-[9px] text-zinc-505 font-mono mt-0.5">{bck.address}:{bck.port}</span>
                        </div>
                        <button
                          onClick={() => handleDeleteBackend(bck.name)}
                          className="text-zinc-505 hover:text-red-400 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Custom VCL presets editor */}
            <VclEditor
              serviceId={selectedService.id}
              version={selectedService.version}
              isDemo={isDemo}
              onDeploySuccess={handleDeploySuccess}
            />
          </div>
        ) : (
          <div className="lg:col-span-2 glass-panel rounded-2xl p-12 text-center text-zinc-500 text-sm flex flex-col justify-center items-center gap-3">
            <AlertTriangle className="w-8 h-8 text-zinc-700" />
            <span>상세 설정을 표시할 CDN 서비스를 왼쪽 목록에서 선택해 주세요.</span>
          </div>
        )}
      </div>
    </div>
  );
}
