import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, getGearItems, resolveRequestUser } from "@/lib/db";

const updateGearSchema = z.object({
  gearId: z.number().int().positive(),
  action: z.enum(["loan", "return"]),
  borrowerId: z.number().int().positive().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function GET() {
  try {
    return NextResponse.json({ gear: await getGearItems() });
  } catch (err) {
    console.error("Gear GET error:", err);
    return NextResponse.json({ error: "خطا در دریافت تجهیزات" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const db = await getDb();
    const { user } = await resolveRequestUser(request);
    if (user.role !== "admin" && user.role !== "leader") {
      return NextResponse.json(
        { error: "فقط سرپرست یا مدیر باشگاه می‌تواند وضعیت انبار تجهیزات را تغییر دهد." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = updateGearSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "اطلاعات نامعتبر است" }, { status: 400 });
    }

    const { gearId, action, borrowerId, dueDate } = parsed.data;
    if (action === "loan") {
      if (!borrowerId) {
        return NextResponse.json({ error: "عضو تحویل‌گیرنده مشخص نشده است" }, { status: 400 });
      }
      const defaultDue = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      await db
        .prepare("UPDATE gear_items SET status = 'loaned', borrower_id = ?, due_date = ? WHERE id = ?")
        .bind(borrowerId, dueDate || defaultDue, gearId)
        .run();
    } else {
      await db
        .prepare("UPDATE gear_items SET status = 'available', borrower_id = NULL, due_date = NULL WHERE id = ?")
        .bind(gearId)
        .run();
    }

    return NextResponse.json({ ok: true, gear: await getGearItems(db) });
  } catch (err) {
    console.error("Gear PATCH error:", err);
    return NextResponse.json({ error: "خطا در به‌روزرسانی تجهیزات" }, { status: 500 });
  }
}
