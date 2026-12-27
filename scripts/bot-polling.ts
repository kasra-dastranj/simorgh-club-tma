/**
 * اسکریپت اجرای ربات تلگرام به‌صورت Long Polling برای تست سریع بدون نیاز به دامنه HTTPS
 * اجرا: npm run bot
 */

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const LOCAL_WEBHOOK_URL = process.env.LOCAL_WEBHOOK_URL || "http://localhost:3000/api/bot/webhook";

if (!TOKEN) {
  console.error("❌ لطفاً TELEGRAM_BOT_TOKEN را در فایل .env تنظیم کنید.");
  process.exit(1);
}

let offset = 0;

async function poll() {
  console.log("🤖 ربات باشگاه کوهنوردی سیمرغ در حالت Polling فعال شد...");
  console.log(`➡️  فوروارد پیام‌ها به: ${LOCAL_WEBHOOK_URL}`);

  while (true) {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${TOKEN}/getUpdates?timeout=30&offset=${offset}`
      );
      const data = (await res.json()) as {
        ok: boolean;
        result?: Array<{ update_id: number }>;
      };

      if (data.ok && Array.isArray(data.result)) {
        for (const update of data.result) {
          offset = update.update_id + 1;
          await fetch(LOCAL_WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(update),
          });
        }
      }
    } catch (err) {
      console.error("Polling error:", err);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

poll();
