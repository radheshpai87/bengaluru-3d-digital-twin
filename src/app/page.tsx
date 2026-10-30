"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Compass,
  ArrowRight,
  Layers,
  Building2,
  ShieldCheck,
  Cpu,
  Sparkles,
  CheckCircle2,
  MapPin,
  FileCode,
  Zap,
  Ruler,
  Lock
} from "lucide-react";

export default function LandingPage() {
  const [activeFeatureTab, setActiveFeatureTab] = useState<"twin" | "regulations" | "exploded" | "export">("twin");

  return (
    <div className="min-h-screen w-full bg-[#08090d] text-zinc-100 font-sans selection:bg-amber-500 selection:text-zinc-950 flex flex-col justify-between overflow-x-hidden relative">
      {/* Background Subtle Gradient & Grid lines */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[550px] bg-gradient-to-b from-amber-500/10 via-orange-500/5 to-transparent blur-[140px] opacity-70" />
        <div className="absolute top-[600px] -left-40 w-[600px] h-[600px] bg-indigo-500/5 blur-[160px] opacity-40" />
        <div className="absolute top-[1200px] -right-40 w-[600px] h-[600px] bg-emerald-500/5 blur-[160px] opacity-40" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "64px 64px"
          }}
        />
      </div>

      {/* Top Floating Glass Header */}
      <header className="sticky top-0 z-50 w-full px-6 py-4 border-b border-white/5 bg-[#08090d]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-105 transition">
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-zinc-950 fill-none stroke-current stroke-2">
                <path d="M3 21h18M3 7v14M21 7v14M7 7V3h10v4M7 7h10" />
                <path d="M7 11h2M7 15h2M15 11h2M15 15h2" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base tracking-tight text-white group-hover:text-amber-400 transition">
                  NAKSHA 3D
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20 font-bold">
                  BENGALURU
                </span>
              </div>
              <p className="text-[10px] text-zinc-400 tracking-wider uppercase font-mono">
                Urban Digital Twin &middot; Hackathon R3
              </p>
            </div>
          </Link>

          {/* Center Links */}
          <nav className="hidden md:flex items-center gap-8 text-xs font-medium text-zinc-400">
            <a href="#overview" className="hover:text-white transition">
              Digital Twin
            </a>
            <a href="#regulations" className="hover:text-white transition">
              BBMP Bye-Laws
            </a>
            <a href="#exploded" className="hover:text-white transition">
              27 Tiers
            </a>
            <a href="#workflow" className="hover:text-white transition">
              Workflow
            </a>
            <a href="#cad-bim" className="hover:text-white transition">
              CAD / BIM
            </a>
          </nav>

          {/* Action CTAs */}
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/5 border border-white/5 transition flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5 text-zinc-400" />
              <span>Portal Sign In</span>
            </Link>

            <Link
              href="/map"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition hover:scale-[1.02] cursor-pointer"
            >
              <span>Launch 3D Twin</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 flex-1">
        <section className="max-w-7xl mx-auto px-6 pt-16 pb-20 sm:pt-24 sm:pb-28 text-center flex flex-col items-center">
          {/* Badge Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/10 backdrop-blur-md mb-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-xs font-mono font-medium text-zinc-300">
              Next-Gen Autonomous Urban Geospatial Intelligence
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          </div>

          {/* Main Title */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white max-w-5xl leading-[1.1] mb-6">
            Bengaluru’s 3D Urban Digital Twin &amp;{" "}
            <span className="bg-gradient-to-r from-amber-400 via-orange-400 to-amber-200 bg-clip-text text-transparent">
              Spatial Planning Engine
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg text-zinc-400 max-w-3xl leading-relaxed mb-10 font-normal">
            Synthesizing photogrammetric terrain, municipal cadastral parcels, BBMP building bye-laws,
            environmental lake buffers, and a 27-tier ArchiMap exploded diagram stack into instantaneous spatial decisions.
          </p>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-4 mb-16">
            <Link
              href="/map"
              className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 font-extrabold text-sm flex items-center gap-2 shadow-xl shadow-amber-500/25 transition hover:scale-[1.03] cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>Launch 3D Digital Twin</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </Link>

            <Link
              href="/map?mode=explode"
              className="px-6 py-3.5 rounded-2xl bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 hover:text-white font-bold text-sm border border-white/10 shadow-xl transition flex items-center gap-2 hover:border-amber-500/40 cursor-pointer"
            >
              <Layers className="w-4 h-4 text-amber-400" />
              <span>Exploded View Studio (27 Tiers)</span>
            </Link>

            <Link
              href="/login"
              className="px-5 py-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] text-zinc-400 hover:text-white font-semibold text-sm border border-white/5 transition"
            >
              <span>Demo Login Credentials</span>
            </Link>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 w-full max-w-4xl p-2 rounded-2xl bg-[#0f1016]/80 border border-white/5 backdrop-blur-md shadow-2xl">
            <div className="p-3 text-center">
              <div className="text-xl sm:text-2xl font-black text-white font-mono">198</div>
              <div className="text-[11px] text-zinc-400 uppercase tracking-wider font-mono">BBMP Wards</div>
            </div>
            <div className="p-3 text-center border-l border-white/5">
              <div className="text-xl sm:text-2xl font-black text-amber-400 font-mono">75m</div>
              <div className="text-[11px] text-zinc-400 uppercase tracking-wider font-mono">Lake Buffers</div>
            </div>
            <div className="p-3 text-center border-l border-white/5">
              <div className="text-xl sm:text-2xl font-black text-emerald-400 font-mono">27</div>
              <div className="text-[11px] text-zinc-400 uppercase tracking-wider font-mono">Diagram Plates</div>
            </div>
            <div className="p-3 text-center border-l border-white/5">
              <div className="text-xl sm:text-2xl font-black text-sky-400 font-mono">60 FPS</div>
              <div className="text-[11px] text-zinc-400 uppercase tracking-wider font-mono">WebGL Engine</div>
            </div>
            <div className="p-3 text-center border-l border-white/5 col-span-2 sm:col-span-1">
              <div className="text-xl sm:text-2xl font-black text-orange-400 font-mono">5 Formats</div>
              <div className="text-[11px] text-zinc-400 uppercase tracking-wider font-mono">CAD / BIM Export</div>
            </div>
          </div>
        </section>

        {/* Interactive Showcase Preview Section */}
        <section id="overview" className="max-w-6xl mx-auto px-6 py-12">
          <div className="rounded-3xl bg-[#0d0e14]/90 border border-white/10 shadow-2xl overflow-hidden backdrop-blur-2xl">
            {/* Header Tabs */}
            <div className="flex flex-wrap items-center justify-between border-b border-white/5 bg-zinc-950/60 p-4 gap-3">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-red-500/80" />
                <span className="w-3 h-3 rounded-full bg-amber-500/80" />
                <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
                <span className="ml-3 font-mono text-xs text-zinc-400">naksha-studio // interactive-showcase</span>
              </div>

              {/* Selector Tabs */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-900 border border-zinc-800 text-xs">
                <button
                  onClick={() => setActiveFeatureTab("twin")}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    activeFeatureTab === "twin"
                      ? "bg-amber-500 text-zinc-950 shadow"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  3D Digital Twin
                </button>
                <button
                  onClick={() => setActiveFeatureTab("regulations")}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    activeFeatureTab === "regulations"
                      ? "bg-amber-500 text-zinc-950 shadow"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  BBMP Bye-Laws
                </button>
                <button
                  onClick={() => setActiveFeatureTab("exploded")}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    activeFeatureTab === "exploded"
                      ? "bg-amber-500 text-zinc-950 shadow"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  27-Tier Exploded Stack
                </button>
                <button
                  onClick={() => setActiveFeatureTab("export")}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    activeFeatureTab === "export"
                      ? "bg-amber-500 text-zinc-950 shadow"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  CAD / BIM Export
                </button>
              </div>
            </div>

            {/* Tab Content Display */}
            <div className="p-6 sm:p-10">
              {activeFeatureTab === "twin" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-5 space-y-4 text-left">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20 text-xs font-mono font-bold">
                      <Cpu className="w-3.5 h-3.5" />
                      <span>CESIUM 3D PHOTOGRAMMETRY</span>
                    </div>
                    <h3 className="text-2xl font-bold text-white tracking-tight">
                      Bengaluru at 1:1 Scale
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Explore all 198 BBMP wards with millimeter terrain, elevated Namma Metro Purple &amp; Green viaducts,
                      hammerhead support piers, flyovers, arterial road networks, and 3D architectural building massing.
                    </p>
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>Interactive 2D / 3D camera tilt and smooth orbit controls</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>High-accuracy locality search: Bellandur, Whitefield, HSR &amp; Indiranagar</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>Instant base map switching (Urban Clay, Typology &amp; Satellite)</span>
                      </div>
                    </div>
                    <div className="pt-4">
                      <Link
                        href="/map"
                        className="inline-flex items-center gap-2 text-xs font-bold text-amber-400 hover:text-amber-300 transition"
                      >
                        <span>Open 3D Viewer Directly</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Preview Visual */}
                  <div className="lg:col-span-7 rounded-2xl bg-zinc-950 border border-white/10 p-4 relative overflow-hidden shadow-2xl">
                    <div className="aspect-video w-full rounded-xl bg-gradient-to-tr from-[#101420] to-[#181c2e] p-6 flex flex-col justify-between border border-white/5 relative">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-500/20">
                          ● LIVE 3D STREAMING
                        </span>
                        <span className="text-[11px] font-mono text-zinc-400">ALT 2,500m &middot; PITCH -45°</span>
                      </div>
                      <div className="space-y-2 my-auto text-left">
                        <div className="text-lg font-bold text-zinc-200">Koramangala &middot; BDA Sector Cluster</div>
                        <div className="flex flex-wrap gap-2">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                            14,200 Buildings Rendered
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                            28.4 km Namma Metro Viaducts
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                            Copernicus DEM Hypsometry
                          </span>
                        </div>
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 flex items-center justify-between">
                        <span>Lat 12.9352° N, Lon 77.6245° E</span>
                        <span className="text-amber-400 font-bold">60.2 FPS TURBO</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeFeatureTab === "regulations" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-5 space-y-4 text-left">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-mono font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>BBMP BYE-LAWS 2020 ENGINE</span>
                    </div>
                    <h3 className="text-2xl font-bold text-white tracking-tight">
                      Automated Municipal Due Diligence
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Select or draw any cadastral plot boundary to calculate exact Shoelace formula metric areas,
                      evaluate permissible Floor Area Ratio (FAR) by road width, and verify setbacks automatically.
                    </p>
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-amber-400" />
                        <span>Road width FAR caps: &lt;9m (1.75), 9–12m (2.00), &gt;12m (2.25)</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-amber-400" />
                        <span>NGT / Supreme Court 75m lake environmental buffer warning</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-amber-400" />
                        <span>50m primary stormwater drain (Rajakaluve) safety buffer</span>
                      </div>
                    </div>
                    <div className="pt-4">
                      <Link
                        href="/map"
                        className="inline-flex items-center gap-2 text-xs font-bold text-amber-400 hover:text-amber-300 transition"
                      >
                        <span>Test a Plot Calculation</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Preview Visual */}
                  <div className="lg:col-span-7 rounded-2xl bg-zinc-950 border border-white/10 p-5 text-left font-mono space-y-3">
                    <div className="flex items-center justify-between pb-3 border-b border-zinc-800 text-xs">
                      <span className="font-bold text-white">DUE DILIGENCE VERIFICATION MATRIX</span>
                      <span className="text-emerald-400 font-bold">STATUS: COMPLIANT</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                        <span className="text-zinc-500 text-[10px]">PARCEL FOOTPRINT</span>
                        <div className="text-sm font-bold text-white mt-1">2,400 sq ft (222.97 m²)</div>
                        <span className="text-[10px] text-zinc-400">Standard 40ft x 60ft Plot</span>
                      </div>
                      <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                        <span className="text-zinc-500 text-[10px]">ROAD FRONTAGE</span>
                        <div className="text-sm font-bold text-amber-400 mt-1">12.0m Width</div>
                        <span className="text-[10px] text-zinc-400">Permissible FAR: 2.00</span>
                      </div>
                      <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                        <span className="text-zinc-500 text-[10px]">LAKE BUFFER DISTANCE</span>
                        <div className="text-sm font-bold text-emerald-400 mt-1">340m (Safe &gt; 75m)</div>
                        <span className="text-[10px] text-zinc-400">Bellandur Lake Catchment</span>
                      </div>
                      <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                        <span className="text-zinc-500 text-[10px]">MAX BUILT-UP AREA</span>
                        <div className="text-sm font-bold text-white mt-1">4,800 sq ft (G+3)</div>
                        <span className="text-[10px] text-zinc-400">Ground Coverage: 65%</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeFeatureTab === "exploded" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-5 space-y-4 text-left">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-orange-500/10 text-orange-400 border border-orange-500/20 text-xs font-mono font-bold">
                      <Layers className="w-3.5 h-3.5" />
                      <span>ARCHIMAP 3D DIAGRAM STACK</span>
                    </div>
                    <h3 className="text-2xl font-bold text-white tracking-tight">
                      27-Tier Exploded View Studio
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Extract any circular site selection into a vertical stack of transparent circular plates.
                      Every building, tree, and contour sits at its exact geographic coordinate (&ldquo;Raise Up in Place&rdquo;)
                      with Swiss typography leader lines.
                    </p>
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-orange-400" />
                        <span>All 27 Planetary tiers: basic, building, green, traffic, sunpath, flood, slope</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-orange-400" />
                        <span>Swiss typography labels with +110m horizontal leader lines</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-orange-400" />
                        <span>Dynamic Stack Gap slider (40m–250m) &amp; smooth Collapse toggle</span>
                      </div>
                    </div>
                    <div className="pt-4">
                      <Link
                        href="/map?mode=explode"
                        className="inline-flex items-center gap-2 text-xs font-bold text-amber-400 hover:text-amber-300 transition"
                      >
                        <span>Open Exploded Studio</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Preview Visual */}
                  <div className="lg:col-span-7 rounded-2xl bg-zinc-950 border border-white/10 p-5 text-left font-mono space-y-2.5">
                    <div className="flex items-center justify-between pb-2 border-b border-zinc-800 text-xs">
                      <span className="font-bold text-white">VERTICAL DIAGRAM STACK (TOP 6 OF 27)</span>
                      <span className="text-amber-400 font-bold">GAP: 90m &middot; RAISE IN PLACE</span>
                    </div>
                    {[
                      { idx: 26, name: "SLOPE", desc: "Topographic slope gradient and terrain steepness", color: "#b45309" },
                      { idx: 24, name: "VEGETATION", desc: "Sentinel-2 NDVI canopy density index", color: "#16a34a" },
                      { idx: 21, name: "FLOOD", desc: "Stormwater drain inundation & risk zones", color: "#2563eb" },
                      { idx: 13, name: "SUNPATH", desc: "Solar daylight trajectory arc & azimuth angles", color: "#f97316" },
                      { idx: 8, name: "TRAFFIC", desc: "Elevated flyovers & Namma Metro viaducts", color: "#eab308" },
                      { idx: 1, name: "BUILDING", desc: "Monolithic architectural white clay 3D massing", color: "#94a3b8" }
                    ].map((tier) => (
                      <div
                        key={tier.idx}
                        className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] text-zinc-500 w-5">#{tier.idx}</span>
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: tier.color }} />
                          <span className="text-xs font-bold text-zinc-200">{tier.name}</span>
                        </div>
                        <span className="text-[10px] text-zinc-400 hidden sm:inline truncate max-w-[280px]">
                          {tier.desc}
                        </span>
                        <span className="text-[10px] text-amber-400 font-bold">&mdash;&mdash;●</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeFeatureTab === "export" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-5 space-y-4 text-left">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-mono font-bold">
                      <FileCode className="w-3.5 h-3.5" />
                      <span>UNIVERSAL CAD / BIM EXPORT</span>
                    </div>
                    <h3 className="text-2xl font-bold text-white tracking-tight">
                      Ready for AutoCAD, Revit &amp; Rhino
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Download clean 3D geometry and cadastral drawings in industry-standard formats.
                      Every exported file contains exact metric dimensions and layers.
                    </p>
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>AutoCAD DXF (.dxf) with solid 3DFACE wall quads</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>Wavefront OBJ (.obj + .mtl) for Blender, 3ds Max &amp; Unreal</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>3D Printable STL (.stl) &amp; SketchUp COLLADA (.dae)</span>
                      </div>
                    </div>
                    <div className="pt-4">
                      <Link
                        href="/map"
                        className="inline-flex items-center gap-2 text-xs font-bold text-amber-400 hover:text-amber-300 transition"
                      >
                        <span>Export a 3D Site</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Preview Visual */}
                  <div className="lg:col-span-7 rounded-2xl bg-zinc-950 border border-white/10 p-5 text-left font-mono grid grid-cols-2 gap-3">
                    {[
                      { ext: ".DXF", name: "AutoCAD DXF R12", desc: "3DFACE extruded solids with layer tables" },
                      { ext: ".OBJ", name: "Wavefront OBJ", desc: "Geometric vertices & polygon face lists" },
                      { ext: ".DAE", name: "SketchUp COLLADA", desc: "COLLADA 1.4 schema with library geometries" },
                      { ext: ".STL", name: "Printable 3D Mesh", desc: "Solid stereolithography for architectural scale models" },
                      { ext: ".SVG", name: "Vector Cadastre", desc: "Clean 2D drawings for Illustrator & reports" },
                      { ext: ".JSON", name: "GeoJSON Boundary", desc: "WGS84 metric coordinates with BBMP metadata" }
                    ].map((fmt) => (
                      <div key={fmt.ext} className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-amber-400">{fmt.ext}</span>
                          <span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                            VERIFIED
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-zinc-200">{fmt.name}</div>
                        <div className="text-[10px] text-zinc-500 leading-snug">{fmt.desc}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 5-Step End-to-End Workflow Section */}
        <section id="workflow" className="max-w-7xl mx-auto px-6 py-20 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-xs font-mono text-zinc-400 mb-4">
            <span>5-STEP MUNICIPAL WORKFLOW</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-4">
            From Raw Cadastre to Instant Planning Decisions
          </h2>
          <p className="text-sm text-zinc-400 max-w-2xl mx-auto mb-14">
            How urban planners, architects, and real estate developers evaluate land development potential in seconds.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 text-left">
            {[
              {
                step: "01",
                title: "Locality Selection",
                desc: "Search key corridors like Bellandur, Whitefield, HSR Layout, or drop a pin anywhere in Bengaluru.",
                icon: MapPin,
                color: "text-amber-400"
              },
              {
                step: "02",
                title: "Parcel Measurement",
                desc: "Draw rectangular or irregular boundary corners. Shoelace algorithm calculates metric area & perimeter.",
                icon: Ruler,
                color: "text-emerald-400"
              },
              {
                step: "03",
                title: "Due Diligence",
                desc: "Evaluates road frontage FAR caps, front/rear/side setbacks, and 75m lake / 50m SWD buffers.",
                icon: ShieldCheck,
                color: "text-sky-400"
              },
              {
                step: "04",
                title: "27-Tier Exploded Stack",
                desc: "Inspect the site extracted into stacked circular plates with exact vertical alignment & Swiss labels.",
                icon: Layers,
                color: "text-orange-400"
              },
              {
                step: "05",
                title: "CAD / BIM Export",
                desc: "Export 3D massing and cadastral drawings in DXF, OBJ, STL, and DAE for immediate design workflows.",
                icon: FileCode,
                color: "text-indigo-400"
              }
            ].map((st) => (
              <div
                key={st.step}
                className="p-5 rounded-2xl bg-[#0d0e14]/80 border border-white/5 hover:border-white/15 transition relative flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-xs font-bold text-zinc-500">{st.step}</span>
                    <st.icon className={`w-4 h-4 ${st.color} group-hover:scale-110 transition`} />
                  </div>
                  <h3 className="text-sm font-bold text-white mb-2">{st.title}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">{st.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Core Capabilities Grid */}
        <section id="regulations" className="max-w-7xl mx-auto px-6 py-16">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-3xl font-extrabold text-white tracking-tight mb-3">
              Engineered for Precision &amp; Speed
            </h2>
            <p className="text-sm text-zinc-400">
              Naksha 3D combines client-side WebGL acceleration with rigorous municipal bye-law algorithms.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-[#0c0d12]/90 border border-white/5 space-y-3 text-left">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Sub-Millisecond Geodesics</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Calculates Shoelace area and geodesic boundary perimeters in under 0.3 ms with 0.003% error margin
                against WGS84 ellipsoidal geodesics.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#0c0d12]/90 border border-white/5 space-y-3 text-left">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">BBMP Bye-Laws 2020 Compliance</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Automated enforcement of permissible FAR caps based on road width (&lt;9m: 1.75, 9–12m: 2.00, &gt;12m: 2.25)
                and minimum required setbacks.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#0c0d12]/90 border border-white/5 space-y-3 text-left">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">NGT Environmental Safety</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Spatial buffer queries against Bengaluru&rsquo;s 800+ lakes (75m buffer) and primary rajakaluves
                (50m buffer) prevent illegal construction risks.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#0c0d12]/90 border border-white/5 space-y-3 text-left">
              <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Raise Up in Place 3D Stack</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Vertical geospatial diagram stack preserving 1:1 geographic (x, z) coordinates across all 27 layers
                directly above the selected site ground footprint.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#0c0d12]/90 border border-white/5 space-y-3 text-left">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                <FileCode className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Multi-Format CAD/BIM Exporters</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Export 3D building massing and cadastral plots directly into AutoCAD DXF with 3DFACE, Wavefront OBJ,
                3D STL, SVG, and SketchUp DAE.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#0c0d12]/90 border border-white/5 space-y-3 text-left">
              <div className="w-10 h-10 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Stateless HS256 JWT Security</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Cryptographically signed JWT sessions stored in HTTP-only SameSite cookies with role-based access
                for municipal planners, architects, and developers.
              </p>
            </div>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="max-w-5xl mx-auto px-6 py-20">
          <div className="rounded-3xl p-8 sm:p-14 text-center bg-gradient-to-b from-[#151622] to-[#0d0e14] border border-amber-500/20 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-1/2 translate-x-1/2 w-96 h-40 bg-amber-500/10 blur-[90px] pointer-events-none" />
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-4 relative z-10">
              Ready to Explore Bengaluru in 3D?
            </h2>
            <p className="text-sm text-zinc-400 max-w-xl mx-auto mb-8 relative z-10">
              Experience the digital twin directly in your browser. No bulky software or GIS installation required.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 relative z-10">
              <Link
                href="/map"
                className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 font-extrabold text-sm flex items-center gap-2 shadow-xl shadow-amber-500/30 transition hover:scale-[1.03] cursor-pointer"
              >
                <span>Launch 3D Digital Twin</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="px-6 py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-bold text-sm border border-white/10 transition"
              >
                <span>Planner Sign In</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Minimalist Footer */}
      <footer className="w-full border-t border-white/5 py-8 px-6 bg-[#06070a] text-zinc-500 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-zinc-200">NAKSHA 3D</span>
            <span>&middot;</span>
            <span>Bengaluru Urban Planning Digital Twin</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/map" className="hover:text-zinc-300 transition">
              3D Map
            </Link>
            <Link href="/map?mode=explode" className="hover:text-zinc-300 transition">
              Exploded Studio
            </Link>
            <Link href="/login" className="hover:text-zinc-300 transition">
              Portal Sign In
            </Link>
          </div>
          <p className="text-[11px] text-zinc-600 font-mono">
            Hackathon Prototype Round 3 &middot; Indicative Spatial Insights
          </p>
        </div>
      </footer>
    </div>
  );
}
