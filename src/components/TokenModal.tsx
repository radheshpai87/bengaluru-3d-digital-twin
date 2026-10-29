"use client";

import React, { useState } from "react";
import { Key, X, ExternalLink, Check, AlertCircle } from "lucide-react";

interface TokenModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentToken: string;
  onSaveToken: (token: string) => void;
}

export default function TokenModal({
  isOpen,
  onClose,
  currentToken,
  onSaveToken
}: TokenModalProps) {
  const [tokenInput, setTokenInput] = useState(currentToken);
  const [status, setStatus] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSave = () => {
    onSaveToken(tokenInput.trim());
    setStatus("Token updated! Reloading layer providers...");
    setTimeout(() => {
      onClose();
      window.location.reload();
    }, 800);
  };

  const handleClear = () => {
    setTokenInput("");
    onSaveToken("");
    setStatus("Token removed. Using standard OpenStreetMap mode.");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#1e1e22] border border-[#333338] rounded-lg shadow-2xl p-5 text-zinc-200 text-sm">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2 font-medium text-base text-zinc-100">
            <Key className="w-4 h-4 text-zinc-400" />
            <span>Cesium Ion Configuration</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-zinc-400 hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-4 space-y-3">
          <p className="text-xs text-zinc-400 leading-relaxed">
            The map works out of the box using OpenStreetMap imagery and local 3D Bengaluru landmark models.
            Configuring a free Cesium Ion token enables global <strong>Cesium World Terrain</strong> and <strong>Cesium OSM 3D Buildings</strong>.
          </p>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">
              Cesium Ion Access Token
            </label>
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
              className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded text-xs text-zinc-200 outline-none focus:border-zinc-500 font-mono"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-400 pt-1">
            <a
              href="https://ion.cesium.com/tokens"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-200 underline"
            >
              <span>Get a free token on cesium.com</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            {currentToken && (
              <span className="text-emerald-400 inline-flex items-center gap-1">
                <Check className="w-3 h-3" /> Token active
              </span>
            )}
          </div>

          {status && (
            <div className="p-2 rounded bg-zinc-800 text-xs text-zinc-300 flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span>{status}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-zinc-800 text-xs">
          <button
            onClick={handleClear}
            className="px-3 py-1.5 text-zinc-400 hover:text-zinc-200 rounded border border-zinc-700 hover:bg-zinc-800"
          >
            Clear Token
          </button>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-zinc-400 hover:text-white rounded"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-1.5 bg-zinc-100 hover:bg-white text-zinc-900 font-medium rounded"
            >
              Save & Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
