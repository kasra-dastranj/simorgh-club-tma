import type { GpxAnalysis, Peak } from "@/types";

interface RawPoint {
  lat: number;
  lng: number;
  ele: number;
  timeMs: number | null;
}

const EARTH_RADIUS_M = 6371000;

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

/**
 * پارس کردن فایل GPX استاندارد (از گارمین، سونتو، ویکی‌لاک، استراوا، اوسمند و...)
 * محاسبه دقیق مسافت، ارتفاع‌گیری (با فیلتر نویز GPS)، مدت‌زمان، پروفیل ارتفاع
 * و تشخیص خودکار قله‌های ایران که مسیر از نزدیکی آن‌ها عبور کرده است.
 */
export function parseGpxXml(
  xmlText: string,
  fileName: string,
  peaks: Peak[],
  summitProximityMeters = 550
): GpxAnalysis {
  const points: RawPoint[] = [];

  // Match both <trkpt> and <rtept> elements
  const ptRegex = /<(?:trkpt|rtept)\s+([^>]+)>([\s\S]*?)<\/(?:trkpt|rtept)>/gi;
  let match: RegExpExecArray | null;

  while ((match = ptRegex.exec(xmlText)) !== null) {
    const attrs = match[1];
    const body = match[2];

    const latMatch = /lat=["']([^"']+)["']/i.exec(attrs);
    const lonMatch = /lon=["']([^"']+)["']/i.exec(attrs);
    if (!latMatch || !lonMatch) continue;

    const lat = Number.parseFloat(latMatch[1]);
    const lng = Number.parseFloat(lonMatch[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const eleMatch = /<ele>\s*([^<]+)\s*<\/ele>/i.exec(body);
    const ele = eleMatch ? Number.parseFloat(eleMatch[1]) : 0;

    const timeMatch = /<time>\s*([^<]+)\s*<\/time>/i.exec(body);
    const parsedTime = timeMatch ? Date.parse(timeMatch[1].trim()) : Number.NaN;

    points.push({
      lat,
      lng,
      ele: Number.isFinite(ele) ? ele : 0,
      timeMs: Number.isFinite(parsedTime) ? parsedTime : null,
    });
  }

  if (points.length < 2) {
    throw new Error("فایل GPX معتبر نیست یا کمتر از ۲ نقطه GPS دارد.");
  }

  // Smooth elevation slightly (3-point moving average) only for dense GPS tracks (> 40 points)
  const smoothedEle =
    points.length > 40
      ? points.map((pt, idx) => {
          if (idx === 0 || idx === points.length - 1) return pt.ele;
          return (points[idx - 1].ele + pt.ele + points[idx + 1].ele) / 3;
        })
      : points.map((pt) => pt.ele);

  let totalDistanceM = 0;
  let elevationGainM = 0;
  let elevationLossM = 0;
  let maxElevationM = -Infinity;
  let minElevationM = Infinity;

  const fullProfile: Array<{ distKm: number; ele: number }> = [];
  let lastRefEle = smoothedEle[0];

  for (let i = 0; i < points.length; i++) {
    const rawEle = points[i].ele;
    const ele = smoothedEle[i];
    if (rawEle > maxElevationM) maxElevationM = rawEle;
    if (rawEle < minElevationM) minElevationM = rawEle;

    if (i > 0) {
      const segM = haversineDistanceMeters(
        points[i - 1].lat,
        points[i - 1].lng,
        points[i].lat,
        points[i].lng
      );
      // Filter impossible GPS teleport spikes (> 500m between adjacent samples with tiny time delta)
      if (segM < 2500) {
        totalDistanceM += segM;
      }

      const dEle = ele - lastRefEle;
      // Deadband threshold of 3 meters to filter barometer/GPS micro-noise
      if (Math.abs(dEle) >= 3) {
        if (dEle > 0) elevationGainM += dEle;
        else elevationLossM += Math.abs(dEle);
        lastRefEle = ele;
      }
    }

    fullProfile.push({
      distKm: Number((totalDistanceM / 1000).toFixed(2)),
      ele: Math.round(points[i].ele),
    });
  }

  // Duration calculation
  const timedPoints = points.filter((p) => p.timeMs !== null);
  let durationMinutes = 0;
  let startTime: string | null = null;
  if (timedPoints.length >= 2) {
    const firstT = timedPoints[0].timeMs!;
    const lastT = timedPoints[timedPoints.length - 1].timeMs!;
    startTime = new Date(firstT).toISOString();
    durationMinutes = Math.max(1, Math.round((lastT - firstT) / 60000));
  } else {
    // Naismith's rule estimate if timestamps are stripped
    durationMinutes = Math.round((totalDistanceM / 1000) * 15 + (elevationGainM / 100) * 10);
  }

  // Downsample profile to max 60 points for smooth SVG rendering
  const maxProfilePoints = 60;
  const profile: Array<{ distKm: number; ele: number }> = [];
  if (fullProfile.length <= maxProfilePoints) {
    profile.push(...fullProfile);
  } else {
    const step = (fullProfile.length - 1) / (maxProfilePoints - 1);
    for (let i = 0; i < maxProfilePoints; i++) {
      profile.push(fullProfile[Math.round(i * step)]);
    }
  }

  // Auto-detect matched Iranian peaks by checking closest trackpoint to every peak
  const matchedPeaks: GpxAnalysis["matchedPeaks"] = [];
  for (const peak of peaks) {
    let minDist = Infinity;
    for (const pt of points) {
      // Quick bounding box pre-filter (~0.02 deg ≈ 2km)
      if (Math.abs(pt.lat - peak.lat) > 0.025 || Math.abs(pt.lng - peak.lng) > 0.025) {
        continue;
      }
      const d = haversineDistanceMeters(pt.lat, pt.lng, peak.lat, peak.lng);
      if (d < minDist) minDist = d;
    }
    if (minDist <= summitProximityMeters) {
      matchedPeaks.push({
        peakId: peak.id,
        nameFa: peak.nameFa,
        elevation: peak.elevation,
        distanceFromSummitM: Math.round(minDist),
      });
    }
  }

  matchedPeaks.sort((a, b) => a.distanceFromSummitM - b.distanceFromSummitM);

  return {
    fileName,
    distanceKm: Number((totalDistanceM / 1000).toFixed(2)),
    elevationGainM: Math.round(elevationGainM),
    elevationLossM: Math.round(elevationLossM),
    maxElevationM: Math.round(maxElevationM),
    minElevationM: Math.round(minElevationM),
    durationMinutes,
    startTime,
    pointCount: points.length,
    profile,
    matchedPeaks,
  };
}

/**
 * تولید ترک GPX نمونه واقعی برای تست فوری در مینی‌اپ
 */
export function generateSampleGpx(preset: "tochal" | "damavand"): {
  fileName: string;
  xml: string;
} {
  if (preset === "damavand") {
    const waypoints: Array<[number, number, number]> = [
      [35.9012, 52.1088, 3040], // گوسفندسرا
      [35.9105, 52.1091, 3380],
      [35.9182, 52.1095, 3720],
      [35.9255, 52.1096, 4050],
      [35.9310, 52.1098, 4220], // بارگاه سوم
      [35.9368, 52.1096, 4560],
      [35.9415, 52.1095, 4880],
      [35.9458, 52.1093, 5180], // آبشار یخی
      [35.9491, 52.1094, 5420], // تپه گوگردی
      [35.9519, 52.1094, 5610], // قله دماوند
      [35.9462, 52.1095, 5150],
      [35.9380, 52.1096, 4620],
      [35.9310, 52.1098, 4220], // بازگشت به بارگاه سوم
      [35.9165, 52.1092, 3610],
      [35.9015, 52.1089, 3050],
    ];
    return {
      fileName: "damavand-south-simorgh.gpx",
      xml: buildGpxXml("صعود جبهه جنوبی دماوند", "2026-08-14T04:00:00Z", 36, waypoints),
    };
  }

  // Tochal via Darband -> Shirpala -> Amiri -> Summit
  const waypoints: Array<[number, number, number]> = [
    [35.8165, 51.4255, 1800], // سربند دربند
    [35.8260, 51.4242, 2180],
    [35.8348, 51.4230, 2520],
    [35.8425, 51.4222, 2750], // شیرپلا
    [35.8515, 51.4215, 3080],
    [35.8602, 51.4210, 3360],
    [35.8685, 51.4205, 3550], // امیری
    [35.8768, 51.4201, 3790],
    [35.8842, 51.4197, 3964], // قله توچال
    [35.8760, 51.4165, 3740], // ایستگاه ۷
    [35.8580, 51.4125, 3150],
    [35.8410, 51.4105, 2650], // ایستگاه ۵
    [35.8220, 51.4040, 1980], // ولنجک
  ];

  return {
    fileName: "tochal-shirpala-track.gpx",
    xml: buildGpxXml("صعود توچال از مسیر شیرپلا", "2026-11-20T05:30:00Z", 28, waypoints),
  };
}

function buildGpxXml(
  name: string,
  startIso: string,
  minutesPerSegment: number,
  waypoints: Array<[number, number, number]>
): string {
  const startMs = Date.parse(startIso);
  const pts = waypoints
    .map(([lat, lng, ele], i) => {
      const t = new Date(startMs + i * minutesPerSegment * 60000).toISOString();
      return `      <trkpt lat="${lat.toFixed(5)}" lon="${lng.toFixed(5)}"><ele>${ele}</ele><time>${t}</time></trkpt>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Simorgh Club TMA">
  <trk>
    <name>${name}</name>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>`;
}
