"use client";

import React, { useState, useEffect } from "react";
import { 
  Database, Shield, Plus, Trash2, Loader2, AlertTriangle
} from "lucide-react";
import { api } from "../../../lib/api";

interface FastlyService {
  id: string;
  name: string;
  type: string;
  version: number;
}

interface Dictionary {
  id: string;
  name: string;
  service_id: string;
  version: number;
}

interface DictionaryItem {
  item_key: string;
  item_value: string;
}

interface Acl {
  id: string;
  name: string;
  service_id: string;
  version: number;
}

interface AclEntry {
  id: string;
  ip: string;
  subnet: number | null;
  negated: string; // "0" or "1"
}

export default function EdgeDataPage() {
  const [token, setToken] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [services, setServices] = useState<FastlyService[]>([]);
  const [selectedService, setSelectedService] = useState<FastlyService | null>(null);

  // Dictionaries state
  const [dictionaries, setDictionaries] = useState<Dictionary[]>([]);
  const [selectedDict, setSelectedDict] = useState<Dictionary | null>(null);
  const [dictItems, setDictItems] = useState<DictionaryItem[]>([]);
  const [loadingDicts, setLoadingDicts] = useState(false);
  const [loadingDictItems, setLoadingDictItems] = useState(false);
  
  // Dictionaries Creation inputs
  const [newDictName, setNewDictName] = useState("");
  const [creatingDict, setCreatingDict] = useState(false);
  
  // Dictionary Items inputs
  const [newItemKey, setNewItemKey] = useState("");
  const [newItemValue, setNewItemValue] = useState("");
  const [updatingItems, setUpdatingItems] = useState(false);

  // ACL state
  const [acls, setAcls] = useState<Acl[]>([]);
  const [selectedAcl, setSelectedAcl] = useState<Acl | null>(null);
  const [aclEntries, setAclEntries] = useState<AclEntry[]>([]);
  const [loadingAcls, setLoadingAcls] = useState(false);
  const [loadingAclEntries, setLoadingAclEntries] = useState(false);

  // ACL Creation inputs
  const [newAclName, setNewAclName] = useState("");
  const [creatingAcl, setCreatingAcl] = useState(false);

  // ACL Entries inputs
  const [newEntryIp, setNewEntryIp] = useState("");
  const [newEntrySubnet, setNewEntrySubnet] = useState<string>("32");
  const [newEntryNegated, setNewEntryNegated] = useState(false);
  const [addingEntry, setAddingEntry] = useState(false);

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
      fetchDictionaries();
      fetchAcls();
    }
  }, [selectedService]);

  useEffect(() => {
    if (selectedDict) {
      fetchDictItems();
    } else {
      setDictItems([]);
    }
  }, [selectedDict]);

  useEffect(() => {
    if (selectedAcl) {
      fetchAclEntries();
    } else {
      setAclEntries([]);
    }
  }, [selectedAcl]);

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

  // --- Dictionaries ---
  const fetchDictionaries = async () => {
    if (!selectedService) return;
    setLoadingDicts(true);
    setSelectedDict(null);

    if (isDemo) {
      setTimeout(() => {
        const mockDicts = [
          { id: "dict_redirects", name: "URI_Redirection_Map", service_id: selectedService.id, version: selectedService.version },
          { id: "dict_headers", name: "Security_Headers_Config", service_id: selectedService.id, version: selectedService.version }
        ];
        setDictionaries(mockDicts);
        setSelectedDict(mockDicts[0]);
        setLoadingDicts(false);
      }, 10);
      return;
    }

    try {
      const data = await api.listDictionaries(selectedService.id, selectedService.version);
      const list = Array.isArray(data) ? data : [];
      setDictionaries(list);
      if (list.length > 0) {
        setSelectedDict(list[0]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDicts(false);
    }
  };

  const fetchDictItems = async () => {
    if (!selectedService || !selectedDict) return;
    setLoadingDictItems(true);

    if (isDemo) {
      setTimeout(() => {
        if (selectedDict.id === "dict_redirects") {
          setDictItems([
            { item_key: "/old-about-us", item_value: "/about" },
            { item_key: "/careers-list", item_value: "/jobs" },
            { item_key: "/product-info", item_value: "/store" }
          ]);
        } else {
          setDictItems([
            { item_key: "X-Frame-Options", item_value: "DENY" },
            { item_key: "Content-Security-Policy", item_value: "default-src 'self'" }
          ]);
        }
        setLoadingDictItems(false);
      }, 10);
      return;
    }

    try {
      const data = await api.listDictionaryItems(selectedService.id, selectedDict.id);
      setDictItems(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDictItems(false);
    }
  };

  const handleCreateDictionary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !newDictName.trim()) return;

    setCreatingDict(true);
    if (isDemo) {
      setTimeout(() => {
        const newD = {
          id: `dict_${Math.random().toString(36).substring(2, 8)}`,
          name: newDictName.trim(),
          service_id: selectedService.id,
          version: selectedService.version
        };
        setDictionaries(prev => [...prev, newD]);
        setSelectedDict(newD);
        setNewDictName("");
        setCreatingDict(false);
      }, 10);
      return;
    }

    try {
      await api.createDictionary(selectedService.id, selectedService.version, newDictName.trim());
      setNewDictName("");
      fetchDictionaries();
    } catch (err) {
      alert("사전 생성 실패");
    } finally {
      setCreatingDict(false);
    }
  };

  const handleUpdateDictItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !selectedDict || !newItemKey.trim() || !newItemValue.trim()) return;

    setUpdatingItems(true);

    if (isDemo) {
      setTimeout(() => {
        setDictItems(prev => {
          const filtered = prev.filter(i => i.item_key !== newItemKey.trim());
          return [...filtered, { item_key: newItemKey.trim(), item_value: newItemValue.trim() }];
        });
        setNewItemKey("");
        setNewItemValue("");
        setUpdatingItems(false);
      }, 10);
      return;
    }

    try {
      await api.updateDictionaryItem(selectedService.id, selectedDict.id, "upsert", newItemKey.trim(), newItemValue.trim());
      setNewItemKey("");
      setNewItemValue("");
      fetchDictItems();
    } catch (err) {
      alert("아이템 추가/수정 실패");
    } finally {
      setUpdatingItems(false);
    }
  };

  const handleDeleteDictItem = async (key: string) => {
    if (!selectedService || !selectedDict) return;
    setUpdatingItems(true);

    if (isDemo) {
      setTimeout(() => {
        setDictItems(prev => prev.filter(i => i.item_key !== key));
        setUpdatingItems(false);
      }, 10);
      return;
    }

    try {
      await api.updateDictionaryItem(selectedService.id, selectedDict.id, "delete", key);
      fetchDictItems();
    } catch (err) {
      alert("아이템 삭제 실패");
    } finally {
      setUpdatingItems(false);
    }
  };

  // --- ACLs ---
  const fetchAcls = async () => {
    if (!selectedService) return;
    setLoadingAcls(true);
    setSelectedAcl(null);

    if (isDemo) {
      setTimeout(() => {
        const mockAcls = [
          { id: "acl_block", name: "Global_IP_Blacklist", service_id: selectedService.id, version: selectedService.version },
          { id: "acl_office", name: "Corporate_Whitelist", service_id: selectedService.id, version: selectedService.version }
        ];
        setAcls(mockAcls);
        setSelectedAcl(mockAcls[0]);
        setLoadingAcls(false);
      }, 10);
      return;
    }

    try {
      const data = await api.listAcls(selectedService.id, selectedService.version);
      const list = Array.isArray(data) ? data : [];
      setAcls(list);
      if (list.length > 0) {
        setSelectedAcl(list[0]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAcls(false);
    }
  };

  const fetchAclEntries = async () => {
    if (!selectedService || !selectedAcl) return;
    setLoadingAclEntries(true);

    if (isDemo) {
      setTimeout(() => {
        if (selectedAcl.id === "acl_block") {
          setAclEntries([
            { id: "entry_1", ip: "198.51.100.42", subnet: 32, negated: "0" },
            { id: "entry_2", ip: "203.0.113.0", subnet: 24, negated: "0" }
          ]);
        } else {
          setAclEntries([
            { id: "entry_3", ip: "192.168.1.0", subnet: 24, negated: "0" },
            { id: "entry_4", ip: "14.32.105.18", subnet: 32, negated: "0" }
          ]);
        }
        setLoadingAclEntries(false);
      }, 10);
      return;
    }

    try {
      const data = await api.listAclEntries(selectedService.id, selectedAcl.id);
      setAclEntries(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAclEntries(false);
    }
  };

  const handleCreateAcl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !newAclName.trim()) return;

    setCreatingAcl(true);
    if (isDemo) {
      setTimeout(() => {
        const newA = {
          id: `acl_${Math.random().toString(36).substring(2, 8)}`,
          name: newAclName.trim(),
          service_id: selectedService.id,
          version: selectedService.version
        };
        setAcls(prev => [...prev, newA]);
        setSelectedAcl(newA);
        setNewAclName("");
        setCreatingAcl(false);
      }, 10);
      return;
    }

    try {
      await api.createAcl(selectedService.id, selectedService.version, newAclName.trim());
      setNewAclName("");
      fetchAcls();
    } catch (err) {
      alert("ACL 생성 실패");
    } finally {
      setCreatingAcl(false);
    }
  };

  const handleAddAclEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !selectedAcl || !newEntryIp.trim()) return;

    setAddingEntry(true);
    const subnetVal = newEntrySubnet ? parseInt(newEntrySubnet) : null;

    if (isDemo) {
      setTimeout(() => {
        setAclEntries(prev => [...prev, {
          id: `entry_${Math.random().toString(36).substring(2, 8)}`,
          ip: newEntryIp.trim(),
          subnet: subnetVal,
          negated: newEntryNegated ? "1" : "0"
        }]);
        setNewEntryIp("");
        setNewEntrySubnet("32");
        setNewEntryNegated(false);
        setAddingEntry(false);
      }, 10);
      return;
    }

    try {
      await api.addAclEntry(selectedService.id, selectedAcl.id, newEntryIp.trim(), subnetVal, newEntryNegated);
      setNewEntryIp("");
      setNewEntrySubnet("32");
      setNewEntryNegated(false);
      fetchAclEntries();
    } catch (err) {
      alert("IP 항목 추가 실패");
    } finally {
      setAddingEntry(false);
    }
  };

  const handleDeleteAclEntry = async (entryId: string) => {
    if (!selectedService || !selectedAcl) return;
    if (isDemo) {
      setAclEntries(prev => prev.filter(e => e.id !== entryId));
      return;
    }

    try {
      await api.deleteAclEntry(selectedService.id, selectedAcl.id, entryId);
      fetchAclEntries();
    } catch (err) {
      alert("IP 항목 삭제 실패");
    }
  };

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100 flex items-center gap-2">
            <Database className="w-6 h-6 text-purple-400" />
            Edge Data (Dictionaries & ACL IP Blocking)
          </h2>
          <p className="text-zinc-500 text-sm mt-1">
            서비스 버전 변경(Bumping) 없이 Edge 전역 서버군에 키-값 데이터 및 차단 IP 목록을 실시간 반영합니다.
          </p>
        </div>

        {/* Service Selector */}
        {services.length > 0 && (
          <select
            value={selectedService?.id || ""}
            onChange={(e) => setSelectedService(services.find(s => s.id === e.target.value) || null)}
            className="bg-zinc-950/80 border border-zinc-805 rounded-xl px-3 py-2 text-xs text-zinc-300 focus:outline-none"
          >
            {services.map(s => (
              <option key={s.id} value={s.id}>{s.name} (v{s.version})</option>
            ))}
          </select>
        )}
      </div>

      {selectedService ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column: Edge Dictionaries */}
          <div className="space-y-6">
            <div className="glass-panel rounded-2xl p-6 shadow-xl space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
                  <Database className="w-4.5 h-4.5 text-purple-400" />
                  Edge Dictionaries (실시간 키-값 사전)
                </h3>
              </div>

              {/* Create Dictionary Form */}
              <form onSubmit={handleCreateDictionary} className="flex gap-2 bg-zinc-950/40 border border-zinc-900 rounded-xl p-3.5">
                <input
                  type="text"
                  placeholder="새 사전 이름 (예: Geo_Block_List)"
                  value={newDictName}
                  onChange={(e) => setNewDictName(e.target.value)}
                  className="flex-1 bg-zinc-950/80 border border-zinc-805 rounded-lg px-3 py-1.5 text-xs text-zinc-200 focus:outline-none"
                  required
                />
                <button
                  type="submit"
                  disabled={creatingDict}
                  className="bg-zinc-900 border border-zinc-800 hover:border-purple-800/40 text-zinc-300 px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                >
                  {creatingDict ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "생성"}
                </button>
              </form>

              {/* Dictionary List Select tab */}
              {loadingDicts ? (
                <div className="py-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-purple-500" /></div>
              ) : dictionaries.length === 0 ? (
                <div className="text-xs text-zinc-650 text-center py-6">사전이 없습니다. 새 사전을 개설해보세요.</div>
              ) : (
                <div className="flex gap-2 flex-wrap">
                  {dictionaries.map(d => (
                    <button
                      key={d.id}
                      onClick={() => setSelectedDict(d)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                        selectedDict?.id === d.id
                          ? "bg-purple-950/30 border-purple-800 text-purple-300"
                          : "bg-zinc-950/20 border-zinc-900 text-zinc-500 hover:border-zinc-800"
                      }`}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
              )}

              {/* Dictionary Items Editor */}
              {selectedDict && (
                <div className="space-y-4 border-t border-zinc-900 pt-5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-zinc-400">{selectedDict.name} 아이템 편집</h4>
                    <span className="text-[9px] bg-zinc-900 border border-emerald-950 text-emerald-400 font-mono px-2 py-0.5 rounded">배포 불필요 (실시간 반영)</span>
                  </div>

                  {/* Add item */}
                  <form onSubmit={handleUpdateDictItem} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Key"
                      value={newItemKey}
                      onChange={(e) => setNewItemKey(e.target.value)}
                      className="w-1/3 bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1.5 text-xs text-zinc-300 focus:outline-none"
                      required
                    />
                    <input
                      type="text"
                      placeholder="Value"
                      value={newItemValue}
                      onChange={(e) => setNewItemValue(e.target.value)}
                      className="flex-1 bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1.5 text-xs text-zinc-300 focus:outline-none"
                      required
                    />
                    <button
                      type="submit"
                      disabled={updatingItems}
                      className="bg-purple-755 hover:bg-purple-700 text-white px-3 py-1 rounded-lg text-xs font-bold"
                    >
                      반영
                    </button>
                  </form>

                  {/* Items List */}
                  {loadingDictItems ? (
                    <div className="py-6 flex justify-center"><Loader2 className="w-4.5 h-4.5 animate-spin text-purple-500" /></div>
                  ) : dictItems.length === 0 ? (
                    <div className="text-[11px] text-zinc-655 text-center py-6">사전에 등록된 데이터가 없습니다.</div>
                  ) : (
                    <div className="bg-zinc-950/60 rounded-xl border border-zinc-900 overflow-hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-zinc-900/30 text-zinc-500 border-b border-zinc-900">
                            <th className="px-4 py-2 font-mono">Key</th>
                            <th className="px-4 py-2 font-mono">Value</th>
                            <th className="px-2 py-2"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-900/60">
                          {dictItems.map((item, idx) => (
                            <tr key={idx} className="hover:bg-zinc-900/10">
                              <td className="px-4 py-2 font-mono text-zinc-300 font-bold">{item.item_key}</td>
                              <td className="px-4 py-2 font-mono text-zinc-400">{item.item_value}</td>
                              <td className="px-2 py-2 text-right">
                                <button
                                  onClick={() => handleDeleteDictItem(item.item_key)}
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
              )}
            </div>
          </div>

          {/* Right Column: IP ACLs */}
          <div className="space-y-6">
            <div className="glass-panel rounded-2xl p-6 shadow-xl space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
                  <Shield className="w-4.5 h-4.5 text-purple-400" />
                  Access Control Lists (ACLs 접근 제어)
                </h3>
              </div>

              {/* Create ACL Form */}
              <form onSubmit={handleCreateAcl} className="flex gap-2 bg-zinc-950/40 border border-zinc-900 rounded-xl p-3.5">
                <input
                  type="text"
                  placeholder="새 ACL 이름 (예: Blocked_Bots_IP)"
                  value={newAclName}
                  onChange={(e) => setNewAclName(e.target.value)}
                  className="flex-1 bg-zinc-950/80 border border-zinc-805 rounded-lg px-3 py-1.5 text-xs text-zinc-200 focus:outline-none"
                  required
                />
                <button
                  type="submit"
                  disabled={creatingAcl}
                  className="bg-zinc-900 border border-zinc-800 hover:border-purple-800/40 text-zinc-300 px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                >
                  {creatingAcl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "생성"}
                </button>
              </form>

              {/* ACL List Select tab */}
              {loadingAcls ? (
                <div className="py-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-purple-500" /></div>
              ) : acls.length === 0 ? (
                <div className="text-xs text-zinc-650 text-center py-6">ACL 그룹이 없습니다. 새 그룹을 만들어보세요.</div>
              ) : (
                <div className="flex gap-2 flex-wrap">
                  {acls.map(a => (
                    <button
                      key={a.id}
                      onClick={() => setSelectedAcl(a)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                        selectedAcl?.id === a.id
                          ? "bg-purple-950/30 border-purple-800 text-purple-300"
                          : "bg-zinc-950/20 border-zinc-900 text-zinc-500 hover:border-zinc-800"
                      }`}
                    >
                      {a.name}
                    </button>
                  ))}
                </div>
              )}

              {/* ACL Entries Editor */}
              {selectedAcl && (
                <div className="space-y-4 border-t border-zinc-900 pt-5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-zinc-400">{selectedAcl.name} IP 항목 제어</h4>
                    <span className="text-[9px] bg-zinc-900 border border-emerald-950 text-emerald-400 font-mono px-2 py-0.5 rounded">실시간 차단 적용</span>
                  </div>

                  {/* Add Entry Form */}
                  <form onSubmit={handleAddAclEntry} className="flex gap-2 items-center">
                    <input
                      type="text"
                      placeholder="IP 주소 (예: 198.51.100.42)"
                      value={newEntryIp}
                      onChange={(e) => setNewEntryIp(e.target.value)}
                      className="flex-1 bg-zinc-950 border border-zinc-900 rounded-lg px-2.5 py-1.5 text-xs text-zinc-300 focus:outline-none"
                      required
                    />
                    <select
                      value={newEntrySubnet}
                      onChange={(e) => setNewEntrySubnet(e.target.value)}
                      className="w-16 bg-zinc-950 border border-zinc-900 rounded-lg px-1.5 py-1.5 text-xs text-zinc-300 focus:outline-none"
                    >
                      <option value="32">/32</option>
                      <option value="24">/24</option>
                      <option value="16">/16</option>
                      <option value="8">/8</option>
                    </select>
                    <label className="text-[10px] text-zinc-400 flex items-center gap-1 font-bold shrink-0 select-none">
                      <input
                        type="checkbox"
                        checked={newEntryNegated}
                        onChange={(e) => setNewEntryNegated(e.target.checked)}
                        className="accent-purple-600 rounded"
                      />
                      예외 (Negated)
                    </label>
                    <button
                      type="submit"
                      disabled={addingEntry}
                      className="bg-purple-755 hover:bg-purple-700 text-white px-3 py-1 rounded-lg text-xs font-bold"
                    >
                      추가
                    </button>
                  </form>

                  {/* Entries List */}
                  {loadingAclEntries ? (
                    <div className="py-6 flex justify-center"><Loader2 className="w-4.5 h-4.5 animate-spin text-purple-500" /></div>
                  ) : aclEntries.length === 0 ? (
                    <div className="text-[11px] text-zinc-650 text-center py-6">그룹에 등록된 IP 대역이 없습니다.</div>
                  ) : (
                    <div className="bg-zinc-950/60 rounded-xl border border-zinc-900 overflow-hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-zinc-900/30 text-zinc-500 border-b border-zinc-900">
                            <th className="px-4 py-2 font-mono">IP CIDR</th>
                            <th className="px-4 py-2">Negated</th>
                            <th className="px-2 py-2"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-900/60">
                          {aclEntries.map((entry) => (
                            <tr key={entry.id} className="hover:bg-zinc-900/10">
                              <td className="px-4 py-2 font-mono text-zinc-300 font-bold">
                                {entry.ip}{entry.subnet ? `/${entry.subnet}` : ""}
                              </td>
                              <td className="px-4 py-2">
                                <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                                  entry.negated === "1" ? "bg-amber-950/20 text-amber-400 border border-amber-900/50" : "bg-red-950/20 text-red-400 border border-red-900/50"
                                }`}>
                                  {entry.negated === "1" ? "예외 처리됨" : "차단"}
                                </span>
                              </td>
                              <td className="px-2 py-2 text-right">
                                <button
                                  onClick={() => handleDeleteAclEntry(entry.id)}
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
