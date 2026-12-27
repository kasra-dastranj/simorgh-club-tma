import { NextResponse } from "next/server";
import { getDb, resolveRequestUser } from "@/lib/db";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const db = await getDb();
    const { user } = await resolveRequestUser(request);
    const { id } = await context.params;
    const tripId = Number.parseInt(id, 10);
    if (!Number.isFinite(tripId)) {
      return NextResponse.json({ error: "شناسه برنامه نامعتبر است" }, { status: 400 });
    }

    const trip = await db.prepare("SELECT * FROM trips WHERE id = ?").bind(tripId).first();
    if (!trip) {
      return NextResponse.json({ error: "برنامه یافت نشد" }, { status: 404 });
    }
    if (String(trip.status) === "completed" || String(trip.status) === "cancelled") {
      return NextResponse.json({ error: "امکان تغییر ثبت‌نام برای این برنامه وجود ندارد" }, { status: 400 });
    }

    const existing = await db
      .prepare("SELECT 1 FROM trip_registrations WHERE trip_id = ? AND user_id = ?")
      .bind(tripId, user.id)
      .first();

    let registered = false;
    if (existing) {
      await db
        .prepare("DELETE FROM trip_registrations WHERE trip_id = ? AND user_id = ?")
        .bind(tripId, user.id)
        .run();
      registered = false;
    } else {
      const countRow = await db
        .prepare("SELECT COUNT(*) as c FROM trip_registrations WHERE trip_id = ?")
        .bind(tripId)
        .first<{ c: number }>();
      if (Number(countRow?.c || 0) >= Number(trip.max_capacity)) {
        return NextResponse.json({ error: "ظرفیت این برنامه تکمیل شده است" }, { status: 400 });
      }
      await db
        .prepare("INSERT OR IGNORE INTO trip_registrations (trip_id, user_id) VALUES (?, ?)")
        .bind(tripId, user.id)
        .run();
      registered = true;
    }

    const updatedCount = await db
      .prepare("SELECT COUNT(*) as c FROM trip_registrations WHERE trip_id = ?")
      .bind(tripId)
      .first<{ c: number }>();

    const countVal = Number(updatedCount?.c || 0);
    const newStatus = countVal >= Number(trip.max_capacity) ? "full" : "open";
    await db
      .prepare("UPDATE trips SET status = ? WHERE id = ? AND status IN ('open', 'full')")
      .bind(newStatus, tripId)
      .run();

    return NextResponse.json({
      registered,
      registeredCount: countVal,
      status: newStatus,
    });
  } catch (err) {
    console.error("Trip register error:", err);
    return NextResponse.json({ error: "خطا در ثبت‌نام برنامه" }, { status: 500 });
  }
}
