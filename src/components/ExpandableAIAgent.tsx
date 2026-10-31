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
  Cpu,
  CheckCircle2,
  Navigation,
  Copy,
  Check,
  ShieldCheck,
  RotateCcw,
  Volume2,
  VolumeX,
  Download,
  Mic,
  MicOff
} from "lucide-react";
import { SiteEvaluationResult } from "@/types/due-diligence";
import type { MapAction } from "@/app/api/ai-chat/route";
import { AgentMessage, AgentToolCall, ToolResult } from "@/lib/naksha-tools";
import { runAgentTurn } from "@/lib/naksha-agent-client";
import { cleanText, redactSecrets } from "@/lib/ai-guards";
import AIResponseRenderer from "@/components/AIResponseRenderer";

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
  onFlyToLocation?: (lat: number, lon: number, height?: number, pitch?: number, heading?: number) => void;
  onToggleViewMode?: (mode: "2D" | "3D") => void;
  onSwitchBaseMap?: (style: any) => void;
  onUpdateBuildingConfig?: (cfg: any) => void;
  onStartDrawCustomPlot?: () => void;
  onSelectPresetPlot?: (widthFt: number, depthFt: number, name: string) => void;
  onToggleLayer?: (layer: string) => void;
  onExecuteTool?: (call: AgentToolCall) => Promise<ToolResult>;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  engine?: string;
  intent?: string;
  timestamp: string;
  suggestions?: string[];
  actions?: MapAction[];
  operations?: { name: string; ok: boolean; error?: string }[];
  snapshot?: {
    areaSqFt?: number;
    far?: number;
    roadWidthM?: number;
    lakeStatus?: string;
    drainStatus?: string;
    title?: string;
  };
}

const QUICK_PROMPTS = [
  {
    icon: "📍",
    label: "What Can You Do?",
    query: "Explain how you can answer questions, inspect a selected site, and create conceptual 3D blocks."
  },
  {
    icon: "🏙️",
    label: "Go to Whitefield ITPL",
    query: "Take me to Whitefield on the 3D map and tell me about the IT corridor and properties there."
  },
  {
    icon: "✈️",
    label: "Devanahalli Airport Hub",
    query: "Fly to Devanahalli Airport corridor and explain why it is a top investment zone."
  },
  {
    icon: "📐",
    label: "Explain FAR & Road Matrix",
    query: "Can you explain what FAR is and create a comparison table for road widths (6m, 9m, 12m, 18m) and permissible FAR in Bangalore?"
  },
  {
    icon: "🌊",
    label: "Check My Plot",
    query: "Evaluate my selected plot and explain the screening results, assumptions, and checks that need official verification."
  },
  {
    icon: "🛰️",
    label: "Switch to 3D",
    query: "Switch the map view to 3D mode with satellite imagery."
  }
];

export default function ExpandableAIAgent({
  isOpen,
  onClose,
  currentLat,
  currentLon,
  evaluation,
  wardName,
  wardNo,
  onFlyToLocation,
  onToggleViewMode,
  onSwitchBaseMap,
  onUpdateBuildingConfig,
  onStartDrawCustomPlot,
  onSelectPresetPlot,
  onToggleLayer,
  onExecuteTool
}: ExpandableAIAgentProps) {
  // Screen expansion state: 'half' = ~48% width, 'wide' = 72% width, 'full' = 100% width
  const [expandMode, setExpandMode] = useState<"half" | "wide" | "full">("half");
  const [input, setInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [progress, setProgress] = useState("Thinking…");
  const conversationRef = useRef<AgentMessage[]>([]);
  const busyRef = useRef(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState<boolean>(false);

  // Helper to dynamically generate context-aware 1-click action badges
  const generateContextActions = (query: string, reply: string): MapAction[] => {
    const text = (query + " " + reply).toLowerCase();
    const acts: MapAction[] = [];

    if (text.includes("whitefield")) {
      acts.push({ type: "fly_to", label: "📍 Fly to Whitefield ITPL", lat: 12.9854, lon: 77.7289, height: 1100 });
      acts.push({ type: "apply_massing", label: "🏢 Build 30×40 G+3 Block", widthFt: 30, depthFt: 40, floors: 4, roadWidthM: 12 });
    } else if (text.includes("indiranagar")) {
      acts.push({ type: "fly_to", label: "📍 Fly to Indiranagar 100ft", lat: 12.9719, lon: 77.6412, height: 1000 });
      acts.push({ type: "apply_massing", label: "🏢 Build 40×60 G+4 Block", widthFt: 40, depthFt: 60, floors: 5, roadWidthM: 18 });
    } else if (text.includes("devanahalli") || text.includes("airport")) {
      acts.push({ type: "fly_to", label: "📍 Fly to Devanahalli Hub", lat: 13.2483, lon: 77.7126, height: 1800 });
      acts.push({ type: "apply_massing", label: "🏢 Build 50×80 Commercial", widthFt: 50, depthFt: 80, floors: 6, roadWidthM: 24 });
    } else if (text.includes("hebbal")) {
      acts.push({ type: "fly_to", label: "📍 Fly to Hebbal Precinct", lat: 13.0350, lon: 77.5920, height: 1200 });
    } else if (text.includes("koramangala")) {
      acts.push({ type: "fly_to", label: "📍 Fly to Koramangala", lat: 12.9352, lon: 77.6245, height: 1000 });
    }

    if (!acts.some(a => a.type === "apply_massing")) {
      if (text.includes("30x40") || text.includes("30 × 40") || text.includes("1200") || text.includes("house") || text.includes("free space") || text.includes("vacant")) {
        acts.push({ type: "apply_massing", label: "🏢 Test 30×40 G+3 Massing", widthFt: 30, depthFt: 40, floors: 4, roadWidthM: 12 });
      } else if (text.includes("40x60") || text.includes("40 × 60") || text.includes("2400")) {
        acts.push({ type: "apply_massing", label: "🏢 Test 40×60 G+4 Massing", widthFt: 40, depthFt: 60, floors: 5, roadWidthM: 18 });
      }
    }

    if (text.includes("lake") || text.includes("buffer") || text.includes("varthur") || text.includes("bellandur")) {
      acts.push({ type: "toggle_layer", label: "🌊 Show 75m Lake Buffers", layer: "lakes" });
    }
    if (text.includes("metro") || text.includes("transit") || text.includes("tod")) {
      acts.push({ type: "toggle_layer", label: "🚇 Show Namma Metro Lines", layer: "metro" });
    }
    if (text.includes("3d") || text.includes("isometric")) {
      acts.push({ type: "toggle_view_mode", label: "📐 Switch to 3D View", mode: "3D" });
    }

    return acts.slice(0, 4);
  };

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome-init",
      role: "assistant",
      content: `### 👋 Welcome to Naksha AI Copilot
**Unified Conversational Intelligence & 3D Spatial Agent**

I am your personal AI assistant for conversation, urban planning, and 3D digital twin navigation.

**How you can use me:**
- **Casual & General Talk:** Chat normally about any topic, question, or technical query.
- **Urban Planning & Regulations:** Ask about BBMP Building Bye-Laws, Floor Area Ratio (FAR), setbacks, or land records.
- **Map Inspection:** Say *"Go to Whitefield"*, *"Switch to 3D"*, or *"Inspect the visible buildings"*.
- **Conceptual Buildings:** Supply plot dimensions or select a plot, then ask *"Create a G+3 residential block"*. You can change the block and undo AI design edits.
- **Site Screening:** Ask *"Evaluate my selected plot"*. Results are preliminary estimates; property title, planning rules and construction permission need verification.`,
      engine: "Naksha Conversational AI",
      timestamp: "Just now",
      suggestions: [
        "Evaluate my selected plot and explain what needs verification",
        "Say 'Take me to Whitefield' or 'Fly to Devanahalli' to steer the 3D map",
        "Ask a general question, programming problem, or greeting"
      ],
      actions: [
        { type: "fly_to", label: "Fly to Vidhana Soudha", lat: 12.9791, lon: 77.5856, height: 800 },
        { type: "fly_to", label: "Fly to Devanahalli Airport Corridor", lat: 13.1986, lon: 77.7066, height: 1800 },
        { type: "fly_to", label: "Fly to Whitefield ITPL", lat: 12.9854, lon: 77.7289, height: 1100 },
        { type: "fly_to", label: "Fly to Indiranagar 100ft", lat: 12.9719, lon: 77.6412, height: 1000 }
      ]
    }
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  // Execute a specific map action safely (P0 Generative UI)
  const executeMapAction = (action: MapAction) => {
    if (action.type === "fly_to" && action.lat && action.lon && onFlyToLocation) {
      onFlyToLocation(action.lat, action.lon, action.height, action.pitch, action.heading);
    } else if (action.type === "apply_massing") {
      if (action.widthFt && action.depthFt && onSelectPresetPlot) {
        onSelectPresetPlot(action.widthFt, action.depthFt, `${action.widthFt}×${action.depthFt}ft AI Plot`);
      }
      if (action.floors && onUpdateBuildingConfig) {
        onUpdateBuildingConfig({ floors: action.floors, roadWidthM: action.roadWidthM || 12 });
      }
    } else if (action.type === "toggle_view_mode" && action.mode && onToggleViewMode) {
      onToggleViewMode(action.mode);
    } else if (action.type === "switch_basemap" && action.basemap && onSwitchBaseMap) {
      onSwitchBaseMap(action.basemap);
    } else if (action.type === "set_floors" && action.floors && onUpdateBuildingConfig) {
      onUpdateBuildingConfig({ floors: action.floors });
    } else if (action.type === "analyze_plot" && onStartDrawCustomPlot) {
      onStartDrawCustomPlot();
    } else if (action.type === "toggle_layer" && action.layer && onToggleLayer) {
      onToggleLayer(action.layer);
    }
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleRetryLastMessage = () => {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
    if (lastUserMsg) {
      handleSendMessage(lastUserMsg.content);
    }
  };

  const handleToggleSpeech = (id: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
    } else {
      window.speechSynthesis.cancel();
      const cleanText = text.replace(/[*#_`$|]/g, "").replace(/\n+/g, " ");
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 1.05;
      utterance.pitch = 1.0;
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      setSpeakingId(id);
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleExportReport = () => {
    const markdownText = messages
      .map(
        (m) =>
          `### ${m.role === "user" ? "USER" : m.engine || "NAKSHA AI"}\n*${m.timestamp}*\n\n${m.content}\n\n---\n`
      )
      .join("\n");
    const blob = new Blob([markdownText], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `naksha-due-diligence-report-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleToggleVoiceInput = () => {
    if (typeof window === "undefined") return;
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition is supported in Google Chrome, Microsoft Edge, and Safari.");
      return;
    }
    if (isListening) {
      setIsListening(false);
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-IN";
      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setIsListening(false);
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleSendMessage = async (queryText?: string) => {
    const q = redactSecrets(cleanText(queryText || input)).trim();
    if (!q || busyRef.current) return;
    busyRef.current = true;
    setLoading(true);
    setInput("");
    setMessages(prev => [...prev, {
      id: "user-" + Date.now(), role: "user", content: q,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    }]);
    const deadline = Date.now() + 120000;
    try {
      const result = await runAgentTurn({
        history: conversationRef.current, query: q, onProgress: setProgress,
        readProjectBeforePlanning: Boolean(onExecuteTool),
        evaluateAfterDesignChange: Boolean(onExecuteTool),
        execute: async call => {
          if (!onExecuteTool) return { ok: false, error: "AI map tools are available in the default OpenFreeMap viewer. Switch back to use them." };
          if (Date.now() >= deadline) return { ok: false, error: "Request time limit reached." };
          return onExecuteTool(call);
        },
        request: async (messages, toolsEnabled) => {
          const remaining = deadline - Date.now();
          if (remaining <= 0) throw new Error("Request time limit reached. Please continue with a smaller request.");
          const res = await fetch("/api/ai-chat", {
            method: "POST", headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(Math.min(30000, remaining)),
            body: JSON.stringify({ messages, toolsEnabled: toolsEnabled && Boolean(onExecuteTool) })
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "The AI service could not answer.");
          return data;
        }
      });
      conversationRef.current = result.messages;
      const fullReply = result.reply;
      const dynamicActions = generateContextActions(q, fullReply);
      const msgId = "assistant-" + Date.now();
      const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      // P0 + P3: Live Progressive Streaming & Context Action Badges
      setMessages(prev => [...prev, {
        id: msgId, role: "assistant", content: "",
        engine: "Naksha AI", operations: result.operations,
        actions: dynamicActions,
        timestamp: timeStr
      }]);

      const words = fullReply.split(" ");
      let currentIdx = 0;
      const chunkSize = Math.max(4, Math.floor(words.length / 10));
      const interval = setInterval(() => {
        currentIdx += chunkSize;
        const currentSlice = words.slice(0, currentIdx).join(" ");
        setMessages(prev => prev.map(m => m.id === msgId ? { ...m, content: currentSlice } : m));
        if (currentIdx >= words.length) {
          clearInterval(interval);
          setMessages(prev => prev.map(m => m.id === msgId ? { ...m, content: fullReply } : m));
        }
      }, 20);
    } finally {
      busyRef.current = false;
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
      className={`fixed top-0 bottom-0 right-0 z-40 ${widthClasses} bg-[#111216]/98 backdrop-blur-2xl border-l border-white/10 shadow-2xl flex flex-col transition-all duration-300 font-sans`}
    >
      {/* 1. Header with Mode Switcher & Close */}
      <div className="h-14 border-b border-white/10 px-4 flex items-center justify-between shrink-0 bg-[#16181f]/80">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Sparkles className="w-4 h-4 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-white text-sm tracking-tight">Naksha AI Copilot</span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full font-semibold">
                Unified AI + Map Agent
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">Conversational Intelligence · Spatial Pilot · Statutory Bylaws</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Export / Minimize Controls */}
          <button
            onClick={handleExportReport}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
            title="Export Report to Markdown (.md)"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={() => setExpandMode(expandMode === "half" ? "wide" : expandMode === "wide" ? "full" : "half")}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
            title={expandMode === "full" ? "Restore to Half" : "Expand Width"}
          >
            {expandMode === "full" ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => {
              if (busyRef.current) return;
              conversationRef.current = [];
              setMessages([messages[0]]);
            }}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
            title="Reset Chat Session"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-red-500/20 transition ml-1"
            title="Close AI Copilot"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Live Telemetry Strip */}
      <div className="bg-[#14151a] px-4 py-2 border-b border-white/5 flex items-center justify-between text-[11px] text-zinc-400 overflow-x-auto shrink-0 select-none">
        <div className="flex items-center gap-2 shrink-0">
          <MapPin className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-zinc-200 font-medium">
            {evaluation?.wardName || wardName || "Selected site"}{evaluation?.wardNo || wardNo ? ` (${evaluation?.wardNo || wardNo})` : ""}
          </span>
          <span className="text-zinc-500">·</span>
          <span className="font-mono text-zinc-400">
            {currentLat.toFixed(4)}°N, {currentLon.toFixed(4)}°E
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0 ml-4 font-mono text-[10px]">
          <span className="text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-500/30">
            Screening FAR: {evaluation?.permissibleFar ?? "Not evaluated"}
          </span>
          <span className="text-sky-400 bg-sky-950/40 px-2 py-0.5 rounded border border-sky-500/30">
            Lake screening: {evaluation?.dataCoverage?.lakes === false ? "Unavailable" : evaluation?.lakeBufferStatus ?? "Not evaluated"}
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
              className={`max-w-[94%] rounded-2xl px-5 py-4 text-sm sm:text-[15px] leading-relaxed ${
                m.role === "user"
                  ? "bg-emerald-600 text-white shadow-lg shadow-emerald-900/30 rounded-tr-sm"
                  : "bg-[#171920] text-zinc-200 border border-white/10 shadow-lg rounded-tl-sm w-full"
              }`}
            >
              {/* Message Content with Professional Markdown Renderer */}
              {m.role === "assistant" ? (
                <AIResponseRenderer content={m.content} />
              ) : (
                <div className="whitespace-pre-wrap leading-relaxed text-sm sm:text-[15px]">{m.content}</div>
              )}

              {/* Compact Structured Analysis Card if parcel data returned */}
              {m.snapshot && m.snapshot.areaSqFt && (
                <div className="mt-3 p-3.5 bg-zinc-950/80 rounded-xl border border-emerald-500/30 shadow-md">
                  <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-white/10">
                    <span className="text-xs font-bold text-emerald-400 tracking-wider uppercase flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" /> Structured Due Diligence Metrics
                    </span>
                    <span className="text-[10px] font-mono text-zinc-400">Validated</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5 text-xs font-mono">
                    <div className="bg-white/5 p-2.5 rounded-lg">
                      <span className="text-zinc-500 block text-[10px]">Plot Area</span>
                      <span className="text-white font-bold">{m.snapshot.areaSqFt.toLocaleString()} sq.ft</span>
                    </div>
                    <div className="bg-white/5 p-2.5 rounded-lg">
                      <span className="text-zinc-500 block text-[10px]">Base FAR</span>
                      <span className="text-emerald-400 font-bold">{m.snapshot.far}</span>
                    </div>
                    <div className="bg-white/5 p-2.5 rounded-lg">
                      <span className="text-zinc-500 block text-[10px]">Frontage</span>
                      <span className="text-white font-bold">{m.snapshot.roadWidthM}m Road</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Badges / Executed Directives */}
              {m.actions && m.actions.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-white/10 space-y-1.5">
                  <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                    <Navigation className="w-3.5 h-3.5" /> Map shortcuts
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {m.actions.map((act, i) => (
                      <button
                        key={i}
                        onClick={() => executeMapAction(act)}
                        className="text-xs bg-emerald-950/50 hover:bg-emerald-900/70 border border-emerald-500/30 text-emerald-300 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{act.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Spatial Suggestions if provided */}
              {m.suggestions && m.suggestions.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-white/10 space-y-1.5">
                  <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1">
                    <Sliders className="w-3.5 h-3.5 text-emerald-400" /> Interactive Follow-ups & Directives
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {m.suggestions.map((s, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSendMessage(s.replace(/^[^a-zA-Z0-9]+/, "").split(":")[0] || s)}
                        className="text-left text-xs sm:text-[13px] text-zinc-300 hover:text-white bg-white/5 hover:bg-emerald-950/40 border border-white/5 hover:border-emerald-500/30 px-3.5 py-2 rounded-lg transition flex items-center justify-between group cursor-pointer"
                      >
                        <span className="line-clamp-2">{s}</span>
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400 opacity-0 group-hover:opacity-100 transition shrink-0 ml-2" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Timestamp & Clean Footer (No Model/Groq branding) with Copy & Retry buttons */}
              <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-zinc-400 select-none">
                <span className="font-medium text-zinc-400">{m.role === "user" ? "You" : "Naksha AI"} · {m.timestamp}</span>
                {m.role === "assistant" && (
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => handleToggleSpeech(m.id, m.content)}
                      className={`hover:text-white transition flex items-center gap-1 text-xs cursor-pointer ${
                        speakingId === m.id ? "text-emerald-400 font-bold" : ""
                      }`}
                      title={speakingId === m.id ? "Stop audio briefing" : "Read aloud (Audio briefing)"}
                    >
                      {speakingId === m.id ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Listen</span>
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => handleCopyMessage(m.id, m.content)}
                      className="hover:text-white transition flex items-center gap-1 text-xs cursor-pointer"
                      title="Copy response text"
                    >
                      {copiedId === m.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    <button
                      onClick={handleRetryLastMessage}
                      className="hover:text-white transition flex items-center gap-1 text-xs cursor-pointer"
                      title="Regenerate response"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-3 text-zinc-300 text-sm bg-[#1a1c24] border border-white/10 px-4 py-3 rounded-2xl w-fit animate-pulse">
            <Cpu className="w-4 h-4 text-emerald-400 animate-spin" />
            <span role="status" aria-live="polite">{progress}</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 4. Quick Prompts Strip */}
      <div className="px-4 py-2.5 border-t border-white/5 bg-[#14151a]/90 flex items-center gap-2 overflow-x-auto shrink-0 no-scrollbar">
        {QUICK_PROMPTS.map((p, idx) => (
          <button
            key={idx}
            onClick={() => handleSendMessage(p.query)}
            className="text-xs sm:text-[13px] bg-[#1d1f27] hover:bg-[#252834] text-zinc-300 hover:text-white px-3.5 py-2 rounded-full border border-white/5 transition shrink-0 flex items-center gap-1.5 select-none cursor-pointer"
          >
            <span>{p.icon}</span>
            <span>{p.label}</span>
          </button>
        ))}
      </div>

      {/* 5. Input Composer */}
      <div className="p-3.5 border-t border-white/10 bg-[#16181f] shrink-0">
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
            placeholder="Ask anything, talk normally, or give map commands like 'Go to Whitefield'..."
            className="w-full bg-[#0d0e12] border border-white/15 focus:border-emerald-500 rounded-xl px-4 py-3 pr-24 text-sm sm:text-[15px] text-white placeholder-zinc-500 focus:outline-none transition shadow-inner"
          />
          <div className="absolute right-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              className={`p-2 rounded-lg transition ${
                isListening
                  ? "bg-red-500 text-white animate-pulse"
                  : "text-zinc-400 hover:text-white hover:bg-white/10"
              }`}
              title={isListening ? "Listening... Click to stop" : "Voice input (Speak to Copilot)"}
            >
              {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:hover:bg-emerald-600 text-white transition shadow-md"
              title="Send query"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
