import type { Peak } from "@/types";

export const PEAK_IMAGES = {
  damavand: "/images/peaks/damavand-hero.jpg",
  sabalan: "/images/peaks/sabalan.jpg",
  alamkuh: "/images/peaks/alamkuh.jpg",
  dena: "/images/peaks/dena-zagros.jpg",
  tochal: "/images/peaks/tochal-winter.jpg",
} as const;

/**
 * نگاشت دقیق هر قله ایران به تصویر منطقه‌ای و کوهستانی متناسب
 */
export function getPeakImage(peak?: Pick<Peak, "slug" | "range" | "elevation"> | null): string {
  if (!peak) return PEAK_IMAGES.damavand;
  const slug = peak.slug || "";
  if (slug === "damavand" || slug === "taftan") return PEAK_IMAGES.damavand;
  if (
    slug === "sabalan" ||
    slug === "kamal-sahand" ||
    slug === "owrin" ||
    slug === "belqeys" ||
    peak.range?.includes("آذربایجان") ||
    peak.range?.includes("تالش")
  ) {
    return PEAK_IMAGES.sabalan;
  }
  if (
    slug === "alamkuh" ||
    slug === "takht-e-soleyman" ||
    slug === "siah-kaman" ||
    slug === "dokhaharun" ||
    slug === "kamankuh" ||
    slug === "chapakru" ||
    slug === "varavasht" ||
    slug === "parchanan" ||
    slug === "khoronero" ||
    slug === "kholeno" ||
    slug === "azadkuh" ||
    slug === "palungardan" ||
    slug === "shah-alborz" ||
    slug === "sialan" ||
    slug === "naz" ||
    peak.range?.includes("تخت سلیمان")
  ) {
    return PEAK_IMAGES.alamkuh;
  }
  if (slug === "dorvak" || slug === "sahun-ridge" || slug === "qaleh-muran") {
    return PEAK_IMAGES.sabalan;
  }
  if (
    slug.includes("dena") ||
    slug.includes("zardkuh") ||
    slug.includes("oshtorankuh") ||
    slug.includes("alvand") ||
    slug === "shahu" ||
    slug === "shirkuh" ||
    slug === "hezar" ||
    slug === "bel" ||
    slug === "karkas" ||
    slug === "domir" ||
    peak.range?.includes("زاگرس") ||
    peak.range?.includes("کوه‌های مرکزی")
  ) {
    return PEAK_IMAGES.dena;
  }
  return PEAK_IMAGES.tochal;
}

export function getPeakImageByName(peakNameFa?: string): string {
  if (!peakNameFa) return PEAK_IMAGES.damavand;
  if (peakNameFa.includes("دماوند") || peakNameFa.includes("تفتان")) return PEAK_IMAGES.damavand;
  if (peakNameFa.includes("سبلان") || peakNameFa.includes("سهند") || peakNameFa.includes("اورین")) {
    return PEAK_IMAGES.sabalan;
  }
  if (
    peakNameFa.includes("علم‌کوه") ||
    peakNameFa.includes("خلنو") ||
    peakNameFa.includes("آزادکوه") ||
    peakNameFa.includes("سیالان") ||
    peakNameFa.includes("ناز")
  ) {
    return PEAK_IMAGES.alamkuh;
  }
  if (
    peakNameFa.includes("دنا") ||
    peakNameFa.includes("الوند") ||
    peakNameFa.includes("یخچال") ||
    peakNameFa.includes("شیرکوه") ||
    peakNameFa.includes("اشترانکوه") ||
    peakNameFa.includes("کرکس") ||
    peakNameFa.includes("زردکوه")
  ) {
    return PEAK_IMAGES.dena;
  }
  return PEAK_IMAGES.tochal;
}
