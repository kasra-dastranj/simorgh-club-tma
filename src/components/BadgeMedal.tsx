"use client";

import { BadgeGlyph } from "@/components/Icons";
import type { UserBadgeStatus } from "@/types";

interface Props {
  code: string;
  tier: UserBadgeStatus["tier"];
  unlocked: boolean;
  size?: "sm" | "md" | "lg";
}

const MEDAL_PALETTE: Record<
  UserBadgeStatus["tier"],
  {
    outerStroke: string;
    innerStroke: string;
    fillTop: string;
    fillBottom: string;
    iconColor: string;
    glow: string;
  }
> = {
  bronze: {
    outerStroke: "#c98653",
    innerStroke: "#7a4e2d",
    fillTop: "#3b2618",
    fillBottom: "#1d130c",
    iconColor: "#e6aa7a",
    glow: "rgba(201, 134, 83, 0.22)",
  },
  silver: {
    outerStroke: "#cbd5e1",
    innerStroke: "#64748b",
    fillTop: "#283240",
    fillBottom: "#131820",
    iconColor: "#e2e8f0",
    glow: "rgba(203, 213, 225, 0.18)",
  },
  gold: {
    outerStroke: "#f0c259",
    innerStroke: "#9e7322",
    fillTop: "#3c2e12",
    fillBottom: "#1b1408",
    iconColor: "#f7d47c",
    glow: "rgba(240, 194, 89, 0.28)",
  },
  legendary: {
    outerStroke: "#f47942",
    innerStroke: "#d9a441",
    fillTop: "#421e12",
    fillBottom: "#1a0e0a",
    iconColor: "#ffd08a",
    glow: "rgba(232, 93, 42, 0.32)",
  },
};

/**
 * مدال شش‌ضلعی فلزی/میناکاری‌شده کوهنوردی برای نشان‌های باشگاه
 */
export function BadgeMedal({ code, tier, unlocked, size = "md" }: Props) {
  const p = MEDAL_PALETTE[tier];
  const boxSize =
    size === "sm" ? "w-9 h-9" : size === "lg" ? "w-14 h-14" : "w-12 h-12";
  const iconSize =
    size === "sm" ? "w-4 h-4" : size === "lg" ? "w-6 h-6" : "w-5 h-5";

  const gradId = `medal-${code}-${tier}-${size}`;

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center ${boxSize}`}
      style={
        unlocked
          ? { filter: `drop-shadow(0 4px 10px ${p.glow})` }
          : undefined
      }
    >
      <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={unlocked ? p.fillTop : "#1d232c"} />
            <stop offset="100%" stopColor={unlocked ? p.fillBottom : "#12161c"} />
          </linearGradient>
        </defs>
        {/* Outer Alpine Shield Hexagon */}
        <polygon
          points="24,2 43,12.5 43,35.5 24,46 5,35.5 5,12.5"
          fill={`url(#${gradId})`}
          stroke={unlocked ? p.outerStroke : "#2c3542"}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Inner Bevel Ring */}
        <polygon
          points="24,6.5 39,14.8 39,33.2 24,41.5 9,33.2 9,14.8"
          fill="none"
          stroke={unlocked ? p.innerStroke : "#222934"}
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </svg>
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{ color: unlocked ? p.iconColor : "#566170" }}
      >
        <BadgeGlyph code={code} className={iconSize} />
      </div>
    </div>
  );
}
