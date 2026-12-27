"use client";

import { useEffect, useRef, useState } from "react";
import { Award, Check, Copy, Download, X } from "lucide-react";
import { BadgeGlyph } from "@/components/Icons";
import {
  formatJalaliDate,
  formatPersianNumber,
  SEASON_META,
} from "@/lib/gamification";
import { getPeakImageByName } from "@/lib/peak-media";
import type { Ascent, BadgeDefinition } from "@/types";

interface Props {
  clubName: string;
  ascent: Ascent;
  climberName: string;
  climberRank: string;
  climberLevel: number;
  leveledUp?: boolean;
  newlyUnlockedBadges?: BadgeDefinition[];
  onClose: () => void;
}

export function SummitPosterModal({
  clubName,
  ascent,
  climberName,
  climberRank,
  climberLevel,
  leveledUp = false,
  newlyUnlockedBadges = [],
  onClose,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 900;
    const H = 1125;
    canvas.width = W;
    canvas.height = H;

    const drawPoster = (photo: HTMLImageElement | null) => {
      // Deep basalt canvas
      ctx.fillStyle = "#0a0d12";
      ctx.fillRect(0, 0, W, H);

      // Photographic top alpine vista
      if (photo) {
        const targetH = 620;
        const scale = Math.max(W / photo.width, targetH / photo.height);
        const dw = photo.width * scale;
        const dh = photo.height * scale;
        const dx = (W - dw) / 2;
        const dy = (targetH - dh) / 2;
        ctx.drawImage(photo, dx, dy, dw, dh);

        const scrim = ctx.createLinearGradient(0, 0, 0, targetH + 40);
        scrim.addColorStop(0, "rgba(10, 13, 18, 0.58)");
        scrim.addColorStop(0.45, "rgba(10, 13, 18, 0.28)");
        scrim.addColorStop(0.85, "rgba(10, 13, 18, 0.92)");
        scrim.addColorStop(1, "#0a0d12");
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, targetH + 40);
      }

      // Precision architectural border
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 2;
      ctx.strokeRect(34, 34, W - 68, H - 68);

      // Top terracotta / gold summit bar
      ctx.fillStyle = ascent.peakIsSimorgh ? "#d9a441" : "#e85d2a";
      ctx.fillRect(34, 34, W - 68, 8);

      ctx.textAlign = "center";
      ctx.direction = "rtl";

      // Club & Certificate Header
      ctx.fillStyle = "#f5f3ee";
      ctx.font = "700 28px 'Estedad Variable', Tahoma, sans-serif";
      ctx.fillText(clubName, W / 2, 108);

      ctx.fillStyle = ascent.peakIsSimorgh ? "#f0c259" : "#ff9f76";
      ctx.font = "700 22px 'Estedad Variable', Tahoma, sans-serif";
      ctx.fillText(
        ascent.peakIsSimorgh ? "گواهی صعود طرح سیمرغ ایران" : "گواهی صعود رسمی باشگاه",
        W / 2,
        152
      );

      // Peak Name & Elevation
      ctx.fillStyle = "#f5f3ee";
      ctx.font = "800 70px 'Estedad Variable', Tahoma, sans-serif";
      ctx.fillText(`قله ${ascent.peakNameFa || ""}`, W / 2, 608);

      ctx.fillStyle = "#f0c259";
      ctx.font = "700 36px 'Estedad Variable', Tahoma, sans-serif";
      ctx.fillText(
        `${formatPersianNumber(ascent.peakElevation || 0)} متر  ·  ${ascent.peakProvince || ""}`,
        W / 2,
        672
      );

      // Telemetry strip
      ctx.fillStyle = "#121720";
      ctx.beginPath();
      ctx.roundRect(70, 735, W - 140, 155, 18);
      ctx.fill();
      ctx.strokeStyle = "#263142";
      ctx.lineWidth = 2;
      ctx.stroke();

      const cols = [
        { label: "ارتفاع‌گیری", value: `${formatPersianNumber(ascent.elevationGainM)} متر`, color: "#f5f3ee" },
        { label: "مسافت کل", value: `${formatPersianNumber(ascent.distanceKm, 1)} ک‌م`, color: "#f5f3ee" },
        { label: "فصل صعود", value: SEASON_META[ascent.season]?.labelFa || ascent.season, color: "#f5f3ee" },
        { label: "امتیاز صعود", value: `+${formatPersianNumber(ascent.xpAwarded)} XP`, color: "#e85d2a" },
      ];

      const colW = (W - 140) / 4;
      cols.forEach((col, i) => {
        const cx = W - 70 - colW * (i + 0.5);
        if (i > 0) {
          const divX = W - 70 - colW * i;
          ctx.strokeStyle = "#232c3b";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(divX, 760);
          ctx.lineTo(divX, 865);
          ctx.stroke();
        }
        ctx.fillStyle = "#8e9bae";
        ctx.font = "500 20px 'Estedad Variable', Tahoma, sans-serif";
        ctx.fillText(col.label, cx, 792);

        ctx.fillStyle = col.color;
        ctx.font = "700 28px 'Estedad Variable', Tahoma, sans-serif";
        ctx.fillText(col.value, cx, 852);
      });

      // Climber footer
      ctx.fillStyle = "#f5f3ee";
      ctx.font = "700 32px 'Estedad Variable', Tahoma, sans-serif";
      ctx.fillText(
        `${climberName}  ·  ${climberRank} (سطح ${formatPersianNumber(climberLevel)})`,
        W / 2,
        976
      );

      ctx.fillStyle = "#7c889a";
      ctx.font = "500 22px 'Estedad Variable', Tahoma, sans-serif";
      ctx.fillText(
        `تاریخ صعود: ${formatJalaliDate(ascent.ascentDate)}  ·  ${
          ascent.source === "gpx" ? "تأییدشده با ترک GPX" : "ثبت‌شده در سامانه باشگاه"
        }`,
        W / 2,
        1032
      );
    };

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => drawPoster(img);
    img.onerror = () => drawPoster(null);
    img.src = getPeakImageByName(ascent.peakNameFa);
  }, [ascent, clubName, climberLevel, climberName, climberRank]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `summit-${ascent.peakNameFa || ascent.id}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleCopyText = async () => {
    const text =
      `صعود به قله ${ascent.peakNameFa} (${formatPersianNumber(ascent.peakElevation || 0)} متر)\n` +
      `هم‌نورد: ${climberName} (${climberRank})\n` +
      `ارتفاع‌گیری: ${formatPersianNumber(ascent.elevationGainM)} متر | مسافت: ${formatPersianNumber(ascent.distanceKm, 1)} کیلومتر\n` +
      `تاریخ: ${formatJalaliDate(ascent.ascentDate)} (${SEASON_META[ascent.season]?.labelFa})\n` +
      `امتیاز: +${formatPersianNumber(ascent.xpAwarded)} XP\n` +
      `#${clubName.replace(/\s+/g, "_")}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="گواهی صعود"
    >
      <div className="dialog-sheet rounded-2xl max-w-md w-full p-4 relative my-auto space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#f5f3ee]">
              {leveledUp
                ? `ارتقا به سطح ${formatPersianNumber(climberLevel)} · قله ${ascent.peakNameFa}`
                : `گواهی صعود قله ${ascent.peakNameFa}`}
            </h3>
            <p className="text-xs text-[#a8b3c2] tabular-nums">
              {formatPersianNumber(ascent.peakElevation || 0)} متر ·{" "}
              <span dir="ltr" className="inline-block">
                +{formatPersianNumber(ascent.xpAwarded)} XP
              </span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-[#1a212e] hover:bg-[#232c3d] text-[#a8b3c2] hover:text-[#f5f3ee] flex items-center justify-center transition"
            aria-label="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {newlyUnlockedBadges.length > 0 && (
          <div className="p-3 rounded-xl bg-[#2ea87c]/12 border border-[#2ea87c]/30">
            <div className="flex items-center gap-1.5 text-[#4ec99b] text-xs font-bold mb-2">
              <Award className="w-4 h-4" />
              نشان‌های جدید دریافت‌شده
            </div>
            <div className="flex flex-wrap gap-1.5">
              {newlyUnlockedBadges.map((b) => (
                <span
                  key={b.code}
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-[#121720] border border-[#2ea87c]/30 text-[#f5f3ee] font-semibold"
                >
                  <BadgeGlyph code={b.code} className="w-3.5 h-3.5 text-[#f0c259]" />
                  {b.titleFa}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-xl overflow-hidden border border-[#232c3b] bg-[#0a0d12]">
          <canvas ref={canvasRef} className="w-full h-auto block" />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleDownload}
            className="min-h-[44px] flex items-center justify-center gap-1.5 px-3 rounded-xl bg-[#e85d2a] hover:bg-[#f26f3e] text-white font-extrabold text-xs transition active:scale-[0.98]"
          >
            <Download className="w-4 h-4" />
            دانلود گواهی (PNG)
          </button>
          <button
            onClick={handleCopyText}
            className="min-h-[44px] flex items-center justify-center gap-1.5 px-3 rounded-xl bg-[#1a212e] hover:bg-[#232c3d] text-[#f5f3ee] font-bold text-xs border border-[#2c3749] transition active:scale-[0.98]"
          >
            {copied ? <Check className="w-4 h-4 text-[#2ea87c]" /> : <Copy className="w-4 h-4" />}
            {copied ? "کپی شد" : "کپی متن برای گروه"}
          </button>
        </div>
      </div>
    </div>
  );
}
