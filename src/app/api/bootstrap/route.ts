import { NextResponse } from "next/server";
import {
  getCfEnv,
  getClubTrips,
  getDb,
  getGearItems,
  getLeaderboard,
  getUserAscentStats,
  getUserBadges,
  mapAscentRow,
  mapPeakRow,
  mapUserRow,
  resolveRequestUser,
} from "@/lib/db";
import { calculateLevelFromXp } from "@/lib/gamification";

export async function GET(request: Request) {
  try {
    const db = await getDb();
    const cfEnv = getCfEnv();
    const { user, authMode } = await resolveRequestUser(request);

    const [
      peaksRes,
      userStats,
      badges,
      userPeakRes,
      peakClubStatsRes,
      feedRes,
      pendingRes,
      leaderboard,
      trips,
      gear,
      allUsersRes,
      clubSummaryRow,
    ] = await Promise.all([
      db.prepare("SELECT * FROM peaks ORDER BY is_simorgh DESC, elevation DESC").all(),
      getUserAscentStats(user.id, db),
      getUserBadges(user.id, db),
      db
        .prepare("SELECT DISTINCT peak_id FROM ascents WHERE user_id = ? AND status = 'verified'")
        .bind(user.id)
        .all<{ peak_id: number }>(),
      db
        .prepare(
          `
          SELECT peak_id, COUNT(*) as ascent_count, COUNT(DISTINCT user_id) as unique_climbers
          FROM ascents
          WHERE status = 'verified'
          GROUP BY peak_id
        `
        )
        .all<{ peak_id: number; ascent_count: number; unique_climbers: number }>(),
      db
        .prepare(
          `
          SELECT
            a.*,
            (u.first_name || ' ' || COALESCE(u.last_name, '')) as user_name,
            u.avatar_emoji as user_avatar,
            u.rank_title as user_rank,
            p.name_fa as peak_name_fa,
            p.elevation as peak_elevation,
            p.province as peak_province,
            p.is_simorgh as peak_is_simorgh,
            (SELECT COUNT(*) FROM ascent_kudos ak WHERE ak.ascent_id = a.id AND ak.user_id = ?) as user_has_kudoed
          FROM ascents a
          JOIN users u ON u.id = a.user_id
          JOIN peaks p ON p.id = a.peak_id
          WHERE a.status = 'verified' OR a.user_id = ?
          ORDER BY a.ascent_date DESC, a.id DESC
          LIMIT 40
        `
        )
        .bind(user.id, user.id)
        .all(),
      user.role === "admin" || user.role === "leader"
        ? db
            .prepare(
              `
              SELECT
                a.*,
                (u.first_name || ' ' || COALESCE(u.last_name, '')) as user_name,
                u.avatar_emoji as user_avatar,
                u.rank_title as user_rank,
                p.name_fa as peak_name_fa,
                p.elevation as peak_elevation,
                p.province as peak_province,
                p.is_simorgh as peak_is_simorgh
              FROM ascents a
              JOIN users u ON u.id = a.user_id
              JOIN peaks p ON p.id = a.peak_id
              WHERE a.status = 'pending'
              ORDER BY a.created_at DESC
            `
            )
            .all()
        : Promise.resolve({ results: [] as Array<Record<string, unknown>> }),
      getLeaderboard("xp", "all", db),
      getClubTrips(user.id, db),
      getGearItems(db),
      db.prepare("SELECT * FROM users ORDER BY id ASC").all(),
      db
        .prepare(
          `
          SELECT
            COUNT(*) as total_ascents,
            COALESCE(SUM(elevation_gain_m), 0) as total_elevation,
            COALESCE(SUM(distance_km), 0) as total_distance,
            COUNT(DISTINCT peak_id) as unique_peaks
          FROM ascents
          WHERE status = 'verified'
        `
        )
        .first(),
    ]);

    const peaks = peaksRes.results.map(mapPeakRow);
    const levelInfo = calculateLevelFromXp(user.xp);
    const userSummitedPeakIds = userPeakRes.results.map((r) => Number(r.peak_id));

    const peakStatsMap: Record<number, { ascentCount: number; uniqueClimbers: number }> = {};
    for (const r of peakClubStatsRes.results) {
      peakStatsMap[Number(r.peak_id)] = {
        ascentCount: Number(r.ascent_count),
        uniqueClimbers: Number(r.unique_climbers),
      };
    }

    const feedAscents = feedRes.results.map(mapAscentRow);
    const pendingAscents = pendingRes.results.map(mapAscentRow);
    const members = allUsersRes.results.map(mapUserRow);

    return NextResponse.json({
      clubName: cfEnv.NEXT_PUBLIC_CLUB_NAME || "باشگاه کوهنوردی سیمرغ",
      authMode,
      currentUser: user,
      levelInfo,
      userStats,
      badges,
      peaks,
      peakStatsMap,
      userSummitedPeakIds,
      feedAscents,
      pendingAscents,
      leaderboard,
      trips,
      gear,
      members: authMode === "demo" || user.role !== "member" ? members : [],
      clubSummary: {
        memberCount: members.length,
        totalAscents: Number(clubSummaryRow?.total_ascents || 0),
        totalElevationM: Number(clubSummaryRow?.total_elevation || 0),
        totalDistanceKm: Number(Number(clubSummaryRow?.total_distance || 0).toFixed(1)),
        uniquePeaks: Number(clubSummaryRow?.unique_peaks || 0),
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "احراز هویت تلگرام انجام نشد." }, { status: 401 });
    }
    console.error("Bootstrap API error:", err);
    return NextResponse.json({ error: "خطا در بارگذاری اطلاعات باشگاه" }, { status: 500 });
  }
}
