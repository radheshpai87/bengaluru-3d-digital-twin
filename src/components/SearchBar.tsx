"use client";

import React, { useState, useRef, useEffect } from "react";
import { Search, X, MapPin, Navigation } from "lucide-react";
import { BENGALURU_LOCATIONS } from "@/data/bengaluru-locations";
import { BengaluruLocation } from "@/types/map";

interface SearchBarProps {
  onSelectLocation: (lat: number, lon: number, height?: number, pitch?: number, heading?: number) => void;
}

interface GeocodingResult {
  display_name: string;
  lat: string;
  lon: string;
}

export default function SearchBar({ onSelectLocation }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [onlineResults, setOnlineResults] = useState<GeocodingResult[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  // Filter curated locations
  const filteredCurated = query.trim()
    ? BENGALURU_LOCATIONS.filter((loc) =>
        loc.name.toLowerCase().includes(query.toLowerCase()) ||
        loc.category.toLowerCase().includes(query.toLowerCase()) ||
        loc.description.toLowerCase().includes(query.toLowerCase())
      )
    : BENGALURU_LOCATIONS.slice(0, 5);

  // Search online via Nominatim with Bengaluru bounding box
  useEffect(() => {
    if (!query.trim() || query.length < 3) {
      setOnlineResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingOnline(true);
      try {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
          query + ", Bengaluru"
        )}&format=json&viewbox=77.3,13.2,77.9,12.7&bounded=0&limit=4`;
        const res = await fetch(url, {
          headers: { "Accept-Language": "en" }
        });
        if (res.ok) {
          const data = await res.json();
          setOnlineResults(data);
        }
      } catch (err) {
        console.warn("Geocoding lookup failed:", err);
      } finally {
        setIsSearchingOnline(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [query]);

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectCurated = (loc: BengaluruLocation) => {
    setQuery(loc.name);
    setIsOpen(false);
    onSelectLocation(loc.lat, loc.lon, loc.height, loc.pitch, loc.heading);
  };

  const handleSelectOnline = (item: GeocodingResult) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    setQuery(item.display_name.split(",")[0]);
    setIsOpen(false);
    onSelectLocation(lat, lon, 1200, -40, 0);
  };

  return (
    <div ref={containerRef} className="relative w-80 sm:w-96">
      <div className="flex items-center h-10 px-3 bg-[#1e1e22]/95 backdrop-blur border border-[#333338] rounded-md shadow-md text-sm text-zinc-200">
        <Search className="w-4 h-4 mr-2 text-zinc-400 shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Search Bengaluru location..."
          className="w-full bg-transparent outline-none text-zinc-200 placeholder-zinc-500 text-sm"
        />
        {query && (
          <button
            onClick={() => {
              setQuery("");
              setOnlineResults([]);
            }}
            className="p-1 hover:text-white text-zinc-400"
            aria-label="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {isOpen && (
        <div className="absolute top-12 left-0 right-0 max-h-80 overflow-y-auto bg-[#1e1e22] border border-[#333338] rounded-md shadow-xl py-1 z-50 text-xs">
          {/* Quick Hubs header */}
          <div className="px-3 py-1.5 text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
            {query.trim() ? "Matching Locations" : "Popular Bengaluru Hubs"}
          </div>

          {filteredCurated.map((loc) => (
            <button
              key={loc.name}
              onClick={() => handleSelectCurated(loc)}
              className="w-full flex items-start gap-2.5 px-3 py-2 text-left hover:bg-zinc-800 transition-colors"
            >
              <MapPin className="w-3.5 h-3.5 mt-0.5 text-zinc-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-zinc-200 truncate">{loc.name}</span>
                  <span className="text-[10px] text-zinc-500 ml-2 px-1.5 py-0.2 border border-zinc-700 rounded">
                    {loc.category}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400 truncate">{loc.description}</div>
              </div>
            </button>
          ))}

          {/* Online geocoding results */}
          {onlineResults.length > 0 && (
            <>
              <div className="border-t border-[#2d2d33] my-1" />
              <div className="px-3 py-1.5 text-[11px] font-medium text-zinc-500 uppercase tracking-wider flex items-center justify-between">
                <span>OpenStreetMap Results</span>
                {isSearchingOnline && <span className="animate-pulse">Searching...</span>}
              </div>
              {onlineResults.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSelectOnline(item)}
                  className="w-full flex items-start gap-2.5 px-3 py-2 text-left hover:bg-zinc-800 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5 mt-0.5 text-zinc-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-zinc-200 truncate">
                      {item.display_name.split(",")[0]}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {item.display_name}
                    </div>
                  </div>
                </button>
              ))}
            </>
          )}

          {filteredCurated.length === 0 && onlineResults.length === 0 && (
            <div className="px-3 py-4 text-center text-zinc-500">
              No matching locations found
            </div>
          )}
        </div>
      )}
    </div>
  );
}
