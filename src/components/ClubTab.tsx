"use client";

import { useState } from "react";
import {
  Backpack,
  Calendar,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  MapPin,
  Plus,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { MemberMonogram } from "@/components/Icons";
import {
  DIFFICULTY_META,
  formatJalaliDate,
  formatPersianNumber,
  SEASON_META,
} from "@/lib/gamification";
import { getPeakImageByName } from "@/lib/peak-media";
import type { Ascent, ClubTrip, DifficultyGrade, GearItem, Peak, Season, User } from "@/types";

interface Props {
  currentUser: User;
  trips: ClubTrip[];
  gear: GearItem[];
  pendingAscents: Ascent[];
  peaks: Peak[];
  members: User[];
  authHeaders: Record<string, string>;
  onRefresh: () => Promise<void>;
}

export function ClubTab({
  currentUser,
  trips,
  gear,
  pendingAscents,
  peaks,
  members,
  authHeaders,
  onRefresh,
}: Props) {
  const isLeader = currentUser.role === "leader" || currentUser.role === "admin";
  const [subTab, setSubTab] = useState<"trips" | "gear" | "leader">("trips");
  const [expandedTripId, setExpandedTripId] = useState<number | null>(trips[0]?.id ?? null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [batchTripId, setBatchTripId] = useState<number>(
    trips.find((t) => t.status === "completed")?.id || trips[0]?.id || 0
  );
  const [selectedAttendees, setSelectedAttendees] = useState<number[]>([]);
  const [batchDistance, setBatchDistance] = useState(14.5);
  const [batchGain, setBatchGain] = useState(1450);
  const [batchDuration, setBatchDuration] = useState(420);

  const [showCreateTrip, setShowCreateTrip] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newPeakId, setNewPeakId] = useState<number>(peaks[0]?.id || 1);
  const [newDate, setNewDate] = useState("2027-02-05");
  const [newMeeting, setNewMeeting] = useState("میدان تجریش - ساعت ۰۵:۳۰ صبح");
  const [newDifficulty, setNewDifficulty] = useState<DifficultyGrade>(3);
  const [newSeason, setNewSeason] = useState<Season>("winter");
  const [newCapacity, setNewCapacity] = useState(18);
  const [newCost, setNewCost] = useState(350000);

  const [loanMemberId, setLoanMemberId] = useState<number>(members[0]?.id || currentUser.id);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const toggleRegistration = async (tripId: number) => {
    setBusyId(`reg-${tripId}`);
    try {
      const res = await fetch(`/api/trips/${tripId}/register`, {
        method: "POST",
        headers: authHeaders,
      });
      const data = (await res.json()) as { error?: string; registered?: boolean };
      if (!res.ok) throw new Error(data.error);
      await onRefresh();
      notify(data.registered ? "ثبت‌نام شما در برنامه ثبت شد" : "ثبت‌نام شما لغو شد");
    } catch (err) {
      notify(err instanceof Error ? err.message : "خطا در ثبت‌نام");
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewAscent = async (ascentId: number, action: "verify" | "reject") => {
    setBusyId(`rev-${ascentId}`);
    try {
      const res = await fetch(`/api/ascents/${ascentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error);
      await onRefresh();
      notify(
        action === "verify"
          ? "صعود تأیید شد و امتیاز و نشان‌های هم‌نورد به‌روزرسانی گردید"
          : "صعود رد شد"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusyId(null);
    }
  };

  const handleBatchSubmit = async () => {
    if (!batchTripId || selectedAttendees.length === 0) {
      notify("حداقل یک هم‌نورد را انتخاب کنید");
      return;
    }
    setBusyId("batch");
    try {
      const res = await fetch(`/api/trips/${batchTripId}/batch-log`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          attendeeIds: selectedAttendees,
          distanceKm: Number(batchDistance),
          elevationGainM: Number(batchGain),
          durationMinutes: Number(batchDuration),
        }),
      });
      const data = (await res.json()) as { error?: string; loggedCount?: number };
      if (!res.ok) throw new Error(data.error);
      setSelectedAttendees([]);
      await onRefresh();
      notify(`صعود رسمی برای ${formatPersianNumber(data.loggedCount || 0)} هم‌نورد ثبت شد`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "خطا در ثبت گروهی");
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setBusyId("create-trip");
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          title: newTitle.trim(),
          peakId: Number(newPeakId),
          tripDate: newDate,
          meetingPoint: newMeeting,
          difficulty: newDifficulty,
          season: newSeason,
          maxCapacity: Number(newCapacity),
          costToman: Number(newCost),
          gearChecklist: ["کفش کوهپیمایی مناسب", "لباس لایه‌ای", "باتوم", "کارت بیمه ورزشی"],
          description: "برنامه رسمی باشگاه ثبت‌شده از طریق پنل سرپرست.",
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error);
      setNewTitle("");
      setShowCreateTrip(false);
      await onRefresh();
      notify("برنامه جدید در تقویم باشگاه منتشر شد");
    } catch (err) {
      notify(err instanceof Error ? err.message : "خطا در ایجاد برنامه");
    } finally {
      setBusyId(null);
    }
  };

  const handleGearToggle = async (item: GearItem) => {
    setBusyId(`gear-${item.id}`);
    try {
      const res = await fetch("/api/gear", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          gearId: item.id,
          action: item.status === "available" ? "loan" : "return",
          borrowerId: item.status === "available" ? loanMemberId : undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error);
      await onRefresh();
      notify(item.status === "available" ? "تجهیز به امانت ثبت شد" : "تجهیز به انبار بازگشت");
    } catch (err) {
      notify(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusyId(null);
    }
  };

  const batchTrip = trips.find((t) => t.id === batchTripId);

  return (
    <div className="space-y-4 pb-6">
      {toast && (
        <div className="p-3 rounded-xl bg-[#2ea87c]/14 border border-[#2ea87c]/35 text-[#4ec99b] text-xs font-bold text-center">
          {toast}
        </div>
      )}

      {/* Segmented Navigation */}
      <div
        className={`grid ${
          isLeader ? "grid-cols-3" : "grid-cols-2"
        } gap-1 p-1 rounded-2xl bg-[#121720] border border-[#232c3b]`}
      >
        <button
          onClick={() => setSubTab("trips")}
          aria-pressed={subTab === "trips"}
          className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            subTab === "trips"
              ? "bg-[#1a212e] text-[#f5f3ee] border border-[#323f54]"
              : "text-[#a8b3c2]"
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          برنامه‌های باشگاه
        </button>
        <button
          onClick={() => setSubTab("gear")}
          aria-pressed={subTab === "gear"}
          className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            subTab === "gear"
              ? "bg-[#1a212e] text-[#f5f3ee] border border-[#323f54]"
              : "text-[#a8b3c2]"
          }`}
        >
          <Backpack className="w-3.5 h-3.5" />
          انبار تجهیزات
        </button>
        {isLeader && (
          <button
            onClick={() => setSubTab("leader")}
            aria-pressed={subTab === "leader"}
            className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              subTab === "leader"
                ? "bg-[#1a212e] text-[#f5f3ee] border border-[#d9a441]/50"
                : "text-[#a8b3c2]"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#d9a441]" />
            پنل سرپرست
            {pendingAscents.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#e04f5f] text-white text-[11px] font-black leading-none tabular-nums">
                {formatPersianNumber(pendingAscents.length)}
              </span>
            )}
          </button>
        )}
      </div>

      {/* PHOTOGRAPHIC TRIPS GRID */}
      {subTab === "trips" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {trips.map((trip) => {
            const expanded = expandedTripId === trip.id;
            const fillPct = Math.min(100, Math.round((trip.registeredCount / trip.maxCapacity) * 100));
            return (
              <article key={trip.id} className="panel rounded-2xl overflow-hidden flex flex-col">
                {/* Peak Photo Header */}
                <div className="relative h-36 overflow-hidden bg-[#0a0d12]">
                  <img
                    src={getPeakImageByName(trip.peakNameFa)}
                    alt={trip.title}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#121720] via-[#121720]/45 to-black/25" />

                  <div className="absolute top-2.5 inset-x-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      <span
                        className={`text-[10.5px] px-2 py-0.5 rounded-full font-semibold backdrop-blur-md border whitespace-nowrap ${
                          trip.status === "open"
                            ? "bg-[#0c111a]/75 text-[#7ef2c3] border-[#2ea87c]/45"
                            : trip.status === "completed"
                            ? "bg-[#0c111a]/75 text-[#d0d8e2] border-white/15"
                            : "bg-[#0c111a]/75 text-[#f7d47c] border-[#d9a441]/45"
                        }`}
                      >
                        {trip.status === "open"
                          ? "ثبت‌نام باز"
                          : trip.status === "completed"
                          ? "اجرا شده"
                          : "تکمیل ظرفیت"}
                      </span>
                      <span
                        className={`text-[10.5px] px-2 py-0.5 rounded-full backdrop-blur-md border font-semibold whitespace-nowrap ${
                          DIFFICULTY_META[trip.difficulty].color
                        }`}
                      >
                        {DIFFICULTY_META[trip.difficulty].shortFa}
                      </span>
                    </div>

                    <div className="shrink-0 px-2.5 py-0.5 rounded-full bg-[#0c111a]/78 backdrop-blur-md border border-white/15 text-[10.5px] font-semibold text-[#f5f3ee] tabular-nums whitespace-nowrap">
                      {formatJalaliDate(trip.tripDate)}
                    </div>
                  </div>

                  <div className="absolute bottom-2.5 inset-x-4">
                    <h3 className="text-sm font-black text-[#f5f3ee] leading-snug">
                      {trip.title}
                    </h3>
                  </div>
                </div>

                {/* Trip Body */}
                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#a8b3c2] tabular-nums">
                        قله <strong className="text-[#f5f3ee]">{trip.peakNameFa}</strong> (
                        {formatPersianNumber(trip.peakElevation || 0)}م) · سرپرست {trip.leaderName}
                      </span>
                      <span className="font-bold text-[#e5ba62] tabular-nums shrink-0 mr-2">
                        {trip.costToman > 0
                          ? `${formatPersianNumber(trip.costToman)} تومان`
                          : "رایگان"}
                      </span>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] text-[#a8b3c2] tabular-nums mb-1">
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-[#7c889a]" />
                          {formatPersianNumber(trip.registeredCount)} از{" "}
                          {formatPersianNumber(trip.maxCapacity)} نفر
                        </span>
                        <span>{formatPersianNumber(fillPct)}٪</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#1a212e] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#e85d2a]"
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                    </div>

                    {expanded && (
                      <div className="pt-3 border-t border-[#232c3b] space-y-2.5 text-xs">
                        <p className="text-[#a8b3c2] leading-relaxed">{trip.description}</p>
                        <div className="flex items-center gap-1.5 text-[#f5f3ee]">
                          <MapPin className="w-3.5 h-3.5 text-[#e85d2a] shrink-0" />
                          محل قرار: {trip.meetingPoint}
                        </div>
                        {trip.requiredCert && (
                          <div className="flex items-center gap-1.5 text-[#e5ba62]">
                            <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                            پیش‌نیاز: مدرک {trip.requiredCert}
                          </div>
                        )}
                        {trip.gearChecklist.length > 0 && (
                          <div>
                            <div className="font-bold text-[#f5f3ee] mb-1.5">چک‌لیست تجهیزات</div>
                            <div className="flex flex-wrap gap-1.5">
                              {trip.gearChecklist.map((g, i) => (
                                <span
                                  key={i}
                                  className="text-[11px] px-2.5 py-1 rounded-lg bg-[#1a212e] border border-[#232c3b] text-[#a8b3c2]"
                                >
                                  {g}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {trip.status !== "completed" && (
                      <button
                        disabled={busyId === `reg-${trip.id}`}
                        onClick={() => toggleRegistration(trip.id)}
                        className={`flex-1 min-h-[42px] rounded-xl text-xs font-extrabold transition ${
                          trip.isRegistered
                            ? "bg-[#e04f5f]/14 hover:bg-[#e04f5f]/22 border border-[#e04f5f]/35 text-[#ef7b88]"
                            : "bg-[#e85d2a] hover:bg-[#f26f3e] text-white"
                        }`}
                      >
                        {trip.isRegistered ? "لغو ثبت‌نام" : "ثبت‌نام یک‌کلیکی"}
                      </button>
                    )}
                    <button
                      onClick={() => setExpandedTripId(expanded ? null : trip.id)}
                      className="min-h-[42px] px-3.5 rounded-xl bg-[#1a212e] hover:bg-[#232c3d] border border-[#232c3b] text-[#a8b3c2] hover:text-[#f5f3ee] text-xs font-bold flex items-center gap-1"
                    >
                      جزئیات
                      {expanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* GEAR INVENTORY TAB */}
      {subTab === "gear" && (
        <div className="space-y-3">
          {isLeader && members.length > 0 && (
            <div className="panel rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <span className="text-xs text-[#a8b3c2] font-bold">تحویل‌گیرنده امانت:</span>
              <div className="relative min-w-[180px]">
                <select
                  value={loanMemberId}
                  onChange={(e) => setLoanMemberId(Number(e.target.value))}
                  className="alpine-select appearance-none w-full !h-10"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.firstName} {m.lastName || ""}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#7c889a] absolute left-2.5 top-3 pointer-events-none" />
              </div>
            </div>
          )}

          <div className="panel rounded-2xl divide-y divide-[#232c3b] overflow-hidden">
            {gear.map((item) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#f5f3ee] truncate">{item.name}</div>
                  <div className="text-[11px] text-[#7c889a] mt-0.5 tabular-nums">
                    کد {item.code} · {item.category}
                  </div>
                  {item.status === "loaned" && (
                    <div className="text-[11px] text-[#e5ba62] mt-1">
                      نزد <strong>{item.borrowerName}</strong>{" "}
                      {item.dueDate ? `(تحویل: ${formatJalaliDate(item.dueDate)})` : ""}
                    </div>
                  )}
                </div>

                <div className="shrink-0 flex flex-col items-end gap-1.5">
                  <span
                    className={`text-[11px] px-2.5 py-0.5 rounded-md font-bold border ${
                      item.status === "available"
                        ? "bg-[#2ea87c]/14 text-[#4ec99b] border-[#2ea87c]/30"
                        : "bg-[#d9a441]/14 text-[#e5ba62] border-[#d9a441]/30"
                    }`}
                  >
                    {item.status === "available" ? "موجود در انبار" : "در امانت"}
                  </span>

                  {isLeader && (
                    <button
                      disabled={busyId === `gear-${item.id}`}
                      onClick={() => handleGearToggle(item)}
                      className="min-h-[34px] text-[11px] px-3 rounded-lg bg-[#1a212e] hover:bg-[#232c3d] text-[#f5f3ee] border border-[#2c3749] font-bold"
                    >
                      {item.status === "available" ? "ثبت امانت" : "ثبت عودت"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LEADER / ADMIN PANEL */}
      {subTab === "leader" && isLeader && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Pending Queue + Create Trip */}
          <div className="lg:col-span-6 space-y-4">
            <section className="panel rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#232c3b] flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#f5f3ee] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#d9a441]" />
                  صف تأیید صعودهای دستی ({formatPersianNumber(pendingAscents.length)})
                </h3>
              </div>

              {pendingAscents.length === 0 ? (
                <p className="text-xs text-[#7c889a] text-center py-6">
                  همه صعودهای دستی اعضا بررسی شده‌اند.
                </p>
              ) : (
                <div className="divide-y divide-[#232c3b]">
                  {pendingAscents.map((a) => (
                    <div key={a.id} className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <MemberMonogram name={a.userName || "عضو"} seed={a.userId} avatarUrl={a.userAvatar} size="sm" />
                          <div>
                            <div className="text-xs font-bold text-[#f5f3ee]">{a.userName}</div>
                            <div className="text-[11px] text-[#7c889a] tabular-nums">
                              قله {a.peakNameFa} ({formatPersianNumber(a.peakElevation || 0)}م) ·{" "}
                              {formatJalaliDate(a.ascentDate)}
                            </div>
                          </div>
                        </div>
                        <span
                          dir="ltr"
                          className="inline-block text-xs font-extrabold text-[#e85d2a] tabular-nums"
                        >
                          +{formatPersianNumber(a.xpAwarded)} XP
                        </span>
                      </div>
                      <div className="text-xs text-[#a8b3c2] tabular-nums">
                        ارتفاع‌گیری {formatPersianNumber(a.elevationGainM)}م · مسافت{" "}
                        {formatPersianNumber(a.distanceKm, 1)} ک‌م
                        {a.notes ? ` — «${a.notes}»` : ""}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          disabled={busyId === `rev-${a.id}`}
                          onClick={() => handleReviewAscent(a.id, "verify")}
                          className="min-h-[40px] rounded-xl bg-[#2ea87c]/16 hover:bg-[#2ea87c]/25 border border-[#2ea87c]/40 text-[#4ec99b] text-xs font-bold flex items-center justify-center gap-1"
                        >
                          <Check className="w-4 h-4" />
                          تأیید رسمی (+۱۵٪ XP)
                        </button>
                        <button
                          disabled={busyId === `rev-${a.id}`}
                          onClick={() => handleReviewAscent(a.id, "reject")}
                          className="min-h-[40px] rounded-xl bg-[#e04f5f]/14 hover:bg-[#e04f5f]/22 border border-[#e04f5f]/35 text-[#ef7b88] text-xs font-bold flex items-center justify-center gap-1"
                        >
                          <X className="w-4 h-4" />
                          رد صعود
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Create New Club Trip */}
            <section className="panel rounded-2xl p-4">
              <button
                type="button"
                onClick={() => setShowCreateTrip(!showCreateTrip)}
                className="w-full min-h-[38px] flex items-center justify-between text-xs font-extrabold text-[#f5f3ee]"
              >
                <span className="flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#e85d2a]" />
                  تعریف برنامه جدید در تقویم باشگاه
                </span>
                {showCreateTrip ? (
                  <ChevronUp className="w-4 h-4 text-[#7c889a]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#7c889a]" />
                )}
              </button>

              {showCreateTrip && (
                <form onSubmit={handleCreateTrip} className="mt-3.5 space-y-2.5">
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="عنوان برنامه (مثلاً: صعود یک‌روزه قله مهرچال)"
                    className="w-full h-11 px-3 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-[#f5f3ee]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div className="relative">
                      <select
                        value={newPeakId}
                        onChange={(e) => setNewPeakId(Number(e.target.value))}
                        className="alpine-select appearance-none w-full"
                      >
                        {peaks.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nameFa} ({formatPersianNumber(p.elevation)}م)
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#7c889a] absolute left-2.5 top-3.5 pointer-events-none" />
                    </div>
                    <input
                      type="date"
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                      className="h-11 px-2.5 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-[#f5f3ee] tabular-nums"
                      dir="ltr"
                    />
                  </div>
                  <input
                    type="text"
                    value={newMeeting}
                    onChange={(e) => setNewMeeting(e.target.value)}
                    placeholder="محل و ساعت قرار"
                    className="w-full h-11 px-3 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-[#f5f3ee]"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <div className="relative">
                      <select
                        value={newDifficulty}
                        onChange={(e) => setNewDifficulty(Number(e.target.value) as DifficultyGrade)}
                        className="alpine-select appearance-none w-full"
                      >
                        {([1, 2, 3, 4, 5] as DifficultyGrade[]).map((g) => (
                          <option key={g} value={g}>
                            {DIFFICULTY_META[g].shortFa}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-[#7c889a] absolute left-2 top-3.5 pointer-events-none" />
                    </div>
                    <div className="relative">
                      <select
                        value={newSeason}
                        onChange={(e) => setNewSeason(e.target.value as Season)}
                        className="alpine-select appearance-none w-full"
                      >
                        {(Object.keys(SEASON_META) as Season[]).map((s) => (
                          <option key={s} value={s}>
                            {SEASON_META[s].labelFa}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-[#7c889a] absolute left-2 top-3.5 pointer-events-none" />
                    </div>
                    <input
                      type="number"
                      value={newCapacity}
                      onChange={(e) => setNewCapacity(Number(e.target.value))}
                      placeholder="ظرفیت"
                      className="h-11 px-2 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-[#f5f3ee] text-center tabular-nums"
                      dir="ltr"
                    />
                  </div>
                  <input
                    type="number"
                    value={newCost}
                    onChange={(e) => setNewCost(Number(e.target.value))}
                    placeholder="هزینه به تومان"
                    className="w-full h-11 px-3 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-[#f5f3ee] tabular-nums"
                    dir="ltr"
                  />
                  <button
                    type="submit"
                    disabled={busyId === "create-trip"}
                    className="w-full min-h-[44px] rounded-xl bg-[#e85d2a] hover:bg-[#f26f3e] text-white font-extrabold text-xs"
                  >
                    انتشار برنامه در تقویم باشگاه
                  </button>
                </form>
              )}
            </section>
          </div>

          {/* Batch Summit Logger */}
          <section className="lg:col-span-6 panel rounded-2xl p-4 space-y-3.5">
            <div>
              <h3 className="text-xs font-extrabold text-[#f5f3ee] flex items-center gap-1.5">
                <CheckCheck className="w-4 h-4 text-[#e85d2a]" />
                ثبت صعود گروهی برنامه
              </h3>
              <p className="text-[11px] text-[#7c889a] mt-0.5">
                نفرات حاضر روی قله را تیک بزنید تا امتیاز و نشان برای کل تیم هم‌زمان ثبت شود.
              </p>
            </div>

            <div className="relative">
              <select
                value={batchTripId}
                onChange={(e) => {
                  setBatchTripId(Number(e.target.value));
                  setSelectedAttendees([]);
                }}
                className="alpine-select appearance-none w-full"
              >
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.peakNameFa})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#7c889a] absolute left-3 top-3.5 pointer-events-none" />
            </div>

            {batchTrip?.attendees && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#a8b3c2]">
                  <span>حاضران برنامه</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedAttendees(
                        batchTrip.attendees!.filter((a) => !a.ascentLogged).map((a) => a.userId)
                      )
                    }
                    className="text-[#e85d2a] font-bold"
                  >
                    انتخاب همه
                  </button>
                </div>
                <div className="rounded-xl border border-[#232c3b] divide-y divide-[#232c3b] overflow-hidden">
                  {batchTrip.attendees.map((att) => {
                    const checked = selectedAttendees.includes(att.userId);
                    return (
                      <label
                        key={att.userId}
                        className={`flex items-center justify-between px-3 py-2.5 text-xs cursor-pointer transition ${
                          att.ascentLogged
                            ? "bg-[#2ea87c]/10 opacity-75"
                            : checked
                            ? "bg-[#e85d2a]/12"
                            : "bg-[#0d1118] hover:bg-[#141a24]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            disabled={att.ascentLogged}
                            checked={att.ascentLogged || checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedAttendees([...selectedAttendees, att.userId]);
                              } else {
                                setSelectedAttendees(
                                  selectedAttendees.filter((id) => id !== att.userId)
                                );
                              }
                            }}
                            className="accent-[#e85d2a] w-4 h-4"
                          />
                          <MemberMonogram name={att.fullName} seed={att.userId} avatarUrl={att.avatarEmoji} size="sm" />
                          <span className="font-bold text-[#f5f3ee]">{att.fullName}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {!att.insuranceValid && (
                            <span className="text-[11px] px-2 py-0.5 rounded bg-[#e04f5f]/15 text-[#ef7b88] font-semibold">
                              بیمه منقضی
                            </span>
                          )}
                          {att.ascentLogged && (
                            <span className="text-[11px] text-[#4ec99b] font-bold">ثبت شده</span>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-[#a8b3c2] mb-1">ارتفاع‌گیری (م)</label>
                <input
                  type="number"
                  value={batchGain}
                  onChange={(e) => setBatchGain(Number(e.target.value))}
                  className="w-full h-10 px-2 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-center tabular-nums"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#a8b3c2] mb-1">مسافت (ک‌م)</label>
                <input
                  type="number"
                  step="0.1"
                  value={batchDistance}
                  onChange={(e) => setBatchDistance(Number(e.target.value))}
                  className="w-full h-10 px-2 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-center tabular-nums"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#a8b3c2] mb-1">مدت (دقیقه)</label>
                <input
                  type="number"
                  value={batchDuration}
                  onChange={(e) => setBatchDuration(Number(e.target.value))}
                  className="w-full h-10 px-2 rounded-xl bg-[#0d1118] border border-[#232c3b] text-xs text-center tabular-nums"
                  dir="ltr"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={busyId === "batch" || selectedAttendees.length === 0}
              onClick={handleBatchSubmit}
              className={`w-full min-h-[44px] rounded-xl font-extrabold text-xs transition ${
                selectedAttendees.length === 0
                  ? "bg-[#1a212e] text-[#7c889a] border border-[#232c3b] cursor-not-allowed"
                  : "bg-[#e85d2a] hover:bg-[#f26f3e] text-white"
              }`}
            >
              {selectedAttendees.length === 0
                ? "ابتدا نفرات حاضر را انتخاب کنید"
                : `ثبت صعود رسمی برای ${formatPersianNumber(selectedAttendees.length)} نفر`}
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
