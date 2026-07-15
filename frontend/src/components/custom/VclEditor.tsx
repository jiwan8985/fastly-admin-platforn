"use client";

import React, { useState, useEffect } from "react";
import { Code2, Loader2, Plus, Trash2, Zap, Layers, FileCode, Play, AlertCircle } from "lucide-react";
import { api } from "../../lib/api";

interface VclEditorProps {
  serviceId: string;
  version: number;
  isDemo: boolean;
  onDeploySuccess: (newVersion: number) => void;
}

interface DynamicSnippet {
  name: string;
  type: string;
  content: string;
  priority: number;
}

export function VclEditor({ serviceId, version, isDemo, onDeploySuccess }: VclEditorProps) {
  const [activeTab, setActiveTab] = useState<"files" | "snippets">("files");

  // VCL File states
  const [vclFileName, setVclFileName] = useState("main");
  const [vclCode, setVclCode] = useState("");
  const [vclDeploying, setVclDeploying] = useState(false);
  const [vclDeployLogs, setVclDeployLogs] = useState<string[]>([]);
  const [vclDeployStep, setVclDeployStep] = useState(0);

  // Dynamic Snippet states
  const [dynamicSnippets, setDynamicSnippets] = useState<DynamicSnippet[]>([]);
  const [loadingSnippets, setLoadingSnippets] = useState(false);
  const [snippetName, setSnippetName] = useState("");
  const [snippetType, setSnippetType] = useState("deliver");
  const [snippetContent, setSnippetContent] = useState("");
  const [snippetPriority, setSnippetPriority] = useState(100);
  const [creatingSnippet, setCreatingSnippet] = useState(false);

  const vclFileTemplates: Record<string, string> = {
    cors: `sub vcl_deliver {
  # Add custom CORS headers at the Edge
  set resp.http.Access-Control-Allow-Origin = "*";
  set resp.http.Access-Control-Allow-Methods = "GET, POST, OPTIONS";
  set resp.http.Access-Control-Allow-Headers = "Content-Type, Fastly-Key";
}`,
    redirect: `sub vcl_recv {
  # Redirect HTTP to HTTPS
  if (req.http.X-Forwarded-Proto != "https") {
    error 801 "HTTPS Redirect";
  }
}
sub vcl_error {
  if (obj.status == 801) {
    set obj.http.Location = "https://" + req.http.host + req.url;
    set obj.status = 301;
    return (deliver);
  }
}`,
    security: `sub vcl_recv {
  # Block bad crawler user agents at the Edge
  if (req.http.User-Agent ~ "(bad-bot|crawler|scanner)") {
    error 403 "Forbidden";
  }
}`,
    cache: `sub vcl_fetch {
  # Override TTL for static files
  if (req.url ~ "\\.(css|js|png|jpg|jpeg|svg|webp|woff2)$") {
    set beresp.ttl = 86400s; # 24 hours
  }
}`
  };

  const snippetTemplates: Record<string, { type: string; content: string }> = {
    cors: {
      type: "deliver",
      content: `set resp.http.Access-Control-Allow-Origin = "*";
set resp.http.Access-Control-Allow-Methods = "GET, POST, OPTIONS";`
    },
    redirect: {
      type: "recv",
      content: `if (req.http.X-Forwarded-Proto != "https") {
  error 801 "HTTPS Redirect";
}`
    },
    security: {
      type: "recv",
      content: `if (req.http.User-Agent ~ "(bad-bot|crawler|scanner)") {
  error 403 "Forbidden";
}`
    },
    cache: {
      type: "fetch",
      content: `if (req.url ~ "\\.(css|js|png|jpg)$") {
  set beresp.ttl = 86400s;
}`
    }
  };

  useEffect(() => {
    if (activeTab === "files") {
      setVclCode(vclFileTemplates.cors);
    } else {
      setSnippetName("cors_headers");
      setSnippetType(snippetTemplates.cors.type);
      setSnippetContent(snippetTemplates.cors.content);
      fetchDynamicSnippets();
    }
  }, [activeTab]);

  const fetchDynamicSnippets = async () => {
    setLoadingSnippets(true);
    if (isDemo) {
      setTimeout(() => {
        setDynamicSnippets([
          { name: "cors_headers", type: "deliver", content: `set resp.http.Access-Control-Allow-Origin = "*";\nset resp.http.Access-Control-Allow-Methods = "GET, POST, OPTIONS";`, priority: 100 },
          { name: "crawler_block", type: "recv", content: `if (req.http.User-Agent ~ "(bad-bot|crawler|scanner)") {\n  error 403 "Forbidden";\n}`, priority: 50 }
        ]);
        setLoadingSnippets(false);
      }, 10);
      return;
    }

    try {
      const data = await api.listDynamicVclSnippets(serviceId);
      setDynamicSnippets(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSnippets(false);
    }
  };

  const handleSelectTemplate = (id: string) => {
    if (activeTab === "files") {
      setVclCode(vclFileTemplates[id]);
    } else {
      const tmpl = snippetTemplates[id];
      setSnippetName(`${id}_snippet`);
      setSnippetType(tmpl.type);
      setSnippetContent(tmpl.content);
    }
  };

  const handleDeployVclFile = async (e: React.FormEvent) => {
    e.preventDefault();
    setVclDeploying(true);
    setVclDeployStep(1);
    setVclDeployLogs(["[INFO] VCL 파일 컴파일 및 배포 절차를 시작합니다."]);

    if (isDemo) {
      const logs = [
        `[INFO] 현재 활성 버전(v${version}) 복제 및 새 Draft 버전 생성 중...`,
        `[INFO] VCL 파일 [${vclFileName}.vcl] 검사 중...`,
        "[INFO] Edge VCL 정적 구문 및 AST 컴파일 분석 검사: 완료",
        "[INFO] 컴파일된 VCL 패키지 94개 글로벌 POP 엣지로 분산 중...",
        `[SUCCESS] 엣지 적용 완료! 신규 버전(v${version + 1}) 활성화 상태 배포(150ms 이내).`
      ];

      for (let i = 0; i < logs.length; i++) {
        await new Promise(resolve => setTimeout(resolve, 600));
        setVclDeployLogs(prev => [...prev, logs[i]]);
        setVclDeployStep(i + 2);
      }

      onDeploySuccess(version + 1);
      setTimeout(() => {
        setVclDeploying(false);
        setVclDeployStep(0);
      }, 1200);
      return;
    }

    try {
      // Step 1: Clone current version
      setVclDeployLogs(prev => [...prev, `[INFO] 현재 버전 v${version}을 복제하여 새 Draft 버전을 생성합니다.`]);
      const cloneRes = await api.cloneCdnVersion(serviceId, version);
      const nextVersion = cloneRes.number;
      setVclDeployStep(2);

      // Step 2: Upload/Create VCL file on new draft version
      setVclDeployLogs(prev => [...prev, `[INFO] 새 Draft 버전 v${nextVersion}에 VCL 파일 [${vclFileName}]을 업로드합니다.`]);
      await api.uploadVclFile(serviceId, nextVersion, vclFileName, vclCode, true);
      setVclDeployStep(3);

      // Step 3: Activate the version
      setVclDeployLogs(prev => [...prev, `[INFO] 새 버전 v${nextVersion}을 글로벌 Edge 서버군에 활성화합니다.`]);
      await api.activateCdnVersion(serviceId, nextVersion);
      setVclDeployStep(4);

      setVclDeployLogs(prev => [...prev, `[SUCCESS] VCL 배포 및 버전 v${nextVersion} 활성화가 완료되었습니다!`]);
      onDeploySuccess(nextVersion);
    } catch (err: any) {
      setVclDeployLogs(prev => [...prev, `[ERROR] VCL 배포 실패: ${err.message}`]);
    } finally {
      setTimeout(() => {
        setVclDeploying(false);
        setVclDeployStep(0);
      }, 3000);
    }
  };

  const handleCreateSnippet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snippetName.trim() || !snippetContent.trim()) return;

    setCreatingSnippet(true);
    if (isDemo) {
      setTimeout(() => {
        const newS: DynamicSnippet = {
          name: snippetName.trim(),
          type: snippetType,
          content: snippetContent,
          priority: snippetPriority
        };
        setDynamicSnippets(prev => [...prev.filter(s => s.name !== newS.name), newS]);
        setSnippetName("");
        setSnippetContent("");
        setCreatingSnippet(false);
        alert("동적 VCL 스니펫이 글로벌 Edge에 즉각 배포되었습니다.");
      }, 10);
      return;
    }

    try {
      await api.createDynamicVclSnippet(serviceId, snippetName.trim(), snippetType, snippetContent, snippetPriority);
      setSnippetName("");
      setSnippetContent("");
      fetchDynamicSnippets();
      alert("동적 VCL 스니펫이 엣지에 실시간 반영되었습니다!");
    } catch (err: any) {
      alert("스니펫 생성 실패: " + err.message);
    } finally {
      setCreatingSnippet(false);
    }
  };

  const handleDeleteSnippet = async (name: string) => {
    const confirmVal = window.confirm(`[${name}] 스니펫을 삭제하시겠습니까?`);
    if (!confirmVal) return;

    if (isDemo) {
      setDynamicSnippets(prev => prev.filter(s => s.name !== name));
      return;
    }

    try {
      await api.deleteDynamicVclSnippet(serviceId, name);
      fetchDynamicSnippets();
    } catch (err: any) {
      alert("스니펫 삭제 실패: " + err.message);
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col min-h-[500px]">
      <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 rounded-full blur-2xl" />
      
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 border-b border-zinc-900 pb-4">
        <div className="flex items-center gap-2">
          <Code2 className="w-5 h-5 text-purple-400" />
          <h3 className="text-sm font-semibold text-zinc-200">Edge VCL 커스텀 규칙 제어</h3>
        </div>

        <div className="flex bg-zinc-950 p-1 rounded-xl border border-zinc-900">
          <button
            onClick={() => setActiveTab("files")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === "files" ? "bg-purple-950/40 border border-purple-900/60 text-purple-300" : "text-zinc-500 hover:text-zinc-350"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            VCL 파일 수정 (버전업 필요)
          </button>
          <button
            onClick={() => setActiveTab("snippets")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === "snippets" ? "bg-purple-950/40 border border-purple-900/60 text-purple-300" : "text-zinc-500 hover:text-zinc-350"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            동적 VCL 스니펫 (실시간 배포)
          </button>
        </div>
      </div>

      {/* Preset template selector */}
      <div className="space-y-1.5 mb-5">
        <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">VCL 프리셋 템플릿</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: "cors", label: "CORS 헤더 추가" },
            { id: "redirect", label: "HTTPS 강제 전환" },
            { id: "security", label: "악성 크롤러 차단" },
            { id: "cache", label: "정적 리소스 캐싱" }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectTemplate(t.id)}
              className="px-3 py-2 rounded-lg text-[11px] font-semibold border bg-zinc-955 border-zinc-900 text-zinc-400 hover:border-zinc-800 transition cursor-pointer text-center"
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs Content */}
      {activeTab === "files" ? (
        // VCL File Tab
        <form onSubmit={handleDeployVclFile} className="space-y-4 flex-1 flex flex-col">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">VCL 파일 이름</label>
              <input
                type="text"
                value={vclFileName}
                onChange={(e) => setVclFileName(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-900 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none"
                placeholder="main"
                required
              />
            </div>
            <div className="space-y-1.5 flex items-end">
              <span className="text-[10px] text-zinc-500 mb-2 leading-relaxed flex items-center gap-1.5 bg-zinc-950/40 p-2.5 border border-zinc-900 rounded-xl w-full">
                <AlertCircle className="w-4 h-4 text-purple-400 shrink-0" />
                VCL 파일을 업로드/수정 시 신규 버전 생성 및 활성화 과정이 수반됩니다.
              </span>
            </div>
          </div>

          <div className="space-y-1.5 flex-1 flex flex-col">
            <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">VCL 코드 에디터</label>
            <textarea
              value={vclCode}
              onChange={(e) => setVclCode(e.target.value)}
              className="w-full flex-1 min-h-[220px] bg-zinc-950 border border-zinc-900 rounded-xl p-3.5 font-mono text-[11px] text-purple-300/90 focus:outline-none focus:border-purple-900/60 leading-relaxed resize-y"
              required
            />
          </div>

          {vclDeploying ? (
            <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-3.5 space-y-1.5 font-mono text-[10px] text-zinc-500">
              {vclDeployLogs.map((l, i) => (
                <div key={i} className={l.includes("SUCCESS") ? "text-emerald-400 font-bold" : l.includes("ERROR") ? "text-rose-400 font-bold" : ""}>{l}</div>
              ))}
              {vclDeployStep < 5 && !vclDeployLogs[vclDeployLogs.length - 1]?.includes("ERROR") && (
                <div className="flex items-center gap-1.5 text-purple-400 mt-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  글로벌 CDN 배포 프로세스 가동 중...
                </div>
              )}
            </div>
          ) : (
            <button
              type="submit"
              className="w-full bg-zinc-900 hover:bg-zinc-850 hover:border-purple-850/50 border border-zinc-800 text-zinc-200 rounded-xl py-3 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-lg"
            >
              <FileCode className="w-4 h-4 text-purple-400" />
              Edge에 VCL 파일 배포 (새 Draft 버전에 반영 및 즉시 활성화)
            </button>
          )}
        </form>
      ) : (
        // Dynamic Snippet Tab
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Create Snippet Form */}
          <form onSubmit={handleCreateSnippet} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">스니펫 이름 (ID)</label>
                <input
                  type="text"
                  value={snippetName}
                  onChange={(e) => setSnippetName(e.target.value)}
                  className="w-full bg-zinc-955 border border-zinc-900 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none"
                  placeholder="cors_headers"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">배치 지점 (Subroutine)</label>
                <select
                  value={snippetType}
                  onChange={(e) => setSnippetType(e.target.value)}
                  className="w-full bg-zinc-955 border border-zinc-900 rounded-xl px-3 py-2 text-xs text-zinc-300 focus:outline-none"
                >
                  <option value="recv">vcl_recv (요청 유입)</option>
                  <option value="fetch">vcl_fetch (오리진 응답)</option>
                  <option value="deliver">vcl_deliver (클라이언트 전달)</option>
                  <option value="error">vcl_error (에러 처리)</option>
                  <option value="init">vcl_init (초기화)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">우선순위 (Priority)</label>
                <input
                  type="number"
                  value={snippetPriority}
                  onChange={(e) => setSnippetPriority(parseInt(e.target.value) || 100)}
                  className="w-full bg-zinc-955 border border-zinc-900 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none font-mono"
                  required
                />
              </div>
              <div className="space-y-1.5 flex items-end">
                <span className="text-[9px] text-zinc-600 leading-normal mb-1">
                  우선순위 값이 낮을수록 해당 서브루틴 내에서 먼저 실행됩니다.
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">스니펫 인라인 코드</label>
                <span className="text-[9px] text-purple-400 font-bold">Wrapper 함수 제외 (내부 로직만)</span>
              </div>
              <textarea
                value={snippetContent}
                onChange={(e) => setSnippetContent(e.target.value)}
                className="w-full min-h-[140px] bg-zinc-955 border border-zinc-900 rounded-xl p-3.5 font-mono text-[11px] text-purple-300 focus:outline-none focus:border-purple-900/60 leading-relaxed resize-y"
                placeholder="예: set resp.http.X-Custom = req.http.Host;"
                required
              />
            </div>

            <button
              type="submit"
              disabled={creatingSnippet}
              className="w-full bg-purple-755 hover:bg-purple-700 text-white rounded-xl py-2.5 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {creatingSnippet ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              동적 VCL 스니펫 즉시 반영
            </button>
          </form>

          {/* Snippets List */}
          <div className="space-y-4 border-t lg:border-t-0 lg:border-l border-zinc-900 pt-5 lg:pt-0 lg:pl-6">
            <h4 className="text-xs font-bold text-zinc-300">배포된 동적 VCL 스니펫 목록</h4>
            {loadingSnippets ? (
              <div className="py-8 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-purple-500" /></div>
            ) : dynamicSnippets.length === 0 ? (
              <div className="text-xs text-zinc-650 text-center py-8">등록된 동적 스니펫이 없습니다.</div>
            ) : (
              <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                {dynamicSnippets.map((s) => (
                  <div key={s.name} className="bg-zinc-950/60 border border-zinc-900 rounded-xl p-3.5 space-y-2 relative">
                    <button
                      onClick={() => handleDeleteSnippet(s.name)}
                      className="absolute top-3.5 right-3.5 text-zinc-600 hover:text-red-400 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <div className="space-y-1">
                      <div className="text-xs font-bold text-zinc-200">{s.name}</div>
                      <div className="flex gap-2 text-[9px] font-mono">
                        <span className="text-purple-400 font-bold bg-purple-950/20 border border-purple-900/30 px-1.5 py-0.5 rounded">
                          {s.type}
                        </span>
                        <span className="text-zinc-500 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded">
                          Priority: {s.priority}
                        </span>
                      </div>
                    </div>

                    <pre className="bg-zinc-955 p-2.5 rounded border border-zinc-900 font-mono text-[10px] text-zinc-400 overflow-x-auto whitespace-pre leading-relaxed">
                      {s.content}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
