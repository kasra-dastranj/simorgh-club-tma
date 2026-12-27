export type UserRole = "member" | "leader" | "admin";

export type Season = "spring" | "summer" | "autumn" | "winter";

export type DifficultyGrade = 1 | 2 | 3 | 4 | 5;

export type AscentStatus = "verified" | "pending" | "rejected";

export type AscentSource = "manual" | "gpx" | "leader_batch";

export interface TrailConditions {
  snowLevel?: "none" | "light" | "heavy" | "icy";
  waterSource?: "available" | "seasonal" | "none";
  cellSignal?: "good" | "weak" | "none";
  wind?: "calm" | "moderate" | "strong";
}

export interface User {
  id: number;
  telegramId: string;
  username: string | null;
  firstName: string;
  lastName: string | null;
  avatarEmoji: string;
  role: UserRole;
  bio: string | null;
  xp: number;
  level: number;
  rankTitle: string;
  insuranceExpiry: string | null; // ISO date YYYY-MM-DD
  certifications: string[]; // e.g., ["کارآموزی کوهپیمایی", "برف و یخ"]
  bloodType: string | null;
  emergencyPhone: string | null;
  joinedAt: string;
}

export interface Peak {
  id: number;
  slug: string;
  nameFa: string;
  nameEn: string;
  province: string;
  range: string;
  elevation: number; // meters
  lat: number;
  lng: number;
  difficulty: DifficultyGrade;
  isSimorgh: boolean;
  standardRoute: string;
  description: string;
}

export interface GpxPoint {
  lat: number;
  lng: number;
  ele: number;
  distKm: number;
}

export interface GpxAnalysis {
  fileName: string;
  distanceKm: number;
  elevationGainM: number;
  elevationLossM: number;
  maxElevationM: number;
  minElevationM: number;
  durationMinutes: number;
  startTime: string | null;
  pointCount: number;
  profile: Array<{ distKm: number; ele: number }>;
  matchedPeaks: Array<{
    peakId: number;
    nameFa: string;
    elevation: number;
    distanceFromSummitM: number;
  }>;
}

export interface XpBreakdown {
  basePeakXp: number;
  elevationGainXp: number;
  distanceXp: number;
  difficultyMultiplier: number;
  seasonMultiplier: number;
  verifiedBonus: number;
  firstTimePeakBonus: number;
  totalXp: number;
}

export interface Ascent {
  id: number;
  userId: number;
  peakId: number;
  tripId: number | null;
  ascentDate: string; // YYYY-MM-DD
  season: Season;
  difficulty: DifficultyGrade;
  distanceKm: number;
  elevationGainM: number;
  durationMinutes: number;
  routeName: string | null;
  notes: string | null;
  photoUrl: string | null;
  conditions: TrailConditions;
  source: AscentSource;
  gpxSummary: string | null;
  xpAwarded: number;
  status: AscentStatus;
  verifiedBy: number | null;
  kudosCount: number;
  createdAt: string;
  // Joined fields
  userName?: string;
  userAvatar?: string;
  userRank?: string;
  peakNameFa?: string;
  peakElevation?: number;
  peakProvince?: string;
  peakIsSimorgh?: boolean;
  userHasKudoed?: boolean;
}

export interface BadgeDefinition {
  code: string;
  titleFa: string;
  descriptionFa: string;
  icon: string;
  tier: "bronze" | "silver" | "gold" | "legendary";
  category: "summit" | "simorgh" | "endurance" | "season" | "club";
  targetValue: number;
  unitFa: string;
}

export interface UserBadgeStatus extends BadgeDefinition {
  unlocked: boolean;
  unlockedAt: string | null;
  currentValue: number;
  progressPercent: number;
}

export interface LeaderboardEntry {
  rank: number;
  userId: number;
  fullName: string;
  username: string | null;
  avatarEmoji: string;
  level: number;
  rankTitle: string;
  xp: number;
  totalAscents: number;
  uniquePeaks: number;
  simorghCount: number;
  totalElevationGainM: number;
  totalDistanceKm: number;
  badgeCount: number;
}

export interface ClubTrip {
  id: number;
  title: string;
  peakId: number;
  peakNameFa?: string;
  peakElevation?: number;
  peakProvince?: string;
  leaderId: number;
  leaderName?: string;
  tripDate: string; // YYYY-MM-DD
  meetingPoint: string;
  difficulty: DifficultyGrade;
  season: Season;
  maxCapacity: number;
  registeredCount: number;
  isRegistered?: boolean;
  requiredCert: string | null;
  gearChecklist: string[];
  costToman: number;
  status: "open" | "full" | "completed" | "cancelled";
  description: string;
  attendees?: Array<{
    userId: number;
    fullName: string;
    avatarEmoji: string;
    insuranceValid: boolean;
    ascentLogged: boolean;
  }>;
}

export interface GearItem {
  id: number;
  name: string;
  category: string;
  code: string;
  condition: "excellent" | "good" | "needs_repair";
  status: "available" | "loaned";
  borrowerId: number | null;
  borrowerName: string | null;
  dueDate: string | null;
}
