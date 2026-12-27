import { NextResponse } from "next/server";
import { getDb, mapPeakRow } from "@/lib/db";
import { generateSampleGpx, parseGpxXml } from "@/lib/gpx";

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const { results: peakRows } = await db.prepare("SELECT * FROM peaks").all();
    const peaks = peakRows.map(mapPeakRow);

    const url = new URL(request.url);
    const sample = url.searchParams.get("sample");

    let xmlText = "";
    let fileName = "track.gpx";

    if (sample === "tochal" || sample === "damavand") {
      const generated = generateSampleGpx(sample);
      xmlText = generated.xml;
      fileName = generated.fileName;
    } else {
      const contentType = request.headers.get("content-type") || "";
      if (contentType.includes("multipart/form-data")) {
        const formData = await request.formData();
        const file = formData.get("file");
        if (!(file instanceof File)) {
          return NextResponse.json({ error: "فایل GPX ارسال نشده است." }, { status: 400 });
        }
        fileName = file.name || "upload.gpx";
        xmlText = await file.text();
      } else {
        const json = (await request.json()) as { xml?: string; fileName?: string };
        xmlText = json.xml || "";
        fileName = json.fileName || "track.gpx";
      }
    }

    const analysis = parseGpxXml(xmlText, fileName, peaks);
    return NextResponse.json({ analysis });
  } catch (err) {
    const message = err instanceof Error ? err.message : "خطا در پردازش فایل GPX";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
