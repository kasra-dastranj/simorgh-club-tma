import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getCfEnv,
  getDb,
  mapAscentRow,
  mapPeakRow,
  recalculateUserProgress,
  resolveRequestUser,
} from "@/lib/db";
import { calculateAscentXp, calculateLevelFromXp, detectSeasonFromDate } from "@/lib/gamification";
import { sendClubTelegramNotification } from "@/lib/telegram-auth";
import type { DifficultyGrade, Season } from "@/types";

const createAscentSchema = z.object({
  peakId: z.number().int().positive(),
  ascentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  season: z.enum(["spring", "summer", "autumn", "winter"]).optional(),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  distanceKm: z.number().min(0.1).max(300),
  elevationGainM: z.number().min(0).max(12000),
  durationMinutes: z.number().min(10).max(10000),
  routeName: z.string().max(150).optional().nullable(),
  notes: z.string().max(1500).optional().nullable(),
  source: z.enum(["manual", "gpx"]).default("manual"),
  gpxSummary: z.string().max(4000).optional().nullable(),
  conditions: z
    .object({
      snowLevel: z.enum(["none", "light", "heavy", "icy"]).optional(),
      waterSource: z.enum(["available", "seasonal", "none"]).optional(),
      cellSignal: z.enum(["good", "weak", "none"]).optional(),
      wind: z.enum(["calm", "moderate", "strong"]).optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const cfEnv = getCfEnv();
    const { user } = await resolveRequestUser(request);

    const body = await request.json();
    const parsed = createAscentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "اطلاعات واردشده معتبر نیست", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const peakRow = await db.prepare("SELECT * FROM peaks WHERE id = ?").bind(data.peakId).first();
    if (!peakRow) {
      return NextResponse.json({ error: "قله انتخاب‌شده یافت نشد" }, { status: 404 });
    }
    const peak = mapPeakRow(peakRow);

    const season: Season = data.season ?? detectSeasonFromDate(data.ascentDate);
    const prevPeakCount = await db
      .prepare("SELECT COUNT(*) as c FROM ascents WHERE user_id = ? AND peak_id = ? AND status = 'verified'")
      .bind(user.id, peak.id)
      .first<{ c: number }>();
    const isFirstTimePeak = Number(prevPeakCount?.c || 0) === 0;

    // Auto-verify if GPX track is attached OR submitted by a leader/admin
    const autoVerify = data.source === "gpx" || user.role === "leader" || user.role === "admin";
    const status = autoVerify ? "verified" : "pending";

    const xpBreakdown = calculateAscentXp({
      peakElevation: peak.elevation,
      elevationGainM: data.elevationGainM,
      distanceKm: data.distanceKm,
      difficulty: data.difficulty as DifficultyGrade,
      season,
      isVerifiedOrGpx: autoVerify,
      isFirstTimePeak,
    });

    const oldLevel = user.level;

    const info = await db
      .prepare(
        `
        INSERT INTO ascents (
          user_id, peak_id, ascent_date, season, difficulty, distance_km, elevation_gain_m,
          duration_minutes, route_name, notes, conditions_json, source, gpx_summary,
          xp_awarded, status, verified_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .bind(
        user.id,
        peak.id,
        data.ascentDate,
        season,
        data.difficulty,
        data.distanceKm,
        Math.round(data.elevationGainM),
        Math.round(data.durationMinutes),
        data.routeName ?? peak.standardRoute,
        data.notes ?? null,
        JSON.stringify(data.conditions ?? {}),
        data.source,
        data.gpxSummary ?? null,
        xpBreakdown.totalXp,
        status,
        autoVerify ? user.id : null
      )
      .run();

    const newAscentId = Number(info.meta?.last_row_id);
    const { user: updatedUser, newlyUnlockedBadges } = await recalculateUserProgress(user.id, db);
    const levelInfo = calculateLevelFromXp(updatedUser.xp);
    const leveledUp = updatedUser.level > oldLevel;

    const ascentRow = (await db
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
        WHERE a.id = ?
      `
      )
      .bind(newAscentId)
      .first())!;

    if (status === "verified") {
      const fullName = [updatedUser.firstName, updatedUser.lastName].filter(Boolean).join(" ");
      await sendClubTelegramNotification(
        `🏔️ <b>ثبت صعود جدید در باشگاه!</b>\n` +
          `👤 هم‌نورد: <b>${fullName}</b> (${updatedUser.rankTitle})\n` +
          `⛰️ قله: <b>${peak.nameFa}</b> (${peak.elevation} متر)\n` +
          `📈 ارتفاع‌گیری: ${Math.round(data.elevationGainM)} متر | 🥾 مسافت: ${data.distanceKm} کیلومتر\n` +
          `⚡ امتیاز کسب‌شده: <b>+${xpBreakdown.totalXp} XP</b>` +
          (leveledUp ? `\n🎉 <b>ارتقا به سطح ${updatedUser.level}: ${updatedUser.rankTitle}!</b>` : ""),
        {
          botToken: cfEnv.TELEGRAM_BOT_TOKEN,
          clubChatId: cfEnv.TELEGRAM_CLUB_CHAT_ID,
        }
      );
    }

    return NextResponse.json({
      ascent: mapAscentRow(ascentRow),
      xpBreakdown,
      updatedUser,
      levelInfo,
      leveledUp,
      newlyUnlockedBadges,
      status,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }
    console.error("Create ascent error:", err);
    return NextResponse.json({ error: "خطا در ثبت صعود" }, { status: 500 });
  }
}
