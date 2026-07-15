"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { 
  Server, Cpu, Trash2, Compass, BarChart3, Database, ShieldCheck, LogOut, Loader2, Sparkles, FileText
} from "lucide-react";
import Link from "next/link";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [customerName, setCustomerName] = useState("Loading...");
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("fastly_token");
    if (!token) {
      router.push("/");
      return;
    }

    if (token === "demo_mode_token") {
      setCustomerName("Demo Organization");
      setIsDemo(true);
      setLoading(false);
    } else {
      fetch("http://localhost:3001/api/auth/verify", {
        headers: { "Fastly-Key": token }
      })
      .then(res => {
        if (res.ok) {
          return res.json();
        } else {
          throw new Error("Invalid token");
        }
      })
      .then(data => {
        setCustomerName(data.name || "Fastly Customer");
        setLoading(false);
      })
      .catch(() => {
        localStorage.removeItem("fastly_token");
        router.push("/");
      });
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("fastly_token");
    router.push("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#040406] text-zinc-100 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
        <span className="text-sm text-zinc-500 font-medium">인증 정보를 동기화 중...</span>
      </div>
    );
  }

  const navItems = [
    { href: "/dashboard", label: "Overview", icon: BarChart3 },
    { href: "/dashboard/cdn", label: "CDN (VCL Delivery)", icon: Server },
    { href: "/dashboard/compute", label: "Compute (WASM)", icon: Cpu },
    { href: "/dashboard/image-optimizer", label: "Image Optimizer (IO)", icon: Sparkles },
    { href: "/dashboard/ai-accelerator", label: "AI Accelerator", icon: Compass },
    { href: "/dashboard/security", label: "Security (WAF/Limit)", icon: ShieldCheck },
    { href: "/dashboard/edge-data", label: "Edge Data (Dict/ACL)", icon: Database },
    { href: "/dashboard/logging", label: "Log Streaming", icon: FileText },
    { href: "/dashboard/purge", label: "Instant Purge", icon: Trash2 },
  ];

  return (
    <div className="min-h-screen bg-[#040406] text-zinc-100 flex flex-col font-sans relative overflow-hidden">
      {/* Decorative Aura Backgrounds */}
      <div className="glow-purple opacity-30" />
      <div className="glow-red opacity-15" />
      <div className="absolute inset-0 grid-overlay opacity-20 pointer-events-none" />

      {/* Top Navigation Header */}
      <header className="border-b border-zinc-900/80 bg-zinc-950/40 backdrop-blur-xl px-6 py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="w-10 h-10 bg-gradient-to-tr from-purple-500 to-red-500 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/10 ring-1 ring-purple-400/20">
            <Cpu className="w-5 h-5 text-white" />
          </Link>
          <div>
            <h1 className="text-md font-bold tracking-tight text-zinc-100 flex items-center gap-2">
              Fastly Cloud Console
              {isDemo && (
                <span className="text-[9px] bg-purple-950 border border-purple-800 text-purple-300 font-semibold px-2 py-0.5 rounded-full">
                  DEMO MODE
                </span>
              )}
            </h1>
            <p className="text-[10px] text-zinc-505 text-zinc-500 font-medium">Connected Account: {customerName}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-xs text-emerald-400 bg-emerald-950/30 px-3 py-1 border border-emerald-900/40 rounded-full flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 dot-glow-emerald animate-ping" />
            Edge Gate Active
          </span>
          <button
            onClick={handleLogout}
            className="text-xs text-zinc-550 hover:text-zinc-300 flex items-center gap-1.5 transition cursor-pointer bg-zinc-900/40 border border-zinc-800/80 px-3 py-1.5 rounded-lg"
          >
            <LogOut className="w-3.5 h-3.5" />
            로그아웃
          </button>
        </div>
      </header>

      {/* Main Content Layout with Sidebar */}
      <div className="flex flex-1 relative z-10">
        {/* Sidebar Nav */}
        <aside className="w-64 border-r border-zinc-900/80 bg-zinc-950/20 p-4 space-y-1.5 hidden md:block">
          <div className="text-[10px] font-bold text-zinc-600 px-3 uppercase tracking-wider mb-3">Fastly Core Products</div>
          
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-sm flex items-center gap-3 transition cursor-pointer border ${
                  isActive
                    ? "bg-purple-950/30 border-purple-800/40 text-purple-300 font-bold pulse-border-active"
                    : "text-zinc-400 border-transparent hover:bg-zinc-900/40 hover:text-zinc-200"
                }`}
              >
                <Icon className="w-4.5 h-4.5" />
                {item.label}
              </Link>
            );
          })}
        </aside>

        {/* Content Panel */}
        <section className="flex-1 p-6 md:p-8 overflow-y-auto max-w-7xl mx-auto w-full">
          {children}
        </section>
      </div>
    </div>
  );
}
