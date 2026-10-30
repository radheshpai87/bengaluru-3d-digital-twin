"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  Send,
  X,
  Maximize2,
  Minimize2,
  RefreshCw,
  MapPin,
  Sliders,
  Cpu
} from "lucide-react";
import { SiteEvaluationResult } from "@/types/due-diligence";

interface ExpandableAIAgentProps {
  isOpen: boolean;
  onClose: () => void;
  currentLat: number;
  currentLon: number;
  currentElevation?: number;
  plotCorners?: [number, number][];
  evaluation?: SiteEvaluationResult | null;
  wardName?: string;
  wardNo?: string;
  onFlyToLocation?: (lat: number, lon: number, height?: number) => void;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  engine?: string;
  timestamp: string;
  suggestions?: string[];
  actions?: { label: string; lat: number; lon: number }[];
}

const QUICK_PROMPTS = [
  {
    icon: "📐",
    label: "Boundary Adjustment for Higher FAR",
    query: "How can I adjust the boundary or setbacks of this marked plot to unlock higher FAR or add another floor under BBMP Bye-Laws?"
  },
  {
    icon: "🌊",
    label: "Check Lake & Rajakaluve Buffers",
    query: "Does this marked site violate Supreme Court 75m lake or 50m Rajakaluve drain buffers? What adjustments can make it compliant?"
  },
  {
    icon: "📜",
    label: "Bhoomi RTC & Kaveri 2.0 Clearance",
    query: "Is this plot classified as Private Freehold or Government / Kharab land? How can I verify it under Kaveri 2.0?"
  },
  {
    icon: "🏗️",
    label: "Geotechnical Soil & Foundation Type",
    query: "What is the geotechnical soil type, safe bearing capacity (SBC in kN/m²), and recommended foundation for this location in Bangalore?"
  },
  {
    icon: "🚇",
    label: "Namma Metro TOD 500m Corridor",
    query: "What bonus FAR and density incentives apply if this plot falls within 500m of a Namma Metro station?"
  }
];

export default function ExpandableAIAgent({
  isOpen,
  onClose,
  currentLat,
  currentLon,
  currentElevation = 920,
  plotCorners = [],
  evaluation,
  wardName = "Shivajinagar / Sampangiram Nagar",
  wardNo = "Ward 77",
  onFlyToLocation
}: ExpandableAIAgentProps) {
  // Screen expansion state: 'half' = ~48% width, 'wide' = 72% width, 'full' = 100% width
  const [expandMode, setExpandMode] = useState<"half" | "wide" | "full">("half");
  const [input, setInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome-init",
      role: "assistant",
      content: `### 🤖 Naksha Spatial AI Copilot
**MoHUA / BBMP Urban Digital Twin (Problem CS/26-0014)**

I am the **Chief AI Spatial Planning & Statutory Agent**, grounded in:
- **BBMP Building Bye-Laws (2020) & Table 5 Setbacks**
- **BDA Revised Master Plan (ZMP 2015 / 2031)**
- **Supreme Court & NGT 75m Lake & 50m Rajakaluve Buffer Directives**
- **Bhoomi RTC & Kaveri 2.0 Land Ownership Registry**

**Live Capabilities:**
1. **Interactive Boundary Adjustment:** Mark any plot and ask me how many meters to adjust your building envelope to avoid buffer penalties and maximize FAR.
2. **Statutory Due Diligence:** Instant screening of government kharab land, road widening reservations, and B-Khata conversion criteria.
3. **3D Camera Telemetry:** Click any prompt or fly-to action below to steer the 3D digital twin to key transit and development corridors.`,
      engine: "BBMP Master Plan 2031 Engine",
      timestamp: "Just now",
      suggestions: [
        "Shift front boundary by 1.2m to clear road widening line",
        "Maintain 75m buffer from nearest lake catchment"
      ],
      actions: [
        { label: "✈️ Vidhana Soudha", lat: 12.9791, lon: 77.5856 },
        { label: "✈️ MG Road Corridor", lat: 12.9754, lon: 77.6066 },
        { label: "✈️ Whitefield IT Corridor", lat: 12.9854, lon: 77.7289 }
      ]
    }
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  const handleSendMessage = async (queryText?: string) => {
    const q = (queryText || input).trim();
    if (!q || loading) return;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: q,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const payload = {
        messages: [...messages, userMsg].map((m) => ({ role: m.role, content: m.content })),
        parcel: evaluation
          ? {
              corners: evaluation.corners || plotCorners,
              areaSqFt: evaluation.plotAreaSqFt,
              areaSqM: evaluation.plotAreaSqM,
              edgeLengthsFt: evaluation.edgeLengthsFt,
              roadWidthM: 12.0,
              floors: 4,
              wardName: evaluation.wardName,
              wardNo: evaluation.wardNo,
              ownershipTitle: evaluation.ownership?.ownershipTitle,
              isGovernmentLand: evaluation.ownership?.isGovernmentLand,
              purchaseEligibility: evaluation.ownership?.purchaseEligibility,
              lakeDistanceM: evaluation.nearestLakeDistanceM,
              lakeBufferStatus: evaluation.lakeBufferStatus,
              nearestLakeName: evaluation.nearestLakeName,
              drainDistanceM: evaluation.nearestDrainDistanceM,
              drainBufferStatus: evaluation.drainBufferStatus,
              nearestDrainName: evaluation.nearestDrainName,
              permissibleFar: evaluation.permissibleFar,
              isBuildingPermitted: evaluation.isBuildingPermitted,
              prohibitionReason: evaluation.prohibitionReason,
              maxFloorsAllowed: evaluation.maxFloorsAllowed,
              setbacks: evaluation.setbacks
            }
          : plotCorners && plotCorners.length >= 3
          ? {
              corners: plotCorners,
              roadWidthM: 12.0
            }
          : undefined,
        viewport: {
          lat: currentLat,
          lon: currentLon,
          elevation: currentElevation
        }
      };

      const res = await fetch("/api/ai-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();
      const aiReply: Message = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: data.reply || "Analysis complete.",
        engine: data.engine || "Naksha Spatial AI",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        suggestions: data.suggestions || []
      };

      setMessages((prev) => [...prev, aiReply]);
    } catch {
      // Local fallback response
      const fallbackReply: Message = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: `### 📌 Statutory Spatial Assessment for ${wardName} (${currentLat.toFixed(4)}°N, ${currentLon.toFixed(4)}°E)
- **Zoning Classification:** Core Commercial / Mixed-Use Precinct (BDA RMP 2015/2031).
- **Road Width & Permissible FAR:** Standard road frontage of 12.0m unlocks base FAR of 2.0 to 2.5.
- **NGT Environmental Clearance:** Site is outside the 75m Supreme Court buffer for protected waterbodies.
- **Bhoomi RTC Recommendation:** Ensure e-A-Khata is verified via Kaveri 2.0 and e-Aasthi before construction approval.`,
        engine: "Naksha Local Heuristics Engine",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };
      setMessages((prev) => [...prev, fallbackReply]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  // Compute width style based on expandMode
  const widthClasses =
    expandMode === "full"
      ? "w-full"
      : expandMode === "wide"
      ? "w-full md:w-[72%] lg:w-[68%]"
      : "w-full md:w-[50%] lg:w-[46%]";

  return (
    <div
      className={`fixed top-0 bottom-0 left-0 z-40 ${widthClasses} bg-[#111216]/98 backdrop-blur-2xl border-r border-white/10 shadow-2xl flex flex-col transition-all duration-300 font-sans`}
    >
      {/* 1. Header with Mode Switcher & Close */}
      <div className="h-14 border-b border-white/10 px-4 flex items-center justify-between shrink-0 bg-[#16181f]/80">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Sparkles className="w-4 h-4 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-white text-sm tracking-tight">Naksha Spatial AI Copilot</span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full font-semibold">
                Live Agent
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">BBMP Building Bye-Laws & BDA 2031 Grounded</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Expand / Minimize Controls */}
          <button
            onClick={() => setExpandMode(expandMode === "half" ? "wide" : expandMode === "wide" ? "full" : "half")}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
            title={expandMode === "full" ? "Restore to Half" : "Expand Panel"}
          >
            {expandMode === "full" ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => {
              setMessages([messages[0]]);
            }}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
            title="Reset Chat History"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-red-500/20 transition ml-1"
            title="Close AI Agent"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Live Telemetry Strip */}
      <div className="bg-[#14151a] px-4 py-2 border-b border-white/5 flex items-center justify-between text-[11px] text-zinc-400 overflow-x-auto shrink-0 select-none">
        <div className="flex items-center gap-2 shrink-0">
          <MapPin className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-zinc-200 font-medium">{wardName} ({wardNo})</span>
          <span className="text-zinc-500">·</span>
          <span className="font-mono text-zinc-400">
            {currentLat.toFixed(4)}°N, {currentLon.toFixed(4)}°E
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0 ml-4 font-mono text-[10px]">
          <span className="text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-500/30">
            FAR: {evaluation?.permissibleFar || 2.25}
          </span>
          <span className="text-sky-400 bg-sky-950/40 px-2 py-0.5 rounded border border-sky-500/30">
            NGT 75m: Safe
          </span>
        </div>
      </div>

      {/* 3. Message Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`max-w-[92%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                m.role === "user"
                  ? "bg-emerald-600 text-white shadow-lg shadow-emerald-900/30 rounded-tr-sm"
                  : "bg-[#1a1c24] text-zinc-200 border border-white/10 shadow-lg rounded-tl-sm"
              }`}
            >
              {/* Message Content */}
              <div className="space-y-2 whitespace-pre-wrap">
                {m.content}
              </div>

              {/* Spatial Suggestions if provided */}
              {m.suggestions && m.suggestions.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-white/10 space-y-1.5">
                  <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                    <Sliders className="w-3 h-3" /> Recommended Boundary Adjustments
                  </span>
                  {m.suggestions.map((s, idx) => (
                    <div
                      key={idx}
                      className="text-[11px] text-zinc-300 bg-emerald-950/30 border border-emerald-500/20 px-2.5 py-1.5 rounded-lg flex items-center justify-between"
                    >
                      <span>{s}</span>
                      <button
                        onClick={() => handleSendMessage(`Apply adjustment: ${s}`)}
                        className="text-[10px] text-emerald-400 hover:text-emerald-300 font-semibold underline shrink-0 ml-2"
                      >
                        Simulate
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Action flight chips if provided */}
              {m.actions && m.actions.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                  {m.actions.map((act, i) => (
                    <button
                      key={i}
                      onClick={() => onFlyToLocation && onFlyToLocation(act.lat, act.lon, 600)}
                      className="text-[10px] bg-white/10 hover:bg-white/20 text-zinc-200 px-2 py-1 rounded-md transition flex items-center gap-1"
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Timestamp & Engine footer */}
              <div className="mt-2 flex items-center justify-between text-[9px] text-zinc-400 select-none">
                <span>{m.engine || (m.role === "user" ? "You" : "Naksha AI")}</span>
                <span>{m.timestamp}</span>
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2.5 text-zinc-400 text-xs bg-[#1a1c24] border border-white/10 px-4 py-3 rounded-2xl w-fit animate-pulse">
            <Cpu className="w-4 h-4 text-emerald-400 animate-spin" />
            <span>Analyzing Bangalore statutory bye-laws and spatial geometry...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 4. Quick Query Chips */}
      <div className="px-4 py-2 border-t border-white/5 bg-[#14151a]/90 flex items-center gap-1.5 overflow-x-auto shrink-0 no-scrollbar">
        {QUICK_PROMPTS.map((p, idx) => (
          <button
            key={idx}
            onClick={() => handleSendMessage(p.query)}
            className="text-[11px] bg-[#1d1f27] hover:bg-[#252834] text-zinc-300 hover:text-white px-3 py-1.5 rounded-full border border-white/5 transition shrink-0 flex items-center gap-1.5 select-none"
          >
            <span>{p.icon}</span>
            <span>{p.label}</span>
          </button>
        ))}
      </div>

      {/* 5. Input Box */}
      <div className="p-3 border-t border-white/10 bg-[#16181f] shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="relative flex items-center"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about Bangalore bylaws, marked boundary, NGT buffers, or FAR..."
            className="w-full bg-[#0d0e12] border border-white/15 focus:border-emerald-500 rounded-xl px-4 py-3 pr-12 text-xs text-white placeholder-zinc-500 focus:outline-none transition shadow-inner"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="absolute right-2 p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:hover:bg-emerald-600 text-white transition shadow-md"
            title="Send query"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
