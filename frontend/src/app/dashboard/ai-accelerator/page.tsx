"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
  Compass, CheckCircle2, Loader2, Info, Send, Terminal, Flame, Cpu, DollarSign, Zap, BarChart3, HelpCircle
} from "lucide-react";
import { api } from "../../../lib/api";

export default function AiAcceleratorPage() {
  const [token, setToken] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [togglingAi, setTogglingAi] = useState(false);

  // Caching parameters (Reflecting PDF Datasheet)
  const [aiThreshold, setAiThreshold] = useState(0.75);
  const [aiCacheKey, setAiCacheKey] = useState("default_user");
  const [llmProvider, setLlmProvider] = useState("gemini"); // gemini, openai, anthropic
  const [aiModel, setAiModel] = useState("gemini-1.5-pro");
  const [customTtl, setCustomTtl] = useState(86400);

  // Playground state
  const [promptInput, setPromptInput] = useState("");
  const [playgroundLogs, setPlaygroundLogs] = useState<any[]>([]);
  const [sendingPrompt, setSendingPrompt] = useState(false);

  // Live Monitoring metrics
  const [totalCostSaved, setTotalCostSaved] = useState(148.24);
  const [llmRequests, setLlmRequests] = useState(1420);
  const [cacheHits, setCacheHits] = useState(984);
  const [averageThroughput, setAverageThroughput] = useState(128); // tokens/sec

  // Guide language tab
  const [guideLang, setGuideLang] = useState("python"); // python, javascript, curl

  useEffect(() => {
    const savedToken = localStorage.getItem("fastly_token");
    setToken(savedToken);
    if (savedToken === "demo_mode_token") {
      setIsDemo(true);
      setAiEnabled(true);
    } else if (savedToken) {
      fetchAiStatus();
    }
  }, []);

  const fetchAiStatus = async () => {
    setLoadingStatus(true);
    try {
      const data = await api.getAiStatus();
      setAiEnabled(data?.product?.status === "active" || data?.status === "active");
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingStatus(false);
    }
  };

  const toggleAiAccelerator = async () => {
    if (!token) return;
    setTogglingAi(true);

    if (isDemo) {
      setTimeout(() => {
        setAiEnabled(!aiEnabled);
        setTogglingAi(false);
      }, 10);
      return;
    }

    try {
      if (aiEnabled) {
        await api.disableAi();
      } else {
        await api.enableAi();
      }
      setAiEnabled(!aiEnabled);
    } catch (err: any) {
      alert("AI Accelerator 설정 변경 실패: " + err.message);
    } finally {
      setTogglingAi(false);
    }
  };

  // Automatically update model suggestions based on provider selection
  useEffect(() => {
    if (llmProvider === "openai") {
      setAiModel("gpt-4o");
    } else if (llmProvider === "anthropic") {
      setAiModel("claude-3-5-sonnet");
    } else {
      setAiModel("gemini-1.5-pro");
    }
  }, [llmProvider]);

  // Live simulation for monitoring metrics
  useEffect(() => {
    const interval = setInterval(() => {
      if (aiEnabled) {
        setLlmRequests(prev => prev + (Math.random() > 0.4 ? 1 : 0));
        if (Math.random() > 0.3) {
          setCacheHits(prev => prev + 1);
          setTotalCostSaved(prev => prev + 0.024); // save $0.024 per semantic hit
        }
        setAverageThroughput(prev => Math.max(90, Math.min(180, prev + Math.floor(Math.random() * 21) - 10)));
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [aiEnabled]);

  const chr = useMemo(() => {
    if (llmRequests === 0) return 0;
    return parseFloat(((cacheHits / llmRequests) * 100).toFixed(1));
  }, [llmRequests, cacheHits]);

  const handleSendPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPrompt = promptInput.trim();
    if (!cleanPrompt) return;

    setSendingPrompt(true);
    try {
      const data = await api.queryAiPlayground(
        cleanPrompt,
        llmProvider,
        aiModel,
        aiThreshold,
        aiCacheKey
      );

      const newLog = {
        id: Date.now().toString(),
        prompt: cleanPrompt,
        response: data.response,
        latency: data.latency,
        hit: data.hit,
        threshold: aiThreshold,
        cacheKey: aiCacheKey,
        provider: llmProvider,
        model: aiModel,
        timestamp: new Date().toLocaleTimeString(),
      };

      setPlaygroundLogs(prev => [newLog, ...prev]);
      setPromptInput("");
      
      // Update metrics immediately
      setLlmRequests(prev => prev + 1);
      if (data.hit) {
        setCacheHits(prev => prev + 1);
        setTotalCostSaved(prev => prev + 0.024);
      }
    } catch (err: any) {
      console.error(err);
      alert("AI 가속 요청 처리 실패: " + err.message);
    } finally {
      setSendingPrompt(false);
    }
  };

  const integrationSnippets: Record<string, string> = {
    python: `# OpenAI/Gemini SDK에 단 한 줄의 베이스 URL 설정 코드 변경만으로 즉시 시맨틱 캐싱 가속 시작!
from openai import OpenAI

# Fastly AI Accelerator 엔드포인트와 API 인증 헤더 구성
client = OpenAI(
    base_url="https://ai.fastly.app/v1",
    default_headers={
        "Fastly-Key": "your_fastly_api_token",
        "x-fastly-ai-provider": "${llmProvider}",
        "x-fastly-ai-model": "${aiModel}",
        "x-semantic-threshold": "${aiThreshold}",
        "x-semantic-cache-key": "${aiCacheKey}",
        "x-fastly-ai-ttl": "${customTtl}"
    }
)

response = client.chat.completions.create(
    model="${aiModel}",
    messages=[{"role": "user", "content": "Fastly 에 대해 설명해줘"}]
)`,
    javascript: `// Next.js / Node.js SDK 패스스루 연동 가속 예시
import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: "https://ai.fastly.app/v1",
  defaultHeaders: {
    "Fastly-Key": "your_fastly_api_token",
    "x-fastly-ai-provider": "${llmProvider}",
    "x-fastly-ai-model": "${aiModel}",
    "x-semantic-threshold": "${aiThreshold.toString()}",
    "x-semantic-cache-key": "${aiCacheKey}",
    "x-fastly-ai-ttl": "${customTtl.toString()}"
  }
});

const completion = await openai.chat.completions.create({
  model: "${aiModel}",
  messages: [{ role: "user", content: "Fastly 에 대해 설명해줘" }],
});`,
    curl: `# cURL을 이용한 direct HTTP REST API 패스스루 호출
curl https://ai.fastly.app/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Fastly-Key: your_fastly_api_token" \\
  -H "x-fastly-ai-provider: ${llmProvider}" \\
  -H "x-fastly-ai-model: ${aiModel}" \\
  -H "x-semantic-threshold: ${aiThreshold}" \\
  -H "x-semantic-cache-key: ${aiCacheKey}" \\
  -H "x-fastly-ai-ttl: ${customTtl}" \\
  -d '{
    "model": "${aiModel}",
    "messages": [{"role": "user", "content": "Fastly 에 대해 설명해줘"}]
  }'`
  };

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100 flex items-center gap-2">
            <Compass className="w-6 h-6 text-purple-400" />
            AI Accelerator (시맨틱 캐싱 가속기)
          </h2>
          <p className="text-zinc-500 text-sm mt-1">
            OpenAI, Gemini, Anthropic 등 LLM 백엔드로 향하는 요청을 벡터 유사성 비교를 통해 Edge에서 초고속 캐시 처리합니다.
          </p>
        </div>

        {/* Activation Button */}
        <div className="flex items-center gap-4 shrink-0">
          {loadingStatus && <span className="text-zinc-500 text-xs">상태 확인중...</span>}
          <button
            onClick={toggleAiAccelerator}
            disabled={togglingAi}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition ${
              aiEnabled 
                ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20" 
                : "bg-zinc-900 border border-zinc-805 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {togglingAi ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : aiEnabled ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 dot-glow-emerald" />
                AI Accelerator 가동 중
              </>
            ) : (
              "가속 기능 비활성화됨"
            )}
          </button>
        </div>
      </div>

      {/* --- PRODUCT MONITORING WIDGET (각 메뉴별 모니터링 느낌 반영) --- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-panel rounded-2xl p-5 shadow-lg relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-purple-500/5 rounded-full blur-xl pointer-events-none" />
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-purple-400" />
            실시간 AI 가속 요청 수
          </div>
          <div className="text-2xl font-black text-zinc-100 mt-2 font-mono">{llmRequests.toLocaleString()} reqs</div>
          <div className="text-[9px] text-zinc-600 mt-1">LLM API 호출 절감 누적 계산치</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 shadow-lg">
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
            시맨틱 캐시 히트율 (CHR)
          </div>
          <div className="text-2xl font-black text-emerald-400 mt-2 font-mono">{chr}%</div>
          <div className="text-[9px] text-zinc-600 mt-1">유사 어휘 문맥 일치 히트율</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 shadow-lg">
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
            누적 원본 LLM API 비용 절감액
          </div>
          <div className="text-2xl font-black text-zinc-100 mt-2 font-mono">${totalCostSaved.toFixed(3)}</div>
          <div className="text-[9px] text-zinc-600 mt-1">토큰당 평균 원본 비용 기준</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 shadow-lg">
          <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-purple-400" />
            평균 엣지 토큰 처리량
          </div>
          <div className="text-2xl font-black text-zinc-100 mt-2 font-mono">{averageThroughput} t/s</div>
          <div className="text-[9px] text-zinc-600 mt-1">Fastly POP 엣지 처리 대역폭</div>
        </div>
      </div>

      {/* Main Configurations & Playground */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Parameter Control Panel (Reflecting PDF Datasheet) */}
        <div className="bg-zinc-950/40 border border-zinc-900/80 rounded-2xl p-6 space-y-6 shadow-xl">
          <div className="flex items-center gap-2">
            <Info className="w-4.5 h-4.5 text-purple-400" />
            <h3 className="text-sm font-semibold text-zinc-200">AI 가속 매개변수 제어</h3>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-zinc-400 block font-bold">오리진 LLM 공급자 지정 (Provider)</label>
            <select
              value={llmProvider}
              onChange={(e) => setLlmProvider(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-900 rounded-xl px-3 py-2.5 text-xs text-zinc-300 focus:outline-none"
            >
              <option value="gemini">Google Gemini AI</option>
              <option value="openai">OpenAI (ChatGPT)</option>
              <option value="anthropic">Anthropic Claude</option>
            </select>
            <p className="text-[9px] text-zinc-600 leading-relaxed">
              기존 코드의 베이스 주소 한 줄만 변경하면 지정한 LLM API로 패스스루(Pass-through) 캐싱됩니다.
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-zinc-400 block font-bold">기본 대상 AI 모델 지정 (Model)</label>
            <input
              type="text"
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-900 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none font-mono"
            />
          </div>
          
          <div className="space-y-2">
            <div className="text-xs text-zinc-400 flex justify-between font-bold">
              <span>시맨틱 유사성 임계값 (Threshold)</span>
              <span className="font-mono text-purple-400 font-bold">{aiThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="0.95"
              step="0.05"
              value={aiThreshold}
              onChange={(e) => setAiThreshold(parseFloat(e.target.value))}
              className="w-full accent-purple-600 bg-zinc-900 rounded-lg appearance-none h-1"
            />
            <p className="text-[9px] text-zinc-600 leading-relaxed">
              임계값이 낮을수록 다른 단어의 질문도 같은 맥락으로 판단해 캐시 Hit율이 상승하며, 높을수록 엄격한 유사성만 동일 캐시로 인정합니다.
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-zinc-400 block font-bold">유저 세션 격리 키 (Cache Key)</label>
            <input
              type="text"
              value={aiCacheKey}
              onChange={(e) => setAiCacheKey(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-900 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none font-mono"
            />
            <p className="text-[9px] text-zinc-600 leading-relaxed">
              격리 키를 다르게 지정하여 유저/테넌트 간의 개인 정보 유출 및 다른 유저로의 캐시 반환을 사전에 안전히 차단합니다.
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-zinc-400 block font-bold">캐시 유효 시간 (TTL - Seconds)</label>
            <input
              type="number"
              value={customTtl}
              onChange={(e) => setCustomTtl(parseInt(e.target.value) || 0)}
              className="w-full bg-zinc-950 border border-zinc-900 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none font-mono"
            />
          </div>
        </div>

        {/* Center/Right: Integration Code Guide & Test Playground */}
        <div className="lg:col-span-2 space-y-6">
          {/* Integration Guide (Reflecting PDF Datasheet "Change one line of code") */}
          <div className="glass-panel rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
              <h3 className="text-sm font-semibold text-zinc-200 flex items-center gap-1.5">
                <HelpCircle className="w-4.5 h-4.5 text-purple-400" />
                Fastly AI Gateway 연동 가이드 (Change 1 Line of Code)
              </h3>
              
              <div className="flex gap-2">
                {["python", "javascript", "curl"].map((lang) => (
                  <button
                    key={lang}
                    onClick={() => setGuideLang(lang)}
                    className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase transition ${
                      guideLang === lang 
                        ? "bg-purple-950/40 border border-purple-800 text-purple-300"
                        : "text-zinc-650 hover:text-zinc-400"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-900 font-mono text-[11px] text-zinc-400 leading-relaxed overflow-x-auto whitespace-pre">
              {integrationSnippets[guideLang]}
            </div>
          </div>

          {/* Test Playground Form */}
          <div className="glass-panel rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-semibold text-zinc-300">AI Caching 테스트 플레이그라운드</h3>
            <form onSubmit={handleSendPrompt} className="flex gap-3">
              <input
                type="text"
                placeholder="예: 'Fastly에 대해 요약해줘' 혹은 'Fastly에 관해 설명해줄래?'"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                className="flex-1 bg-zinc-950/80 border border-zinc-855 rounded-xl px-4 py-3 text-xs focus:outline-none focus:border-purple-500 text-zinc-100 placeholder-zinc-805"
                required
              />
              <button
                type="submit"
                disabled={sendingPrompt}
                className="bg-purple-750 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl px-5 py-2.5 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                {sendingPrompt ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                질문 전송
              </button>
            </form>

            {/* Real-time console logs */}
            <div className="border-t border-zinc-900/80 pt-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-bold text-zinc-400 flex items-center gap-1.5">
                  <Terminal className="w-4 h-4 text-purple-400" />
                  실시간 엣지 가속 모니터 로그
                </h4>
                {playgroundLogs.length > 0 && (
                  <button onClick={() => setPlaygroundLogs([])} className="text-[10px] text-zinc-650 hover:text-zinc-400">
                    로그 비우기
                  </button>
                )}
              </div>

              {playgroundLogs.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-zinc-650 text-xs text-center py-8 space-y-2">
                  <Flame className="w-7 h-7 text-zinc-800 animate-pulse" />
                  <span>의미상 유사한 질문을 연달아 입력하여 캐시 Hit 가속 여부를 모니터링하세요.</span>
                </div>
              ) : (
                <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                  {playgroundLogs.map((log) => (
                    <div key={log.id} className="bg-zinc-950/60 border border-zinc-900 rounded-xl p-3 space-y-2">
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="text-zinc-600 font-mono">{log.timestamp} ({log.provider.toUpperCase()}: {log.model})</span>
                        <div className="flex gap-2">
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                            log.hit ? "bg-emerald-950/30 text-emerald-400 border border-emerald-900/50" : "bg-zinc-800 text-zinc-550"
                          }`}>
                            {log.hit ? "EDGE CACHE HIT" : "ORIGIN MISS"}
                          </span>
                          <span className="font-mono font-bold text-purple-400">{log.latency}ms</span>
                        </div>
                      </div>
                      <div className="text-xs font-semibold text-zinc-300">Q: {log.prompt}</div>
                      <div className="bg-zinc-950 p-2.5 rounded border border-zinc-900/80 font-mono text-[10px] text-zinc-400 whitespace-pre-line">
                        {log.response}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
