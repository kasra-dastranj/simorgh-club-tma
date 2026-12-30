import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { bindings, defineConfig, defineWorker } from "cf/config";

function loadLocalEnvFiles() {
  for (const filename of [".env.local", ".env"]) {
    const filePath = resolve(process.cwd(), filename);
    if (!existsSync(filePath)) continue;
    const raw = readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (key && process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }
}

loadLocalEnvFiles();

// Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_D1_DATABASE_ID in your local .env or CI environment.
export default defineConfig({
  accountId: process.env.CLOUDFLARE_ACCOUNT_ID || "YOUR_CLOUDFLARE_ACCOUNT_ID",
  worker: defineWorker({
    name: "simorgh-club-tma",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-26",
    compatibilityFlags: ["nodejs_compat"],
    workersDev: true,
    observability: { enabled: true, traces: { enabled: true } },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*", "!/images/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({
        id: process.env.CLOUDFLARE_D1_DATABASE_ID || "YOUR_D1_DATABASE_ID",
        name: process.env.CLOUDFLARE_D1_DATABASE_NAME || "simorgh-club-db",
      }),
      NEXT_PUBLIC_CLUB_NAME: bindings.text(
        process.env.NEXT_PUBLIC_CLUB_NAME || "باشگاه کوهنوردی سیمرغ"
      ),
      NEXT_PUBLIC_APP_URL: bindings.text(
        process.env.NEXT_PUBLIC_APP_URL ||
          "https://simorgh-club-tma.kasra-dastranj80.workers.dev"
      ),
      ALLOW_DEMO_AUTH: bindings.text(process.env.ALLOW_DEMO_AUTH ?? "false"),
    },
  }),
});
