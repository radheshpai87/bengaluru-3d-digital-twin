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
  Copy,
  Check,
  KeyRound,
  LogOut,
  Compass
} from "lucide-react";
import { useAuth, DEMO_ACCOUNTS, UserProfile } from "@/context/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { user, token, isAuthenticated, login, signup, logout } = useAuth();

  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserProfile["role"]>("Architect");
  const [organization, setOrganization] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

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
          setError(res.error || "Login failed");
        } else {
          router.push("/map");
        }
      } else {
        const res = await signup(name, email, password, role, organization);
        if (!res.success) {
          setError(res.error || "Signup failed");
        } else {
          router.push("/map");
        }
      }
    } catch {
      setError("Authentication failed. Please check credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (demo: typeof DEMO_ACCOUNTS[0]) => {
    setEmail(demo.email);
    setPassword("naksha2026");
    setLoading(true);
    try {
      await login(demo.email, "naksha2026");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyToken = () => {
    if (!token) return;
    navigator.clipboard.writeText(token);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  return (
    <div className="min-h-screen w-full bg-[#0d0d10] text-zinc-100 flex flex-col justify-between selection:bg-amber-500 selection:text-zinc-950 font-sans">
      {/* Top Navigation */}
      <header className="px-6 py-4 border-b border-zinc-800/80 flex items-center justify-between bg-[#121216]/60 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-105 transition">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-zinc-950 fill-none stroke-current stroke-2">
              <path d="M3 21h18M3 7v14M21 7v14M7 7V3h10v4M7 7h10" />
            </svg>
          </div>
          <div>
            <div className="flex items-baseline gap-1">
              <span className="font-extrabold text-white text-lg tracking-tight">naksha</span>
              <span className="font-light text-amber-400 text-lg tracking-tight">3D</span>
            </div>
            <p className="text-[10px] text-zinc-400 font-medium">Bengaluru Spatial Twin &middot; Cesium Engine</p>
          </div>
        </Link>

        <Link
          href="/map"
          className="text-xs text-zinc-400 hover:text-white flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-zinc-800 transition"
        >
          <Compass className="w-3.5 h-3.5 text-amber-400" />
          <span>Launch 3D Map</span>
        </Link>
      </header>

      {/* Main Authentication Card */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#141418] border border-zinc-800 rounded-3xl shadow-2xl p-6 sm:p-8 space-y-6">
          {/* Header */}
          <div className="text-center space-y-1.5">
            <h1 className="text-xl font-bold text-white tracking-tight">
              {isAuthenticated ? "Authenticated Session" : tab === "signin" ? "Sign In to Naksha 3D" : "Create Studio Account"}
            </h1>
            <p className="text-xs text-zinc-400">
              {isAuthenticated
                ? "Signed in with JSON Web Token (JWT) credentials"
                : "Enter credentials to access Bengaluru urban twin intelligence"}
            </p>
          </div>

          {/* Already Authenticated View */}
          {isAuthenticated && user ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-zinc-900/90 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-zinc-950 font-extrabold text-sm shadow-md">
                      {user.name.charAt(0)}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">{user.name}</div>
                      <div className="text-xs text-zinc-400 font-mono">{user.email}</div>
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-semibold border border-amber-500/30">
                    {user.role}
                  </span>
                </div>

                {user.organization && (
                  <div className="text-xs text-zinc-400 flex items-center gap-1.5 pt-1 border-t border-zinc-800/80">
                    <Building2 className="w-3.5 h-3.5 text-zinc-500" />
                    <span>{user.organization}</span>
                  </div>
                )}
              </div>

              {/* JWT Token Display */}
              {token && (
                <div className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800 space-y-1.5 font-mono text-[11px]">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="flex items-center gap-1 text-emerald-400 font-semibold text-[10px]">
                      <KeyRound className="w-3 h-3" />
                      JWT Verified (HS256)
                    </span>
                    <button
                      onClick={handleCopyToken}
                      className="text-zinc-400 hover:text-white flex items-center gap-1 text-[10px] transition cursor-pointer"
                    >
                      {copiedToken ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy Token</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="p-2 rounded bg-zinc-900 border border-zinc-800/60 text-zinc-300 break-all select-all text-[10px]">
                    {token.substring(0, 80)}...
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-2">
                <Link
                  href="/map"
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/20 transition cursor-pointer"
                >
                  <span>Launch Cesium 3D Twin</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <button
                  onClick={logout}
                  className="p-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs border border-zinc-700 transition cursor-pointer"
                  title="Sign out of current session"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Tab Selector */}
              <div className="grid grid-cols-2 p-1 bg-[#1a1a1f] rounded-xl border border-zinc-800/80 text-xs font-semibold">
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
                <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {tab === "signup" && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-zinc-300 block">Full Name</label>
                      <div className="relative">
                        <User className="w-3.5 h-3.5 absolute left-3 top-3 text-zinc-500" />
                        <input
                          type="text"
                          placeholder="Arun Sharma"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full bg-[#18181c] border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-amber-500/60"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-zinc-300 block">Professional Role</label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value as any)}
                        className="w-full bg-[#18181c] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500/60"
                      >
                        <option value="Architect">Architect</option>
                        <option value="Urban Planner">Urban Planner</option>
                        <option value="Developer">Property Developer</option>
                        <option value="Citizen">Citizen / Researcher</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-zinc-300 block">Organization / Practice (Optional)</label>
                      <div className="relative">
                        <Building2 className="w-3.5 h-3.5 absolute left-3 top-3 text-zinc-500" />
                        <input
                          type="text"
                          placeholder="Studio Naksha Bengaluru"
                          value={organization}
                          onChange={(e) => setOrganization(e.target.value)}
                          className="w-full bg-[#18181c] border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-amber-500/60"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-300 block">Email Address</label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 absolute left-3 top-3 text-zinc-500" />
                    <input
                      type="email"
                      placeholder="architect@naksha.ai"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full bg-[#18181c] border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-amber-500/60"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-300 block">Password</label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 absolute left-3 top-3 text-zinc-500" />
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full bg-[#18181c] border border-zinc-800 rounded-xl pl-9 pr-9 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-amber-500/60"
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
                    <span>Authenticating JWT...</span>
                  ) : (
                    <>
                      <span>{tab === "signin" ? "Sign In with JWT" : "Create Account & Issue JWT"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>

              {/* Quick Demo Accounts */}
              <div className="pt-2 border-t border-zinc-800/80 space-y-2">
                <div className="text-[10px] font-semibold tracking-wider uppercase text-zinc-500 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>One-Click Demo Profiles (Pre-seeded JWTs)</span>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {DEMO_ACCOUNTS.map((demo) => (
                    <button
                      key={demo.email}
                      type="button"
                      onClick={() => handleQuickDemo(demo)}
                      className="w-full text-left p-2 rounded-xl bg-[#18181c] hover:bg-zinc-800/90 border border-zinc-800 hover:border-amber-500/30 transition flex items-center justify-between group cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        <div>
                          <div className="text-xs font-semibold text-zinc-200 group-hover:text-amber-400 transition">
                            {demo.name}
                          </div>
                          <div className="text-[10px] text-zinc-500 font-mono">{demo.email}</div>
                        </div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-400 group-hover:text-amber-300 font-medium border border-zinc-800">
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

      {/* Footer */}
      <footer className="p-4 text-center text-xs text-zinc-500 border-t border-zinc-800/80">
        <p>Naksha 3D Bengaluru Spatial Intelligence &copy; 2026 &middot; Protected with HS256 JWT Authentication</p>
      </footer>
    </div>
  );
}
