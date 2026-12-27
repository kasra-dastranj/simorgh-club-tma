"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  Droplets,
  Flame,
  GraduationCap,
  Home,
  Mountain,
  Plus,
  Satellite,
  Share2,
  Shield,
  Snowflake,
  TrendingUp,
  Trophy,
  UserCog,
  Users,
  Zap,
} from "lucide-react";
import { BadgeMedal } from "@/components/BadgeMedal";
import { ClubTab } from "@/components/ClubTab";
import {
  MemberMonogram,
  RankIcon,
  SeasonIcon,
  SimorghCrest,
} from "@/components/Icons";
import { LeaderboardTab } from "@/components/LeaderboardTab";
import { LogAscentTab } from "@/components/LogAscentTab";
import { PeaksTab } from "@/components/PeaksTab";
import { ProfileModal } from "@/components/ProfileModal";
import { SummitPosterModal } from "@/components/SummitPosterModal";
import { useTelegram } from "@/hooks/useTelegram";
import {
  formatJalaliDate,
  formatPersianNumber,
  RANK_TIERS,
  SEASON_META,
  type UserAscentStats,
} from "@/lib/gamification";
import { getPeakImageByName, PEAK_IMAGES } from "@/lib/peak-media";
import type {
  Ascent,
  BadgeDefinition,
  ClubTrip,
  GearItem,
  LeaderboardEntry,
  Peak,
  User,
  UserBadgeStatus,
} from "@/types";

interface BootstrapData {
  clubName: string;
  authMode: "telegram_verified" | "demo";
  currentUser: User;
  levelInfo: {
    level: number;
    rankTitle: string;
    badgeIcon: string;
    accentHex: string;
    currentTierMinXp: number;
    nextTierMinXp: number | null;
    progressPercent: number;
    xpToNext: number;
  };
  userStats: UserAscentStats;
  badges: UserBadgeStatus[];
  peaks: Peak[];
  peakStatsMap: Record<number, { ascentCount: number; uniqueClimbers: number }>;
  userSummitedPeakIds: number[];
  feedAscents: Ascent[];
  pendingAscents: Ascent[];
  leaderboard: LeaderboardEntry[];
  trips: ClubTrip[];
  gear: GearItem[];
  members: User[];
  clubSummary: {
    memberCount: number;
    totalAscents: number;
    totalElevationM: number;
    totalDistanceKm: number;
    uniquePeaks: number;
  };
}

type TabKey = "home" | "peaks" | "log" | "leaderboard" | "club";

const SNOW_LABELS: Record<string, string> = {
  none: "بدون برف",
  light: "برف سبک",
  heavy: "برف سنگین",
  icy: "یخ‌زده",
};

const WATER_LABELS: Record<string, string> = {
  available: "چشمه فعال",
  seasonal: "آب محدود",
  none: "بدون آب",
};

const TAB_TITLES: Record<TabKey, { title: string; subtitle: string }> = {
  home: { title: "داشبورد هم‌نورد", subtitle: "خلاصه فعالیت‌ها، مدال‌ها و تازه‌ترین صعودهای باشگاه" },
  peaks: { title: "قله‌های ایران و طرح سیمرغ", subtitle: "۳۱ قله بلند استان‌ها و قله‌های شاخص باشگاه" },
  log: { title: "ثبت صعود جدید", subtitle: "آپلود هوشمند ترک GPX یا ثبت دستی گزارش صعود" },
  leaderboard: { title: "رتبه‌بندی و مدال‌ها", subtitle: "جدول رقابت سالم باشگاه و کلکسیون ۱۸ نشان افتخار" },
  club: { title: "برنامه‌ها و مدیریت باشگاه", subtitle: "تقویم صعودها، انبار تجهیزات فنی و پنل سرپرست" },
};

export function SimorghApp() {
  const { initData, isInsideTelegram, hapticImpact, hapticNotify } = useTelegram();
  const [activeTab, setActiveTab] = useState<TabKey>("home");
  const [demoUserId, setDemoUserId] = useState<number>(1);
  const [data, setData] = useState<BootstrapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quickPeakId, setQuickPeakId] = useState<number | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);

  const [posterState, setPosterState] = useState<{
    ascent: Ascent;
    climberName: string;
    climberRank: string;
    climberLevel: number;
    leveledUp?: boolean;
    newlyUnlockedBadges?: BadgeDefinition[];
  } | null>(null);

  const [pendingNotice, setPendingNotice] = useState<string | null>(null);

  const authHeaders = useMemo<Record<string, string>>(() => {
    const headers: Record<string, string> = {};
    if (initData) {
      headers["x-telegram-init-data"] = initData;
    } else {
      headers["x-demo-user-id"] = String(demoUserId);
    }
    return headers;
  }, [initData, demoUserId]);

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch("/api/bootstrap", {
        headers: authHeaders,
        cache: "no-store",
      });
      const json = (await res.json()) as BootstrapData & { error?: string };
      if (!res.ok) throw new Error(json.error || "خطا در دریافت اطلاعات");
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  const summitedPeakIds = useMemo(
    () => new Set<number>(data?.userSummitedPeakIds || []),
    [data?.userSummitedPeakIds]
  );

  const handleToggleKudos = async (ascentId: number) => {
    hapticImpact("light");
    try {
      const res = await fetch(`/api/ascents/${ascentId}`, {
        method: "POST",
        headers: authHeaders,
      });
      const result = (await res.json()) as { kudosCount: number; liked: boolean };
      if (!res.ok) return;
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          feedAscents: prev.feedAscents.map((a) =>
            a.id === ascentId
              ? { ...a, kudosCount: result.kudosCount, userHasKudoed: result.liked }
              : a
          ),
        };
      });
    } catch {
      // ignore transient network errors
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-dvh bg-[#0a0d12] flex justify-center">
        <div className="w-full max-w-5xl px-4 pt-6 space-y-5">
          <div className="h-52 rounded-2xl skeleton-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-64 rounded-2xl skeleton-pulse" />
            <div className="h-64 rounded-2xl skeleton-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-dvh bg-[#0a0d12] flex flex-col items-center justify-center p-6 text-center">
        <p className="text-sm text-[#ef7b88] mb-3">{error || "خطا در بارگذاری اطلاعات باشگاه"}</p>
        <button
          onClick={() => {
            setLoading(true);
            fetchBootstrap();
          }}
          className="min-h-[42px] px-5 rounded-xl bg-[#e85d2a] text-white font-bold text-xs"
        >
          تلاش مجدد
        </button>
      </div>
    );
  }

  const { currentUser, levelInfo, userStats, badges, clubSummary } = data;
  const fullName = [currentUser.firstName, currentUser.lastName].filter(Boolean).join(" ");
  const unlockedBadges = badges.filter((b) => b.unlocked);
  const todayIso = new Date().toISOString().slice(0, 10);
  const insuranceExpired = Boolean(
    !currentUser.insuranceExpiry || currentUser.insuranceExpiry < todayIso
  );
  const nextOpenTrip = data.trips.find((t) => t.status === "open") || null;
  const simorghPct = Math.round((userStats.uniqueSimorghCount / 31) * 100);
  const peaksPct = Math.round((userStats.uniquePeaksCount / Math.max(1, data.peaks.length)) * 100);
  const badgesPct = Math.round((unlockedBadges.length / Math.max(1, badges.length)) * 100);
  const elevationGoalM =
    userStats.totalElevationGainM < 5000
      ? 5000
      : userStats.totalElevationGainM < 20000
      ? 20000
      : 50000;
  const elevationPct = Math.min(100, Math.round((userStats.totalElevationGainM / elevationGoalM) * 100));
  const elevationCaption =
    userStats.totalElevationGainM >= 8849
      ? `${(userStats.totalElevationGainM / 8849)
          .toFixed(1)
          .replace(".", "٫")
          .replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)])}× اورست`
      : userStats.totalElevationGainM >= 1500
      ? `${(userStats.totalElevationGainM / 5610)
          .toFixed(1)
          .replace(".", "٫")
          .replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)])}× دماوند`
      : `هدف ${formatPersianNumber(5000)} متر`;
  const nextRank = RANK_TIERS.find((t) => t.level === levelInfo.level + 1) || null;
  const canSwitchDemo = !isInsideTelegram && data.authMode === "demo" && data.members.length > 0;

  const switchTab = (tab: TabKey) => {
    hapticImpact("light");
    setActiveTab(tab);
    setShowAccountMenu(false);
  };

  return (
    <div className="min-h-dvh bg-[#0a0d12] text-[#f5f3ee]">
      {/* Responsive Shell: Full 3-zone Desktop App (>=1024px) & Native Telegram Mini App (<1024px) */}
      <div className="max-w-[1360px] mx-auto flex min-h-dvh">
        {/* ================= DESKTOP STICKY RIGHT SIDEBAR (RTL) ================= */}
        <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-l border-[#232c3b] bg-[#0e1219] sticky top-0 h-dvh p-4 justify-between">
          <div className="space-y-6">
            {/* Club Brand */}
            <div className="flex items-center gap-3 px-1">
              <div className="w-10 h-10 rounded-xl bg-[#161c28] border border-[#2a3548] flex items-center justify-center shrink-0">
                <SimorghCrest className="w-6 h-6 text-[#f5f3ee]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-[#f5f3ee] truncate">{data.clubName}</div>
                <div className="text-[11px] text-[#7c889a] tabular-nums">
                  {formatPersianNumber(clubSummary.memberCount)} هم‌نورد ·{" "}
                  {formatPersianNumber(clubSummary.totalAscents)} صعود
                </div>
              </div>
            </div>

            {/* Primary Sidebar CTA */}
            <button
              onClick={() => switchTab("log")}
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#e85d2a] hover:bg-[#f26f3e] text-white font-extrabold text-xs flex items-center justify-center gap-2 transition active:scale-[0.98]"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              ثبت صعود جدید / GPX
            </button>

            {/* Vertical Navigation */}
            <nav aria-label="منوی اصلی دسکتاپ" className="space-y-1">
              <SidebarNavBtn
                active={activeTab === "home"}
                onClick={() => switchTab("home")}
                icon={<Home className="w-4 h-4" />}
                label="خانه و دفترچه صعود"
              />
              <SidebarNavBtn
                active={activeTab === "peaks"}
                onClick={() => switchTab("peaks")}
                icon={<Mountain className="w-4 h-4" />}
                label="قله‌ها و طرح سیمرغ"
              />
              <SidebarNavBtn
                active={activeTab === "leaderboard"}
                onClick={() => switchTab("leaderboard")}
                icon={<Trophy className="w-4 h-4" />}
                label="رتبه‌بندی و مدال‌ها"
              />
              <SidebarNavBtn
                active={activeTab === "club"}
                onClick={() => switchTab("club")}
                icon={<Users className="w-4 h-4" />}
                label="برنامه‌ها و باشگاه"
                badgeCount={data.pendingAscents.length}
              />
            </nav>
          </div>

          {/* Sidebar Member Account & Demo Role Switcher */}
          <div className="space-y-2.5 pt-4 border-t border-[#232c3b]">
            <button
              onClick={() => setShowProfile(true)}
              className="w-full p-2.5 rounded-xl bg-[#141a24] hover:bg-[#1a2230] border border-[#232c3b] flex items-center gap-3 text-right transition"
            >
              <MemberMonogram
                name={fullName}
                seed={currentUser.id}
                avatarUrl={currentUser.avatarEmoji}
                size="sm"
                isLeader={currentUser.role !== "member"}
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#f5f3ee] truncate">{fullName}</div>
                <div className="text-[11px] text-[#d9a441] font-semibold tabular-nums">
                  {levelInfo.rankTitle} · سطح {formatPersianNumber(levelInfo.level)}
                </div>
              </div>
              <Shield className="w-4 h-4 text-[#7c889a] shrink-0" />
            </button>

            {canSwitchDemo && (
              <div className="relative">
                <select
                  aria-label="تغییر حساب نمونه"
                  value={demoUserId}
                  onChange={(e) => {
                    setDemoUserId(Number(e.target.value));
                    setActiveTab("home");
                  }}
                  className="alpine-select appearance-none w-full !h-9 !text-[11px]"
                >
                  {data.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      تست با: {m.firstName} {m.lastName || ""} (
                      {m.role === "admin" ? "سرپرست/مدیر" : m.role === "leader" ? "سرپرست" : "عضو"})
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#7c889a] absolute left-2.5 top-2.5 pointer-events-none" />
              </div>
            )}
          </div>
        </aside>

        {/* ================= MAIN CONTENT STAGE ================= */}
        <div className="flex-1 min-w-0 flex flex-col pb-24 lg:pb-8">
          {/* Mobile Sticky Top Header (Clean, ZERO raw debug bar!) */}
          <header className="lg:hidden sticky top-0 z-30 bg-[#0a0d12]/92 backdrop-blur-md border-b border-[#232c3b] px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#121720] border border-[#232c3b] flex items-center justify-center shrink-0">
                <SimorghCrest className="w-5 h-5 text-[#f5f3ee]" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-black text-[#f5f3ee] truncate">{data.clubName}</h1>
                <p className="text-[11px] text-[#7c889a] tabular-nums">
                  {formatPersianNumber(clubSummary.memberCount)} هم‌نورد ·{" "}
                  {formatPersianNumber(clubSummary.totalAscents)} صعود رسمی
                </p>
              </div>
            </div>

            {/* Clean Circular Profile Pill (RTL natural order: Avatar -> Name/Level -> Chevron) */}
            <div className="relative">
              <button
                onClick={() =>
                  canSwitchDemo ? setShowAccountMenu(!showAccountMenu) : setShowProfile(true)
                }
                className="min-h-[42px] flex items-center gap-2.5 pr-1.5 pl-2.5 py-1 rounded-full bg-[#121720] border border-[#263042] hover:border-[#394860] transition shrink-0"
                aria-label="منوی حساب کاربری"
              >
                <MemberMonogram
                  name={fullName}
                  seed={currentUser.id}
                  avatarUrl={currentUser.avatarEmoji}
                  size="sm"
                  isLeader={currentUser.role !== "member"}
                />
                <div className="text-right">
                  <div className="text-xs font-bold text-[#f5f3ee] leading-tight">
                    {currentUser.firstName}
                  </div>
                  <div className="text-[10px] text-[#d9a441] font-semibold tabular-nums leading-tight mt-0.5">
                    سطح {formatPersianNumber(levelInfo.level)}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[#7c889a] shrink-0" />
              </button>

              {showAccountMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowAccountMenu(false)}
                  />
                  <div className="dialog-sheet absolute left-0 mt-2 w-64 rounded-2xl p-2 z-50 space-y-1">
                    <button
                      onClick={() => {
                        setShowAccountMenu(false);
                        setShowProfile(true);
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl hover:bg-[#1a212e] text-xs font-bold text-[#f5f3ee] flex items-center gap-2"
                    >
                      <Shield className="w-4 h-4 text-[#e85d2a]" />
                      شناسنامه کوهنوردی و بیمه
                    </button>
                    {canSwitchDemo && (
                      <div className="pt-1.5 mt-1 border-t border-[#232c3b]">
                        <div className="px-3 py-1 text-[11px] text-[#7c889a] font-semibold flex items-center gap-1.5">
                          <UserCog className="w-3.5 h-3.5" />
                          سوییچ سریع حساب (پیش‌نمایش)
                        </div>
                        {data.members.map((m) => (
                          <button
                            key={m.id}
                            onClick={() => {
                              setDemoUserId(m.id);
                              setShowAccountMenu(false);
                              setActiveTab("home");
                            }}
                            className={`w-full min-h-[36px] px-3 rounded-xl text-xs flex items-center justify-between transition ${
                              m.id === currentUser.id
                                ? "bg-[#e85d2a]/16 text-[#f5f3ee] font-bold"
                                : "text-[#a8b3c2] hover:bg-[#1a212e]"
                            }`}
                          >
                            <span>
                              {m.firstName} {m.lastName || ""}
                            </span>
                            <span className="text-[11px] text-[#7c889a]">
                              {m.role === "admin"
                                ? "مدیر"
                                : m.role === "leader"
                                ? "سرپرست"
                                : "عضو"}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </header>

          {/* Desktop Section Header */}
          <div className="hidden lg:flex items-center justify-between px-6 pt-6 pb-2">
            <div>
              <h1 className="text-xl font-black text-[#f5f3ee]">{TAB_TITLES[activeTab].title}</h1>
              <p className="text-xs text-[#7c889a] mt-0.5">{TAB_TITLES[activeTab].subtitle}</p>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#a8b3c2] tabular-nums">
              <span className="px-3 py-1.5 rounded-xl bg-[#121720] border border-[#232c3b]">
                مجموع صعود باشگاه:{" "}
                <strong className="text-[#f5f3ee]">
                  {formatPersianNumber(clubSummary.totalElevationM)} متر
                </strong>
              </span>
            </div>
          </div>

          <main className="flex-1 px-4 lg:px-6 pt-4 max-w-lg mx-auto w-full lg:max-w-none">
            {pendingNotice && (
              <div className="mb-4 p-3.5 rounded-2xl bg-[#d9a441]/14 border border-[#d9a441]/35 text-xs text-[#f5f3ee] flex items-center justify-between gap-2">
                <span>{pendingNotice}</span>
                <button
                  onClick={() => setPendingNotice(null)}
                  className="text-[#f0c259] font-bold shrink-0 px-2 py-1"
                >
                  بستن
                </button>
              </div>
            )}

            {/* ===================== HOME DASHBOARD ===================== */}
            {activeTab === "home" && (
              <div className="space-y-5 pb-6">
                {/* Insurance Warning */}
                {insuranceExpired && (
                  <button
                    onClick={() => setShowProfile(true)}
                    className="w-full p-3.5 rounded-2xl bg-[#e04f5f]/12 border border-[#e04f5f]/35 flex items-center justify-between gap-3 text-right hover:bg-[#e04f5f]/16 transition"
                  >
                    <div className="flex items-center gap-2.5">
                      <AlertTriangle className="w-5 h-5 text-[#e04f5f] shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-[#f5f3ee]">
                          اعتبار بیمه ورزشی شما منقضی شده است
                        </div>
                        <div className="text-[11px] text-[#ef7b88]">
                          برای شرکت در برنامه‌های رسمی، تاریخ اعتبار جدید را در شناسنامه ثبت کنید.
                        </div>
                      </div>
                    </div>
                    <span className="text-xs px-3 py-1.5 rounded-lg bg-[#e04f5f]/20 text-[#f5f3ee] font-bold shrink-0">
                      بروزرسانی
                    </span>
                  </button>
                )}

                {/* CINEMATIC MOUNT DAMAVAND HERO CARD */}
                <section className="relative rounded-3xl overflow-hidden border border-[#2a3548]">
                  {/* Damavand Golden Twilight Backdrop */}
                  <div className="relative min-h-[260px] sm:min-h-[285px] flex flex-col justify-between p-5">
                    <img
                      src={PEAK_IMAGES.damavand}
                      alt="قله دماوند در سپیده‌دم البرز"
                      className="absolute inset-0 w-full h-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0a0d12] via-[#0a0d12]/65 to-[#0a0d12]/35" />

                    {/* Top Hero Row: Climber Identity & Total XP */}
                    <div className="relative flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <MemberMonogram
                          name={fullName}
                          seed={currentUser.id}
                          avatarUrl={currentUser.avatarEmoji}
                          size="lg"
                          isLeader={currentUser.role !== "member"}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-lg font-black text-[#f5f3ee] truncate drop-shadow">
                              {fullName}
                            </h2>
                            {currentUser.role !== "member" && (
                              <span className="text-[11px] px-2 py-0.5 rounded-md bg-black/55 backdrop-blur-md text-[#f0c259] border border-[#d9a441]/40 font-bold">
                                سرپرست
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 text-xs whitespace-nowrap">
                            <span style={{ color: levelInfo.accentHex }}>
                              <RankIcon level={levelInfo.level} className="w-3.5 h-3.5" />
                            </span>
                            <span className="font-bold text-[#f5f3ee]">{levelInfo.rankTitle}</span>
                            <span className="text-[#c5cfdc] tabular-nums">
                              · سطح {formatPersianNumber(levelInfo.level)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Sleek Jewel-like Horizontal XP Capsule (replaces clunky dark rectangle) */}
                      <div className="shrink-0 inline-flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-full bg-[#0c111a]/72 backdrop-blur-xl border border-[#f0c259]/35 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.75)]">
                        <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#f5cc6a] to-[#e85d2a] text-[#0a0d12] flex items-center justify-center shrink-0">
                          <Zap className="w-3.5 h-3.5 fill-current" />
                        </span>
                        <div className="flex items-baseline gap-1 tabular-nums" dir="ltr">
                          <span className="text-sm font-bold text-[#f5f3ee] leading-none">
                            {formatPersianNumber(currentUser.xp)}
                          </span>
                          <span className="text-[10.5px] font-bold text-[#f0c259] tracking-wide">
                            XP
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Hero Area: Unified Alpine Telemetry Console */}
                    <div className="relative pt-7">
                      <div className="rounded-2xl overflow-hidden border border-white/[0.11] bg-[#0b1019]/82 backdrop-blur-xl shadow-[0_14px_34px_-12px_rgba(0,0,0,0.8)]">
                        {/* Top Deck: Calibrated Rank Ascent Altimeter */}
                        <div className="px-3.5 sm:px-4 py-3.5 border-b border-white/[0.08]">
                          <div className="flex items-center justify-between gap-3 mb-2.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[11px] font-semibold text-[#9aa6b8] shrink-0">
                                {nextRank ? "رتبه بعدی:" : "رتبه نهایی:"}
                              </span>
                              {nextRank ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#f5f3ee] truncate">
                                  <span className="text-[#f0c259]">{nextRank.titleFa}</span>
                                  <span className="text-[11px] font-semibold text-[#8c9ab0] tabular-nums">
                                    · سطح {formatPersianNumber(nextRank.level)}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-xs font-extrabold text-[#f0c259]">
                                  بالاترین سطح باشگاه
                                </span>
                              )}
                            </div>

                            <span className="shrink-0 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#e85d2a]/18 text-[#f7b86a] border border-[#e85d2a]/35 tabular-nums">
                              {formatPersianNumber(levelInfo.progressPercent)}٪
                            </span>
                          </div>

                          {/* Calibrated Altimeter Track with Quartile Scale Ticks */}
                          <div className="relative w-full h-2.5 rounded-full bg-[#06090f]/95 ring-1 ring-inset ring-white/[0.08] overflow-hidden">
                            {/* Subtle scale markers at 25% / 50% / 75% */}
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-0 right-1/4 w-px bg-white/[0.09] z-10 pointer-events-none"
                            />
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-0 right-1/2 w-px bg-white/[0.13] z-10 pointer-events-none"
                            />
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-0 right-3/4 w-px bg-white/[0.09] z-10 pointer-events-none"
                            />

                            {levelInfo.progressPercent > 0 && (
                              <div
                                className="relative h-full rounded-full bg-gradient-to-l from-[#e85d2a] via-[#f08b3e] to-[#f5cc6a] transition-all duration-500"
                                style={{ width: `${Math.max(3, levelInfo.progressPercent)}%` }}
                              >
                                <span
                                  aria-hidden="true"
                                  className="absolute left-0 top-0 bottom-0 w-1 rounded-full bg-[#fff6dc]"
                                />
                              </div>
                            )}
                          </div>

                          {/* Calibrated Scale Footer */}
                          {levelInfo.nextTierMinXp && (
                            <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#8c9ab0] mt-2 tabular-nums">
                              <span>
                                <span dir="ltr" className="inline-block font-bold text-[#f5f3ee]">
                                  {formatPersianNumber(levelInfo.xpToNext)} XP
                                </span>{" "}
                                مانده تا ارتقا
                              </span>
                              <span>
                                هدف:{" "}
                                <span dir="ltr" className="inline-block text-[#c5cfdc] font-semibold">
                                  {formatPersianNumber(levelInfo.nextTierMinXp)} XP
                                </span>
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Bottom Deck: Seamless 2x2 / 4-col Hairline Instrument Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-white/[0.07] tabular-nums">
                          {/* Cell 1: Simorgh Project */}
                          <button
                            onClick={() => switchTab("peaks")}
                            className="group text-right px-3 py-3 bg-[#0c111b]/95 hover:bg-[#141c2c] transition flex items-center gap-2.5 min-w-0"
                          >
                            <TelemetryRing percent={simorghPct} color="#f0c259">
                              <SimorghCrest className="w-3.5 h-3.5 text-[#f0c259]" />
                            </TelemetryRing>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-semibold text-[#9aa6b8] truncate">
                                  طرح سیمرغ
                                </span>
                                <ChevronLeft className="w-3 h-3 text-[#5c687c] group-hover:text-[#f0c259] group-hover:-translate-x-0.5 transition shrink-0" />
                              </div>
                              <div className="flex items-baseline gap-1 mt-0.5">
                                <span className="text-[17px] font-bold text-[#f0c259] leading-tight">
                                  {formatPersianNumber(userStats.uniqueSimorghCount)}
                                </span>
                                <span className="text-[10.5px] font-medium text-[#7c889a]">
                                  / ۳۱ استان
                                </span>
                              </div>
                              <div className="text-[10px] text-[#7c889a] mt-0.5 truncate">
                                {userStats.uniqueSimorghCount > 0
                                  ? `${formatPersianNumber(simorghPct)}٪ کل کشور`
                                  : "شروع طرح ملی"}
                              </div>
                            </div>
                          </button>

                          {/* Cell 2: Total Elevation Gain */}
                          <div className="text-right px-3 py-3 bg-[#0c111b]/95 flex items-center gap-2.5 min-w-0">
                            <TelemetryRing percent={elevationPct} color="#e85d2a">
                              <TrendingUp className="w-3.5 h-3.5 text-[#f2875e]" />
                            </TelemetryRing>
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-semibold text-[#9aa6b8] truncate">
                                ارتفاع‌گیری کل
                              </div>
                              <div className="flex items-baseline gap-1 mt-0.5">
                                <span className="text-[17px] font-bold text-[#f5f3ee] leading-tight">
                                  {formatPersianNumber(userStats.totalElevationGainM)}
                                </span>
                                <span className="text-[10.5px] font-medium text-[#7c889a]">متر</span>
                              </div>
                              <div className="text-[10px] text-[#f2875e]/90 font-medium mt-0.5 truncate">
                                {elevationCaption}
                              </div>
                            </div>
                          </div>

                          {/* Cell 3: Summited Peaks */}
                          <button
                            onClick={() => switchTab("peaks")}
                            className="group text-right px-3 py-3 bg-[#0c111b]/95 hover:bg-[#141c2c] transition flex items-center gap-2.5 min-w-0"
                          >
                            <TelemetryRing percent={peaksPct} color="#2ea87c">
                              <Mountain className="w-3.5 h-3.5 text-[#4ec99b]" />
                            </TelemetryRing>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-semibold text-[#9aa6b8] truncate">
                                  قله فتح‌شده
                                </span>
                                <ChevronLeft className="w-3 h-3 text-[#5c687c] group-hover:text-[#4ec99b] group-hover:-translate-x-0.5 transition shrink-0" />
                              </div>
                              <div className="flex items-baseline gap-1 mt-0.5">
                                <span className="text-[17px] font-bold text-[#4ec99b] leading-tight">
                                  {formatPersianNumber(userStats.uniquePeaksCount)}
                                </span>
                                <span className="text-[10.5px] font-medium text-[#7c889a]">
                                  / {formatPersianNumber(data.peaks.length)} قله
                                </span>
                              </div>
                              <div className="text-[10px] text-[#7c889a] mt-0.5 truncate">
                                {userStats.totalVerifiedAscents > 0
                                  ? `${formatPersianNumber(userStats.totalVerifiedAscents)} صعود رسمی`
                                  : "آماده اولین صعود"}
                              </div>
                            </div>
                          </button>

                          {/* Cell 4: Honor Medals */}
                          <button
                            onClick={() => switchTab("leaderboard")}
                            className="group text-right px-3 py-3 bg-[#0c111b]/95 hover:bg-[#141c2c] transition flex items-center gap-2.5 min-w-0"
                          >
                            <TelemetryRing percent={badgesPct} color="#d9a441">
                              <Award className="w-3.5 h-3.5 text-[#f0c259]" />
                            </TelemetryRing>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-semibold text-[#9aa6b8] truncate">
                                  مدال افتخار
                                </span>
                                <ChevronLeft className="w-3 h-3 text-[#5c687c] group-hover:text-[#f0c259] group-hover:-translate-x-0.5 transition shrink-0" />
                              </div>
                              <div className="flex items-baseline gap-1 mt-0.5">
                                <span className="text-[17px] font-bold text-[#f5f3ee] leading-tight">
                                  {formatPersianNumber(unlockedBadges.length)}
                                </span>
                                <span className="text-[10.5px] font-medium text-[#7c889a]">
                                  / {formatPersianNumber(badges.length)}
                                </span>
                              </div>
                              <div className="text-[10px] text-[#7c889a] mt-0.5 truncate">
                                {formatPersianNumber(badgesPct)}٪ کلکسیون
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Subtle Certifications Strip */}
                  <div className="bg-[#121720] px-4 py-2.5 border-t border-[#232c3b] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {currentUser.certifications.slice(0, 2).map((c) => (
                        <span
                          key={c}
                          className="shrink-0 inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-[#1a212e] text-[#c5cfdc]"
                        >
                          <GraduationCap className="w-3.5 h-3.5 text-[#d9a441]" />
                          {c}
                        </span>
                      ))}
                      {currentUser.certifications.length > 2 && (
                        <button
                          onClick={() => setShowProfile(true)}
                          className="shrink-0 text-[11px] px-2 py-1 rounded-lg bg-[#1a212e] text-[#9aa6b8] hover:text-[#f5f3ee] font-semibold tabular-nums transition"
                        >
                          +{formatPersianNumber(currentUser.certifications.length - 2)}
                        </button>
                      )}
                    </div>
                    <button
                      onClick={() => setShowProfile(true)}
                      className="shrink-0 text-xs text-[#e85d2a] hover:text-[#ff9f76] font-bold flex items-center gap-1"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      شناسنامه
                    </button>
                  </div>
                </section>

                {/* Mobile Primary CTA (Desktop already has it prominently in sidebar) */}
                <button
                  onClick={() => switchTab("log")}
                  className="lg:hidden w-full min-h-[54px] px-4 py-3 rounded-2xl bg-[#e85d2a] hover:bg-[#f26f3e] text-white flex items-center justify-between gap-3 active:scale-[0.99] transition"
                >
                  <div className="flex items-center gap-3 text-right">
                    <div className="w-9 h-9 rounded-xl bg-black/20 flex items-center justify-center shrink-0">
                      <Plus className="w-5 h-5 stroke-[2.5]" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold">ثبت صعود جدید یا آپلود فایل GPX</div>
                      <div className="text-[11px] text-white/85">
                        تشخیص خودکار قله، محاسبه XP و صدور گواهی صعود
                      </div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                </button>

                {/* Collectible Hexagonal Medals Shelf */}
                {unlockedBadges.length > 0 && (
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between px-0.5">
                      <h3 className="text-xs font-extrabold text-[#f5f3ee] flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-[#f0c259]" />
                        مدال‌های دریافت‌شده شما
                      </h3>
                      <button
                        onClick={() => switchTab("leaderboard")}
                        className="text-xs text-[#e85d2a] font-bold"
                      >
                        مشاهده کلکسیون
                      </button>
                    </div>
                    <div className="relative">
                      <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1 pl-8">
                        {unlockedBadges.map((b) => (
                          <button
                            key={b.code}
                            onClick={() => switchTab("leaderboard")}
                            className="shrink-0 flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-[#121720] hover:bg-[#171e2b] border border-[#232c3b] transition"
                          >
                            <BadgeMedal code={b.code} tier={b.tier} unlocked size="sm" />
                            <div className="text-right">
                              <div className="text-xs font-bold text-[#f5f3ee]">{b.titleFa}</div>
                              <div className="text-[11px] text-[#7c889a]">{b.unitFa}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                      <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#0a0d12] to-transparent" />
                    </div>
                  </section>
                )}

                {/* PHOTOGRAPHIC CLUB ASCENTS FEED (1-col mobile, 2-col desktop) */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between px-0.5 pt-1">
                    <h3 className="text-sm font-extrabold text-[#f5f3ee]">
                      تازه‌ترین صعودهای هم‌نوردان
                    </h3>
                    <span className="text-xs text-[#7c889a] tabular-nums">
                      {formatPersianNumber(data.feedAscents.length)} گزارش اخیر
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {data.feedAscents.map((a) => (
                      <article
                        key={a.id}
                        className="panel rounded-2xl overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          {/* Peak Photographic Header Banner */}
                          <div className="relative h-36 overflow-hidden bg-[#0a0d12]">
                            <img
                              src={getPeakImageByName(a.peakNameFa)}
                              alt={`قله ${a.peakNameFa}`}
                              className="w-full h-full object-cover object-center"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#121720] via-[#121720]/45 to-black/30" />

                            {/* Single non-overlapping top badge bar */}
                            <div className="absolute top-2.5 inset-x-3 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                {a.peakIsSimorgh && (
                                  <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-[#0c111a]/75 backdrop-blur-md text-[#f0c259] border border-[#d9a441]/35 font-semibold whitespace-nowrap">
                                    سیمرغ
                                  </span>
                                )}
                                {a.source === "gpx" && (
                                  <span className="inline-flex items-center gap-1 text-[10.5px] px-2 py-0.5 rounded-full bg-[#0c111a]/75 backdrop-blur-md text-[#4ec99b] border border-[#2ea87c]/35 font-semibold whitespace-nowrap">
                                    <Satellite className="w-3 h-3" />
                                    GPX
                                  </span>
                                )}
                              </div>

                              <div className="shrink-0">
                                {a.status === "verified" ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0c111a]/80 backdrop-blur-md border border-[#e85d2a]/45 text-[#ff9f76] text-[11px] font-bold tabular-nums whitespace-nowrap">
                                    <Zap className="w-3 h-3 text-[#e85d2a] fill-current" />
                                    <span dir="ltr">+{formatPersianNumber(a.xpAwarded)} XP</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-[#0c111a]/80 text-[#f0c259] border border-[#d9a441]/40 whitespace-nowrap">
                                    <Clock className="w-3 h-3" />
                                    در صف تأیید
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Peak Title & Altitude over scrim */}
                            <div className="absolute bottom-2.5 inset-x-4 flex items-end justify-between gap-2">
                              <div className="min-w-0">
                                <h4 className="text-base font-black text-[#f5f3ee] truncate">
                                  قله {a.peakNameFa}
                                </h4>
                                <p className="text-[11px] text-[#c5cfdc] truncate">
                                  {a.routeName || a.peakProvince}
                                </p>
                              </div>
                              <div className="text-left shrink-0 tabular-nums">
                                <div className="text-sm font-bold text-[#f0c259]">
                                  {formatPersianNumber(a.peakElevation || 0)} متر
                                </div>
                                <div className="text-[11px] text-[#d0d8e2]">
                                  صعود {formatPersianNumber(a.elevationGainM)} متر ·{" "}
                                  {formatPersianNumber(a.distanceKm, 1)} ک‌م
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Climber Row & Notes */}
                          <div className="p-4 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <MemberMonogram
                                  name={a.userName || "عضو"}
                                  seed={a.userId}
                                  avatarUrl={a.userAvatar}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-[#f5f3ee] truncate">
                                    {a.userName}
                                  </div>
                                  <div className="text-[11px] text-[#7c889a] flex items-center gap-1.5">
                                    <span>{formatJalaliDate(a.ascentDate)}</span>
                                    <SeasonIcon season={a.season} className="w-3 h-3" />
                                    <span>{SEASON_META[a.season]?.labelFa}</span>
                                  </div>
                                </div>
                              </div>
                              {a.status === "verified" && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-[#4ec99b] font-semibold shrink-0">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  رسمی
                                </span>
                              )}
                            </div>

                            {a.notes && (
                              <p className="text-xs text-[#a8b3c2] leading-relaxed line-clamp-2">
                                {a.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Card Footer */}
                        <div className="px-4 py-3 border-t border-[#232c3b] flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#a8b3c2]">
                            {a.conditions?.snowLevel && a.conditions.snowLevel !== "none" && (
                              <span className="inline-flex items-center gap-1 text-[#7bb2f0]">
                                <Snowflake className="w-3.5 h-3.5" />
                                {SNOW_LABELS[a.conditions.snowLevel]}
                              </span>
                            )}
                            {a.conditions?.waterSource && (
                              <span className="inline-flex items-center gap-1 text-[#4ec99b]">
                                <Droplets className="w-3.5 h-3.5" />
                                {WATER_LABELS[a.conditions.waterSource]}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() =>
                                setPosterState({
                                  ascent: a,
                                  climberName: a.userName || fullName,
                                  climberRank: a.userRank || levelInfo.rankTitle,
                                  climberLevel: levelInfo.level,
                                })
                              }
                              className="min-h-[34px] px-2.5 rounded-lg bg-[#1a212e] hover:bg-[#232c3d] border border-[#232c3b] text-[#c5cfdc] text-[11px] font-bold flex items-center gap-1 transition"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              گواهی
                            </button>

                            <button
                              onClick={() => handleToggleKudos(a.id)}
                              aria-pressed={Boolean(a.userHasKudoed)}
                              aria-label="تشویق این صعود"
                              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold flex items-center gap-1 border transition active:scale-95 tabular-nums ${
                                a.userHasKudoed
                                  ? "bg-[#e85d2a]/16 border-[#e85d2a]/50 text-[#ff9f76]"
                                  : "bg-[#1a212e] border-[#232c3b] text-[#a8b3c2] hover:text-[#f5f3ee]"
                              }`}
                            >
                              <Flame className="w-3.5 h-3.5" />
                              <span>{formatPersianNumber(a.kudosCount)}</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* ===================== PEAKS & SIMORGH TAB ===================== */}
            {activeTab === "peaks" && (
              <PeaksTab
                peaks={data.peaks}
                summitedPeakIds={summitedPeakIds}
                peakStatsMap={data.peakStatsMap}
                onQuickLogPeak={(peakId) => {
                  setQuickPeakId(peakId);
                  switchTab("log");
                }}
              />
            )}

            {/* ===================== LOG ASCENT TAB ===================== */}
            {activeTab === "log" && (
              <LogAscentTab
                peaks={data.peaks}
                currentUser={currentUser}
                summitedPeakIds={summitedPeakIds}
                initialPeakId={quickPeakId}
                authHeaders={authHeaders}
                onSuccess={async ({ ascent, leveledUp, newlyUnlockedBadges, status }) => {
                  hapticNotify("success");
                  await fetchBootstrap();
                  setQuickPeakId(null);
                  setActiveTab("home");
                  if (status === "pending") {
                    setPendingNotice(
                      "صعود دستی شما ثبت شد و در صف تأیید سرپرست قرار گرفت."
                    );
                  } else {
                    setPosterState({
                      ascent,
                      climberName: fullName,
                      climberRank: ascent.userRank || levelInfo.rankTitle,
                      climberLevel: leveledUp ? levelInfo.level + 1 : levelInfo.level,
                      leveledUp,
                      newlyUnlockedBadges,
                    });
                  }
                }}
              />
            )}

            {/* ===================== LEADERBOARD & BADGES TAB ===================== */}
            {activeTab === "leaderboard" && (
              <LeaderboardTab
                initialLeaderboard={data.leaderboard}
                currentUserId={currentUser.id}
                badges={badges}
              />
            )}

            {/* ===================== CLUB TRIPS, GEAR & LEADER TAB ===================== */}
            {activeTab === "club" && (
              <ClubTab
                currentUser={currentUser}
                trips={data.trips}
                gear={data.gear}
                pendingAscents={data.pendingAscents}
                peaks={data.peaks}
                members={data.members}
                authHeaders={authHeaders}
                onRefresh={fetchBootstrap}
              />
            )}
          </main>
        </div>

        {/* ================= DESKTOP LEFT LIVE CLUB PULSE RAIL (XL+) ================= */}
        <aside className="hidden xl:flex xl:flex-col w-80 shrink-0 border-r border-[#232c3b] bg-[#0e1219] sticky top-0 h-dvh p-4 space-y-4 overflow-y-auto">
          {/* Simorgh Circular Progress Widget */}
          <div className="panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-[#f5f3ee]">پیشرفت طرح سیمرغ</h3>
              <button
                onClick={() => switchTab("peaks")}
                className="text-[11px] text-[#e85d2a] font-bold"
              >
                نقشه ایران
              </button>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative w-16 h-16 shrink-0">
                <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke="#1a212e"
                    strokeWidth="6"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke="#d9a441"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={`${Math.round((simorghPct / 100) * 163)} 163`}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-[#f0c259] tabular-nums">
                  {formatPersianNumber(simorghPct)}٪
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm font-black text-[#f5f3ee] tabular-nums">
                  {formatPersianNumber(userStats.uniqueSimorghCount)} از ۳۱ استان
                </div>
                <p className="text-[11px] text-[#a8b3c2] leading-snug">
                  قله‌های باقی‌مانده را روی نقشه ببینید و برنامه بعدی را بچینید.
                </p>
              </div>
            </div>
          </div>

          {/* Mini Top-3 Club Leaders */}
          <div className="panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-[#f5f3ee]">برترین‌های باشگاه</h3>
              <button
                onClick={() => switchTab("leaderboard")}
                className="text-[11px] text-[#e85d2a] font-bold"
              >
                جدول کامل
              </button>
            </div>
            <div className="space-y-2.5">
              {data.leaderboard.slice(0, 3).map((e) => (
                <div key={e.userId} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-4 text-xs font-black text-[#d9a441] tabular-nums">
                      {formatPersianNumber(e.rank)}
                    </span>
                    <MemberMonogram name={e.fullName} seed={e.userId} avatarUrl={e.avatarEmoji} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#f5f3ee] truncate">{e.fullName}</div>
                      <div className="text-[11px] text-[#7c889a] truncate">{e.rankTitle}</div>
                    </div>
                  </div>
                  <span
                    dir="ltr"
                    className="text-[11px] font-extrabold text-[#a8b3c2] tabular-nums shrink-0"
                  >
                    {formatPersianNumber(e.xp)} XP
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Next Upcoming Club Trip Quick Card */}
          {nextOpenTrip && (
            <div className="panel rounded-2xl overflow-hidden">
              <div className="relative h-28">
                <img
                  src={getPeakImageByName(nextOpenTrip.peakNameFa)}
                  alt={nextOpenTrip.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#121720] via-[#121720]/50 to-black/20" />
                <span className="absolute top-2.5 right-2.5 text-[11px] px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-md text-[#7ef2c3] border border-[#2ea87c]/40 font-bold flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  برنامه بعدی باشگاه
                </span>
                <div className="absolute bottom-2 inset-x-3 text-xs font-extrabold text-[#f5f3ee] line-clamp-1">
                  {nextOpenTrip.title}
                </div>
              </div>
              <div className="p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-[#a8b3c2] tabular-nums">
                  <span>{formatJalaliDate(nextOpenTrip.tripDate)}</span>
                  <span>
                    ظرفیت: {formatPersianNumber(nextOpenTrip.registeredCount)}/
                    {formatPersianNumber(nextOpenTrip.maxCapacity)}
                  </span>
                </div>
                <button
                  onClick={() => switchTab("club")}
                  className="w-full min-h-[38px] rounded-xl bg-[#1a212e] hover:bg-[#232c3d] border border-[#2c3749] text-xs font-bold text-[#f5f3ee] transition"
                >
                  مشاهده و ثبت‌نام برنامه
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* ================= MOBILE FLOATING FROSTED ALPINE DOCK ================= */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 pointer-events-none flex justify-center px-3 pb-3 pt-6 bg-gradient-to-t from-[#0a0d12] via-[#0a0d12]/80 to-transparent">
        <nav
          aria-label="ناوبری پایین موبایل"
          className="pointer-events-auto w-full max-w-md rounded-[22px] bg-[#111620]/92 backdrop-blur-xl border border-white/10 shadow-[0_14px_38px_-10px_rgba(0,0,0,0.9)] px-2 py-1.5"
        >
          <div className="grid grid-cols-5 items-center">
            <NavBtn
              active={activeTab === "home"}
              onClick={() => switchTab("home")}
              icon={<Home className="w-[21px] h-[21px]" strokeWidth={activeTab === "home" ? 2.25 : 1.75} />}
              label="خانه"
            />
            <NavBtn
              active={activeTab === "peaks"}
              onClick={() => switchTab("peaks")}
              icon={<Mountain className="w-[21px] h-[21px]" strokeWidth={activeTab === "peaks" ? 2.25 : 1.75} />}
              label="قله‌ها"
            />

            {/* Central Sculpted Primary Action Button */}
            <div className="flex flex-col items-center justify-center">
              <button
                onClick={() => switchTab("log")}
                aria-current={activeTab === "log" ? "page" : undefined}
                aria-label="ثبت صعود جدید"
                className={`w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-b from-[#f06c3a] to-[#d94d1a] text-white shadow-[0_8px_20px_-4px_rgba(232,93,42,0.55)] transition duration-150 active:scale-92 ${
                  activeTab === "log"
                    ? "ring-2 ring-white/85 ring-offset-2 ring-offset-[#111620]"
                    : "ring-1 ring-white/20 hover:brightness-110"
                }`}
              >
                <Plus className="w-6 h-6 stroke-[2.6]" />
              </button>
            </div>

            <NavBtn
              active={activeTab === "leaderboard"}
              onClick={() => switchTab("leaderboard")}
              icon={<Trophy className="w-[21px] h-[21px]" strokeWidth={activeTab === "leaderboard" ? 2.25 : 1.75} />}
              label="رتبه‌بندی"
            />
            <NavBtn
              active={activeTab === "club"}
              onClick={() => switchTab("club")}
              icon={<Users className="w-[21px] h-[21px]" strokeWidth={activeTab === "club" ? 2.25 : 1.75} />}
              label="باشگاه"
              badgeCount={data.pendingAscents.length}
            />
          </div>
        </nav>
      </div>

      {/* Modals */}
      {posterState && (
        <SummitPosterModal
          clubName={data.clubName}
          ascent={posterState.ascent}
          climberName={posterState.climberName}
          climberRank={posterState.climberRank}
          climberLevel={posterState.climberLevel}
          leveledUp={posterState.leveledUp}
          newlyUnlockedBadges={posterState.newlyUnlockedBadges}
          onClose={() => setPosterState(null)}
        />
      )}

      {showProfile && (
        <ProfileModal
          user={currentUser}
          totalElevationGainM={userStats.totalElevationGainM}
          uniquePeaksCount={userStats.uniquePeaksCount}
          uniqueSimorghCount={userStats.uniqueSimorghCount}
          authHeaders={authHeaders}
          onSaved={fetchBootstrap}
          onClose={() => setShowProfile(false)}
        />
      )}
    </div>
  );
}

function SidebarNavBtn({
  active,
  onClick,
  icon,
  label,
  badgeCount = 0,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badgeCount?: number;
}) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`w-full min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition ${
        active
          ? "bg-[#e85d2a]/16 text-[#f5f3ee] border border-[#e85d2a]/40"
          : "text-[#a8b3c2] hover:bg-[#141a24] hover:text-[#f5f3ee] border border-transparent"
      }`}
    >
      <span className="flex items-center gap-2.5">
        <span className={active ? "text-[#e85d2a]" : "text-[#7c889a]"}>{icon}</span>
        {label}
      </span>
      {badgeCount > 0 && (
        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#e04f5f] text-white text-[11px] font-black flex items-center justify-center tabular-nums">
          {formatPersianNumber(badgeCount)}
        </span>
      )}
    </button>
  );
}

function NavBtn({
  active,
  onClick,
  icon,
  label,
  badgeCount = 0,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badgeCount?: number;
}) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`relative min-h-[52px] flex flex-col items-center justify-center rounded-2xl transition duration-150 active:scale-95 ${
        active ? "text-[#f5f3ee]" : "text-[#7c889a] hover:text-[#c5cfdc]"
      }`}
    >
      {/* Crisp active top bar indicator */}
      <span
        aria-hidden="true"
        className={`w-5 h-[3px] rounded-full mb-1.5 transition-all duration-200 ${
          active ? "bg-[#e85d2a] opacity-100 scale-x-100" : "bg-transparent opacity-0 scale-x-0"
        }`}
      />

      {/* Icon with tightly anchored notification badge */}
      <span className={`relative inline-flex items-center justify-center ${active ? "text-[#e85d2a]" : ""}`}>
        {icon}
        {badgeCount > 0 && (
          <span className="absolute -top-1.5 -left-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#e04f5f] text-white text-[10px] font-black flex items-center justify-center ring-2 ring-[#111620] tabular-nums leading-none">
            {formatPersianNumber(badgeCount)}
          </span>
        )}
      </span>

      <span
        className={`text-[10.5px] leading-none mt-1.5 ${
          active ? "font-extrabold text-[#f5f3ee]" : "font-medium"
        }`}
      >
        {label}
      </span>
    </button>
  );
}

function TelemetryRing({
  percent,
  color,
  children,
}: {
  percent: number;
  color: string;
  children: React.ReactNode;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const r = 15;
  const circumference = 2 * Math.PI * r;
  const visibleArc = clamped > 0 ? Math.max(4, clamped) : 0;
  const dashOffset = circumference * (1 - visibleArc / 100);

  return (
    <div className="relative w-9 h-9 shrink-0 flex items-center justify-center">
      <svg
        viewBox="0 0 36 36"
        className="w-9 h-9 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="#0f1623"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth="2.5"
        />
        {visibleArc > 0 && (
          <circle
            cx="18"
            cy="18"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-500"
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">
        {children}
      </span>
    </div>
  );
}
