import { NextResponse } from "next/server";
import { z } from "zod";
import { getClubTrips, getDb, resolveRequestUser } from "@/lib/db";

const createTripSchema = z.object({
  title: z.string().min(3).max(160),
  peakId: z.number().int().positive(),
  tripDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  meetingPoint: z.string().min(3).max(200),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  season: z.enum(["spring", "summer", "autumn", "winter"]),
  maxCapacity: z.number().int().min(2).max(100),
  requiredCert: z.string().max(100).optional().nullable(),
  gearChecklist: z.array(z.string()).default([]),
  costToman: z.number().int().min(0).default(0),
  description: z.string().max(1000).default(""),
});

export async function GET(request: Request) {
  try {
    const db = await getDb();
    const { user } = await resolveRequestUser(request);
    return NextResponse.json({ trips: await getClubTrips(user.id, db) });
  } catch {
    return NextResponse.json({ error: "خطا در دریافت لیست برنامه‌ها" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const { user } = await resolveRequestUser(request);
    if (user.role !== "admin" && user.role !== "leader") {
      return NextResponse.json(
        { error: "فقط سرپرست یا مدیر باشگاه می‌تواند برنامه جدید تعریف کند." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = createTripSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "اطلاعات برنامه کامل نیست", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const info = await db
      .prepare(
        `
        INSERT INTO trips (
          title, peak_id, leader_id, trip_date, meeting_point, difficulty, season,
          max_capacity, required_cert, gear_checklist_json, cost_toman, status, description
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)
      `
      )
      .bind(
        d.title,
        d.peakId,
        user.id,
        d.tripDate,
        d.meetingPoint,
        d.difficulty,
        d.season,
        d.maxCapacity,
        d.requiredCert ?? null,
        JSON.stringify(d.gearChecklist),
        d.costToman,
        d.description
      )
      .run();

    const newTripId = Number(info.meta?.last_row_id);

    // Auto-register the leader
    await db
      .prepare("INSERT OR IGNORE INTO trip_registrations (trip_id, user_id) VALUES (?, ?)")
      .bind(newTripId, user.id)
      .run();

    return NextResponse.json({ ok: true, tripId: newTripId });
  } catch (err) {
    console.error("Create trip error:", err);
    return NextResponse.json({ error: "خطا در ایجاد برنامه" }, { status: 500 });
  }
}
