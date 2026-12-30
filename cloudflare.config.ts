import { bindings, defineConfig, defineWorker } from "cf/config";

// Set your own Cloudflare account ID and D1 database ID before deploying.
export default defineConfig({
  accountId: "YOUR_CLOUDFLARE_ACCOUNT_ID",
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
      DB: bindings.d1({ id: "YOUR_D1_DATABASE_ID", name: "simorgh-club-db" }),
      NEXT_PUBLIC_CLUB_NAME: bindings.text("باشگاه کوهنوردی سیمرغ"),
      NEXT_PUBLIC_APP_URL: bindings.text("https://simorgh-club-tma.kasra-dastranj80.workers.dev"),
      ALLOW_DEMO_AUTH: bindings.text("false"),
    },
  }),
});
