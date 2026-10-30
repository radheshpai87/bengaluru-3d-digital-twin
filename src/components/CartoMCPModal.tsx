"use client";

import React, { useState, useEffect } from "react";
import {
  Database,
  Key,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  X,
  Layers,
  Sparkles,
  Activity,
  Compass,
  Play,
  MapPin,
  ExternalLink
} from "lucide-react";
import { CARTO_MCP_ENDPOINT, CartoMCPStatus } from "@/utils/carto-mcp";

interface CartoMCPModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLat: number;
  currentLon: number;
  siteAddress?: string;
}

export default function CartoMCPModal({
  isOpen,
  onClose,
  currentLat,
  currentLon,
  siteAddress = "Palace Road, Bengaluru"
}: CartoMCPModalProps) {
  const [token, setToken] = useState<string>("");
  const [basemapKey, setBasemapKey] = useState<string>("");
  const [basemapSaved, setBasemapSaved] = useState<boolean>(false);
  const [status, setStatus] = useState<CartoMCPStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [executingTool, setExecutingTool] = useState<string | null>(null);
  const [executionResult, setExecutionResult] = useState<any>(null);

  // Load saved token from localStorage or environment
  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("carto_mcp_access_token") || process.env.NEXT_PUBLIC_CARTO_API_ACCESS_TOKEN || "";
      if (saved) {
        setToken(saved);
        checkConnection(saved);
      }
      const savedKey = localStorage.getItem("carto_basemap_api_key") || process.env.NEXT_PUBLIC_CARTO_API_KEY || "";
      if (savedKey) {
        setBasemapKey(savedKey);
      }
    }
  }, []);

  const handleSaveBasemapKey = () => {
    if (typeof window !== "undefined") {
      localStorage.setItem("carto_basemap_api_key", basemapKey.trim());
      setBasemapSaved(true);
      setTimeout(() => setBasemapSaved(false), 3000);
    }
  };

  const checkConnection = async (testToken: string) => {
    setLoading(true);
    setExecutionResult(null);
    try {
      const res = await fetch("/api/carto/mcp", {
        headers: {
          "x-carto-token": testToken.trim()
        }
      });
      const data: CartoMCPStatus = await res.json();
      setStatus(data);
      if (data.authenticated) {
        localStorage.setItem("carto_mcp_access_token", testToken.trim());
      }
    } catch (err: any) {
      setStatus({
        endpoint: CARTO_MCP_ENDPOINT,
        accountId: "ac_pf1u5m20",
        region: "gcp-asia-northeast1",
        authenticated: false,
        error: err.message || "Failed to reach CARTO MCP bridge"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteTool = async (toolName: string, params: Record<string, any> = {}) => {
    if (!token) return;
    setExecutingTool(toolName);
    try {
      const res = await fetch("/api/carto/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          action: "tools/call",
          toolName,
          parameters: params
        })
      });
      const data = await res.json();
      setExecutionResult(data);
    } catch (err: any) {
      setExecutionResult({ success: false, error: err.message });
    } finally {
      setExecutingTool(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-[#141416] border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#18181c] border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-sky-500/20">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white tracking-tight">
                  CARTO MCP Spatial Intelligence Server
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20">
                  Model Context Protocol
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 font-mono">
                ac_pf1u5m20 · gcp-asia-northeast1 · Site: {siteAddress} ({currentLat.toFixed(4)}, {currentLon.toFixed(4)})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-zinc-300">
          {/* Server Endpoint Card */}
          <div className="p-3.5 rounded-xl bg-[#18181c] border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-zinc-400">Target MCP Endpoint</span>
              <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Online
              </span>
            </div>
            <div className="flex items-center gap-2 p-2 bg-zinc-950 border border-zinc-800/80 rounded-lg font-mono text-[11px] text-sky-300 break-all select-all">
              <span>{CARTO_MCP_ENDPOINT}</span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-1">
              <span>Auth Method: OAuth 2.0 Bearer</span>
              <span>Supported Scopes: read:workflows, openid, email</span>
            </div>
          </div>

          {/* Authentication Input Card */}
          <div className="p-4 rounded-xl bg-[#18181c] border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-bold text-white flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-amber-400" />
                <span>CARTO API Access Token</span>
              </label>
              {status?.authenticated ? (
                <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Authenticated
                </span>
              ) : (
                <span className="text-[10px] text-amber-400/90 font-mono">
                  Token Required
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your CARTO API Access Token (from Developers > Credentials)..."
                className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-sky-500 font-mono transition"
              />
              <button
                onClick={() => checkConnection(token)}
                disabled={loading || !token.trim()}
                className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-zinc-950 font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                <span>Connect</span>
              </button>
            </div>

            {/* Error or Help Text */}
            {status?.error && (
              <div className="p-2.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-200 text-[11px] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">{status.error}</p>
                  <p className="text-[10px] text-red-300/80">
                    How to fix: In your CARTO Workspace, go to <strong>Developers &gt; Credentials &gt; New API Access Token</strong>. Toggle on <strong>MCP Server</strong>, <strong>SQL</strong>, and <strong>read:workflows</strong>, then paste the key here.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* CARTO Basemaps API Key Card (Raster Tiles) */}
          <div className="p-4 rounded-xl bg-[#18181c] border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-bold text-white flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-sky-400" />
                <span>CARTO Basemaps API Key (Positron)</span>
              </label>
              <a
                href="https://carto.com/basemaps/apikey/"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-sky-400 hover:text-sky-300 flex items-center gap-1 font-semibold"
              >
                <span>Get Free Key (carto.com)</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              CARTO requires a dedicated basemaps key for official Positron tiles without watermark. If left empty, Naksha uses the built-in Light Gray Canvas (identical architectural style with zero watermark).
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={basemapKey}
                onChange={(e) => setBasemapKey(e.target.value)}
                placeholder="Paste CARTO Basemaps Key (e.g. from carto.com/basemaps/apikey)..."
                className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-sky-500 font-mono transition"
              />
              <button
                onClick={handleSaveBasemapKey}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <CheckCircle2 className={`w-3.5 h-3.5 ${basemapSaved ? "text-emerald-400" : "text-zinc-400"}`} />
                <span>{basemapSaved ? "Saved!" : "Save Key"}</span>
              </button>
            </div>
          </div>

          {/* Capabilities & Connected Tools */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Spatial Intelligence Capabilities</span>
              </span>
              <span className="text-[10px] text-zinc-500">
                {status?.tools?.length ? `${status.tools.length} Tools Discovered` : "Standard Catalog"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Feature 1: Explore Data Warehouse Connections */}
              <div className="p-3 rounded-xl bg-[#161618] border border-zinc-800 space-y-1.5 hover:border-zinc-700 transition">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-zinc-200">
                    <Database className="w-3.5 h-3.5 text-sky-400" />
                    <span>Data Warehouse</span>
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-400 font-mono">
                    explore_data
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  List connected cloud data warehouses (carto_dw, BigQuery, Snowflake, PostgreSQL) and spatial tables.
                </p>
                <button
                  onClick={() => handleExecuteTool("explore_data", { method: "list_connections" })}
                  disabled={!status?.authenticated || executingTool === "explore_data"}
                  className="w-full mt-2 py-1 px-2 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 font-medium text-[10px] flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  {executingTool === "explore_data" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 text-sky-400" />}
                  <span>List Warehouse Connections</span>
                </button>
              </div>

              {/* Feature 2: Workspace Information */}
              <div className="p-3 rounded-xl bg-[#161618] border border-zinc-800 space-y-1.5 hover:border-zinc-700 transition">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-zinc-200">
                    <Activity className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Workspace Info</span>
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono">
                    get_workspace_info
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Retrieve CARTO account metadata, organization settings, cluster region, and URL templates.
                </p>
                <button
                  onClick={() => handleExecuteTool("get_workspace_info", {})}
                  disabled={!status?.authenticated || executingTool === "get_workspace_info"}
                  className="w-full mt-2 py-1 px-2 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 font-medium text-[10px] flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  {executingTool === "get_workspace_info" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 text-emerald-400" />}
                  <span>Inspect Workspace Info</span>
                </button>
              </div>

              {/* Feature 3: Saved CARTO Maps */}
              <div className="p-3 rounded-xl bg-[#161618] border border-zinc-800 space-y-1.5 hover:border-zinc-700 transition">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-zinc-200">
                    <Layers className="w-3.5 h-3.5 text-amber-400" />
                    <span>Saved CARTO Maps</span>
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 font-mono">
                    read_maps
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  List and view interactive Builder maps saved in your CARTO account and sync them with our twin.
                </p>
                <button
                  onClick={() => handleExecuteTool("read_maps", { method: "list" })}
                  disabled={!status?.authenticated || executingTool === "read_maps"}
                  className="w-full mt-2 py-1 px-2 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 font-medium text-[10px] flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  {executingTool === "read_maps" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 text-amber-400" />}
                  <span>List Saved Maps</span>
                </button>
              </div>

              {/* Feature 4: CARTO Data Observatory */}
              <div className="p-3 rounded-xl bg-[#161618] border border-zinc-800 space-y-1.5 hover:border-zinc-700 transition">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-zinc-200">
                    <Compass className="w-3.5 h-3.5 text-purple-400" />
                    <span>Data Observatory</span>
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400 font-mono">
                    search_data_observatory
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Search curated spatial datasets (demographics, human mobility, environmental climate indices).
                </p>
                <button
                  onClick={() => handleExecuteTool("search_data_observatory", { method: "list_filters" })}
                  disabled={!status?.authenticated || executingTool === "search_data_observatory"}
                  className="w-full mt-2 py-1 px-2 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 font-medium text-[10px] flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  {executingTool === "search_data_observatory" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 text-purple-400" />}
                  <span>Browse Catalog Filters</span>
                </button>
              </div>
            </div>
          </div>

          {/* Execution Output Console (if any) */}
          {executionResult && (
            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1 font-mono text-[11px]">
              <div className="flex items-center justify-between text-zinc-400 pb-1 border-b border-zinc-900">
                <span className="font-bold text-sky-400">MCP Execution Result</span>
                <button
                  onClick={() => setExecutionResult(null)}
                  className="text-[10px] text-zinc-500 hover:text-white"
                >
                  Clear
                </button>
              </div>
              <pre className="text-zinc-300 max-h-36 overflow-y-auto whitespace-pre-wrap break-all pt-1">
                {JSON.stringify(executionResult, null, 2)}
              </pre>
            </div>
          )}

          {/* Step by Step Setup Guide */}
          <div className="p-4 rounded-xl bg-[#161618] border border-zinc-800 space-y-2 text-[11px] text-zinc-400">
            <h4 className="font-bold text-zinc-200 text-xs">How to get your CARTO Token:</h4>
            <ol className="list-decimal list-inside space-y-1 leading-relaxed">
              <li>Log in to your CARTO Workspace at <strong className="text-white">app.carto.com</strong>.</li>
              <li>Go to <strong className="text-white">Developers &gt; Credentials</strong> (or API Access Tokens).</li>
              <li>Click <strong className="text-white">+ New API Access Token</strong>.</li>
              <li>Under <em>Allowed APIs</em>, check <strong className="text-white">MCP Server</strong>, <strong className="text-white">SQL</strong>, and <strong className="text-white">Workflows</strong>.</li>
              <li>Copy your token and paste it above to link the digital twin to your cloud warehouse!</li>
            </ol>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-5 py-3 bg-[#18181c] border-t border-zinc-800 text-xs">
          <span className="text-[11px] text-zinc-500">
            Active Site: <strong className="text-zinc-300 font-normal">{siteAddress}</strong>
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-semibold transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
