"use client";

import {
  Award,
  Compass,
  Crown,
  Feather,
  FileText,
  Flag,
  Flame,
  Footprints,
  Leaf,
  Map,
  Mountain,
  MountainSnow,
  Pickaxe,
  Satellite,
  Snowflake,
  Sparkles,
  Sun,
  Tent,
  TreePine,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import type { Season } from "@/types";

export const ALPINE_AVATARS = [
  "/images/avatars/member-1.jpg",
  "/images/avatars/member-2.jpg",
  "/images/avatars/member-3.jpg",
  "/images/avatars/member-4.jpg",
  "/images/avatars/member-5.jpg",
  "/images/avatars/member-6.jpg",
] as const;

export function resolveMemberAvatar(seed = 1, customAvatar?: string | null): string {
  if (
    customAvatar &&
    (customAvatar.startsWith("/") ||
      customAvatar.startsWith("http://") ||
      customAvatar.startsWith("https://") ||
      customAvatar.startsWith("data:image/"))
  ) {
    return customAvatar;
  }
  const idx = Math.abs(Math.max(1, seed) - 1) % ALPINE_AVATARS.length;
  return ALPINE_AVATARS[idx];
}

/**
 * نشان هندسی اختصاصی باشگاه کوهنوردی سیمرغ
 */
export function SimorghCrest({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 25L13.5 9.5L18.2 17L21.5 12.5L28 25H4Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M10.4 14.6L13.5 16.4L16.3 14.1"
        stroke="#d9a441"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19 6.5C22.2 5.4 25.6 6.2 28 8.6C25.2 8.7 22.8 9.6 21 11.1"
        stroke="#e85d2a"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * آواتار دایره‌ای واقعی کوهنوردی (با پشتیبانی از عکس تلگرام، پورتریت‌های باشگاه و حلقه طلایی سرپرست)
 */
export function MemberMonogram({
  name,
  seed = 1,
  avatarUrl,
  size = "md",
  isLeader = false,
}: {
  name: string;
  seed?: number;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg";
  isLeader?: boolean;
}) {
  const src = resolveMemberAvatar(seed, avatarUrl);
  const dims =
    size === "sm"
      ? "w-8 h-8"
      : size === "lg"
      ? "w-14 h-14"
      : "w-10 h-10";

  const ringClass = isLeader
    ? "ring-2 ring-[#d9a441] ring-offset-2 ring-offset-[#121720]"
    : "ring-1 ring-white/15";

  return (
    <div className={`relative shrink-0 rounded-full ${dims} ${ringClass}`}>
      <img
        src={src}
        alt={name}
        className="w-full h-full rounded-full object-cover object-top block"
      />
      {isLeader && size === "lg" && (
        <span
          className="absolute -bottom-0.5 -left-0.5 w-5 h-5 rounded-full bg-[#d9a441] text-[#0a0d12] border-2 border-[#121720] flex items-center justify-center"
          title="سرپرست باشگاه"
        >
          <Crown className="w-2.5 h-2.5 stroke-[2.5]" />
        </span>
      )}
    </div>
  );
}

export function SeasonIcon({
  season,
  className = "w-3.5 h-3.5",
}: {
  season: Season;
  className?: string;
}) {
  switch (season) {
    case "spring":
      return <Leaf className={`${className} text-[#2ea87c]`} />;
    case "summer":
      return <Sun className={`${className} text-[#d9a441]`} />;
    case "autumn":
      return <Flame className={`${className} text-[#e85d2a]`} />;
    case "winter":
      return <Snowflake className={`${className} text-[#5c9ce6]`} />;
  }
}

export function RankIcon({
  level,
  className = "w-4 h-4",
}: {
  level: number;
  className?: string;
}) {
  if (level >= 10) return <Crown className={className} />;
  if (level >= 8) return <Pickaxe className={className} />;
  if (level >= 7) return <Flag className={className} />;
  if (level >= 5) return <MountainSnow className={className} />;
  if (level >= 4) return <Compass className={className} />;
  if (level >= 3) return <Mountain className={className} />;
  if (level >= 2) return <TreePine className={className} />;
  return <Footprints className={className} />;
}

export function BadgeGlyph({
  code,
  className = "w-5 h-5",
}: {
  code: string;
  className?: string;
}) {
  switch (code) {
    case "first_summit":
      return <Footprints className={className} />;
    case "club_3000":
      return <Mountain className={className} />;
    case "club_4000":
      return <MountainSnow className={className} />;
    case "damavand_conqueror":
      return <Crown className={className} />;
    case "simorgh_3":
      return <Feather className={className} />;
    case "simorgh_10":
      return <SimorghCrest className={className} />;
    case "simorgh_20":
      return <Flame className={className} />;
    case "simorgh_31":
      return <Trophy className={className} />;
    case "winter_warrior":
      return <Snowflake className={className} />;
    case "four_seasons":
      return <Compass className={className} />;
    case "gpx_tracker":
      return <Satellite className={className} />;
    case "vertical_beast":
      return <TrendingUp className={className} />;
    case "marathon_hiker":
      return <Tent className={className} />;
    case "elevation_5k":
      return <Zap className={className} />;
    case "elevation_20k":
      return <Award className={className} />;
    case "peak_collector_5":
      return <Map className={className} />;
    case "peak_collector_15":
      return <Sparkles className={className} />;
    case "trail_reporter":
      return <FileText className={className} />;
    default:
      return <Award className={className} />;
  }
}
