"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Key, Cpu, ArrowRight, AlertTriangle, Loader2, Sparkles } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [tokenInput, setTokenInput] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // If token exists, direct to dashboard
    if (localStorage.getItem("fastly_token")) {
      router.push("/dashboard");
    }
  }, [router]);

  const verifyAndSaveToken = async (inputToken: string) => {
    setVerifying(true);
    setError(null);
    try {
      const res = await fetch("http://localhost:3001/api/auth/verify", {
        headers: {
          "Fastly-Key": inputToken,
        },
      });

      if (res.ok) {
        localStorage.setItem("fastly_token", inputToken);
        router.push("/dashboard");
      } else {
        const errText = await res.text();
        setError(errText || "인증 실패: 유효하지 않은 API 토큰입니다.");
      }
    } catch (err: any) {
      setError("백엔드 서버와 통신할 수 없습니다. Rust 백엔드가 포트 3001에서 실행 중인지 확인하시거나, 아래 데모 모드를 사용해 보세요.");
      console.error(err);
    } finally {
      setVerifying(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    verifyAndSaveToken(tokenInput.trim());
  };

  const handleStartDemoMode = () => {
    localStorage.setItem("fastly_token", "demo_mode_token");
    router.push("/dashboard");
  };

  return (
    <main className="relative min-h-screen bg-[#040406] text-zinc-100 flex items-center justify-center p-4 overflow-hidden">
      {/* Glowing Background Auras */}
      <div className="glow-purple" />
      <div className="glow-red" />
      {/* Mesh Grid Overlay */}
      <div className="absolute inset-0 grid-overlay opacity-30 pointer-events-none" />

      <div className="relative w-full max-w-lg bg-zinc-950/40 backdrop-blur-2xl border border-zinc-800/40 p-8 rounded-2xl shadow-2xl animate-slide-up">
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="w-14 h-14 bg-gradient-to-tr from-purple-500 to-red-500 rounded-2xl flex items-center justify-center shadow-lg shadow-purple-500/10 mb-4 ring-1 ring-purple-400/30">
            <Cpu className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-zinc-50 to-zinc-400">
            Fastly Control Platform
          </h1>
          <p className="text-zinc-500 text-sm mt-2 max-w-sm">
            Fastly CDN 프로비저닝 및 Edge AI Caching (Accelerator) 관리 게이트웨이
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="token" className="text-xs font-bold text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-purple-400" />
              Fastly Personal API Token
            </label>
            <input
              id="token"
              type="password"
              placeholder="fastly_token_..."
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              className="w-full bg-zinc-950/80 border border-zinc-800/80 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500/30 text-zinc-100 placeholder-zinc-800 transition"
              required
            />
          </div>

          {error && (
            <div className="bg-red-950/30 border border-red-900/40 text-red-400 text-xs px-4 py-3 rounded-xl flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            id="btn-login-submit"
            type="submit"
            disabled={verifying}
            className="w-full bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-500 hover:to-purple-700 disabled:opacity-50 text-white rounded-xl py-3.5 text-sm font-semibold shadow-lg shadow-purple-900/20 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {verifying ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                API 토큰 검증 중...
              </>
            ) : (
              <>
                Edge 플랫폼 연결
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="relative flex py-5 items-center">
          <div className="flex-grow border-t border-zinc-900"></div>
          <span className="flex-shrink mx-4 text-zinc-700 text-xs font-semibold uppercase tracking-wider">OR</span>
          <div className="flex-grow border-t border-zinc-900"></div>
        </div>

        <button
          id="btn-login-demo"
          onClick={handleStartDemoMode}
          className="w-full bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800/80 hover:border-purple-900/60 text-zinc-300 rounded-xl py-3 text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-purple-400 animate-pulse" />
          ⚡ 데모 체험 모드로 즉시 로그인 (API 키 불필요)
        </button>

        <div className="mt-8 pt-6 border-t border-zinc-900/60 text-center">
          <p className="text-xs text-zinc-600">
            Fastly 개발자 계정의 읽기/쓰기 토큰을 이용하면 실제 글로벌 Edge 인프라에 CDN 배포 및 실시간 무효화가 가능합니다.
          </p>
        </div>
      </div>
    </main>
  );
}
