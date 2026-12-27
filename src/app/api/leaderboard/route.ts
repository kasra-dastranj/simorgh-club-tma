import { NextResponse } from "next/server";
import { getDb, getLeaderboard } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const metricRaw = url.searchParams.get("metric") || "xp";
    const periodRaw = url.searchParams.get("period") || "all";

    const metric = (["xp", "elevation", "distance", "simorgh"].includes(metricRaw)
      ? metricRaw
      : "xp") as "xp" | "elevation" | "distance" | "simorgh";
    const period = (["all", "month", "season"].includes(periodRaw)
      ? periodRaw
      : "all") as "all" | "month" | "season";

    const db = await getDb();
    const leaderboard = await getLeaderboard(metric, period, db);
    return NextResponse.json({ metric, period, leaderboard });
  } catch (err) {
    console.error("Leaderboard API error:", err);
    return NextResponse.json({ error: "خطا در دریافت جدول رتبه‌بندی" }, { status: 500 });
  }
}
