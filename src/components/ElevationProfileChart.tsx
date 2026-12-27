"use client";

import { formatPersianNumber } from "@/lib/gamification";

interface Props {
  profile: Array<{ distKm: number; ele: number }>;
  maxElevationM: number;
  minElevationM: number;
  distanceKm: number;
}

export function ElevationProfileChart({
  profile,
  maxElevationM,
  minElevationM,
  distanceKm,
}: Props) {
  if (!profile || profile.length < 2) return null;

  const width = 360;
  const height = 148;
  const padLeft = 46;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 26;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const actualMax = Math.max(maxElevationM, ...profile.map((p) => p.ele));
  const actualMin = Math.min(minElevationM, ...profile.map((p) => p.ele));
  const maxDist = Math.max(distanceKm, profile[profile.length - 1]?.distKm || 1);
  const eleSpan = Math.max(50, actualMax - actualMin);
  const midEle = Math.round((actualMax + actualMin) / 2);

  const coords = profile.map((pt) => {
    const ratioX = Math.min(1, Math.max(0, pt.distKm / maxDist));
    const ratioY = Math.min(1, Math.max(0, (pt.ele - actualMin) / eleSpan));
    const x = padLeft + ratioX * innerW;
    const y = padTop + innerH - ratioY * innerH;
    return { x, y, ele: pt.ele, distKm: pt.distKm };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} ` +
    `L ${coords[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  let summitPt = coords[0];
  for (const c of coords) {
    if (c.ele > summitPt.ele) summitPt = c;
  }

  return (
    <div className="topo-canvas rounded-xl p-3.5">
      <div className="flex items-center justify-between gap-2 text-xs mb-2.5 flex-wrap">
        <span className="font-bold text-[#f5f3ee]">نمودار پروفیل ارتفاع</span>
        <div className="flex items-center gap-3 text-[#a8b3c2] tabular-nums">
          <span className="inline-flex items-center gap-1">
            <span>اوج:</span>
            <strong className="text-[#e85d2a] font-extrabold">
              {formatPersianNumber(actualMax)} متر
            </strong>
          </span>
          <span className="text-[#323f54]">|</span>
          <span className="inline-flex items-center gap-1">
            <span>کف:</span>
            <span className="text-[#f5f3ee] font-semibold">
              {formatPersianNumber(actualMin)} متر
            </span>
          </span>
        </div>
      </div>

      <div dir="ltr">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible">
          <defs>
            <linearGradient id="alpineEleFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e85d2a" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#e85d2a" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[
            { t: 0, label: `${formatPersianNumber(actualMax)} m` },
            { t: 0.5, label: `${formatPersianNumber(midEle)} m` },
            { t: 1, label: `${formatPersianNumber(actualMin)} m` },
          ].map((row) => {
            const y = padTop + row.t * innerH;
            return (
              <g key={row.t}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke="#232c3b"
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#8b97a8"
                  fontSize="9.5"
                >
                  {row.label}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="url(#alpineEleFill)" />
          <path
            d={linePath}
            fill="none"
            stroke="#e85d2a"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Summit vertical indicator */}
          <line
            x1={summitPt.x}
            x2={summitPt.x}
            y1={summitPt.y}
            y2={padTop + innerH}
            stroke="#d9a441"
            strokeOpacity="0.5"
            strokeDasharray="2 2"
          />
          <circle
            cx={summitPt.x}
            cy={summitPt.y}
            r="4.2"
            fill="#d9a441"
            stroke="#080b10"
            strokeWidth="1.8"
          />

          {/* Distance axis */}
          <text x={padLeft} y={height - 5} fill="#8b97a8" fontSize="9.5">
            {formatPersianNumber(0)}
          </text>
          <text
            x={padLeft + innerW / 2}
            y={height - 5}
            textAnchor="middle"
            fill="#8b97a8"
            fontSize="9.5"
          >
            {formatPersianNumber(maxDist / 2, 1)} km
          </text>
          <text x={width - padRight} y={height - 5} textAnchor="end" fill="#8b97a8" fontSize="9.5">
            {formatPersianNumber(maxDist, 1)} km
          </text>
        </svg>
      </div>
    </div>
  );
}
