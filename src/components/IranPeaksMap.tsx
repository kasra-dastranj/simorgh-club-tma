"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Layers,
  Maximize2,
  Minus,
  Mountain,
  Plus,
  Satellite,
} from "lucide-react";
import type * as LeafletNS from "leaflet";
import { formatPersianNumber } from "@/lib/gamification";
import type { Peak } from "@/types";

interface Props {
  peaks: Peak[];
  summitedPeakIds: Set<number>;
  selectedPeakId: number | null;
  onSelectPeak: (peak: Peak) => void;
}

type MapStyleKey = "satellite" | "topo" | "dark";

const MAP_STYLES: Record<
  MapStyleKey,
  {
    label: string;
    url: string;
    overlayUrl?: string;
    attribution: string;
    maxZoom: number;
  }
> = {
  satellite: {
    label: "ماهواره‌ای",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    overlayUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    attribution: "Esri Imagery",
    maxZoom: 16,
  },
  topo: {
    label: "توپوگرافی",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "OpenTopoMap",
    maxZoom: 15,
  },
  dark: {
    label: "تاریک",
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution: "CARTO",
    maxZoom: 16,
  },
};

const LANDMARK_SLUGS = new Set([
  "damavand",
  "sabalan",
  "dena-qashmastan",
  "hezar",
  "taftan",
  "alamkuh",
]);

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildPeakIconHtml(
  peak: Peak,
  opts: { isSelected: boolean; isSummited: boolean; showLabel: boolean }
): string {
  const { isSelected, isSummited, showLabel } = opts;

  let coreHtml = "";
  if (isSelected) {
    coreHtml = `
      <span class="simorgh-pin-pulse"></span>
      <span style="position:relative;display:flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:9999px;background:#e85d2a;border:2.5px solid #fff6ec;box-shadow:0 4px 14px rgba(0,0,0,0.85);">
        <span style="width:5px;height:5px;border-radius:9999px;background:#fff6ec;"></span>
      </span>
    `;
  } else if (isSummited) {
    const bg = peak.isSimorgh ? "#f0c259" : "#2ea87c";
    const size = peak.isSimorgh ? 13 : 11;
    coreHtml = `
      <span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2px solid #080b10;box-shadow:0 3px 10px rgba(0,0,0,0.75);"></span>
    `;
  } else if (peak.isSimorgh) {
    coreHtml = `
      <span style="display:block;width:12px;height:12px;border-radius:3px;transform:rotate(45deg);background:#0c111a;border:2px solid #f0c259;box-shadow:0 3px 10px rgba(0,0,0,0.75);"></span>
    `;
  } else {
    const isHigh = peak.elevation >= 4000;
    const size = isHigh ? 10 : 8;
    const fill = isHigh ? "#f5f3ee" : "#cbd5e1";
    coreHtml = `
      <span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:1.5px solid #080b10;box-shadow:0 2px 6px rgba(0,0,0,0.75);opacity:0.92;"></span>
    `;
  }

  const labelHtml = showLabel
    ? isSelected
      ? `<div dir="rtl" style="position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin-bottom:7px;white-space:nowrap;padding:3px 9px;border-radius:9999px;background:rgba(10,14,22,0.92);border:1px solid rgba(232,93,42,0.75);color:#fff8f2;font-size:11px;font-weight:800;line-height:1.35;box-shadow:0 8px 20px -4px rgba(0,0,0,0.85);pointer-events:none;">
          ${escapeHtml(peak.nameFa.split(" (")[0])} <span style="color:#f5cc6a;font-weight:700;margin-right:3px;">${formatPersianNumber(peak.elevation)}</span>
         </div>`
      : `<div dir="rtl" style="position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin-bottom:4px;white-space:nowrap;padding:1.5px 6px;border-radius:6px;background:rgba(8,12,19,0.78);border:1px solid rgba(255,255,255,0.12);color:#e2e8f0;font-size:10px;font-weight:700;line-height:1.3;box-shadow:0 4px 12px rgba(0,0,0,0.7);pointer-events:none;">
          ${escapeHtml(peak.nameFa.split(" (")[0])}
         </div>`
    : "";

  return `
    <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;cursor:pointer;">
      ${labelHtml}
      ${coreHtml}
    </div>
  `;
}

export function IranPeaksMap({
  peaks,
  summitedPeakIds,
  selectedPeakId,
  onSelectPeak,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const tileLayerRef = useRef<LeafletNS.TileLayer | null>(null);
  const overlayLayerRef = useRef<LeafletNS.TileLayer | null>(null);
  const markersLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectPeak);
  onSelectRef.current = onSelectPeak;

  const [mapStyle, setMapStyle] = useState<MapStyleKey>("satellite");
  const [mapReady, setMapReady] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(5);
  const lastBoundsKeyRef = useRef<string>("");
  const prevSelectedIdRef = useRef<number | null>(selectedPeakId);

  const selectedPeak = useMemo(
    () => peaks.find((p) => p.id === selectedPeakId) || null,
    [peaks, selectedPeakId]
  );

  // Key representing the current filtered dataset bounds
  const boundsKey = useMemo(() => {
    if (peaks.length === 0) return "empty";
    return `${peaks.length}:${peaks[0]?.id}:${peaks[peaks.length - 1]?.id}`;
  }, [peaks]);

  // 1. Initialize Leaflet client-side only (SSR-safe on Cloudflare Workers)
  useEffect(() => {
    let cancelled = false;
    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      leafletRef.current = L;
      const map = L.map(containerRef.current, {
        center: [32.6, 53.5],
        zoom: 5,
        minZoom: 4,
        maxZoom: 16,
        zoomSnap: 0.25,
        zoomDelta: 0.5,
        zoomControl: false,
        attributionControl: true,
        preferCanvas: true,
      });

      map.attributionControl.setPrefix(false);
      markersLayerRef.current = L.layerGroup().addTo(map);

      map.on("zoomend", () => {
        setZoomLevel(map.getZoom());
      });

      mapRef.current = map;
      setMapReady(true);

      if (typeof ResizeObserver !== "undefined" && containerRef.current) {
        const ro = new ResizeObserver(() => {
          mapRef.current?.invalidateSize({ animate: false });
        });
        ro.observe(containerRef.current);
        (map as unknown as { _simorghRO?: ResizeObserver })._simorghRO = ro;
      }
    }

    init();
    return () => {
      cancelled = true;
      if (mapRef.current) {
        (mapRef.current as unknown as { _simorghRO?: ResizeObserver })._simorghRO?.disconnect();
        mapRef.current.remove();
        mapRef.current = null;
        tileLayerRef.current = null;
        overlayLayerRef.current = null;
        markersLayerRef.current = null;
      }
    };
  }, []);

  // 2. Switch map tile layers (Satellite / Topographic / Dark)
  useEffect(() => {
    if (!mapReady || !mapRef.current || !leafletRef.current) return;
    const L = leafletRef.current;
    const map = mapRef.current;
    const cfg = MAP_STYLES[mapStyle];

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (overlayLayerRef.current) {
      map.removeLayer(overlayLayerRef.current);
      overlayLayerRef.current = null;
    }

    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
      crossOrigin: true,
    }).addTo(map);

    if (cfg.overlayUrl) {
      overlayLayerRef.current = L.tileLayer(cfg.overlayUrl, {
        maxZoom: cfg.maxZoom,
        opacity: 0.62,
        crossOrigin: true,
      }).addTo(map);
    }
  }, [mapReady, mapStyle]);

  // 3. Auto-fit camera cleanly when filter set changes (e.g. All Iran -> Mazandaran 59 peaks!)
  useEffect(() => {
    if (!mapReady || !mapRef.current || !leafletRef.current || peaks.length === 0) return;
    if (lastBoundsKeyRef.current === boundsKey) return;
    const isInitial = lastBoundsKeyRef.current === "";
    lastBoundsKeyRef.current = boundsKey;

    const L = leafletRef.current;
    const map = mapRef.current;

    if (peaks.length === 1) {
      map.flyTo([peaks[0].lat, peaks[0].lng], 11, { duration: 0.7 });
      return;
    }

    const bounds = L.latLngBounds(peaks.map((p) => [p.lat, p.lng] as [number, number]));
    if (isInitial) {
      map.fitBounds(bounds, { padding: [18, 18], maxZoom: 6.5, animate: false });
      setZoomLevel(map.getZoom());
    } else {
      map.flyToBounds(bounds, { padding: [24, 24], maxZoom: 10, duration: 0.75 });
    }
  }, [mapReady, boundsKey, peaks]);

  // 4. Gently pan to a newly selected peak (without jarring zoom-out)
  useEffect(() => {
    if (!mapReady || !mapRef.current || !selectedPeak) return;
    if (prevSelectedIdRef.current === selectedPeakId) return;
    prevSelectedIdRef.current = selectedPeakId;

    const map = mapRef.current;
    const curBounds = map.getBounds();
    const target: [number, number] = [selectedPeak.lat, selectedPeak.lng];
    if (!curBounds.pad(-0.12).contains(target)) {
      map.flyTo(target, Math.max(map.getZoom(), 7), { duration: 0.65 });
    }
  }, [mapReady, selectedPeak, selectedPeakId]);

  // 5. Render custom Alpine markers with smart zoom-adaptive labels
  useEffect(() => {
    if (!mapReady || !markersLayerRef.current || !leafletRef.current) return;
    const L = leafletRef.current;
    const layer = markersLayerRef.current;
    layer.clearLayers();

    // Sort so selected peak is always on top, then summited, then Simorgh
    const sorted = [...peaks].sort((a, b) => {
      const score = (p: Peak) =>
        (p.id === selectedPeakId ? 100 : 0) +
        (summitedPeakIds.has(p.id) ? 20 : 0) +
        (p.isSimorgh ? 10 : 0) +
        p.elevation / 10000;
      return score(a) - score(b);
    });

    for (const peak of sorted) {
      const isSelected = peak.id === selectedPeakId;
      const isSummited = summitedPeakIds.has(peak.id);
      const showLabel =
        isSelected ||
        (zoomLevel <= 7 && LANDMARK_SLUGS.has(peak.slug)) ||
        (zoomLevel >= 9 && (peak.isSimorgh || peak.elevation >= 3500)) ||
        (zoomLevel >= 11 && peak.elevation >= 2600);

      const icon = L.divIcon({
        className: "simorgh-peak-divicon",
        html: buildPeakIconHtml(peak, { isSelected, isSummited, showLabel }),
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([peak.lat, peak.lng], {
        icon,
        zIndexOffset: isSelected ? 1000 : isSummited ? 300 : peak.isSimorgh ? 200 : 0,
      });

      if (!isSelected) {
        marker.bindTooltip(
          `<span dir="rtl">${escapeHtml(peak.nameFa)} · ${formatPersianNumber(peak.elevation)} متر</span>`,
          {
            direction: "top",
            offset: [0, -10],
            className: "simorgh-map-tooltip",
          }
        );
      }

      marker.on("click", () => {
        onSelectRef.current(peak);
      });

      marker.on("dblclick", () => {
        onSelectRef.current(peak);
        mapRef.current?.flyTo([peak.lat, peak.lng], 12, { duration: 0.7 });
      });

      marker.addTo(layer);
    }
  }, [mapReady, peaks, summitedPeakIds, selectedPeakId, zoomLevel]);

  const handleResetView = () => {
    if (!mapRef.current || !leafletRef.current || peaks.length === 0) return;
    const L = leafletRef.current;
    const bounds = L.latLngBounds(peaks.map((p) => [p.lat, p.lng] as [number, number]));
    mapRef.current.flyToBounds(bounds, { padding: [30, 30], maxZoom: 10, duration: 0.7 });
  };

  const handleFocusSelected = () => {
    if (!mapRef.current || !selectedPeak) return;
    mapRef.current.flyTo([selectedPeak.lat, selectedPeak.lng], 11, { duration: 0.75 });
  };

  return (
    <div className="panel rounded-2xl overflow-hidden">
      {/* Clean Header & Accurate Color Legend */}
      <div className="px-4 py-3 border-b border-[#232c3b] flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-xs font-extrabold text-[#f5f3ee] flex items-center gap-1.5">
            <Mountain className="w-3.5 h-3.5 text-[#e85d2a]" />
            نقشه ماهواره‌ای و توپوگرافی قله‌های ایران
          </h3>
          <p className="text-[11px] text-[#7c889a] tabular-nums mt-0.5">
            {formatPersianNumber(peaks.length)} قله روی نقشه · زوم لمسی و انتخاب مستقیم قله
          </p>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-[#a8b3c2]">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#f0c259]" />
            سیمرغ فتح‌شده
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2ea87c]" />
            فتح‌شده
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-[2px] rotate-45 border-[1.5px] border-[#f0c259] bg-[#0c111a]" />
            سیمرغ
          </span>
        </div>
      </div>

      {/* Interactive Real Map Viewport */}
      <div
        className={`simorgh-leaflet-wrap mode-${mapStyle} relative h-[350px] sm:h-[400px] lg:h-[435px] w-full bg-[#070b12] overflow-hidden`}
      >
        {/* Leaflet Mount Node */}
        <div ref={containerRef} className="w-full h-full z-0" />

        {/* Subtle Inner Frame Vignette for Deep Obsidian Integration */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[400] shadow-[inset_0_0_28px_rgba(7,11,18,0.65)]"
        />

        {/* Loading Shimmer before Leaflet mounts */}
        {!mapReady && (
          <div className="absolute inset-0 z-[450] bg-[#080c14] flex flex-col items-center justify-center gap-2 text-xs text-[#7c889a]">
            <Satellite className="w-5 h-5 text-[#e85d2a] animate-pulse" />
            <span>در حال بارگذاری نقشه ماهواره‌ای...</span>
          </div>
        )}

        {/* Top-Right Floating Layer Switcher (Satellite / Topo / Dark) */}
        <div className="absolute top-3 right-3 z-[500] inline-flex items-center gap-0.5 p-1 rounded-xl bg-[#0b1019]/84 backdrop-blur-xl border border-white/[0.12] shadow-[0_8px_24px_-6px_rgba(0,0,0,0.8)]">
          {(["satellite", "topo", "dark"] as MapStyleKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setMapStyle(key)}
              aria-pressed={mapStyle === key}
              className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                mapStyle === key
                  ? "bg-[#e85d2a] text-white shadow-sm"
                  : "text-[#c5cfdc] hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              {key === "satellite" && <Satellite className="w-3 h-3" />}
              {key === "topo" && <Layers className="w-3 h-3" />}
              {MAP_STYLES[key].label}
            </button>
          ))}
        </div>

        {/* Top-Left Floating Alpine Zoom & Camera Cockpit */}
        <div className="absolute top-3 left-3 z-[500] flex flex-col gap-1.5">
          <div className="flex flex-col rounded-xl overflow-hidden bg-[#0b1019]/84 backdrop-blur-xl border border-white/[0.12] shadow-[0_8px_24px_-6px_rgba(0,0,0,0.8)] divide-y divide-white/[0.08]">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              aria-label="بزرگ‌نمایی"
              className="w-9 h-9 flex items-center justify-center text-[#e2e8f0] hover:text-white hover:bg-white/[0.08] transition"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              aria-label="کوچک‌نمایی"
              className="w-9 h-9 flex items-center justify-center text-[#e2e8f0] hover:text-white hover:bg-white/[0.08] transition"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>

          {selectedPeak && (
            <button
              type="button"
              onClick={handleFocusSelected}
              title="زوم روی قله انتخاب‌شده"
              aria-label="زوم روی قله انتخاب‌شده"
              className="w-9 h-9 rounded-xl bg-[#0b1019]/84 backdrop-blur-xl border border-white/[0.12] text-[#f0c259] hover:text-white hover:border-[#e85d2a]/60 flex items-center justify-center shadow-[0_8px_24px_-6px_rgba(0,0,0,0.8)] transition"
            >
              <Crosshair className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleResetView}
            title="نمای کلی قله‌ها"
            aria-label="نمای کلی قله‌ها"
            className="w-9 h-9 rounded-xl bg-[#0b1019]/84 backdrop-blur-xl border border-white/[0.12] text-[#c5cfdc] hover:text-white hover:bg-white/[0.08] flex items-center justify-center shadow-[0_8px_24px_-6px_rgba(0,0,0,0.8)] transition"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Bottom-Right Live GPS Coordinates HUD */}
        {selectedPeak && (
          <div
            dir="ltr"
            className="absolute bottom-3 right-3 z-[500] px-2.5 py-1 rounded-lg bg-[#0b1019]/82 backdrop-blur-md border border-white/[0.1] text-[10px] font-semibold text-[#c5cfdc] tabular-nums pointer-events-none"
          >
            {selectedPeak.lat.toFixed(4)}° N · {selectedPeak.lng.toFixed(4)}° E
          </div>
        )}
      </div>

      {/* Selected Peak Telemetry Strip + External Maps Navigation */}
      {selectedPeak && (
        <div
          dir="rtl"
          className="px-4 py-3 border-t border-[#232c3b] bg-[#121720] flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-extrabold text-[#f5f3ee]">
                {selectedPeak.nameFa}
              </span>
              {selectedPeak.isSimorgh && (
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#d9a441]/14 text-[#f0c259] border border-[#d9a441]/30 font-semibold">
                  سیمرغ {selectedPeak.province}
                </span>
              )}
              {summitedPeakIds.has(selectedPeak.id) && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#4ec99b] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  فتح‌شده
                </span>
              )}
            </div>
            <div className="text-xs text-[#a8b3c2] tabular-nums mt-0.5">
              {formatPersianNumber(selectedPeak.elevation)} متر · {selectedPeak.province} ·{" "}
              {selectedPeak.range}
            </div>
          </div>

          <a
            href={`https://www.google.com/maps?q=${selectedPeak.lat},${selectedPeak.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 min-h-[34px] px-3 rounded-xl bg-[#1a212e] hover:bg-[#242e40] border border-[#2c3749] text-xs font-bold text-[#f5f3ee] inline-flex items-center gap-1.5 transition"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#e85d2a]" />
            مسیریابی
          </a>
        </div>
      )}
    </div>
  );
}
