"use client";

import { useEffect, useState } from "react";
import { Award, Crown, Lock, Medal, TrendingUp } from "lucide-react";
import { BadgeMedal } from "@/components/BadgeMedal";
import { MemberMonogram } from "@/components/Icons";
import { formatPersianNumber } from "@/lib/gamification";
import type { LeaderboardEntry, UserBadgeStatus } from "@/types";

interface Props {
  initialLeaderboard: LeaderboardEntry[];
  currentUserId: number;
  badges: UserBadgeStatus[];
}

type Metric = "xp" | "elevation" | "distance" | "simorgh";
type Period = "all" | "season" | "month";

const TIER_TAGS: Record<UserBadgeStatus["tier"], { label: string; badgeClass: string }> = {
  bronze: {
    label: "برنزی",
    badgeClass: "bg-[#7c563a]/20 text-[#e6aa7a] border-[#7c563a]/40",
  },
  silver: {
    label: "نقره‌ای",
    badgeClass: "bg-[#64748b]/20 text-[#cbd5e1] border-[#64748b]/40",
  },
  gold: {
    label: "طلایی",
    badgeClass: "bg-[#d9a441]/18 text-[#f0c259] border-[#d9a441]/40",
  },
  legendary: {
    label: "افسانه‌ای",
    badgeClass: "bg-[#e85d2a]/20 text-[#ff9f76] border-[#e85d2a]/45",
  },
};

export function LeaderboardTab({ initialLeaderboard, currentUserId, badges }: Props) {
  const [section, setSection] = useState<"ranking" | "badges">("ranking");
  const [metric, setMetric] = useState<Metric>("xp");
  const [period, setPeriod] = useState<Period>("all");
  const [rows, setRows] = useState<LeaderboardEntry[]>(initialLeaderboard);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/leaderboard?metric=${metric}&period=${period}`);
        const data = (await res.json()) as { leaderboard?: LeaderboardEntry[] };
        if (active && Array.isArray(data.leaderboard)) {
          setRows(data.leaderboard);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [metric, period]);

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  const renderMetricValue = (entry: LeaderboardEntry, className = "") => {
    if (metric === "xp") {
      return (
        <span dir="ltr" className={`inline-block tabular-nums ${className}`}>
          {formatPersianNumber(entry.xp)} XP
        </span>
      );
    }
    if (metric === "elevation") {
      return (
        <span className={`tabular-nums ${className}`}>
          {formatPersianNumber(entry.totalElevationGainM)} متر
        </span>
      );
    }
    if (metric === "distance") {
      return (
        <span className={`tabular-nums ${className}`}>
          {formatPersianNumber(entry.totalDistanceKm, 1)} ک‌م
        </span>
      );
    }
    return (
      <span className={`tabular-nums ${className}`}>
        {formatPersianNumber(entry.simorghCount)} / ۳۱
      </span>
    );
  };

  const top3 = rows.slice(0, 3);

  return (
    <div className="space-y-4 pb-6">
      {/* Segmented Switch */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#121720] border border-[#232c3b]">
        <button
          onClick={() => setSection("ranking")}
          aria-pressed={section === "ranking"}
          className={`min-h-[42px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
            section === "ranking"
              ? "bg-[#1a212e] text-[#f5f3ee] border border-[#323f54]"
              : "text-[#a8b3c2]"
          }`}
        >
          <TrendingUp className="w-4 h-4 text-[#e85d2a]" />
          جدول رتبه‌بندی باشگاه
        </button>
        <button
          onClick={() => setSection("badges")}
          aria-pressed={section === "badges"}
          className={`min-h-[42px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition tabular-nums ${
            section === "badges"
              ? "bg-[#1a212e] text-[#f5f3ee] border border-[#323f54]"
              : "text-[#a8b3c2]"
          }`}
        >
          <Award className="w-4 h-4 text-[#d9a441]" />
          کلکسیون نشان‌ها ({formatPersianNumber(unlockedCount)}/{formatPersianNumber(badges.length)})
        </button>
      </div>

      {section === "ranking" ? (
        <>
          {/* Metric & Period Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="grid grid-cols-4 gap-1.5 flex-1">
              {(
                [
                  ["xp", "امتیاز XP"],
                  ["elevation", "ارتفاع‌گیری"],
                  ["distance", "مسافت"],
                  ["simorgh", "سیمرغ"],
                ] as Array<[Metric, string]>
              ).map(([m, label]) => (
                <button
                  key={m}
                  aria-pressed={metric === m}
                  onClick={() => setMetric(m)}
                  className={`min-h-[38px] rounded-xl text-xs font-bold border transition ${
                    metric === m
                      ? "bg-[#e85d2a]/16 border-[#e85d2a] text-[#f5f3ee]"
                      : "bg-[#121720] border-[#232c3b] text-[#a8b3c2]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center gap-1 bg-[#121720] border border-[#232c3b] rounded-xl p-1">
              {(
                [
                  ["all", "کل تاریخ"],
                  ["season", "فصلی"],
                  ["month", "۳۰ روز"],
                ] as Array<[Period, string]>
              ).map(([p, label]) => (
                <button
                  key={p}
                  aria-pressed={period === p}
                  onClick={() => setPeriod(p)}
                  className={`min-h-[30px] px-3 rounded-lg text-xs font-semibold transition ${
                    period === p
                      ? "bg-[#1a212e] text-[#f5f3ee]"
                      : "text-[#7c889a] hover:text-[#a8b3c2]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Athletic Stepped Podium */}
          {top3.length > 0 && (
            <div className="grid grid-cols-3 gap-2.5 items-end pt-4">
              {/* 2nd Place (Silver Pedestal) */}
              {top3[1] ? (
                <div className="panel rounded-2xl overflow-hidden text-center">
                  <div className="h-1.5 bg-[#94a3b8]" />
                  <div className="p-3 space-y-1.5">
                    <div className="flex justify-center">
                      <MemberMonogram name={top3[1].fullName} seed={top3[1].userId} avatarUrl={top3[1].avatarEmoji} size="md" />
                    </div>
                    <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#cbd5e1] text-[#0a0d12] text-xs font-bold tabular-nums">
                      ۲
                    </div>
                    <div className="text-xs font-extrabold text-[#f5f3ee] truncate">
                      {top3[1].fullName}
                    </div>
                    <div className="text-[11px] text-[#7c889a] truncate">{top3[1].rankTitle}</div>
                    <div className="pt-1">
                      {renderMetricValue(top3[1], "text-xs font-bold text-[#cbd5e1]")}
                    </div>
                  </div>
                </div>
              ) : (
                <div />
              )}

              {/* 1st Place (Elevated Gold Crown Pedestal) */}
              <div className="panel rounded-2xl overflow-hidden text-center border-[#d9a441]/60 -mt-4 bg-gradient-to-b from-[#231d11] to-[#121720]">
                <div className="h-2 bg-gradient-to-l from-[#f0c259] via-[#d9a441] to-[#b88625]" />
                <div className="p-3.5 space-y-1.5">
                  <Crown className="w-5 h-5 text-[#f0c259] mx-auto" />
                  <div className="flex justify-center">
                    <MemberMonogram name={top3[0].fullName} seed={top3[0].userId} avatarUrl={top3[0].avatarEmoji} size="lg" />
                  </div>
                  <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#f0c259] text-[#0a0d12] text-xs font-bold tabular-nums">
                    ۱
                  </div>
                  <div className="text-sm font-black text-[#f5f3ee] truncate">
                    {top3[0].fullName}
                  </div>
                  <div className="text-[11px] text-[#f0c259] font-bold truncate">
                    {top3[0].rankTitle}
                  </div>
                  <div className="pt-1">
                    {renderMetricValue(top3[0], "text-sm font-bold text-[#f0c259]")}
                  </div>
                </div>
              </div>

              {/* 3rd Place (Bronze Pedestal) */}
              {top3[2] ? (
                <div className="panel rounded-2xl overflow-hidden text-center">
                  <div className="h-1.5 bg-[#c98653]" />
                  <div className="p-3 space-y-1.5">
                    <div className="flex justify-center">
                      <MemberMonogram name={top3[2].fullName} seed={top3[2].userId} avatarUrl={top3[2].avatarEmoji} size="md" />
                    </div>
                    <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#d4986a] text-[#0a0d12] text-xs font-bold tabular-nums">
                      ۳
                    </div>
                    <div className="text-xs font-extrabold text-[#f5f3ee] truncate">
                      {top3[2].fullName}
                    </div>
                    <div className="text-[11px] text-[#7c889a] truncate">{top3[2].rankTitle}</div>
                    <div className="pt-1">
                      {renderMetricValue(top3[2], "text-xs font-bold text-[#e6aa7a]")}
                    </div>
                  </div>
                </div>
              ) : (
                <div />
              )}
            </div>
          )}

          {/* Full Ranked Club List */}
          <div
            className={`panel rounded-2xl divide-y divide-[#232c3b] overflow-hidden transition-opacity ${
              loading ? "opacity-60" : "opacity-100"
            }`}
          >
            {rows.map((entry) => {
              const isMe = entry.userId === currentUserId;
              return (
                <div
                  key={entry.userId}
                  className={`px-4 py-3 flex items-center justify-between gap-3 ${
                    isMe ? "bg-[#e85d2a]/10" : ""
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-center text-xs font-black text-[#7c889a] tabular-nums">
                      {formatPersianNumber(entry.rank)}
                    </span>
                    <MemberMonogram name={entry.fullName} seed={entry.userId} avatarUrl={entry.avatarEmoji} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-[#f5f3ee] truncate">
                          {entry.fullName}
                        </span>
                        {isMe && (
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#e85d2a]/20 text-[#ff9f76] font-bold">
                            شما
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#7c889a] tabular-nums">
                        سطح {formatPersianNumber(entry.level)} ({entry.rankTitle}) ·{" "}
                        {formatPersianNumber(entry.uniquePeaks)} قله ·{" "}
                        {formatPersianNumber(entry.badgeCount)} نشان
                      </div>
                    </div>
                  </div>
                  <div className="text-left shrink-0 tabular-nums">
                    <div>{renderMetricValue(entry, "text-xs font-extrabold text-[#f5f3ee]")}</div>
                    <div className="text-[11px] text-[#7c889a]">
                      {formatPersianNumber(entry.totalAscents)} صعود
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        /* Collectible Enamel Medals Showcase (2-col mobile, 3-col desktop) */
        <div className="space-y-3.5">
          <div className="panel rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#d9a441]/14 border border-[#d9a441]/30 text-[#f0c259] flex items-center justify-center shrink-0">
                <Medal className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[#f5f3ee]">مدال‌ها و نشان‌های افتخار</h3>
                <p className="text-xs text-[#a8b3c2]">
                  با ثبت هر صعود رسمی، نشان‌های جدید به‌صورت خودکار به کلکسیون شما اضافه می‌شوند
                </p>
              </div>
            </div>
            <span className="text-lg font-bold text-[#f0c259] tabular-nums shrink-0">
              {formatPersianNumber(unlockedCount)}
              <span className="text-xs font-medium text-[#7c889a]">/{formatPersianNumber(badges.length)}</span>
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {badges.map((badge) => {
              const tierInfo = TIER_TAGS[badge.tier];
              return (
                <div
                  key={badge.code}
                  className={`panel rounded-2xl p-3.5 flex flex-col justify-between gap-3 transition ${
                    badge.unlocked
                      ? "border-[#323f54] bg-gradient-to-b from-[#171d29] to-[#121720]"
                      : "opacity-70"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <BadgeMedal
                        code={badge.code}
                        tier={badge.tier}
                        unlocked={badge.unlocked}
                        size="md"
                      />
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-md font-bold border flex items-center gap-1 ${
                          badge.unlocked
                            ? tierInfo.badgeClass
                            : "bg-[#1a212e] border-[#232c3b] text-[#7c889a]"
                        }`}
                      >
                        {!badge.unlocked && <Lock className="w-3 h-3" />}
                        {tierInfo.label}
                      </span>
                    </div>

                    <h4 className="text-xs font-extrabold text-[#f5f3ee] mb-1">{badge.titleFa}</h4>
                    <p className="text-[11px] text-[#a8b3c2] leading-relaxed">
                      {badge.descriptionFa}
                    </p>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-[#a8b3c2] tabular-nums mb-1.5">
                      <span className={badge.unlocked ? "text-[#4ec99b] font-bold" : ""}>
                        {badge.unlocked ? "دریافت شده" : "پیشرفت"}
                      </span>
                      <span>
                        {formatPersianNumber(Math.min(badge.currentValue, badge.targetValue))} /{" "}
                        {formatPersianNumber(badge.targetValue)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#1a212e] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          badge.unlocked ? "bg-[#2ea87c]" : "bg-[#e85d2a]"
                        }`}
                        style={{ width: `${badge.progressPercent}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
