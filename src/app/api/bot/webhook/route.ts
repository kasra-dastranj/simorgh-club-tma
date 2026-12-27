import { NextResponse } from "next/server";
import { getCfEnv, getClubTrips, getDb, getLeaderboard, getUserAscentStats } from "@/lib/db";
import { formatJalaliDate, formatPersianNumber } from "@/lib/gamification";

interface TelegramUpdate {
  message?: {
    chat: { id: number; type: string };
    from?: { id: number; first_name: string; username?: string };
    text?: string;
  };
}

async function replyTelegram(
  token: string | undefined,
  chatId: number,
  text: string,
  replyMarkup?: Record<string, unknown>
): Promise<void> {
  if (!token) return;

  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      reply_markup: replyMarkup,
    }),
  });
}

/**
 * وب‌هوک رسمی ربات تلگرام باشگاه کوهنوردی سیمرغ
 * برای فعال‌سازی روی سرور HTTPS:
 * https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://YOUR_DOMAIN/api/bot/webhook
 */
export async function POST(request: Request) {
  try {
    const update = (await request.json()) as TelegramUpdate;
    const msg = update.message;
    if (!msg || !msg.text) {
      return NextResponse.json({ ok: true });
    }

    const cfEnv = getCfEnv();
    const botToken = cfEnv.TELEGRAM_BOT_TOKEN;
    const chatId = msg.chat.id;
    const text = msg.text.trim();
    const command = text.split(/\s+/)[0].split("@")[0].toLowerCase();
    const clubName = cfEnv.NEXT_PUBLIC_CLUB_NAME || "باشگاه کوهنوردی سیمرغ";
    const appUrl = cfEnv.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;

    const openAppMarkup =
      msg.chat.type === "private"
        ? {
            inline_keyboard: [
              [
                {
                  text: "🏔️ ورود به اپلیکیشن باشگاه",
                  web_app: { url: appUrl },
                },
              ],
            ],
          }
        : undefined;

    const db = await getDb();

    if (command === "/start" || command === "/app") {
      await replyTelegram(
        botToken,
        chatId,
        `🏔️ <b>به ${clubName} خوش آمدید!</b>\n\n` +
          `در مینی‌اپ باشگاه می‌توانید:\n` +
          `• صعودهای خود را با فایل <b>GPX</b> یا به‌صورت دستی ثبت کنید\n` +
          `• امتیاز (XP) بگیرید، سطح و رتبه‌تان را بالا ببرید و <b>نشان‌های افتخار</b> دریافت کنید\n` +
          `• پیشرفت خود در <b>طرح سیمرغ ۳۱ قله ایران</b> را روی نقشه ببینید\n` +
          `• در برنامه‌های هفتگی باشگاه ثبت‌نام کنید\n\n` +
          `دستورات سریع در گروه:\n` +
          `/leaderboard — جدول برترین‌های باشگاه\n` +
          `/trips — برنامه‌های پیش‌رو\n` +
          `/me — کارنامه و سطح شما`,
        openAppMarkup
      );
    } else if (command === "/leaderboard") {
      const top = (await getLeaderboard("xp", "all", db)).slice(0, 7);
      const medals = ["🥇", "🥈", "🥉"];
      const lines = top.map(
        (u, i) =>
          `${medals[i] || `${i + 1}.`} <b>${u.fullName}</b> — ${formatPersianNumber(u.xp)} XP (${u.rankTitle} | ${formatPersianNumber(u.simorghCount)} سیمرغ)`
      );
      await replyTelegram(
        botToken,
        chatId,
        `🏆 <b>جدول برترین هم‌نوردان ${clubName}</b>\n\n${lines.join("\n")}`,
        openAppMarkup
      );
    } else if (command === "/trips") {
      const openTrips = (await getClubTrips(0, db)).filter((t) => t.status === "open").slice(0, 5);
      if (openTrips.length === 0) {
        await replyTelegram(botToken, chatId, "📅 در حال حاضر برنامه باز جدیدی ثبت نشده است.");
      } else {
        const lines = openTrips.map(
          (t) =>
            `⛰️ <b>${t.title}</b>\n` +
            `   📆 ${formatJalaliDate(t.tripDate)} | سرپرست: ${t.leaderName}\n` +
            `   👥 ظرفیت: ${formatPersianNumber(t.registeredCount)}/${formatPersianNumber(t.maxCapacity)}`
        );
        await replyTelegram(
          botToken,
          chatId,
          `📅 <b>برنامه‌های پیش‌رو ${clubName}</b>\n\n${lines.join("\n\n")}\n\nبرای ثبت‌نام وارد مینی‌اپ شوید 👇`,
          openAppMarkup
        );
      }
    } else if (command === "/me" && msg.from) {
      const userRow = await db
        .prepare("SELECT * FROM users WHERE telegram_id = ?")
        .bind(String(msg.from.id))
        .first();

      if (!userRow) {
        await replyTelegram(
          botToken,
          chatId,
          "هنوز پروفایل شما در مینی‌اپ ایجاد نشده است. روی دکمه زیر بزنید تا اکانت کوهنوردی شما فعال شود 👇",
          openAppMarkup
        );
      } else {
        const stats = await getUserAscentStats(Number(userRow.id), db);
        await replyTelegram(
          botToken,
          chatId,
          `🧗 <b>کارنامه کوهنوردی ${String(userRow.first_name)}</b>\n\n` +
            `🏅 رتبه: <b>${String(userRow.rank_title)}</b> (سطح ${formatPersianNumber(Number(userRow.level))})\n` +
            `⚡ امتیاز کل: <b>${formatPersianNumber(Number(userRow.xp))} XP</b>\n` +
            `🏔️ قله‌های منحصربه‌فرد: ${formatPersianNumber(stats.uniquePeaksCount)} قله\n` +
            `🦅 طرح سیمرغ: ${formatPersianNumber(stats.uniqueSimorghCount)} از ۳۱ قله\n` +
            `📈 مجموع ارتفاع‌گیری: ${formatPersianNumber(stats.totalElevationGainM)} متر`,
          openAppMarkup
        );
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Bot webhook error:", err);
    return NextResponse.json({ ok: true });
  }
}
