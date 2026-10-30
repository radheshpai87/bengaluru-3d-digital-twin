"use client";

import React, { useState } from "react";
import { X, Lock, Mail, User, Eye, EyeOff, Sparkles } from "lucide-react";
import { useAuth, DEMO_ACCOUNTS, UserProfile } from "@/context/AuthContext";

export default function AuthModal() {
  const { isAuthModalOpen, closeAuthModal, login, signup } = useAuth();
  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserProfile["role"]>("Architect");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isAuthModalOpen) return null;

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
        await login(email, password);
      } else {
        await signup(name, email, password, role);
      }
    } catch {
      setError("Authentication failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = (demo: typeof DEMO_ACCOUNTS[0]) => {
    setEmail(demo.email);
    setPassword("naksha2026");
    login(demo.email, "naksha2026");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-[#141418] border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden text-zinc-200">
        {/* Modal Header */}
        <div className="px-6 pt-6 pb-4 border-b border-zinc-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-md shadow-amber-500/20">
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-zinc-950 fill-none stroke-current stroke-2">
                <path d="M3 21h18M3 7v14M21 7v14M7 7V3h10v4M7 7h10" />
              </svg>
            </div>
            <div>
              <div className="flex items-baseline gap-1">
                <span className="font-extrabold text-white text-base tracking-tight">naksha</span>
                <span className="font-light text-amber-400 text-base tracking-tight">3D</span>
              </div>
              <p className="text-[10px] text-zinc-400">Bengaluru Urban Twin &middot; Spatial Studio</p>
            </div>
          </div>
          <button
            onClick={closeAuthModal}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 p-1 bg-[#1a1a1f] rounded-xl border border-zinc-800/80 text-xs font-semibold">
            <button
              onClick={() => { setTab("signin"); setError(null); }}
              className={`py-2 rounded-lg transition ${
                tab === "signin"
                  ? "bg-zinc-800 text-white shadow-sm font-bold"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => { setTab("signup"); setError(null); }}
              className={`py-2 rounded-lg transition ${
                tab === "signup"
                  ? "bg-zinc-800 text-white shadow-sm font-bold"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs">
              {error}
            </div>
          )}

          {tab === "signup" && (
            <>
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                  Full Name
                </label>
                <div className="relative flex items-center">
                  <User className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Arun Sharma"
                    className="w-full bg-[#18181c] border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                  Professional Role
                </label>
                <div className="grid grid-cols-3 gap-2 text-xs font-medium">
                  {(["Architect", "Urban Planner", "Developer"] as const).map((r) => (
                    <button
                      type="button"
                      key={r}
                      onClick={() => setRole(r)}
                      className={`py-2 px-1 rounded-lg border text-center transition ${
                        role === r
                          ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                          : "bg-[#18181c] border-zinc-800 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
              Work Email Address
            </label>
            <div className="relative flex items-center">
              <Mail className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@organization.com"
                className="w-full bg-[#18181c] border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
              Password
            </label>
            <div className="relative flex items-center">
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#18181c] border border-zinc-800 rounded-xl pl-9 pr-10 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 text-zinc-500 hover:text-zinc-300"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Primary Action Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 font-bold text-xs shadow-lg transition duration-150 cursor-pointer flex items-center justify-center gap-1.5"
          >
            {loading ? (
              <span>Authenticating...</span>
            ) : tab === "signin" ? (
              <span>Sign In to Naksha Studio &rarr;</span>
            ) : (
              <span>Create Spatial Account &rarr;</span>
            )}
          </button>
        </form>

        {/* Dedicated Auth Page Link */}
        <div className="px-6 py-2 bg-zinc-950/80 border-t border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400">
          <span className="font-mono text-[10px] text-emerald-400 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Verified Municipal Session
          </span>
          <a
            href="/login"
            className="text-amber-400 hover:text-amber-300 font-medium text-xs flex items-center gap-1"
          >
            <span>Dedicated Auth Page</span>
            <span>&rarr;</span>
          </a>
        </div>

        {/* 1-Click Demo Logins */}
        <div className="px-6 pb-6 pt-2 border-t border-zinc-800/80 bg-[#101014]">
          <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-zinc-400 mb-2.5">
            <Sparkles className="w-3 h-3 text-amber-400" />
            <span>Instant Demo Access (1-Click)</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => handleQuickDemo(acc)}
                className="p-2 rounded-xl bg-[#18181c] hover:bg-[#202026] border border-zinc-800/80 hover:border-zinc-700 text-left transition group"
              >
                <div className="text-[11px] font-bold text-white group-hover:text-amber-300 truncate">
                  {acc.name.split(" ")[0]}
                </div>
                <div className="text-[9px] text-zinc-400 truncate font-mono">
                  {acc.role}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
