import type {
  BadgeDefinition,
  DifficultyGrade,
  Season,
  UserBadgeStatus,
  XpBreakdown,
} from "@/types";

export interface RankTier {
  level: number;
  titleFa: string;
  minXp: number;
  badgeIcon: string;
  accentHex: string;
}

export const RANK_TIERS: RankTier[] = [
  { level: 1, titleFa: "رهگذر دشت", minXp: 0, badgeIcon: "footprints", accentHex: "#9aa5b1" },
  { level: 2, titleFa: "طبیعت‌گرد", minXp: 500, badgeIcon: "tree", accentHex: "#2ea87c" },
  { level: 3, titleFa: "کوهپیما", minXp: 1300, badgeIcon: "mountain", accentHex: "#3fb398" },
  { level: 4, titleFa: "دامنه‌نورد", minXp: 2500, badgeIcon: "compass", accentHex: "#5c9ce6" },
  { level: 5, titleFa: "قله‌نورد", minXp: 4200, badgeIcon: "summit", accentHex: "#76a8e8" },
  { level: 6, titleFa: "هم‌نورد ارشد", minXp: 6500, badgeIcon: "rope", accentHex: "#c98b4b" },
  { level: 7, titleFa: "سرپرست جلودار", minXp: 9500, badgeIcon: "flag", accentHex: "#e85d2a" },
  { level: 8, titleFa: "آلپینیست", minXp: 13500, badgeIcon: "pickaxe", accentHex: "#df683c" },
  { level: 9, titleFa: "عقاب البرز", minXp: 19000, badgeIcon: "simorgh", accentHex: "#d9a441" },
  { level: 10, titleFa: "سیمرغ طلایی", minXp: 26000, badgeIcon: "crown", accentHex: "#e5ba62" },
];

export const DIFFICULTY_META: Record<
  DifficultyGrade,
  { labelFa: string; shortFa: string; multiplier: number; color: string }
> = {
  1: {
    labelFa: "گلگشت / سبک",
    shortFa: "سبک",
    multiplier: 1.0,
    color: "text-[#4ec99b] bg-[#2ea87c]/12 border-[#2ea87c]/30",
  },
  2: {
    labelFa: "کوهپیمایی متوسط",
    shortFa: "متوسط",
    multiplier: 1.15,
    color: "text-[#7ab3f0] bg-[#5c9ce6]/12 border-[#5c9ce6]/30",
  },
  3: {
    labelFa: "کوهنوردی سنگین",
    shortFa: "سنگین",
    multiplier: 1.35,
    color: "text-[#e5ba62] bg-[#d9a441]/12 border-[#d9a441]/30",
  },
  4: {
    labelFa: "نیمه‌فنی / ارتفاع بالا",
    shortFa: "نیمه‌فنی",
    multiplier: 1.6,
    color: "text-[#f2875e] bg-[#e85d2a]/14 border-[#e85d2a]/35",
  },
  5: {
    labelFa: "فنی / یخ و دیواره",
    shortFa: "فنی",
    multiplier: 2.0,
    color: "text-[#ef7b88] bg-[#e04f5f]/14 border-[#e04f5f]/35",
  },
};

export const SEASON_META: Record<
  Season,
  { labelFa: string; icon: string; multiplier: number }
> = {
  spring: { labelFa: "بهار", icon: "spring", multiplier: 1.0 },
  summer: { labelFa: "تابستان", icon: "summer", multiplier: 1.0 },
  autumn: { labelFa: "پاییز", icon: "autumn", multiplier: 1.1 },
  winter: { labelFa: "زمستان", icon: "winter", multiplier: 1.5 },
};

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    code: "first_summit",
    titleFa: "گام نخست",
    descriptionFa: "ثبت اولین صعود رسمی در باشگاه",
    icon: "first_summit",
    tier: "bronze",
    category: "summit",
    targetValue: 1,
    unitFa: "صعود",
  },
  {
    code: "club_3000",
    titleFa: "باشگاه ۳۰۰۰ متری‌ها",
    descriptionFa: "صعود به حداقل یک قله بالای ۳۰۰۰ متر",
    icon: "club_3000",
    tier: "bronze",
    category: "summit",
    targetValue: 3000,
    unitFa: "متر ارتفاع",
  },
  {
    code: "club_4000",
    titleFa: "باشگاه ۴۰۰۰ متری‌ها",
    descriptionFa: "فتح حداقل یک قله بالای ۴۰۰۰ متر در ایران",
    icon: "club_4000",
    tier: "silver",
    category: "summit",
    targetValue: 4000,
    unitFa: "متر ارتفاع",
  },
  {
    code: "damavand_conqueror",
    titleFa: "فاتح بام ایران",
    descriptionFa: "صعود موفق به قله دماوند (۵۶۱۰ متر)",
    icon: "damavand_conqueror",
    tier: "legendary",
    category: "summit",
    targetValue: 1,
    unitFa: "دماوند",
  },
  {
    code: "simorgh_3",
    titleFa: "جوجه سیمرغ",
    descriptionFa: "صعود به ۳ قله از مجموعه ۳۱ قله طرح سیمرغ ایران",
    icon: "simorgh_3",
    tier: "bronze",
    category: "simorgh",
    targetValue: 3,
    unitFa: "قله سیمرغ",
  },
  {
    code: "simorgh_10",
    titleFa: "بال سیمرغ",
    descriptionFa: "صعود به ۱۰ قله از طرح سیمرغ استان‌های ایران",
    icon: "simorgh_10",
    tier: "silver",
    category: "simorgh",
    targetValue: 10,
    unitFa: "قله سیمرغ",
  },
  {
    code: "simorgh_20",
    titleFa: "پرواز سیمرغ",
    descriptionFa: "صعود به ۲۰ قله از طرح سیمرغ ایران",
    icon: "simorgh_20",
    tier: "gold",
    category: "simorgh",
    targetValue: 20,
    unitFa: "قله سیمرغ",
  },
  {
    code: "simorgh_31",
    titleFa: "افسانه سیمرغ",
    descriptionFa: "تکمیل هر ۳۱ قله بلند استان‌های ایران (نشان طلایی سیمرغ)",
    icon: "simorgh_31",
    tier: "legendary",
    category: "simorgh",
    targetValue: 31,
    unitFa: "قله سیمرغ",
  },
  {
    code: "winter_warrior",
    titleFa: "یخ‌شکن زمستانی",
    descriptionFa: "انجام حداقل یک صعود در فصل زمستان",
    icon: "winter_warrior",
    tier: "silver",
    category: "season",
    targetValue: 1,
    unitFa: "صعود زمستانی",
  },
  {
    code: "four_seasons",
    titleFa: "کوهنورد چهارفصل",
    descriptionFa: "ثبت صعود در هر ۴ فصل بهار، تابستان، پاییز و زمستان",
    icon: "four_seasons",
    tier: "gold",
    category: "season",
    targetValue: 4,
    unitFa: "فصل",
  },
  {
    code: "gpx_tracker",
    titleFa: "ردپای دقیق",
    descriptionFa: "ثبت صعود با فایل GPX معتبر از ساعت یا گوشی",
    icon: "gpx_tracker",
    tier: "bronze",
    category: "club",
    targetValue: 1,
    unitFa: "ترک GPX",
  },
  {
    code: "vertical_beast",
    titleFa: "نفسِ کوهستان",
    descriptionFa: "بیش از ۱۵۰۰ متر ارتفاع‌گیری در یک برنامه واحد",
    icon: "vertical_beast",
    tier: "silver",
    category: "endurance",
    targetValue: 1500,
    unitFa: "متر در یک روز",
  },
  {
    code: "marathon_hiker",
    titleFa: "ماراتن کوهستان",
    descriptionFa: "پیمایش بیش از ۲۰ کیلومتر در یک برنامه واحد",
    icon: "marathon_hiker",
    tier: "silver",
    category: "endurance",
    targetValue: 20,
    unitFa: "کیلومتر",
  },
  {
    code: "elevation_5k",
    titleFa: "صعودگر ۵۰۰۰",
    descriptionFa: "ثبت مجموع ۵,۰۰۰ متر ارتفاع‌گیری کل در باشگاه",
    icon: "elevation_5k",
    tier: "bronze",
    category: "endurance",
    targetValue: 5000,
    unitFa: "متر کل",
  },
  {
    code: "elevation_20k",
    titleFa: "ارتفاع‌گیر خستگی‌ناپذیر",
    descriptionFa: "ثبت مجموع ۲۰,۰۰۰ متر ارتفاع‌گیری کل (بیش از دو برابر اورست)",
    icon: "elevation_20k",
    tier: "gold",
    category: "endurance",
    targetValue: 20000,
    unitFa: "متر کل",
  },
  {
    code: "peak_collector_5",
    titleFa: "قله‌شناس",
    descriptionFa: "فتح ۵ قله منحصربه‌فرد مختلف",
    icon: "peak_collector_5",
    tier: "bronze",
    category: "summit",
    targetValue: 5,
    unitFa: "قله جدید",
  },
  {
    code: "peak_collector_15",
    titleFa: "جهانگرد کوهستان",
    descriptionFa: "فتح ۱۵ قله منحصربه‌فرد مختلف",
    icon: "peak_collector_15",
    tier: "gold",
    category: "summit",
    targetValue: 15,
    unitFa: "قله جدید",
  },
  {
    code: "trail_reporter",
    titleFa: "گزارش‌نویس مسیر",
    descriptionFa: "ثبت حداقل ۳ گزارش مسیر با وضعیت برف و چشمه برای هم‌نوردان",
    icon: "trail_reporter",
    tier: "silver",
    category: "club",
    targetValue: 3,
    unitFa: "گزارش",
  },
];

export function calculateLevelFromXp(xp: number): {
  level: number;
  rankTitle: string;
  badgeIcon: string;
  accentHex: string;
  currentTierMinXp: number;
  nextTierMinXp: number | null;
  progressPercent: number;
  xpToNext: number;
} {
  let current = RANK_TIERS[0];
  let next: RankTier | null = RANK_TIERS[1] ?? null;

  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (xp >= RANK_TIERS[i].minXp) {
      current = RANK_TIERS[i];
      next = RANK_TIERS[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      level: current.level,
      rankTitle: current.titleFa,
      badgeIcon: current.badgeIcon,
      accentHex: current.accentHex,
      currentTierMinXp: current.minXp,
      nextTierMinXp: null,
      progressPercent: 100,
      xpToNext: 0,
    };
  }

  const span = next.minXp - current.minXp;
  const gained = xp - current.minXp;
  const progressPercent = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));

  return {
    level: current.level,
    rankTitle: current.titleFa,
    badgeIcon: current.badgeIcon,
    accentHex: current.accentHex,
    currentTierMinXp: current.minXp,
    nextTierMinXp: next.minXp,
    progressPercent,
    xpToNext: Math.max(0, next.minXp - xp),
  };
}

export function calculateAscentXp(input: {
  peakElevation: number;
  elevationGainM: number;
  distanceKm: number;
  difficulty: DifficultyGrade;
  season: Season;
  isVerifiedOrGpx: boolean;
  isFirstTimePeak: boolean;
}): XpBreakdown {
  const basePeakXp = Math.round(input.peakElevation / 10);
  const elevationGainXp = Math.round(input.elevationGainM * 0.25);
  const distanceXp = Math.round(input.distanceKm * 12);

  const difficultyMultiplier = DIFFICULTY_META[input.difficulty]?.multiplier ?? 1.0;
  const seasonMultiplier = SEASON_META[input.season]?.multiplier ?? 1.0;

  const rawScore = (basePeakXp + elevationGainXp + distanceXp) * difficultyMultiplier * seasonMultiplier;
  const verifiedBonus = input.isVerifiedOrGpx ? Math.round(rawScore * 0.15) : 0;
  const firstTimePeakBonus = input.isFirstTimePeak ? 150 : 0;
  const totalXp = Math.round(rawScore + verifiedBonus + firstTimePeakBonus);

  return {
    basePeakXp,
    elevationGainXp,
    distanceXp,
    difficultyMultiplier,
    seasonMultiplier,
    verifiedBonus,
    firstTimePeakBonus,
    totalXp,
  };
}

export interface UserAscentStats {
  totalVerifiedAscents: number;
  maxPeakElevation: number;
  hasDamavand: boolean;
  uniquePeaksCount: number;
  uniqueSimorghCount: number;
  winterAscentsCount: number;
  uniqueSeasonsCount: number;
  gpxAscentsCount: number;
  maxSingleGainM: number;
  maxSingleDistanceKm: number;
  totalElevationGainM: number;
  detailedReportsCount: number;
}

export function evaluateUserBadges(
  stats: UserAscentStats,
  unlockedMap: Map<string, string>
): UserBadgeStatus[] {
  const valueForCode = (code: string): number => {
    switch (code) {
      case "first_summit":
        return stats.totalVerifiedAscents;
      case "club_3000":
        return stats.maxPeakElevation;
      case "club_4000":
        return stats.maxPeakElevation;
      case "damavand_conqueror":
        return stats.hasDamavand ? 1 : 0;
      case "simorgh_3":
      case "simorgh_10":
      case "simorgh_20":
      case "simorgh_31":
        return stats.uniqueSimorghCount;
      case "winter_warrior":
        return stats.winterAscentsCount;
      case "four_seasons":
        return stats.uniqueSeasonsCount;
      case "gpx_tracker":
        return stats.gpxAscentsCount;
      case "vertical_beast":
        return stats.maxSingleGainM;
      case "marathon_hiker":
        return Math.round(stats.maxSingleDistanceKm);
      case "elevation_5k":
      case "elevation_20k":
        return stats.totalElevationGainM;
      case "peak_collector_5":
      case "peak_collector_15":
        return stats.uniquePeaksCount;
      case "trail_reporter":
        return stats.detailedReportsCount;
      default:
        return 0;
    }
  };

  return BADGE_DEFINITIONS.map((def) => {
    const currentValue = valueForCode(def.code);
    const unlockedAt = unlockedMap.get(def.code) ?? null;
    const isReached = currentValue >= def.targetValue;
    const progressPercent = Math.min(
      100,
      Math.round((Math.min(currentValue, def.targetValue) / def.targetValue) * 100)
    );
    return {
      ...def,
      unlocked: Boolean(unlockedAt) || isReached,
      unlockedAt,
      currentValue,
      progressPercent,
    };
  });
}

export function formatPersianNumber(value: number, maximumFractionDigits = 0): string {
  try {
    return new Intl.NumberFormat("fa-IR", { maximumFractionDigits }).format(value);
  } catch {
    return String(value);
  }
}

export function formatJalaliDate(isoDate: string): string {
  try {
    const date = new Date(isoDate.includes("T") ? isoDate : `${isoDate}T12:00:00Z`);
    if (Number.isNaN(date.getTime())) return isoDate;
    return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(date);
  } catch {
    return isoDate;
  }
}

export function detectSeasonFromDate(isoDate: string): Season {
  const d = new Date(isoDate.includes("T") ? isoDate : `${isoDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "summer";
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  if ((month === 3 && day >= 21) || month === 4 || month === 5 || (month === 6 && day <= 21)) {
    return "spring";
  }
  if ((month === 6 && day >= 22) || month === 7 || month === 8 || (month === 9 && day <= 22)) {
    return "summer";
  }
  if ((month === 9 && day >= 23) || month === 10 || month === 11 || (month === 12 && day <= 21)) {
    return "autumn";
  }
  return "winter";
}
