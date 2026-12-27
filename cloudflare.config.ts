import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  accountId: "2f2708d63f69fad473e8f48eb609cef8",
  worker: defineWorker({
    name: "simorgh-club-tma",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-26",
    compatibilityFlags: ["nodejs_compat"],
    workersDev: true,
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*", "!/images/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({
        id: "f32ad1db-01cd-4931-afa4-b197c922bbb3",
        name: "simorgh-club-db",
      }),
      NEXT_PUBLIC_CLUB_NAME: bindings.text("باشگاه کوهنوردی سیمرغ"),
      NEXT_PUBLIC_APP_URL: bindings.text(
        "https://simorgh-club-tma.kasra-dastranj80.workers.dev"
      ),
      ALLOW_DEMO_AUTH: bindings.text("true"),
    },
  }),
});
