export interface TelegramInitUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
}

export interface VerifiedTelegramAuth {
  valid: boolean;
  user: TelegramInitUser | null;
  authDate: number | null;
  reason?: string;
}

const encoder = new TextEncoder();

async function hmacSha256(keyBytes: Uint8Array, message: string): Promise<Uint8Array> {
  const keyBuf = new Uint8Array(keyBytes).buffer;
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBuf,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message));
  return new Uint8Array(sig);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * اعتبارسنجی رمزنگاری‌شده رسمی Telegram Mini App initData (HMAC-SHA256)
 * پیاده‌سازی بومی با Web Crypto API — کاملاً سازگار با Cloudflare Workers و Node.js
 */
export async function verifyTelegramInitData(
  initData: string,
  botToken: string,
  maxAgeSeconds = 86400
): Promise<VerifiedTelegramAuth> {
  if (!initData || !botToken) {
    return { valid: false, user: null, authDate: null, reason: "Missing initData or botToken" };
  }

  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash");
  if (!receivedHash) {
    return { valid: false, user: null, authDate: null, reason: "Missing hash parameter" };
  }

  const authDateRaw = params.get("auth_date");
  const authDate = authDateRaw ? Number.parseInt(authDateRaw, 10) : 0;
  const nowSec = Math.floor(Date.now() / 1000);
  if (authDate > 0 && nowSec - authDate > maxAgeSeconds) {
    return { valid: false, user: null, authDate, reason: "initData expired" };
  }

  const pairs: string[] = [];
  params.forEach((value, key) => {
    if (key !== "hash") {
      pairs.push(`${key}=${value}`);
    }
  });
  pairs.sort();
  const dataCheckString = pairs.join("\n");

  const secretKey = await hmacSha256(encoder.encode("WebAppData"), botToken);
  const expectedBytes = await hmacSha256(secretKey, dataCheckString);
  const expectedHash = toHex(expectedBytes);

  if (!timingSafeEqualStr(expectedHash, receivedHash.toLowerCase())) {
    return { valid: false, user: null, authDate, reason: "Invalid HMAC signature" };
  }

  const userJson = params.get("user");
  if (!userJson) {
    return { valid: false, user: null, authDate, reason: "No user payload" };
  }

  try {
    const user = JSON.parse(userJson) as TelegramInitUser;
    return { valid: true, user, authDate };
  } catch {
    return { valid: false, user: null, authDate, reason: "Invalid user JSON" };
  }
}

export function isAdminTelegramId(telegramId: string, adminIdsCsv?: string): boolean {
  const source = adminIdsCsv ?? (typeof process !== "undefined" ? process.env.TELEGRAM_ADMIN_IDS : "") ?? "";
  const list = source
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.includes(telegramId);
}

/**
 * ارسال اعلان خودکار به گروه/کانال باشگاه در تلگرام (در صورت تنظیم توکن و چت‌آیدی)
 */
export async function sendClubTelegramNotification(
  messageHtml: string,
  envOverrides?: { botToken?: string; clubChatId?: string }
): Promise<boolean> {
  const token =
    envOverrides?.botToken ||
    (typeof process !== "undefined" ? process.env.TELEGRAM_BOT_TOKEN : "") ||
    "";
  const chatId =
    envOverrides?.clubChatId ||
    (typeof process !== "undefined" ? process.env.TELEGRAM_CLUB_CHAT_ID : "") ||
    "";
  if (!token || !chatId) return false;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: messageHtml,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
