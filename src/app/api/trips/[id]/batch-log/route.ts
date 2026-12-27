import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, mapPeakRow, recalculateUserProgress, resolveRequestUser } from "@/lib/db";
import { calculateAscentXp } from "@/lib/gamification";
import type { DifficultyGrade, Season } from "@/types";

const batchSchema = z.object({
  attendeeIds: z.array(z.number().int().positive()).min(1),
  distanceKm: z.number().min(0.5).max(200),
  elevationGainM: z.number().min(50).max(8000),
  durationMinutes: z.number().min(30).max(5000),
  notes: z.string().max(600).optional(),
});

/**
 * ثبت صعود گروهی توسط سرپرست برنامه:
 * سرپرست پس از پایان برنامه، نفرات صعودکننده را تیک می‌زند و برای همه به‌صورت همزمان
 * صعود رسمی، XP و نشان‌های جدید ثبت می‌شود.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const db = await getDb();
    const { user } = await resolveRequestUser(request);
    if (user.role !== "admin" && user.role !== "leader") {
      return NextResponse.json(
        { error: "فقط سرپرست یا مدیر باشگاه مجاز به ثبت صعود گروهی است." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const tripId = Number.parseInt(id, 10);
    if (!Number.isFinite(tripId)) {
      return NextResponse.json({ error: "شناسه برنامه نامعتبر است" }, { status: 400 });
    }

    const tripRow = await db.prepare("SELECT * FROM trips WHERE id = ?").bind(tripId).first();
    if (!tripRow) {
      return NextResponse.json({ error: "برنامه یافت نشد" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = batchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "اطلاعات ثبت گروهی معتبر نیست", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const peakRow = (await db
      .prepare("SELECT * FROM peaks WHERE id = ?")
      .bind(Number(tripRow.peak_id))
      .first())!;
    const peak = mapPeakRow(peakRow);

    const results: Array<{ userId: number; xpAwarded: number; newBadges: number }> = [];

    for (const memberId of parsed.data.attendeeIds) {
      // Avoid duplicate logging for the same trip and user
      const already = await db
        .prepare("SELECT 1 FROM ascents WHERE trip_id = ? AND user_id = ?")
        .bind(tripId, memberId)
        .first();
      if (already) continue;

      const prevPeakCount = await db
        .prepare("SELECT COUNT(*) as c FROM ascents WHERE user_id = ? AND peak_id = ? AND status = 'verified'")
        .bind(memberId, peak.id)
        .first<{ c: number }>();

      const xp = calculateAscentXp({
        peakElevation: peak.elevation,
        elevationGainM: parsed.data.elevationGainM,
        distanceKm: parsed.data.distanceKm,
        difficulty: Number(tripRow.difficulty) as DifficultyGrade,
        season: String(tripRow.season) as Season,
        isVerifiedOrGpx: true,
        isFirstTimePeak: Number(prevPeakCount?.c || 0) === 0,
      });

      await db
        .prepare(
          `
          INSERT INTO ascents (
            user_id, peak_id, trip_id, ascent_date, season, difficulty, distance_km, elevation_gain_m,
            duration_minutes, route_name, notes, conditions_json, source, xp_awarded, status, verified_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', 'leader_batch', ?, 'verified', ?)
        `
        )
        .bind(
          memberId,
          peak.id,
          tripId,
          String(tripRow.trip_date),
          String(tripRow.season),
          Number(tripRow.difficulty),
          parsed.data.distanceKm,
          Math.round(parsed.data.elevationGainM),
          Math.round(parsed.data.durationMinutes),
          peak.standardRoute,
          parsed.data.notes || `صعود رسمی در برنامه باشگاه: ${String(tripRow.title)}`,
          xp.totalXp,
          user.id
        )
        .run();

      const progress = await recalculateUserProgress(memberId, db);
      results.push({
        userId: memberId,
        xpAwarded: xp.totalXp,
        newBadges: progress.newlyUnlockedBadges.length,
      });
    }

    await db.prepare("UPDATE trips SET status = 'completed' WHERE id = ?").bind(tripId).run();

    return NextResponse.json({
      ok: true,
      loggedCount: results.length,
      results,
    });
  } catch (err) {
    console.error("Batch log error:", err);
    return NextResponse.json({ error: "خطا در ثبت صعود گروهی" }, { status: 500 });
  }
}
