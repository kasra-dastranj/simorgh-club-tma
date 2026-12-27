import { NextResponse } from "next/server";
import { getDb, recalculateUserProgress, resolveRequestUser } from "@/lib/db";
import { calculateAscentXp } from "@/lib/gamification";
import type { DifficultyGrade, Season } from "@/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const db = await getDb();
    const { user } = await resolveRequestUser(request);
    if (user.role !== "admin" && user.role !== "leader") {
      return NextResponse.json(
        { error: "فقط سرپرستان و مدیر باشگاه مجاز به تأیید صعود هستند." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const ascentId = Number.parseInt(id, 10);
    if (!Number.isFinite(ascentId)) {
      return NextResponse.json({ error: "شناسه صعود نامعتبر است" }, { status: 400 });
    }

    const body = (await request.json()) as { action?: "verify" | "reject" };
    if (body.action !== "verify" && body.action !== "reject") {
      return NextResponse.json({ error: "عملیات نامعتبر است" }, { status: 400 });
    }

    const existing = await db
      .prepare(
        `
        SELECT a.*, p.elevation as peak_elevation
        FROM ascents a
        JOIN peaks p ON p.id = a.peak_id
        WHERE a.id = ?
      `
      )
      .bind(ascentId)
      .first();

    if (!existing) {
      return NextResponse.json({ error: "صعود یافت نشد" }, { status: 404 });
    }

    const targetUserId = Number(existing.user_id);

    if (body.action === "verify") {
      // Grant verified bonus on leader approval
      const prevCount = await db
        .prepare(
          "SELECT COUNT(*) as c FROM ascents WHERE user_id = ? AND peak_id = ? AND status = 'verified' AND id != ?"
        )
        .bind(targetUserId, Number(existing.peak_id), ascentId)
        .first<{ c: number }>();

      const xp = calculateAscentXp({
        peakElevation: Number(existing.peak_elevation),
        elevationGainM: Number(existing.elevation_gain_m),
        distanceKm: Number(existing.distance_km),
        difficulty: Number(existing.difficulty) as DifficultyGrade,
        season: String(existing.season) as Season,
        isVerifiedOrGpx: true,
        isFirstTimePeak: Number(prevCount?.c || 0) === 0,
      });

      await db
        .prepare("UPDATE ascents SET status = 'verified', verified_by = ?, xp_awarded = ? WHERE id = ?")
        .bind(user.id, xp.totalXp, ascentId)
        .run();
    } else {
      await db
        .prepare("UPDATE ascents SET status = 'rejected', verified_by = ? WHERE id = ?")
        .bind(user.id, ascentId)
        .run();
    }

    const progress = await recalculateUserProgress(targetUserId, db);
    return NextResponse.json({
      ok: true,
      action: body.action,
      updatedMember: progress.user,
      newlyUnlockedBadges: progress.newlyUnlockedBadges,
    });
  } catch (err) {
    console.error("PATCH ascent error:", err);
    return NextResponse.json({ error: "خطا در به‌روزرسانی وضعیت صعود" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  // Toggle kudos (تبریک / تشویق) on an ascent
  try {
    const db = await getDb();
    const { user } = await resolveRequestUser(request);
    const { id } = await context.params;
    const ascentId = Number.parseInt(id, 10);
    if (!Number.isFinite(ascentId)) {
      return NextResponse.json({ error: "شناسه صعود نامعتبر است" }, { status: 400 });
    }

    const existingKudo = await db
      .prepare("SELECT 1 FROM ascent_kudos WHERE ascent_id = ? AND user_id = ?")
      .bind(ascentId, user.id)
      .first();

    let liked = false;
    if (existingKudo) {
      await db.batch([
        db.prepare("DELETE FROM ascent_kudos WHERE ascent_id = ? AND user_id = ?").bind(ascentId, user.id),
        db.prepare("UPDATE ascents SET kudos_count = MAX(0, kudos_count - 1) WHERE id = ?").bind(ascentId),
      ]);
      liked = false;
    } else {
      await db.batch([
        db.prepare("INSERT OR IGNORE INTO ascent_kudos (ascent_id, user_id) VALUES (?, ?)").bind(ascentId, user.id),
        db.prepare("UPDATE ascents SET kudos_count = kudos_count + 1 WHERE id = ?").bind(ascentId),
      ]);
      liked = true;
    }

    const row = await db
      .prepare("SELECT kudos_count FROM ascents WHERE id = ?")
      .bind(ascentId)
      .first<{ kudos_count: number }>();

    return NextResponse.json({ liked, kudosCount: Number(row?.kudos_count ?? 0) });
  } catch (err) {
    console.error("Kudos toggle error:", err);
    return NextResponse.json({ error: "خطا در ثبت تشویق" }, { status: 500 });
  }
}
