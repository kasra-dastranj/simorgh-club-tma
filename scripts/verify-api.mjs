// Comprehensive E2E API & Domain verification script
const BASE = "http://127.0.0.1:3000";

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, opts);
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text.slice(0, 200) };
  }
  return { status: res.status, json };
}

async function main() {
  // 1. Verify HTML SSR root page
  const root = await fetch(`${BASE}/`);
  if (!root.ok) throw new Error(`Root page failed: ${root.status}`);
  const html = await root.text();
  if (!html.includes("باشگاه کوهنوردی سیمرغ")) {
    throw new Error("Root page missing Persian club title");
  }
  console.log("✅ 1. SSR Home Page OK");

  // 2. Verify bootstrap endpoint & 31 Simorgh peaks
  const boot = await req("/api/bootstrap", { headers: { "x-demo-user-id": "1" } });
  if (boot.status !== 200) throw new Error(`Bootstrap failed: ${boot.status}`);
  const simorghCount = boot.json.peaks.filter((p) => p.isSimorgh).length;
  if (simorghCount !== 31) throw new Error(`Expected 31 Simorgh peaks, got ${simorghCount}`);
  console.log(
    `✅ 2. Bootstrap OK: ${boot.json.peaks.length} peaks (${simorghCount} Simorgh), ${boot.json.badges.length} badges, ${boot.json.feedAscents.length} ascents, ${boot.json.trips.length} trips, ${boot.json.gear.length} gear`
  );

  // 3. Verify GPX sample parsing + auto Damavand & Tochal peak detection
  for (const [sample, expectedName] of [
    ["damavand", "دماوند"],
    ["tochal", "توچال"],
  ]) {
    const gpx = await req(`/api/gpx/parse?sample=${sample}`, { method: "POST" });
    if (gpx.status !== 200) throw new Error(`GPX parse (${sample}) failed: ${gpx.status}`);
    const matched = gpx.json.analysis.matchedPeaks[0];
    if (!matched || matched.nameFa !== expectedName) {
      throw new Error(`Expected ${expectedName}, got ${JSON.stringify(matched)}`);
    }
    console.log(
      `✅ 3. GPX (${sample}) OK: ${gpx.json.analysis.distanceKm} km, +${gpx.json.analysis.elevationGainM}m gain -> auto-matched "${matched.nameFa}" (${matched.distanceFromSummitM}m)`
    );
  }

  // 4. Verify GPX Ascent submission (auto-verified + XP + badge evaluation)
  const sabalan = boot.json.peaks.find((p) => p.slug === "sabalan");
  const createAscent = await req("/api/ascents", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-demo-user-id": "5" }, // Kianoush
    body: JSON.stringify({
      peakId: sabalan.id,
      ascentDate: "2026-12-25",
      season: "winter",
      difficulty: 3,
      distanceKm: 14.0,
      elevationGainM: 1250,
      durationMinutes: 420,
      source: "gpx",
      notes: "تست خودکار صعود زمستانی سبلان با ترک GPX معتبر",
    }),
  });
  if (createAscent.status !== 200 || createAscent.json.status !== "verified") {
    throw new Error(`Create GPX ascent failed: ${JSON.stringify(createAscent.json)}`);
  }
  console.log(
    `✅ 4. GPX Ascent Logged OK: +${createAscent.json.xpBreakdown.totalXp} XP, level=${createAscent.json.updatedUser.level}, newBadges=${createAscent.json.newlyUnlockedBadges.length}`
  );

  // 5. Verify Kudos toggle
  const kudo = await req(`/api/ascents/${createAscent.json.ascent.id}`, {
    method: "POST",
    headers: { "x-demo-user-id": "1" },
  });
  if (kudo.status !== 200 || !kudo.json.liked) {
    throw new Error(`Kudos toggle failed: ${JSON.stringify(kudo.json)}`);
  }
  console.log(`✅ 5. Kudos Toggle OK: count=${kudo.json.kudosCount}`);

  // 6. Verify Leaderboard metrics & periods
  const lb = await req("/api/leaderboard?metric=simorgh&period=all");
  if (lb.status !== 200 || lb.json.leaderboard.length < 6) {
    throw new Error(`Leaderboard failed: ${lb.status}`);
  }
  console.log(
    `✅ 6. Leaderboard OK: #1 ${lb.json.leaderboard[0].fullName} (${lb.json.leaderboard[0].simorghCount} Simorgh)`
  );

  // 7. Verify Trip Registration toggle
  const openTrip = boot.json.trips.find((t) => t.status === "open");
  const reg = await req(`/api/trips/${openTrip.id}/register`, {
    method: "POST",
    headers: { "x-demo-user-id": "5" },
  });
  if (reg.status !== 200) throw new Error(`Trip register failed: ${JSON.stringify(reg.json)}`);
  console.log(`✅ 7. Trip Registration Toggle OK: registered=${reg.json.registered}, count=${reg.json.registeredCount}`);

  // 8. Verify Telegram Bot Webhook
  const bot = await req("/api/bot/webhook", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        chat: { id: 123, type: "private" },
        from: { id: 100001, first_name: "سروش" },
        text: "/leaderboard",
      },
    }),
  });
  if (bot.status !== 200 || !bot.json.ok) throw new Error(`Bot webhook failed: ${bot.status}`);
  console.log("✅ 8. Telegram Bot Webhook OK");

  console.log("🎉 ALL 8 E2E VERIFICATION CHECKS PASSED!");
}

main().catch((err) => {
  console.error("❌ Verification failed:", err);
  process.exit(1);
});
