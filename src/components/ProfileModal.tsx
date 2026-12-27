"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  GraduationCap,
  HeartPulse,
  Save,
  Shield,
  X,
} from "lucide-react";
import { ALPINE_AVATARS, MemberMonogram, resolveMemberAvatar } from "@/components/Icons";
import { formatJalaliDate, formatPersianNumber } from "@/lib/gamification";
import type { User } from "@/types";

interface Props {
  user: User;
  totalElevationGainM: number;
  uniquePeaksCount: number;
  uniqueSimorghCount: number;
  authHeaders: Record<string, string>;
  onSaved: () => Promise<void>;
  onClose: () => void;
}

const FEDERATION_CERTS = [
  "کارآموزی کوهپیمایی",
  "سنگ‌نوردی مقدماتی",
  "برف و یخ",
  "جهت‌یابی و GPS",
  "مبانی سرپرستی",
  "امداد و نجات کوهستان",
  "پزشکی کوهستان",
  "غارنوردی",
];

export function ProfileModal({
  user,
  totalElevationGainM,
  uniquePeaksCount,
  uniqueSimorghCount,
  authHeaders,
  onSaved,
  onClose,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarUrl, setAvatarUrl] = useState(resolveMemberAvatar(user.id, user.avatarEmoji));
  const [bio, setBio] = useState(user.bio || "");
  const [insuranceExpiry, setInsuranceExpiry] = useState(user.insuranceExpiry || "");
  const [certs, setCerts] = useState<string[]>(user.certifications || []);
  const [bloodType, setBloodType] = useState(user.bloodType || "O+");
  const [emergencyPhone, setEmergencyPhone] = useState(user.emergencyPhone || "");
  const [saving, setSaving] = useState(false);

  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");
  const todayIso = new Date().toISOString().slice(0, 10);
  const insuranceValid = Boolean(insuranceExpiry && insuranceExpiry >= todayIso);

  const handlePhotoPick = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 200;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        setAvatarUrl(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const toggleCert = (cert: string) => {
    setCerts((prev) =>
      prev.includes(cert) ? prev.filter((c) => c !== cert) : [...prev, cert]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          avatarEmoji: avatarUrl,
          bio: bio.trim() || null,
          insuranceExpiry: insuranceExpiry || null,
          certifications: certs,
          bloodType: bloodType || null,
          emergencyPhone: emergencyPhone.trim() || null,
        }),
      });
      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="شناسنامه کوهنوردی عضو"
    >
      <div className="dialog-sheet rounded-2xl max-w-md w-full p-5 relative my-auto space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <MemberMonogram
              name={fullName}
              seed={user.id}
              avatarUrl={avatarUrl}
              size="lg"
              isLeader={user.role !== "member"}
            />
            <div>
              <h3 className="text-base font-extrabold text-[#f3f1eb]">{fullName}</h3>
              <p className="text-xs text-[#e85d2a] font-semibold tabular-nums">
                {user.rankTitle} · سطح {formatPersianNumber(user.level)} ({formatPersianNumber(user.xp)} XP)
              </p>
              <p className="text-xs text-[#7c8896]">
                {user.role === "admin"
                  ? "مدیر و سرپرست فنی باشگاه"
                  : user.role === "leader"
                  ? "سرپرست باشگاه"
                  : "عضو رسمی باشگاه"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-[#1b212a] hover:bg-[#252d3a] text-[#a3aeb9] hover:text-[#f3f1eb] flex items-center justify-center"
            aria-label="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unified Passport Telemetry Strip */}
        <div className="grid grid-cols-3 divide-x divide-x-reverse divide-[#242c37] rounded-xl bg-[#1b212a] border border-[#242c37] py-2.5 text-center tabular-nums">
          <div>
            <div className="text-sm font-extrabold text-[#f3f1eb]">
              {formatPersianNumber(uniquePeaksCount)}
            </div>
            <div className="text-[11px] text-[#7c8896]">قله فتح‌شده</div>
          </div>
          <div>
            <div className="text-sm font-extrabold text-[#d9a441]">
              {formatPersianNumber(uniqueSimorghCount)} / ۳۱
            </div>
            <div className="text-[11px] text-[#7c8896]">طرح سیمرغ</div>
          </div>
          <div>
            <div className="text-sm font-extrabold text-[#f3f1eb]">
              {formatPersianNumber(totalElevationGainM)}م
            </div>
            <div className="text-[11px] text-[#7c8896]">ارتفاع‌گیری کل</div>
          </div>
        </div>

        {/* Avatar Selector & Photo Upload */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#f5f3ee]">تصویر پروفایل کوهنوردی</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handlePhotoPick(f);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs text-[#e85d2a] font-bold flex items-center gap-1"
            >
              <Camera className="w-3.5 h-3.5" />
              آپلود عکس دلخواه
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
            {ALPINE_AVATARS.map((url) => {
              const active = avatarUrl === url;
              return (
                <button
                  key={url}
                  type="button"
                  onClick={() => setAvatarUrl(url)}
                  className={`w-11 h-11 rounded-full shrink-0 overflow-hidden transition ${
                    active
                      ? "ring-2 ring-[#e85d2a] ring-offset-2 ring-offset-[#121720]"
                      : "opacity-70 hover:opacity-100 ring-1 ring-white/15"
                  }`}
                >
                  <img src={url} alt="آواتار کوهنوردی" className="w-full h-full object-cover object-top" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Sports Insurance */}
        <div
          className={`p-3 rounded-xl border ${
            insuranceValid
              ? "bg-[#2ea87c]/10 border-[#2ea87c]/30"
              : "bg-[#e04f5f]/12 border-[#e04f5f]/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold flex items-center gap-1.5 text-[#f3f1eb]">
              <Shield className="w-4 h-4 text-[#a3aeb9]" />
              اعتبار بیمه ورزشی
            </span>
            {insuranceValid ? (
              <span className="text-xs text-[#4ec99b] font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                تا {formatJalaliDate(insuranceExpiry)}
              </span>
            ) : (
              <span className="text-xs text-[#ef7b88] font-semibold flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                نیاز به تمدید
              </span>
            )}
          </div>
          <input
            type="date"
            value={insuranceExpiry}
            onChange={(e) => setInsuranceExpiry(e.target.value)}
            className="w-full min-h-[40px] px-3 rounded-lg bg-[#0c0e11] border border-[#2d3644] text-xs text-[#f3f1eb] tabular-nums"
            dir="ltr"
          />
        </div>

        {/* Federation Certifications */}
        <div>
          <label className="text-xs font-bold text-[#f3f1eb] flex items-center gap-1.5 mb-2">
            <GraduationCap className="w-4 h-4 text-[#d9a441]" />
            مدارک و دوره‌های فدراسیون
          </label>
          <div className="flex flex-wrap gap-1.5">
            {FEDERATION_CERTS.map((cert) => {
              const active = certs.includes(cert);
              return (
                <button
                  key={cert}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCert(cert)}
                  className={`min-h-[34px] text-xs px-2.5 py-1 rounded-lg border transition ${
                    active
                      ? "bg-[#d9a441]/15 border-[#d9a441]/45 text-[#f3f1eb] font-semibold"
                      : "bg-[#1b212a] border-[#242c37] text-[#a3aeb9] hover:border-[#344050]"
                  }`}
                >
                  {cert}
                </button>
              );
            })}
          </div>
        </div>

        {/* Emergency & Bio */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-xs text-[#a3aeb9] flex items-center gap-1 mb-1">
              <HeartPulse className="w-3.5 h-3.5 text-[#e04f5f]" />
              گروه خونی
            </label>
            <select
              value={bloodType}
              onChange={(e) => setBloodType(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#1b212a] border border-[#242c37] text-xs text-[#f3f1eb]"
              dir="ltr"
            >
              {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((bt) => (
                <option key={bt} value={bt}>
                  {bt}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-[#a3aeb9] mb-1 block">شماره تماس اضطراری</label>
            <input
              type="tel"
              value={emergencyPhone}
              onChange={(e) => setEmergencyPhone(e.target.value)}
              placeholder="0912..."
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#1b212a] border border-[#242c37] text-xs text-[#f3f1eb] tabular-nums"
              dir="ltr"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-[#a3aeb9] mb-1 block">توضیح کوتاه کوهنوردی</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#1b212a] border border-[#242c37] text-xs text-[#f3f1eb] resize-none"
          />
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full min-h-[44px] rounded-xl bg-[#e85d2a] hover:bg-[#f16f3f] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? "در حال ذخیره..." : "ذخیره شناسنامه کوهنوردی"}
        </button>
      </div>
    </div>
  );
}
