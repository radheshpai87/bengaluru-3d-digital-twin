"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Lock,
  Mail,
  User,
  Building2,
  ArrowRight,
  Eye,
  EyeOff,
  Sparkles,
  LogOut,
  Compass,
  ShieldCheck
} from "lucide-react";
import { useAuth, DEMO_ACCOUNTS, UserProfile } from "@/context/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { user, isAuthenticated, login, signup, logout } = useAuth();

  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserProfile["role"]>("Architect");
  const [organization, setOrganization] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email || !email.includes("@")) {
      setError("Please enter a valid email address");
      return;
    }
    if (!password || password.length < 4) {
      setError("Password must be at least 4 characters");
      return;
    }

    setLoading(true);
    try {
      if (tab === "signin") {
        const res = await login(email, password);
        if (!res.success) {
          setError(res.error || "Invalid credentials");
        } else {
          router.push("/map");
        }
      } else {
        const res = await signup(name, email, password, role, organization);
        if (!res.success) {
          setError(res.error || "Failed to create account");
        } else {
          router.push("/map");
        }
      }
    } catch {
      setError("Authentication failed. Please check network connection.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (demo: typeof DEMO_ACCOUNTS[0]) => {
    setEmail(demo.email);
    setPassword("naksha2026");
    setLoading(true);
    try {
      const res = await login(demo.email, "naksha2026");
      if (res.success) {
        router.push("/map");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#0a0b10] text-zinc-100 flex flex-col justify-between selection:bg-amber-500 selection:text-zinc-950 font-sans">
      {/* Top Navigation */}
      <header className="px-6 py-4 border-b border-white/5 flex items-center justify-between bg-[#0a0b10]/80 backdrop-blur-xl">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-105 transition">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-zinc-950 fill-none stroke-current stroke-2">
              <path d="M3 21h18M3 7v14M21 7v14M7 7V3h10v4M7 7h10" />
            </svg>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-extrabold text-white text-base tracking-tight">NAKSHA 3D</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                PORTAL
              </span>
            </div>
            <p className="text-[10px] text-zinc-400">Bengaluru Urban Planning Digital Twin</p>
          </div>
        </Link>

        <Link
          href="/map"
          className="text-xs text-zinc-400 hover:text-white flex items-center gap-1.5 px-3 py-1.5 rounded-xl hover:bg-white/5 border border-white/5 transition"
        >
          <Compass className="w-3.5 h-3.5 text-amber-400" />
          <span>Launch 3D Map</span>
        </Link>
      </header>

      {/* Main Authentication Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-[#111218] border border-white/10 rounded-3xl shadow-2xl p-6 sm:p-8 space-y-6 relative overflow-hidden backdrop-blur-2xl">
          {/* Subtle Ambient Background Glow */}
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-amber-500/10 blur-[60px] pointer-events-none" />

          {/* Already Authenticated View */}
          {isAuthenticated && user ? (
            <div className="space-y-6">
              <div className="text-center space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-medium mb-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Authenticated Session Active</span>
                </div>
                <h1 className="text-xl font-bold text-white tracking-tight">Welcome Back</h1>
                <p className="text-xs text-zinc-400">You are signed in to Bengaluru Spatial Intelligence</p>
              </div>

              {/* Profile Card */}
              <div className="p-4 rounded-2xl bg-[#161720] border border-white/5 space-y-3 shadow-inner">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-zinc-950 font-black text-base shadow-md">
                      {user.name.charAt(0)}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">{user.name}</div>
                      <div className="text-xs text-zinc-400 font-mono">{user.email}</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-300 font-bold border border-amber-500/25">
                    {user.role}
                  </span>
                </div>

                {user.organization && (
                  <div className="text-xs text-zinc-400 flex items-center gap-2 pt-2 border-t border-white/5">
                    <Building2 className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    <span className="truncate">{user.organization}</span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-1">
                <Link
                  href="/map"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition hover:scale-[1.01] cursor-pointer"
                >
                  <span>Enter 3D Digital Twin</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>

                <button
                  onClick={logout}
                  className="w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white text-xs font-semibold border border-white/5 transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out of Current Session</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="text-center space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[11px] font-mono text-zinc-300 mb-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span>Municipal &amp; Planning Access</span>
                </div>
                <h1 className="text-xl font-bold text-white tracking-tight">
                  {tab === "signin" ? "Sign In to Naksha 3D" : "Create Planning Account"}
                </h1>
                <p className="text-xs text-zinc-400">
                  {tab === "signin"
                    ? "Enter your credentials to access Bengaluru spatial planning"
                    : "Register for municipal due diligence & 3D site massing"}
                </p>
              </div>

              {/* Tab Selector */}
              <div className="grid grid-cols-2 p-1 bg-[#161720] rounded-xl border border-white/5 text-xs font-semibold">
                <button
                  onClick={() => { setTab("signin"); setError(null); }}
                  className={`py-2 rounded-lg transition cursor-pointer ${
                    tab === "signin"
                      ? "bg-zinc-800 text-white shadow-sm font-bold"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Sign In
                </button>
                <button
                  onClick={() => { setTab("signup"); setError(null); }}
                  className={`py-2 rounded-lg transition cursor-pointer ${
                    tab === "signup"
                      ? "bg-zinc-800 text-white shadow-sm font-bold"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Create Account
                </button>
              </div>

              {/* Error Alert */}
              {error && (
                <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/30 text-red-200 text-xs flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {tab === "signup" && (
                  <>
                    <div className="space-y-1 text-left">
                      <label className="text-[11px] font-medium text-zinc-300">Full Name</label>
                      <div className="relative">
                        <User className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Arun Sharma"
                          className="w-full pl-9 pr-3 py-2 bg-[#161720] border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-left">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-zinc-300">Professional Role</label>
                        <select
                          value={role}
                          onChange={(e) => setRole(e.target.value as any)}
                          className="w-full px-2.5 py-2 bg-[#161720] border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                        >
                          <option value="Architect">Architect</option>
                          <option value="Urban Planner">Urban Planner</option>
                          <option value="Developer">Developer</option>
                          <option value="Citizen">Citizen</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-zinc-300">Organization</label>
                        <input
                          type="text"
                          value={organization}
                          onChange={(e) => setOrganization(e.target.value)}
                          placeholder="Studio / Agency"
                          className="w-full px-3 py-2 bg-[#161720] border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div className="space-y-1 text-left">
                  <label className="text-[11px] font-medium text-zinc-300">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="planner@bbmp.gov.in"
                      className="w-full pl-9 pr-3 py-2 bg-[#161720] border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="space-y-1 text-left">
                  <label className="text-[11px] font-medium text-zinc-300">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-9 py-2 bg-[#161720] border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-zinc-500 hover:text-zinc-300"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <span>Authenticating...</span>
                  ) : (
                    <>
                      <span>{tab === "signin" ? "Sign In to Studio" : "Create Account"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>

              {/* Quick Evaluator Accounts */}
              <div className="pt-2 border-t border-white/5 space-y-2 text-left">
                <div className="text-[10px] font-semibold tracking-wider uppercase text-zinc-500 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>One-Click Evaluator Accounts</span>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {DEMO_ACCOUNTS.map((demo) => (
                    <button
                      key={demo.email}
                      type="button"
                      onClick={() => handleQuickDemo(demo)}
                      className="w-full text-left p-2.5 rounded-xl bg-[#161720] hover:bg-zinc-800 border border-white/5 hover:border-amber-500/30 transition flex items-center justify-between group cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-zinc-200 group-hover:text-amber-400 transition truncate">
                            {demo.name}
                          </div>
                          <div className="text-[10px] text-zinc-500 truncate font-mono">{demo.email}</div>
                        </div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-400 group-hover:text-amber-300 font-medium border border-zinc-800 shrink-0">
                        {demo.role}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {/* Clean Footer */}
      <footer className="p-4 text-center text-xs text-zinc-500 border-t border-white/5">
        <p>Naksha 3D Bengaluru Spatial Intelligence &copy; 2026 &middot; Protected Enterprise Session</p>
      </footer>
    </div>
  );
}
