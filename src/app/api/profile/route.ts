import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, mapUserRow, resolveRequestUser } from "@/lib/db";

const updateProfileSchema = z.object({
  bio: z.string().max(300).optional().nullable(),
  avatarEmoji: z.string().min(1).max(60000).optional(),
  insuranceExpiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  certifications: z.array(z.string().max(80)).max(15).optional(),
  bloodType: z.string().max(6).optional().nullable(),
  emergencyPhone: z.string().max(20).optional().nullable(),
});

export async function PATCH(request: Request) {
  try {
    const db = await getDb();
    const { user } = await resolveRequestUser(request);

    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "اطلاعات پروفایل نامعتبر است" }, { status: 400 });
    }

    const d = parsed.data;
    await db
      .prepare(
        `
        UPDATE users
        SET
          bio = COALESCE(?, bio),
          avatar_emoji = COALESCE(?, avatar_emoji),
          insurance_expiry = COALESCE(?, insurance_expiry),
          certifications_json = COALESCE(?, certifications_json),
          blood_type = COALESCE(?, blood_type),
          emergency_phone = COALESCE(?, emergency_phone)
        WHERE id = ?
      `
      )
      .bind(
        d.bio !== undefined ? d.bio : null,
        d.avatarEmoji ?? null,
        d.insuranceExpiry !== undefined ? d.insuranceExpiry : null,
        d.certifications ? JSON.stringify(d.certifications) : null,
        d.bloodType !== undefined ? d.bloodType : null,
        d.emergencyPhone !== undefined ? d.emergencyPhone : null,
        user.id
      )
      .run();

    const updatedRow = (await db.prepare("SELECT * FROM users WHERE id = ?").bind(user.id).first())!;
    return NextResponse.json({ user: mapUserRow(updatedRow) });
  } catch (err) {
    console.error("Profile PATCH error:", err);
    return NextResponse.json({ error: "خطا در ذخیره پروفایل" }, { status: 500 });
  }
}
