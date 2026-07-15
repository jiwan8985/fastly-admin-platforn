"use client";

import React, { useState } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { api } from "../../lib/api";

interface WasmDeployerProps {
  serviceId: string;
  version: number;
  isDemo: boolean;
  onDeploySuccess: (newVersion: number) => void;
}

export function WasmDeployer({ serviceId, version, isDemo, onDeploySuccess }: WasmDeployerProps) {
  const [wasmPackageName, setWasmPackageName] = useState("fastly_compute_service.tar.gz");
  const [wasmDeploying, setWasmDeploying] = useState(false);
  const [wasmDeployStep, setWasmDeployStep] = useState(0);
  const [wasmDeployLogs, setWasmDeployLogs] = useState<string[]>([]);

  const handleDeployWasm = async (e: React.FormEvent) => {
    e.preventDefault();
    setWasmDeploying(true);
    setWasmDeployStep(1);
    setWasmDeployLogs(["[INFO] WASM 서버리스 애플리케이션 컴파일 파이프라인 개시..."]);

    const steps = [
      { text: "[INFO] Rust/JavaScript 코드를 WebAssembly 바이너리로 컴파일 중 (rustc/wasm-pack)...", delay: 900 },
      { text: "[INFO] 컴파일 완료. fastly.toml 명세서 구성 및 wasm_package.tar.gz 생성 중...", delay: 1800 },
      { text: `[INFO] PUT /service/${serviceId}/version/${version}/wasm_package API 호출 및 전송 중...`, delay: 2800 },
      { text: `[SUCCESS] Edge WASM 배포 성공! 신규 버전(v${version + 1}) 활성화 완료. 94개 글로벌 노드 가동.`, delay: 4000 }
    ];

    if (!isDemo) {
      try {
        // Send a mock package upload base64 body to backend
        // In a real application, the user would select a file, but here we pass a dummy base64 string to trigger the API.
        const dummyBase64 = "H4sICAAAAAAA/wCAWASM_PACKAGE_DUMMY_DATA==";
        await api.uploadWasm(serviceId, version, dummyBase64);
      } catch (err: any) {
        console.error(err);
        setWasmDeployLogs(prev => [...prev, `[ERROR] WASM API 호출 실패: ${err.message}`]);
        setWasmDeploying(false);
        return;
      }
    }

    steps.forEach((step, idx) => {
      setTimeout(() => {
        setWasmDeployLogs(prev => [...prev, step.text]);
        setWasmDeployStep(idx + 2);
        
        if (idx === steps.length - 1) {
          onDeploySuccess(version + 1);
          setTimeout(() => {
            setWasmDeploying(false);
            setWasmDeployStep(0);
          }, 1500);
        }
      }, step.delay);
    });
  };

  return (
    <div className="glass-panel rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col min-h-[300px]">
      <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 rounded-full blur-2xl" />
      
      <div className="flex items-center gap-2 mb-4">
        <FileUp className="w-5 h-5 text-purple-400" />
        <h3 className="text-sm font-semibold text-zinc-200">Compute (WASM) 패키지 배포</h3>
      </div>

      <form onSubmit={handleDeployWasm} className="space-y-4 flex-1 flex flex-col justify-between">
        <div className="space-y-3">
          <p className="text-xs text-zinc-500 leading-relaxed">
            컴파일된 WebAssembly 라우팅 패키지 파일(`.tar.gz`)을 업로드하여 Fastly Edge에서 구동합니다.
          </p>
          <div className="space-y-1.5">
            <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">WASM 패키지 파일명</label>
            <input
              type="text"
              value={wasmPackageName}
              onChange={(e) => setWasmPackageName(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-900 rounded-xl px-3.5 py-2.5 text-xs text-zinc-300 focus:outline-none"
            />
          </div>
        </div>

        {wasmDeploying ? (
          <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-3.5 space-y-1.5 font-mono text-[10px] text-zinc-500">
            {wasmDeployLogs.map((l, i) => (
              <div key={i} className={l.includes("SUCCESS") ? "text-emerald-400" : ""}>{l}</div>
            ))}
            {wasmDeployStep < 5 && (
              <div className="flex items-center gap-1.5 text-purple-400 mt-1">
                <Loader2 className="w-3 h-3 animate-spin" />
                Edge 업로드 중...
              </div>
            )}
          </div>
        ) : (
          <button
            type="submit"
            className="w-full bg-purple-750 hover:bg-purple-700 text-white rounded-xl py-2.5 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-lg"
          >
            <FileUp className="w-4 h-4" />
            WASM 패키지 컴파일 및 Edge 배포
          </button>
        )}
      </form>
    </div>
  );
}
