import { env } from "cloudflare:workers";
import { IRAN_PEAKS } from "@/data/iran-peaks";
import {
  calculateAscentXp,
  calculateLevelFromXp,
  evaluateUserBadges,
  type UserAscentStats,
} from "@/lib/gamification";
import { isAdminTelegramId, verifyTelegramInitData } from "@/lib/telegram-auth";
import type { D1Database, SimorghEnv } from "@/types/cloudflare-env";
import type {
  Ascent,
  BadgeDefinition,
  ClubTrip,
  DifficultyGrade,
  GearItem,
  LeaderboardEntry,
  Peak,
  Season,
  TrailConditions,
  User,
  UserBadgeStatus,
  UserRole,
} from "@/types";

export function getCfEnv(): SimorghEnv {
  return env as unknown as SimorghEnv;
}

let initPromise: Promise<void> | null = null;

export async function getDb(): Promise<D1Database> {
  const db = getCfEnv().DB;
  if (!db) {
    throw new Error("Cloudflare D1 binding (DB) is not configured.");
  }
  if (!initPromise) {
    initPromise = ensureSchemaAndSeed(db).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return db;
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_id TEXT UNIQUE NOT NULL,
    username TEXT,
    first_name TEXT NOT NULL,
    last_name TEXT,
    avatar_emoji TEXT NOT NULL DEFAULT '/images/avatars/member-1.jpg',
    role TEXT NOT NULL DEFAULT 'member',
    bio TEXT,
    xp INTEGER NOT NULL DEFAULT 0,
    level INTEGER NOT NULL DEFAULT 1,
    rank_title TEXT NOT NULL DEFAULT 'رهگذر دشت',
    insurance_expiry TEXT,
    certifications_json TEXT NOT NULL DEFAULT '[]',
    blood_type TEXT,
    emergency_phone TEXT,
    joined_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS peaks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    name_fa TEXT NOT NULL,
    name_en TEXT NOT NULL,
    province TEXT NOT NULL,
    range_name TEXT NOT NULL,
    elevation INTEGER NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    difficulty INTEGER NOT NULL,
    is_simorgh INTEGER NOT NULL DEFAULT 0,
    standard_route TEXT NOT NULL,
    description TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS trips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    peak_id INTEGER NOT NULL REFERENCES peaks(id),
    leader_id INTEGER NOT NULL REFERENCES users(id),
    trip_date TEXT NOT NULL,
    meeting_point TEXT NOT NULL,
    difficulty INTEGER NOT NULL DEFAULT 2,
    season TEXT NOT NULL DEFAULT 'winter',
    max_capacity INTEGER NOT NULL DEFAULT 18,
    required_cert TEXT,
    gear_checklist_json TEXT NOT NULL DEFAULT '[]',
    cost_toman INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'open',
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS trip_registrations (
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    registered_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (trip_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS ascents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    peak_id INTEGER NOT NULL REFERENCES peaks(id),
    trip_id INTEGER REFERENCES trips(id) ON DELETE SET NULL,
    ascent_date TEXT NOT NULL,
    season TEXT NOT NULL,
    difficulty INTEGER NOT NULL,
    distance_km REAL NOT NULL DEFAULT 0,
    elevation_gain_m INTEGER NOT NULL DEFAULT 0,
    duration_minutes INTEGER NOT NULL DEFAULT 0,
    route_name TEXT,
    notes TEXT,
    photo_url TEXT,
    conditions_json TEXT NOT NULL DEFAULT '{}',
    source TEXT NOT NULL DEFAULT 'manual',
    gpx_summary TEXT,
    xp_awarded INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'verified',
    verified_by INTEGER REFERENCES users(id),
    kudos_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS ascent_kudos (
    ascent_id INTEGER NOT NULL REFERENCES ascents(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (ascent_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS user_badges (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    badge_code TEXT NOT NULL,
    unlocked_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, badge_code)
  )`,
  `CREATE TABLE IF NOT EXISTS gear_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL,
    condition TEXT NOT NULL DEFAULT 'good',
    status TEXT NOT NULL DEFAULT 'available',
    borrower_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    due_date TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ascents_user ON ascents(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_ascents_peak ON ascents(peak_id)`,
  `CREATE INDEX IF NOT EXISTS idx_ascents_status ON ascents(status)`,
  `CREATE INDEX IF NOT EXISTS idx_ascents_date ON ascents(ascent_date)`,
];

async function syncPeaksCatalog(db: D1Database): Promise<void> {
  const peakCountRow = await db.prepare("SELECT COUNT(*) as c FROM peaks").first<{ c: number }>();
  if (peakCountRow && Number(peakCountRow.c) >= IRAN_PEAKS.length) return;

  const CHUNK_SIZE = 60;
  for (let i = 0; i < IRAN_PEAKS.length; i += CHUNK_SIZE) {
    const chunk = IRAN_PEAKS.slice(i, i + CHUNK_SIZE);
    const peakStmts = chunk.map((p) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO peaks (slug, name_fa, name_en, province, range_name, elevation, lat, lng, difficulty, is_simorgh, standard_route, description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          p.slug,
          p.nameFa,
          p.nameEn,
          p.province,
          p.range,
          p.elevation,
          p.lat,
          p.lng,
          p.difficulty,
          p.isSimorgh ? 1 : 0,
          p.standardRoute,
          p.description
        )
    );
    await db.batch(peakStmts);
  }
}

async function ensureSchemaAndSeed(db: D1Database): Promise<void> {
  // Fast-path check if already initialized, while still syncing newly added peaks!
  try {
    const check = await db.prepare("SELECT COUNT(*) as c FROM users").first<{ c: number }>();
    if (check && Number(check.c) > 0) {
      await syncPeaksCatalog(db);
      return;
    }
  } catch {
    // Tables do not exist yet — create schema below
  }

  await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));

  // Seed all Iranian peaks (including Simorgh 31 + Mazandaran/Alborz club catalog)
  await syncPeaksCatalog(db);

  const userCountRow = await db.prepare("SELECT COUNT(*) as c FROM users").first<{ c: number }>();
  if (userCountRow && Number(userCountRow.c) > 0) return;

  // Seed 6 realistic Iranian mountaineering club members
  const seedUsers = [
    [
      "100001",
      "soroush_alpine",
      "سروش",
      "کاظمی",
      "/images/avatars/member-1.jpg",
      "admin",
      "سرپرست فنی باشگاه سیمرغ | عاشق خط‌الراس‌های البرز و طرح سیمرغ",
      "2027-06-15",
      JSON.stringify(["کارآموزی کوهپیمایی", "برف و یخ", "مبانی سرپرستی", "امداد و نجات کوهستان"]),
      "O+",
      "09120001122",
    ],
    [
      "100002",
      "negar_summit",
      "نگار",
      "فرهادی",
      "/images/avatars/member-2.jpg",
      "leader",
      "سرپرست برنامه‌های سیمرغ و عکاس کوهستان",
      "2027-04-20",
      JSON.stringify(["کارآموزی کوهپیمایی", "سنگ‌نوردی مقدماتی", "جهت‌یابی و GPS"]),
      "A+",
      "09120003344",
    ],
    [
      "100003",
      "arash_trail",
      "آرش",
      "رضایی",
      "/images/avatars/member-3.jpg",
      "member",
      "در مسیر تکمیل قله‌های ۴۰۰۰ متری ایران",
      "2027-01-12",
      JSON.stringify(["کارآموزی کوهپیمایی"]),
      "B+",
      "09120005566",
    ],
    [
      "100004",
      "mahsa_peaks",
      "مهسا",
      "کریمی",
      "/images/avatars/member-4.jpg",
      "member",
      "کوهنورد چهارفصل و عاشق صعودهای زمستانی",
      "2027-08-01",
      JSON.stringify(["کارآموزی کوهپیمایی", "برف و یخ"]),
      "AB+",
      "09120007788",
    ],
    [
      "100005",
      "kianoush_mtn",
      "کیانوش",
      "محمدی",
      "/images/avatars/member-5.jpg",
      "member",
      "عضو جدید باشگاه سیمرغ - هدف امسال: توچال و سبلان",
      "2026-12-10",
      JSON.stringify(["کارآموزی کوهپیمایی"]),
      "O-",
      "09120009900",
    ],
    [
      "100006",
      "parisa_alborz",
      "پریسا",
      "احمدی",
      "/images/avatars/member-6.jpg",
      "member",
      "عاشق دماوند و دشت‌های زاگرس",
      "2027-05-10",
      JSON.stringify(["کارآموزی کوهپیمایی", "پزشکی کوهستان"]),
      "A-",
      "09120004455",
    ],
  ];

  await db.batch(
    seedUsers.map((u) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO users (telegram_id, username, first_name, last_name, avatar_emoji, role, bio, insurance_expiry, certifications_json, blood_type, emergency_phone)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(...u)
    )
  );

  // Map peak slugs to Peak objects
  const { results: allPeaksRaw } = await db.prepare("SELECT * FROM peaks").all();
  const peakMap = new Map<string, Peak>();
  for (const r of allPeaksRaw) {
    const p = mapPeakRow(r);
    peakMap.set(p.slug, p);
  }
  const peakBySlug = (slug: string): Peak => peakMap.get(slug)!;

  // Seed 4 club trips
  const tripsSeed = [
    [
      "صعود زمستانی قله توچال (از مسیر شیرپلا)",
      peakBySlug("tochal").id,
      1,
      "2027-01-08",
      "میدان تجریش - ورودی دربند، ساعت ۰۵:۳۰ صبح",
      3,
      "winter",
      16,
      "کارآموزی کوهپیمایی",
      JSON.stringify(["کفش کوهپیمایی زمستانی", "یخ‌شکن و گتر", "کاپشن پر و گورتکس", "هدلامپ با باتری اضافه", "باتوم و فلاسک چای", "کارت بیمه ورزشی معتبر"]),
      350000,
      "open",
      "برنامه تمرین زمستانی باشگاه با هدف آماده‌سازی تیم برای صعودهای مرتفع زمستانی. حرکت رأس ساعت ۰۵:۳۰ از سربند.",
    ],
    [
      "برنامه طرح سیمرغ استان یزد: قله شیرکوه",
      peakBySlug("shirkuh").id,
      2,
      "2027-01-22",
      "ترمینال آرژانتین تهران - پنجشنبه ساعت ۲۱:۰۰",
      3,
      "winter",
      20,
      "کارآموزی کوهپیمایی",
      JSON.stringify(["کفش سنگین", "کیسه خواب منفی ۱۰", "یخ‌شکن سبک", "عینک آفتابی UV400", "تغذیه دو روزه"]),
      1850000,
      "open",
      "سفر دو روزه به یزد و روستای زیبای ده‌بالا برای ثبت قله سیمرغ استان یزد (۴۰۷۵ متر). اقامت در بوم‌گردی ده‌بالا.",
    ],
    [
      "گلگشت و معارفه اعضای جدید: قله کلکچال",
      peakBySlug("kolakchal").id,
      2,
      "2027-01-01",
      "پارک جمشیدیه - درب اصلی، ساعت ۰۶:۳۰ صبح",
      2,
      "winter",
      24,
      null,
      JSON.stringify(["کفش ساق‌بلند مناسب", "لباس لایه‌ای گرم", "۱٫۵ لیتر آب", "صبحانه و تنقلات"]),
      150000,
      "open",
      "برنامه سبک و صمیمی ویژه آشنایی اعضای جدید با قوانین گروهی، گام‌برداری صحیح و سیستم رتبه‌بندی باشگاه.",
    ],
    [
      "برنامه اجراشده باشگاه: خط‌الراس سرکچال",
      peakBySlug("sarakchal").id,
      1,
      "2026-12-18",
      "میدان نوبنیاد - ساعت ۰۵:۰۰ صبح",
      3,
      "autumn",
      14,
      "کارآموزی کوهپیمایی",
      JSON.stringify(["کفش سنگین", "بادگیر", "باتوم", "هدلامپ"]),
      420000,
      "completed",
      "صعود عالی تیم ۱۴ نفره باشگاه در هوای صاف پاییزی از مسیر شمشک و پناهگاه لجنی.",
    ],
  ];

  const tripInsertResults = await db.batch(
    tripsSeed.map((t) =>
      db
        .prepare(
          `INSERT INTO trips (title, peak_id, leader_id, trip_date, meeting_point, difficulty, season, max_capacity, required_cert, gear_checklist_json, cost_toman, status, description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(...t)
    )
  );

  const tripIds = tripInsertResults.map((r, i) => Number(r.meta?.last_row_id || i + 1));
  const regStmts = [
    ...[1, 2, 3, 4, 6].map((uid) => [tripIds[0], uid]),
    ...[2, 3, 4].map((uid) => [tripIds[1], uid]),
    ...[2, 5, 6].map((uid) => [tripIds[2], uid]),
    ...[1, 2, 3, 4, 5, 6].map((uid) => [tripIds[3], uid]),
  ].map(([tid, uid]) =>
    db.prepare("INSERT OR IGNORE INTO trip_registrations (trip_id, user_id) VALUES (?, ?)").bind(tid, uid)
  );
  await db.batch(regStmts);

  // Seed 20 realistic Iranian ascents
  const seedAscents: Array<{
    userId: number;
    peakSlug: string;
    date: string;
    season: Season;
    difficulty: DifficultyGrade;
    distKm: number;
    gainM: number;
    durationMin: number;
    route: string;
    notes: string;
    conditions: TrailConditions;
    source: "gpx" | "manual" | "leader_batch";
    status: "verified" | "pending";
    kudos: number;
  }> = [
    { userId: 1, peakSlug: "damavand", date: "2026-08-14", season: "summer", difficulty: 4, distKm: 19.4, gainM: 2570, durationMin: 610, route: "جبهه جنوبی - بارگاه سوم", notes: "صعود عالی به همراه تیم باشگاه. هوا روی قله آفتابی و باد حدود ۲۵ کیلومتر بر ساعت بود. بوی گوگرد از ۵۳۰۰ متر شدیدتر شد.", conditions: { snowLevel: "light", waterSource: "available", cellSignal: "weak", wind: "moderate" }, source: "gpx", status: "verified", kudos: 14 },
    { userId: 1, peakSlug: "sabalan", date: "2026-07-10", season: "summer", difficulty: 3, distKm: 13.8, gainM: 1210, durationMin: 420, route: "پناهگاه شابیل - مسیر شمال‌شرقی", notes: "دریاچه قله نیمه‌یخ‌زده و فوق‌العاده زیبا بود. چشمه کنار پناهگاه پرآب است.", conditions: { snowLevel: "light", waterSource: "available", cellSignal: "weak", wind: "calm" }, source: "gpx", status: "verified", kudos: 11 },
    { userId: 1, peakSlug: "kholeno", date: "2026-10-02", season: "autumn", difficulty: 4, distKm: 22.6, gainM: 1920, durationMin: 640, route: "لالون - تیغه ژاندارک", notes: "عبور ایمن و فنی از تیغه ژاندارک؛ چشمه تلخاب همچنان آب خوبی داشت.", conditions: { snowLevel: "none", waterSource: "available", cellSignal: "none", wind: "moderate" }, source: "gpx", status: "verified", kudos: 9 },
    { userId: 1, peakSlug: "dena-qashmastan", date: "2026-05-22", season: "spring", difficulty: 4, distKm: 21.2, gainM: 2050, durationMin: 690, route: "روستای خفر - جانپناه", notes: "برف‌چال‌های بهاری دنا دیدنی بود. کلنگ و یخ‌شکن سبک برای شیب آخر ضروری بود.", conditions: { snowLevel: "heavy", waterSource: "available", cellSignal: "none", wind: "moderate" }, source: "gpx", status: "verified", kudos: 12 },
    { userId: 1, peakSlug: "tochal", date: "2026-12-20", season: "winter", difficulty: 3, distKm: 18.5, gainM: 2160, durationMin: 510, route: "دربند - شیرپلا - امیری", notes: "اولین صعود زمستانی سال! از پناهگاه امیری به بالا برف کوبیده و یخ‌زده است؛ یخ‌شکن حتماً همراه داشته باشید.", conditions: { snowLevel: "icy", waterSource: "seasonal", cellSignal: "good", wind: "strong" }, source: "gpx", status: "verified", kudos: 16 },
    { userId: 1, peakSlug: "alamkuh", date: "2026-08-29", season: "summer", difficulty: 5, distKm: 24.0, gainM: 1750, durationMin: 590, route: "حصارچال - گرده مرجیکش", notes: "نمای دیواره شمالی علم‌کوه از بالای شانه کوه بی‌نظیر بود.", conditions: { snowLevel: "light", waterSource: "available", cellSignal: "none", wind: "moderate" }, source: "gpx", status: "verified", kudos: 15 },
    { userId: 2, peakSlug: "damavand", date: "2026-08-14", season: "summer", difficulty: 4, distKm: 19.2, gainM: 2560, durationMin: 635, route: "جبهه جنوبی", notes: "بام ایران در کنار هم‌نوردان عزیز سیمرغ! طلوع از بالای ۴۸۰۰ متر فراموش‌نشدنی بود.", conditions: { snowLevel: "light", waterSource: "available", cellSignal: "weak", wind: "moderate" }, source: "gpx", status: "verified", kudos: 13 },
    { userId: 2, peakSlug: "sialan", date: "2026-06-12", season: "spring", difficulty: 3, distKm: 17.5, gainM: 1680, durationMin: 480, route: "الموت - روستای هنیز", notes: "دریای ابر بی‌نظیر روی یال سیالان و دشت‌های پرگل الموت.", conditions: { snowLevel: "light", waterSource: "available", cellSignal: "weak", wind: "calm" }, source: "gpx", status: "verified", kudos: 10 },
    { userId: 2, peakSlug: "shirkuh", date: "2026-11-06", season: "autumn", difficulty: 3, distKm: 15.6, gainM: 1490, durationMin: 430, route: "ده‌بالا - دره نجیب", notes: "شناسایی مسیر برای برنامه زمستانی باشگاه؛ پناهگاه بسیار تمیز و مرتب بود.", conditions: { snowLevel: "none", waterSource: "available", cellSignal: "good", wind: "calm" }, source: "gpx", status: "verified", kudos: 8 },
    { userId: 2, peakSlug: "yakhchal-alvand", date: "2026-12-22", season: "winter", difficulty: 3, distKm: 14.2, gainM: 1320, durationMin: 410, route: "میدان میشان - پناهگاه کلاغ‌لانه", notes: "برف تازه و هوای بسیار سرد (-۱۲ درجه) روی خط‌الراس الوند.", conditions: { snowLevel: "heavy", waterSource: "seasonal", cellSignal: "good", wind: "strong" }, source: "leader_batch", status: "verified", kudos: 9 },
    { userId: 3, peakSlug: "tochal", date: "2026-12-20", season: "winter", difficulty: 3, distKm: 18.1, gainM: 2140, durationMin: 540, route: "دربند - شیرپلا", notes: "چالش زمستانی فوق‌العاده! رکورد سرعت شخصی خودم رو زدم.", conditions: { snowLevel: "icy", waterSource: "seasonal", cellSignal: "good", wind: "strong" }, source: "gpx", status: "verified", kudos: 7 },
    { userId: 3, peakSlug: "azadkuh", date: "2026-07-24", season: "summer", difficulty: 3, distKm: 21.8, gainM: 1710, durationMin: 550, route: "کلاک بالا - گردنه چورن", notes: "مسیر پاکوب مشخص و بدون نیاز به تجهیزات فنی در تابستان.", conditions: { snowLevel: "none", waterSource: "available", cellSignal: "none", wind: "calm" }, source: "gpx", status: "verified", kudos: 6 },
    { userId: 3, peakSlug: "kolun-bastak", date: "2026-10-18", season: "autumn", difficulty: 3, distKm: 11.4, gainM: 940, durationMin: 280, route: "گردنه دیزین", notes: "یک ۴۰۰۰ متری سریع و جذاب در یک صبح پاییزی.", conditions: { snowLevel: "light", waterSource: "none", cellSignal: "good", wind: "moderate" }, source: "manual", status: "verified", kudos: 5 },
    { userId: 3, peakSlug: "karkas", date: "2026-12-24", season: "winter", difficulty: 3, distKm: 14.8, gainM: 1520, durationMin: 445, route: "روستای کشه - پناهگاه کرکس", notes: "صعود انفرادی در روز پنجشنبه؛ چشمه نزدیک پناهگاه نیمه‌یخ بود ولی آب داشت.", conditions: { snowLevel: "light", waterSource: "available", cellSignal: "weak", wind: "moderate" }, source: "manual", status: "pending", kudos: 2 },
    { userId: 4, peakSlug: "sabalan", date: "2026-07-10", season: "summer", difficulty: 3, distKm: 13.6, gainM: 1200, durationMin: 435, route: "شابیل", notes: "اولین قله بالای ۴۵۰۰ مترم! حس ایستادن کنار دریاچه سبلان وصف‌نشدنی بود.", conditions: { snowLevel: "light", waterSource: "available", cellSignal: "weak", wind: "calm" }, source: "gpx", status: "verified", kudos: 11 },
    { userId: 4, peakSlug: "kahar", date: "2026-12-21", season: "winter", difficulty: 3, distKm: 15.4, gainM: 1620, durationMin: 495, route: "روستای کلوان", notes: "صعود زمستانی عالی با برف پودری تا جانپناه کهار.", conditions: { snowLevel: "heavy", waterSource: "none", cellSignal: "weak", wind: "moderate" }, source: "gpx", status: "verified", kudos: 10 },
    { userId: 4, peakSlug: "sanboran-oshtorankuh", date: "2026-06-05", season: "spring", difficulty: 4, distKm: 23.1, gainM: 1950, durationMin: 680, route: "تیان - گل‌گل - چال‌کبود", notes: "دریاچه گهر و یخچال چال‌کبود شاهکار طبیعت زاگرس هستند.", conditions: { snowLevel: "heavy", waterSource: "available", cellSignal: "none", wind: "moderate" }, source: "gpx", status: "verified", kudos: 12 },
    { userId: 5, peakSlug: "kolakchal", date: "2026-11-28", season: "autumn", difficulty: 2, distKm: 11.8, gainM: 1350, durationMin: 340, route: "پارک جمشیدیه", notes: "اولین صعود رسمیم با باشگاه سیمرغ! انرژی تیم فوق‌العاده بود.", conditions: { snowLevel: "none", waterSource: "available", cellSignal: "good", wind: "calm" }, source: "leader_batch", status: "verified", kudos: 8 },
    { userId: 6, peakSlug: "alvand", date: "2026-09-18", season: "summer", difficulty: 2, distKm: 12.4, gainM: 1240, durationMin: 360, route: "گنجنامه - میدان میشان", notes: "هوای خنک اواخر شهریور و چشم‌انداز صخره‌های گرانیتی الوند.", conditions: { snowLevel: "none", waterSource: "available", cellSignal: "good", wind: "calm" }, source: "gpx", status: "verified", kudos: 6 },
    { userId: 6, peakSlug: "darabad", date: "2026-12-19", season: "autumn", difficulty: 2, distKm: 13.5, gainM: 1380, durationMin: 390, route: "دره دارآباد - شن‌سیاه", notes: "تمرین عالی برای آمادگی برنامه زمستانی توچال.", conditions: { snowLevel: "light", waterSource: "seasonal", cellSignal: "good", wind: "moderate" }, source: "manual", status: "verified", kudos: 5 },
  ];

  const seenUserPeaks = new Set<string>();
  const ascentStmts = seedAscents.map((a) => {
    const peak = peakBySlug(a.peakSlug);
    const key = `${a.userId}-${peak.id}`;
    const isFirst = !seenUserPeaks.has(key);
    if (a.status === "verified") seenUserPeaks.add(key);

    const xp = calculateAscentXp({
      peakElevation: peak.elevation,
      elevationGainM: a.gainM,
      distanceKm: a.distKm,
      difficulty: a.difficulty,
      season: a.season,
      isVerifiedOrGpx: a.status === "verified" && (a.source === "gpx" || a.source === "leader_batch"),
      isFirstTimePeak: isFirst,
    });

    return db
      .prepare(
        `INSERT INTO ascents (
          user_id, peak_id, ascent_date, season, difficulty, distance_km, elevation_gain_m,
          duration_minutes, route_name, notes, conditions_json, source, xp_awarded, status, verified_by, kudos_count
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        a.userId,
        peak.id,
        a.date,
        a.season,
        a.difficulty,
        a.distKm,
        a.gainM,
        a.durationMin,
        a.route,
        a.notes,
        JSON.stringify(a.conditions),
        a.source,
        xp.totalXp,
        a.status,
        a.status === "verified" ? 1 : null,
        a.kudos
      );
  });
  await db.batch(ascentStmts);

  // Seed club equipment
  const gearSeed = [
    ["چادر دوپوش ۴ فصل نورث‌فیس (۲ نفره)", "کمپینگ", "SM-TNT-01", "excellent", "loaned", 2, "2027-01-15"],
    ["کرامپون ۱۲ شاخه نیمه‌اتوماتیک پتزل", "فنی / یخ", "SM-CRM-04", "good", "loaned", 3, "2027-01-10"],
    ["کلنگ یخ‌نوردی و کوهنوردی ۶۵ سانتی", "فنی / یخ", "SM-AXE-02", "excellent", "available", null, null],
    ["طناب دینامیک ۶۰ متری ۹.۸ میلی‌متر", "فنی / سنگ", "SM-ROP-01", "good", "available", null, null],
    ["جی‌پی‌اس دستی گارمین eTrex 32x", "ناوبری", "SM-GPS-03", "excellent", "available", null, null],
    ["ست بیسیم واکی‌تاکی باشگاه (جفتی)", "ایمنی و ارتباط", "SM-RAD-02", "good", "loaned", 1, "2027-01-09"],
  ];
  await db.batch(
    gearSeed.map((g) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO gear_items (name, category, code, condition, status, borrower_id, due_date)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(...g)
    )
  );

  for (let uid = 1; uid <= 6; uid++) {
    await recalculateUserProgress(uid, db);
  }
}

export function mapPeakRow(row: Record<string, unknown>): Peak {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    nameFa: String(row.name_fa),
    nameEn: String(row.name_en),
    province: String(row.province),
    range: String(row.range_name),
    elevation: Number(row.elevation),
    lat: Number(row.lat),
    lng: Number(row.lng),
    difficulty: Number(row.difficulty) as DifficultyGrade,
    isSimorgh: Boolean(row.is_simorgh),
    standardRoute: String(row.standard_route),
    description: String(row.description),
  };
}

export function mapUserRow(row: Record<string, unknown>): User {
  let certifications: string[] = [];
  try {
    certifications = JSON.parse(String(row.certifications_json || "[]"));
  } catch {
    certifications = [];
  }
  return {
    id: Number(row.id),
    telegramId: String(row.telegram_id),
    username: row.username ? String(row.username) : null,
    firstName: String(row.first_name),
    lastName: row.last_name ? String(row.last_name) : null,
    avatarEmoji: String(row.avatar_emoji || "/images/avatars/member-1.jpg"),
    role: String(row.role) as UserRole,
    bio: row.bio ? String(row.bio) : null,
    xp: Number(row.xp),
    level: Number(row.level),
    rankTitle: String(row.rank_title),
    insuranceExpiry: row.insurance_expiry ? String(row.insurance_expiry) : null,
    certifications,
    bloodType: row.blood_type ? String(row.blood_type) : null,
    emergencyPhone: row.emergency_phone ? String(row.emergency_phone) : null,
    joinedAt: String(row.joined_at),
  };
}

export function mapAscentRow(row: Record<string, unknown>): Ascent {
  let conditions: TrailConditions = {};
  try {
    conditions = JSON.parse(String(row.conditions_json || "{}"));
  } catch {
    conditions = {};
  }
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    peakId: Number(row.peak_id),
    tripId: row.trip_id !== null && row.trip_id !== undefined ? Number(row.trip_id) : null,
    ascentDate: String(row.ascent_date),
    season: String(row.season) as Season,
    difficulty: Number(row.difficulty) as DifficultyGrade,
    distanceKm: Number(row.distance_km),
    elevationGainM: Number(row.elevation_gain_m),
    durationMinutes: Number(row.duration_minutes),
    routeName: row.route_name ? String(row.route_name) : null,
    notes: row.notes ? String(row.notes) : null,
    photoUrl: row.photo_url ? String(row.photo_url) : null,
    conditions,
    source: String(row.source) as Ascent["source"],
    gpxSummary: row.gpx_summary ? String(row.gpx_summary) : null,
    xpAwarded: Number(row.xp_awarded),
    status: String(row.status) as Ascent["status"],
    verifiedBy: row.verified_by !== null && row.verified_by !== undefined ? Number(row.verified_by) : null,
    kudosCount: Number(row.kudos_count),
    createdAt: String(row.created_at),
    userName: row.user_name ? String(row.user_name) : undefined,
    userAvatar: row.user_avatar ? String(row.user_avatar) : undefined,
    userRank: row.user_rank ? String(row.user_rank) : undefined,
    peakNameFa: row.peak_name_fa ? String(row.peak_name_fa) : undefined,
    peakElevation: row.peak_elevation !== undefined ? Number(row.peak_elevation) : undefined,
    peakProvince: row.peak_province ? String(row.peak_province) : undefined,
    peakIsSimorgh: row.peak_is_simorgh !== undefined ? Boolean(row.peak_is_simorgh) : undefined,
    userHasKudoed: row.user_has_kudoed !== undefined ? Boolean(row.user_has_kudoed) : undefined,
  };
}

export async function getUserAscentStats(userId: number, dbArg?: D1Database): Promise<UserAscentStats> {
  const db = dbArg ?? (await getDb());
  const { results: rows } = await db
    .prepare(
      `SELECT a.*, p.elevation as peak_elevation, p.slug as peak_slug, p.is_simorgh as peak_is_simorgh
       FROM ascents a
       JOIN peaks p ON p.id = a.peak_id
       WHERE a.user_id = ? AND a.status = 'verified'`
    )
    .bind(userId)
    .all();

  const uniquePeaks = new Set<number>();
  const uniqueSimorgh = new Set<number>();
  const uniqueSeasons = new Set<string>();
  let maxPeakElevation = 0;
  let hasDamavand = false;
  let winterAscentsCount = 0;
  let gpxAscentsCount = 0;
  let maxSingleGainM = 0;
  let maxSingleDistanceKm = 0;
  let totalElevationGainM = 0;
  let detailedReportsCount = 0;

  for (const r of rows) {
    const peakId = Number(r.peak_id);
    const peakEle = Number(r.peak_elevation);
    const gain = Number(r.elevation_gain_m);
    const dist = Number(r.distance_km);

    uniquePeaks.add(peakId);
    if (Boolean(r.peak_is_simorgh)) uniqueSimorgh.add(peakId);
    if (peakEle > maxPeakElevation) maxPeakElevation = peakEle;
    if (String(r.peak_slug) === "damavand") hasDamavand = true;
    uniqueSeasons.add(String(r.season));
    if (String(r.season) === "winter") winterAscentsCount++;
    if (String(r.source) === "gpx") gpxAscentsCount++;
    if (gain > maxSingleGainM) maxSingleGainM = gain;
    if (dist > maxSingleDistanceKm) maxSingleDistanceKm = dist;
    totalElevationGainM += gain;
    if (r.notes && String(r.notes).trim().length >= 15) detailedReportsCount++;
  }

  return {
    totalVerifiedAscents: rows.length,
    maxPeakElevation,
    hasDamavand,
    uniquePeaksCount: uniquePeaks.size,
    uniqueSimorghCount: uniqueSimorgh.size,
    winterAscentsCount,
    uniqueSeasonsCount: uniqueSeasons.size,
    gpxAscentsCount,
    maxSingleGainM,
    maxSingleDistanceKm,
    totalElevationGainM,
    detailedReportsCount,
  };
}

export async function getUserBadges(userId: number, dbArg?: D1Database): Promise<UserBadgeStatus[]> {
  const db = dbArg ?? (await getDb());
  const [stats, existingRes] = await Promise.all([
    getUserAscentStats(userId, db),
    db
      .prepare("SELECT badge_code, unlocked_at FROM user_badges WHERE user_id = ?")
      .bind(userId)
      .all<{ badge_code: string; unlocked_at: string }>(),
  ]);

  const unlockedMap = new Map<string, string>();
  for (const row of existingRes.results) {
    unlockedMap.set(row.badge_code, row.unlocked_at);
  }
  return evaluateUserBadges(stats, unlockedMap);
}

export async function recalculateUserProgress(
  userId: number,
  dbArg?: D1Database
): Promise<{ user: User; newlyUnlockedBadges: BadgeDefinition[] }> {
  const db = dbArg ?? (await getDb());
  const xpRow = await db
    .prepare("SELECT COALESCE(SUM(xp_awarded), 0) as total_xp FROM ascents WHERE user_id = ? AND status = 'verified'")
    .bind(userId)
    .first<{ total_xp: number }>();

  const totalXp = Number(xpRow?.total_xp || 0);
  const levelInfo = calculateLevelFromXp(totalXp);

  await db
    .prepare("UPDATE users SET xp = ?, level = ?, rank_title = ? WHERE id = ?")
    .bind(totalXp, levelInfo.level, levelInfo.rankTitle, userId)
    .run();

  const existingRes = await db
    .prepare("SELECT badge_code, unlocked_at FROM user_badges WHERE user_id = ?")
    .bind(userId)
    .all<{ badge_code: string; unlocked_at: string }>();

  const existingSet = new Set(existingRes.results.map((r) => r.badge_code));
  const unlockedMap = new Map(existingRes.results.map((r) => [r.badge_code, r.unlocked_at]));

  const stats = await getUserAscentStats(userId, db);
  const evaluated = evaluateUserBadges(stats, unlockedMap);
  const newlyUnlockedBadges: BadgeDefinition[] = [];

  const insertStmts = [];
  for (const b of evaluated) {
    if (b.unlocked && !existingSet.has(b.code)) {
      insertStmts.push(
        db.prepare("INSERT OR IGNORE INTO user_badges (user_id, badge_code) VALUES (?, ?)").bind(userId, b.code)
      );
      newlyUnlockedBadges.push(b);
    }
  }
  if (insertStmts.length > 0) {
    await db.batch(insertStmts);
  }

  const userRow = (await db.prepare("SELECT * FROM users WHERE id = ?").bind(userId).first())!;
  return {
    user: mapUserRow(userRow),
    newlyUnlockedBadges,
  };
}

export async function getLeaderboard(
  metric: "xp" | "elevation" | "distance" | "simorgh" = "xp",
  period: "all" | "month" | "season" = "all",
  dbArg?: D1Database
): Promise<LeaderboardEntry[]> {
  const db = dbArg ?? (await getDb());
  let dateFilterSql = "";
  const now = new Date();
  if (period === "month") {
    const past = new Date(now.getTime() - 31 * 86400000).toISOString().slice(0, 10);
    dateFilterSql = `AND a.ascent_date >= '${past}'`;
  } else if (period === "season") {
    const past = new Date(now.getTime() - 92 * 86400000).toISOString().slice(0, 10);
    dateFilterSql = `AND a.ascent_date >= '${past}'`;
  }

  const { results: rows } = await db
    .prepare(
      `SELECT
        u.id as user_id,
        u.first_name,
        u.last_name,
        u.username,
        u.avatar_emoji,
        u.level,
        u.rank_title,
        COALESCE(SUM(CASE WHEN a.status = 'verified' ${dateFilterSql} THEN a.xp_awarded ELSE 0 END), 0) as period_xp,
        COUNT(CASE WHEN a.status = 'verified' ${dateFilterSql} THEN 1 END) as total_ascents,
        COUNT(DISTINCT CASE WHEN a.status = 'verified' ${dateFilterSql} THEN a.peak_id END) as unique_peaks,
        COUNT(DISTINCT CASE WHEN a.status = 'verified' AND p.is_simorgh = 1 ${dateFilterSql} THEN a.peak_id END) as simorgh_count,
        COALESCE(SUM(CASE WHEN a.status = 'verified' ${dateFilterSql} THEN a.elevation_gain_m ELSE 0 END), 0) as total_elevation_gain,
        COALESCE(SUM(CASE WHEN a.status = 'verified' ${dateFilterSql} THEN a.distance_km ELSE 0 END), 0) as total_distance_km,
        (SELECT COUNT(*) FROM user_badges ub WHERE ub.user_id = u.id) as badge_count
      FROM users u
      LEFT JOIN ascents a ON a.user_id = u.id
      LEFT JOIN peaks p ON p.id = a.peak_id
      GROUP BY u.id`
    )
    .all();

  const entries: LeaderboardEntry[] = rows.map((r) => ({
    rank: 0,
    userId: Number(r.user_id),
    fullName: [r.first_name, r.last_name].filter(Boolean).join(" "),
    username: r.username ? String(r.username) : null,
    avatarEmoji: String(r.avatar_emoji || "/images/avatars/member-1.jpg"),
    level: Number(r.level),
    rankTitle: String(r.rank_title),
    xp: Number(r.period_xp),
    totalAscents: Number(r.total_ascents),
    uniquePeaks: Number(r.unique_peaks),
    simorghCount: Number(r.simorgh_count),
    totalElevationGainM: Number(r.total_elevation_gain),
    totalDistanceKm: Number(Number(r.total_distance_km).toFixed(1)),
    badgeCount: Number(r.badge_count),
  }));

  entries.sort((a, b) => {
    switch (metric) {
      case "elevation":
        return b.totalElevationGainM - a.totalElevationGainM || b.xp - a.xp;
      case "distance":
        return b.totalDistanceKm - a.totalDistanceKm || b.xp - a.xp;
      case "simorgh":
        return b.simorghCount - a.simorghCount || b.xp - a.xp;
      default:
        return b.xp - a.xp || b.totalElevationGainM - a.totalElevationGainM;
    }
  });

  return entries.map((e, i) => ({ ...e, rank: i + 1 }));
}

export async function getClubTrips(currentUserId: number, dbArg?: D1Database): Promise<ClubTrip[]> {
  const db = dbArg ?? (await getDb());
  const { results: rows } = await db
    .prepare(
      `SELECT
        t.*,
        p.name_fa as peak_name_fa,
        p.elevation as peak_elevation,
        p.province as peak_province,
        (u.first_name || ' ' || COALESCE(u.last_name, '')) as leader_name,
        (SELECT COUNT(*) FROM trip_registrations tr WHERE tr.trip_id = t.id) as registered_count,
        (SELECT COUNT(*) FROM trip_registrations tr WHERE tr.trip_id = t.id AND tr.user_id = ?) as is_registered
      FROM trips t
      JOIN peaks p ON p.id = t.peak_id
      JOIN users u ON u.id = t.leader_id
      ORDER BY CASE t.status WHEN 'open' THEN 1 WHEN 'full' THEN 2 WHEN 'completed' THEN 3 ELSE 4 END, t.trip_date ASC`
    )
    .bind(currentUserId)
    .all();

  const todayIso = new Date().toISOString().slice(0, 10);
  const trips: ClubTrip[] = [];

  for (const r of rows) {
    const tripId = Number(r.id);
    const { results: attendeesRaw } = await db
      .prepare(
        `SELECT
          u.id as user_id,
          (u.first_name || ' ' || COALESCE(u.last_name, '')) as full_name,
          u.avatar_emoji,
          u.insurance_expiry,
          (SELECT COUNT(*) FROM ascents a WHERE a.trip_id = ? AND a.user_id = u.id) as ascent_logged
        FROM trip_registrations tr
        JOIN users u ON u.id = tr.user_id
        WHERE tr.trip_id = ?`
      )
      .bind(tripId, tripId)
      .all();

    let checklist: string[] = [];
    try {
      checklist = JSON.parse(String(r.gear_checklist_json || "[]"));
    } catch {
      checklist = [];
    }

    trips.push({
      id: tripId,
      title: String(r.title),
      peakId: Number(r.peak_id),
      peakNameFa: String(r.peak_name_fa),
      peakElevation: Number(r.peak_elevation),
      peakProvince: String(r.peak_province),
      leaderId: Number(r.leader_id),
      leaderName: String(r.leader_name).trim(),
      tripDate: String(r.trip_date),
      meetingPoint: String(r.meeting_point),
      difficulty: Number(r.difficulty) as DifficultyGrade,
      season: String(r.season) as Season,
      maxCapacity: Number(r.max_capacity),
      registeredCount: Number(r.registered_count),
      isRegistered: Boolean(r.is_registered),
      requiredCert: r.required_cert ? String(r.required_cert) : null,
      gearChecklist: checklist,
      costToman: Number(r.cost_toman),
      status: String(r.status) as ClubTrip["status"],
      description: String(r.description),
      attendees: attendeesRaw.map((a) => ({
        userId: Number(a.user_id),
        fullName: String(a.full_name).trim(),
        avatarEmoji: String(a.avatar_emoji || "/images/avatars/member-1.jpg"),
        insuranceValid: Boolean(a.insurance_expiry && String(a.insurance_expiry) >= todayIso),
        ascentLogged: Number(a.ascent_logged) > 0,
      })),
    });
  }

  return trips;
}

export async function getGearItems(dbArg?: D1Database): Promise<GearItem[]> {
  const db = dbArg ?? (await getDb());
  const { results: rows } = await db
    .prepare(
      `SELECT g.*, (u.first_name || ' ' || COALESCE(u.last_name, '')) as borrower_name
       FROM gear_items g
       LEFT JOIN users u ON u.id = g.borrower_id
       ORDER BY g.status ASC, g.id ASC`
    )
    .all();

  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    category: String(r.category),
    code: String(r.code),
    condition: String(r.condition) as GearItem["condition"],
    status: String(r.status) as GearItem["status"],
    borrowerId: r.borrower_id !== null && r.borrower_id !== undefined ? Number(r.borrower_id) : null,
    borrowerName: r.borrower_name ? String(r.borrower_name).trim() : null,
    dueDate: r.due_date ? String(r.due_date) : null,
  }));
}

export async function resolveRequestUser(request: Request): Promise<{
  user: User;
  authMode: "telegram_verified" | "demo";
}> {
  const db = await getDb();
  const cfEnv = getCfEnv();
  const initData = request.headers.get("x-telegram-init-data") || "";
  const botToken = cfEnv.TELEGRAM_BOT_TOKEN || "";

  if (initData && botToken) {
    const verified = await verifyTelegramInitData(initData, botToken);
    if (verified.valid && verified.user) {
      const tgUser = verified.user;
      const tgId = String(tgUser.id);
      let existing = await db
        .prepare("SELECT * FROM users WHERE telegram_id = ?")
        .bind(tgId)
        .first();

      if (!existing) {
        const role: UserRole = isAdminTelegramId(tgId, cfEnv.TELEGRAM_ADMIN_IDS) ? "admin" : "member";
        const res = await db
          .prepare(
            `INSERT INTO users (telegram_id, username, first_name, last_name, avatar_emoji, role)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .bind(
            tgId,
            tgUser.username ?? null,
            tgUser.first_name,
            tgUser.last_name ?? null,
            tgUser.photo_url ?? "/images/avatars/member-1.jpg",
            role
          )
          .run();
        const newId = Number(res.meta?.last_row_id);
        existing = await db.prepare("SELECT * FROM users WHERE id = ?").bind(newId).first();
      } else {
        const shouldBeAdmin = isAdminTelegramId(tgId, cfEnv.TELEGRAM_ADMIN_IDS);
        await db
          .prepare(
            "UPDATE users SET username = ?, first_name = ?, last_name = ?, avatar_emoji = COALESCE(?, avatar_emoji), role = CASE WHEN ? = 1 THEN 'admin' ELSE role END WHERE id = ?"
          )
          .bind(
            tgUser.username ?? null,
            tgUser.first_name,
            tgUser.last_name ?? null,
            tgUser.photo_url ?? null,
            shouldBeAdmin ? 1 : 0,
            Number(existing.id)
          )
          .run();
        existing = await db.prepare("SELECT * FROM users WHERE id = ?").bind(Number(existing.id)).first();
      }

      if (existing) {
        return { user: mapUserRow(existing), authMode: "telegram_verified" };
      }
    }
  }

  const allowDemo = cfEnv.ALLOW_DEMO_AUTH !== "false";
  if (!allowDemo) {
    throw new Error("UNAUTHORIZED");
  }

  const demoUserIdRaw = request.headers.get("x-demo-user-id");
  const demoUserId = demoUserIdRaw ? Number.parseInt(demoUserIdRaw, 10) : 1;
  const userRow =
    (await db.prepare("SELECT * FROM users WHERE id = ?").bind(demoUserId).first()) ||
    (await db.prepare("SELECT * FROM users ORDER BY id ASC LIMIT 1").first());

  return { user: mapUserRow(userRow!), authMode: "demo" };
}
