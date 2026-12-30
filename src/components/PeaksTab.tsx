"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Compass, List, Map, Mountain, Plus, Search, Users } from "lucide-react";
import { SimorghCrest } from "@/components/Icons";
import { IranPeaksMap } from "@/components/IranPeaksMap";
import { DIFFICULTY_META, formatPersianNumber } from "@/lib/gamification";
import { getPeakImage } from "@/lib/peak-media";
import type { Peak } from "@/types";

interface Props {
  peaks: Peak[];
  summitedPeakIds: Set<number>;
  peakStatsMap: Record<number, { ascentCount: number; uniqueClimbers: number }>;
  onQuickLogPeak: (peakId: number) => void;
}

type FilterMode =
  | "all"
  | "simorgh"
  | "mazandaran"
  | "tehran_alborz"
  | "khorasan"
  | "zagros"
  | "northwest"
  | "north_east"
  | "4000m"
  | "summited"
  | "remaining";

const ZAGROS_PROVINCES = new Set([
  "لرستان",
  "همدان",
  "کرمانشاه",
  "کردستان",
  "ایلام",
  "چهارمحال و بختیاری",
  "کهگیلویه و بویراحمد",
  "فارس",
  "خوزستان",
  "اصفهان",
  "مرکزی",
]);

const NORTHWEST_PROVINCES = new Set([
  "آذربایجان غربی",
  "آذربایجان شرقی",
  "اردبیل",
  "زنجان",
]);

const GILAN_GOLESTAN_SEMNAN = new Set(["گیلان", "گلستان", "سمنان"]);

function normalizeFaSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\s]+/g, " ")
    .trim();
}

export function PeaksTab({
  peaks,
  summitedPeakIds,
  peakStatsMap,
  onQuickLogPeak,
}: Props) {
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [filter, setFilter] = useState<FilterMode>("simorgh");
  const [query, setQuery] = useState("");
  const [selectedPeak, setSelectedPeak] = useState<Peak | null>(
    peaks.find((p) => p.slug === "damavand") || peaks[0] || null
  );

  const simorghPeaks = useMemo(() => peaks.filter((p) => p.isSimorgh), [peaks]);
  const simorghCompleted = useMemo(
    () => simorghPeaks.filter((p) => summitedPeakIds.has(p.id)).length,
    [simorghPeaks, summitedPeakIds]
  );
  const simorghPct = Math.round((simorghCompleted / Math.max(1, simorghPeaks.length)) * 100);

  const mazandaranCount = useMemo(
    () => peaks.filter((p) => p.province === "مازندران").length,
    [peaks]
  );
  const tehranAlborzCount = useMemo(
    () =>
      peaks.filter(
        (p) => p.province === "تهران" || p.province === "البرز" || p.province === "قزوین"
      ).length,
    [peaks]
  );
  const khorasanCount = useMemo(
    () => peaks.filter((p) => p.province.includes("خراسان")).length,
    [peaks]
  );
  const zagrosCount = useMemo(
    () => peaks.filter((p) => ZAGROS_PROVINCES.has(p.province)).length,
    [peaks]
  );
  const northwestCount = useMemo(
    () => peaks.filter((p) => NORTHWEST_PROVINCES.has(p.province)).length,
    [peaks]
  );
  const northEastCount = useMemo(
    () => peaks.filter((p) => GILAN_GOLESTAN_SEMNAN.has(p.province)).length,
    [peaks]
  );

  const filteredPeaks = useMemo(() => {
    const q = normalizeFaSearch(query);
    return peaks.filter((p) => {
      if (filter === "simorgh" && !p.isSimorgh) return false;
      if (filter === "mazandaran" && p.province !== "مازندران") return false;
      if (
        filter === "tehran_alborz" &&
        p.province !== "تهران" &&
        p.province !== "البرز" &&
        p.province !== "قزوین"
      )
        return false;
      if (filter === "khorasan" && !p.province.includes("خراسان")) return false;
      if (filter === "zagros" && !ZAGROS_PROVINCES.has(p.province)) return false;
      if (filter === "northwest" && !NORTHWEST_PROVINCES.has(p.province)) return false;
      if (filter === "north_east" && !GILAN_GOLESTAN_SEMNAN.has(p.province)) return false;
      if (filter === "4000m" && p.elevation < 4000) return false;
      if (filter === "summited" && !summitedPeakIds.has(p.id)) return false;
      if (filter === "remaining" && summitedPeakIds.has(p.id)) return false;
      if (q) {
        const hay = normalizeFaSearch(
          `${p.nameFa} ${p.province} ${p.range} ${p.standardRoute} ${p.nameEn}`
        );
        return hay.includes(q);
      }
      return true;
    });
  }, [peaks, filter, query, summitedPeakIds]);

  return (
    <div className="space-y-4 pb-6">
      {/* Simorgh Challenge Banner with Clean Progress Scale */}
      <section className="panel rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#d9a441]/14 border border-[#d9a441]/35 text-[#d9a441] flex items-center justify-center shrink-0">
              <SimorghCrest className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#f5f3ee]">طرح ملی سیمرغ ایران</h2>
              <p className="text-xs text-[#a8b3c2] tabular-nums">
                {formatPersianNumber(simorghCompleted)} از {formatPersianNumber(simorghPeaks.length)} قله بلند استان‌ها
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xl font-bold text-[#d9a441] tabular-nums">
              {formatPersianNumber(simorghPct)}٪
            </span>
            <div className="flex lg:hidden bg-[#0a0d12] rounded-xl p-0.5 border border-[#232c3b]">
              <button
                onClick={() => setViewMode("map")}
                aria-pressed={viewMode === "map"}
                aria-label="نمای نقشه"
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition ${
                  viewMode === "map" ? "bg-[#1a212e] text-[#f5f3ee]" : "text-[#7c889a]"
                }`}
              >
                <Map className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                aria-pressed={viewMode === "list"}
                aria-label="نمای لیست"
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition ${
                  viewMode === "list" ? "bg-[#1a212e] text-[#f5f3ee]" : "text-[#7c889a]"
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div>
          <div className="w-full h-2 rounded-full bg-[#1a212e] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#d9a441] transition-all duration-500"
              style={{ width: `${Math.max(4, simorghPct)}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-[#7c889a] tabular-nums mt-1.5">
            <span>شروع</span>
            <span>۱۰ استان</span>
            <span>۲۰ استان</span>
            <span>۳۱ استان (افسانه)</span>
          </div>
        </div>
      </section>

      {/* Clean Full-Width Filter Pills (ZERO clipping on mobile!) */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ["simorgh", `طرح سیمرغ (${formatPersianNumber(simorghPeaks.length)})`],
            ["all", `همه (${formatPersianNumber(peaks.length)})`],
            ["tehran_alborz", `تهران و البرز (${formatPersianNumber(tehranAlborzCount)})`],
            ["mazandaran", `مازندران (${formatPersianNumber(mazandaranCount)})`],
            ["zagros", `لرستان و زاگرس (${formatPersianNumber(zagrosCount)})`],
            ["khorasan", `خراسان (${formatPersianNumber(khorasanCount)})`],
            ["north_east", `گیلان، گلستان و سمنان (${formatPersianNumber(northEastCount)})`],
            ["northwest", `آذربایجان و زنجان (${formatPersianNumber(northwestCount)})`],
            ["4000m", "+۴۰۰۰ متر"],
            ["summited", "فتح‌شده"],
          ] as Array<[FilterMode, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`min-h-[36px] px-3 rounded-xl text-xs font-bold border transition ${
              filter === key
                ? "bg-[#e85d2a]/16 border-[#e85d2a] text-[#f5f3ee]"
                : "bg-[#121720] border-[#232c3b] text-[#a8b3c2] hover:text-[#f5f3ee] hover:border-[#323f54]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Responsive Desktop Split: Map + Selected Peak Card on side, Directory beside */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 space-y-4">
          {/* Interactive Map (always shown on desktop, toggleable on mobile) */}
          <div className={viewMode === "map" ? "block" : "hidden lg:block"}>
            <IranPeaksMap
              peaks={filteredPeaks}
              summitedPeakIds={summitedPeakIds}
              selectedPeakId={selectedPeak?.id ?? null}
              onSelectPeak={(p) => setSelectedPeak(p)}
            />
          </div>

          {/* Photographic Selected Peak Hero Detail Card */}
          {selectedPeak && (
            <section className="panel rounded-2xl overflow-hidden">
              <div className="relative h-44 sm:h-48 overflow-hidden bg-[#0a0d12]">
                <img
                  src={getPeakImage(selectedPeak)}
                  alt={`قله ${selectedPeak.nameFa}`}
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#121720] via-[#121720]/45 to-black/20" />

                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  {selectedPeak.isSimorgh && (
                    <span className="text-[11px] px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-md text-[#f0c259] border border-[#d9a441]/40 font-bold">
                      سیمرغ {selectedPeak.province}
                    </span>
                  )}
                  <span
                    className={`text-[11px] px-2.5 py-1 rounded-lg backdrop-blur-md border font-bold ${
                      DIFFICULTY_META[selectedPeak.difficulty].color
                    }`}
                  >
                    {DIFFICULTY_META[selectedPeak.difficulty].shortFa}
                  </span>
                </div>

                <div className="absolute bottom-3 inset-x-4 flex items-end justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-black text-[#f5f3ee]">
                      قله {selectedPeak.nameFa}
                    </h3>
                    <p className="text-xs text-[#d0d8e2]">
                      استان {selectedPeak.province} · رشته‌کوه {selectedPeak.range}
                    </p>
                  </div>
                  <div className="text-left shrink-0 tabular-nums">
                    <div className="text-xl font-bold text-[#f5f3ee]">
                      {formatPersianNumber(selectedPeak.elevation)} متر
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 space-y-3.5">
                <p className="text-xs text-[#a8b3c2] leading-relaxed">
                  {selectedPeak.description}
                </p>

                <div className="pt-3 border-t border-[#232c3b] grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-[#7c889a] flex items-center gap-1 mb-0.5">
                      <Compass className="w-3.5 h-3.5 text-[#e85d2a]" />
                      مسیر استاندارد
                    </div>
                    <div className="text-[#f5f3ee] font-semibold">{selectedPeak.standardRoute}</div>
                  </div>
                  <div>
                    <div className="text-[#7c889a] flex items-center gap-1 mb-0.5">
                      <Users className="w-3.5 h-3.5 text-[#d9a441]" />
                      آمار باشگاه ما
                    </div>
                    <div className="text-[#f5f3ee] font-semibold tabular-nums">
                      {formatPersianNumber(peakStatsMap[selectedPeak.id]?.uniqueClimbers || 0)} هم‌نورد (
                      {formatPersianNumber(peakStatsMap[selectedPeak.id]?.ascentCount || 0)} صعود)
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => onQuickLogPeak(selectedPeak.id)}
                  className="w-full min-h-[44px] rounded-xl bg-[#e85d2a] hover:bg-[#f26f3e] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
                >
                  <Plus className="w-4 h-4" />
                  ثبت صعود برای قله {selectedPeak.nameFa}
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Peak Directory Column */}
        <section className="lg:col-span-5 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#7c889a] absolute right-3 top-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در نام قله، استان، منطقه یا روستا (مثلاً ارفع‌کوه، سوادکوه، هراز)..."
              className="w-full min-h-[42px] pr-9 pl-3 rounded-xl bg-[#121720] border border-[#232c3b] text-xs text-[#f5f3ee] placeholder:text-[#7c889a] focus:border-[#e85d2a] focus:outline-none"
            />
          </div>

          {filteredPeaks.length === 0 ? (
            <div className="panel rounded-2xl p-6 text-center space-y-2">
              <Mountain className="w-6 h-6 text-[#7c889a] mx-auto" />
              <p className="text-xs text-[#a8b3c2]">قله‌ای با این فیلتر پیدا نشد.</p>
              <button
                onClick={() => {
                  setFilter("all");
                  setQuery("");
                }}
                className="text-xs text-[#e85d2a] font-bold"
              >
                نمایش همه قله‌ها
              </button>
            </div>
          ) : (
            <div className="panel rounded-2xl divide-y divide-[#232c3b] overflow-hidden lg:max-h-[680px] lg:overflow-y-auto">
              {filteredPeaks.map((peak) => {
                const summited = summitedPeakIds.has(peak.id);
                const active = selectedPeak?.id === peak.id;
                return (
                  <button
                    key={peak.id}
                    onClick={() => setSelectedPeak(peak)}
                    className={`w-full text-right px-3.5 py-3 transition flex items-center justify-between gap-3 ${
                      active ? "bg-[#1a212e]" : "hover:bg-[#161c27]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                          summited
                            ? "bg-[#2ea87c]/15 text-[#4ec99b] border-[#2ea87c]/35"
                            : peak.isSimorgh
                            ? "bg-[#d9a441]/14 text-[#d9a441] border-[#d9a441]/30"
                            : "bg-[#1a212e] text-[#7c889a] border-[#232c3b]"
                        }`}
                      >
                        {summited ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : peak.isSimorgh ? (
                          <SimorghCrest className="w-4 h-4" />
                        ) : (
                          <Mountain className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#f5f3ee] truncate">
                            {peak.nameFa}
                          </span>
                          {peak.isSimorgh && (
                            <span className="text-[11px] text-[#d9a441] font-semibold">سیمرغ</span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#7c889a] truncate">
                          {peak.province} · {peak.range}
                        </div>
                      </div>
                    </div>
                    <div className="text-left shrink-0 tabular-nums">
                      <div className="text-xs font-extrabold text-[#f5f3ee]">
                        {formatPersianNumber(peak.elevation)} متر
                      </div>
                      <div className="text-[11px] text-[#7c889a]">
                        {formatPersianNumber(peakStatsMap[peak.id]?.ascentCount || 0)} صعود
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
