"use client";

import { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Compass,
  Droplets,
  FileUp,
  Mountain,
  Search,
  Snowflake,
  UploadCloud,
  Zap,
} from "lucide-react";
import { ElevationProfileChart } from "@/components/ElevationProfileChart";
import { SimorghCrest } from "@/components/Icons";
import {
  calculateAscentXp,
  detectSeasonFromDate,
  DIFFICULTY_META,
  formatPersianNumber,
  SEASON_META,
} from "@/lib/gamification";
import type {
  Ascent,
  BadgeDefinition,
  DifficultyGrade,
  GpxAnalysis,
  Peak,
  Season,
  TrailConditions,
  User,
} from "@/types";

interface Props {
  peaks: Peak[];
  currentUser: User;
  summitedPeakIds: Set<number>;
  initialPeakId?: number | null;
  authHeaders: Record<string, string>;
  onSuccess: (payload: {
    ascent: Ascent;
    leveledUp: boolean;
    newlyUnlockedBadges: BadgeDefinition[];
    status: "verified" | "pending";
  }) => void;
}

export function LogAscentTab({
  peaks,
  currentUser,
  summitedPeakIds,
  initialPeakId,
  authHeaders,
  onSuccess,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [peakQuery, setPeakQuery] = useState("");
  const [selectedPeakId, setSelectedPeakId] = useState<number>(
    initialPeakId || peaks.find((p) => p.slug === "tochal")?.id || peaks[0]?.id || 1
  );
  const [ascentDate, setAscentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [season, setSeason] = useState<Season>(() =>
    detectSeasonFromDate(new Date().toISOString().slice(0, 10))
  );
  const [difficulty, setDifficulty] = useState<DifficultyGrade>(3);
  const [distanceKm, setDistanceKm] = useState<number>(14);
  const [elevationGainM, setElevationGainM] = useState<number>(1350);
  const [durationMinutes, setDurationMinutes] = useState<number>(380);
  const [routeName, setRouteName] = useState("");
  const [notes, setNotes] = useState("");
  const [conditions, setConditions] = useState<TrailConditions>({
    snowLevel: "light",
    waterSource: "available",
    cellSignal: "weak",
    wind: "moderate",
  });

  const [gpxAnalysis, setGpxAnalysis] = useState<GpxAnalysis | null>(null);
  const [gpxLoading, setGpxLoading] = useState(false);
  const [gpxError, setGpxError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const selectedPeak = useMemo(
    () => peaks.find((p) => p.id === selectedPeakId) || peaks[0],
    [peaks, selectedPeakId]
  );

  const filteredPeaks = useMemo(() => {
    const norm = (s: string) =>
      s
        .toLowerCase()
        .replace(/ي/g, "ی")
        .replace(/ك/g, "ک")
        .replace(/[\u200c\s]+/g, " ")
        .trim();
    const q = norm(peakQuery);
    if (!q) return peaks.slice(0, 14);
    return peaks
      .filter((p) =>
        norm(`${p.nameFa} ${p.province} ${p.range} ${p.standardRoute} ${p.nameEn}`).includes(q)
      )
      .slice(0, 20);
  }, [peaks, peakQuery]);

  const willAutoVerify =
    Boolean(gpxAnalysis) || currentUser.role === "leader" || currentUser.role === "admin";

  const xpPreview = useMemo(() => {
    if (!selectedPeak) return null;
    return calculateAscentXp({
      peakElevation: selectedPeak.elevation,
      elevationGainM: Number(elevationGainM) || 0,
      distanceKm: Number(distanceKm) || 0,
      difficulty,
      season,
      isVerifiedOrGpx: willAutoVerify,
      isFirstTimePeak: !summitedPeakIds.has(selectedPeak.id),
    });
  }, [
    selectedPeak,
    elevationGainM,
    distanceKm,
    difficulty,
    season,
    willAutoVerify,
    summitedPeakIds,
  ]);

  const applyGpxAnalysis = (analysis: GpxAnalysis) => {
    setGpxAnalysis(analysis);
    setDistanceKm(analysis.distanceKm);
    setElevationGainM(analysis.elevationGainM);
    setDurationMinutes(analysis.durationMinutes);
    if (analysis.startTime) {
      const dateStr = analysis.startTime.slice(0, 10);
      setAscentDate(dateStr);
      setSeason(detectSeasonFromDate(dateStr));
    }
    if (analysis.matchedPeaks.length > 0) {
      const best = analysis.matchedPeaks[0];
      setSelectedPeakId(best.peakId);
      const matchedPeak = peaks.find((p) => p.id === best.peakId);
      if (matchedPeak) {
        setDifficulty(matchedPeak.difficulty);
        setRouteName(matchedPeak.standardRoute);
      }
    }
  };

  const handleFileUpload = async (file: File) => {
    setGpxLoading(true);
    setGpxError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/gpx/parse", { method: "POST", body: formData });
      const data = (await res.json()) as { error?: string; analysis?: GpxAnalysis };
      if (!res.ok || !data.analysis) throw new Error(data.error || "خطا در تحلیل فایل GPX");
      applyGpxAnalysis(data.analysis);
    } catch (err) {
      setGpxError(err instanceof Error ? err.message : "خطا در خواندن فایل GPX");
    } finally {
      setGpxLoading(false);
    }
  };

  const handleSampleGpx = async (sample: "tochal" | "damavand") => {
    setGpxLoading(true);
    setGpxError(null);
    try {
      const res = await fetch(`/api/gpx/parse?sample=${sample}`, { method: "POST" });
      const data = (await res.json()) as { error?: string; analysis?: GpxAnalysis };
      if (!res.ok || !data.analysis) throw new Error(data.error || "خطا در دریافت ترک نمونه");
      applyGpxAnalysis(data.analysis);
    } catch (err) {
      setGpxError(err instanceof Error ? err.message : "خطا");
    } finally {
      setGpxLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeak) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/ascents", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          peakId: selectedPeak.id,
          ascentDate,
          season,
          difficulty,
          distanceKm: Number(distanceKm),
          elevationGainM: Number(elevationGainM),
          durationMinutes: Number(durationMinutes),
          routeName: routeName.trim() || selectedPeak.standardRoute,
          notes: notes.trim() || null,
          source: gpxAnalysis ? "gpx" : "manual",
          gpxSummary: gpxAnalysis
            ? JSON.stringify({
                fileName: gpxAnalysis.fileName,
                maxElevationM: gpxAnalysis.maxElevationM,
              })
            : null,
          conditions,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        ascent?: Ascent;
        leveledUp?: boolean;
        newlyUnlockedBadges?: BadgeDefinition[];
        status?: "verified" | "pending";
      };
      if (!res.ok || !data.ascent) throw new Error(data.error || "ثبت صعود با خطا مواجه شد");
      setNotes("");
      setGpxAnalysis(null);
      onSuccess({
        ascent: data.ascent,
        leveledUp: Boolean(data.leveledUp),
        newlyUnlockedBadges: data.newlyUnlockedBadges || [],
        status: data.status || "verified",
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "خطای غیرمنتظره");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-4 pb-6 items-start">
      {/* Right Column (Desktop): GPX Upload + Peak Selector */}
      <div className="lg:col-span-6 space-y-4">
        <section className="panel rounded-2xl p-4 space-y-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#e85d2a]/14 border border-[#e85d2a]/30 text-[#e85d2a] flex items-center justify-center shrink-0">
              <FileUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#f5f3ee]">آپلود هوشمند ترک GPX</h2>
              <p className="text-xs text-[#a8b3c2]">
                تشخیص خودکار قله، تأیید فوری و <span className="text-[#4ec99b] font-bold">۱۵٪ XP بیشتر</span>
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".gpx,application/gpx+xml,text/xml"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileUpload(f);
            }}
          />

          {/* Full-width tactile Dropzone */}
          <button
            type="button"
            disabled={gpxLoading}
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-4 px-4 rounded-xl border border-dashed border-[#323f54] hover:border-[#e85d2a] bg-[#0d1118] hover:bg-[#141a24] transition flex flex-col items-center justify-center gap-1.5 text-center"
          >
            <UploadCloud className="w-5 h-5 text-[#e85d2a]" />
            <span className="text-xs font-bold text-[#f5f3ee]">
              {gpxLoading ? "در حال آنالیز ترک GPS..." : "انتخاب فایل GPX از ساعت ورزشی یا گوشی"}
            </span>
            <span className="text-[11px] text-[#7c889a]">
              پشتیبانی از فایل‌های Garmin، Suunto، Wikiloc و Strava
            </span>
          </button>

          {/* Perfectly balanced 2-column sample tracks */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={gpxLoading}
              onClick={() => handleSampleGpx("damavand")}
              className="min-h-[40px] px-3 rounded-xl bg-[#d9a441]/12 hover:bg-[#d9a441]/20 border border-[#d9a441]/30 text-[#e5ba62] text-xs font-bold transition tabular-nums"
            >
              تست GPX دماوند (۵٬۶۱۰ متر)
            </button>
            <button
              type="button"
              disabled={gpxLoading}
              onClick={() => handleSampleGpx("tochal")}
              className="min-h-[40px] px-3 rounded-xl bg-[#1a212e] hover:bg-[#232c3d] border border-[#2c3749] text-[#f5f3ee] text-xs font-bold transition tabular-nums"
            >
              تست GPX توچال (۳٬۹۶۴ متر)
            </button>
          </div>

          {gpxError && (
            <p className="text-xs text-[#ef7b88] bg-[#e04f5f]/12 border border-[#e04f5f]/30 rounded-xl p-2.5">
              {gpxError}
            </p>
          )}

          {gpxAnalysis && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between text-xs bg-[#2ea87c]/12 border border-[#2ea87c]/30 text-[#4ec99b] rounded-xl px-3 py-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="truncate tabular-nums">
                    <strong>{gpxAnalysis.fileName}</strong> ({formatPersianNumber(gpxAnalysis.pointCount)} نقطه)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setGpxAnalysis(null)}
                  className="text-xs text-[#a8b3c2] hover:text-[#f5f3ee] underline shrink-0 mr-2"
                >
                  حذف
                </button>
              </div>

              {gpxAnalysis.matchedPeaks.length > 0 && (
                <div className="flex items-center gap-2 text-xs bg-[#d9a441]/12 border border-[#d9a441]/30 text-[#e5ba62] rounded-xl px-3 py-2">
                  <Compass className="w-4 h-4 shrink-0" />
                  <span className="tabular-nums">
                    قله شناسایی‌شده: <strong>{gpxAnalysis.matchedPeaks[0].nameFa}</strong> (فاصله تا رأس:{" "}
                    {formatPersianNumber(gpxAnalysis.matchedPeaks[0].distanceFromSummitM)} متر)
                  </span>
                </div>
              )}

              <ElevationProfileChart
                profile={gpxAnalysis.profile}
                maxElevationM={gpxAnalysis.maxElevationM}
                minElevationM={gpxAnalysis.minElevationM}
                distanceKm={gpxAnalysis.distanceKm}
              />
            </div>
          )}
        </section>

        {/* Peak Picker */}
        <section className="panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-extrabold text-[#f5f3ee] flex items-center gap-1.5">
              <Mountain className="w-4 h-4 text-[#e85d2a]" />
              انتخاب قله صعودشده
            </label>
            {selectedPeak && !summitedPeakIds.has(selectedPeak.id) && (
              <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#d9a441]/14 text-[#e5ba62] border border-[#d9a441]/30 font-semibold tabular-nums">
                +۱۵۰ XP اولین فتح
              </span>
            )}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#7c889a] absolute right-3 top-3" />
            <input
              type="text"
              value={peakQuery}
              onChange={(e) => setPeakQuery(e.target.value)}
              placeholder="جستجوی قله، استان یا منطقه (دماوند، ارفع‌کوه، شاهدژ، سوادکوه...)..."
              className="w-full min-h-[42px] pr-9 pl-3 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-[#f5f3ee] placeholder:text-[#7c889a] focus:border-[#e85d2a] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto py-0.5">
            {filteredPeaks.map((peak) => {
              const active = peak.id === selectedPeakId;
              return (
                <button
                  key={peak.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedPeakId(peak.id);
                    setDifficulty(peak.difficulty);
                    setRouteName(peak.standardRoute);
                  }}
                  className={`min-h-[34px] text-xs px-2.5 py-1 rounded-lg border transition flex items-center gap-1.5 tabular-nums ${
                    active
                      ? "bg-[#e85d2a]/16 border-[#e85d2a] text-[#f5f3ee] font-bold"
                      : "bg-[#1a212e] border-[#232c3b] text-[#a8b3c2] hover:border-[#323f54]"
                  }`}
                >
                  {peak.isSimorgh && <SimorghCrest className="w-3.5 h-3.5 text-[#d9a441]" />}
                  <span>{peak.nameFa}</span>
                  <span className="text-[11px] text-[#7c889a]">
                    {formatPersianNumber(peak.elevation)} متر
                  </span>
                </button>
              );
            })}
          </div>

          {selectedPeak && (
            <div className="pt-2.5 border-t border-[#232c3b] flex items-center justify-between text-xs">
              <span className="text-[#a8b3c2]">
                قله انتخابی: <strong className="text-[#f5f3ee]">{selectedPeak.nameFa}</strong> ({selectedPeak.province})
              </span>
              <span className="font-extrabold text-[#d9a441] tabular-nums">
                {formatPersianNumber(selectedPeak.elevation)} متر
              </span>
            </div>
          )}
        </section>
      </div>

      {/* Left Column (Desktop): Ascent Telemetry, Conditions & Live XP Calculator */}
      <div className="lg:col-span-6 space-y-4">
        <section className="panel rounded-2xl p-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#a8b3c2] mb-1.5">تاریخ صعود</label>
              <input
                type="date"
                value={ascentDate}
                onChange={(e) => {
                  setAscentDate(e.target.value);
                  setSeason(detectSeasonFromDate(e.target.value));
                }}
                className="w-full h-11 px-3 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-[#f5f3ee] tabular-nums"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-xs text-[#a8b3c2] mb-1.5">فصل صعود</label>
              <div className="relative">
                <select
                  value={season}
                  onChange={(e) => setSeason(e.target.value as Season)}
                  className="alpine-select appearance-none w-full"
                >
                  {(Object.keys(SEASON_META) as Season[]).map((s) => (
                    <option key={s} value={s}>
                      {SEASON_META[s].labelFa}
                      {SEASON_META[s].multiplier > 1 ? ` (×${SEASON_META[s].multiplier} امتیاز)` : ""}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#7c889a] absolute left-3 top-3.5 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs text-[#a8b3c2] mb-1.5">ارتفاع‌گیری (متر)</label>
              <input
                type="number"
                min={0}
                max={10000}
                value={elevationGainM}
                onChange={(e) => setElevationGainM(Number(e.target.value))}
                className="w-full h-11 px-2.5 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-[#f5f3ee] text-center font-bold tabular-nums"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-xs text-[#a8b3c2] mb-1.5">مسافت (ک‌م)</label>
              <input
                type="number"
                step="0.1"
                min={0.1}
                max={300}
                value={distanceKm}
                onChange={(e) => setDistanceKm(Number(e.target.value))}
                className="w-full h-11 px-2.5 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-[#f5f3ee] text-center font-bold tabular-nums"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-xs text-[#a8b3c2] mb-1.5">مدت (دقیقه)</label>
              <input
                type="number"
                min={15}
                max={10000}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full h-11 px-2.5 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-[#f5f3ee] text-center font-bold tabular-nums"
                dir="ltr"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#a8b3c2] mb-1.5">درجه سختی برنامه</label>
            <div className="grid grid-cols-5 gap-1.5">
              {([1, 2, 3, 4, 5] as DifficultyGrade[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={difficulty === g}
                  onClick={() => setDifficulty(g)}
                  className={`min-h-[46px] px-1 rounded-xl border text-[11px] font-bold transition tabular-nums ${
                    difficulty === g
                      ? DIFFICULTY_META[g].color
                      : "bg-[#1a212e] border-[#232c3b] text-[#a8b3c2]"
                  }`}
                >
                  <div>{DIFFICULTY_META[g].shortFa}</div>
                  <div className="text-[11px] opacity-80">×{DIFFICULTY_META[g].multiplier}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Trail Conditions */}
          <div className="pt-3 border-t border-[#232c3b] space-y-2">
            <div className="text-xs font-bold text-[#f5f3ee]">گزارش وضعیت مسیر</div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="relative">
                <Snowflake className="w-3.5 h-3.5 text-[#5c9ce6] absolute right-3 top-3.5 pointer-events-none" />
                <select
                  value={conditions.snowLevel || "none"}
                  onChange={(e) =>
                    setConditions({
                      ...conditions,
                      snowLevel: e.target.value as TrailConditions["snowLevel"],
                    })
                  }
                  className="alpine-select appearance-none w-full !pr-9"
                >
                  <option value="none">بدون برف</option>
                  <option value="light">برف سبک / پراکنده</option>
                  <option value="heavy">برف سنگین (برف‌کوبی)</option>
                  <option value="icy">یخ‌زده (نیاز به یخ‌شکن)</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[#7c889a] absolute left-2.5 top-3.5 pointer-events-none" />
              </div>
              <div className="relative">
                <Droplets className="w-3.5 h-3.5 text-[#2ea87c] absolute right-3 top-3.5 pointer-events-none" />
                <select
                  value={conditions.waterSource || "available"}
                  onChange={(e) =>
                    setConditions({
                      ...conditions,
                      waterSource: e.target.value as TrailConditions["waterSource"],
                    })
                  }
                  className="alpine-select appearance-none w-full !pr-9"
                >
                  <option value="available">چشمه پرآب و فعال</option>
                  <option value="seasonal">چشمه فصلی / کم‌آب</option>
                  <option value="none">بدون منبع آب</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[#7c889a] absolute left-2.5 top-3.5 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs text-[#a8b3c2]">مسیر صعود و گزارش کوتاه</label>
            <input
              type="text"
              value={routeName}
              onChange={(e) => setRouteName(e.target.value)}
              placeholder={selectedPeak?.standardRoute || "نام جبهه یا مسیر"}
              className="w-full h-11 px-3 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-[#f5f3ee] placeholder:text-[#7c889a]"
            />
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="وضعیت پاکوب، پناهگاه، باد یا نکات ایمنی مسیر را برای سایر هم‌نوردان بنویسید..."
              className="w-full px-3 py-2.5 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-[#f5f3ee] placeholder:text-[#7c889a] resize-none"
            />
          </div>
        </section>

        {/* Live XP Preview */}
        {xpPreview && (
          <section className="panel rounded-2xl p-4 space-y-2.5 border-[#e85d2a]/35">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#f5f3ee] flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-[#e85d2a]" />
                پیش‌بینی امتیاز صعود
              </span>
              <span dir="ltr" className="inline-block text-xl font-bold text-[#e85d2a] tabular-nums">
                +{formatPersianNumber(xpPreview.totalXp)} XP
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-5 gap-y-1 text-xs text-[#a8b3c2] tabular-nums">
              <div className="flex justify-between">
                <span>پایه ارتفاع قله</span>
                <span className="text-[#f5f3ee]">+{formatPersianNumber(xpPreview.basePeakXp)}</span>
              </div>
              <div className="flex justify-between">
                <span>ارتفاع‌گیری و مسافت</span>
                <span className="text-[#f5f3ee]">
                  +{formatPersianNumber(xpPreview.elevationGainXp + xpPreview.distanceXp)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>ضریب سختی و فصل</span>
                <span className="text-[#f5f3ee]">
                  ×{(xpPreview.difficultyMultiplier * xpPreview.seasonMultiplier).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>پاداش تأیید / فتح اول</span>
                <span className="text-[#4ec99b]">
                  +{formatPersianNumber(xpPreview.verifiedBonus + xpPreview.firstTimePeakBonus)}
                </span>
              </div>
            </div>
            {!willAutoVerify && (
              <p className="pt-2 border-t border-[#232c3b] text-xs text-[#a8b3c2]">
                ثبت دستی پس از تأیید سرپرست به امتیاز شما اضافه می‌شود. با آپلود فایل GPX تأیید بلافاصله انجام می‌گردد.
              </p>
            )}
          </section>
        )}

        {submitError && (
          <div className="p-3 rounded-xl bg-[#e04f5f]/14 border border-[#e04f5f]/35 text-xs text-[#ef7b88]">
            {submitError}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[48px] rounded-xl bg-[#e85d2a] hover:bg-[#f26f3e] text-white font-extrabold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition disabled:opacity-50"
        >
          {submitting ? "در حال ثبت صعود..." : "ثبت نهایی صعود و صدور گواهی"}
        </button>
      </div>
    </form>
  );
}
